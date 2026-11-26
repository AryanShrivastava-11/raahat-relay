const test=require("node:test"),assert=require("node:assert/strict");
const team=require("../dist/team-model"),air=require("../dist/air-support");
require("../dist/air-desk");
const fixture=()=>globalThis.AirDesk.example("exampleRequest");
const stamp="2026-11-27T12:00:00Z";
const assess=w=>team.summarize(w).access.shelter;
test("older workspaces open and a request attaches the appropriate field evidence",()=>{
  const w=fixture(),r=w.airRequests[0];assert.equal(team.validate(w),w);
  assert.equal(r.initial.access,"isolated");assert.equal(r.initial.report.road,"Main bridge");assert.equal(r.initial.report.state,"closed");
  delete w.airRequests;assert.equal(team.validate(w),w);assert.equal(assess(w),"isolated");
});
test("a complete alternate road triggers review and the original evidence stays intact",()=>{
  const w=fixture(),r=w.airRequests[0];
  w.reports.push({...w.reports[1],state:"open",at:new Date().toISOString()});
  assert.equal(assess(w),"reachable");assert.ok(air.reviewNeeded(r,assess(w)));assert.equal(r.initial.report.state,"closed");
  air.review(r,assess(w),stamp);assert.equal(air.reviewNeeded(r,assess(w)),false);
  w.reports.push({...w.reports[1],at:new Date(Date.now()+1000).toISOString()});
  assert.ok(air.reviewNeeded(r,assess(w)));assert.equal(air.active(r),true);
  assert.equal(air.snapshot(w,team.summarize(w),"shelter").report.road,"East bypass");
});
test("an unrelated or stale road report cannot announce a reopening",()=>{
  const w=fixture(),r=w.airRequests[0];
  w.reports.push({...w.reports[1],state:"open",at:"2000-01-01T00:00:00Z"});
  assert.equal(air.reviewNeeded(r,assess(w)),false);
  w.nodes.push({id:"side",type:"village",name:"Side village",x:0,y:0});
  w.edges.push({id:"other",a:"depot",b:"side",name:"Other road"});
  w.reports.push({...w.reports[0],road:"other",state:"open",at:new Date().toISOString()});
  assert.equal(air.reviewNeeded(r,assess(w)),false);assert.equal(air.snapshot(w,team.summarize(w),"shelter").report.road,"Main bridge");
});
test("partial and full receipts reconcile and survive shift handover",()=>{
  const w=fixture(),r=w.airRequests[0];air.recordReceipt(r,25,"Shelter team",stamp);
  assert.equal(air.remaining(r),15);assert.equal(air.status(r),"Partially received");
  assert.throws(()=>air.recordReceipt(r,16,"Observer",stamp));assert.equal(air.received(r),25);
  assert.deepEqual(team.validate(JSON.parse(JSON.stringify(w))),w);
  air.recordReceipt(r,15,"Evening shift",stamp);assert.equal(air.status(r),"Received in full");
  assert.equal(air.reviewNeeded(r,"reachable"),false);assert.throws(()=>air.recordReceipt(r,1,"Observer",stamp));
});
test("closing a request preserves outstanding need and the decision",()=>{
  const w=fixture(),r=w.airRequests[0];air.recordReceipt(r,25,"Field desk",stamp);
  air.close(r,"Road team taking the balance",stamp);
  assert.equal(air.remaining(r),15);assert.equal(air.active(r),false);assert.throws(()=>air.recordReceipt(r,15,"Team",stamp));
  assert.equal(team.validate(w).airRequests[0].closed.reason,"Road team taking the balance");
});
test("import rejects malformed quantities, dates, destination IDs and duplicate requests",()=>{
  for(const edit of [r=>{r.quantity=1.5},r=>{r.weightKg=-1},r=>{r.neededBy=""},r=>{r.village="missing"},r=>{r.receipts=[{quantity:41,by:"A",at:stamp}]},r=>{r.initial.report.source=""}]){
    const w=fixture();edit(w.airRequests[0]);assert.throws(()=>team.validate(w));
  }
  const w=fixture();w.airRequests.push(structuredClone(w.airRequests[0]));assert.throws(()=>team.validate(w));
});
