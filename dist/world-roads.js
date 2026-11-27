/* Convert an explicitly selected OSM extract into a small, offline field map. */
(function(root){
  "use strict";
  const allowed=new Set(["trunk","primary","secondary","tertiary","unclassified","residential","living_street","service"]);
  const barred=new Set(["no","private","agricultural","forestry","delivery","customers","destination"]);
  const clamp=v=>Math.max(0,Math.min(1,v));
  function eligible(t){
    return allowed.has(t?.highway)&&["no","false","0"].includes(t.oneway||"no")&&t.junction!=="roundabout"&&
      !["hgv","motor_vehicle","motorcar","vehicle","access"].some(k=>barred.has(t[k]))&&t.area!=="yes";
  }
  function network(payload,bounds){
    if(!Array.isArray(payload?.elements)||payload.remark)throw Error("The road service returned an incomplete map. Try a smaller area.");
    const [w,s,e,n]=bounds,cos=Math.cos((n+s)*Math.PI/360);
    const xy=([lat,lon])=>[clamp((lon-w)/(e-w)),clamp((n-lat)/(n-s))];
    const metric=([a,b],[c,d])=>111195*Math.hypot(a-c,(b-d)*cos);
    const inside=([lat,lon])=>lat>=s&&lat<=n&&lon>=w&&lon<=e;
    const coords=new Map(),barriers=new Set(),segments=[],lines=[];
    for(const el of payload.elements)if(el.type==="node"){
      if(Number.isFinite(el.lat)&&Number.isFinite(el.lon))coords.set(String(el.id),[el.lat,el.lon]);
      if(["gate","lift_gate","bollard","block"].includes(el.tags?.barrier))barriers.add(String(el.id));
    }
    const seen=new Set(),points=new Map();
    for(const el of payload.elements){
      if(el.type!=="way"||!eligible(el.tags)||!Array.isArray(el.nodes))continue;
      let line=[];
      const finish=()=>{if(line.length>1)lines.push(line);line=[]};
      for(let i=1;i<el.nodes.length;i++){
        const a=String(el.nodes[i-1]),b=String(el.nodes[i]);
        const u=coords.get(a),v=coords.get(b);
        if(!u||!v||!inside(u)||!inside(v)||barriers.has(a)||barriers.has(b)){finish();continue}
        if(a===b||metric(u,v)<.05)continue;
        const key=a<b?a+"/"+b:b+"/"+a;
        if(!line.length)line.push(u);line.push(v);
        if(seen.has(key))continue;
        seen.add(key);points.set(a,u);points.set(b,v);
        segments.push({a,b,key,way:String(el.id),name:el.tags.name||el.tags.ref||"",bridge:!!el.tags.bridge&&el.tags.bridge!=="no",length:metric(u,v)});
      }
      finish();
    }
    if(!segments.length)throw Error("No eligible two-way roads were found in this area. Move the map or choose another area.");
    if(segments.length>65000)throw Error("This area has too many roads. Zoom in and choose a smaller area.");
    return {bounds,cos,xy,metric,points,segments,lines};
  }
  function snap(net,where){
    let best=null,limit=150;
    for(const edge of net.segments){
      const a=net.points.get(edge.a),b=net.points.get(edge.b);
      const dx=(b[1]-a[1])*net.cos,dy=b[0]-a[0];
      let t=clamp(((where[1]-a[1])*net.cos*dx+(where[0]-a[0])*dy)/(dx*dx+dy*dy));
      if(t*edge.length<1)t=0;else if((1-t)*edge.length<1)t=1;
      const pos=[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])],d=net.metric(where,pos);
      if(d<limit){limit=d;best={edge,t,pos}}
    }
    if(!best)throw Error("Tap nearer a highlighted road. The closest access point must be within 150 metres.");
    return best;
  }
  function push(heap,item){
    let i=heap.length;heap.push(item);
    while(i){const up=(i-1)>>1;if(heap[up][0]<=item[0])break;heap[i]=heap[up];i=up}
    heap[i]=item;
  }
  function pop(heap){
    const top=heap[0],last=heap.pop();if(!heap.length)return top;
    let i=0;
    while(2*i+1<heap.length){
      let child=2*i+1;if(child+1<heap.length&&heap[child+1][0]<heap[child][0])child++;
      if(last[0]<=heap[child][0])break;heap[i]=heap[child];i=child;
    }
    heap[i]=last;return top;
  }
  function shortest(adj,start,end,skip,max=Infinity){
    const heap=[[0,start]],cost=new Map([[start,0]]),via=new Map();
    while(heap.length){
      const [d,at]=pop(heap);if(d>max)break;if(cost.get(at)!==d)continue;
      if(at===end){
        const path=[];let id=end;
        while(id!==start){const e=via.get(id);path.push(e);id=e.a===id?e.b:e.a}
        return {path:path.reverse(),length:d};
      }
      for(const e of adj.get(at)||[]){
        if(e===skip)continue;
        const next=e.a===at?e.b:e.a,val=d+e.length;
        if(val>= (cost.get(next)??Infinity)||val>max)continue;
        cost.set(next,val);via.set(next,e);push(heap,[val,next]);
      }
    }
    return null;
  }
  function add(adj,e){for(const id of [e.a,e.b]){if(!adj.has(id))adj.set(id,[]);adj.get(id).push(e)}}
  function sectionGraph(used,chosen){
    const graph=new Map();
    for(const edge of used)add(graph,edge);
    const ends=new Set(chosen.keys());
    for(const [id,edges] of graph){
      if(edges.length!==2||edges[0].bridge!==edges[1].bridge||edges[0].name!==edges[1].name)ends.add(id);
    }
    return {graph,ends};
  }
  // Follow unused streets out of the route network until they rejoin it.
  // Only shared source node IDs establish junctions, including on overpasses.
  function includeCrossStreets(adj,used,chosen,maxLength){
    const anchors=new Set([...used].flatMap(e=>[e.a,e.b]));
    const candidates=[];
    for(const start of anchors)for(const first of adj.get(start)){
      if(used.has(first))continue;
      let edge=first,at=start,length=0;
      const path=[],visited=new Set([start]);
      while(edge){
        at=edge.a===at?edge.b:edge.a;
        length+=edge.length;
        if(length>maxLength||visited.has(at))break;
        path.push(edge);visited.add(at);
        if(anchors.has(at)){
          candidates.push({path,length});
          break;
        }
        const next=adj.get(at).filter(other=>other!==edge);
        if(next.length===1){edge=next[0];continue}
        const sameWay=next.filter(other=>other.way===edge.way);
        const forward=sameWay.length?sameWay:next.filter(other=>edge.name&&other.name===edge.name);
        edge=forward.length===1?forward[0]:null;
      }
    }
    let added=0;
    for(const {path} of candidates.sort((a,b)=>a.length-b.length)){
      if(added===32)break;
      const extra=path.filter(e=>!used.has(e));
      if(!extra.length)continue;
      for(const e of extra)used.add(e);
      const {graph,ends}=sectionGraph(used,chosen);
      let degree=0;
      for(const id of ends)degree+=graph.get(id).length;
      if(ends.size<=160&&degree<=480)added++;
      else for(const e of extra)used.delete(e);
    }
  }
  function workspace(net,stops,title){
    if(stops.length<2||stops.length>4)throw Error("Choose a depot and one to three destinations.");
    const coords=new Map(net.points),adj=new Map(),splits=new Map(),chosen=new Map();
    for(const [i,stop] of stops.entries()){
      if(stops.slice(0,i).some(p=>net.metric(stop.pos,p.pos)<2))throw Error("Choose distinct stops on the network.");
      const id=stop.t===0?stop.edge.a:stop.t===1?stop.edge.b:"stop"+i;
      chosen.set(id,{type:i===0?"depot":"village",name:(stop.name||"").trim().slice(0,60)||(!i?"Depot":"Destination "+i)});
      if(stop.t>0&&stop.t<1){
        coords.set(id,stop.pos);if(!splits.has(stop.edge))splits.set(stop.edge,[]);
        splits.get(stop.edge).push({t:stop.t,id});
      }
    }
    for(const e of net.segments){
      const extra=splits.get(e);if(!extra){add(adj,e);continue}
      const parts=[e.a,...extra.sort((a,b)=>a.t-b.t).map(p=>p.id),e.b];
      for(let i=1;i<parts.length;i++)add(adj,{...e,a:parts[i-1],b:parts[i],length:net.metric(coords.get(parts[i-1]),coords.get(parts[i]))});
    }
    const [depot,...dest]=chosen.keys(),used=new Set();
    let longest=0;
    for(const id of dest){
      const route=shortest(adj,depot,id);
      if(!route)throw Error(chosen.get(id).name+" has no connected two-way road to the depot in this selection. Move that stop or widen the area.");
      longest=Math.max(longest,route.length);
      for(const e of route.path)used.add(e);
      // Try up to three separated sections for a mapped detour of modest length.
      for(const frac of [.5,.25,.75]){
        const avoid=route.path[Math.floor(route.path.length*frac)];
        const alt=shortest(adj,depot,id,avoid,route.length*1.45);
        if(alt){for(const e of alt.path)used.add(e);break}
      }
    }
    includeCrossStreets(adj,used,chosen,Math.min(1500,Math.max(250,longest)));
    const {graph,ends}=sectionGraph(used,chosen);
    const nodes=[...ends].map((id,i)=>{
      const [x,y]=net.xy(coords.get(id));return {id:"p"+id,x,y,...(chosen.get(id)||{type:"junction",name:"Junction "+(i+1)})};
    });
    const edges=[],seen=new Set();
    for(const start of ends)for(const first of graph.get(start)||[]){
      if(seen.has(first))continue;
      let id=start,e=first;const shape=[],ways=new Set();
      do {
        seen.add(e);ways.add(e.way);id=e.a===id?e.b:e.a;
        if(ends.has(id))break;
        shape.push(net.xy(coords.get(id)));e=graph.get(id).find(next=>next!==e);
      }while(e&&!seen.has(e));
      if(id===start)continue;
      const index=edges.length+1;
      edges.push({id:"r"+index,a:"p"+start,b:"p"+id,name:(first.name||(first.bridge?"Unnamed bridge":"Unnamed road")).slice(0,60)+" · "+index,street:(first.name||(first.bridge?"Unnamed bridge":"Unnamed road")).slice(0,60),shape,ways:[...ways]});
    }
    const [w,s,e,n]=net.bounds;
    // Keep a bounded local backdrop for offline reports and exported copies.
    const context=[];let remaining=5000;
    for(const line of net.lines){if(line.length>remaining)continue;context.push(line.map(net.xy));remaining-=line.length;if(remaining<2)break}
    if(nodes.length>160||edges.length>240)throw Error("This trip has too many reporting sections. Use closer stops or split the trip into two maps.");
    return root.TeamModel.validate({version:1,name:(title||"Local service area").trim().slice(0,80)||"Local service area",baseArea:"osm-selection-v1",bounds:[...net.bounds],image:null,ratio:Math.max(.2,Math.min(5,(e-w)*net.cos/(n-s))),nodes,edges,reports:[],context,attribution:"© OpenStreetMap contributors",license:"ODbL-1.0"});
  }
  root.WorldRoads={network,snap,workspace};
  if(typeof module!=="undefined"&&module.exports)module.exports=root.WorldRoads;
})(globalThis);
