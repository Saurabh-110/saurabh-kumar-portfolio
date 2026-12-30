"use strict";
document.documentElement.classList.add("js");
const $ = s => document.querySelector(s);
const cards = [...document.querySelectorAll(".card")];
const filters = [...document.querySelectorAll("[data-filter]")];
for (const filter of filters) filter.onclick = () => {
  const kind = filter.dataset.filter;
  for (const button of filters) button.setAttribute("aria-pressed", String(button === filter));
  for (const card of cards) card.hidden = kind !== "all" && !card.dataset.tags.split(" ").includes(kind);
  const n = cards.filter(card => !card.hidden).length;
  $("#count").textContent = n + " projects shown";
  $("#work sup").textContent = String(n).padStart(2,"0");
};
const modal = $("#detail");
for (const card of cards) {
  card.querySelector(".open").onclick = event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    const title = document.createElement("h2");
    title.id = "project-name";
    title.textContent = card.querySelector("h3").firstChild.textContent;
    const notes = card.querySelector(".notes").cloneNode(true);
    $("#content").replaceChildren(title, ...notes.childNodes);
    modal.showModal();
    modal.scrollTop = 0;
  };
}
modal.addEventListener("click", e => {
  if (e.target.closest("a")) modal.close();
  if (e.target !== modal) return;
  const b = modal.getBoundingClientRect();
  if(e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) modal.close();
});
function pen(selector) {
  const c = $(selector).getContext("2d");
  c.setTransform(2,0,0,2,0,0);
  c.lineJoin = "round";
  return c;
}
function line(c,x,y,u,v,color,width=1) {
  c.beginPath(); c.moveTo(x,y); c.lineTo(u,v);
  c.strokeStyle = color; c.lineWidth = width; c.stroke();
}
function dot(c,x,y,r,color) {
  c.fillStyle=color; c.beginPath(); c.arc(x,y,r,0,Math.PI*2); c.fill();
}
function label(c,str,x,y,color,size=12,font="monospace") {
  c.fillStyle=color; c.font=size+"px "+font; c.fillText(str,x,y);
}
function random(seed) {
  return () => ((seed = Math.imul(1664525,seed)+1013904223 >>> 0)/4294967296);
}
const orange="#e66835", ink="#103f39", paper="#f8f7ef";
// Render a height field as an orthographic block model. The renderer samples
// front-parallel sections from back to front, hiding the far side of each ridge.
const lowMotion = matchMedia("(prefers-reduced-motion: reduce)");
const mouse = matchMedia("(hover: hover) and (pointer: fine)");
function makeTerrain() {
  const canvas = $("#terrain"), c=pen("#terrain");
  const N=168, side=N+1, field=new Float32Array(side*side);
  const X=249, Z=192, mid=309, initial=0.49;
  let seed=0, yaw=initial, drag=null, pending=false;
  function generate() {
    const rnd=random(924+seed++), p=rnd()*6.28;
    const summit=.34+rnd()*.16, second=.68+rnd()*.11;
    const bell=(x,w)=>Math.exp(-x*x/(w*w));
    let peak=0;
    for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){
      const x=i/N, z=j/N;
      const u=x+.021*Math.sin(13*z+p)+.014*Math.sin(24*x+11*z+p);
      const v=z+.018*Math.sin(13*x-11*z+p);
      const main=bell(u-summit+.13*(v-.4),.18)*bell(v-.40,.24);
      const east=bell(u-second,.15)*bell(v-.52,.19);
      const west=bell(u-.185,.135)*bell(v-.61,.2);
      const front=bell(u-.57,.23)*bell(v-.76,.14);
      const rough=1+.081*Math.sin(x*35-z*7+p)+.046*Math.cos(66*u+8*v)
                     +.018*Math.cos(142*x+18*z)+.012*Math.sin(235*x-12*z);
      const edge=Math.min(1,10*x,10*z,10*(1-x),10*(1-z));
      const value=(main+.61*east+.47*west+.33*front+.04)*rough*edge;
      field[j*side+i]=value;
      peak=Math.max(peak,value);
    }
    for(let i=0;i<field.length;i++)field[i]*=226/peak;
  }
  function sample(x,z) {
    const u=Math.min(N-.0001,Math.max(0,(x/X+1)*N/2));
    const v=Math.min(N-.0001,Math.max(0,(z/Z+1)*N/2));
    const i=u|0,j=v|0,t=j*side+i,a=u-i,b=v-j;
    return (field[t]*(1-a)+field[t+1]*a)*(1-b)
         + (field[t+side]*(1-a)+field[t+side+1]*a)*b;
  }
  // Cache the registration marks and the sun rather than repainting the grid.
  const sky=document.createElement("canvas");
  sky.width=canvas.width; sky.height=canvas.height;
  const bg=sky.getContext("2d");
  bg.scale(2,2);
  for(let x=36;x<=684;x+=18)for(let y=37;y<512;y+=18)dot(bg,x,y,.82,"#244f4645");
  for(const x of [36,684])for(const y of [37,505]){
    line(bg,x-6,y,x+6,y,"#58726a");line(bg,x,y-6,x,y+6,"#58726a");
  }
  const sun=bg.createLinearGradient(0,54,0,248);
  sun.addColorStop(0,"#f48148"); sun.addColorStop(1,"#d44d21");
  dot(bg,516,161,99,sun);
  const tint=c.createLinearGradient(0,64,0,460);
  tint.addColorStop(0,"#fffbed"); tint.addColorStop(.48,"#e6eee1");tint.addColorStop(1,"#a4c5b2");
  function render(){
    pending=false;
    c.clearRect(0,0,720,540);
    c.drawImage(sky,0,0,720,540);
    const a=Math.cos(yaw), b=Math.sin(yaw);
    const corners=[[-X,-Z],[X,-Z],[X,Z],[-X,Z]].map(([x,z])=>[a*x+b*z,a*z-b*x]);
    const depth=Math.abs(a)*Z+Math.abs(b)*X;
    const base=offset=>{
      const shape=new Path2D();
      for(const [u,d] of corners)shape.lineTo(360+u,mid+.455*d+offset);
      shape.closePath();return shape;
    };
    c.save();
    c.shadowColor="#173d384a";c.shadowOffsetY=24;c.shadowBlur=36;
    c.fillStyle=ink;c.fill(base(34));c.restore();
    // Exposed strata on the two camera-facing edges.
    for(let i=0;i<4;i++){
      const [l,d]=corners[i], [r,e]=corners[(i+1)%4];
      if(l<=r)continue;
      const colors=d>e?["#386b5d","#edd3aa","#b85a34","#225246"]:["#123f39","#edac6c","#964328","#092f2b"];
      const cuts=[0,11,15,19,36];
      const rock=(t,k)=>mid+.455*(d+(e-d)*t)+cuts[k]+(k&&k<4?3*Math.sin(t*6.283):0);
      for(let k=0;k<4;k++){
        c.beginPath();
        for(let j=0;j<=32;j++)c.lineTo(360+l+(r-l)*j/32,rock(j/32,k));
        for(let j=32;j>=0;j--)c.lineTo(360+l+(r-l)*j/32,rock(j/32,k+1));
        c.closePath();c.fillStyle=c.strokeStyle=colors[k];c.lineWidth=1;c.fill();c.stroke();
      }
    }
    c.fillStyle=tint;c.fill(base(0));
    // Keep the contour spacing readable on narrow canvases.
    const count=canvas.clientWidth<460 ? 64 : 90;
    for(let row=0;row<count;row++){
      const d=depth*((row+.5)*2/count-1), y=mid+.455*d;
      let left=-Infinity,right=Infinity;
      if(Math.abs(a)>1e-7){
        const u=b*d/a,w=X/Math.abs(a);
        left=u-w;right=u+w;
      }
      if(Math.abs(b)>1e-7){
        const u=-a*d/b,w=Z/Math.abs(b);
        left=Math.max(left,u-w);right=Math.min(right,u+w);
      }
      const points=Math.ceil((right-left)/2.7);
      c.beginPath();
      for(let k=0;k<=points;k++){
        const u=left+(right-left)*k/points;
        c.lineTo(360+u,y-.89*sample(a*u-b*d,b*u+a*d));
      }
      c.fillStyle=tint;c.fill();c.strokeStyle=ink;c.lineWidth=(row%5===0?1.8:1.02)*(90/count);c.stroke();
    }
    c.strokeStyle=ink;c.lineWidth=1.2;
    for(let i=0;i<4;i++){
      const [l,d]=corners[i], [r,e]=corners[(i+1)%4];
      if(l>r)line(c,360+l,mid+.455*d,360+r,mid+.455*e,ink,1.4);
    }
    const degrees=(Math.round((yaw-initial)*180/Math.PI)%360+360)%360;
    canvas.setAttribute("aria-valuenow",String(degrees));
    canvas.setAttribute("aria-valuetext",degrees+" degrees");
  }
  function turn(rad) {
    yaw=rad;
    if(!pending){pending=true;requestAnimationFrame(render);}
  }
  canvas.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    drag={id:e.pointerId,x:e.clientX,start:yaw,width:canvas.getBoundingClientRect().width};
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove=e=>{
    if(drag?.id===e.pointerId)turn(drag.start+(e.clientX-drag.x)*Math.PI*1.6/drag.width);
  };
  canvas.onlostpointercapture=()=>{drag=null;};
  const step=Math.PI/12;
  canvas.onkeydown=e=>{
    const next={ArrowLeft:yaw-step,ArrowRight:yaw+step,ArrowDown:yaw-step,
      ArrowUp:yaw+step,Home:initial,End:initial+359*Math.PI/180};
    if(Object.hasOwn(next,e.key)){e.preventDefault();turn(next[e.key]);}
  };
  $("#turn-left").onclick=()=>turn(yaw-step);
  $("#turn-right").onclick=()=>turn(yaw+step);
  $("#reset-view").onclick=()=>turn(initial);
  $("#redraw").onclick=()=>{generate();turn(initial);};
  generate();render();
  if("ResizeObserver" in window)new ResizeObserver(()=>turn(yaw)).observe(canvas);
}
makeTerrain();

// Actual rank pairs from the matched-order benchmark. Lower rank numbers come first.
function ranks() {
  const c=pen(".olist canvas");
  const pairs=[[1,1],[12,2],[3,3],[19,4],[17,5],[22,6],[24,9],[13,10],[18,11],[17,15],[6,16],[11,17],[20,20]];
  label(c,"LATE ORDERS",48,38,"#c9e2cf",13);
  label(c,"EXCESS DELAYS",420,38,"#c9e2cf",13);
  const y=n=>49+n*8.4;
  for(let i=0;i<2;i++)line(c,107+i*356,54,107+i*356,257,"#9ccbb889");
  for(const [a,b] of pairs) {
    if(b===2)continue;
    line(c,107,y(a),463,y(b),"#91c5b68a",1.5);
    dot(c,107,y(a),3,"#a4cec0");dot(c,463,y(b),3,"#a4cec0");
  }
  line(c,107,y(12),463,y(2),"#ff9055",3);
  dot(c,107,y(12),6,"#ff9055");dot(c,463,y(2),6,"#ff9055");
  label(c,"12",45,y(12)+12,paper,40,"Georgia,serif");
  label(c,"2",486,y(2)+13,paper,40,"Georgia,serif");
}
function waves() {
  const c=pen(".blast canvas");
  for(let x=35;x<550;x+=25)line(c,x,26,x,259,"#97684928");
  for(let y=42;y<260;y+=25)line(c,32,y,538,y,"#97684928");
  for(let j=0;j<22;j++) {
    c.beginPath();
    for(let x=30;x<=540;x++) {
      const a=(x-274+j*2)/98, z=Math.exp(-a*a)*Math.cos(.12*x+j*.27)*86;
      c.lineTo(x,95+j*4.6+z);
    }
    c.strokeStyle=j<10?"#c9552c":"#184d45";c.lineWidth=1.45;c.stroke();
  }
}
function tutor() {
  const c=pen(".tutor canvas");
  c.fillStyle="#153a37";c.beginPath();c.roundRect(76,40,391,200,12);c.fill();
  for(let j=0;j<3;j++)dot(c,100+j*14,60,4,["#ff955c","#f7d494","#8ac9aa"][j]);
  ["def two_sum(nums, target):","    seen = {}","    for i, n in enumerate(nums):","        diff = target - n"].forEach((t,i)=>label(c,t,100,96+25*i,i===0?"#faba85":"#eff4df",15));
  c.fillStyle=paper;c.beginPath();c.roundRect(191,182,320,76,10);c.fill();
  label(c,"HINT 01",210,207,"#af4317",12);label(c,"Which values have you seen already?",210,234,ink,16,"Arial");
}
function maze() {
  const c=pen(".path canvas"),rnd=random(12);
  const pts=[[3,9],[6,9],[6,5],[12,5],[12,10],[17,10],[17,7],[21,7],[21,3],[26,3]];
  for(let y=0;y<14;y++)for(let x=0;x<30;x++){
    c.fillStyle=rnd()<.23?"#12292e":Math.hypot(x-9,y-7)<9?"#42776e":"#315058";
    c.fillRect(16+x*18,17+y*18,16,16);
  }
  c.beginPath();pts.forEach(([x,y])=>c.lineTo(24+18*x,25+18*y));
  c.strokeStyle="#ff965f";c.lineWidth=6;c.stroke();
  for(const [x,y] of [pts[0],pts.at(-1)])dot(c,24+x*18,25+y*18,9,paper);
}
function plant(){
  const c=pen(".ore canvas"),rnd=random(1);
  for(let x=46;x<=530;x+=24)line(c,x,34,x,245,"#42221028");
  for(let y=42;y<=245;y+=25)line(c,39,y,532,y,"#42221028");
  for(let j=0;j<2;j++){
    c.beginPath();
    for(let x=40;x<531;x+=4) {
      const y=140+56*Math.sin(x*.023)+18*Math.sin(x*.071)+j*15+(rnd()-.5)*(j?47:14);
      c.lineTo(x,y);
    }
    c.strokeStyle=j?"#98412e":ink;c.lineWidth=2;c.stroke();
  }
}
function rock(){
  const c=pen(".rock canvas"),rnd=random(21);
  const nodes=[[281,28],[360,60],[419,163],[346,240],[235,253],[150,211],[170,104],[221,69]];
  const shades=["#254741","#607872","#e67748","#f4ccb2","#779994","#3b645b","#f6f0df","#36545b"];
  nodes.forEach(([x,y],i)=>{
    const [a,b]=nodes[(i+1)%nodes.length];
    c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.lineTo(303,163);c.closePath();
    c.fillStyle=shades[i];c.fill();c.save();c.clip();
    for(let n=0;n<1850;n++)dot(c,150+rnd()*270,28+rnd()*225,rnd()*1.8,"#0f292a55");
    c.restore();
  });
  for(const x of [116,454])for(const y of [28,257]){
    line(c,x,y,x+(x===116?24:-24),y,ink,2);
    line(c,x,y,x,y+(y===28?24:-24),ink,2);
  }
}
ranks();waves();tutor();maze();plant();rock();

// Support opening a case study from its link in a new tab.
function revealLinkedProject(){
  const article = cards.find(card => "#" + card.id + "-notes" === location.hash);
  if(article && !modal.open) article.querySelector(".open").click();
}
window.addEventListener("hashchange", revealLinkedProject);
revealLinkedProject();

// Give each resting surface a local light source. No animation loop runs at idle.
function tilt(target,surface,amount){
  let frame=0;
  function reset(){
    cancelAnimationFrame(frame);
    frame=0;
    for(const name of ["roll","pitch","spot","panX","panY"])surface.style.removeProperty("--"+name);
  }
  target.addEventListener("pointermove",event=>{
    if(!mouse.matches||lowMotion.matches||event.pointerType==="touch"||frame)return;
    frame=requestAnimationFrame(()=>{
      frame=0;
      const b=target.getBoundingClientRect();
      if(!b.width||!b.height)return;
      const x=(event.clientX-b.left)/b.width, y=(event.clientY-b.top)/b.height;
      const s=surface.style;
      s.setProperty("--roll",((x-.5)*amount*2)+"deg");
      s.setProperty("--pitch",((.5-y)*amount*1.5)+"deg");
      s.setProperty("--spot",x*100+"% "+y*100+"%");
      s.setProperty("--panX",(x-.5)*2+"%");
      s.setProperty("--panY",(y-.5)*3+"%");
    });
  });
  target.addEventListener("pointerleave",reset);
  target.addEventListener("pointercancel",reset);
  lowMotion.addEventListener("change",reset);
}
for(const card of cards)tilt(card.querySelector(".open"),card.querySelector(".art"),6);
for(const panel of document.querySelectorAll(".rows article"))tilt(panel,panel,2);
tilt($(".photo"),$(".photo"),10);
if("IntersectionObserver" in window && !lowMotion.matches) {
  const observer=new IntersectionObserver(entries=>{
    for(const entry of entries)if(entry.isIntersecting){
      observer.unobserve(entry.target);
      entry.target.classList.add("entering");
    }
  },{threshold:.09});
  document.querySelectorAll(".card,.rows,.story,footer .wrap").forEach(el=>observer.observe(el));
}
// Echo the terrain in the contact section with a family of orbital curves.
const echo=pen("#echo");
for(let j=0;j<48;j++){
  echo.beginPath();
  for(let i=0;i<=240;i++){
    const a=i*Math.PI/120, t=j/47;
    const x=280+216*Math.cos(a)+35*Math.sin(2*a+t*3);
    const y=148+57*Math.sin(a)+64*Math.cos(a*2+t*3)-31*Math.cos(a+2*t);
    echo.lineTo(x,y);
  }
  echo.strokeStyle=j===22?"#ff844a":"#b0dec9aa";echo.lineWidth=j===22?2:1;echo.stroke();
}
