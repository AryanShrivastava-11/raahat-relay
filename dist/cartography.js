/* Original schematic terrain. All geometry is illustrative, in exercise coordinates. */
(function(){
  "use strict";
  const {nodes,edges}=Relay;
  const byId=Object.fromEntries(nodes.map(n=>[n.id,n]));
  const W=900,H=430;
  const earth=document.createElement("canvas");
  earth.width=W*2;earth.height=H*2;
  const g=earth.getContext("2d");g.scale(2,2);
  function terrain(x,y){
    return Math.sin(x*.010+y*.006+1.4*Math.sin(y*.013))*24+
      Math.cos(y*.018-x*.005+Math.sin(x*.025)) *13+
      Math.sin(x*.034+y*.026)*4+Math.sin(y*.066-x*.012)*2;
  }
  let seed=42211;
  function random(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
  function line(ctx,pts,color,width,dash=[]){
    ctx.beginPath();ctx.setLineDash(dash);ctx.strokeStyle=color;ctx.lineWidth=width;
    pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke();ctx.setLineDash([]);
  }
  g.fillStyle="#213d31";g.fillRect(0,0,W,H);
  // Soft elevation shading with closely spaced, interpolated contour lines.
  const step=5;
  for(let x=0;x<W;x+=step)for(let y=0;y<H;y+=step){
    const a=terrain(x,y), shade=Math.round(6+a*.19+random()*3);
    g.fillStyle='rgb('+[26+shade,47+shade,38+shade].join(",")+')';g.fillRect(x,y,step,step);
  }
  for(let level=-48;level<49;level+=2.4){
    g.beginPath();
    for(let x=0;x<W;x+=step)for(let y=0;y<H;y+=step){
      const corners=[[x,y],[x+step,y],[x+step,y+step],[x,y+step]];
      const vals=corners.map(p=>terrain(...p));const cross=[];
      for(let i=0;i<4;i++){
        const j=(i+1)%4;
        if((vals[i]<level)!==(vals[j]<level)){
          const f=(level-vals[i])/(vals[j]-vals[i]);
          cross.push([corners[i][0]+f*(corners[j][0]-corners[i][0]),corners[i][1]+f*(corners[j][1]-corners[i][1])]);
        }
      }
      for(let i=1;i<cross.length;i+=2){g.moveTo(...cross[i-1]);g.lineTo(...cross[i]);}
    }
    g.strokeStyle="rgba(169,187,135,.30)";g.lineWidth=.72;g.stroke();
  }
  g.save();g.strokeStyle="#aec29412";g.lineWidth=.7;
  for(let x=15;x<W;x+=55){g.beginPath();g.moveTo(x,0);g.lineTo(x,H);g.stroke()}
  for(let y=5;y<H;y+=55){g.beginPath();g.moveTo(0,y);g.lineTo(W,y);g.stroke()}g.restore();
  // Meandering water and narrow side channels.
  function riverX(y){return 394+.23*(y-180)+34*Math.sin(y*.020+1)+17*Math.sin(y*.047)}
  for(const branch of [0,1,2]){
    const pts=[];
    for(let y=-15;y<=H+15;y+=2){
      const x=riverX(y)+(branch===1?35*Math.sin(y*.012)-15:branch===2? -42+13*Math.cos(y*.019):0);
      pts.push([x,y]);
    }
    const width=branch===0?18:branch===1?6:3;
    line(g,pts,"#507566",width+2);line(g,pts,"#285853",width);line(g,pts,"#51847888",1);
  }
  for(const n of nodes.filter(n=>n.type==="village"||n.type==="depot")){
    for(let i=0;i<85;i++){
      const a=random()*Math.PI*2,r=Math.sqrt(random())*39;
      const x=n.x+Math.cos(a)*r,y=n.y+Math.sin(a)*r*.68;
      g.save();g.translate(x,y);g.rotate(-.3+random()*.6);g.fillStyle=random()>.6?"#89917b75":"#74816f6b";g.fillRect(0,0,2+random()*4,1.5+random()*2.5);g.restore();
    }
  }
  g.save();g.translate(430,302);g.rotate(1.24);g.fillStyle="#a3c2b3";g.font='italic 13px Georgia';g.fillText("Barak River",0,0);g.restore();
  g.fillStyle="#a6b49b90";g.font='10px monospace';g.fillText("WEST FLOODPLAIN",28,205);g.fillText("EASTERN RIDGE",675,52);
  const c=document.getElementById("map"),ctx=c.getContext("2d");
  let z=1,pan=[0,0],world,hit=[],drag=null,ignore=false;
  function points(e){return [[byId[e.a].x,byId[e.a].y],...e.bends,[byId[e.b].x,byId[e.b].y]]}
  function mid(e){const p=points(e);return p[Math.floor(p.length/2)]}
  function draw(){
    if(!world||!c.clientWidth)return;
    const w=c.clientWidth,h=c.clientHeight,d=Math.min(devicePixelRatio||1,2);
    if(c.width!==Math.round(w*d))c.width=Math.round(w*d);if(c.height!==Math.round(h*d))c.height=Math.round(h*d);ctx.setTransform(d,0,0,d,0,0);
    const s=Math.min(w/900,(h-44)/430)*z;
    pan=[Math.max(-W*s*.42,Math.min(W*s*.42,pan[0])),Math.max(-H*s*.42,Math.min(H*s*.42,pan[1]))];
    const ox=(w-900*s)/2+pan[0],oy=(h-430*s)/2+pan[1]+10;
    ctx.fillStyle="#203a2c";ctx.fillRect(0,0,w,h);
    ctx.save();ctx.translate(ox,oy);ctx.scale(s,s);ctx.drawImage(earth,0,0,W,H);
    hit=[];
    const colors={open:"#a2d196",unknown:"#f3be63",closed:"#f08774"};
    for(const e of edges){
      const pts=points(e),state=world.states[e.id];
      for(let i=1;i<pts.length;i++)hit.push({id:e.id,segment:[pts[i-1],pts[i]].map(([x,y])=>[x*s+ox,y*s+oy])});
      line(ctx,pts,"#192c24",5.2/s);
      line(ctx,pts,colors[state],(state==="unknown"?1.8:1.6)/s,state==="unknown"?[4.5/s,4/s]:[]);
      if(world.states[e.id]==="unknown"||Relay.answers[e.id]){
        const [x,y]=mid(e);hit.push({id:e.id,x:x*s+ox,y:y*s+oy});
        ctx.beginPath();ctx.arc(x,y,4/s,0,Math.PI*2);ctx.fillStyle=colors[state];ctx.fill();ctx.strokeStyle="#253125";ctx.lineWidth=1.5/s;ctx.stroke();
      }
    }
    for(const n of nodes){
      if(n.type==="junction")continue;
      const x=n.x*s+ox,y=n.y*s+oy;
      ctx.save();ctx.translate(n.x,n.y);ctx.scale(1/s,1/s);
      const k=n.type==="depot"?"#f4f5d8":({reachable:colors.open,uncertain:colors.unknown,isolated:colors.closed})[world.access[n.id]];
      ctx.fillStyle="#1b3226";ctx.strokeStyle=k;ctx.lineWidth=1.5;
      if(n.type==="depot"){ctx.save();ctx.rotate(Math.PI/4);ctx.fillStyle="#cfdec5";ctx.fillRect(-5,-5,10,10);ctx.restore();}
      else {ctx.beginPath();ctx.arc(0,0,4.3,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.beginPath();ctx.arc(0,0,1.4,0,Math.PI*2);ctx.fillStyle=k;ctx.fill()}
      const font=w<480?10.5:12;ctx.font='550 '+font+'px -apple-system, sans-serif';ctx.textAlign="center";ctx.lineJoin="round";ctx.lineWidth=3.7;ctx.strokeStyle="#193328";ctx.fillStyle="#edf2df";
      ctx.strokeText(n.name,0,n.type==="depot"?20:-10);ctx.fillText(n.name,0,n.type==="depot"?20:-10);
      hit.push({id:n.id,x,y});ctx.restore();
    }
    const selected=edges.find(e=>e.id===world.selected);
    if(selected){
      const [x,y]=mid(selected);ctx.save();ctx.translate(x,y);ctx.scale(1/s,1/s);
      ctx.strokeStyle="#ffcf78";ctx.lineWidth=1.4;ctx.beginPath();ctx.arc(0,0,8,0,Math.PI*2);ctx.stroke();
      ctx.font="600 11px -apple-system, sans-serif";
      const tw=ctx.measureText(selected.name).width+14;
      ctx.fillStyle="#202c20";ctx.strokeStyle="#b18c50";ctx.lineWidth=1;ctx.fillRect(-tw/2,12,tw,19);ctx.strokeRect(-tw/2,12,tw,19);ctx.textAlign="center";ctx.fillStyle="#ffcf85";ctx.fillText(selected.name,0,25);ctx.restore();
    }
    ctx.restore();
  }
  function distance(t,x,y){
    if(!t.segment)return Math.hypot(t.x-x,t.y-y);
    const [[ax,ay],[bx,by]]=t.segment,dx=bx-ax,dy=by-ay;
    const f=Math.min(1,Math.max(0,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy||1)));
    return Math.hypot(ax+dx*f-x,ay+dy*f-y);
  }
  c.addEventListener("pointerdown",e=>{
    if(drag||e.button!==0)return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,p:[...pan]};ignore=false;c.setPointerCapture(e.pointerId);
  });
  c.addEventListener("pointermove",e=>{
    if(drag?.id!==e.pointerId)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(Math.hypot(dx,dy)>5)ignore=true;
    if(ignore){pan=[drag.p[0]+dx,drag.p[1]+dy];draw()}
  });
  c.addEventListener("pointerup",e=>{
    if(drag?.id!==e.pointerId)return;
    drag=null;if(ignore)return;
    const box=c.getBoundingClientRect(),x=e.clientX-box.left,y=e.clientY-box.top;
    const hits=hit.map(t=>({...t,d:distance(t,x,y)}));
    const pick=hits.filter(t=>!t.segment&&t.d<10).sort((a,b)=>a.d-b.d)[0] || hits.filter(t=>t.d<8).sort((a,b)=>a.d-b.d)[0];
    if(pick)world.choose(pick.id);
  });
  for(const event of ["pointercancel","lostpointercapture"])c.addEventListener(event,e=>{if(drag?.id===e.pointerId)drag=null});
  new ResizeObserver(draw).observe(c);
  function zoom(f){z=Math.max(.8,Math.min(2.4,z*f));draw()}
  document.querySelector("#zoomIn").onclick=()=>zoom(1.2);document.querySelector("#zoomOut").onclick=()=>zoom(1/1.2);document.querySelector("#fit").onclick=()=>{z=1;pan=[0,0];draw()};
  window.drawRelayMap=data=>{world=data;draw()};
})();
