(function(root){
  "use strict";
  const relay=root.Relay || require("./engine");
  const statuses=["open","closed","unknown"];
  function check(ok,message){if(!ok)throw new Error(message)}
  function name(value,limit){return typeof value==="string"&&value.trim().length>0&&value.length<=limit}
  function validate(w){
    check(w?.version===1 && name(w.name,80),"Choose a Raahat Relay workspace export with a map name.");
    check(w.image===null || (typeof w.image==="string"&&w.image.length<1300000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(w.image)),"The map image must be a supported offline JPEG.");
    check(Number.isFinite(w.ratio)&&w.ratio>=0.2&&w.ratio<=5,"Invalid map dimensions.");
    const regional=w.baseArea==="cachar-window-v1";
    const world=w.baseArea==="osm-selection-v1";
    const nodeLimit=(regional||world)?160:120;
    check(Array.isArray(w.nodes)&&w.nodes.length<=nodeLimit&&Array.isArray(w.edges)&&w.edges.length<=240&&Array.isArray(w.reports)&&w.reports.length<=2000,"This local workspace supports "+nodeLimit+" places, 240 roads and 2,000 reports.");
    if(w.baseArea!==undefined)check((regional||world||w.baseArea==="sonai-cachar-v1")&&w.license==="ODbL-1.0"&&w.attribution==="© OpenStreetMap contributors","Unsupported area or missing source attribution.");
    if(regional){
      const b=w.bounds,extent=root.RegionalArea?.bounds;
      check(extent && Array.isArray(b) && b.length===4 && b.every(Number.isFinite) &&
        b[0]>=extent[0] && b[1]>=extent[1] && b[2]<=extent[2] && b[3]<=extent[3] &&
        b[2]-b[0]>1e-7 && b[3]-b[1]>1e-7,"Invalid geographic coverage for the selected area.");
    }
    if(world){
      const b=w.bounds;
      check(Array.isArray(b)&&b.length===4&&b.every(Number.isFinite)&&b[0]>=-180&&b[2]<=180&&b[1]>=-85.1&&b[3]<=85.1&&b[0]<b[2]&&b[1]<b[3],"Invalid geographic selection.");
      check(Array.isArray(w.context)&&w.context.length<=2500&&w.context.every(line=>Array.isArray(line)&&line.length>=2&&line.every(p=>Array.isArray(p)&&p.length===2&&p.every(v=>Number.isFinite(v)&&v>=0&&v<=1)))&&w.context.reduce((n,line)=>n+line.length,0)<=5000,"Invalid offline reference roads.");
    }
    const ids=new Set();
    function id(value){check(typeof value==="string"&&/^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/.test(value)&&!Object.hasOwn(Object.prototype,value)&&!ids.has(value),"Every place and road needs a unique ID.");ids.add(value)}
    for(const n of w.nodes){
      id(n.id);check(name(n.name,80)&&["depot","village","junction"].includes(n.type),"Invalid place name or type.");
      check([n.x,n.y].every(v=>Number.isFinite(v)&&v>=0&&v<=1),"Place positions must lie on the map.");
    }
    check(!w.nodes.length || w.nodes.filter(n=>n.type==="depot").length===1,"The map needs one relief depot.");
    const places=new Set(ids);
    for(const e of w.edges){
      if(e.shape!==undefined)check(Array.isArray(e.shape)&&e.shape.length<=3000&&e.shape.every(p=>Array.isArray(p)&&p.length===2&&p.every(v=>Number.isFinite(v)&&v>=0&&v<=1)),"Invalid road geometry.");
      if(e.street!==undefined)check(name(e.street,80),"Invalid street name.");
      id(e.id);check(name(e.name,80)&&places.has(e.a)&&places.has(e.b)&&e.a!==e.b,"A road must join two different places on this map.");
    }
    const roads=new Set(w.edges.map(e=>e.id));
    const validReport=r=>r&&statuses.includes(r.state)&&name(r.source,80)&&typeof r.note==="string"&&r.note.length<=400&&typeof r.at==="string"&&Number.isFinite(Date.parse(r.at));
    for(const r of w.reports)check(validReport(r)&&roads.has(r.road),"Invalid road report.");
    if(w.archivedReports!==undefined){
      check(Array.isArray(w.archivedReports)&&w.reports.length+w.archivedReports.length<=2000,"This map supports 2,000 reports including history.");
      for(const r of w.archivedReports)check(validReport(r)&&name(r.roadName,80)&&name(r.road,64)&&["split","deleted"].includes(r.reason),"Invalid archived road report.");
    }
    (root.AirSupport||require("./air-support")).validate(w);
    return w;
  }
  function summarize(w){
    const states=Object.fromEntries(w.edges.map(e=>[e.id,"unknown"])),latest=new Map();
    for(const r of w.reports){
      if(!latest.has(r.road)||Date.parse(r.at)>=Date.parse(latest.get(r.road).at)){latest.set(r.road,r);states[r.road]=r.state}
    }
    const depot=w.nodes.find(n=>n.type==="depot");
    if(!depot)return {states,latest,access:{},rank:[]};
    const graph=relay.analyzeNetwork(w.nodes,w.edges,depot.id);
    const access=graph.access(states);
    const mapped=graph.access(Object.fromEntries(w.edges.map(e=>[e.id,"open"])));
    for(const [id,status] of Object.entries(mapped))if(status==="isolated")access[id]="unmapped";
    return {states,latest,access,rank:graph.rank(states)};
  }
  function roadImpact(ranking,roadId){
    const check=ranking.find(item=>item.id===roadId);
    const affected=new Set(check?[...check.open,...check.closed]:[]);
    return {check,affected};
  }
  const api={validate,summarize,roadImpact};root.TeamModel=api;
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(globalThis);
