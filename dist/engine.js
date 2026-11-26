/* Shared, deterministic road analysis for the browser and the Node test runner. */
(function (root) {
  "use strict";
  const nodes = [
    {id:"depot", name:"Relief depot", x:145,y:245,type:"depot"},
    {id:"north",name:"Upper junction",x:298,y:147,type:"junction"},
    {id:"east",name:"East junction",x:536,y:185,type:"junction"},
    {id:"south",name:"Canal junction",x:363,y:337,type:"junction"},
    {id:"spur",name:"Hill junction",x:700,y:295,type:"junction"},
    {id:"v1",name:"Banshpara",x:125,y:110,type:"village"},
    {id:"v2",name:"Sonapur",x:295,y:66,type:"village"},
    {id:"v3",name:"Madhabpur",x:175,y:356,type:"village"},
    {id:"v4",name:"Ujanpara",x:521,y:70,type:"village"},
    {id:"v5",name:"Kamaltola",x:745,y:144,type:"village"},
    {id:"v6",name:"Dhankandi",x:620,y:251,type:"village"},
    {id:"v7",name:"Rupnagar",x:507,y:361,type:"village"},
    {id:"v8",name:"Charpara",x:790,y:358,type:"village"}
  ];
  const edges = [
    ["northway","Depot road","depot","north","open",[[200,231],[216,192],[269,179]]],
    ["west","West lane","north","v1","open",[[255,137],[211,153],[161,117]]],
    ["ridge","Ridge road","north","v2","open",[[312,113],[285,91]]],
    ["orchard","Orchard lane","depot","v3","open",[[122,285],[167,310]]],
    ["canalway","Canal approach","depot","south","open",[[234,272],[258,314],[326,310]]],
    ["market","Market Bridge","north","east","unknown",[[341,154],[373,183],[415,176],[468,192]]],
    ["tea","Tea estate road","east","v4","open",[[549,151],[516,133],[536,103]]],
    ["school","School road","east","v5","open",[[587,170],[609,139],[663,152],[694,131]]],
    ["eastway","East lane","east","v6","open",[[546,221],[582,217]]],
    ["canal","Canal Road","south","v7","unknown",[[399,324],[436,348],[468,339]]],
    ["ford","Old Ford","v7","spur","unknown",[[557,340],[597,347],[649,317]]],
    ["hill","Hill Pass","spur","v6","unknown",[[667,280],[648,253]]],
    ["char","Charpara embankment","spur","v8","closed",[[746,305],[740,330]]]
  ].map(([id,name,a,b,state,bends])=>({id,name,a,b,state,bends}));
  const villages=nodes.filter(n=>n.type==="village");
  const answers={
    market:{state:"open",text:"A loaded supply truck crossed Market Bridge and reached the east junction."},
    canal:{state:"closed",text:"Standing water blocks the canal turn. Trucks cannot reach Rupnagar by this road."},
    ford:{state:"closed",text:"The ford is submerged. The field team confirmed that trucks cannot cross."},
    hill:{state:"open",text:"A truck made it through Hill Pass from the hill junction to Dhankandi."}
  };
  const budget=3;
  function states(reports=[]){
    const map=Object.fromEntries(edges.map(e=>[e.id,e.state]));
    for(const id of reports) if(answers[id]) map[id]=answers[id].state;
    return map;
  }
  function analyzeNetwork(nodes,edges,depotId){
    const villages=nodes.filter(n=>n.type==="village");
    function walk(map, allowUnknown){
      const graph=new Map(nodes.map(n=>[n.id,[]]));
      for(const e of edges) if(map[e.id]==="open" || (allowUnknown && map[e.id]==="unknown")){
        graph.get(e.a).push(e.b);graph.get(e.b).push(e.a);
      }
      const visited=new Set([depotId]),queue=[depotId];
      for(let i=0;i<queue.length;i++) for(const next of graph.get(queue[i])) {
        if(!visited.has(next)){visited.add(next);queue.push(next);}
      }
      return visited;
    }
    function access(map){
      const open=walk(map,false), possible=walk(map,true);
      return Object.fromEntries(villages.map(v=>[v.id,open.has(v.id)?"reachable":possible.has(v.id)?"uncertain":"isolated"]));
    }
    function rank(map){
      const before=access(map);
      return edges.filter(e=>map[e.id]==="unknown").map(e=>{
        function newly(state){
          const after=access({...map,[e.id]:state});
          return villages.filter(v=>before[v.id]==="uncertain" && after[v.id]!=="uncertain").map(v=>v.id);
        }
        const open=newly("open"),closed=newly("closed");
        return {id:e.id,open,closed,minimum:Math.min(open.length,closed.length),sum:open.length+closed.length};
      }).sort((a,b)=> b.minimum-a.minimum || b.sum-a.sum || a.id.localeCompare(b.id));
    }
    return {access,rank};
  }
  const {access,rank}=analyzeNetwork(nodes,edges,"depot");
  function topChoices(ranked){
    if(!ranked.length)return [];
    const first=ranked[0];
    return ranked.filter(r=>r.minimum===first.minimum && r.sum===first.sum);
  }
  function sanitize(input){
    if(!Array.isArray(input))return [];
    return [...new Set(input.filter(id=>typeof id==="string" && Object.hasOwn(answers,id)))].slice(0,budget);
  }
  const api={nodes,edges,villages,answers,budget,states,access,rank,sanitize,analyzeNetwork,topChoices};
  root.Relay=api;
  if(typeof module!=="undefined" && module.exports)module.exports=api;
})(globalThis);
