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
let seed=0;
function terrain() {
  const c = pen("#terrain");
  const rnd = random(924+seed++);
  c.clearRect(0,0,720,540);
  for(let x=36;x<=684;x+=18) for(let y=37;y<512;y+=18) dot(c,x,y,.75,"#244f463b");
  for(const x of [36,684]) for(const y of [37,505]) {
    line(c,x-6,y,x+6,y,"#58726a");line(c,x,y-6,x,y+6,"#58726a");
  }
  const sunX=490+66*rnd();
  dot(c,sunX,177,102,orange);
  c.setLineDash([3,5]);
  line(c,36,281,684,281,"#41675f88");
  line(c,328,37,328,505,"#41675f88");
  c.setLineDash([]);
  const heights=[247,118,151,92].map(h=>h*(.9+.2*rnd()));
  const phase=rnd()*6;
  const bell=(z,w)=>Math.exp(-z*z/(w*w));
  // Parallel sections of a synthetic elevation surface, painted back to front.
  for(let j=0;j<=100;j++) {
    const t=j/100;
    const ridge=new Path2D();
    for(let k=0;k<=380;k++) {
      const a=k/380, x=48+600*a+45*t;
      const u=a+.025*Math.sin(7*t+phase)+.024*Math.sin(15*a+3*t+phase);
      const z=heights[0]*bell(u-.45+.18*t,.16)*bell(t-.30,.29)
        + heights[1]*bell(u-.21,.13)*bell(t-.24,.24)
        + heights[2]*bell(u-.79-.06*t,.20)*bell(t-.46,.27)
        + heights[3]*bell(u-.51-.22*t,.18)*bell(t-.70,.19);
      const ripples=9*Math.sin(23*a+7*t+phase)+5*Math.sin(53*a-12*t)+2*Math.sin(102*a+phase+11*t);
      const y=282+208*t-54*a+22*Math.sin(a*4.9+t*5.5)-z*(1+ripples/100);
      if(k===0)ridge.moveTo(x,y); else ridge.lineTo(x,y);
    }
    c.fillStyle=paper;
    const mask = new Path2D(ridge);
    mask.lineTo(700,540);mask.lineTo(36,540);mask.closePath();c.fill(mask);
    c.strokeStyle=ink;c.lineWidth=j%5===0?1.9:1.12;c.stroke(ridge);
  }
}
terrain();
$("#redraw").onclick = terrain;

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
