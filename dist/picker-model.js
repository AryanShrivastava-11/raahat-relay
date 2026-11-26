/* Geographic coordinates use [west, south, east, north]. Dataset drawing
   coordinates increase to the right and down. Both describe the same extract. */
(function(root){
  "use strict";
  const area=root.RegionalArea;
  const nodes=new Map(area.nodes.map(n=>[n.id,n]));
  const byPlace=new Map(area.places.map(p=>[p.id,p]));
  function latLng([x,y]){
    const [w,s,e,n]=area.bounds;
    return [n-y*(n-s),w+x*(e-w)];
  }
  function point(id){const n=nodes.get(id);return [n.x,n.y]}
  function path(edge){return [point(edge.a),...edge.shape,point(edge.b)]}
  function clip(bounds){
    const [w,s,e,n]=area.bounds;
    return [Math.max(w,bounds[0]),Math.max(s,bounds[1]),Math.min(e,bounds[2]),Math.min(n,bounds[3])];
  }
  function inspect(requested){
    const bounds=clip(requested),[west,south,east,north]=bounds;
    function inside(p){
      const [lat,lon]=latLng(p);
      return lon>=west && lon<=east && lat>=south && lat<=north;
    }
    const edges=area.edges.filter(edge=>path(edge).every(inside));
    const visible=area.places.filter(p=>inside(point(p.id)));
    const adjacent=new Map();
    for(const {a,b} of edges){
      if(!adjacent.has(a))adjacent.set(a,[]);
      if(!adjacent.has(b))adjacent.set(b,[]);
      adjacent.get(a).push(b);adjacent.get(b).push(a);
    }
    const components=new Map();
    for(const p of visible){
      if(components.has(p.id))continue;
      const ids=new Set([p.id]),queue=[p.id];
      for(let i=0;i<queue.length;i++)for(const next of adjacent.get(queue[i])||[]){
        if(!ids.has(next)){ids.add(next);queue.push(next)}
      }
      for(const id of ids)components.set(id,ids);
    }
    const destinations=id=>visible.filter(p=>p.id!==id && p.kind!=="town" && components.get(id)?.has(p.id));
    const depots=visible.filter(p=>destinations(p.id).length>=3);
    return {bounds,edges,visible,depots,destinations,components};
  }
  const distance=new Map(area.edges.map(e=>{
    const points=path(e);let length=0;
    for(let i=1;i<points.length;i++){
      length+=Math.hypot((points[i][0]-points[i-1][0])*area.ratio,points[i][1]-points[i-1][1]);
    }
    return [e.id,length];
  }));
  function shortest(adj,start,target,skip){
    const pending=new Set([start]),cost=new Map([[start,0]]),via=new Map();
    while(pending.size){
      let at=null;
      for(const id of pending)if(at===null||cost.get(id)<cost.get(at))at=id;
      if(at===target){
        const steps=[];
        while(at!==start){
          const e=via.get(at);steps.push(e);at=e.a===at?e.b:e.a;
        }
        return {length:cost.get(target),steps:steps.reverse()};
      }
      pending.delete(at);
      for(const e of adj.get(at)){
        if(e===skip)continue;
        const next=e.a===at?e.b:e.a,d=cost.get(at)+distance.get(e.id);
        if(d<(cost.get(next)??Infinity)){cost.set(next,d);via.set(next,e);pending.add(next)}
      }
    }
    return null;
  }
  function corridors(view,depot,dest){
    if(!view.depots.some(p=>p.id===depot)||dest.length!==3||new Set(dest).size!==3||
        !dest.every(id=>view.destinations(depot).some(p=>p.id===id)))
      throw Error("Choose a depot and three connected destinations inside your area.");
    const adjacent=new Map();
    for(const e of view.edges)for(const id of [e.a,e.b]){
      if(!adjacent.has(id))adjacent.set(id,[]);
      adjacent.get(id).push(e);
    }
    const selected=new Set();
    for(const id of dest){
      const main=shortest(adjacent,depot,id);
      for(const e of main.steps)selected.add(e.id);
      // Look for a mapped alternate near the middle of each corridor first.
      const middle=(main.steps.length-1)/2;
      const candidates=main.steps.map((e,i)=>({e,offset:Math.abs(i-middle)})).sort((a,b)=>a.offset-b.offset);
      for(const {e} of candidates){
        const alternate=shortest(adjacent,depot,id,e);
        if(alternate&&alternate.length<=main.length*1.45){
          for(const section of alternate.steps)selected.add(section.id);
          break;
        }
      }
    }
    return view.edges.filter(e=>selected.has(e.id));
  }
  function workspace(view,depot,dest){
    const edges=corridors(view,depot,dest);
    const [west,south,east,north]=view.bounds;
    const [w,s,e,n]=area.bounds;
    const x0=(west-w)/(e-w),y0=(n-north)/(n-s),dx=(east-west)/(e-w),dy=(north-south)/(n-s);
    const clamp=value=>Math.max(0,Math.min(1,value));
    const xy=([x,y])=>[clamp((x-x0)/dx),clamp((y-y0)/dy)];
    const ids=new Set(edges.flatMap(edge=>[edge.a,edge.b]));
    return root.TeamModel.validate({version:1,baseArea:area.id,name:byPlace.get(depot).name+" → "+dest.map(id=>byPlace.get(id).name).join(", "),
      attribution:area.attribution,license:area.license,bounds:[...view.bounds],image:null,
      ratio:Math.max(.2,Math.min(5,area.ratio*dx/dy)),
      nodes:area.nodes.filter(n=>ids.has(n.id)).map(n=>{
        const [x,y]=xy(point(n.id));return {...n,x,y,type:n.id===depot?"depot":dest.includes(n.id)?"village":"junction"};
      }),edges:edges.map(e=>({...e,shape:e.shape.map(xy),ways:[...e.ways]})),reports:[]});
  }
  root.PickerModel={inspect,corridors,workspace,latLng,point,path};
  if(typeof module!=="undefined"&&module.exports)module.exports=root.PickerModel;
})(globalThis);
