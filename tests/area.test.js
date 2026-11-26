const test=require("node:test");
const assert=require("node:assert/strict");
const model=require("../dist/team-model");
require("../dist/cachar");
const area=globalThis.CacharArea;
const {workspace,pickSection}=require("../dist/area");
const ids=area.places.map(p=>p.id);
test("all named access points are close to source labels and connected through real way geometry",()=>{
  const workspaceData=workspace(ids[0],ids.slice(1,4));
  const open=Object.fromEntries(area.edges.map(e=>[e.id,"open"]));
  const nodes=area.nodes.map(n=>({...n,type:ids.includes(n.id)&&n.id!==ids[0]?"village":"junction"}));
  const reach=Relay.analyzeNetwork(nodes,area.edges,ids[0]).access(open);
  assert.ok(area.places.every(p=>Number(p.placeId)>0&&p.offset<150));
  assert.ok(Object.values(reach).every(r=>r==="reachable"));
  assert.ok(workspaceData.edges.every(e=>e.ways.length&&e.ways.every(w=>/^\d+$/.test(w))));
  assert.ok(workspaceData.edges.some(e=>e.shape.length>5));
});
test("every available depot and three-destination combination creates an offline workspace",()=>{
  for(const id of ids){
    const dest=area.places.filter(p=>p.id!==id&&p.kind!=="town").map(p=>p.id);
    for(let i=0;i<dest.length;i++)for(let j=i+1;j<dest.length;j++)for(let k=j+1;k<dest.length;k++){
      const w=workspace(id,[dest[i],dest[j],dest[k]]);
      assert.equal(w.nodes.filter(n=>n.type==="depot")[0].id,id);
      assert.equal(w.nodes.filter(n=>n.type==="village").length,3);
      assert.equal(w.reports.length,0);
    }
  }
});
test("invalid selections are rejected and a report never changes the original area",()=>{
  assert.throws(()=>workspace(ids[0],ids.slice(0,3)));
  assert.throws(()=>workspace(ids[1],[ids[0],ids[2],ids[3]]));
  const w=workspace(ids[0],ids.slice(1,4));
  assert.deepEqual(Object.values(model.summarize(w).access),Array(3).fill("uncertain"));
  w.reports.push({road:w.edges[0].id,state:"closed",source:"Test",note:"",at:new Date().toISOString()});
  const imported=model.validate(JSON.parse(JSON.stringify(w)));
  assert.equal(model.summarize(imported).states[w.edges[0].id],"closed");
  assert.deepEqual(imported.edges[0].shape,area.edges[0].shape);
  assert.equal(workspace(ids[0],ids.slice(1,4)).reports.length,0);
});
test("road picking uses intermediate bends",()=>{
  const hits=[{id:"road",path:[[0,0],[.5,.75],[1,0]]}];
  assert.equal(pickSection(hits,50,75,100,100),"road");assert.equal(pickSection(hits,50,0,100,100),null);
});
