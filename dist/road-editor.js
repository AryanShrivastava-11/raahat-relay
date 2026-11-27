/* Editing uses the same road geometry that the field desk draws. */
(function(root){
  "use strict";
  function streetName(w,edge){
    if(edge.street)return edge.street;
    if(w.baseArea==="osm-selection-v1"&&Array.isArray(edge.ways)){
      const name=edge.name.replace(/ · \d+$/,"");
      return name==="Road"?"Unnamed road":name;
    }
    return edge.name;
  }
  function path(w,edge){
    const a=w.nodes.find(n=>n.id===edge.a),b=w.nodes.find(n=>n.id===edge.b);
    return [[a.x,a.y],...(edge.shape||[]),[b.x,b.y]];
  }
  function snap(w,x,y,width,height){
    const distance=(px,py)=>Math.hypot((px-x)*width,(py-y)*height);
    let nearest=null,limit=9;
    for(const n of w.nodes){
      const d=distance(n.x,n.y);
      if(d<=limit){limit=d;nearest={node:n.id,x:n.x,y:n.y}}
    }
    if(nearest)return nearest;
    limit=10;
    for(const edge of w.edges){
      const line=path(w,edge);
      for(let i=1;i<line.length;i++){
        const [ax,ay]=line[i-1],[bx,by]=line[i];
        const dx=(bx-ax)*width,dy=(by-ay)*height;
        const t=Math.max(0,Math.min(1,((x-ax)*width*dx+(y-ay)*height*dy)/(dx*dx+dy*dy||1)));
        const px=ax+(bx-ax)*t,py=ay+(by-ay)*t,d=distance(px,py);
        if(d<limit){
          limit=d;
          if(i===1&&t===0)nearest={node:edge.a,x:px,y:py};
          else if(i===line.length-1&&t===1)nearest={node:edge.b,x:px,y:py};
          else nearest={edge:edge.id,offset:i-1+t,x:px,y:py};
        }
      }
    }
    return nearest;
  }
  function remove(w,id,reason){
    const edge=w.edges.find(e=>e.id===id);
    if(!edge)throw Error("This road section is no longer on the map.");
    const reports=w.reports.filter(r=>r.road===id);
    if(reports.length){
      w.archivedReports??=[];
      for(const r of reports)w.archivedReports.push({...r,roadName:edge.name,reason});
      w.reports=w.reports.filter(r=>r.road!==id);
    }
    w.edges=w.edges.filter(e=>e.id!==id);
  }
  // Insert junctions in geometry order, including when both ends of a trace
  // land on the same original road. Unlocated reports stay in the history.
  function attach(w,points,uid){
    const splits=new Map();
    const ids=points.map(p=>{
      if(p.node)return p.node;
      const id=uid();
      w.nodes.push({id,x:p.x,y:p.y,type:p.type||"junction",name:p.name||("Junction "+(w.nodes.length+1))});
      if(!splits.has(p.edge))splits.set(p.edge,[]);
      splits.get(p.edge).push({...p,node:id});
      return id;
    });
    for(const [id,anchors] of splits){
      const edge=w.edges.find(e=>e.id===id),line=path(w,edge);
      const endpoints=[{node:edge.a,offset:0},...anchors.sort((a,b)=>a.offset-b.offset),{node:edge.b,offset:line.length-1}];
      remove(w,id,"split");
      for(let i=1;i<endpoints.length;i++){
        const a=endpoints[i-1],b=endpoints[i];
        const shape=line.slice(Math.floor(a.offset)+1,Math.ceil(b.offset));
        w.edges.push({...edge,id:uid(),a:a.node,b:b.node,shape});
      }
    }
    return ids;
  }
  function connect(w,start,end,bends,name,uid){
    if(Math.hypot((start.x-end.x)*w.ratio,start.y-end.y)<1e-6)throw Error("Choose two different endpoints.");
    const [a,b]=attach(w,[start,end],uid);
    const edge={id:uid(),a,b,name,shape:bends.map(p=>[p.x,p.y])};
    w.edges.push(edge);
    return edge.id;
  }
  const api={streetName,path,snap,remove,attach,connect};
  root.RoadEdit=api;
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(globalThis);
