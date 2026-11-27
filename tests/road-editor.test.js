const test=require("node:test"),assert=require("node:assert/strict");
const edits=require("../dist/road-editor"),model=require("../dist/team-model");
function fixture(){
  return {version:1,image:null,ratio:1,name:"Local grid",
    nodes:[{id:"a",name:"Depot",type:"depot",x:0,y:0},{id:"b",name:"North",type:"junction",x:0,y:1},
      {id:"c",name:"Shelter",type:"village",x:1,y:0},{id:"d",name:"South",type:"junction",x:1,y:1}],
    edges:[{id:"west",name:"West",a:"a",b:"b",shape:[[0,.3],[0,.7]]},{id:"east",name:"East",a:"c",b:"d"}],
    reports:[{road:"west",state:"closed",note:"Approach blocked",source:"Desk",at:"2026-01-01T10:00Z"}]};
}
function ids(){let i=0;return ()=>"new"+(++i)}
test("a traced cross street joins two existing road interiors and keeps its bends in the export",()=>{
  const w=fixture(),start=edits.snap(w,.004,.51,500,500),end=edits.snap(w,.998,.4,500,500);
  assert.equal(start.edge,"west");assert.equal(end.edge,"east");
  const road=edits.connect(w,start,end,[{x:.42,y:.66}],"Cross street",ids());
  assert.equal(w.edges.length,5);
  assert.deepEqual(edits.path(w,w.edges.find(e=>e.id===road)),[[0,.51],[.42,.66],[1,.4]]);
  assert.deepEqual(w.edges.filter(e=>e.name==="West").map(e=>e.shape),[[[0,.3]],[[0,.7]]]);
  assert.equal(w.archivedReports[0].reason,"split");assert.equal(w.reports.length,0);
  assert.equal(model.summarize(w).access.c,"uncertain");
  assert.deepEqual(model.validate(JSON.parse(JSON.stringify(w))),w);
  edits.remove(w,road,"deleted");assert.equal(model.summarize(w).access.c,"unmapped");
});
test("two endpoints on the same section split once in geometry order without duplicating history",()=>{
  const w=fixture(),start=edits.snap(w,0,.8,500,500),end=edits.snap(w,0,.2,500,500);
  edits.connect(w,start,end,[{x:.2,y:.6}],"Detour",ids());
  assert.equal(w.edges.filter(e=>e.name==="West").length,3);
  assert.equal(w.archivedReports.length,1);
  assert.doesNotThrow(()=>model.validate(w));
});
test("an added destination attaches to the section, a near-endpoint reuses the existing place",()=>{
  const w=fixture();
  assert.equal(edits.snap(w,.001,.001,500,500).node,"a");
  assert.equal(edits.snap(w,.25,.5,500,500),null);
  const [id]=edits.attach(w,[{...edits.snap(w,0,.45,500,500),type:"village",name:"School"}],ids());
  assert.equal(model.summarize(w).access[id],"uncertain");
  assert.equal(w.edges.filter(e=>e.a===id||e.b===id).length,2);
});
test("removal preserves observations and other roads and cannot delete a nonexistent section",()=>{
  const w=fixture();edits.remove(w,"west","deleted");
  assert.equal(w.edges[0].id,"east");
  assert.deepEqual(w.archivedReports[0],{...fixture().reports[0],roadName:"West",reason:"deleted"});
  assert.doesNotThrow(()=>model.validate(w));assert.throws(()=>edits.remove(w,"west","deleted"));
});
test("older map names group only generated numbered sections, preserving custom names",()=>{
  const w={baseArea:"osm-selection-v1"};
  assert.equal(edits.streetName(w,{name:"60 Feet Road · 4",ways:["1"]}),"60 Feet Road");
  assert.equal(edits.streetName(w,{name:"Team Road · 4"}),"Team Road · 4");
});
