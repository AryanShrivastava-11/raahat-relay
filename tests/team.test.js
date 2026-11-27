const test=require("node:test"), assert=require("node:assert/strict");
const {validate,summarize,roadImpact}=require("../dist/team-model");
const base=()=>({
  version:1,name:"Local network",image:null,ratio:1.5,
  nodes:[["store","depot"],["bank","village"],["hill","village"]].map(([id,type],i)=>({id,type,x:i/3,y:.5,name:id})),
  edges:[{id:"bridge",name:"Bridge",a:"store",b:"bank"}],reports:[]
});
function add(w,state,at){w.reports.push({road:"bridge",state,at,source:"Volunteer A",note:"Truck observation"})}
test("a custom depot ID works; roads begin unknown; disconnected villages are unmapped",()=>{
  const m=summarize(validate(base()));
  assert.deepEqual(m.access,{bank:"uncertain",hill:"unmapped"});
  assert.deepEqual(m.rank[0].open,["bank"]);assert.deepEqual(m.rank[0].closed,["bank"]);
});
test("later observation wins even when an older report is entered last",()=>{
  const w=base();add(w,"closed","2026-11-26T10:05Z");add(w,"open","2026-11-26T09:00Z");
  assert.equal(summarize(w).access.bank,"isolated");
  add(w,"unknown","2026-11-26T10:10Z");assert.equal(summarize(w).access.bank,"uncertain");
});
test("snapshot roundtrip preserves reports and graph results",()=>{
  const w=base();add(w,"open","2026-11-26T09:00Z");
  assert.deepEqual(summarize(validate(JSON.parse(JSON.stringify(w)))),summarize(w));
});
test("an incomplete map can be saved and extended",()=>{
  const w={...base(),nodes:[],edges:[]};assert.deepEqual(summarize(validate(w)).access,{});
});
test("reject invalid imports without altering the active map",()=>{
  for(const change of [w=>w.edges[0].b="absent",w=>w.nodes[1].id="store",w=>w.nodes[0].x=NaN,w=>w.nodes[1].type="depot",w=>w.image="https://example.com/map",w=>add(w,"bad","today")]){
    const w=base();change(w);assert.throws(()=>validate(w));
  }
});

test("road explanations and highlights follow the selected road and clear after verification",()=>{
  const w=base();
  w.edges.push({id:"pass",name:"Hill pass",a:"bank",b:"hill"});
  const ranking=summarize(w).rank;
  const bridge=roadImpact(ranking,"bridge");
  assert.deepEqual(bridge.check.open,["bank"]);
  assert.deepEqual(bridge.check.closed,["bank","hill"]);
  assert.deepEqual([...bridge.affected],["bank","hill"]);
  const pass=roadImpact(ranking,"pass");
  assert.deepEqual(pass.check.open,[]);
  assert.deepEqual(pass.check.closed,["hill"]);
  assert.deepEqual([...pass.affected],["hill"]);
  add(w,"closed","2026-11-26T10:00Z");
  assert.deepEqual(roadImpact(summarize(w).rank,"bridge"),{check:undefined,affected:new Set()});
});
