"use strict";
const $=s=>document.querySelector(s);
const chapters=[...document.querySelectorAll("main section")];
const links=[...document.querySelectorAll(".rail a")];
const stage=$("#stage"),nav=$("#nav"),panel=$("#panel"),sheet=$("#sheet"),menu=$("#menu");
const descriptions=[
  "A loaded truck above a terraced open pit with a headframe and conveyors at sunset.",
  "A mine headframe, hoist wheels and a conveyor carrying ore into a processing plant.",
  "The control desk shows monthly Olist orders and late deliveries across Brazil.",
  "A route through a 3D grid in the software lab, surrounded by server racks."
];
let current=0,focusReturn=null;
function menuState(open){
 nav.classList.toggle("show",open);
 menu.setAttribute("aria-expanded",String(open));
}
menu.onclick=()=>menuState(!nav.classList.contains('show'));
document.addEventListener('click',e=>{
 if(!e.target.closest('#menu'))menuState(false);
});
function show(n){
 chapters.forEach((chapter,i)=>{
   chapter.hidden=n!==i;
   chapter.classList.toggle("current",i===n);
   if(i===n)links[i].setAttribute("aria-current","step");
   else links[i].removeAttribute("aria-current");
 });
 current=n;stage.dataset.scene=n;
 const still=$("#still");
 still.src="assets/scene-"+n+".webp";still.alt=descriptions[n];
 $("#viewport").setAttribute("aria-label",links[n].textContent.slice(2).trim()+" scene");
 window.dispatchEvent(new CustomEvent('chapter',{detail:n}));
}
function dialog(id){
 const source=document.getElementById(id);
 if(!(source instanceof HTMLTemplateElement))return;
 const detail=id.endsWith("-notes");
 $("#all").hidden=!detail;$("#eyebrow").hidden=detail;
 $("#eyebrow").textContent=id==="work"?"Project index":id==="experience"?"Career":"About & contact";
 sheet.replaceChildren(source.content.cloneNode(true));
 if(!panel.open){
   focusReturn=document.activeElement;
   panel.showModal();
 }
 panel.scrollTop=0;$("#dismiss").focus({preventScroll:true});
 sheet.querySelectorAll("[data-filter]").forEach(button=>{
   button.onclick=()=>{
     sheet.querySelectorAll("[data-filter]").forEach(el=>el.setAttribute("aria-pressed",String(el===button)));
     const tag=button.dataset.filter;
     sheet.querySelectorAll(".project").forEach(el=>el.hidden=tag!=="all"&&!el.dataset.tags.split(' ').includes(tag));
   };
 });
}
function route(){
 const id=location.hash.slice(1);
 const n=chapters.findIndex(s=>s.id===id);
 menuState(false);
 if(n>=0||!id||id==="home"){
   if(panel.open)panel.close();
   show(n<0?0:n);
 }else dialog(id==="contact"?"about":id);
}
function closePanel(){
 if(panel.open)panel.close();
 history.replaceState(null,"","#"+chapters[current].id);
 if(focusReturn?.isConnected)focusReturn.focus({preventScroll:true});
}
$("#dismiss").onclick=closePanel;
panel.oncancel=e=>{e.preventDefault();closePanel()};
panel.onclick=e=>{
 if(e.target!==panel)return;
 const r=panel.getBoundingClientRect();
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closePanel();
};
function next(step){
 const n=(current+step+chapters.length)%chapters.length;
 history.replaceState(null,"","#"+chapters[n].id);show(n);
}
$("#back").onclick=()=>next(-1);
$("#next").onclick=()=>next(1);
window.addEventListener("hashchange",route);
window.addEventListener("keydown",e=>{
 if(panel.open||e.altKey||e.ctrlKey||e.metaKey)return;
 if(e.key==="Escape")menuState(false);
 if(e.key==="ArrowRight"||e.key==="ArrowLeft"){e.preventDefault();next(e.key==="ArrowRight"?1:-1);}
});
let lock=0,scroll=0,stamp=0;
window.addEventListener("wheel",e=>{
 if(panel.open||e.ctrlKey||stage.offsetHeight>innerHeight+2||Math.abs(e.deltaY)<Math.abs(e.deltaX))return;
 const now=performance.now();
 if(now-stamp>190)scroll=0;
 stamp=now;
 if(now<lock)return;
 scroll+=e.deltaY*(e.deltaMode?25:1);
 if(Math.abs(scroll)>52){
   const by=Math.sign(scroll);scroll=0;lock=now+900;
   if(current+by>=0&&current+by<4)next(by);
 }
},{passive:true});
let touch;
stage.addEventListener("touchstart",e=>{touch=e.touches.length===1?e.touches[0]:null},{passive:true});
stage.addEventListener("touchend",e=>{
 if(!touch||e.touches.length||stage.offsetHeight>innerHeight+2)return;
 const point=e.changedTouches[0],dy=touch.clientY-point.clientY;
 if(Math.abs(dy)>64&&Math.abs(dy)>Math.abs(point.clientX-touch.clientX)*1.5){
   const by=Math.sign(dy);if(current+by>=0&&current+by<4)next(by);
 }
 touch=null;
},{passive:true});
route();
// Pre-rendered illustrations remain usable if WebGL is unavailable.
import("./world.js?v=mine1").catch(error=>{console.warn(error.message);stage.classList.remove('live');$("#viewer").hidden=true;});
