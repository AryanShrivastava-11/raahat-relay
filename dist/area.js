/* Offline pilot area. The embedded OSM extract contains topology only. */
(function(root){
  "use strict";
  const A=root.CacharArea;
  const credit='<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a> · ODbL 1.0';
  function initial(depot=A.places[0].id){
    return A.places.filter(p=>p.id!==depot && p.kind!=="town").slice(0,3).map(p=>p.id);
  }
  function workspace(depot,destinations){
    const places=new Map(A.places.map(p=>[p.id,p]));
    if(!places.has(depot)||destinations.length!==3||new Set([depot,...destinations]).size!==4||
       !destinations.every(id=>places.has(id)&&places.get(id).kind!=="town"))throw Error("Choose a depot and three distinct village or hamlet access points.");
    const nodes=A.nodes.map(n=>({...n,type:n.id===depot?"depot":destinations.includes(n.id)?"village":"junction"}));
    return root.TeamModel.validate({version:1,name:places.get(depot).name+" depot · Cachar",image:null,ratio:A.ratio,
      baseArea:A.id,attribution:A.attribution,license:A.license,bounds:A.bounds.slice(),nodes,
      edges:structuredClone(A.edges),reports:[]});
  }
  function backdrop(ctx,width,height,source,bounds){
    ctx.fillStyle="#183a32";ctx.fillRect(0,0,width,height);
    const [w,s,e,n]=source.bounds,[west,south,east,north]=bounds||source.bounds;
    ctx.save();
    ctx.translate(width*(w-west)/(east-west),height*(north-n)/(north-south));
    const sx=width*(e-w)/(east-west),sy=height*(n-s)/(north-south);
    for(const [key,color,thickness] of [["roads","#486256",.65],["water","#477e82",2.2]]){
      ctx.strokeStyle=color;ctx.lineWidth=thickness;ctx.beginPath();
      for(const path of source.context[key])path.forEach(([x,y],i)=>i?ctx.lineTo(x*sx,y*sy):ctx.moveTo(x*sx,y*sy));
      ctx.stroke();
    }
    ctx.restore();
  }
  function paint(canvas,data,states,selected){
    const box=canvas.getBoundingClientRect();if(!box.width||!box.height)return [];
    const width=box.width,height=box.height,dpr=Math.min(devicePixelRatio||1,2);
    canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
    const ctx=canvas.getContext("2d");ctx.scale(dpr,dpr);
    const source=data.baseArea==="osm-selection-v1"
      ?{bounds:data.bounds,places:[],context:{roads:data.context,water:[]}}
      :data.baseArea===root.RegionalArea?.id&&root.RegionalArea?root.RegionalArea:A;
    backdrop(ctx,width,height,source,source===A?A.bounds:data.bounds);
    const byId=new Map(data.nodes.map(n=>[n.id,n])),hits=[];
    // Paint the active road last so picking a road in the list reveals it.
    const ordered=data.edges.filter(e=>e.id!==selected).concat(data.edges.filter(e=>e.id===selected));
    for(const e of ordered){
      const a=byId.get(e.a),b=byId.get(e.b),active=e.id===selected;
      const path=[[a.x,a.y],...(e.shape||[]),[b.x,b.y]];
      const status=states?.[e.id];
      ctx.beginPath();ctx.lineCap="round";ctx.lineJoin="round";
      path.forEach(([x,y],i)=>i?ctx.lineTo(x*width,y*height):ctx.moveTo(x*width,y*height));
      ctx.setLineDash([]);ctx.lineWidth=active?5:2.8;ctx.strokeStyle="#19372d";ctx.stroke();
      ctx.lineWidth=active?3:1.5;ctx.strokeStyle=active?"#ffffff":({open:"#a7e69b",unknown:"#e7ba76",closed:"#ef877c"})[status]||"#c4d4a8";
      if(status==="unknown"&&!active)ctx.setLineDash([4,3]);
      ctx.stroke();ctx.setLineDash([]);hits.push({id:e.id,path});
    }
    const activeEdge=data.edges.find(e=>e.id===selected);
    const marked=data.nodes.filter(n=>n.type!=="junction"||source.places.some(p=>p.id===n.id)||activeEdge?.a===n.id||activeEdge?.b===n.id);
    const occupied=[];ctx.font="600 12px system-ui";ctx.textAlign="center";
    for(const n of marked.sort((a,b)=>(a.type==="junction")-(b.type==="junction"))){
      const x=n.x*width,y=n.y*height;ctx.beginPath();ctx.fillStyle=n.type==="depot"?"#fb9672":n.type==="village"?"#fee29c":"#b2c7b8";
      if(n.type==="depot"){ctx.rect(x-5,y-5,10,10)}else ctx.arc(x,y,n.type==="village"?4.7:2.8,0,Math.PI*2);
      ctx.fill();ctx.strokeStyle="#143328";ctx.lineWidth=1.5;ctx.stroke();
      const half=ctx.measureText(n.name).width/2+3,lx=Math.max(half,Math.min(width-half,x));
      for(const offset of [-10,18,-24,31]){
        const ly=y+offset,rect=[lx-half,ly-12,lx+half,ly+3];
        if(rect[1]<1||rect[3]>height||occupied.some(b=>b[0]<rect[2]&&b[2]>rect[0]&&b[1]<rect[3]&&b[3]>rect[1]))continue;
        ctx.strokeStyle="#18382e";ctx.lineWidth=3;ctx.strokeText(n.name,lx,ly);ctx.fillStyle="#f5f6e8";ctx.fillText(n.name,lx,ly);occupied.push(rect);break;
      }
    }
    return hits;
  }
  function pickSection(hits,x,y,width,height){
    let best=null,bestDist=10;
    for(const {id,path} of hits)for(let i=1;i<path.length;i++){
      const ax=path[i-1][0]*width,ay=path[i-1][1]*height,dx=path[i][0]*width-ax,dy=path[i][1]*height-ay;
      const f=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy||1)));
      const d=Math.hypot(ax+f*dx-x,ay+f*dy-y);if(d<bestDist){bestDist=d;best=id}
    }
    return best;
  }
  function demo(){const depot=A.places[0].id;return {...workspace(depot,initial(depot)),name:"Sonai demo · Cachar"}}
  function isDemo(map){
    if(map?.baseArea!=="sonai-cachar-v1")return false;
    if(map.name==="Sonai demo · Cachar")return true;
    // Earlier releases saved the prepared example under the depot name.
    if(map.name!=="Sonai depot · Cachar")return false;
    const expected=demo().nodes.filter(n=>n.type!=="junction");
    return expected.every(e=>map.nodes.some(n=>n.id===e.id&&n.type===e.type));
  }
  root.AreaDesk={workspace,demo,isDemo,paint,pickSection,credit};
  if(typeof module!=="undefined"&&module.exports)module.exports=root.AreaDesk;
})(globalThis);
