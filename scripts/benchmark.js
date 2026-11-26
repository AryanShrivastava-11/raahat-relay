const R = require("../dist/engine");
const ids = Object.keys(R.answers);
const orders = ids.flatMap(a => ids.filter(b => b !== a).flatMap(b =>
  ids.filter(c => c !== a && c !== b).map(c => [a,b,c])));
function score(state) {
  return Object.values(R.access(state)).filter(s => s !== "uncertain").length;
}
function compare(truth) {
  const state = R.states();
  for (let i = 0; i < R.budget; i++) {
    const id = R.rank(state)[0].id;
    state[id] = truth[id];
  }
  const scores = orders.map(order => score({...R.states(), ...Object.fromEntries(order.map(id => [id,truth[id]]))}));
  return [score(state), scores.reduce((a,b) => a+b,0)/scores.length];
}
const exercise = Object.fromEntries(ids.map(id => [id,R.answers[id].state]));
const results = Array.from({length:2**ids.length}, (_,mask) => compare(Object.fromEntries(ids.map((id,i) => [id,mask & (1<<i) ? "open" : "closed"]))));
console.log("Definite village assessments after three calls (out of eight).");
console.log("Exercise: ranked strategy and uniform random order",compare(exercise));
console.log("Mean across 16 equally weighted possible worlds:",[0,1].map(i => results.reduce((sum,row) => sum+row[i],0)/results.length));
console.log("Comparison enumerates all 24 three-call orders. This is a synthetic benchmark.");
