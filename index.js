import {stops,road,wrap,clamp,smooth,mapPath} from './road.js';
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
const canvas=$('#world'),sections=$$('section'),pins=$$('.pin'),still=$('#still');
const panel=$('#panel'),sheet=$('#sheet'),ride=$('#ride'),film=$('#film'),filmCanvas=$('#film canvas');
const menu=$('#menu'),nav=$('#nav'),reduce=matchMedia('(prefers-reduced-motion:reduce)');
const compact=matchMedia('(max-width:820px),(max-aspect-ratio:10/11)');
const shortLandscape=matchMedia('(min-width:560px) and (max-height:540px)');
const names=['campus','campus','blast','view','olist','tutor','office','view'];
const positions=[0,0,.031,.449,.505,.767,stops.office[3],1.50];
const views=[
 [0,-1.6,1,103,0,.362],[0,9.08,-13,37,.14,.33],[-14,3,1,48,-.44,.49],
 [0,-3.55,19,44,-.22,.372],[8,2.9,7,34,-.42,.26],[16,4.55,-3,30,1.19,.44],
 [11,5.85,-14,26,.46,.43],[0,1,1,97,-.38,.36]
];
const keys=['olist','blast','ore','tutor','path','rock'];
const mix=(a,b,f)=>a+(b-a)*f;
const model={id:'campus',view:views[0],t:0,seat:0,walk:1,arrive:0,split:1,room:0,night:false,time:0,riding:0,mx:0,my:0,ratio:1};
let scrollPos=0,offset=0,parked=null,trip=null,holding=null;
let zoom=1,orbit=0,tilt=0,drag,pointerX=0,pointerY=0;
let ready=false,render,dirty=true,frame=0,last=0,ratio=1,slow=0;
let stalls=0,lightRides=false;
const spriteSheets=[],poster=new Image(),boarding=new Image();
const markers=[[.56503,.24405],[.31628,.477],[.57637,.39946],[.69596,.32481]];
const pinned=$('#markers'),mode=$('#theme');
function loadSheet(i){
 const n=Math.floor((i%180+180)%180/20);
 if(!spriteSheets[n]){
  const img=new Image();img.src='assets/road-'+n+'.webp?v=forest2';spriteSheets[n]=img;
 }
 return spriteSheets[n];
}
function warm(){
 if(!trip?.illustrated||reduce.matches)return;
 if(!poster.src)poster.src='assets/drive.webp?v=forest2';
 if(!boarding.src&&trip.start===0)boarding.src='assets/board.webp?v=forest2';
 // Preload only the sheets the current route crosses, including the wrap at frame 180.
 const first=wrap(model.t)*180;
 const remaining=wrap(stops[trip.id][3]-model.t)*180;
 for(let i=Math.floor(first/20);i<=Math.floor((first+remaining)/20);i++)loadSheet(i*20);
}
function pinPositions(loc){
 const rect=canvas.getBoundingClientRect();
 const widths=pins.map(pin=>pin.offsetWidth/2+6);
 for(let i=0;i<pins.length;i++){
   const pin=pins[i],w=widths[i];
   pin.style.left=Math.max(w,Math.min(rect.width-w,loc[i][0]*rect.width))+'px';
   pin.style.top=loc[i][1]*rect.height+'px';
 }
}
function fallback(){
 const {t,seat,room,view,arrive}=model;
 // Limit the chapter's magnification before applying the visitor's zoom.
 const cameraScale=Math.min(1.32,103/(view[3]*zoom))*zoom;
 const scale=(cameraScale+seat*.6);
 still.style.transform='translate(-50%,-50%) scale('+scale+')';
 still.style.marginLeft=-(view[0]*.48)+'%';
 still.style.marginTop=-(view[2]*.22)+'%';
 if(!pinned.hidden){
  const p=still.getBoundingClientRect(),rect=canvas.getBoundingClientRect();
  pinPositions(markers.map(([x,y])=>[(p.left+p.width*x)/rect.width,(p.top+p.height*y)/rect.height]));
 }
 const car=$('#still i'),p=road(t);
 car.style.display=scrollPos>.04||trip||parked!==null?'block':'none';
 car.style.left=(.5+p.x/(77-p.z*.71))*100+'%';car.style.top=(.503+p.z/(117-p.z*1.04))*100+'%';
 film.hidden=!trip||seat<.25||room;
 if(film.hidden)return;
 const ctx=filmCanvas.getContext('2d'),f=Math.floor(wrap(t)*180),img=loadSheet(f);
 if(trip.start===0&&arrive===0&&seat<.84&&boarding.naturalWidth){ctx.drawImage(boarding,0,0,560,316);}
 else if(img.naturalWidth)ctx.drawImage(img,f%5*560,Math.floor(f%20/5)*316,560,316,0,0,560,316);
 else if(poster.naturalWidth)ctx.drawImage(poster,0,0,560,316);
 film.style.opacity=clamp((seat-.25)*2);
 filmCanvas.style.transform='scale('+(1+.18*(1-seat))+')';
}
function disableWorld(){
 ready=false;render=null;drag=null;document.body.classList.remove('live');
 if(trip){trip.illustrated=true;warm();}
 if(!trip&&!holding)model.seat=0;
 dirty=true;wake();
}
function renderFrame(){
 model.portrait=compact.matches&&!shortLandscape.matches;
 model.ratio=Math.min(ratio,devicePixelRatio,1760/innerWidth,1220/innerHeight);
 const onMap=scrollPos<.14&&!trip&&!holding&&!model.arrive&&zoom===1&&Math.abs(orbit)<.12&&Math.abs(tilt)<.12;
 document.body.classList.toggle('focused',scrollPos>.14||zoom>1.02||Math.abs(orbit)>.26);
 if(pinned.hidden===onMap)pinned.hidden=!onMap;
 const illustrated=trip?.illustrated||holding?.illustrated;
 if(ready&&!illustrated){
  try{
   const loc=render(model);if(onMap&&loc)pinPositions(loc);
  }catch(e){console.warn('Switching to the illustrated tour.',e);disableWorld();}
 }
 document.body.classList.toggle('live',ready&&!illustrated);
 if(!ready||illustrated)fallback();
 else film.hidden=true;
}
function onScroll(){
 if(trip||holding||panel.open)return;
 const y=window.scrollY,viewport=canvas.clientHeight||innerHeight;
 let n=0;
 while(n<sections.length-1&&sections[n+1].offsetTop<=y)n++;
 const old=scrollPos;
 for(const section of sections){
  const copy=section.firstElementChild;
  // If a chapter is taller than the screen, let readers reach its last
  // button before fading the text or moving on to the next camera angle.
  const top=section.offsetTop-y,height=section.offsetHeight;
  const span=Math.min(height,viewport);
  const dist=top>=0?top/span:Math.min(0,top+height-span)/span;
  if(section===sections[n])scrollPos=n+clamp(-dist);
  const a=compact.matches?clamp(1+dist*5):clamp(1+dist*2.7);
  const b=clamp(1.27-dist*1.55);
  copy.style.opacity=Math.min(a,b);
  copy.style.pointerEvents=(a<.4||b<.4)?'none':'auto';
 }
 const step=Math.round(scrollPos),next=sections[step+1];
 $('#scroll').href='#'+(next?.id||'home');
 $('#scroll span').textContent=step===0?'Scroll to explore':next?'Continue tour':'Back to top';
 if(Math.abs(scrollPos-old)>.0001){zoom=1;tilt=orbit=0;}
 dirty=true;wake();
}
function scrolling(){
 const x=Math.min(sections.length-1,scrollPos),i=Math.min(6,Math.floor(x)),n=Math.round(x),f=smooth(x-i);
 const v=views[i].map((a,k)=>mix(a,views[i+1][k],f));
 v[3]/=zoom;v[4]+=orbit;v[5]=Math.min(1.14,Math.max(.13,v[5]+tilt));
 model.view=v;model.id=names[n];
 let t=mix(positions[i],positions[i+1],f);
 if(parked!==null){
   // Preserve the actual car location after returning from a case study.
   // Rejoin the scroll path over the following chapter rather than snapping.
   const w=smooth(clamp(Math.abs(x-offset)));
   const old=positions[Math.floor(offset)]||0;
   const next=positions[Math.min(7,Math.floor(offset)+1)];
   const origin=mix(old,next,smooth(offset-Math.floor(offset)));
   const delta=wrap(parked-origin+.5)-.5;
   t+=delta*(1-w);
   if(w===1)parked=null;
 }
 model.t=t;
 model.walk=(1-smooth(clamp((x-1)*4)))*(parked===null?1:0);
 model.arrive=model.riding=model.seat=model.room=0;model.split=1;
}
function wake(){if(!frame&&!document.hidden)frame=requestAnimationFrame(tick);}
function tick(now){
 frame=0;
 if(document.hidden||panel.open)return;
 const dt=now-last;
 if(!trip&&!dirty&&dt<30){wake();return;}
 // Sustained slow frames lower pixel cost on integrated graphics.
 if(ready&&!trip?.illustrated&&!reduce.matches&&last&&!dirty){
  slow=dt>61?slow+1:Math.max(0,slow-1);
  if(slow>=6||dt>250){ratio=Math.max(.59,ratio*.81);slow=0;}
  // Severe stalls can consume a whole ride on software renderers.
  // Keep 3D for exploring the island and use the baked passenger frames in transit.
  stalls=dt>250?stalls+1:Math.max(0,stalls-1);
  if(stalls>=2||trip&&dt>600){
   lightRides=true;
   if(trip){trip.illustrated=true;warm();}
  }
 }
 last=now;dirty=false;
 model.time=reduce.matches?0:now*.001;
 if(trip){travel(now);if(!trip)return;}
 else scrolling();
 model.mx+=.11*(pointerX-model.mx);model.my+=.11*(pointerY-model.my);
 renderFrame();
 if(trip||ready&&!reduce.matches&&!panel.open)wake();
}
function menuState(show){
 nav.classList.toggle('show',show);menu.setAttribute('aria-expanded',String(show));
}
menu.onclick=()=>menuState(!nav.classList.contains('show'));
mode.onclick=()=>{
 model.night=!model.night;document.body.classList.toggle('night',model.night);
 mode.setAttribute('aria-pressed',String(model.night));
 mode.querySelector('use').setAttribute('href',model.night?'#sun':'#moon');
 still.querySelector('img').src='assets/'+(model.night?'night':'island')+'.webp?v=forest2';
 dirty=true;wake();
};
function reset(){zoom=1;orbit=tilt=0;dirty=true;wake();}
$('#reset').onclick=reset;
for(const [id,d] of [['plus',.13],['minus',-.13]]){
 $('#'+id).onclick=()=>{
   const next=Math.max(.77,Math.min(1.38,+((zoom+d).toFixed(2))));
   zoom=Math.abs(next-1)<.065?1:next;
   dirty=true;wake();
 };
}
canvas.onpointerdown=e=>{
 if(!ready||!e.isPrimary||e.button||trip)return;
 canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,u:orbit,v:tilt};
};
canvas.onlostpointercapture=()=>drag=null;
window.addEventListener('pointermove',e=>{
 if(trip){pointerX=e.clientX/innerWidth*2-1;pointerY=1-e.clientY/innerHeight*2;return;}
 if(!drag)return;
 orbit=drag.u+(drag.x-e.clientX)*4.4/innerWidth;
 tilt=drag.v+(e.clientY-drag.y)*1.6/innerHeight;dirty=true;wake();
});
document.addEventListener('visibilitychange',()=>{
 last=0;
 if(trip)trip.lastFrame=performance.now();
 wake();
});
window.addEventListener('resize',()=>{onScroll();dirty=true;wake()});
window.addEventListener('scroll',onScroll,{passive:true});
reduce.onchange=()=>{if(reduce.matches&&trip)finish();dirty=true;wake()};
const here=$('#here'),statusText=$('#status'),trail=$('#trail');
$('#circuit').setAttribute('d',mapPath());
function dot(node,t){
 const p=road(t);node.setAttribute('cx',p.x);node.setAttribute('cy',p.z);
}
let rides=0,focusReturn;
function depart(id){
 if(!keys.includes(id))return;
 const destinationImage=new Image();destinationImage.src='assets/'+id+'.webp?v=forest2';
 if(panel.open)panel.close();
 const checkpoint=holding;
 if(holding)history.replaceState(null,'','#'+id+'-notes');
 holding=null;
 const start=model.t,end=stops[id][3];
 const dist=wrap(end-start);
 const same=dist<.002||dist>.998;
 const drive=rides?1650+dist*1800:2270+dist*2190;
 const enter=checkpoint&&model.seat>.9?0:rides?1050:1370;
 trip={start,dist,drive,enter,lastFrame:performance.now(),elapsed:0,id,walk:model.walk,view:model.view.slice(),exit:998,
       illustrated:!ready||lightRides||!!checkpoint?.illustrated};
 pointerX=pointerY=0;
 if(same||reduce.matches){finish();return;}
 $('#destination').textContent=stops[id][2];
 $('#meter').style.width='0%';dot($('#goal'),end);dot(here,start);
 statusText.textContent='Boarding';
 document.body.classList.add('riding');ride.hidden=false;$('#skip').focus({preventScroll:true});
 last=0;warm();wake();
}
function travel(now){
 // Advance only while the ride is visible. Bound a single frame's jump
 // during shader compilation or a temporarily unresponsive graphics driver.
 trip.elapsed+=Math.max(0,Math.min(180,now-trip.lastFrame));
 trip.lastFrame=now;
 const {id,elapsed,start,dist,enter,drive,exit,walk,view}=trip;
 const e=enter?smooth(clamp(elapsed/enter)):1;
 const u=clamp((elapsed-enter)/drive),a=clamp((elapsed-enter-drive)/exit);
 const progress=u*u*(3-2*u);
 model.id=id;model.t=start+progress*dist;
 model.walk=walk*(1-smooth(clamp((e-.31)*2.61)))+smooth(clamp((a-.16)*1.65));
 model.view=view;model.seat=e*(1-smooth(clamp((a-.2)/.73)));
 model.split=1-e;model.arrive=a;model.riding=u;
 const featured=id==='olist'||id==='path';
 model.room=featured&&a>.95?clamp((a-.95)*20):0;
 if(a>0)model.split=0;
 dot(here,model.t);trail.setAttribute('d',mapPath(model.t,dist*(1-progress)));
 $('#meter').style.width=100*clamp(elapsed/(enter+drive+exit))+'%';
 const label=e<1?'Boarding':a>0?'Arriving':'Passenger view';
 if(label!==statusText.textContent)statusText.textContent=label;
 if(elapsed>enter+drive+exit+(featured?650:220))finish();
}
function endRide(){
 trip=holding=null;ride.hidden=true;film.hidden=true;document.body.classList.remove('riding');
}
function finish(){
 if(!trip)return;
 const id=trip.id;rides++;model.t=parked=stops[id][3];offset=scrollPos;
 model.seat=0;model.arrive=1;model.split=0;model.walk=1;model.id=id;
 model.room=(id==='olist'||id==='path')?1:0;
 endRide();
 renderFrame();openPanel(id+'-notes');
}
$('#skip').onclick=finish;
$('#reroute').onclick=()=>{
 if(!trip)return;
 holding=trip;trip=null;
 openPanel('work');
};
function openPanel(id){
 const source=document.getElementById(id);
 if(!(source instanceof HTMLTemplateElement))return;
 const detail=id.endsWith('-notes');
 $('#all').hidden=!detail;$('#eyebrow').hidden=detail;
 $('#eyebrow').textContent=id==='work'?(holding?'Choose a new stop':'Project index'):id==='about'?'About & contact':'Career';
 sheet.replaceChildren(source.content.cloneNode(true));
 if(detail){
   const key=id.slice(0,-6);
   if(keys.includes(key)){
    const img=new Image();img.src='assets/'+key+'.webp?v=forest2';img.alt=key==='olist'?'Olist order volume, delivery rates and seller ranks':key==='path'?'Pathfinding grid in the algorithm lab':stops[key][2]+' on the island';img.className='shot';sheet.querySelector('.lead').after(img);
   }
   const next=keys[(keys.indexOf(key)+1)%keys.length];
   const link=document.createElement('a');link.className='again';link.href='#'+next+'-notes';link.textContent='Next stop · '+stops[next][2]+' →';sheet.append(link);
 }
 if(id==='work'){
  const hint=document.createElement('p');hint.className='hint';
  hint.textContent=reduce.matches?'Select a project for the case study.':'Choose a project to ride there with me. You can skip the ride at any time.';
  sheet.querySelector('h2').after(hint);
  for(const el of $$('#sheet [data-filter]'))el.onclick=()=>{
    for(const b of $$('#sheet [data-filter]'))b.setAttribute('aria-pressed',String(b===el));
    for(const a of $$('#sheet .project'))a.hidden=el.dataset.filter!=='all'&&!a.dataset.tags.split(' ').includes(el.dataset.filter);
  };
 }
 if(!panel.open)panel.showModal();
 panel.scrollTop=0;$('#dismiss').focus({preventScroll:true});
}
function closePanel(){
 panel.close();
 if(holding){
  trip=holding;trip.lastFrame=performance.now();holding=null;last=0;
  if(reduce.matches){finish();return;}
  if(!ready){trip.illustrated=true;warm();}
  $('#skip').focus({preventScroll:true});wake();return;
 }
 onScroll();
 history.replaceState(null,'',location.pathname+location.search+'#'+sections[Math.round(scrollPos)].id);
 const target=focusReturn;
 requestAnimationFrame(()=>{if(!panel.open&&!trip&&target?.isConnected)target.focus({preventScroll:true})});
}
$('#dismiss').onclick=closePanel;
panel.oncancel=e=>{e.preventDefault();closePanel()};
panel.onclick=e=>{
 const r=panel.getBoundingClientRect();
 if(e.target===panel&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))closePanel();
};
function navigate(id){
 if(keys.some(k=>k+'-notes'===id)){depart(id.slice(0,-6));return;}
 if(['work','experience','about'].includes(id)){openPanel(id);return;}
 const section=sections.find(s=>s.id===id);
 if(section){
   section.scrollIntoView({behavior:reduce.matches?'instant':'smooth'});
   section.tabIndex=-1;section.focus({preventScroll:true});
 }
}
document.addEventListener('click',e=>{
 if(!e.target.closest('#menu'))menuState(false);
 const a=e.target.closest('a[href^="#"]');
 if(!a||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
 e.preventDefault();
 if(!panel.open)focusReturn=a.closest('#nav')&&compact.matches?menu:a;
 const id=a.hash.slice(1);
 if(!holding)history.replaceState(null,'',a.hash);
 navigate(id);
});
window.addEventListener('keydown',e=>{
 if(panel.open)return;
 if(e.key==='Escape'){if(trip)finish();else menuState(false);}
 if(trip||e.altKey||e.ctrlKey||e.metaKey)return;
 if(['ArrowLeft','ArrowRight'].includes(e.key)){
  e.preventDefault();
  const n=Math.round(scrollPos)+(e.key==='ArrowLeft'?-1:1);
  if(sections[n])navigate(sections[n].id);
 }
});
// An in-tab fragment change can arrive while a ride or a dialog owns the page.
window.addEventListener('hashchange',()=>{
 const id=location.hash.slice(1)||'home';
 if(!sections.some(s=>s.id===id)&&!(document.getElementById(id) instanceof HTMLTemplateElement))return;
 if(panel.open)panel.close();
 endRide();menuState(false);focusReturn=null;
 onScroll();scrolling();navigate(id);
});
onScroll();scrolling();renderFrame();
document.fonts.ready.then(onScroll);
const initial=location.hash.slice(1);
if(['work','experience','about'].includes(initial)||initial.endsWith('-notes'))navigate(initial);
async function startWorld(){
 // Avoid downloading the renderer and texture atlases on fallback-only devices.
 const context=canvas.getContext('webgl2',{antialias:true,alpha:true,powerPreference:'low-power'});
 if(!context)return;
 const {createWorld,landscapeReady}=await import('./world.js?v=tour3');
 await landscapeReady;
 const draw=createWorld(canvas,disableWorld,context,enableWorld);
 function enableWorld(){
  render=draw;ready=true;dirty=true;stalls=0;last=0;
  renderFrame();wake();
 }
 enableWorld();
}
startWorld().catch(disableWorld);
