(function(root){
  "use strict";
  async function json(url,signal,timeout,limit){
    const controller=new AbortController(),abort=()=>controller.abort();
    if(signal.aborted)throw new DOMException("Cancelled","AbortError");
    signal.addEventListener("abort",abort,{once:true});const timer=setTimeout(abort,timeout);
    try{
      const response=await fetch(url,{signal:controller.signal,credentials:"omit"});
      if(!response.ok)throw Error("Map service returned "+response.status);
      if(Number(response.headers.get("content-length"))>limit)throw Error("Area too dense");
      const reader=response.body.getReader(),decoder=new TextDecoder();let size=0;const parts=[];
      for(;;){
        const {value,done}=await reader.read();if(done)break;
        size+=value.length;if(size>limit){await reader.cancel();throw Error("Area too dense")}
        parts.push(decoder.decode(value,{stream:true}));
      }
      parts.push(decoder.decode());return JSON.parse(parts.join(""));
    }finally{clearTimeout(timer);signal.removeEventListener("abort",abort)}
  }
  function dimensions(bounds){
    const [w,s,e,n]=bounds,width=(e-w)*111.195*Math.cos((n+s)*Math.PI/360),height=(n-s)*111.195;
    return {width,height,ok:w>=-180&&e<=180&&s>=-85.1&&n<=85.1&&width>0&&height>0&&width*height<=25&&Math.max(width,height)<=12};
  }
  const searchCache=new Map();
  async function search(input,signal){
    const key=input.trim(),coords=key.match(/^([-+]?\d+(?:\.\d+)?)\s*[,;]\s*([-+]?\d+(?:\.\d+)?)$/);
    if(coords){
      const lat=Number(coords[1]),lon=Number(coords[2]);
      if(Math.abs(lat)>85||Math.abs(lon)>180)throw Error("Enter latitude between −85 and 85 and longitude between −180 and 180.");
      return [{label:key,lat,lon}];
    }
    if(key.length<2)throw Error("Enter a place name or a latitude, longitude pair.");
    const cached=searchCache.get(key.toLowerCase());if(cached)return cached;
    const params=new URLSearchParams({name:key,count:"7",language:"en",format:"json"});
    const data=await json("https://geocoding-api.open-meteo.com/v1/search?"+params,signal,11000,100000);
    const rows=(data.results||[]).filter(p=>Number.isFinite(p.latitude)&&Number.isFinite(p.longitude)).map(p=>({label:[...new Set([p.name,p.admin1,p.country].filter(Boolean))].join(", "),lat:p.latitude,lon:p.longitude}));
    searchCache.set(key.toLowerCase(),rows);return rows;
  }
  async function roads(bounds,signal){
    if(!dimensions(bounds).ok)throw Error("Zoom in to select a local area of up to 25 km².");
    const [w,s,e,n]=bounds.map(v=>v.toFixed(6));
    const query='[out:json][timeout:12];way["highway"~"^(trunk|primary|secondary|tertiary|residential|unclassified|living_street|service)$"]('+[s,w,n,e].join(",")+');(._;>;);out body;';
    const overpass="https://overpass-api.de/api/interpreter?"+new URLSearchParams({data:query});
    let payload;
    try{
      payload=await json(overpass,signal,11000,16000000);
      if(!Array.isArray(payload?.elements)||payload.remark)throw Error("Incomplete extract");
    }catch{
      if(signal.aborted)throw new DOMException("Cancelled","AbortError");
      try{payload=await json("https://api.openstreetmap.org/api/0.6/map.json?bbox="+[w,s,e,n].join(","),signal,20000,16000000)}
      catch{
        if(signal.aborted)throw new DOMException("Cancelled","AbortError");
        throw Error("Road download could not finish. Check your connection or zoom in for a smaller area, then try again.");
      }
    }
    return root.WorldRoads.network(payload,bounds);
  }
  root.WorldServices={dimensions,search,roads};
  if(typeof module!=="undefined"&&module.exports)module.exports=root.WorldServices;
})(globalThis);
