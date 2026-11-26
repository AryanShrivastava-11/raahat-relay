const test=require("node:test");
const assert=require("node:assert/strict");
const R=require("../dist/engine");
const base=R.states();
const unknown=R.edges.filter(e=>e.state==="unknown").map(e=>e.id);
test("all edge endpoints exist and scenario identifiers are unique",()=>{
  for(const collection of [R.nodes,R.edges])assert.equal(new Set(collection.map(v=>v.id)).size,collection.length);
  for(const e of R.edges)for(const id of [e.a,e.b])assert.ok(R.nodes.some(n=>n.id===id));
});
test("briefing counts match the network",()=>{
  const a=Object.values(R.access(base));
  assert.deepEqual(["reachable","uncertain","isolated"].map(s=>a.filter(v=>v===s).length),[3,4,1]);
});
test("ranking checks both outcomes without access to hidden volunteer answers",()=>{
  const [top]=R.rank(base);
  assert.equal(top.id,"market");assert.equal(top.open.length,3);assert.equal(top.closed.length,0);
  assert.equal(base.market,"unknown");
});
test("a bypass with unverified roads keeps access uncertain after a closure",()=>{
  assert.equal(R.access({...base,market:"closed"}).v4,"uncertain");
  assert.equal(R.access({...base,market:"closed",ford:"closed"}).v4,"isolated");
});
test("an entirely confirmed detour restores access",()=>{
  assert.equal(R.access({...base,market:"closed",canal:"open",ford:"open",hill:"open"}).v4,"reachable");
});
test("untrusted saved state cannot exceed the budget or repeat a call",()=>{
  assert.deepEqual(R.sanitize(["market","bad","market","__proto__","canal","ford","hill"]),["market","canal","ford"]);
  assert.deepEqual(R.sanitize({}),[]);
});
test("replaying a report changes only its crossing and undo restores initial state",()=>{
  assert.deepEqual(R.states(["market"]),{...base,market:"open"});
  const calls=["market","canal"];calls.pop();assert.equal(R.states(calls).canal,"unknown");
});
test("every definite classification matches every fully specified compatible network",()=>{
  // Exhaust all 3^4 partial states against all 2^4 complete states.
  for(let i=0;i<3**unknown.length;i++){
    const partial={...base};
    unknown.forEach((id,j)=>partial[id]=["unknown","open","closed"][Math.floor(i/3**j)%3]);
    const result=R.access(partial);
    for(let mask=0;mask<2**unknown.length;mask++){
      const full={...base};
      unknown.forEach((id,j)=>full[id]=(mask>>j)&1?"open":"closed");
      if(unknown.some(id=>partial[id]!=="unknown"&&partial[id]!==full[id]))continue;
      const truth=R.access(full);
      for(const v of R.villages)if(result[v.id]!=="uncertain")assert.equal(result[v.id],truth[v.id]);
    }
  }
});
test("the three recommended calls resolve the exercise with its fixed answers",()=>{
  const calls=[];
  while(calls.length<R.budget)calls.push(R.rank(R.states(calls))[0].id);
  assert.deepEqual(calls,["market","canal","ford"]);
  assert.equal(Object.values(R.access(R.states(calls))).filter(v=>v==="uncertain").length,0);
});
test("after Market Bridge and Canal Road the two remaining calls tie, and Charpara stays blocked",()=>{
  const known=R.states(["market","canal"]);
  const leaders=R.topChoices(R.rank(known));
  assert.deepEqual(leaders.map(r=>r.id).sort(),["ford","hill"]);
  for(const {id,open,closed} of leaders){
    assert.deepEqual(open,[]);assert.deepEqual(closed,["v7"]);
    assert.equal(R.access({...known,[id]:"open"}).v8,"isolated");
  }
  assert.equal(R.access({...known,ford:"open",hill:"open"}).v7,"reachable");
  assert.equal(R.access({...known,ford:"open",hill:"open"}).v8,"isolated");
});
