(function(){
  "use strict";
  const host=document.querySelector("#teamPanel"),prefix="raahat.team.v1.",keyId="raahat.activeTeam";
  const $=s=>host.querySelector(s), esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const uid=()=> "r"+Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,"0")).join("");
  const labels={reachable:"Reported route",uncertain:"Needs verification",isolated:"Mapped routes blocked",unmapped:"No route mapped"};
  let current=null,w=null,focusRoad=null,addMode=false,point=null,storageIssue="",tab="network",areaSetup=false;
  const demoKey="sonai-demo",airDemoKey="air-handover-demo";
  const maps=new Map(),drafts=new Map();let lastStored=null;
  const memoryNotice="These changes are only in this tab. Export a copy before closing it.";
  function remember(id,map){
    maps.set(id,{name:map.name,sonai:id===demoKey||AreaDesk.isDemo(map)});
  }
  function rememberActive(){
    try{localStorage.setItem(keyId,current)}
    catch{if(!storageIssue)storageIssue="The browser could not remember which map to reopen."}
  }
  function localStorageSnapshot(){try{return localStorage.getItem(prefix+current)}catch{return null}}
  try{
    for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i);if(!key?.startsWith(prefix))continue;
      try{const saved=TeamModel.validate(JSON.parse(localStorage.getItem(key)));remember(key.slice(prefix.length),saved)}catch{storageIssue="A saved map could not be read. Other maps remain available."}
    }
    const saved=localStorage.getItem(keyId);if(maps.has(saved))open(saved);
  }catch{storageIssue="Local storage is unavailable. Export your work before closing this tab."}
  function open(id){
    const draft=drafts.get(id);
    const encoded=draft?draft.lastStored:localStorage.getItem(prefix+id);
    const next=draft?draft.map:TeamModel.validate(JSON.parse(encoded));
    areaSetup=false;w=next;current=id;lastStored=encoded;focusRoad=null;point=null;addMode=false;
    tab=id===airDemoKey?"air":"network";storageIssue=draft?memoryNotice:"";
    remember(id,next);rememberActive();
  }
  function persist(){
    try{
      const encoded=JSON.stringify(w);localStorage.setItem(prefix+current,encoded);
      lastStored=encoded;drafts.delete(current);storageIssue="";rememberActive();
    }catch{
      drafts.set(current,{map:w,lastStored});storageIssue=memoryNotice;
    }
    remember(current,w);
  }
  function create(next,id=uid()){TeamModel.validate(next);areaSetup=false;current=id;lastStored=null;w=next;point=null;focusRoad=null;addMode=false;tab="network";persist();render()}
  function openDemo(){
    if(w && (current===demoKey||AreaDesk.isDemo(w))){
      if(localStorageSnapshot()!==null){try{open(current)}catch{}}
      areaSetup=false;render();return;
    }
    const draft=[...drafts].find(([id,v])=>id===demoKey||AreaDesk.isDemo(v.map));
    if(draft){open(draft[0]);render();return}
    try{
      const existing=[];
      for(let i=0;i<localStorage.length;i++){
        const key=localStorage.key(i);if(!key?.startsWith(prefix))continue;
        try{
          const saved=TeamModel.validate(JSON.parse(localStorage.getItem(key)));
          const id=key.slice(prefix.length);
          if(id===demoKey||AreaDesk.isDemo(saved))existing.push({id,count:saved.reports.length});
        }catch{}
      }
      // Prefer the copy with the most field work when upgrading from duplicate demos.
      existing.sort((a,b)=>b.count-a.count||a.id.localeCompare(b.id));
      if(existing.length){open(existing[0].id);render();return}
    }catch{}
    create(AreaDesk.demo(),demoKey);
  }
  function showExample(){areaSetup="example";render()}
  function mutate(fn){
    const stored=localStorageSnapshot();
    if(stored!==lastStored)throw Error("Another tab updated this map. Reopen it from Saved maps before editing.");
    const next=structuredClone(w);fn(next);TeamModel.validate(next);w=next;persist();render();
  }
  function field(label,html){return '<label class="team-field">'+label+html+'</label>'}
  function input(id,limit=80){return '<input id="'+id+'" required maxlength="'+limit+'">'}
  function btn(id,text,primary=false){return '<button type="button" class="'+(primary?"primary":"secondary")+'" id="'+id+'">'+text+'</button>'}
  function download(){
    const url=URL.createObjectURL(new Blob([JSON.stringify(w)],{type:"application/json"}));const a=document.createElement("a");
    a.href=url;a.download=w.name.replace(/[^\p{L}\p{N} -]/gu,"").slice(0,60)+".raahat.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
  }
  function clearSelection(id){
    maps.delete(id);drafts.delete(id);
    if(current===id){
      current=null;w=null;lastStored=null;focusRoad=null;point=null;addMode=false;tab="network";
    }
  }
  function askDelete(){
    const target=current;
    const d=document.querySelector("#dialog"),body=document.querySelector("#dialogBody");
    document.querySelector("#dialogKicker").textContent="TEAM WORKSPACE";
    body.innerHTML='<h2>Delete this map?</h2><p>This removes <strong>'+esc(w.name)+'</strong>, its roads and its '+w.reports.length+' field reports and '+(w.airRequests?.length||0)+' air requests from this browser. You can keep a copy using Export workspace.</p><p role="alert" class="team-error"></p><div class="actions">'+btn("keepMap","Cancel")+btn("confirmDelete","Delete map",true)+'</div>';
    d.setAttribute("aria-label","Delete this map?");d.showModal();
    body.querySelector("#keepMap").focus();
    body.querySelector("#keepMap").onclick=()=>d.close();
    body.querySelector("#confirmDelete").onclick=()=>{
      try{
        if(target!==current || localStorage.getItem(prefix+target)!==lastStored)throw Error("This map changed in another tab. Reopen it before deleting.");
        if(localStorage.getItem(keyId)===target)localStorage.removeItem(keyId);
        localStorage.removeItem(prefix+target);
        clearSelection(target);storageIssue="";d.close();render();alertBox("Map deleted from this browser.");
      }catch(err){body.querySelector('[role="alert"]').textContent=err.message}
    };
  }
  window.addEventListener("storage",event=>{
    if(event.storageArea!==localStorage)return;
    if(event.key===null){
      for(const id of maps.keys())if(!drafts.has(id))clearSelection(id);
      if(!host.hidden){
        const dialog=document.querySelector("#dialog");
        if(!w&&dialog.open)dialog.close();
        render();
      }
      return;
    }
    if(!event.key.startsWith(prefix))return;
    const id=event.key.slice(prefix.length);
    if(event.newValue!==null){
      try{remember(id,TeamModel.validate(JSON.parse(event.newValue)))}catch{return}
      if(!host.hidden)refreshMenu();
      return;
    }
    if(drafts.has(id))return;
    if(current===id && !host.hidden && document.querySelector("#dialog").open)document.querySelector("#dialog").close();
    clearSelection(id);if(!host.hidden)render();
  });
  function alertBox(msg){const el=$("#teamError");el.textContent=msg;el.scrollIntoView({block:"nearest"})}
  function panelForm(title,body,callback){
    const d=document.querySelector("#dialog");
    document.querySelector("#dialogKicker").textContent="TEAM WORKSPACE";
    document.querySelector("#dialogBody").innerHTML='<h2>'+title+'</h2><form id="teamForm">'+body+'<p role="alert" class="team-error"></p><button type="submit" class="primary">Save</button></form>';
    d.setAttribute("aria-label",title);d.showModal();
    const f=d.querySelector("form");f.onsubmit=async e=>{e.preventDefault();const submit=f.querySelector('[type="submit"]');submit.disabled=true;try{await callback(f);d.close()}catch(err){f.querySelector('[role="alert"]').textContent=err.message}finally{submit.disabled=false}};
  }
  const val=(f,id)=>f.querySelector("#"+id).value.trim();
  async function imageData(file){
    if(!file)return {image:null,ratio:1.9};
    if(file.size>12*1024*1024||!["image/jpeg","image/png","image/webp"].includes(file.type))throw Error("Choose a PNG, JPEG or WebP image under 12 MB.");
    const url=URL.createObjectURL(file),img=new Image();
    try{
      img.src=url;await img.decode();const ratio=img.width/img.height;
      if(ratio<.2||ratio>5)throw Error("Crop the map to an aspect ratio between 1:5 and 5:1.");
      const c=document.createElement("canvas"),factor=Math.min(1,1280/Math.max(img.width,img.height));
      c.width=Math.max(1,Math.round(img.width*factor));c.height=Math.max(1,Math.round(img.height*factor));
      const g=c.getContext("2d");g.fillStyle="white";g.fillRect(0,0,c.width,c.height);g.drawImage(img,0,0,c.width,c.height);
      return {image:c.toDataURL("image/jpeg",.74),ratio};
    }finally{URL.revokeObjectURL(url)}
  }
  function newMap(){
    panelForm("Create a team map",field("Operation or area name",input("mapName"))+field("Local map image (optional)",'<input id="photo" type="file" accept="image/png,image/jpeg,image/webp">')+'<p>Use a photo or exported map you can share. With no image, you can sketch a network on a blank canvas.</p>',async f=>{
      const img=await imageData(f.querySelector("#photo").files[0]);create({version:1,name:val(f,"mapName"),...img,nodes:[],edges:[],reports:[]});
    });
  }
  function place(x,y,existing,onVillage){
    const first=!w.nodes.length;
    const fields=field("Place name",input("placeName"))+(first||existing?.type==="depot"?'<p>This is the relief depot. All route checks start here.</p>':field("Place type",'<select id="kind"><option value="village">Village</option><option value="junction">Junction</option></select>'));
    const airAction=existing?.type==="village"&&onVillage?btn("airFromPlace","Request air support"):"";
    panelForm(existing?"Edit place":"Add a place",fields+airAction,f=>{
      mutate(next=>{
        const n={id:existing?.id||uid(),x,y,name:val(f,"placeName"),type:first||existing?.type==="depot"?"depot":val(f,"kind")};
        if(existing)next.nodes[next.nodes.findIndex(v=>v.id===existing.id)]=n;else next.nodes.push(n);
        addMode=false;point=null;
      });
    });
    if(airAction)document.querySelector("#airFromPlace").onclick=()=>{document.querySelector("#dialog").close();onVillage(existing.id)};
    if(existing){document.querySelector("#placeName").value=existing.name;if(document.querySelector("#kind"))document.querySelector("#kind").value=existing.type}
  }
  function road(){
    const opts=w.nodes.map(n=>'<option value="'+n.id+'">'+esc(n.name)+'</option>').join("");
    panelForm("Connect two places",field("Road or crossing name",input("roadName"))+field("From",'<select id="from">'+opts+'</select>')+field("To",'<select id="to">'+opts+'</select>')+'<p>The road starts unverified. Record a field report when you know its truck access.</p>',f=>{
      mutate(next=>next.edges.push({id:uid(),name:val(f,"roadName"),a:val(f,"from"),b:val(f,"to")}));
    });document.querySelector("#to").selectedIndex=1;
  }
  function report(roadId,previousAccess){
    const options=w.edges.map(e=>'<option value="'+e.id+'">'+esc(e.name)+'</option>').join("");
    panelForm("Record a field report",field("Road",'<select id="which">'+options+'</select>')+field("Truck access",'<select id="roadState"><option value="unknown">Unverified</option><option value="open">Reported open</option><option value="closed">Reported closed</option></select>')+field("Source or team callsign",input("source"))+field("Observed at (local time)",'<input type="datetime-local" required id="observed">')+field("Field note (optional)",'<textarea id="details" maxlength="400" rows="2"></textarea>'),f=>{
      const at=new Date(val(f,"observed"));if(!Number.isFinite(+at)||+at>Date.now()+60000)throw Error("Choose an observation time in the past.");
      const observation={road:val(f,"which"),state:val(f,"roadState"),source:val(f,"source"),at:at.toISOString(),note:val(f,"details")};
      mutate(next=>{next.reports.push(observation);focusRoad=observation.road});
      const currentAccess=TeamModel.summarize(w).access;
      const changed=w.nodes.filter(n=>n.type==="village"&&previousAccess[n.id]!==currentAccess[n.id]);
      const result=$("#reportResult");
      result.textContent="Report recorded. "+(changed.length?changed.map(n=>n.name+" · "+labels[currentAccess[n.id]]).join(". ")+".":"Village access is unchanged.");
    });
    const now=new Date();document.querySelector("#observed").value=new Date(+now-now.getTimezoneOffset()*60000).toISOString().slice(0,16);
    if(roadId)document.querySelector("#which").value=roadId;
  }
  function highlightVillages(canvas,affected,width,height){
    if(!affected.size)return;
    const ctx=canvas.getContext("2d");
    ctx.save();ctx.setLineDash([]);
    for(const n of w.nodes){
      if(!affected.has(n.id))continue;
      ctx.beginPath();ctx.arc(n.x*width,n.y*height,9,0,2*Math.PI);
      ctx.lineWidth=4;ctx.strokeStyle="#123c43";ctx.stroke();
      ctx.lineWidth=2;ctx.strokeStyle="#83e5ed";ctx.stroke();
    }
    ctx.restore();
  }
  function draw(model,onVillage,affected){
    const c=$("#teamCanvas");if(!c)return;
    const d=Math.min(devicePixelRatio||1,2),box=c.getBoundingClientRect();if(!box.width)return;
    if(w.baseArea){
      const hits=AreaDesk.paint(c,w,model.states,focusRoad);
      highlightVillages(c,affected,box.width,box.height);
      c.onclick=e=>{
        const b=c.getBoundingClientRect(),x=e.clientX-b.left,y=e.clientY-b.top;
        if(addMode){place(x/b.width,y/b.height);return}
        const village=w.nodes.find(n=>n.type==="village"&&Math.hypot(n.x*b.width-x,n.y*b.height-y)<=8);
        if(village){onVillage(village.id);return}
        const picked=AreaDesk.pickSection(hits,x,y,b.width,b.height);
        if(picked){focusRoad=picked;render()}
      };
      c.onkeydown=e=>{if(addMode&&e.key==="Enter"){e.preventDefault();place(point.x,point.y)}};
      if(addMode){
        const g=c.getContext("2d");g.strokeStyle="#ff9168";g.lineWidth=2;g.strokeRect(point.x*c.width/d-6,point.y*c.height/d-6,12,12);
        c.onkeydown=e=>{
          const step={ArrowLeft:[-.02,0],ArrowRight:[.02,0],ArrowUp:[0,-.02],ArrowDown:[0,.02]}[e.key];
          if(step){e.preventDefault();point={x:Math.max(0,Math.min(1,point.x+step[0])),y:Math.max(0,Math.min(1,point.y+step[1]))};draw(model,onVillage,affected)}
          if(e.key==="Enter"){e.preventDefault();place(point.x,point.y)}
        };
      }
      return;
    }
    c.width=Math.round(box.width*d);c.height=Math.round(box.height*d);const g=c.getContext("2d");g.scale(d,d);
    const pts=new Map(w.nodes.map(n=>[n.id,[n.x*box.width,n.y*box.height]]));
    for(const e of w.edges){
      const a=pts.get(e.a),b=pts.get(e.b);g.setLineDash([]);g.beginPath();g.moveTo(...a);g.lineTo(...b);g.strokeStyle="#183325";g.lineWidth=e.id===focusRoad?7:5;g.stroke();
      g.lineWidth=e.id===focusRoad?4:2.6;g.strokeStyle={open:"#91d997",closed:"#ff9076",unknown:"#ffcf70"}[model.states[e.id]];
      g.setLineDash(model.states[e.id]==="unknown"?[7,5]:[]);g.stroke();
    }
    g.setLineDash([]);g.font="600 13px system-ui";g.lineJoin="round";g.textAlign="center";
    for(const n of w.nodes){
      const [x,y]=pts.get(n.id);g.beginPath();g.arc(x,y,n.type==="depot"?7:5,0,Math.PI*2);g.fillStyle=n.type==="depot"?"#fa9871":"#e9f2da";g.fill();g.lineWidth=2;g.strokeStyle="#193025";g.stroke();
      const half=g.measureText(n.name).width/2+3,lx=Math.max(half,Math.min(box.width-half,x)),ly=y<24?y+22:y-11;
      g.lineWidth=3;g.strokeText(n.name,lx,ly);g.fillStyle="white";g.fillText(n.name,lx,ly);
    }
    highlightVillages(c,affected,box.width,box.height);
    if(point){g.strokeStyle="#fe925b";g.lineWidth=2;g.strokeRect(point.x*box.width-7,point.y*box.height-7,14,14)}
    c.onclick=e=>{
      const b=c.getBoundingClientRect(),x=(e.clientX-b.left)/b.width,y=(e.clientY-b.top)/b.height;
      if(addMode){place(x,y);return}
      const n=w.nodes.find(n=>Math.hypot((n.x-x)*b.width,(n.y-y)*b.height)<12);
      if(n){place(n.x,n.y,n,onVillage);return}
      const segments=w.edges.map(e=>({id:e.id,path:[pts.get(e.a),pts.get(e.b)].map(([px,py])=>[px/b.width,py/b.height])}));
      const picked=AreaDesk.pickSection(segments,x*b.width,y*b.height,b.width,b.height);
      if(picked){focusRoad=picked;render()}
    };
    c.onkeydown=e=>{
      if(!addMode)return;
      const dir={ArrowLeft:[-.02,0],ArrowRight:[.02,0],ArrowUp:[0,-.02],ArrowDown:[0,.02]}[e.key];
      if(dir){e.preventDefault();point={x:Math.max(0,Math.min(1,point.x+dir[0])),y:Math.max(0,Math.min(1,point.y+dir[1]))};draw(model,onVillage,affected)}
      if(e.key==="Enter"){e.preventDefault();place(point.x,point.y)}
    };
  }
  let observer;
  function detach(){observer?.disconnect();observer=null}
  function refreshMenu(){
    const select=$("#saved");if(!select)return;
    const note=document.querySelector(".scenario-block small");
    if(!host.hidden)note.textContent=!w?(maps.size?"Choose a workspace":"No map saved yet"):drafts.has(current)?"Changes only in this tab":"Saved in this browser";
    select.parentElement.hidden=!maps.size;
    select.replaceChildren(new Option("Choose a map area","browse"));
    if(areaSetup==="example")select.add(new Option("Explore Cachar","region"));
    const group=label=>{
      const el=document.createElement("optgroup");el.label=label;select.append(el);return el;
    };
    if(maps.size){
      const saved=group("Workspaces");
      for(const [id,map] of maps)saved.append(new Option(map.name,"map:"+id));
      const sonai=[...maps.values()].some(map=>map.sonai);
      if(!sonai||!maps.has(airDemoKey)){
        const examples=group("Open an example");
        if(!sonai)examples.append(new Option("Open Sonai demo","example:sonai"));
        if(!maps.has(airDemoKey))examples.append(new Option("Open air-support example","example:air"));
      }
    }
    select.value=areaSetup==="example"?"region":areaSetup||!current?"browse":"map:"+current;
  }
  function switchMap(value){
    if(value==="browse"){areaSetup=true;render();return}
    if(value==="example:sonai"){openDemo();return}
    if(value==="example:air"){openAirExample();return}
    if(!value.startsWith("map:"))return;
    try{open(value.slice(4));render()}
    catch{refreshMenu();alertBox("Unable to read this saved map.")}
  }
  function render(){
    detach();
    const pick=field("Saved maps",'<select id="saved"></select>');
    host.innerHTML='<div class="team-toolbar">'+pick+((w||areaSetup==="example")?btn("preloadArea",w?(areaSetup?"Back to workspace":"Choose map area"):"Choose map area"):"")+btn("newMap","Create map")+btn("importTeam","Import workspace")+(w&&!areaSetup?btn("exportTeam","Export workspace")+btn("deleteTeam","Delete map"):"")+'<input hidden id="readTeam" type="file" accept=".json,application/json"></div><p id="teamError" class="team-error" role="status">'+esc(storageIssue)+'</p><div id="teamContent"></div>';
    refreshMenu();
    if($("#preloadArea"))$("#preloadArea").onclick=()=>{areaSetup=!areaSetup;render()};
    $("#newMap").onclick=newMap;$("#importTeam").onclick=()=>$("#readTeam").click();
    $("#readTeam").onchange=async e=>{try{const file=e.target.files[0];if(!file)return;if(file.size>3*1024*1024)throw Error("Choose a workspace export under 3 MB.");create(JSON.parse(await file.text()))}catch(err){alertBox(err.message)}};
    $("#saved").onchange=e=>switchMap(e.target.value);
    if(w&&!areaSetup){$("#exportTeam").onclick=download;$("#deleteTeam").onclick=askDelete}
    if(areaSetup==="example"){observer=RegionPicker.setup($("#teamContent"),create,openDemo);return}
    if(!w||areaSetup){
      observer=WorldPicker.setup($("#teamContent"),create);
      if(!w&&!maps.size){
        host.insertAdjacentHTML("afterbegin",'<section class="desk-start"><div><h2>Set up your relief desk</h2><p>Choose your depot and the villages it serves. When a volunteer calls, record what they saw and check who has a truck route.</p></div><div class="start-actions">'+btn("findMyArea","Find my area",true)+'<a class="secondary" href="#overview">Try the three-call exercise</a></div></section>');
        $("#findMyArea").onclick=()=>{$("#geoTerm").focus();$("#geoTerm").scrollIntoView({block:"center"})};
        host.append($(".team-toolbar"));
      }
      return;
    }
    const model=TeamModel.summarize(w),best=model.rank[0],roadById=new Map(w.edges.map(e=>[e.id,e])),nodeById=new Map(w.nodes.map(n=>[n.id,n]));
    if(!roadById.has(focusRoad))focusRoad=best?.id||w.edges[0]?.id;
    function showAir(){tab="air";render()}
    const airDesk=AirDesk.setup({w,model,mutate,panelForm,field,esc,uid,showAir});
    const log=[...w.reports].reverse().map(r=>'<article class="logrow"><strong>'+esc(roadById.get(r.road).name)+' · '+esc(r.state)+'</strong><p>'+esc(r.source)+' · observed '+esc(new Date(r.at).toLocaleString())+'</p>'+esc(r.note)+'</article>').join("");
    $("#teamContent").innerHTML='<div class="team-title"><h2>'+esc(w.name)+'</h2><span class="hint">'+w.nodes.length+' places · '+w.edges.length+' roads</span></div><div class="team-tabs">'+btn("network","Network")+btn("air","Air support ("+(w.airRequests?.length||0)+")")+btn("reports","Report history ("+w.reports.length+")")+'</div><p class="report-result" role="status" id="reportResult"></p><div id="teamView"></div>';
    $("#network").onclick=()=>{tab="network";render()};$("#reports").onclick=()=>{tab="reports";render()};$("#air").onclick=showAir;$("#"+tab).setAttribute("aria-pressed","true");
    if(tab==="air"){airDesk.render($("#teamView"));return}
    if(tab==="reports"){$("#teamView").innerHTML='<section class="card">'+(log||'<div class="empty">No volunteer reports yet.</div>')+'</section>';return}
    const leaders=Relay.topChoices(model.rank);
    const {check,affected}=TeamModel.roadImpact(model.rank,focusRoad);
    const suggested=leaders.some(item=>item.id===focusRoad);
    const names=ids=>esc(new Intl.ListFormat("en").format(ids.map(id=>nodeById.get(id).name)));
    let advice="";
    if(check){
      const open=check.open.length?"A truck route from the depot would be confirmed for <strong>"+names(check.open)+"</strong>.":"More information would be needed to confirm any additional village route.";
      const closed=check.closed.length?"Every mapped truck route from the depot to <strong>"+names(check.closed)+"</strong> would be blocked.":"No additional village would lose its last possible mapped route.";
      advice='<div class="impact-outcomes"><div><h4>If reported open</h4><p>'+open+'</p></div><div><h4>If reported closed</h4><p>'+closed+'</p></div></div>';
      if(!check.sum)advice+='<p>Other road reports may still be needed. You can log what the volunteer observed.</p>';
      if(check.sum&&suggested&&leaders.length>1)advice+='<p class="hint">One of '+leaders.length+' equally useful checks. Choose one your team can verify.</p>';
    }else if(focusRoad){
      const state=model.states[focusRoad];
      advice='<p>The latest observation says trucks '+(state==="open"?"could pass":"could not pass")+'. Record a newer observation if conditions change.</p>';
    }else{
      advice='<p>'+(w.nodes.length?'Connect places to start checking truck access.':'Add your depot first, then add a village and connect them with a road.')+'</p>';
    }
    const heading=suggested&&check.sum?"Suggested road check":focusRoad?"Selected road":"Build your network";
    const roadCard='<h2>'+heading+'</h2>'+(w.edges.length?field("Road or crossing",'<select id="fieldRoad"></select>'):'')+advice;
    const options=w.edges.map(e=>'<option value="'+e.id+'" '+(e.id===focusRoad?"selected":"")+'>'+esc(e.name)+' · '+model.states[e.id]+'</option>').join("");
    const rows=w.nodes.filter(n=>n.type==="village").map(n=>'<tr'+(affected.has(n.id)?' class="affected-row"':'')+'><td>'+esc(n.name)+'</td><td>'+labels[model.access[n.id]]+ '</td><td><button class="secondary air-row-action" data-air-village="'+n.id+'" type="button">Request air support</button></td></tr>').join("");
    $("#teamView").innerHTML='<div class="operations"><div class="card"><div class="tablehead"><h2>Local network</h2><div class="head-actions">'+btn("addPlace",addMode?"Cancel placement":"Add place")+btn("addRoad","Connect places")+'</div></div><div class="team-map"><div id="imagePlane"><canvas tabindex="0" id="teamCanvas" aria-label="Local network. During placement use arrow keys and Enter."></canvas></div></div><p class="team-caption">'+(addMode?'Tap the map to place '+(!w.nodes.length?'the depot':'a village or junction')+'. Keyboard: arrows move, Enter places.':"Lines represent connections entered by your team. Add each road that could carry a truck.")+'</p></div><section class="card team-side">'+roadCard+(w.edges.length?'<p class="hint road-source" id="roadDetail"></p>'+btn("addReport","Record field report",true):"")+(best&&best.sum&&!suggested?btn("backToSuggestion","Show suggested check"):"")+'</section></div><section class="card tablecard"><div class="tablehead"><h2>Village access</h2></div>'+(rows?'<table><thead><tr><th>Village</th><th>From the depot</th><th>Supplies</th></tr></thead><tbody>'+rows+'</tbody></table>':'<div class="empty">Add a village to see its truck access.</div>')+'</section>';
    if(airDesk.flagged.length){
      const count=airDesk.flagged.length;
      $("#teamView").insertAdjacentHTML("afterbegin",'<div class="air-alert air-network-alert" role="status"><div><strong>Road access changed</strong><p>'+count+' open air '+(count===1?'request needs':'requests need')+' review.</p></div>'+btn("reviewAir","Review air requests")+'</div>');
      $("#reviewAir").onclick=showAir;
    }
    host.querySelectorAll("[data-air-village]").forEach(b=>b.onclick=()=>airDesk.compose(b.dataset.airVillage));
    const plane=$("#imagePlane");plane.style.aspectRatio=w.ratio;plane.style.maxWidth='min(100%, '+Math.round(480*w.ratio)+'px)';
    if(w.baseArea){
      $(".team-caption").insertAdjacentHTML("beforeend",'<br><small>'+(w.baseArea==="osm-selection-v1"?"Selected area":"Southern Cachar")+' · selected corridors · '+AreaDesk.credit+'</small>');
      if(!addMode)$(".team-caption").firstChild.textContent="Choose a road to see what a report would tell you. Amber dashes mark unverified roads. Faint background roads are for context.";
    }
    if(affected.size)$(".team-caption").insertAdjacentHTML("afterbegin",'<span class="impact-key"><i aria-hidden="true"></i>Ringed villages could change status after this check.</span>');
    if(w.image)plane.style.backgroundImage='url("'+w.image+'")';
    $("#addPlace").onclick=()=>{addMode=!addMode;point=addMode?{x:.5,y:.5}:null;render();if(addMode)$("#teamCanvas").focus()};
    $("#addRoad").disabled=w.nodes.length<2;$("#addRoad").onclick=road;
    function detail(){const e=roadById.get(focusRoad),last=model.latest.get(focusRoad);$("#roadDetail").textContent=nodeById.get(e.a).name+" ↔ "+nodeById.get(e.b).name+(last?" · "+last.source+" · "+new Date(last.at).toLocaleString():" · Awaiting report")}
    if($("#backToSuggestion"))$("#backToSuggestion").onclick=()=>{focusRoad=best.id;render();$("#fieldRoad").focus()};
    const onVillage=airDesk.compose;
    if($("#fieldRoad")){
      $("#fieldRoad").innerHTML=options;detail();
      $("#fieldRoad").onchange=e=>{focusRoad=e.target.value;render();$("#fieldRoad").focus({preventScroll:true})};
      $("#addReport").onclick=()=>report(focusRoad,model.access);
    }
    observer=new ResizeObserver(()=>draw(model,onVillage,affected));observer.observe(plane);draw(model,onVillage,affected);
  }
  function openAirExample(){
    const id=airDemoKey;
    if(current===id&&w){areaSetup=false;tab="air";render();return}
    let saved=false;try{saved=localStorage.getItem(prefix+id)!==null}catch{}
    if(saved||drafts.has(id)){try{open(id)}catch{alertBox("Unable to read the saved air-support example.");return}}
    else create(AirDesk.example(uid()),id);
    tab="air";render();
  }
  window.TeamDesk={render,detach,showExample,openDemo,openAirExample};
})();
