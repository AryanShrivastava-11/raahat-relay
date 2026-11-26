(function(root){
  "use strict";
  const A=root.RegionalArea,M=root.PickerModel;
  function setup(host,onStart){
    host.innerHTML=`<div class="operations picker-layout">
      <section class="card picker-card"><div class="cardhead"><div><span class="prefix"><i class="mini-line"></i> ASSAM, INDIA</span><h2>Southern Cachar</h2></div><button id="fitArea" class="secondary" type="button">Fit coverage</button></div>
      <div id="regionMap" aria-label="Offline map of southern Cachar. Pan with arrow keys and zoom with plus or minus."></div>
      <div class="picker-legend"><span><i class="key-road" id="roadKey"></i><span id="roadLegend">Planning road</span></span><span><i class="key-place"></i>Access point</span><span><i class="key-boundary"></i>Offline coverage</span></div></section>
      <section class="card picker-panel"><div class="picker-main">
      <div id="exploreStep"><h2>Choose your area</h2><p>Pan and zoom to frame the roads your team will cover. The dashed border marks the downloaded area.</p>
      <div class="coverage-count"><strong id="viewCount"></strong><span id="viewDetails" aria-live="polite"></span></div>
      <button id="useArea" class="primary full" type="button">Use this area</button></div>
      <div id="stopsStep" hidden><button class="picker-back" type="button" id="changeArea">← Change area</button>
      <h2>Choose your stops</h2><p>Tap a depot, then three destinations. You can also choose each stop below.</p>
      <form id="stopsForm"><div id="stopFields"></div><p id="tripPreview" aria-live="polite"></p><button class="primary full" id="openField" type="submit">Open field desk</button></form></div>
      <p class="team-error" role="alert" id="pickerError"></p></div>
      <div class="demo-shortcut"><p>Start with a prepared workspace.</p><button type="button" class="secondary full" id="sonaiDemo">Open Sonai demo</button></div></section></div>
      <p class="area-note">Mapped access points mark roads near each settlement. Road conditions come from field reports.</p>`;
    const q=sel=>host.querySelector(sel);
    const [west,south,east,north]=A.bounds;
    const coverage=L.latLngBounds([south,west],[north,east]);
    const map=L.map(q("#regionMap"),{renderer:L.canvas({tolerance:6}),zoomSnap:.25,zoomDelta:.5,minZoom:9,maxZoom:17,
      maxBounds:coverage.pad(.15),maxBoundsViscosity:1,scrollWheelZoom:false,attributionControl:false});
    // Wheel zoom only while the user is interacting with the map so the page can scroll.
    const mapEl=q("#regionMap");
    mapEl.addEventListener("focusin",()=>map.scrollWheelZoom.enable());
    mapEl.addEventListener("pointerdown",()=>map.scrollWheelZoom.enable());
    mapEl.addEventListener("pointerleave",()=>map.scrollWheelZoom.disable());
    mapEl.addEventListener("focusout",()=>map.scrollWheelZoom.disable());
    function fit(){
      map.invalidateSize({pan:false});
      map.fitBounds(coverage,{padding:[12,12],animate:false});
      map.setMinZoom(map.getZoom());
    }
    fit();
    L.control.attribution({prefix:false}).addTo(map).addAttribution(root.AreaDesk.credit);
    L.control.scale({imperial:false,maxWidth:80}).addTo(map);
    function line(coords,style){return L.polyline(coords,{interactive:false,...style}).addTo(map)}
    L.rectangle(coverage,{stroke:false,fillColor:"#e6ebd7",fillOpacity:1,interactive:false}).addTo(map);
    const fills={wood:"#bed3ad",orchard:"#cadab7",water:"#a6d5df",wetland:"#c1d8cb",residential:"#e1d8c7"};
    for(const [kind,ring] of A.context.terrain)L.polygon(ring.map(M.latLng),{
      stroke:false,fillColor:fills[kind],fillOpacity:.95,interactive:false}).addTo(map);
    for(const [key,style] of [["water",{color:"#83becd",weight:3}],["roads",{color:"#fafbf2",weight:2.6}]]){
      line(A.context[key].map(path=>path.map(M.latLng)),style);
    }
    const planning=new Map(A.edges.map(e=>[e.id,line(M.path(e).map(M.latLng),{color:"#a37239",weight:2,opacity:.83})]));
    L.rectangle(coverage,{color:"#587768",weight:1.7,dashArray:"6 5",fill:false,interactive:false}).addTo(map);
    let view,locked=null,depot="",dest=["","",""],active=0,outline=null,preview=null;
    const markers=new Map(),fields=[];
    const colors={plain:"#fffced",depot:"#e67c4f",dest:"#2a6c55",off:"#c6cebf"};
    const coordinates=Object.fromEntries(A.places.map(p=>[p.id,M.latLng(M.point(p.id))]));
    function available(i){
      if(i===0)return locked.depots;
      return locked.destinations(depot).filter(p=>!dest.some((id,j)=>id===p.id&&j!==i-1));
    }
    function syncStops(){
      for(let i=0;i<4;i++){
        const field=fields[i],choices=available(i);
        field.replaceChildren(new Option(i===0?"Select depot":"Select destination",""));
        for(const p of choices)field.add(new Option(p.name,p.id));
        field.value=i===0?depot:dest[i-1];field.disabled=i>0&&!depot;
      }
      preview=depot&&dest.every(Boolean)?M.corridors(locked,depot,dest):null;
      const count=dest.filter(Boolean).length;
      q("#tripPreview").textContent=preview?preview.length+" road sections in this workspace. All start unverified.":
        !depot?"Select a highlighted access point for your depot.":count+" of 3 destinations selected.";
      q("#openField").disabled=!preview;
    }
    function select(i,id){
      q("#pickerError").textContent="";
      if(i===0){
        depot=id;
        const options=new Set(locked.destinations(depot).map(p=>p.id));
        dest=dest.map(d=>options.has(d)?d:"");
      }else dest[i-1]=id;
      const next=dest.findIndex(d=>!d);active=!depot?0:next<0?3:next+1;
      syncStops();paint();
    }
    function markerClick(id){
      if(!locked)return;
      if(!depot || active===0){
        if(available(0).some(p=>p.id===id))select(0,id);
        else q("#pickerError").textContent="Choose a depot with three connected destinations in this area.";
      }else if(dest.includes(id))select(dest.indexOf(id)+1,"");
      else if(id!==depot&&available(active).some(p=>p.id===id))select(active,id);
      else q("#pickerError").textContent="Choose another highlighted destination connected to your depot.";
    }
    for(const p of A.places){
      const name=document.createElement("span");name.textContent=p.name;
      const marker=L.circleMarker(coordinates[p.id],{radius:5.5,weight:2,color:"#345346",fillOpacity:1,
        fillColor:colors.plain,bubblingMouseEvents:false}).addTo(map);
      marker.bindTooltip(name,{permanent:true,direction:"top",offset:[0,-6],className:"place-label"});
      marker.on("click",()=>markerClick(p.id));markers.set(p.id,marker);
    }
    function labels(){
      const occupied=[],size=map.getSize();
      const ordered=A.places.slice().sort((a,b)=>Number(b.id===depot||dest.includes(b.id))-Number(a.id===depot||dest.includes(a.id)));
      for(const p of ordered){
        const marker=markers.get(p.id),label=marker.getTooltip().getElement();
        if(!label)continue;
        const {x,y}=map.latLngToContainerPoint(coordinates[p.id]),half=label.offsetWidth/2;
        const box=[x-half-2,y-31,x+half+2,y-6];
        const show=box[0]>=0&&box[2]<=size.x&&box[1]>=0&&box[3]<=size.y&&
          !occupied.some(r=>r[0]<box[2]&&r[2]>box[0]&&r[1]<box[3]&&r[3]>box[1]);
        label.style.visibility=show?"visible":"hidden";if(show)occupied.push(box);
      }
    }
    function paint(){
      const b=map.getBounds();
      if(!locked){
        view=M.inspect([b.getWest(),b.getSouth(),b.getEast(),b.getNorth()]);
        q("#viewCount").textContent=view.visible.length+" mapped places";
        q("#viewDetails").textContent=view.depots.length?view.edges.length+" complete road sections in view.":
          "Zoom out or fit coverage to include a connected depot and three destinations.";
        q("#useArea").disabled=!view.depots.length;
      }
      q("#roadKey").classList.toggle("chosen-road",Boolean(preview));
      q("#roadLegend").textContent=preview?"Workspace road":"Planning road";
      const selectedIds=new Set((preview||(locked||view).edges).map(e=>e.id));
      for(const [id,line] of planning){
        const chosen=selectedIds.has(id);
        line.setStyle({color:preview&&chosen?"#347158":chosen?"#a37239":"#a8afa0",weight:preview&&chosen?3:chosen?2:1,opacity:chosen ? .95 : .55});
      }
      const eligible=locked?new Set((depot?locked.destinations(depot):locked.depots).map(p=>p.id)):null;
      for(const [id,marker] of markers){
        const role=id===depot?"depot":dest.includes(id)?"dest":eligible&&!eligible.has(id)?"off":"plain";
        marker.setRadius(role==="depot"||role==="dest"?7:5);
        marker.setStyle({fillColor:colors[role],color:role==="off"?"#929f91":"#344f40",weight:2});
      }
      labels();
    }
    for(let i=0;i<4;i++){
      const label=document.createElement("label"),field=document.createElement("select");label.className="team-field";
      label.append(i===0?"Planning depot":"Destination "+i,field);q("#stopFields").append(label);fields.push(field);
      field.addEventListener("focus",()=>{active=i});field.addEventListener("change",()=>select(i,field.value));
    }
    q("#useArea").onclick=()=>{
      paint();if(!view.depots.length)return;
      locked=view;
      const [w,s,e,n]=locked.bounds;outline=L.rectangle([[s,w],[n,e]],{color:"#395f52",weight:2,dashArray:"3 4",fill:false,interactive:false}).addTo(map);
      q("#exploreStep").hidden=true;q("#stopsStep").hidden=false;syncStops();paint();fields[0].focus({preventScroll:true});
    };
    q("#changeArea").onclick=()=>{
      locked=null;depot="";dest=["","",""];active=0;preview=null;
      if(outline){outline.remove();outline=null}
      q("#pickerError").textContent="";q("#exploreStep").hidden=false;q("#stopsStep").hidden=true;paint();q("#useArea").focus({preventScroll:true});
    };
    q("#stopsForm").onsubmit=e=>{
      e.preventDefault();try{onStart(M.workspace(locked,depot,dest))}catch(err){q("#pickerError").textContent=err.message}
    };
    q("#fitArea").onclick=()=>{map.setMinZoom(9);fit();paint()};
    q("#sonaiDemo").onclick=()=>onStart(root.AreaDesk.demo());
    map.on("moveend zoomend",paint);paint();
    let priorWidth=mapEl.clientWidth;
    const observer=new ResizeObserver(()=>{
      if(!mapEl.clientWidth)return;
      if(mapEl.clientWidth!==priorWidth){priorWidth=mapEl.clientWidth;map.setMinZoom(9)}
      map.invalidateSize({pan:false});labels();
    });
    observer.observe(mapEl);
    return {disconnect(){observer.disconnect();map.off("moveend zoomend",paint);map.remove()}};
  }
  root.RegionPicker={setup};
})(globalThis);
