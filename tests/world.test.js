const test=require("node:test"),assert=require("node:assert/strict");
const model=require("../dist/team-model"),world=require("../dist/world-roads"),services=require("../dist/world-services");
require("../dist/cachar");const area=require("../dist/area");
const bounds=[-9,40,-8.99,40.01];
const node=(id,lat,lon)=>({type:"node",id,lat,lon});
const way=(id,nodes,tags={})=>({type:"way",id,nodes,tags:{highway:"residential",...tags}});
const fixture={elements:[node(1,40.002,-8.998),node(2,40.003,-8.998),node(3,40.004,-8.998),
  node(4,40.003,-8.9975),node(5,40.008,-8.992),node(6,40.009,-8.992),
  way(10,[1,2,3],{name:"Main"}),way(11,[1,4,3],{name:"Detour"}),way(12,[5,6]),
  way(13,[3,5],{oneway:"yes"}),way(14,[3,6],{access:"private"})]};
const net=world.network(fixture,bounds);
function stop(lat,lon,name){return {...world.snap(net,[lat,lon]),name}}
test("world road selection uses shared nodes and retains valid alternate corridors",()=>{
  const stops=[stop(40.002,-8.998,"Depot"),stop(40.004,-8.998,"Shelter")];
  const w=world.workspace(net,stops,"Service area");
  assert.deepEqual(w.bounds,bounds);assert.ok(w.edges.some(e=>e.ways.includes("10")));assert.ok(w.edges.some(e=>e.ways.includes("11")));
  assert.deepEqual(Object.values(model.summarize(w).access),["uncertain"]);assert.equal(w.reports.length,0);
  w.reports.push({road:w.edges[0].id,state:"closed",source:"Test",note:"",at:new Date().toISOString()});
  assert.deepEqual(model.validate(JSON.parse(JSON.stringify(w))),w);
});
test("two stops can snap to the same road segment and retain their names",()=>{
  const selected=[stop(40.0022,-8.998,"Depot A"),stop(40.0027,-8.998,"School gate")];
  const w=world.workspace(net,selected,"Porto route");
  assert.ok(w.nodes.some(n=>n.type==="village"&&n.name==="School gate"));
  assert.ok(w.edges.some(e=>e.a.includes("stop")&&e.b.includes("stop")));assert.equal(w.attribution,"© OpenStreetMap contributors");
});
test("restrictive roads, disconnected stops, distant taps and empty areas are handled",()=>{
  assert.ok(net.segments.every(e=>!["13","14"].includes(e.way)));
  assert.throws(()=>world.workspace(net,[stop(40.002,-8.998),stop(40.008,-8.992)],"Area"),/no connected/);
  assert.throws(()=>world.snap(net,[40.5,-8.5]),/150 metres/);
  assert.throws(()=>world.network({elements:[]},bounds),/No eligible/);
  assert.throws(()=>world.workspace(net,[stop(40.002,-8.998),stop(40.002,-8.998)],"Area"),/distinct/);
});
test("world bounds limit request size and coordinate input works without geocoding",async()=>{
  assert.equal(services.dimensions(bounds).ok,true);assert.equal(services.dimensions([-160,-70,160,70]).ok,false);
  assert.deepEqual(await services.search("-23.55, -46.63",new AbortController().signal),[{lat:-23.55,lon:-46.63,label:"-23.55, -46.63"}]);
  await assert.rejects(services.search("98, 200",new AbortController().signal),/latitude/);
});
test("saved Sonai example recognition includes the legacy default but excludes custom areas",()=>{
  const w=area.demo();assert.ok(area.isDemo(w));w.name="Sonai depot · Cachar";assert.ok(area.isDemo(w));
  for(const n of w.nodes)if(n.type==="village"){n.type="junction";break}
  assert.equal(area.isDemo(w),false);assert.equal(area.isDemo({...w,baseArea:"osm-selection-v1"}),false);
});

test("connected cross streets between selected corridors survive alongside the first detour",()=>{
  const rows=6,cols=3,elements=[];
  const id=(r,c)=>r*cols+c+1;
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)elements.push(node(id(r,c),40.001+r*.001,-8.999+c*.0008));
  for(let c=0;c<cols;c++)elements.push(way(101+c,Array.from({length:rows},(_,r)=>id(r,c)),{name:"Avenue "+c}));
  for(let r=0;r<rows;r++)elements.push(way(201+r,[id(r,0),id(r,1),id(r,2)],{name:"Cross "+r}));
  const grid=world.network({elements},bounds);
  const stops=[[0,0],[0,2],[5,0],[5,2]].map(([r,c])=>world.snap(grid,[40.001+r*.001,-8.999+c*.0008]));
  const w=world.workspace(grid,stops,"Grid");
  for(let r=0;r<rows;r++)assert.ok(w.edges.some(e=>e.street==="Cross "+r));
  assert.doesNotThrow(()=>model.validate(w));
});
