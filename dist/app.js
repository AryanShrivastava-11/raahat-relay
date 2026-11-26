(function(){
  "use strict";
  const R=Relay,$=s=>document.querySelector(s);
  const shapes={
    radio:'<circle cx="12" cy="13" r="2"/><path d="M8 17a6 6 0 0 1 0-8m8 8a6 6 0 0 0 0-8M5 20a10 10 0 0 1 0-14m14 14a10 10 0 0 0 0-14M12 15v6"/>',
    grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    map:'<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zm6-3v15m6-12v15"/>',
    village:'<path d="m2 12 6-5 6 5M4 11v9h8v-9m2-4 3-3 5 4m-7 1v9h5V8M7 20v-4h2v4"/>',
    log:'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 3h6v4H9zm0 8h6m-6 4h6"/>',
    book:'<path d="M12 6c-3-2-6-2-10-1v14c4-1 7-1 10 1 3-2 6-2 10-1V5c-4-1-7-1-10 1zm0 0v14"/>',
    signal:'<path d="M4 18v-3m5 3v-6m5 6V8m5 10V4"/>',
    menu:'<path d="M3 6h18M3 12h18M3 18h18"/>',expand:'<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
    target:'<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3m7 7h3m-10 7v3m-7-10H2"/>',
    check:'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    unknown:'<path d="m12 3 10 17H2zM12 9v4m0 3h.01"/>',
    isolated:'<path d="M4 18 18 4M9 4h3v3m1 10v3h3M4 12v3h3m10-6h3v3"/>',
    phone:'<path d="M8 3H5a2 2 0 0 0-2 2c1 9 7 15 16 16a2 2 0 0 0 2-2v-3l-5-2-2 2a14 14 0 0 1-6-6l2-2z"/>',
    flag:'<path d="M5 21V4c5-4 9 4 15 0v9c-6 4-10-4-15 0"/>',x:'<path d="m6 6 12 12M18 6 6 18"/>',
    pin:'<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 0 1 14 0z"/><circle cx="12" cy="10" r="2"/>'
  };
  const icon=id=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+shapes[id]+'</svg>';
  document.querySelectorAll("[data-icon]").forEach(el=>el.innerHTML=icon(el.dataset.icon));
  const meta={
    team:["Team maps","Team maps","Select local roads and destinations for your field reports.","map"],
    overview:["Overview","Operations overview","Coordinate relief access across the Barak Valley exercise network.","grid"],
    map:["Network map","Network map","Inspect crossings, follow roads, and verify access from the relief depot.","map"],
    villages:["Village access","Village access","Review each village’s current connection to the relief depot.","village"],
    log:["Field log","Field log","Review the exercise reports in the order they were received.","log"]
  };
  const labels={reachable:"Reachable",uncertain:"Uncertain",isolated:"Isolated"};
  const accessNote={reachable:"A reported-open route connects to the depot.",uncertain:"Access depends on one or more unverified crossings.",isolated:"All mapped routes include a reported closure."};
  const sector={v1:"West floodplain",v2:"Northern ridge",v3:"West floodplain",v4:"East bank",v5:"East bank",v6:"Eastern ridge",v7:"Canal belt",v8:"Southern embankment"};
  const edge=id=>R.edges.find(e=>e.id===id),node=id=>R.nodes.find(v=>v.id===id);
  const key="raahat-relay.exercise.v1";
  let calls=[],view="overview",filter="all",selected=null,noticeTimer;
  try{calls=R.sanitize(JSON.parse(localStorage.getItem(key)))}catch{}
  function save(){try{localStorage.setItem(key,JSON.stringify(calls))}catch{notify("Browser storage unavailable. This session still works.")}}
  function notify(msg){$("#notice").textContent=msg;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$("#notice").textContent="",3400)}
  function pill(status){return '<span class="pill status-'+status+'">'+labels[status]+'</span>'}
  function modal(kicker,body){
    $("#dialogKicker").textContent=kicker;$("#dialogBody").innerHTML=body;const d=$("#dialog");
    d.setAttribute("aria-label",$("#dialogBody h2")?.textContent||kicker);if(!d.open)d.showModal();
  }
  $("#closeDialog").onclick=()=>$("#dialog").close();
  $("#dialog").onclick=e=>{if(e.target===$("#dialog")){const b=e.target.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)e.target.close()}};
  function brief(){modal("SCENARIO BRIEF",'<h2>The Barak Valley exercise</h2><p>You coordinate one relief depot serving eight villages. Four crossings need verification. You have three calls to learn where a food truck can go.</p><ol><li>Inspect the map or choose a crossing in the verification queue.</li><li>Place a simulated call to reveal a fixed field report.</li><li>Check which villages changed status and use your remaining calls.</li></ol><blockquote>Green means a route uses only roads reported open. Amber means access still depends on an unknown road. Red means every mapped route is blocked.</blockquote><p>The Assam floods inspired this exercise. The map, roads, village placements and reports are illustrative. Results apply only to the exercise network. <a href="https://www.nrsc.gov.in/nrscnew/assets/pdf/maps_dms/Cachar_Assam_2022_VAP.pdf" target="_blank" rel="noopener noreferrer">View the historical NRSC flood map</a>.</p><button class="primary" id="briefDone">Open operations desk</button>');$("#briefDone").onclick=()=>{$("#dialog").close();navigate("overview")}}
  $("#brief").onclick=brief;
  $("#guideSide").onclick=()=>{
    if(view!=="team"){brief();return}
    modal("TEAM MAP GUIDE",'<h2>Working with your map</h2><ol><li>Search for a place or enter coordinates, zoom in, then choose the area to download.</li><li>Tap a depot and destinations on the highlighted roads. Open the field desk to save them.</li><li>Record field observations and export the workspace for your next shift.</li></ol><h3>Where your work is saved</h3><p>Maps, field reports, air requests and receipts save automatically in this browser on this device. Use Export workspace for a JSON backup or to move a map to another browser.</p><h3>Offline examples</h3><p>Explore Cachar, reopen Sonai, or try a blocked-road supply request at Riverside shelter.</p><div class="actions"><button class="secondary" id="openExample">Explore Cachar</button><button class="primary" id="openSonaiGuide">Open Sonai demo</button><button class="secondary" id="airExample">Try air-support example</button></div>');
    $("#openExample").onclick=()=>{$("#dialog").close();TeamDesk.showExample()};
    $("#airExample").onclick=()=>{$("#dialog").close();TeamDesk.openAirExample()};
    $("#openSonaiGuide").onclick=()=>{$("#dialog").close();TeamDesk.openDemo()};
  };
  $("#mobileMenu").onclick=()=>{$("#mobileMenu").setAttribute("aria-expanded",document.body.classList.toggle("menu-open"))};
  function navigate(v){
    if(!meta[v])v="overview";view=v;document.body.classList.remove("menu-open");$("#mobileMenu").setAttribute("aria-expanded",false);
    if(location.hash!=="#"+v)location.hash=v;
    render();window.scrollTo(0,0);
  }
  window.addEventListener("hashchange",()=>{view=meta[location.hash.slice(1)]?location.hash.slice(1):"team";render()});
  $("#expandMap").onclick=()=>navigate(view==="map"?"overview":"map");
  function stats(access){
    const cards=[["Villages tracked",R.villages.length,"village","neutral"],["Reachable",0,"check","green"],["Uncertain",0,"unknown","amber"],["Isolated",0,"isolated","rose"]];
    for(const status of Object.values(access))cards[{reachable:1,uncertain:2,isolated:3}[status]][1]++;
    return cards.map(([name,num,ic,color])=>'<div class="stat"><div class="stat-top">'+name+'<i class="stat-icon '+color+'">'+icon(ic)+'</i></div><div class="stat-num">'+String(num).padStart(2,"0")+'</div></div>').join("");
  }
  function table(access,full){
    const list=R.villages.filter(v=>!full||filter==="all"||access[v.id]===filter);
    const rows=(full?list:[...list].sort((a,b)=>(access[b.id]==="uncertain")-(access[a.id]==="uncertain")).slice(0,4));
    return '<section class="card tablecard"><div class="tablehead"><div><h2>Village access</h2><p>'+(full?'Select a village to inspect its route.':'Current reachability from the relief depot.')+'</p></div>'+(full?'<select id="filter" aria-label="Filter villages by access">'+["all",...Object.keys(labels)].map(s=>'<option value="'+s+'" '+(filter===s?"selected":"")+'>'+(labels[s]||"All statuses")+'</option>').join("")+'</select>':'<button data-view="villages" class="textbtn">View all 8</button>')+'</div><div class="scrolltable"><table><thead><tr><th>Village</th><th>Sector</th><th>Truck access</th></tr></thead><tbody>'+rows.map(v=>'<tr><td><button class="textbtn table-name" data-village="'+v.id+'">'+icon("pin")+v.name+'</button></td><td>'+sector[v.id]+'</td><td>'+pill(access[v.id])+'</td></tr>').join("")+'</tbody></table>'+(!rows.length?'<div class="empty">No villages currently have this status.</div>':'')+'</div></section>';
  }
  function village(id){
    const status=R.access(R.states(calls))[id];
    const s=R.states(calls),routes=[];
    function visit(n,seen,path){if(n===id){routes.push(path);return}for(const e of R.edges){const next=e.a===n?e.b:e.b===n?e.a:null;if(next&&!seen.has(next)){visit(next,new Set([...seen,next]),[...path,e])}}}
    visit("depot",new Set(["depot"]),[]);
    function quality(p){return p.some(e=>s[e.id]==="closed")?2:p.some(e=>s[e.id]==="unknown")?1:0}
    routes.sort((a,b)=>quality(a)-quality(b)||a.length-b.length);
    const path=routes[0]||[];
    modal("VILLAGE ACCESS",'<h2>'+node(id).name+'</h2>'+pill(status)+'<p style="margin-top:12px">'+accessNote[status]+'</p><h3>Example mapped route</h3><ol>'+path.map(e=>'<li>'+e.name+' · <strong>'+s[e.id]+'</strong></li>').join("")+'</ol><p class="hint">Access is calculated over every mapped route.</p>');
  }
  function clock(i){return "09:"+String((i+1)*4).padStart(2,"0")}
  function logs(){
    return '<section class="card tablecard"><div class="tablehead"><div><h2>Report history</h2><p>Scenario time · '+calls.length+' of '+R.budget+' calls used</p></div>'+(calls.length?'<button class="secondary" id="undo">Undo last call</button>':'')+'</div>'+calls.map((id,i)=>'<article class="logrow"><time>'+clock(i)+' · SIMULATED CALL '+(i+1)+'</time><div class="rowtitle"><strong>'+edge(id).name+'</strong><span class="pill '+(R.answers[id].state==="open"?"green":"rose")+'">'+R.answers[id].state+'</span></div><p>'+R.answers[id].text+'</p></article>').reverse().join("")+'<article class="logrow"><time>09:00 · EXERCISE START</time><p>Depot briefing received. Eight roads reported open, one closed, and four crossings awaiting verification.</p></article></section>';
  }
  function call(id){
    if(!R.answers[id]||calls.includes(id)||calls.length>=R.budget)return;
    const prev=R.access(R.states(calls));calls.push(id);save();
    const latest=R.access(R.states(calls)),changes=R.villages.filter(v=>prev[v.id]!==latest[v.id]);selected=null;render();
    modal("SIMULATED FIELD REPORT",'<h2>'+edge(id).name+'</h2><span class="pill '+(R.answers[id].state==="open"?"green":"rose")+'">Reported '+R.answers[id].state+'</span><blockquote>'+R.answers[id].text+'</blockquote><h3>Village access update</h3>'+(changes.length?'<ul>'+changes.map(v=>'<li>'+v.name+' · '+labels[latest[v.id]]+'</li>').join("")+'</ul>':'<p>No village changed status yet. Other unverified crossings still affect access.</p>')+'<button class="primary" id="continue">Return to desk</button>');
    $("#continue").onclick=()=>$("#dialog").close();
  }
  function reset(){modal("RESTART EXERCISE",'<h2>Start a fresh shift?</h2><p>This clears the calls and reports from this local exercise.</p><div class="actions"><button class="primary" id="confirmReset">Restart exercise</button><button class="secondary" id="keep">Keep progress</button></div>');$("#keep").onclick=()=>$("#dialog").close();$("#confirmReset").onclick=()=>{calls=[];selected=null;save();$("#dialog").close();navigate("overview");notify("Exercise restarted.")}}
  function queue(ranked,access){
    const left=R.budget-calls.length,bars='<span class="bars">'+Array.from({length:R.budget},(_,i)=>'<b class="'+(i<left?"lit":"")+'"></b>').join("")+'</span>';
    const budget='<div class="budgetrow"><span>Verification calls left</span><strong>'+bars+left+' / '+R.budget+'</strong></div>';
    const item=ranked.find(e=>e.id===selected)||ranked[0];
    if(!left||!item){
      const resolved=Object.values(access).filter(v=>v!=="uncertain").length;
      return '<div class="priority"><span class="countlabel">'+icon("flag")+' SHIFT COMPLETE</span><h3>'+resolved+' of 8 assessed</h3><p>'+ (8-resolved)+' villages still have uncertain access. Random call order averages 6.75 of 8 assessed in this same exercise.</p></div>'+budget+'<button class="primary full" data-view="log">'+icon("log")+' Review field log</button><button class="textbtn" id="restart">Restart exercise</button>';
    }
    const leaders=R.topChoices(ranked),top=leaders.some(r=>r.id===item.id),tied=leaders.length>1;
    const names=ids=>ids.map(id=>node(id).name).join(", ");
    const open=item.open.length?"An open report confirms access to "+names(item.open)+".":"An open report alone confirms no additional village route.";
    const closed=item.closed.length?"A closure rules out the remaining mapped access to "+names(item.closed)+".":"A closure alone leaves the village assessments unchanged.";
    const peers=leaders.filter(r=>r.id!==item.id).map(r=>edge(r.id).name);
    const explain=open+" "+closed+(top&&tied?" This call scores equally with "+peers.join(", ")+".":"");
    const tag=top?(tied?" EQUALLY RANKED CALL":" RECOMMENDED CALL"):" SELECTED CROSSING";
    return '<div class="priority"><span class="countlabel">'+icon("flag")+tag+'</span><h3>'+edge(item.id).name+'</h3><p>'+explain+'</p></div><button class="primary full" id="placeCall">'+icon("phone")+' Call field volunteer</button>'+budget+'<div class="selectrow"><select id="crossing" aria-label="Choose a crossing to verify">'+ranked.map(r=>'<option value="'+r.id+'" '+(item.id===r.id?"selected":"")+'>'+edge(r.id).name+(leaders.some(l=>l.id===r.id)?(tied?" · tied first":" · recommended"):"")+'</option>').join("")+'</select></div>';
  }
  function render(){
    const data=R.states(calls),access=R.access(data),rank=R.rank(data);
    if(!rank.some(r=>r.id===selected))selected=rank[0]?.id||null;
    $("#nav").innerHTML=Object.entries(meta).map(([id,[name,,,ic]])=>(id==="overview"?'<span class="demo-nav-label">TRAINING EXERCISE</span>':"")+'<button data-view="'+id+'" title="'+name+'" '+(view===id?'class="active" aria-current="page"':'')+'>'+icon(ic)+'<span>'+name+'</span></button>').join("");
    $("#title").textContent=meta[view][1];$("#crumb").textContent=meta[view][0];$("#subtitle").textContent=meta[view][2];
    const team=view==="team";
    $("#teamPanel").hidden=!team;$("#myMap").hidden=team;$("#brief").hidden=team;$("#lower").hidden=team;
    $(".exercise").lastChild.textContent=team?" Local workspace":" Simulation mode";
    $(".scenario-block strong").textContent=team?"Team workspace":"Training channel";
    if(!team)$(".scenario-block small").textContent="Local simulation";
    $(".pagefoot").textContent=team?"Raahat Relay · Local team planning":"Raahat Relay · Flood response planning exercise";
    if(team)TeamDesk.render();else TeamDesk.detach();
    $("#stats").innerHTML=stats(access);$("#stats").hidden=view==="log"||team;
    $("#operations").hidden=view!=="overview"&&view!=="map";document.body.classList.toggle("mapview",view==="map");
    $("#expandMap").ariaLabel=view==="map"?"Return to overview":"Expand map";$("#expandMap").title=$("#expandMap").ariaLabel;
    $("#dispatchBody").innerHTML=queue(rank,access);
    $("#lower").innerHTML=view==="log"?logs():view==="map"||team?"":table(access,view==="villages");
    document.querySelectorAll("[data-view]").forEach(b=>b.onclick=()=>navigate(b.dataset.view));
    document.querySelectorAll("[data-village]").forEach(b=>b.onclick=()=>village(b.dataset.village));
    if($("#filter"))$("#filter").onchange=e=>{filter=e.target.value;render();$("#filter").focus()};
    if($("#crossing"))$("#crossing").onchange=e=>{selected=e.target.value;render();$("#crossing").focus()};
    if($("#placeCall"))$("#placeCall").onclick=()=>call(selected);
    if($("#restart"))$("#restart").onclick=reset;
    if($("#undo"))$("#undo").onclick=()=>{calls.pop();selected=null;save();render();notify("Last call undone. One call restored.")};
    drawRelayMap({states:data,access,selected,choose:id=>{
      if(node(id)?.type==="village")village(id);
      else if(R.answers[id] && data[id]==="unknown" && calls.length<R.budget){selected=id;render();notify(edge(id).name+" selected.")}
      else if(R.answers[id])modal("CROSSING STATUS",'<h2>'+edge(id).name+'</h2><p>'+(calls.includes(id)?R.answers[id].text:"This crossing remains unverified. Your shift has ended.")+'</p>');
      else if(edge(id))modal("ROAD STATUS","<h2>"+edge(id).name+"</h2><p>Briefing status for trucks: "+data[id]+".</p>");
      else if(id==="depot")modal("NETWORK ORIGIN","<h2>Relief depot</h2><p>All access calculations start here. The exercise checks roads for a loaded relief truck.</p>");
    }});
  }
  view=meta[location.hash.slice(1)]?location.hash.slice(1):"team";render();
})();
