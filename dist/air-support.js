(function(root){
  "use strict";
  const accessLabels={reachable:"Reported route",uncertain:"Needs verification",isolated:"Mapped routes blocked",unmapped:"No route mapped",untracked:"Destination reclassified"};
  const text=(s,max)=>typeof s==="string"&&s.trim().length>0&&s.length<=max;
  const time=s=>typeof s==="string"&&s.length<=40&&Number.isFinite(Date.parse(s));
  const units=n=>Number.isSafeInteger(n)&&n>0;
  const knownAccess=value=>typeof value==="string"&&Object.hasOwn(accessLabels,value);
  function check(test,message){if(!test)throw Error(message)}
  function received(r){return r.receipts.reduce((sum,p)=>sum+p.quantity,0)}
  function remaining(r){return r.quantity-received(r)}
  function active(r){return !r.closed&&remaining(r)>0}
  function reviewNeeded(r,access){
    const baseline=r.reviews.at(-1)?.access||r.initial.access;
    return active(r)&&baseline!==access;
  }
  function status(r){
    if(r.closed)return "Closed by coordinator";
    if(!remaining(r))return "Received in full";
    return r.receipts.length?"Partially received":"Open request";
  }
  function validate(w){
    if(w.airRequests===undefined)return;
    check(Array.isArray(w.airRequests)&&w.airRequests.length<=500,"This workspace supports 500 air requests.");
    const ids=new Set(),places=new Set(w.nodes.map(n=>n.id));
    for(const r of w.airRequests){
      check(r&&typeof r.id==="string"&&/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(r.id)&&!ids.has(r.id),"Each air request needs a unique ID.");ids.add(r.id);
      check(places.has(r.village)&&text(r.cargo,100)&&text(r.unit,30)&&text(r.receiver,80),"Enter the destination, supplies, unit and receiving team.");
      check(units(r.quantity)&&Number.isFinite(r.weightKg)&&r.weightKg>0,"Enter a positive whole quantity and a positive total weight.");
      check(time(r.createdAt)&&time(r.neededBy)&&r.initial&&knownAccess(r.initial.access),"Invalid request dates or road status.");
      const evidence=r.initial.report;
      check(evidence===null||(evidence&&text(evidence.road,80)&&["open","closed","unknown"].includes(evidence.state)&&text(evidence.source,80)&&time(evidence.at)&&typeof evidence.note==="string"&&evidence.note.length<=400),"Invalid road evidence in the air request.");
      check(Array.isArray(r.receipts)&&r.receipts.length<=2000&&r.receipts.every(p=>p&&units(p.quantity)&&text(p.by,80)&&time(p.at)),"Invalid delivery receipt.");
      check(received(r)<=r.quantity,"The delivery exceeds the outstanding quantity.");
      check(Array.isArray(r.reviews)&&r.reviews.length<=2000&&r.reviews.every(v=>v&&time(v.at)&&knownAccess(v.access)),"Invalid road review.");
      check(r.closed===null||(r.closed&&text(r.closed.reason,200)&&time(r.closed.at)&&remaining(r)>0),"Invalid request closure.");
    }
  }
  // For an isolated village, prefer the latest closure whose removal could
  // restore a path. For other cases, use evidence on one representative path.
  function snapshot(w,model,village){
    const access=model.access[village]||"untracked";
    const result={access,report:null};
    if(access==="unmapped"||access==="untracked")return result;
    const adj=new Map(w.nodes.map(n=>[n.id,[]]));
    for(const e of w.edges){
      const state=model.states[e.id];
      if((access==="reachable"&&state!=="open")||(access==="uncertain"&&state==="closed"))continue;
      adj.get(e.a).push([e.b,e]);adj.get(e.b).push([e.a,e]);
    }
    function consider(edge){
      const report=model.latest.get(edge.id);
      if(!report||(access==="isolated"&&report.state!=="closed"))return;
      if(!result.report||Date.parse(report.at)>Date.parse(result.report.at))
        result.report={road:edge.name,state:report.state,source:report.source,at:report.at,note:report.note};
    }
    const depot=w.nodes.find(n=>n.type==="depot").id;
    if(access==="isolated"){
      function possible(start){
        const ids=new Set([start]),queue=[start];
        for(let i=0;i<queue.length;i++)for(const [next,edge] of adj.get(queue[i])){
          if(ids.has(next)||model.states[edge.id]==="closed")continue;
          ids.add(next);queue.push(next);
        }
        return ids;
      }
      const origin=possible(depot),destination=possible(village);
      for(const edge of w.edges){
        if((origin.has(edge.a)&&destination.has(edge.b))||(origin.has(edge.b)&&destination.has(edge.a)))consider(edge);
      }
      if(result.report)return result;
    }
    const queue=[depot],prev=new Map([[depot,null]]);
    for(let i=0;i<queue.length&&!prev.has(village);i++){
      for(const [id,e] of adj.get(queue[i])){
        if(prev.has(id))continue;
        prev.set(id,{parent:queue[i],edge:e});queue.push(id);
      }
    }
    for(let id=village;prev.get(id);){
      const {parent,edge}=prev.get(id);consider(edge);id=parent;
    }
    return result;
  }
  function recordReceipt(r,quantity,by,at){
    check(active(r),"This request is already closed.");
    check(units(quantity)&&quantity<=remaining(r),"Enter a whole quantity within the outstanding balance.");
    check(text(by,80)&&time(at),"Enter who confirmed receipt and when.");
    r.receipts.push({quantity,by,at});
  }
  function review(r,access,at){
    check(reviewNeeded(r,access)&&time(at),"There is no current road change to acknowledge.");
    r.reviews.push({access,at});
  }
  function close(r,reason,at){
    check(active(r)&&text(reason,200)&&time(at),"Enter a reason to close this open request.");
    r.closed={reason,at};
  }
  const api={accessLabels,received,remaining,active,status,reviewNeeded,validate,snapshot,recordReceipt,review,close};
  root.AirSupport=api;if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(globalThis);
