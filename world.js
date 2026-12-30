// A small open-pit complex at shift change. Units in the outdoor scene are metres.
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
const matte=new T.MeshStandardMaterial({roughness:.88}),lit=new T.MeshBasicMaterial({fog:false});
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
   const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,flatShading:true,roughness:1}));
   mesh.castShadow=mesh.receiveShadow=cast;scene.add(mesh);
 }
 return {tri,quad,finish};
}
function light(scene,col,intensity,x,y,z,range){
 const l=new T.PointLight(col,intensity,range);l.position.set(x,y,z);scene.add(l);return l;
}
function landscape(scene){
 scene.background=new T.Color(0xe7afa0);scene.fog=new T.FogExp2(0x687996,.0105);
 const sky=new T.Mesh(new T.SphereGeometry(370,32,16),new T.ShaderMaterial({
   side:T.BackSide,depthWrite:false,
   vertexShader:'varying vec3 dir;void main(){dir=position-cameraPosition;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`varying vec3 dir;
   void main(){vec3 n=normalize(dir);float h=n.y;
    vec3 c=mix(vec3(.88,.435,.22),vec3(.15,.23,.38),smoothstep(-.07,.16,h));
    c=mix(c,vec3(.018,.053,.14),smoothstep(.1,.37,h));
    float d=length(n-normalize(vec3(.38,.026,-1.)));
    c+=vec3(1.,.32,.07)*exp(-6.*d)+vec3(1.,.76,.24)*(1.-smoothstep(.039,.043,d));
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
   }`
 }));scene.add(sky);
 const mountain=surface(scene,false);
 for(let j=0;j<4;j++){
   const z=-40-j*22;
   let prev;
   for(let x=-180;x<=185;x+=3){
     const y=6+j*3+Math.sin(x*.09+3*j)*3+Math.cos(x*.21+j)*1.6+rand()*3;
     const p=[x,y,z+rand()*6];
     if(prev)mountain.quad(prev,p,[x,-5,z],[x-3,-5,z],pick([0x243751,0x304662,0x273d5d]));
     prev=p;
   }
 }
 mountain.finish();
 const b=batch(scene);
 for(let i=0;i<310;i++){
   const x=rand()*110-46,z=-32+rand()*55;
   if((x>-11&&x<33&&z>-23)||z>14)continue;
   const sz=1+rand()*3;
   b.part('pine',pick([0x15292c,0x253d36,0x253538]),x,1+sz*.48,z,sz*.43,sz,sz*.43);
 }
 b.finish();
}
function pit(scene){
 const s=surface(scene), b=batch(scene);
 const count=112;
 function polar(a,r,y){
   r*=1+.033*Math.sin(3*a)+.014*Math.sin(7*a)+.007*Math.cos(11*a);
   return [10+1.19*Math.cos(a)*r,y,Math.sin(a)*r];
 }
 const benches=[0x925a3c,0xb4693e,0x854d36,0x6c4333,0x784932,0x624035];
 // Successive benches with irregular strata, kerbs and access tracks.
 for(let i=0;i<count;i++){
   const a=tau*i/count,t=tau*(i+1)/count;
   const strip=(r,y,R,Y,col)=>s.quad(polar(a,r,y),polar(t,r,y),polar(t,R,Y),polar(a,R,Y),col);
   strip(16.2,1,120,1,pick([0x735444,0x735545,0x715446]));
   for(let j=0;j<6;j++){
     const r=16.2-2.08*j,y=1-1.06*j;
     strip(r,y,r-.3,y-.67,pick([benches[j],0x6d4430,0x92543a,benches[j]]));
     strip(r-.3,y-.67,r-.51,y-1.06,pick([0x513a33,0x583b30,benches[j]]));
     strip(r-.51,y-1.06,r-2.08,y-1.06,0x976747-j*0x080604);
     if(j%2===0){
       strip(r-.65,y-1.046,r-1.89,y-1.046,0x544741);
       if(i%2===0)b.bar(0xdca660,polar(a,r-1.7,y-1.027),polar(a+.022,r-1.7,y-1.027),.038);
       if((i+j)%5===0){
         const [x,Y,z]=polar(a,r-.73,y-1.03);
         b.box(black,x,Y+.18,z,.05,.38,.05);
         b.box(amber,x,Y+.38,z,.11,.07,.1,null,true);
         if(i%3===0)sparkle(scene,x,Y+.45,z,1.4);
       }
     }
   }
 }
 b.tube(0x367078,10,-5.53,0,9,.4);
 // The main haul road crosses the near rim.
 b.box(0x443d3c,8,1.016,19.6,82,.045,6.2);
 for(const z of [16.65,22.56])b.box(0xbb9260,7,1.05,z,80,.015,.085);
 for(let i=-10;i<17;i++)b.box(0xd7a866,2.4*i,1.05,21.53,1.15,.02,.064);
 for(let i=0;i<980;i++){
   let x=rand()*65-20,z=rand()*53-25;
   if((z>16.36&&z<22.7)||Math.hypot((x-10)/1.19,z)<16.5||z<-17&&z>-24)continue;
   const r=.1+rand()**3*(z>23?1.6:.55);
   b.part('rock',pick([0x594539,0x92735a,0x674f41,0x3b4045]),x,1,z,r*1.5,r,r,[rand(),rand(),rand()]);
 }
 for(let j=0;j<3;j++){
   const angle=[3.83,5.05,6.07][j];
   const [x,y,z]=polar(angle,14.96-j*4.16,-.06-2.12*j);
   truck(scene,x,y,z,-angle-pi/2,.17);
 }
 s.finish();b.finish();
}
// Off-highway rigid hauler. Front points along local negative X.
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
function headframe(scene,x,z){
 const b=batch(scene,x,1,z,.16),{box,bar,group,part,tube}=b;
 for(let d of [-1,1]){
   for(let e of [-1,1]){
     bar(dark,[d*2.22,0,e*1.95],[d*1.04,13.8,e*1.08],.28);
     box(grey,d*2.22,.51,e*1.95,1,1,.83);
     bar(steel,[d*1.04,13.2,e*.96],[d*1.10,0,e*.96],.16);
   }
   for(let i=0;i<5;i++){
     let y=i*2.56;
     for(let e of [-1,1]){
       bar(steel,[e*(2.2-.22*i),y,d*(1.95-.16*i)],[-e*(2.0-.22*i),y+2.56,d*(1.79-.16*i)],.102);
       bar(steel,[d*(2.2-.22*i),y,e*(1.95-.16*i)],[d*(2-.22*i),y+2.56,-e*(1.79-.16*i)],.115);
     }
   }
   bar(0x535565,[d*.95,12,-1],[d*2,0,-7],.27);
   for(const y of [6.4,10.8,13]){
     box(yellow,0,y+.77,1.8*d,4.72,.043,.043);
     for(let j=-2;j<=2;j++)box(orange,j,y+.38,1.8*d,.05,.8,.05);
   }
   const w=d*.74;
   part('torus',orange,0,14,w,2.94,2.94,2.94);
   for(let i=0;i<6;i++)box(steel,0,14,w,.10,2.66,.11,[0,0,pi*i/6]);
   tube(black,0,14,0,.4,2.45,[pi/2,0,0]);
   bar(black,[0,15.34,w],[10,8,w],.058);
   bar(black,[-1.3,14,w],[-1.3,0,w],.056);
 }
 for(let y of [6.4,10.8,13]){
   box(steel,0,y,0,4.85,.28,3.9);box(amber,0,y-.13,1.97,4.45,.08,.1,null,true);
   sparkle(group,1.7,y,2,2.8);
 }
 for(let y=0;y<6.3;y+=.28)box(steel,-2.25,y,1.93,.59,.065,.09);
 box(orange,0,9.1,1.71,2.56,1.38,.1);label(group,"M–01",0,9.1,1.78,2.2,.83);
 box(0xff5122,.9,15.24,.92,.19,.25,.19,null,true);sparkle(group,.9,15.36,.95,2,0xff3411);
 b.finish();
}
function plant(scene){
 const b=batch(scene),{box,tube,bar}=b;
 function mill(x,z,w,h,d){
   box(0x596777,x,h/2+1,z,w,h,d);
   box(steel,x,h+1,z,w+.45,.32,d+.5);
   box(orange,x,h+.52,z+d/2,w+.10,.52,.14);
   for(let j=-w/2;j<w/2;j+=.66){
     box(grey,x+j,1+h/2,z+d/2,.06,h,.08);
     if(j>-w/2+.2&&j<w/2-.5)box(rand()<.7?0xffcf86:0x263845,x+j,h-.34,z+d/2+.1,.46,.77,.06,null,true);
   }
   box(dark,x,2.42,z+d/2+.03,w*.42,2.85,.18);
   for(let j=0;j<10;j++)box(steel,x,1.12+.27*j,z+d/2+.18,w*.4,.07,.05);
   for(const dx of [-w*.42,w*.42]) {
     box(ice,x+dx,3.4,z+d/2+.12,.27,.14,.18,null,true);sparkle(scene,x+dx,3.42,z+d/2+.25,2,ice);
   }
   box(grey,x-w*.23,h+1.5,z,w*.23,1.3,2);
 }
 mill(21,-21,9,7.8,6);mill(29,-19,5,5,8);mill(5,-22,6,5.1,5);
 mill(-7,-15,8,3.4,5);mill(35,-8,6,7.2,6);
 for(let x of [25.4,28.6,32]){
   tube(grey,x,6.3,-24,2.32,10.6);
   for(const y of [3,6,9,11.2])tube(steel,x,y,-24,2.43,.19);
   tube(orange,x,10.2,-24,2.41,.8);
   tube(steel,x,12,-24,.84,1.5);
   sparkle(scene,x,12.9,-24,1.4,0xff5544);
 }
 for(let i=0;i<5;i++){
   let x=32+i*1.66;let h=12+rand()*4;
   tube(steel,x,h/2+1,-31,1.2,h);
   for(let j=0;j<3;j++)tube(0xb5522a,x,h+.46-j*1.16,-31,1.23,.58);
   sparkle(scene,x,h+1.13,-30.8,1.75,0xff4f24);
 }
 function belt(x,y,z,u,v,w){
   const point=(t,dy,dz)=>[x+t*(u-x),y+t*(v-y)+dy,z+t*(w-z)+dz];
   bar(black,point(0,0,0),point(1,0,0),.84);
   for(let sign of [-1,1]){
     for(let k of [-.68,.66])bar(steel,point(0,k,sign*.54),point(1,k,sign*.54),.13);
     for(let i=0;i<18;i++){
       bar(orange,point(i/18,(i%2?1:-1)*.65,sign*.54),point((i+1)/18,(i%2?-1:1)*.65,sign*.54),.103);
       if(i%3===0){
         const [a,c,d]=point(i/18,.82,sign*.58);
         box(amber,a,c,d,.15,.09,.16,null,true);if(sign===1)sparkle(scene,a,c,d,1.16);
       }
     }
   }
   for(const t of [.18,.5,.82]){
     const [a,c,d]=point(t,0,0);
     for(let sign of [-1,1])bar(steel,[a+sign*.74,1,d],[a,c-.4,d],.17);
   }
 }
 belt(-11,2.44,-15,6,6.42,-18);belt(11,3,-16.9,21,8.57,-17.21);
 belt(24,8,-18,34,4.5,-7);
 for(let i=0;i<11;i++){
   let x=-22+i*6,z=-17.6;
   if(x>8&&x<17)continue;
   box(steel,x,3,z,.1,4,.1);box(amber,x,5,z,.33,.2,.28,null,true);sparkle(scene,x,5.08,z+.18,3);
 }
 for(let x of [3.6,12.6,19,24]){
   box(black,x,1.54,16.91,.14,1.05,.15);
   box(orange,x,1.96,16.91,.17,.24,.17);
   box(amber,x,2.12,16.91,.18,.08,.18,null,true);sparkle(scene,x,2.16,16.94,1.2);
 }
 b.finish();
}
function exterior(){
 const scene=new T.Scene();
 landscape(scene);pit(scene);plant(scene);headframe(scene,12,-19);
 truck(scene,8.2,1.07,18.94,.27,.96);
 const sun=new T.DirectionalLight(0xffbd80,3.15);
 sun.position.set(-30,45,12);sun.target.position.set(7,0,0);scene.add(sun,sun.target);
 sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);
 Object.assign(sun.shadow.camera,{left:-34,right:34,top:34,bottom:-34,near:1,far:113});
 sun.shadow.normalBias=.037;sun.shadow.bias=-.00026;sun.shadow.camera.updateProjectionMatrix();
 scene.add(new T.HemisphereLight(0xbfd8ff,0xa67966,1.25));
 const rim=new T.DirectionalLight(0xff8d48,2.15);rim.position.set(15,10,-32);scene.add(rim);
 light(scene,0xffb157,22,3.97,2,20.3,5);
 light(scene,0xff8231,95,11,6,-16.9,12);
 return scene;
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
const canvas=document.getElementById("world");
const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'low-power'});
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
renderer.shadowMap.autoUpdate=false;
const camera=new T.PerspectiveCamera(45,1,.08,480);
const scenes=[];
const views=[
 [[0,17.15,45],[0,3.95,0],44],
 [[2.2,7.1,2.3],[5.6,8.48,-19],50],
 [[-1.48,4.26,6.75],[.13,2.95,-.52],43],
 [[-1,6.58,8.22],[.06,2,.67],44]
];
const pivot=[V(9,3,11),V(12,8,-18),V(2.3,3,0),V(2,2,1)];
const stage=document.getElementById('stage'), holder=canvas.parentElement;
const mobile=matchMedia('(max-width:820px),(max-aspect-ratio:10/11)');
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
let current=-1,az=0,pitch=0,frame=0,drag=null,width=1,height=1;
function updateCamera(pos,aim,fov,chapter){
 const pivotPoint=pivot[chapter], axis=V(0,1,0);
 for(const v of [pos,aim])v.sub(pivotPoint).applyAxisAngle(axis,az).add(pivotPoint);
 pos.y+=pitch*(chapter===0?6:chapter===1?3:1.2);
 camera.position.copy(pos);camera.lookAt(aim);
 const aspect=width/height,ref=1.625;
 // Keep the subject framed on the right on desktop and centered on phones.
 const virtualWidth=ref*height;
 camera.fov=fov;
 if(!mobile.matches && aspect<1.38)camera.fov+=4;
 const off=mobile.matches?virtualWidth*.70-width*.5:(virtualWidth-width)*.70;
 camera.setViewOffset(virtualWidth,height,off,0,width,height);
 camera.updateProjectionMatrix();
}
function draw(from=current,t=1){
 const n=current;
 const scene=scenes[n]??=(n<2?(scenes[0]??=exterior()):interior(n));
 const [pos,aim,fov]=views[n],a=views[from];
 const start=V(...a[0]),end=V(...pos);
 if(from!==n && n<2 && from<2){
   start.lerp(end,t);start.y+=Math.sin(t*pi)*3;
   updateCamera(start,V(...a[1]).lerp(V(...aim),t),a[2]+(fov-a[2])*t,n);
 }else{
   end.z+=(1-t)*(n<2?3:1.1);
   updateCamera(end,V(...aim),fov,n);
 }
 renderer.render(scene,camera);
}
function requestDraw(){
 cancelAnimationFrame(frame);
 frame=requestAnimationFrame(()=>draw());
}
function go(n,instant=false){
 if(current===n&&!instant)return;
 const last=current;current=n;az=pitch=0;drag=null;
 cancelAnimationFrame(frame);
 renderer.shadowMap.needsUpdate=last<0||n>1||last>1;
 if(last<0||instant||reduced.matches){draw();return;}
 const travel=last<2&&n<2;
 let start=0;
 function tick(now){
   if(!start)start=now;
   const t=Math.min(1,(now-start)/(travel?950:540));
   draw(last,travel?t*t*(3-2*t):1-(1-t)**3);
   if(t<1)frame=requestAnimationFrame(tick);
 }
 frame=requestAnimationFrame(tick);
}
function resize(){
 width=holder.clientWidth;height=holder.clientHeight;
 if(!height||!width)return;
 const scale=Math.min(devicePixelRatio,1.75,1920/width,1280/height);
 renderer.setSize(Math.round(width*scale),Math.round(height*scale),false);
 if(current>=0)requestDraw();
}
function clamp(v,min,max){return Math.max(min,Math.min(max,v));}
canvas.addEventListener('pointerdown',e=>{
 if(!e.isPrimary||e.button!==0)return;
 drag={x:e.clientX,y:e.clientY,a:az,p:pitch,id:e.pointerId};
 canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove',e=>{
 if(!drag||drag.id!==e.pointerId)return;
 az=clamp(drag.a-(e.clientX-drag.x)*1.7/width,-.49,.49);
 pitch=clamp(drag.p+(e.clientY-drag.y)*1.65/height,-.7,.77);
 requestDraw();
});
canvas.onlostpointercapture=()=>{drag=null;};
function reset(){az=pitch=0;requestDraw();}
document.getElementById('reset').onclick=reset;
const viewer=document.getElementById('viewer');
canvas.addEventListener('webglcontextlost',e=>{
 e.preventDefault();cancelAnimationFrame(frame);stage.classList.remove('live');viewer.hidden=true;
});
canvas.addEventListener('webglcontextrestored',()=>{
 renderer.shadowMap.needsUpdate=true;resize();stage.classList.add('live');viewer.hidden=false;
});
window.addEventListener('resize',resize);
resize();go(Number(stage.dataset.scene||0),true);
window.addEventListener("chapter",e=>go(e.detail));
stage.classList.add('live');viewer.hidden=false;
