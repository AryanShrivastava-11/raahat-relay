(function(root){
  "use strict";
  const air=root.AirSupport,labels=air.accessLabels;
  const fmt=new Intl.DateTimeFormat(undefined,{dateStyle:"medium",timeStyle:"short"});
  const local=s=>fmt.format(new Date(s));
  function setup({w,model,mutate,panelForm,field,esc,uid,showAir}){
    const requests=w.airRequests||[],villages=w.nodes.filter(n=>n.type==="village");
    const names=new Map(w.nodes.map(n=>[n.id,n.name]));
    const current=r=>model.access[r.village]||"untracked";
    const flagged=requests.filter(r=>air.reviewNeeded(r,current(r)));
    const now=()=>new Date().toISOString();
    function plain(id,max){return '<input required maxlength="'+max+'" id="'+id+'">'}
    function number(id,step,min,max){
      return '<input required type="number" id="'+id+'" step="'+step+'" min="'+min+'"'+(max?' max="'+max+'"':'')+'>';
    }
    function value(form,id){return form.querySelector("#"+id).value.trim()}
    function evidence(report){
      if(!report)return "No field report recorded on the selected route.";
      return esc(report.road)+" · "+esc(report.state)+" · "+esc(report.source)+" · "+esc(local(report.at))+
        (report.note?"<br>"+esc(report.note):"");
    }
    function compose(id){
      const village=villages.find(n=>n.id===id);if(!village)return;
      const initial=air.snapshot(w,model,id);
      const body='<div class="air-context"><strong>'+esc(village.name)+'</strong> · '+esc(labels[initial.access])+
        '<small>'+evidence(initial.report)+'</small></div>'+
        field("Supplies",plain("airCargo",100))+'<div class="air-form-row">'+
        field("Quantity",number("airQuantity","1","1"))+field("Unit",'<input id="airUnit" required maxlength="30" placeholder="e.g. cartons">')+'</div>'+
        field("Total cargo weight (kg)",number("airWeight","any","0.000001"))+
        field("Needed by (local time)",'<input required type="datetime-local" id="airDeadline">')+
        field("Receiving team or callsign",plain("airReceiver",80))+
        '<p class="hint">Save a local request, then export its brief for the relief control room.</p>';
      panelForm("Request air support",body,f=>{
        const needed=new Date(value(f,"airDeadline"));if(!Number.isFinite(+needed))throw Error("Enter the time these supplies are needed.");
        const r={id:uid(),village:id,cargo:value(f,"airCargo"),quantity:Number(value(f,"airQuantity")),unit:value(f,"airUnit"),
          weightKg:Number(value(f,"airWeight")),neededBy:needed.toISOString(),receiver:value(f,"airReceiver"),createdAt:now(),initial,receipts:[],reviews:[],closed:null};
        mutate(next=>{(next.airRequests??=[]).push(r)});showAir();
      });
    }
    function update(id,change){mutate(next=>{
      const r=next.airRequests?.find(v=>v.id===id);
      if(!r)throw Error("Reopen this workspace to see the current request.");
      change(r);
    })}
    function receipt(r){
      const balance=air.remaining(r),body='<p>'+esc(names.get(r.village))+' needs '+balance+' more '+esc(r.unit)+' of '+esc(r.cargo)+'.</p>'+
        field("Quantity received",number("delivered","1","1",balance))+field("Confirmed by",plain("deliverySource",80))+
        field("Received at (local time)",'<input type="datetime-local" required id="deliveryTime">');
      panelForm("Record delivery",body,f=>{
        const at=new Date(value(f,"deliveryTime"));if(!Number.isFinite(+at)||+at>Date.now()+60000)throw Error("Choose a receipt time in the past.");
        update(r.id,row=>air.recordReceipt(row,Number(value(f,"delivered")),value(f,"deliverySource"),at.toISOString()));
      });
      const d=new Date();document.querySelector("#deliveryTime").value=new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,16);
    }
    function closeRequest(r){
      panelForm("Close air request",'<p>'+air.remaining(r)+' '+esc(r.unit)+' are outstanding. Record the decision for the next shift.</p>'+
        field("Reason for closure",'<textarea required maxlength="200" rows="2" id="airReason"></textarea>'),f=>{
        update(r.id,row=>air.close(row,value(f,"airReason"),now()));
      });
    }
    function exportBrief(r){
      const currentAccess=current(r),initial=r.initial,stamp=new Date();
      const depot=w.nodes.find(n=>n.type==="depot"),fieldRow=(k,v)=>'<tr><th>'+esc(k)+'</th><td>'+esc(v)+'</td></tr>';
      const clock=s=>new Date(s).toISOString().replace("T"," ").slice(0,16)+" UTC";
      const fields=[
        ["Workspace",w.name],["Origin",depot?.name||"—"],["Destination",names.get(r.village)],
        ["Receiving team",r.receiver],["Needed by",clock(r.neededBy)],["Supplies",r.cargo],
        ["Quantity and weight",r.quantity+" "+r.unit+" · "+r.weightKg+" kg total"],["Delivery balance",air.received(r)+" received · "+air.remaining(r)+" outstanding"],
        ["Request status",air.status(r)],["Road access at request",labels[initial.access]],["Current road access",labels[currentAccess]]
      ];
      const report=initial.report;
      if(report)fields.push(["Attached road report",report.road+" · "+report.state+" · "+report.source+" · "+clock(report.at)+(report.note?" · "+report.note:"")]);
      else fields.push(["Attached road report","No field report recorded on the selected route."]);
      if(air.reviewNeeded(r,currentAccess)){
        fields.push(["Review needed","Road access changed. Reassess the outstanding request with the control room."]);
        const latest=air.snapshot(w,model,r.village).report;
        if(latest)fields.push(["Current route evidence",latest.road+" · "+latest.state+" · "+latest.source+" · "+clock(latest.at)]);
      }
      if(r.reviews.length){const v=r.reviews.at(-1);fields.push(["Last review",labels[v.access]+" · request kept open · "+clock(v.at)])}
      if(r.receipts.length){const p=r.receipts.at(-1);fields.push(["Latest receipt",p.quantity+" "+r.unit+" · "+p.by+" · "+clock(p.at)])}
      if(r.closed)fields.push(["Reason for closure",r.closed.reason+" · "+clock(r.closed.at)]);
      const doc='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Air support brief · '+esc(names.get(r.village))+'</title>'+
        '<style>@page{size:A4;margin:15mm}*{box-sizing:border-box}body{font:15px/1.38 system-ui,sans-serif;color:#183b31;max-width:740px;margin:28px auto;padding:12px}h1{font-size:30px;margin:7px 0}small,p{color:#496254}table{border-collapse:collapse;width:100%;margin:18px 0}td,th{text-align:left;vertical-align:top;border-bottom:1px solid #d9e2dc;padding:5px;overflow-wrap:anywhere}th{width:32%;font-weight:600}small{overflow-wrap:anywhere}@media print{body{margin:0;padding:0;font-size:10pt}h1{font-size:22pt}tr{break-inside:avoid}}</style>'+
        '<body><strong>Raahat Relay</strong><h1>Air support request</h1><small>'+esc(r.id)+' · Prepared '+clock(r.createdAt)+'</small><table>'+
        fields.map(([k,v])=>fieldRow(k,v)).join("")+'</table><p>Coordination brief for control-room review. Flight feasibility and authorisation belong to the aviation operator.</p><small>Exported '+clock(stamp)+'</small></body></html>';
      const url=URL.createObjectURL(new Blob([doc],{type:"text/html;charset=utf-8"})),a=document.createElement("a");a.href=url;a.download="air-brief-"+r.id+".html";a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
    }
    function card(r){
      const left=air.remaining(r),total=air.received(r),access=current(r);
      const history=r.receipts.map(p=>({at:p.at,line:p.quantity+" "+r.unit+" received · "+p.by})).concat(
        r.reviews.map(v=>({at:v.at,line:"Road access reviewed · "+labels[v.access]+" · request kept open"})));
      if(r.closed)history.push({at:r.closed.at,line:"Closed · "+r.closed.reason});
      history.sort((a,b)=>Date.parse(b.at)-Date.parse(a.at));
      const change=air.reviewNeeded(r,access);
      const updated=change?air.snapshot(w,model,r.village).report:null;
      const action=(name,label,style="secondary")=>'<button class="'+style+'" data-air-action="'+name+'" type="button">'+label+'</button>';
      return '<article class="card air-card" data-request="'+esc(r.id)+'"><div class="air-card-head"><div><span class="eyebrow">'+esc(names.get(r.village))+'</span><h3>'+esc(r.cargo)+'</h3></div><span class="air-state">'+air.status(r)+'</span></div>'+
        '<div class="air-balance"><strong>'+left+' '+esc(r.unit)+' outstanding</strong><span>'+total+' of '+r.quantity+' received</span><progress value="'+total+'" max="'+r.quantity+'" aria-label="Delivery progress"></progress></div>'+
        '<dl class="air-meta"><div><dt>Needed by</dt><dd>'+esc(local(r.neededBy))+'</dd></div><div><dt>Receiving team</dt><dd>'+esc(r.receiver)+'</dd></div><div><dt>Total weight</dt><dd>'+r.weightKg+' kg</dd></div><div><dt>Road access now</dt><dd>'+esc(labels[access])+'</dd></div></dl>'+
        (change?'<div class="air-alert"><strong>Review road change</strong><p>'+esc(labels[r.reviews.at(-1)?.access||r.initial.access])+' changed to '+esc(labels[access])+'. Recheck whether air support is still needed.</p>'+(updated?'<p class="air-updated">'+evidence(updated)+'</p>':'')+action("keep","Keep air request open")+'</div>':'')+
        '<details><summary>Road evidence and request history</summary><p><b>At request</b> · '+esc(labels[r.initial.access])+' · '+esc(local(r.createdAt))+'</p><p>'+evidence(r.initial.report)+'</p>'+
        history.map(v=>'<p>'+esc(local(v.at))+' · '+esc(v.line)+'</p>').join("")+'</details><div class="actions">'+
        (air.active(r)?action("receive","Record delivery","primary"):"")+action("brief","Export brief")+(air.active(r)?action("close","Close request"):"")+'</div></article>';
    }
    function render(el){
      const sorted=[...requests].sort((a,b)=>Number(air.active(b))-Number(air.active(a))||Number(air.reviewNeeded(b,current(b)))-Number(air.reviewNeeded(a,current(a)))||Date.parse(a.neededBy)-Date.parse(b.neededBy));
      el.innerHTML='<section class="card air-bar"><div><h2>Air support requests</h2><p>Prepare a cargo brief for the control room and track what the receiving team confirms.</p></div>'+
        (villages.length?'<div class="air-new">'+field("Destination",'<select id="airPlace">'+villages.map(n=>'<option value="'+n.id+'">'+esc(n.name)+'</option>').join("")+'</select>')+
        '<button class="primary" id="airNew" type="button">Request air support</button></div>':'<p>Add a village to the network to prepare a request.</p>')+'</section>'+
        (sorted.length?'<div class="air-list">'+sorted.map(card).join("")+'</div>':'<p class="empty">No air requests in this workspace.</p>');
      if(villages.length)el.querySelector("#airNew").onclick=()=>compose(el.querySelector("#airPlace").value);
      el.querySelectorAll("[data-request]").forEach(article=>{
        const r=requests.find(item=>item.id===article.dataset.request);
        const handlers={receive:()=>receipt(r),brief:()=>exportBrief(r),close:()=>closeRequest(r),keep:()=>update(r.id,row=>air.review(row,current(row),now()))};
        article.querySelectorAll("[data-air-action]").forEach(b=>b.onclick=handlers[b.dataset.airAction]);
      });
    }
    return {render,compose,flagged};
  }
  function example(requestId){
    const at=new Date(),observed=new Date(+at-3600000).toISOString();
    const deadline=new Date(at);deadline.setHours(16,0,0,0);if(deadline<=at)deadline.setDate(deadline.getDate()+1);
    const w={version:1,name:"Riverside · Air support exercise",image:null,ratio:1.8,
      nodes:[{id:"depot",name:"Relief depot",type:"depot",x:.16,y:.72},{id:"shelter",name:"Riverside shelter",type:"village",x:.84,y:.7},{id:"turn",name:"East junction",type:"junction",x:.5,y:.22}],
      edges:[{id:"bridge",name:"Main bridge",a:"depot",b:"shelter"},{id:"east",name:"East bypass",a:"depot",b:"turn"},{id:"lane",name:"Shelter lane",a:"turn",b:"shelter"}],
      reports:[{road:"bridge",state:"closed",source:"Exercise team",at:observed,note:"Floodwater covers the bridge approach."},{road:"east",state:"closed",source:"Exercise team",at:observed,note:"The bypass is blocked."},{road:"lane",state:"open",source:"Exercise team",at:observed,note:"Local access to the shelter is reported open."}]};
    w.airRequests=[{id:requestId,village:"shelter",cargo:"Drinking water",quantity:40,unit:"cartons",weightKg:200,receiver:"Shelter team",neededBy:deadline.toISOString(),createdAt:at.toISOString(),
      initial:air.snapshot(w,root.TeamModel.summarize(w),"shelter"),receipts:[],reviews:[],closed:null}];
    return w;
  }
  root.AirDesk={setup,example};
})(globalThis);
