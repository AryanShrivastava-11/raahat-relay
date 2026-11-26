const test=require("node:test");
const assert=require("node:assert/strict");
require("../dist/regional");
const team=require("../dist/team-model");
const picker=require("../dist/picker-model");
const A=globalThis.RegionalArea;
const full=picker.inspect(A.bounds),west=picker.inspect([92.84,24.69,92.94,24.76]);
const sonai=A.places.find(p=>p.name==="Sonai").id;
function ids(view){return view.destinations(sonai).slice(0,3).map(p=>p.id)}
test("the viewport clips to coverage and excludes sections with bends outside it",()=>{
  assert.deepEqual(picker.inspect([-180,-90,180,90]).bounds,A.bounds);
  assert.equal(full.visible.length,14);assert.ok(west.edges.length<full.edges.length);
  for(const edge of west.edges)for(const p of picker.path(edge)){
    const [lat,lon]=picker.latLng(p);
    assert.ok(lon>=west.bounds[0]&&lon<=west.bounds[2]&&lat>=west.bounds[1]&&lat<=west.bounds[3]);
  }
  assert.ok(west.depots.length<west.visible.length);
  const outside=west.visible.find(p=>!west.depots.includes(p));
  assert.ok(!west.destinations(sonai).includes(outside));
  const tiny=picker.inspect([92.88,24.71,92.881,24.711]);assert.equal(tiny.depots.length,0);
});
test("choices produce different viable corridors with real source geometry",()=>{
  const w=picker.workspace(west,sonai,ids(west));
  const other=picker.workspace(west,sonai,west.destinations(sonai).slice(-3).map(p=>p.id));
  assert.notDeepEqual(w.edges.map(e=>e.id),other.edges.map(e=>e.id));
  assert.ok(w.edges.length<west.edges.length);
  assert.ok(w.edges.every(e=>west.edges.some(s=>s.id===e.id)&&e.ways.length>0));
  assert.deepEqual(Object.values(team.summarize(w).access),Array(3).fill("uncertain"));
  const open=Object.fromEntries(w.edges.map(e=>[e.id,"open"]));
  assert.deepEqual(Object.values(Relay.analyzeNetwork(w.nodes,w.edges,sonai).access(open)),Array(3).fill("reachable"));
  assert.deepEqual(w.bounds,west.bounds);assert.ok(w.edges.some(e=>e.shape.length));
});
test("regional reports and geography survive export and invalid selections are rejected",()=>{
  const dest=ids(west),w=picker.workspace(west,sonai,dest);
  w.reports.push({road:w.edges[0].id,state:"closed",source:"Test team",at:new Date().toISOString(),note:"QA"});
  const copy=team.validate(JSON.parse(JSON.stringify(w)));
  assert.deepEqual(copy,w);assert.equal(team.summarize(copy).states[w.edges[0].id],"closed");
  assert.equal(picker.workspace(west,sonai,dest).reports.length,0);
  assert.throws(()=>picker.workspace(west,sonai,[dest[0],dest[0],dest[2]]));
  assert.throws(()=>picker.workspace(west,sonai,[sonai,...dest.slice(1)]));
  assert.throws(()=>picker.workspace(west,sonai,[...dest.slice(1),"outside"]));
  assert.throws(()=>team.validate({...w,bounds:[0,0,0,0]}));
});
