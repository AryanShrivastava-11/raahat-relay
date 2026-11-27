(function(root){
  "use strict";
  const service=root.WorldServices,roads=root.WorldRoads;
  function setup(host,onStart){
    host.innerHTML=`<div class="operations picker-layout world-picker"><section class="card picker-card"><div class="cardhead"><div><span class="prefix"><i class="mini-line"></i> SERVICE AREA</span><h2 id="worldTitle">World map</h2></div><button id="resetWorld" type="button" class="secondary">World view</button></div><div id="worldMap" aria-label="World map. Use arrow keys to pan and plus or minus to zoom."></div><div class="world-map-foot"><span id="worldLegend">Pan to a place or search by name.</span><span id="worldScale"></span></div></section>
    <section class="card picker-panel"><div class="picker-main"><div id="findArea">
      <h2>Choose map area</h2><p>Find a town or village anywhere in the world. Zoom in to frame the roads your team needs.</p>
      <form id="geoForm"><label class="team-field" for="geoTerm">Place or coordinates</label><div class="geo-search"><input id="geoTerm" maxlength="140" placeholder="e.g. Jaipur or 26.92, 75.81" required><button type="submit" class="secondary">Search</button></div></form>
      <div id="geoResults"></div><small class="geo-credit">Place search by <a href="https://open-meteo.com/en/docs/geocoding-api" target="_blank" rel="noopener">Open-Meteo / GeoNames</a></small>
      <div class="coverage-count"><strong id="frameTitle"></strong><span id="frameHelp"></span></div><button id="useWorld" type="button" class="primary full">Choose map area</button></div>
      <div id="pickWorldStops" hidden><button type="button" class="picker-back" id="changeWorld">Change area</button><h2>Choose your stops</h2><p>Tap a highlighted road for the depot, then add up to three destinations.</p><button type="button" class="secondary full" id="centerStop">Add stop at map centre</button><div id="worldStops"></div><label class="team-field">Workspace name<input id="workspaceTitle" required maxlength="80"></label><p id="worldPreview"></p><button class="primary full" type="button" id="saveWorld">Open field desk</button></div>
      <p class="world-status" role="status" aria-live="polite" id="worldStatus"></p></div></section></div>`;
    const q=s=>host.querySelector(s),nameInput=q("#workspaceTitle");
    const map=L.map(q("#worldMap"),{minZoom:1,maxZoom:19,worldCopyJump:false,preferCanvas:true,
      maxBounds:[[-85.05,-180],[85.05,180]],maxBoundsViscosity:1,scrollWheelZoom:false,attributionControl:false});
    const background=map.createPane("geography");background.style.zIndex=190;background.style.pointerEvents="none";
    L.polygon(root.WorldOutline,{pane:"geography",renderer:L.canvas({pane:"geography"}),color:"#a3bdb0",weight:.8,fillColor:"#dce7d5",fillOpacity:1,interactive:false,smoothFactor:.55}).addTo(map);
    const credits=L.control.attribution({prefix:false}).addTo(map);
    credits.addAttribution('<a href="https://www.naturalearthdata.com/" target="_blank" rel="noopener">Natural Earth</a>');
    const http=location.protocol==="https:"||location.protocol==="http:";
    if(http)L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{minZoom:5,maxZoom:19,noWrap:true,updateWhenIdle:true,referrerPolicy:"strict-origin-when-cross-origin",attribution:root.AreaDesk.credit}).addTo(map);
    else credits.addAttribution(root.AreaDesk.credit);
    const mapEl=q("#worldMap");mapEl.addEventListener("focusin",()=>map.scrollWheelZoom.enable());mapEl.addEventListener("pointerdown",()=>map.scrollWheelZoom.enable());mapEl.addEventListener("pointerleave",()=>map.scrollWheelZoom.disable());mapEl.addEventListener("focusout",()=>map.scrollWheelZoom.disable());
    L.control.scale({imperial:false}).addTo(map);
    const coverage=L.layerGroup().addTo(map),routeLayer=L.layerGroup().addTo(map),markers=L.layerGroup().addTo(map);
    let net=null,stops=[],preview=null,roadRequest=null,searchRequest=null,lastName="",searchPoint=null,closed=false;
    function status(msg){q("#worldStatus").textContent=msg}
    function bounds(){const b=map.getBounds();return [b.getWest(),b.getSouth(),b.getEast(),b.getNorth()]}
    function frame(){
      if(net)return;
      if(searchPoint&&!map.getBounds().contains(searchPoint)){lastName="";searchPoint=null;q("#worldTitle").textContent="Selected service area"}
      const {ok,width,height}=service.dimensions(bounds());
      q("#frameTitle").textContent=ok?"Ready to load local roads":"Choose a neighbourhood";
      q("#frameHelp").textContent=ok?"Only the framed area will be downloaded.":"Search for a place or zoom in to an area under 25 km².";
      q("#worldScale").textContent=ok?width.toFixed(1)+" × "+height.toFixed(1)+" km":"";
      q("#worldLegend").textContent=http?"Pan to frame your service area.":"The downloaded road overlay appears after area selection.";
    }
    function cancelSearch(){searchRequest?.abort();searchRequest=null;q("#geoForm button").disabled=false}
    function cancelRoad(){roadRequest?.abort();roadRequest=null;q("#useWorld").disabled=false;q("#useWorld").textContent="Choose map area"}
    function locate(row){
      searchPoint=[row.lat,row.lon];lastName=row.label;q("#worldTitle").textContent=row.label;q("#geoTerm").value=row.label;q("#geoResults").replaceChildren();status("");
      map.setView([row.lat,row.lon],16,{animate:false});frame();q("#useWorld").focus({preventScroll:true});
    }
    q("#geoForm").onsubmit=async e=>{
      e.preventDefault();cancelSearch();cancelRoad();q("#geoResults").replaceChildren();
      const request=searchRequest=new AbortController();status("Finding places…");q("#geoForm button").disabled=true;
      try{
        const results=await service.search(q("#geoTerm").value,request.signal);
        if(closed||request!==searchRequest)return;
        if(results.length===1){locate(results[0]);return}
        status(results.length?"Select a search result to centre the map.":"No matching places. Try a nearby town or enter coordinates.");
        for(const row of results){const b=document.createElement("button");b.type="button";b.className="geo-result";b.textContent=row.label;b.onclick=()=>locate(row);q("#geoResults").append(b)}
      }catch(err){if(!closed&&request===searchRequest)status(err.message.includes("latitude")||err.message.includes("Enter")?err.message:"Place search is unavailable. Pan to your area or enter latitude, longitude.")}
      finally{if(!closed&&request===searchRequest)cancelSearch()}
    };
    q("#geoTerm").oninput=()=>{cancelSearch();q("#geoResults").replaceChildren();status("")};
    function overview(){map.fitBounds([[-54,-168],[72,171]],{animate:false,maxZoom:3})}
    q("#resetWorld").onclick=()=>{if(net)changeArea();lastName="";searchPoint=null;q("#worldTitle").textContent="World map";q("#geoTerm").value="";q("#geoResults").replaceChildren();status("");cancelSearch();overview()};
    function renderStops(rebuild=true){
      if(rebuild){
        q("#worldStops").replaceChildren();markers.clearLayers();
        for(const [i,stop] of stops.entries()){
          const role=i===0?"Depot":"Destination "+i;
          const row=document.createElement("div"),label=document.createElement("label"),inp=document.createElement("input"),remove=document.createElement("button");
          row.className="world-stop";label.className="team-field";label.append(role);inp.value=stop.name;inp.maxLength=60;label.append(inp);
          inp.oninput=()=>{stop.name=inp.value};inp.onchange=()=>renderStops(false);
          remove.type="button";remove.className="textbtn";remove.textContent="Remove";remove.setAttribute("aria-label","Remove "+role.toLowerCase());
          remove.onclick=()=>{if(i===0)stops=[];else stops.splice(i,1);status("");renderStops()};
          if(i===0&&stops.length>1){remove.textContent="Reset stops";remove.setAttribute("aria-label","Reset depot and destinations")}
          row.append(label,remove);q("#worldStops").append(row);
          const el=document.createElement("strong");el.textContent=i===0?"D":String(i);
          L.marker(stop.pos,{icon:L.divIcon({html:el,className:"world-pin "+(i?"":"is-depot"),iconSize:[24,24],iconAnchor:[12,12]}),interactive:false}).addTo(markers);
        }
      }
      routeLayer.clearLayers();preview=null;
      if(stops.length>=2){
        try{
          preview=roads.workspace(net,stops,nameInput.value);
          const [w,s,e,n]=net.bounds,latLng=([x,y])=>[n-y*(n-s),w+x*(e-w)];
          const pts=new Map(preview.nodes.map(p=>[p.id,[p.x,p.y]]));
          for(const road of preview.edges)L.polyline([pts.get(road.a),...road.shape,pts.get(road.b)].map(latLng),{color:"#226347",weight:5,opacity:.92,interactive:false}).addTo(routeLayer);
          q("#worldPreview").textContent=preview.edges.length+" reporting sections across "+new Set(preview.edges.map(e=>e.street)).size+" street names. All start unverified.";
        }catch(err){q("#worldPreview").textContent=err.message}
      }else q("#worldPreview").textContent=stops.length?"Add your first destination.":"Choose the depot first.";
      q("#centerStop").disabled=stops.length>=4;q("#saveWorld").disabled=!preview;
    }
    function addStop(latlng){
      if(!net)return;
      if(stops.length>=4){status("Remove a destination to choose a different stop.");return}
      const pos=[latlng.lat,latlng.lng],b=net.bounds;
      if(pos[0]<b[1]||pos[0]>b[3]||pos[1]<b[0]||pos[1]>b[2]){status("Choose a road inside the downloaded area.");return}
      try{
        const snapped=roads.snap(net,pos);
        if(stops.some(p=>net.metric(p.pos,snapped.pos)<2))throw Error("Choose a different stop on the network.");
        stops.push({...snapped,name:stops.length?"Destination "+stops.length:"Depot"});status("");renderStops();
      }catch(err){status(err.message)}
    }
    function changeArea(){
      net=null;stops=[];preview=null;coverage.clearLayers();markers.clearLayers();routeLayer.clearLayers();
      q("#findArea").hidden=false;q("#pickWorldStops").hidden=true;status("");frame();
    }
    q("#changeWorld").onclick=changeArea;q("#centerStop").onclick=()=>addStop(map.getCenter());
    map.on("click",e=>addStop(e.latlng));
    q("#saveWorld").onclick=()=>{
      if(!preview)return;
      try{
        const fields=q("#worldStops").querySelectorAll("input");
        const named=stops.map((stop,i)=>({...stop,name:fields[i].value}));
        onStart(roads.workspace(net,named,nameInput.value));
      }catch(err){status(err.message)}
    };
    q("#useWorld").onclick=async()=>{
      const b=bounds();if(!service.dimensions(b).ok){status("Search for a place or zoom in further, then choose this area.");q("#geoTerm").focus({preventScroll:true});return}
      cancelSearch();cancelRoad();const request=roadRequest=new AbortController();q("#geoResults").replaceChildren();
      q("#useWorld").disabled=true;q("#useWorld").textContent="Loading roads…";status("Downloading OpenStreetMap roads for this area…");
      try{
        const result=await service.roads(b,request.signal);
        if(closed||roadRequest!==request)return;
        net=result;lastName=q("#worldTitle").textContent=lastName||"Selected service area";
        const [w,s,e,n]=b;
        nameInput.value=(lastName==="Selected service area"?"Service area "+((s+n)/2).toFixed(3)+", "+((w+e)/2).toFixed(3):lastName).slice(0,80);
        L.rectangle([[s,w],[n,e]],{color:"#4b705c",fill:false,weight:2,dashArray:"5 5",interactive:false}).addTo(coverage);
        L.polyline(net.lines,{color:"#ad6530",weight:3,opacity:.86,interactive:false}).addTo(coverage);
        q("#findArea").hidden=true;q("#pickWorldStops").hidden=false;q("#worldLegend").textContent="Amber roads are available to select. Green roads connect your stops.";
        status("");renderStops();
      }catch(err){if(!closed&&roadRequest===request)status(err.message)}
      finally{if(!closed&&roadRequest===request)cancelRoad()}
    };
    map.on("movestart",()=>{if(roadRequest){cancelRoad();status("Map moved. Choose the new area when ready.")}});
    map.on("moveend",frame);overview();frame();
    const observer=new ResizeObserver(()=>map.invalidateSize({pan:false}));observer.observe(mapEl);
    return {disconnect(){closed=true;searchRequest?.abort();roadRequest?.abort();observer.disconnect();map.remove()}};
  }
  root.WorldPicker={setup};
})(globalThis);
