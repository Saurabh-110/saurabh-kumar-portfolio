// A small open-pit complex at shift change. Units in the outdoor scene are metres.
import {grade,buildLand,animateLand} from './landscape.js?v=forest2';
export {landscapeReady} from './landscape.js?v=forest2';
import * as T from './vendor/three.js';
const V=(x,y,z)=>new T.Vector3(x,y,z), tau=2*Math.PI, pi=Math.PI;
let seed=1711;
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const pick=a=>a[Math.floor(rand()*a.length)];
const steel=0x375065, black=0x161e28, grey=0x778891, dark=0x263443, ivory=0xe9e5cf,
      orange=0xf88e13, yellow=0xffb126, amber=0xffbb55, ice=0x9ef7ff;
const shapes={
 box:new T.BoxGeometry(), tube:new T.CylinderGeometry(.5,.5,1,12),
 drum:new T.CylinderGeometry(.5,.5,1,28),pine:new T.CylinderGeometry(.02,.5,1,7),
 rock:new T.IcosahedronGeometry(.5,0),torus:new T.TorusGeometry(.44,.06,6,28)
};
const matte=new T.MeshLambertMaterial({}),lit=new T.MeshBasicMaterial({fog:false});
const dummy=new T.Object3D(),up=V(0,1,0);
function batch(scene,x=0,y=0,z=0,rotation=0){
 const group=new T.Group();group.position.set(x,y,z);group.rotation.y=rotation;scene.add(group);
 const bins=new Map();
 function part(type,col,x,y,z,w,h,d,rot,bright=false){
   const key=type+(bright?'*':'');
   if(!bins.has(key))bins.set(key,{shape:shapes[type],bright,parts:[]});
   dummy.position.set(x,y,z);dummy.scale.set(w,h,d);
   if(rot?.isQuaternion)dummy.quaternion.copy(rot);else dummy.rotation.set(...(rot||[0,0,0]));
   dummy.updateMatrix();bins.get(key).parts.push([dummy.matrix.clone(),new T.Color(col)]);
 }
 function box(...a){part('box',...a)}
 function tube(col,x,y,z,w,h,rot,bright=false){part('drum',col,x,y,z,w,h,w,rot,bright)}
 function bar(color,a,b,width,glow=false,round=false){
   const p=V(...a),q=V(...b),delta=q.clone().sub(p),len=delta.length();
   const mid=p.add(q).multiplyScalar(.5);
   part(round?'tube':'box',color,mid.x,mid.y,mid.z,width,len,width,new T.Quaternion().setFromUnitVectors(up,delta.normalize()),glow);
 }
 function finish(){
   for(const {shape,parts,bright} of bins.values()){
     const mesh=new T.InstancedMesh(shape,bright?lit:matte,parts.length);
     parts.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)});
     mesh.castShadow=mesh.receiveShadow=!bright;
     group.add(mesh);
   }
   bins.clear();
 }
 return {group,part,box,tube,bar,finish};
}
function texture(w,h,paint){
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
 paint(canvas.getContext('2d'),w,h);
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;return tex;
}
const flare=texture(128,128,c=>{
 const g=c.createRadialGradient(64,64,0,64,64,64);
 for(const [p,a] of [[0,1],[.06,.98],[.13,.56],[.3,.19],[.55,.065],[1,0]])g.addColorStop(p,'rgba(255,255,255,'+a+')');
 c.fillStyle=g;c.fillRect(0,0,128,128);
});
const glows=new Map();
function sparkle(group,x,y,z,size,col=amber){
 if(!glows.has(col))glows.set(col,new T.SpriteMaterial({map:flare,color:col,blending:T.AdditiveBlending,depthWrite:false,fog:false}));
 const s=new T.Sprite(glows.get(col));s.scale.setScalar(size);s.position.set(x,y,z);group.add(s);return s;
}
function panel(group,tex,x,y,z,w,h,rot=[0,0,0]){
 const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,side:T.DoubleSide,transparent:true}));
 mesh.position.set(x,y,z);mesh.rotation.set(...rot);group.add(mesh);return mesh;
}
function label(group,str,x,y,z,w,h,color='#fff1cd',rot){
 const tex=texture(512,128,c=>{
   c.fillStyle=color;c.font='900 104px Arial';c.textAlign='center';c.fillText(str,256,101,495);
 });
 panel(group,tex,x,y,z,w,h,rot);
}
function surface(scene,cast=true){
 const vertices=[],colors=[];
 function tri(a,b,c,col){
   vertices.push(...a,...b,...c);
   const color=new T.Color(col);
   for(let i=0;i<3;i++)colors.push(color.r,color.g,color.b);
 }
 function quad(a,b,c,d,col){tri(a,b,c,col);tri(a,c,d,col)}
 function finish(){
   const geometry=new T.BufferGeometry();
   geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
   geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));geometry.computeVertexNormals();
   const mesh=new T.Mesh(geometry,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
   mesh.castShadow=mesh.receiveShadow=cast;scene.add(mesh);
 }
 return {tri,quad,finish};
}
function light(scene,col,intensity,x,y,z,range){
 const l=new T.PointLight(col,intensity,range);l.position.set(x,y,z);scene.add(l);return l;
}
function truck(scene,x,y,z,angle,scale){
 const b=batch(scene,x,y,z,angle), {box,bar,part,tube,group}=b;
 group.scale.setScalar(scale);
 box(black,0,1.16,0,6.9,.58,2.16);
 box(orange,-.2,1.55,0,7.2,.48,2.56);
 for(const dir of [-1,1]){
   for(const u of [-2.36,2.29]){
     const a=dir*1.3;
     tube(0x181b20,u,1.02,a,2.06,.85,[pi/2,0,0]);
     for(let j=0;j<26;j++){
       const th=tau*j/26;box(0x25272b,u+.99*Math.sin(th),1.02+.99*Math.cos(th),a,.173,.123,.91,[0,0,-th]);
     }
     tube(black,u,1.02,a+dir*.45,1.43,.10,[pi/2,0,0]);
     tube(orange,u,1.02,a+dir*.52,1.04,.08,[pi/2,0,0]);
     tube(0x935413,u,1.02,a+dir*.59,.62,.13,[pi/2,0,0]);
     for(let j=0;j<8;j++)tube(0x312918,u+.39*Math.sin(pi*j/4),1.02+.39*Math.cos(pi*j/4),a+dir*.58,.072,.04,[pi/2,0,0]);
   }
   // Ribbed dump box.
   box(orange,1.45,2.91,dir*1.55,5.03,1.52,.16,[0,0,.085]);
   for(let i=0;i<8;i++)box(yellow,-.85+i*.63,2.75+i*.053,dir*1.675,.126,1.5,.14,[0,0,.16]);
   box(yellow,1.44,3.69,dir*1.56,5.3,.16,.29,[0,0,.085]);
   box(yellow,1.45,2.20,dir*1.56,5.25,.14,.28,[0,0,.085]);
   box(black,-2.55,2.10,dir*1.36,2.63,.16,.69);
   box(orange,-2.55,2.22,dir*1.36,2.63,.12,.69);
   for(const a of [-3.75,-2.93,-1.48])box(yellow,a,2.56,dir*1.61,.047,.71,.047);
   box(yellow,-2.6,2.9,dir*1.61,2.35,.05,.05);
   box(black,-3.93,1.92,dir*1.1,.22,.41,.72);
   box(0xfff1c8,-4.055,1.91,dir*1.1,.048,.21,.53,null,true);
   sparkle(group,-4.12,1.9,dir*1.1,1.55,0xffcf7d);
   box(0xff450a,3.99,2.5,dir*1.48,.08,.16,.21,null,true);
 }
 box(orange,1.42,2.27,0,5.02,.27,3.14,[0,0,.085]);
 box(orange,-1.08,3.02,0,.23,2.1,3.22,[0,0,.15]);
 box(orange,-1.71,4.04,0,1.74,.13,3.55,[0,0,-.09]);
 box(orange,3.78,2.91,0,.21,1.36,3.10,[0,0,.28]);
 for(let i=0;i<66;i++)part('rock',pick([0x372e29,0x4a4642,0x655345]),rand()*3.89-.48,3.56+rand()*.35,rand()*2.43-1.2,1,.75,.92,[rand(),rand(),rand()]);
 box(orange,-2.6,2.15,0,2.34,.83,2.36);
 box(0x152c38,-2.62,3.06,.58,1.72,1.21,1.38);
 box(yellow,-2.64,3.75,.58,1.98,.2,1.66);
 for(const a of [-3.46,-2.62,-1.8])box(orange,a,3.05,1.29,.092,1.20,.08);
 box(black,-3.81,1.86,0,.22,1.24,1.56);
 for(let i=0;i<8;i++)box(steel,-3.94,1.43+.136*i,0,.035,.04,1.4);
 box(yellow,-3.76,1.07,0,.54,.33,3.28);
 for(let i=0;i<5;i++)box(grey,-3.88,1.1+.29*i,1.43,.32,.055,.48);
 for(let a of [1.16,1.68])bar(yellow,[-4,1.06,a],[-4,2.93,a],.04);
 tube(black,-1.56,3.09,-1.12,.23,2.2);
 tube(0xff7c09,-2.38,3.98,.94,.19,.23,null,true);
 sparkle(group,-2.38,4.12,.94,1.3,0xff730a);
 label(group,"07",1.43,3.2,1.76,1.3,.57);
 b.finish();return group;
}
// The wall displays use Olist purchase-month totals and matched seller ranks.
function display(kind){
 return texture(768,416,(c,w,h)=>{
   const blue='#59c4df',mint='#56ffcc',gold='#ffb544',text='#dcf8ff';
   c.fillStyle='#081d2c';c.fillRect(0,0,w,h);
   c.fillStyle='#16374e';c.fillRect(0,0,w,54);
   function write(s,x,y,size,color=text){c.font='bold '+size+'px monospace';c.fillStyle=color;c.fillText(s,x,y);}
   function rule(x,y,u,v,col='#24526a',line=1){c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.strokeStyle=col;c.lineWidth=line;c.stroke();}
   write(['OLIST   /   ORDER VOLUME','LATE DELIVERY   /   STATE','SELLER PRIORITY','SEARCH   /   PATHFINDING'][kind],22,36,22);
   write(kind===3?'A*':'2017 — 2018',579,36,19,blue);
   if(kind===0){
     ['ORDERS','LATE DELIVERIES','LATE RATE'].forEach((s,i)=>{
       write(s,30+255*i,94,17,blue);write(['99,092','6,531','6.79%'][i],30+255*i,147,42,i===2?gold:text);
     });
     const nums=[800,1780,2682,2404,3700,3245,4026,4331,4285,4631,7544,5673,7269,6728,7211,6939,6873,6167,6292,6512];
     for(let i=0;i<6;i++)rule(34,177+i*37,736,177+i*37);
     nums.forEach((n,i)=>{
       const x=40+i*36,y=362-n*.023;
       c.fillStyle='#104759';c.fillRect(x-8,y,16,362-y);
       if(i)rule(x-36,362-nums[i-1]*.023,x,y,mint,4);
       c.fillStyle=mint;c.beginPath();c.arc(x,y,5,0,tau);c.fill();
     });
     write('JAN 17',28,397,17);write('AUG 18',660,397,17);
   }else if(kind===1){
     ['AL','MA','SE','PI','CE','BA','RJ'].forEach((s,i)=>{
       const rate=[21.46,17.53,15.36,13.89,13.83,12.17,12.14][i];
       write(s,28,102+i*44,23);c.fillStyle=i===0?gold:blue;c.fillRect(91,82+i*44,rate*24,24);
       write(rate+'%',624,102+i*44,23);
     });
   }else if(kind===2){
     write('91,862 MATCHED ORDERS',25,108,28,mint);
     for(const [a,b] of [[1,1],[19,4],[6,16],[3,3],[17,5],[12,2]])rule(118,148+a*12,650,148+b*12,a===12?gold:blue,a===12?9:2);
     write('12',25,306,48,gold);write('2',675,185,48,gold);
   }else{
     ['function search(grid, start, goal) {','  const open = [start];','  while (open.length) {','    const next = best(open);','    if (next === goal) return path(next);','    visitNeighbors(grid, next, open);','  }','}'].forEach((s,i)=>write(s,28,102+i*39,24,i===4?gold:i%2?mint:text));
   }
 });
}
function room(scene,lab){
 const b=batch(scene),{box,bar,tube,group}=b;
 box(dark,0,-.18,0,32,.3,27);box(steel,0,3.7,-5.4,30,8,.28);
 box(black,0,7,0,30,.2,22);
 for(let i=-6;i<=6;i++){
   box(dark,i*2,3.5,-5.18,1.94,6.82,.17);
   box(black,i*2,6.82,0,.22,.25,21);
   box(i%2?0x9edcff:amber,i*2,6.66,-1,.077,.046,7,null,true);
   box(steel,i*2,.02,0,.03,.01,24);
 }
 for(let i=-4;i<4;i++)box(steel,0,.02,i*2,30,.012,.03);
 for(let x of [-6,7.5,9.6,11.7,...(lab?[5.4,3.3,1.2,-.9]:[])]){
   box(black,x,2.77,-4.22,2,5.48,1.37);
   for(let row=0;row<19;row++){
     box(steel,x,.46+row*.25,-3.52,1.78,.215,.1);
     for(let i=0;i<7;i++)box(black,x-.74+i*.15,.46+row*.25,-3.45,.094,.126,.06);
     for(let i=0;i<4;i++)box(pick([ice,amber,0x00ffc3,0x132b41]),x+.37+i*.12,.45+row*.25,-3.44,.056,.068,.05,null,true);
   }
   box(lab?0x2dbebb:amber,x-.95,2.77,-3.45,.035,5.12,.03,null,true);
 }
 for(let y of [5.76,6,6.24])bar(y===6?0xcd6921:grey,[-14,y,-4.92],[14,y,-4.92],.15,false,true);
 for(let x of [-5.2,-1,3.2,7.4]){
   box(black,x,6,-4.92,.18,.98,.34);box(ice,x,6.52,-4.7,2.5,.05,.17,null,true);
 }
 if(!lab){
   box(0x0a2437,1.7,3.4,-4.83,9.98,4,.2);
   for(let i=0;i<45;i++){
     const x=-3+rand()*9.55,h=rand()*2.01;
     box(black,x,1.6+h/2,-4.62,.28,h,.2);
     for(let j=.24;j<h;j+=.24)if(rand()<.52)box(pick([ice,amber]),x,1.6+j,-4.49,.095,.056,.05,null,true);
   }
   for(let i=-3;i<=7;i+=2)box(steel,i,3.45,-4.42,.11,4.26,.2);
   box(steel,1.65,4,-4.42,10,.12,.17);
 }
 b.finish();
}
function monitor(scene,x,y,z,w,k,angle){
 const b=batch(scene,x,y,z,angle),{box,group}=b;
 const h=w*.54;
 box(black,0,0,0,w+.16,h+.16,.19);
 box(grey,0,0,-.07,w+.18,h+.18,.085);
 box(dark,0,-h*.58,-.21,.22,h*.93,.16);
 box(black,0,-h*.95,-.1,w*.36,.09,.62);
 box(0x64fccc,w*.43,-h/2-.04,.11,.085,.025,.014,null,true);
 panel(group,display(k),0,0,.103,w,h);
 b.finish();
}
function interior(n){
 const scene=new T.Scene(), lab=n===3;
 scene.background=new T.Color(0x0c1c29);
 scene.fog=new T.FogExp2(0x0e2033,.042);
 scene.add(new T.HemisphereLight(0xa2ccff,0x384458,1.05));
 const l=new T.DirectionalLight(0x9ac8ff,1.35);
 l.position.set(-3,6,3);scene.add(l);
 light(scene,0xff8929,28,5,4.65,1,8);light(scene,0x28c8ff,34,1,3.3,1.6,8);
 room(scene,lab);
 const b=batch(scene),{box,bar,tube,part}=b;
 if(!lab){
   box(black,2.1,.67,.3,10.6,1.34,3.32);
   box(steel,2.1,1.39,.3,10.9,.16,3.55);
   box(0x27cee3,2.1,1.29,2.078,10.7,.028,.028,null,true);
   for(let x of [-2.5,-.3,1.9,4.1,6.3]){
     box(dark,x,.67,1.995,2.14,1.14,.12);box(grey,x,1.06,2.08,.47,.045,.08);
   }
   monitor(scene,2.26,3.54,-.89,4.23,0,-.07);
   monitor(scene,-1.23,3.31,-.2,2.68,1,.45);
   monitor(scene,5.62,3.27,-.25,2.54,2,-.57);
   box(black,2.18,1.52,1.15,2.17,.125,.84);
   for(let j=0;j<5;j++)for(let i=0;i<15;i++){
     box(j===4&&i===13?orange:steel,1.2+i*.14,1.6,.85+j*.146,.12,.072,.12);
   }
   for(let j=0;j<4;j++)for(let i=0;i<11;i++){
     const x=-2.3+i*.22,z=.83+j*.29;
     box(black,x,1.54,z,.203,.16,.227);
     box(pick([0x167eab,0xd76f22,0x224261,0x284050,0x26a48c]),x,1.635,z,.15,.06,.15,null,true);
   }
   for(let i=0;i<6;i++){
     const x=4.8+i*.27;
     box(black,x,1.49,1.3,.08,.035,.97);box(grey,x,1.58,1+rand()*.57,.19,.13,.17);
     box(i%2?ice:amber,x,1.51,.69,.13,.043,.065,null,true);
   }
   tube(orange,3.93,1.78,.65,.45,.59);tube(black,3.93,2.078,.65,.407,.01);
   part('torus',orange,4.18,1.78,.65,.38,.43,.5);
   box(0x57cfe3,2.3,1.55,-.67,3,.036,.05,null,true);
   // Safety helmet resting next to the desk.
   tube(yellow,.42,1.52,.54,.93,.1);
   part('drum',yellow,.42,1.65,.54,.73,.28,.76);
   part('drum',orange,.42,1.82,.54,.61,.085,.64);
   box(yellow,.42,1.89,.54,.13,.11,.61);
   light(scene,0x35c5ff,6,2,2.09,.12,4);
 }else{
   monitor(scene,-1.08,3.56,-2.4,3.66,3,.32);
   box(dark,2,.74,.64,7.7,1.45,5.05);box(0x163749,2,1.56,.64,7.84,.2,5.16);
   box(ice,2,1.32,3.18,7.3,.037,.03,null,true);
   label(scene,"PATH  /  01",2,.76,3.19,2.2,.47);
   const route=[[0,7],[3,7],[3,4],[7,4],[7,6],[11,6],[11,2],[15,2],[15,0],[18,0]];
   const cells=new Set();let [u,v]=route[0];
   for(const [a,d] of route){
     cells.add(u+','+v);
     while(u!==a||v!==d){u+=Math.sign(a-u);v+=Math.sign(d-v);cells.add(u+','+v);}
   }
   for(let j=0;j<11;j++)for(let i=0;i<19;i++){
     const x=2+(i-9)*.39,z=.64+(j-5)*.42;
     const path=cells.has(i+','+j),h=path?.24:rand()<.23?.54+rand()*.99:.074;
     box(path?0xff9c25:h>.4?0x156784:0x386476,x,1.66+h/2,z,.354,h,.377,path?null:undefined,path);
     if(h>.4)box(0x40bbd6,x,1.67+h,z,.345,.021,.37,null,true);
     if(path)box(0xffce5e,x,1.91,z,.335,.022,.359,null,true);
   }
   for(let [x,z] of [[-1.51,1.48],[5.51,-1.46]]){
     tube(ice,x,2.43,z,.063,1.06,null,true);sparkle(scene,x,2.99,z,1.35,ice);
     part('rock',ice,x,2.99,z,.38,.45,.38,null,true);
   }
   light(scene,0x1aaad6,24,1,3,2,5);
 }
 b.finish();return scene;
}

import {road,stops,wrap,clamp,smooth} from './road.js';
const leaf=0x469543,concrete=0xffeacc,roof=0xce502c,glass=0x126380,ink=0x10283e;
const island=new T.Scene();
const sky=new T.HemisphereLight(0xfff9ec,0xc2d2e9,1.52);
const sun=new T.DirectionalLight(0xffefcb,2.84);
sun.position.set(28,43,18);sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-35,right:35,bottom:-33,top:33,near:.1,far:110});
sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.027;sun.shadow.bias=-.00024;
island.add(sun,sky);
const nightLights=new T.Group();island.add(nightLights);
const lot=batch(island),{box,bar,part,tube}=lot;
// Road markings, kerbs, bridge rails and lamps.
const pts=Array.from({length:250},(_,i)=>road(i/250));
function highway(){
 const s=surface(island),N=480;
 const p=(i,d,h)=>{const {x,z}=road(i/N,d);return [x,h+grade(x,z),z]};
 for(let i=0;i<N;i++){
  function stripe(l,r,h,c){s.quad(p(i,l,h),p(i+1,l,h),p(i+1,r,h),p(i,r,h),c)}
  for(const k of [-1,1]){
   const h=k*2.115;
   s.quad(p(i,h,-.35),p(i+1,h,-.35),p(i+1,h,.085),p(i,h,.085),0x977c62);
  }
  stripe(-1.86,1.86,.116,0x414956);
  stripe(-2.12,2.12,.085,0xe7dabc);
  if(i%6<3)stripe(-.043,.043,.132,0xfff3c4);
  for(const k of [-1,1]){
   stripe(k*1.59,k*1.67,.134,0xffffff);
   const [x,,z]=p(i,k*1.88,0);
   if(z>11&&Math.abs(x)<5.1){
     if(i%5===0)box(concrete,x,.52,z,.22,.99,.22);
     for(const h of [.4,.94])bar(h>.8?concrete:steel,p(i,k*1.88,h),p(i+1,k*1.88,h),.115);
     bar(0xaf876c,p(i,k*1.88,-.19),p(i+1,k*1.88,-.19),.52);
   }
  }
  if(i%15===0&&i!==0&&i!==75){
   const [x,,z]=p(i,i%30?-2.25:2.25,0);
   tube(ink,x,grade(x,z)+1.25,z,.083,2.5);tube(ink,x,grade(x,z)+.28,z,.17,.56);
   tube(0xffe59c,x,grade(x,z)+2.56,z,.32,.38,null,true);tube(ink,x,grade(x,z)+2.8,z,.43,.11);
   sparkle(nightLights,x,grade(x,z)+2.56,z,3.3,0xffd580);
  }
 }
 s.finish();
 // Piers support the three stone spans over the stream.
 for(const x of [-4.26,-1.42,1.42,4.26]){
  const z=15+.15*x-.014*x*x;
  box(0x92735c,x,-1.46,z,.32,3.05,4.19);
  for(const k of [-1,1]){
   box(0xe4c8a1,x,-1.83,z+k*2.06,.49,1.25,.41);
   box(0xe6c6a8,x,-1.26,z+k*2.08,.55,.15,.53);
  }
 }
}
function campus(){
 const b=batch(island,0,grade(0,-16),0),{box,part,tube}=b;
 const wall=0xffdea2;
 box(concrete,0,.28,-16,18,.54,6.4);
 box(wall,0,2.62,-16,17,4.7,5.7);
 box(roof,0,5.12,-16,17.6,.29,6.2);
 for(let k of [-1,1]){
  for(let j=0;j<5;j++){
   const x=k*(3.26+j*1.1);
   for(let y of [1.68,3.84]){
    box(0x264453,x,y,-13.12,.67,1.42,.09);
    box(concrete,x,y-.74,-13.04,.84,.09,.16);
    box(0x688080,x,y,-13.05,.055,1.42,.13);
   }
   box(concrete,x+k*.48,2.73,-13.09,.17,4.63,.28);
  }
  box(wall,k*8.3,2.7,-15,2.26,5.11,6.2);box(roof,k*8.3,5.34,-15,2.65,.23,6.54);
  for(let j=-1;j<=1;j++)box(ink,k*8.3+j*.58,2.69,-11.89,.31,3.86,.14);
 }
 box(0x6b4b34,0,2.52,-13.07,4.8,4.8,.2);
 for(let j=-2;j<=2;j++)box(concrete,j*1.16,.25,-11.18,5.75-j*.02,.43,.66);
 for(let i=-2.5;i<=2.5;i++)box(concrete,i,2.61,-11.76,.32,4.65,.42);
 box(wall,0,5.23,-12.41,6.47,1.21,2.64);
 box(concrete,0,5.91,-12.41,6.75,.21,2.94);
 label(b.group,'IIT KHARAGPUR',0,5.31,-11.077,5.65,.7,'#382519');
 for(let i=0;i<4;i++)box(concrete,0,.065+i*.119,-10.62-i*.29,5.9,.15,.32);
 box(wall,0,7.6,-15.3,3.5,6.7,3.6);
 for(let j=-1;j<=1;j++){
  box(ink,j*.83,8.29,-13.48,.36,3.94,.12);
  box(ink,1.78,8.29,-15.36+j*.82,.1,3.94,.35);
 }
 for(let y of [10.63,11.07,13.17])box(concrete,0,y,-15.3,4.22,.23,4.16);
 for(let x of [-1.55,0,1.55])for(let z of [-1.55,0,1.55])box(wall,x,12,-15.3+z,.39,2,.39);
 part('cap',roof,0,13.78,-15.3,6,1.3,6,[0,pi/4,0]);
 tube(steel,0,15,-15.3,.07,2.5);
 for(const [i,col] of [0xff8023,0xffffff,0x139258].entries())box(col,.76,16.11-i*.25,-15.3,1.49,.245,.08);
 b.finish();
}
shapes.cap=new T.CylinderGeometry(.005,.5,1,4);
function building(id,w,h,d,angle,color,word){
 const [x,z]=stops[id],b=batch(island,x,grade(x,z),z,angle),{group,box,tube}=b;
 box(0xa68b6e,0,-.62,0,w+.81,1.25,d+1.28);
 box(0xd6d4bc,0,.13,0,w+1,.26,d+1.4);
 box(ink,0,h/2,0,w,h,d);
 for(let i=0;i<Math.ceil(w);i++){
   const u=(i+.5)/Math.ceil(w)*w-w*.5;
   box(i%3?0x0c6481:0x1586a1,u,h*.51,d*.5,w/Math.ceil(w)-.08,h*.88,.12);
   box(0x418092,u-.45,h*.51,d*.5+.07,.044,h*.85,.04);
 }
 for(let k of [-1,1]){
   box(glass,k*w*.5,h*.51,0,.08,h*.89,d-.15);
   for(let j=0;j<d;j++)box(ink,k*w*.51,h*.51,j-d*.5,.11,h*.93,.052);
   box(color,k*w*.49,h*.53,d*.51,.25,h,.33);
 }
 box(color,0,h,0,w+.52,.41,d+.63);
 box(color,0,h*.48,0,w+.21,.14,d+.29);
 box(ink,0,h*.29,d*.54,1.34,h*.54,.14);
 box(concrete,0,1.97,d*.5+.45,2.18,.14,1);
 for(let i of [-1,1])box(0x85b9ba,.32*i,1,d*.56,.56,1.42,.1);
 box(0x063b49,0,h-.37,d*.5+.19,w*.91,1,.2);
 label(group,word,0,h-.36,d*.5+.31,w*.76,.82);
 if(id==='tutor'){
  for(let k=-3;k<=3;k++)box(k%2?glass:0x1d8199,k*.84,h*.5,-d*.5-.025,.78,h*.9,.079);
  box(ink,0,h-.67,-d*.5-.11,5.61,1,.14);
  label(group,'SOFTWARE',0,h-.67,-d*.5-.20,4.51,.83,'#ffffff',[0,pi,0]);
  label(group,'</>',0,h*.54,-d*.5-.18,3.06,1.47,'#beffed',[0,pi,0]);
  box(dark,0,1,-d*.5-.18,1.44,2,.16);
  box(concrete,0,2,-d*.5-.42,1.85,.13,.71);
 }
 if(id==='olist'){
  for(let j=0;j<7;j++){
   const he=.6+j*.33;
   box(0xffc046,-2.5+j*.83,2.21+he/2,d*.5+.16,.52,he,.09,null,true);
  }
 }else if(id==='tutor'||id==='path'){
  label(group,id==='path'?'A*':'</>',0,h*.56,d*.5+.2,w*.49,1.62,'#adffeb');
 }
 for(let i=-1;i<=1;i++){
   box(0x257786,i*w*.26,h+.29,-.5,w*.237,.2,d*.4,[.14,0,0]);
   box(leaf,i*w*.26,h+.32,d*.42,w*.25,.29,.49);
 }
 b.finish();
}
function factory(){
 for(let j=0;j<3;j++){
   const x=-9.2+j*1.85;
   tube(0xc3cdd1,x,2.16,-.5,1.72,4.29);
   for(let y of [1.1,3.6,4.4])tube(y===3.6?orange:steel,x,y,-.5,1.8,.44);
   tube(0xe7ecdf,x,4.78,-.5,.53,.46);
 }
 for(let x of [-20,-16])for(let z of [-1.65,.97]){
   bar(orange,[x,0,z],[(x+18)*.38-18,6,z*.4],.23);
   bar(steel,[x,0,z],[(-x-18)*.38-18,6,z*.4],.12);
 }
 for(let y of [2.8,5.1,6.1])box(steel,-18,y,-.39,4.38,.21,3.09);
 part('torus',orange,-18,6.84,-.4,2.57,2.57,2.57);
 for(let i=0;i<8;i++)bar(steel,[-18,6.84,-.4],[-18+1.1*Math.cos(i*pi/4),6.84+1.1*Math.sin(i*pi/4),-.4],.082);
 for(let k of [-1,1])bar(steel,[-18,6,-.45+k*.37],[-9.21,1.45,k*.37],.16);
 for(const id of ['blast','ore']){
   const [x,z,title]=stops[id];
   box(ink,x,2.1,z-2.18,4.71,1.05,.18);box(yellow,x,2.62,z-2.18,4.72,.086,.2);
   label(island,title,x,2.07,z-2.3,4.08,.87,'#ffffff',[0,pi,0]);
   for(const k of [-1,1])box(ink,x+k*2,1.04,z-2.18,.12,2,.13);
 }
}
const birds=[];
// Small landmarks visible through the windshield.
const signals=[];
function roadside(){
 for(const t of [.073,.273,.434,.621,.79,.973]){
  const p=road(t,-2.39),b=batch(island,p.x,grade(p.x,p.z),p.z,p.yaw);
  b.tube(ink,0,1,0,.085,2);
  b.box(black,0,2.19,0,.41,1.04,.25);
  const bulbs=[0xec4137,0xffbb13,0x20ef8b].map((col,j)=>{
   const bulb=ell(b.group,col,0,2.51-j*.31,.125,.237,.237,.11);
   bulb.material.emissive.set(col);b.box(ink,0,2.64-j*.31,.19,.352,.036,.225);
   return bulb;
  });
  signals.push({t,bulbs});b.finish();
 }
 for(const [t,top,sub] of [[.011,'MINING DISTRICT','Geology  /  BlastIQ'],[.193,'BLASTIQ','1,200 simulated blasts'],[.405,'CROSSING','Data lab ahead'],[.54,'OLIST','91,862 matched orders'],[.655,'ALGORITHM LAB','4 search algorithms'],[.747,'SOFTWARE','AI coding tutor']]){
   const p=road(t,-2.58),b=batch(island,p.x,grade(p.x,p.z),p.z,p.yaw+.39);
   b.tube(steel,0,.95,0,.079,1.93);b.box(0x063d43,0,2,0,2.22,.97,.11);
   b.box(0xffc03d,0,2.48,0,2.21,.047,.12);
   label(b.group,top,0,2.18,.06,1.94,.31,'#fdd468');
   label(b.group,sub,0,1.84,.06,2.01,.29,'#f6ffff');
   b.finish();
 }
 const depot=batch(island,3.85,grade(3.85,-4.24),-4.24,pi+.12);
 for(const k of [-1,1])depot.box(concrete,k*1.77,1.22,0,.19,2.42,3.23);
 depot.box(ink,0,1.2,-1.52,3.57,2.4,.19);
 depot.box(steel,0,2.54,0,3.97,.28,3.62);
 depot.box(ink,0,2.31,1.66,3.81,.62,.21);
 depot.box(yellow,0,2.66,1.66,3.84,.09,.23);
 label(depot.group,'ISLAND GARAGE',0,2.31,1.79,3.15,.437);
 depot.finish();
}
function traffic(t){
 for(const {t:stop,bulbs} of signals){
   const ahead=wrap(stop-t);
   const lit=ahead<.093||ahead>.966?2:ahead<.125?1:0;
   bulbs.forEach((m,i)=>{m.material.emissiveIntensity=i===lit?1.7:0;m.material.color.setScalar(i===lit?.12:.018)});
 }
}

function assemble(){
 buildLand(island);highway();campus();factory();
 building('rock',6.4,3.78,3.74,-.11,0xf3cb8a,'GEOLOGY');
 building('olist',7.45,6.4,5.7,-.25,0xfff0ca,'DATA LAB');
 building('path',5.74,4.6,4.54,.59,0xb0e1e0,'ALGORITHM LAB');
 building('tutor',6,6.58,4.09,.24,0xfff0db,'SOFTWARE');
 building('office',5,5.25,4.74,-.17,0xfee8c9,'OFFICE');
 roadside();lot.finish();
 const trucks=[truck(island,-12.91,-1.66,2.69,.13,.345),truck(island,-15,-3.598,5,.33,.33)];
 for(let i=0;i<5;i++){
   const b=batch(island);
   for(let k of [-1,1])b.bar(ink,[0,0,0],[k*.52,.23,.25],.062);
   b.finish();birds.push(b.group);
 }
 return trucks;
}

// The vehicle faces local -Z. The visitor sits left of the driver.
shapes.ball=new T.SphereGeometry(.5,16,12);
const skin=0xa65f3c,hair=0x241c21,shirt=0x09617c,gold=0xffb407,rubber=0x1d2734;
function child(parent,x=0,y=0,z=0){
 const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g;
}
function ell(g,c,x,y,z,w,h,d){
 const o=new T.Mesh(shapes.ball,new T.MeshLambertMaterial({color:c}));
 o.position.set(x,y,z);o.scale.set(w,h,d);g.add(o);return o;
}
function driver(jeep){
 const person=child(jeep),torso=batch(person);
 const {part}=torso;
 part('ball',shirt,0,1.01,0,.64,.78,.42);
 part('ball',shirt,0,1.2,0,.75,.33,.44);
 part('tube',skin,0,1.34,0,.22,.24,.22);
 const vest=batch(person);
 vest.box(0xf7a630,0,.93,0,.607,.09,.335);
 for(let k of [-1,1]){
   vest.box(0xf89d18,k*.166,1.11,0,.094,.51,.42,[0,0,k*-.12]);
   vest.box(0xffe6a5,k*.166,1.11,0,.034,.51,.431,[0,0,k*-.12]);
 }
 vest.finish();torso.finish();
 const head=child(person,0,1.58,-.03),face=batch(head);
 face.part('ball',skin,0,0,0,.48,.56,.47);
 face.part('ball',skin,0,-.11,-.068,.403,.345,.384);
 face.part('ball',0xaf6645,0,-.062,-.245,.073,.072,.064);
 face.part('ball',hair,0,-.135,-.249,.108,.013,.015);
 face.part('ball',hair,0,.133,.047,.51,.396,.48);
 for(let k of [-1,1]){
   face.part('ball',skin,k*.23,-.028,.004,.084,.13,.068);
   face.part('ball',hair,k*.085,.014,-.219,.04,.065,.021);
   face.part('ball',0xffffff,k*.09,.029,-.23,.012,.013,.01);
   face.part('ball',hair,k*.094,.079,-.209,.109,.022,.037,[0,0,.09*k]);
   face.part('ball',hair,k*.202,.083,-.065,.076,.239,.19);
 }
 for(let i=0;i<12;i++)face.part('ball',i%3?hair:0x302127,rand()*.31-.155,.214+rand()*.095,-.113+rand()*.167,.224,.19,.245,[0,0,-.3]);
 face.finish();
 const hardhat=batch(head,0,.23,0);hardhat.tube(yellow,0,0,0,.63,.04);
 hardhat.part('ball',yellow,0,.061,0,.544,.32,.56);hardhat.box(orange,0,.212,0,.064,.04,.24);hardhat.finish();
 const arms=[],boots=[];
 for(const side of [-1,1]){
  const arm=child(person,side*.29,1.19,0);
  ell(arm,shirt,0,-.12,0,.173,.39,.187);
  const wrist=child(arm,0,-.25,0);
  ell(wrist,skin,0,-.143,0,.113,.377,.131);
  ell(wrist,skin,0,-.335,0,.151,.188,.151);
  arms.push({arm,wrist,side});
  const leg=child(person,side*.13,.77,0);
  ell(leg,ink,0,-.16,0,.258,.516,.28);
  const calf=child(leg,0,-.35,0);
  ell(calf,ink,0,-.148,0,.197,.449,.225);
  ell(calf,0x47301e,0,-.329,-.063,.238,.178,.355);
  boots.push({leg,calf,side});
 }
 return function pose(walk,phase,turn,look,mining,side,exit){
    vest.group.visible=mining;hardhat.group.visible=mining&&walk>.45;
    person.position.set(.49+(side*(1.68+.54*Math.max(0,walk-.6))-.49)*walk,.21*(1-walk)+.04*Math.abs(Math.sin(phase))*walk,.28+.21*walk);
    person.rotation.y=side*-walk*1.51;
    person.position.x+=side*exit*1.24;
    person.position.z-=exit*.38;
    head.rotation.y=.58*look+turn*.25;
    for(const {leg,calf,side:k} of boots){
      leg.rotation.x=1.51*(1-walk)+k*.4*walk*Math.sin(phase);calf.rotation.x=-1.24*(1-walk);
    }
    for(const {arm,wrist,side:k} of arms){
      arm.rotation.x=(1-walk)*(1.15+k*turn*.36)-k*.383*walk*Math.sin(phase);
      arm.rotation.y=-k*(1-walk)*.156;
      wrist.rotation.x=.76*(1-walk);
    }
 };
}
function makeJeep(){
 const rig=child(island),body=child(rig),b=batch(body);
 const {box,tube,part,bar}=b;
 box(ink,0,.41,0,1.92,.31,3.52);
 box(gold,0,.65,0,2,.37,3.51);
 box(gold,0,.919,-1.18,1.76,.46,1.24);
 box(black,0,.83,-1.801,1.56,.49,.046);
 for(let i=-3;i<=3;i++)box(gold,.137*i,.832,-1.841,.052,.441,.06);
 box(rubber,0,.497,-1.89,2.05,.19,.25);
 box(black,0,.64,1.799,2,.23,.24);
 box(gold,0,.98,1.64,2,.36,.23);
 for(const k of [-1,1]){
   box(gold,k*.96,.893,1.12,.133,.49,1.13);
   box(rubber,k*.96,1.14,1.12,.14,.061,1.13);
   for(let i of [-1,1]){
    box(rubber,k*.95,1.019,i*1.14,.404,.135,1.11);
    box(gold,k*.95,.966,i*1.14,.4,.078,1.11);
   }
   box(0xf33020,k*.82,.955,1.78,.24,.23,.077,null,true);
   tube(rubber,k*.645,.84,-1.835,.389,.15,[pi/2,0,0]);
   tube(0xfff3cd,k*.645,.84,-1.922,.293,.045,[pi/2,0,0],true);
   box(rubber,k*.47,.875,.375,.775,.219,.741);
   box(rubber,k*.47,1.16,.708,.725,.848,.17,[-.135,0,0]);
   box(0x344255,k*.47,1.639,.77,.43,.269,.153);
   bar(black,[k*.944,1.05,-.73],[k*.944,2.088,-.51],.084);
   bar(gold,[k*.941,1.13,1.36],[k*.941,2.064,1.23],.11,true,true);
   bar(black,[k*.944,2.079,-.51],[k*.944,2.073,1.25],.093);
   box(rubber,k*1.1,1.37,-.537,.296,.25,.136,[0,-.34*k,0]);
   box(0x87c8da,k*1.08,1.373,-.46,.246,.205,.021,[0,-.34*k,0]);
 }
 box(black,0,2.071,-.521,1.99,.091,.095);
 box(gold,0,2.068,1.24,1.98,.095,.099);
 box(rubber,0,1.071,-.623,1.894,.264,.319);
 box(0x405164,0,1.059,-.447,1.88,.199,.032);
 for(let x of [-.81,-.213,.242,.737]){
  tube(black,x,1.092,-.421,.153,.029,[pi/2,0,0]);tube(steel,x,1.092,-.402,.127,.016,[pi/2,0,0]);
 }
 box(black,0,1.91,-.51,.484,.152,.05);
 box(0x6eb1c2,0,1.91,-.481,.438,.113,.012);
 box(rubber,0,2.014,-.51,.038,.073,.046);
 box(black,-.557,1.075,-.411,.42,.25,.058);label(body,'SAURABH',-.555,1.078,-.379,.276,.088,'#fdb53e');
 box(0xffc639,-.095,1.201,-.415,.442,.307,.047);box(ink,-.095,1.203,-.392,.427,.288,.029);
 box(ink,.47,1.175,-.416,.443,.328,.115);
 for(let i of [-1,1])part('torus',0xbbebf7,.47+i*.105,1.19,-.348,.18,.18,.18);
 panel(body,texture(512,128,c=>{c.fillStyle='#fff9e2';c.fillRect(0,0,512,128);c.fillStyle='#15273c';c.font='bold 105px monospace';c.fillText('SK 110',60,104)}),0,.69,1.928,.612,.155);
 // Mining helmet and satchel in the cargo area.
 tube(gold,-.54,1.14,1.239,.58,.065);part('ball',gold,-.54,1.2,1.25,.53,.305,.49);
 box(0x885031,.393,1.19,1.327,.861,.51,.32);box(0xc38340,.394,1.24,1.143,.115,.403,.096);
 b.finish();
 const doors=[-1,1].map(k=>{
   const door=batch(body,k*.96,0,-.74);
   door.box(gold,0,.893,.65,.133,.49,1.3);
   door.box(rubber,0,1.14,.65,.14,.061,1.3);
   door.box(rubber,k*.083,1.04,1.04,.041,.051,.21);
   door.finish();return door.group;
 });
 const wheels=[];
 for(const i of [-1,1])for(const k of [-1,1]){
   const axle=batch(rig,k*1,.45,i*1.15);
   axle.tube(0x191f25,0,0,0,.91,.38,[0,0,pi/2]);
   axle.tube(steel,.2*k,0,0,.5,.033,[0,0,pi/2]);axle.tube(gold,.222*k,0,0,.29,.046,[0,0,pi/2]);
   for(let j=0;j<16;j++){
     const a=j*tau/16;axle.box(0x282c36,0,.44*Math.cos(a),.44*Math.sin(a),.397,.051,.099,[a,0,0]);
   }
   axle.finish();wheels.push(axle.group);
 }
 const wheel=batch(body,.49,1.232,-.223);
 wheel.part('torus',0x131d28,0,0,0,.468,.468,.47);
 for(let a of [0,pi,pi*1.5])wheel.bar(steel,[0,0,0],[Math.cos(a)*.2,Math.sin(a)*.2,0],.042);
 wheel.tube(black,0,0,0,.158,.076,[pi/2,0,0]);label(wheel.group,'SK',0,0,.041,.099,.068);
 wheel.finish();
 const pass=child(body,.105,1.843,-.482);
 const cord=batch(pass);cord.bar(0x004771,[0,0,0],[0,-.127,0],.008);cord.finish();
 const idArt=texture(256,320,c=>{
   c.fillStyle='#fff6dd';c.fillRect(0,0,256,320);c.textAlign='center';c.fillStyle='#0c3761';c.fillRect(0,0,256,68);
   c.fillStyle='white';c.font='bold 28px Arial';c.fillText('IIT KHARAGPUR',128,45);
   c.fillStyle='#539cb0';c.fillRect(55,86,146,134);c.fillStyle='white';c.font='900 75px Arial';c.fillText('SK',128,181);
   c.fillStyle='#173047';c.font='bold 28px Arial';c.fillText('SAURABH',128,261);c.font='bold 20px Arial';c.fillText('ISLAND PASS',128,298);
 });
 panel(pass,idArt,0,-.212,0,.132,.17);
 const gps=texture(480,300,()=>{}),gpsCanvas=gps.image;
 panel(body,gps,-.096,1.205,-.375,.397,.257);
 let old='';
 function navigate(id,t){
  const key=id+Math.round(t*90);
  if(old===key)return;old=key;
  const c=gpsCanvas.getContext('2d');c.fillStyle='#12283e';c.fillRect(0,0,480,300);
  c.fillStyle='#adffec';c.font='bold 39px Arial';c.textAlign='center';c.fillText(id==="view"?"Island road":stops[id][2],240,56,430);
  c.strokeStyle='#7fcfc5';c.lineWidth=10;c.beginPath();
  for(const {x,z} of pts)c.lineTo(240+x*6.3,144+z*7.2);c.closePath();c.stroke();
  for(const [f,color] of id==="view"?[[t,"white"]]:[[stops[id][3],'#feb32e'],[t,'white']]){
   const p=road(f);c.beginPath();c.arc(240+p.x*6.3,144+p.z*7.2,16,0,tau);c.fillStyle=color;c.fill();
  }
  gps.needsUpdate=true;
 }
 const pose=driver(body);
 function park(t,id,walk,phase,look,bounce,scale,arrival){
  const p=road(t),d=road(t+.028).yaw-p.yaw;
  const turn=Math.atan2(Math.sin(d),Math.cos(d));
  doors.forEach((door,i)=>{door.rotation.y=stops[id][4]===i*2-1?(i*2-1)*Math.sin(clamp(walk)*pi)*1.03:0});
  rig.position.set(p.x,grade(p.x,p.z)+.134,p.z);
  const front=road(t+.0063),back=road(t-.0063);
  rig.rotation.order='YXZ';rig.rotation.y=p.yaw;
  rig.rotation.x=Math.atan2(grade(front.x,front.z)-grade(back.x,back.z),1.57);
  rig.scale.setScalar(scale);
  body.position.y=bounce;
  for(const w of wheels)w.rotation.x=-t*310;
  wheel.group.rotation.set(-.17,0,-turn*.76);pass.rotation.z=turn*.35+bounce*3;
  navigate(id,t);
  pose(walk,phase,turn,look,['campus','blast','ore','rock'].includes(id),stops[id][4],smooth(clamp((arrival-.63)/.37)));
 }
 return {rig,body,park};
}
const mix=(a,b,t)=>a*(1-t)+b*t;
export const hotspots=[[6.15,10.2,-15],[-15,1.3,5],[6,6.5,7],[17,7.72,-4]];
export function createWorld(canvas,onFail,context=null,onRestore=()=>{}){
 const renderer=new T.WebGLRenderer({canvas,context,antialias:true,alpha:true,powerPreference:'low-power'});
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
 renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
 const camera=new T.PerspectiveCamera(32,1,.035,230),trucks=assemble(),car=makeJeep();
 car.rig.traverse(o=>{o.castShadow=false});
 const pad=new T.Mesh(new T.PlaneGeometry(3.9,5.9),new T.MeshBasicMaterial({transparent:true,map:flare,color:0x000000,opacity:.75,depthWrite:false}));
 pad.rotation.x=-pi/2;pad.position.y=.018;car.rig.add(pad);
 const rooms={};
 let width=0,height=0,night=null,disposed=false;
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();disposed=true;onFail()});
 canvas.addEventListener('webglcontextrestored',()=>{
  // Three.js has rebuilt its GL state. Recreate the cached shadow and viewport.
  disposed=false;width=height=0;renderer.shadowMap.needsUpdate=true;
  onRestore();
 });
 function draw(s){
  if(disposed)return;
  const {id,t,view,walk,time,seat,arrive,night:darkMode,mx,my,ratio,split,portrait}=s;
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h)return;
  const W=Math.round(w*ratio),H=Math.round(h*ratio);
  if(width!==W||height!==H){width=W;height=H;renderer.setSize(W,H,false);}
  if(darkMode!==night){
   night=darkMode;nightLights.visible=night;
   sky.color.set(night?0x73a6eb:0xfff9ec);sky.groundColor.set(night?0x7386cb:0xc2d2e9);sky.intensity=night?.66:1.52;
   sun.color.set(night?0xafb4ff:0xffefcb);sun.intensity=night?.92:2.84;
  }
  const landscapeView=split*(1-seat);
  const [x,y,z,r,az,tilt]=view;
  const aspect=w/h,pane=portrait?.455:1,rel=(portrait?aspect:aspect*(1-.362*split))/pane;
  // Give the cascade enough room below the island in the opening composition.
  const framing=portrait?1.43:1.28;
  const radius=r*Math.max(1,framing/rel);
  const aim=V(x,y,z),pos=V(Math.sin(az)*Math.cos(tilt),Math.sin(tilt),Math.cos(az)*Math.cos(tilt)).multiplyScalar(radius).add(aim);
  const a=stops[id],dest=V(a[0],grade(a[0],a[1])+(id==='campus'?4.1:2.95),a[1]);
  traffic(t);
  const bob=seat*Math.sin(time*14)*.012;
  car.park(t,id,walk,time*9,Math.max(0,1-3*s.riding),bob,1+Math.min(.24,Math.max(0,(r-42)*.006))*(1-seat),arrive);
  const passenger=v=>car.body.localToWorld(v);
  const inside=passenger(V(-.415,1.622,.64));
  const gaze=passenger(V(.1+.35*mx,1.455+my*.21,-.86));
  const spot=road(t);
  if(arrive>0){
   const side=V(spot.x,0,spot.z).sub(V(a[0],0,a[1])).normalize();
   const distance={tutor:14.78,rock:11.8,path:12,blast:10.3,ore:8.8,olist:14.48}[id]||14;
   const approach=dest.clone().addScaledVector(side,distance+1.9*(1-arrive));
   const lateral={tutor:6.8,blast:-8.0,ore:-6.7}[id]||0;
   approach.x+=side.z*lateral;approach.z-=side.x*lateral;
   approach.y=7+grade(a[0],a[1])+1.65*arrive+(id==='blast'?2.75:0);
   pos.copy(approach);aim.copy(dest);
   if(id==='blast'||id==='tutor')aim.y+=.72;
  }
  if(seat>0){
   const turn=clamp(arrive*5);
   const focus=dest.clone().sub(inside).normalize().multiplyScalar(1.7).add(inside);
   gaze.lerp(focus,turn);
   const q=seat;
   // Descend via the open passenger side. Stay clear of the windshield.
   const past=passenger(V(-2.6,1.96,.29));
   
   if(!arrive){
    const track=clamp(q/.73);
    pos.lerp(past,1-(1-track)**3);
    pos.y+=Math.sin(pi*track)*4.2;
    pos.lerp(inside,smooth(clamp((q-.70)/.30)));
    aim.lerp(passenger(V(.14,1.4,.16)),1-(1-track)**3);
    aim.lerp(gaze,smooth(clamp((q-.64)/.36)));
   }else{
    pos.lerp(inside,q);pos.y+=Math.sin(q*pi)*1.62;
    aim.lerp(gaze,q);
   }
  }
  camera.fov=mix(32,Math.min(106,2*Math.atan(1.03/aspect)*180/pi+10),seat);
  const virtualH=h; // Frame the island independently of the text.
  const activeH=h*mix(1,pane,landscapeView);
  camera.fov=2*Math.atan(Math.tan(camera.fov*pi/360)*virtualH/activeH)*180/pi;
  camera.position.copy(pos);camera.lookAt(aim);
  camera.setViewOffset(w,h,portrait?0:-.17*w*landscapeView,portrait?.214*h*landscapeView:0,w,h);
  camera.updateProjectionMatrix();camera.updateMatrixWorld();
  birds.forEach((o,j)=>{
   const u=time*.19+j*.34;
   o.position.set(19*Math.sin(u)+j,10+Math.sin(u*3)+j*.45,9*Math.cos(u));
   o.rotation.set(0,u+pi*.5,.25*Math.sin(time*3+j));
  });
  animateLand(time,night,arrive>0?Math.max(0,pos.distanceTo(dest)-2.95):0);
  trucks[1].position.x=-14.38+Math.sin(time*.44)*.45;
  if(s.room){
   const n=id==='olist'?2:3;
   rooms[n]??=interior(n);
   camera.clearViewOffset();camera.aspect=aspect;
   camera.fov=44;
   camera.position.set(n===2?1.15:1, n===2?4.38:6.68,(n===2?7.37:8.7)-s.room*1.4);
   camera.lookAt(1.73,n===2?3.18:2,0);
   camera.updateProjectionMatrix();
   renderer.render(rooms[n],camera);
  }else renderer.render(island,camera);
  return hotspots.map(p=>{const v=V(...p).project(camera);return [(v.x+1)/2,(1-v.y)/2]});
 }
 return draw;
}
