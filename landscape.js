// Relief, geology and planting for the island. Distances are in road-space metres.
import * as T from './vendor/three.js';
import {road,smooth,clamp,stops} from './road.js';

const PI=Math.PI, TAU=PI*2, {sin,cos,abs,sqrt,pow,max,min}=Math;
const ease=(a,b,x)=>smooth(clamp((x-a)/(b-a)));
const v=(x,y,z)=>new T.Vector3(x,y,z);
const lerp=(a,b,k)=>a+(b-a)*k;
let state=7165;
const random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
const choose=arr=>arr[Math.floor(random()*arr.length)];
const vel={value:0}, twilight={value:0};

// A shelf at the rear carries the campus, a grade connects it to the coastal road.
export const grade=(x,z)=>3.55*ease(-.25,-8.28,z);
const dirt=(x,z)=>.4*sin(x*1.4+sin(z*1.8))+.35*cos(z*1.05+x*.75)+.15*sin(x*3.19-z*3.36)+.1*cos(z*7.4+x*5.7);
const streamX=z=>-1.25+.076*z+1.55*sin(z*.36+.15)*ease(14,3,z)+.26*sin(z*.86);
const breadth=z=>2.06+.92*ease(7,15,z)+.28*cos(z*.8);
const level=z=>-.32-.08*z-.83*ease(6,13,z);
const rim=a=>1+.023*sin(7*a-.3)+.021*cos(11*a)+.009*sin(23*a)+.009*cos(29*a);
const ellipse=(x,z)=>Math.hypot(x/31.9,z/22.4)/rim(Math.atan2(x/31.9,z/22.4));
const mineRadius=(x,z)=>Math.hypot((x+14.1)/8.37,(z-5.03)/5.27);
const way=Array.from({length:208},(_,i)=>road(i/208));
function toRoad(x,z){
 let d=1e4;
 for(let i=0;i<way.length;i++){const a=way[i];d=min(d,(x-a.x)**2+(z-a.z)**2)}
 return sqrt(d);
}
const terraces=[[0,-15.2,9.4,3.4],[16,-3.8,3.52,2.38],[18,3.1,3.38,2.85],[7.5,6.9,4.12,3.1],[11,-15,3,2.71],[-16,-11.8,3.56,2.31],[3.85,-4.24,2,1.8]];
function elevation(x,z,D=toRoad(x,z)){
 const r=ellipse(x,z), e=dirt(x,z);
 const bank=abs(x-streamX(z))-breadth(z);
 const mine=mineRadius(x,z);
 let y=grade(x,z)-.034;
 const turf= .23*(e+.3)+.36*sin(z*.61+x*.46)+.18*cos(x*.91);
 const knoll=2.6*ease(.7,1,r)*ease(13,-6,z)+.55*ease(17,21,z);
 y+=(turf+knoll)*ease(2.24,4.32,D);
 // Foundations sit on level cuttings next to the road.
 for(const [cx,cz,w,d] of terraces){
   const b=max(abs(cx-x)-w,abs(cz-z)-d);
   if(b<1.1)y=lerp(y,grade(cx,cz)-.045,ease(1.1,0,b)*ease(2.1,3.08,D));
 }
 if(mine<1.13)y=lerp(y,-3.91+e*.16,ease(1.126,.948,mine));
 if(z>-2.7&&bank<2.4)y=lerp(y,level(z)-.45+e*.25,ease(2.22,-.22,bank)*ease(-2.7,.5,z));
 return y;
}
const materialNoise=(()=>{
 // Periodic noise baked once. RGB holds weathering, fissures and grain at different frequencies.
 const c=document.createElement('canvas');c.width=c.height=512;
 const p=c.getContext('2d'),img=p.createImageData(512,512),out=img.data;
 const fields=[4,8,16,32,64,128,256].map(n=>({n,a:Float32Array.from({length:n*n},()=>random())}));
 function noise(x,y,i){
  const {n,a}=fields[i];x=x*n;y=y*n;
  const u=x|0,w=y|0,s=(u+1)%n,t=(w+1)%n,ax=smooth(x-u);
  return lerp(lerp(a[w*n+u],a[w*n+s],ax),lerp(a[t*n+u],a[t*n+s],ax),smooth(y-w));
 }
 for(let i=0;i<512*512;i++){
  const x=(i%512)/512,y=(i>>9)/512;
  const l=noise(x,y,0)*.44+noise(x,y,1)*.29+noise(x,y,2)*.17+noise(x,y,3)*.1;
  const h=noise(x,y,4)*.45+noise(x,y,5)*.3+noise(x,y,6)*.25;
  out[4*i]=255*(.86*l+.14*h);out[4*i+1]=255*(.7*h+.3*random());out[4*i+2]=255*random();out[4*i+3]=255;
 }
 p.putImageData(img,0,0);
 const tex=new T.CanvasTexture(c);tex.wrapS=tex.wrapT=1000;
 return tex;
})();
const shadows=document.createElement('canvas');shadows.width=shadows.height=768;
const sc=shadows.getContext('2d');sc.fillStyle='#fff';sc.fillRect(0,0,768,768);
const ao=new T.CanvasTexture(shadows);
function contact(x,z,w,h,strength){
 sc.save();sc.translate(384+x*10,384+z*10);sc.scale(w*10,h*10);
 const g=sc.createRadialGradient(0,0,.14,0,0,1);
 g.addColorStop(0,'rgba(0,0,0,'+strength+')');g.addColorStop(1,'transparent');
 sc.fillStyle=g;sc.fillRect(-1,-1,2,2);sc.restore();
}
// Load the two compact atlases alongside the scene. Split tiles before creating
// mipmaps so a distant tree never samples the neighboring foliage species.
async function loadTiles(path,plant=false){
 const img=new Image();
 img.src=path;
 await img.decode();
 const w=img.naturalWidth/2,h=img.naturalHeight/2;
 return Array.from({length:4},(_,i)=>{
  const c=document.createElement('canvas');
  const pad=plant?1:7;
  c.width=Math.floor(w)-2*pad;c.height=Math.floor(h)-2*pad;
  c.getContext('2d').drawImage(img,-Math.round((i%2)*w)-pad,-Math.floor(i/2)*h-pad);
  const tex=new T.CanvasTexture(c);
  tex.colorSpace=T.SRGBColorSpace;
  if(!plant){tex.wrapT=tex.wrapS=1002;tex.anisotropy=2} // MirroredRepeatWrapping
  return tex;
 });
}
let mineral,botany;
export const landscapeReady=Promise.all([
 loadTiles('assets/escarpment.webp'),loadTiles('assets/canopy.webp',true)
]).then(([base,foliage])=>{mineral=base;botany=foliage});

function shaded(kind){
 const turf=kind==='turf';
 const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
 mat.customProgramCacheKey=()=>kind;
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,{
   uField:{value:materialNoise},uAO:{value:ao},uRock:{value:mineral[0]},
   uSlate:{value:mineral[1]},uMoss:{value:mineral[2]},uSilt:{value:mineral[3]}
  });
  const vary='varying vec3 stoneP,stoneN;\n';
  s.vertexShader=vary+s.vertexShader.replace('#include <project_vertex>',`
   stoneP=position;
   stoneN=normal;
   #include <project_vertex>`);
  s.fragmentShader=vary+`
    uniform sampler2D uField,uAO,uRock,uSlate,uMoss,uSilt;
    // Blend orthogonal projections on near-vertical slopes and broken faces.
    vec3 projectStone(sampler2D tex,vec3 co,vec3 n){
      vec3 w=n*n;w*=w;w/=max(dot(w,vec3(1.)),.001);
      return texture2D(tex,co.zy).rgb*w.x+
        texture2D(tex,co.xz).rgb*w.y+texture2D(tex,co.xy).rgb*w.z;
    }
  `+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec3 p=stoneP;
    vec3 n=normalize(stoneN);
    vec2 co=p.xz+p.y*vec2(.38,.82);
    vec3 wide=texture2D(uField,co*.035).rgb;
    vec3 f=texture2D(uField,co*.216).rgb;
    float shade=texture2D(uAO,vec2(.5+p.x/76.8,.5-p.z/76.8)).r;
    vec2 pit=(p.xz-vec2(-14.1,5.03))/vec2(8.37,5.27);
    float cut=1.-smoothstep(1.1,1.23,length(pit));
    float river=smoothstep(14.,22.,p.z)*(1.-smoothstep(2.95,6.9,abs(p.x)));
    float grain=.85+.35*f.g+.24*(wide.r-.3);
    vec3 c=diffuseColor.rgb;
    ${turf?`
      vec3 meadow=texture2D(uMoss,p.xz*.233+.024*wide.rg).rgb;
      vec3 bare=texture2D(uSilt,p.xz*.29).rgb;
      c=mix(c,meadow*1.18,.76);
      c=mix(c,bare*vec3(1.,.88,.86),cut);
      c*=mix(.175,1.04,shade);
    `:`
      vec3 q=vec3(p.x+.18*p.z,p.y+.14*p.x,p.z-.11*p.y);
      vec3 dry=projectStone(uRock,q*.197,n);
      vec3 wet=projectStone(uSlate,q*.248,n);
      vec3 moss=texture2D(uMoss,co*.29).rgb;
      float dark=smoothstep(.35,.78,wide.r+.15*(f.r-.4)+river*.49);
      vec3 rock=mix(dry,wet*1.32,dark);
      float cover=smoothstep(.48,.79,wide.r+.42*(f.r-.5)+.17*n.y);
      cover*=smoothstep(-10.,-1.,p.y);
      float crest=smoothstep(.84,1.37,n.y+.6*wide.r);
      rock=mix(rock,moss*1.09,clamp(.57*cover+.31*crest,0.,.93));
      float key=clamp(dot(c,vec3(.92,1.22,.72)),.05,1.);
      rock*=mix(.54,1.31,key);
      rock=mix(rock,c,.112);
      // Distinguish exposed strata and sunlit benches in the working pit.
      vec3 sand=projectStone(uSilt,q*vec3(.174,.45,.174),n);
      sand*=vec3(1.13,1.01,.84);
      rock=mix(rock,mix(c,sand,.62)*(.55+key*.74),cut);
      c=rock*mix(vec3(.56,.63,.72),vec3(1.28,1.14,1.02),smoothstep(-13.,1.1,p.y));
      c*=1.-river*(.105+.13*wide.r);
      c*=mix(.61,1.,shade);
    `}
    diffuseColor.rgb=c*grain;
    float micro=dot(c,vec3(.33,.51,.16));
  `).replace('#include <normal_fragment_begin>',`
    #include <normal_fragment_begin>
    // Only perturb the light response. The silhouette comes from the rock mesh.
    vec2 slope=vec2(dFdx(micro),dFdy(micro));
    vec3 bump=vec3(-slope.x,-slope.y,0.);
    normal=normalize(normal+clamp(bump*1.65,vec3(-.31),vec3(.31)));
  `);
 };
 return mat;
}
// Indexed strips for the terrain and water, shared vertices give continuous normals.
function grid(parent,U,V,fn,mat){
 const xyz=[],rgb=[],uv=[],ids=[];
 for(let j=0;j<=V;j++)for(let i=0;i<=U;i++){
  const a=fn(i/U,j/V,i,j);
  xyz.push(a[0],a[1],a[2]);uv.push(i/U,j/V);
  if(a[3])rgb.push(a[3].r,a[3].g,a[3].b);
  if(i<U&&j<V){const n=j*(U+1)+i;ids.push(n,n+U+1,n+1,n+1,n+U+1,n+U+2)}
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 if(rgb.length)geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
 geo.setIndex(ids);geo.computeVertexNormals();
 const mesh=new T.Mesh(geo,mat);mesh.receiveShadow=true;parent.add(mesh);return mesh;
}
function relief(root){
 const turf=shaded('turf'),basalt=shaded('rock');
 // Wind the polar grid so its top faces upward.
 grid(root,240,90,(u,r)=>{
  const a=TAU*u,rr=r*rim(a),x=31.9*sin(a)*rr,z=22.4*cos(a)*rr;
  const y=elevation(x,z),e=dirt(x,z);
  const col=new T.Color(0x719834).lerp(new T.Color(0xadc34b),clamp(.38+e*.53));
  if(y<-.7||mineRadius(x,z)<1.055)col.set(0x785742);
  if(y<-.8&&abs(x-streamX(z))<3)col.set(0x256462);
  return [x,y,z,col];
 },turf);
 grid(root,264,36,(u,v)=>{
  const a=TAU*u,s=sin(a),c=cos(a);
  const x=31.9*s*rim(a),z=22.4*c*rim(a);
  const h=elevation(x,z);
  const rugged=.065*sin(13*a+2*v)+.041*sin(a*21-v*3)+.034*cos(43*a+v*3)+.048*(random()-.55);
  const r=1+.017*sin(v*23)-pow(v,1.86)+sin(v*PI)*rugged;
  const y=lerp(h,-15.5,v)+(random()-.51)*sin(PI*v)*1.45;
  const warm=.46+.24*sin(17*a+v*2)+.24*random();
  const col=new T.Color(0x544945).lerp(new T.Color(0xb48b61),warm).multiplyScalar(.62+random()*.48);
  if(v<.08+sin(a*35)*.039)col.set(0x6a862c);
  return [x*r,y,z*r,col];
 },basalt);
 // Successive haul benches narrow toward the bottom of the cut.
 grid(root,154,24,(u,v,i,j)=>{
   const a=TAU*u,k=Math.floor(j/4),lip=[0,.18,.30,.98][j%4];
   const r=1.065-((k+lip)/6)*.70+.016*sin(.367*i+3*k)*sin(PI*v);
   const wobble=1+.023*sin(4*a+.35)+.018*sin(7*a)-.01*cos(13*a);
   const x=-14.1+8.37*r*sin(a)*wobble,z=5.03+5.27*r*cos(a)*wobble;
   const y=.03-.61*k-[0,.49,.54,.59][j%4]+.086*dirt(x,z)+(1.14-1.37*cos(a))*ease(.37,.99,r);
   const c=new T.Color([0x955227,0x97532b,0xd78b45,0xe6ac68][j%4]).multiplyScalar(.79+.34*random());
   return [x,y,z,c];
 },basalt);
 grid(root,72,3,(u,r)=>[-14.1+3.36*r*sin(TAU*u),-3.621+.016*r,5.03+2.2*r*cos(TAU*u),new T.Color(0xc7894e)],basalt);
 grid(root,154,4,(u,v)=>{
  const a=TAU*u,r=(1.065+.14*v)*(1+.023*sin(4*a+.35)+.018*sin(7*a)-.01*cos(13*a)),
   x=-14.1+8.37*r*sin(a),z=5.03+5.27*r*cos(a);

  return [x,lerp(.03+.052*dirt(x,z)+1.14-1.37*cos(a),elevation(x,z)-.1,v),z,new T.Color(0xc1823d)];
 },basalt);
}
// Rock clusters use different fractured geometries and anisotropic scale, all merged into one draw.
function boulders(root){
 const vertices=[],colors=[];
 const shapes=Array.from({length:16},(_,i)=>{
   const g=new T.IcosahedronGeometry(1,i%3?1:0).attributes.position;
   const nodes=[];
   for(let j=0;j<g.count;j++){
    const x=g.getX(j),y=g.getY(j),z=g.getZ(j);
    const s=q=>Math.sign(q)*pow(abs(q),.695);
    const m=.466+.156*dirt(x*2+i,y*2+z)+.034*sin(14*y+5*x+z);
    nodes.push([s(x)*m+y*sin(i)*.14,s(y)*m+x*.068,s(z)*m+y*cos(i)*.08]);
   }
   return nodes;
 });
 const rocks=[0x846955,0x92755f,0x776157,0x896e57,0x65574b,0x796a5b,0x947d65];
 function add(x,y,z,w,h,d,c=choose(rocks),turn=random()*TAU){
  const points=choose(shapes),s=sin(turn),a=cos(turn),base=new T.Color(c);
  for(const [u,v,q] of points){
    const shade=.78+.7*v;
    vertices.push(x+u*w*a+q*d*s,y+v*h+u*.14*d,z-u*w*s+q*d*a);
    colors.push(base.r*shade,base.g*shade,base.b*shade);
  }
 }
 for(let i=0;i<192;i++){
  const a=TAU*random(),v=random()*.79+.025,r=(1-pow(v,1.85))*rim(a);
  const x=31.9*sin(a)*r,z=22.4*cos(a)*r;
  if(abs(x)<3.8&&z>12)continue;
  const w=1.3+random()*4.25,h=1.61+random()*4.65;
  const y=lerp(elevation(x,z),-15.4,v);
  add(x,min(y,-h*.28),z,w,h,w*.84,choose(rocks),a);
 }
 for(let i=0;i<157;i++){
  const a=random()*TAU,r=(.963+random()*.047)*rim(a);
  const x=31.9*sin(a)*r,z=22.4*cos(a)*r;
  if(abs(x)<3.1&&z>14)continue;
  const w=.63+random()*2.64;
  add(x,elevation(x,z)-.42*w,z,w,w*1.15,w*.8);
 }
 return {add,finish(){
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
  const material=shaded('rock');material.side=0; // Cull interior faces on closed boulders.
  const m=new T.Mesh(geo,material);root.add(m);m.castShadow=m.receiveShadow=true;
 }};
}

// The river and falling water meet at a common, irregular crest. Time is in
// seconds. Distance down the drop increases quadratically with flight time.
function flowMaterial(kind){
 const falling=kind==='sheet',pool=kind==='pool';
 return new T.ShaderMaterial({
  uniforms:{uTime:vel,uDark:twilight,uTex:{value:materialNoise}},side:T.DoubleSide,
  transparent:falling,depthWrite:!falling,
  vertexShader:`
   varying vec2 st;
   varying vec3 p;
   uniform float uTime;
   void main(){
     st=uv;p=position;
     ${falling?`
      float a=uv.y;
      float roll=sin(uv.x*54.+a*8.5-uTime*6.8)+.46*cos(uv.x*36.-a*27.+uTime*24.);
      p.z+=a*(roll*.072+.094*sin(79.*uv.x+3.*a));
      p.x+=.047*a*roll;
     `:`
      float lift=sin(p.z*6.9-uTime*7.+p.x*3.2)*.018+.016*sin(p.x*8.+uTime*1.9);
      p.y+=lift*(1.-smoothstep(.94,1.,st.y));
     `}
     gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   }`,
  fragmentShader:`
   uniform float uTime,uDark;
   uniform sampler2D uTex;
   varying vec2 st;
   varying vec3 p;
   const vec3 white=vec3(.968,.996,1.);
   const vec3 deep=vec3(.028,.222,.24);
   const vec3 sky=vec3(.65,.845,.974);
   float noise(vec2 q){return texture2D(uTex,q).r;}
   float fine(vec2 q){return texture2D(uTex,q).g;}

   vec3 river(float t){
     vec2 q=vec2(p.x,p.z-t*1.68);
     float swell=noise(q*.11);
     vec2 ripples=q*vec2(.21,.72)+.115*swell;
     float a=noise(ripples+vec2(.04*t,.23*t));
     float b=noise(ripples.yx*.69-vec2(t*.17,.03*t));
     float c=fine(q*.24+.02*a);
     vec3 N=normalize(vec3((a-b)*1.24+.25*(c-.5),1.,(b-.5)*1.45+.48*(c-.5)));
     vec3 eye=normalize(cameraPosition-p);
     vec3 r=reflect(-eye,N);
     float fresnel=pow(1.-clamp(dot(eye,N),0.,1.),3.);
     float bank=smoothstep(.5,1.,abs(st.x*2.-1.)+swell*.34-.09);
     float bed=noise(.38*p.xz+N.xz*.046);
     vec3 gravel=mix(vec3(.15,.23,.175),vec3(.53,.49,.341),bed);
     vec3 cyan=mix(deep,vec3(.058,.516,.56),.29+.41*bed+.38*swell);
     vec3 rgb=mix(cyan,gravel,.6*bank);
     float glint=pow(max(0.,dot(r,normalize(vec3(.3,.58,-.82)))),72.);
     float light=smoothstep(-.04,.46,r.y-.28*bank);
     vec3 bounce=mix(vec3(.075,.22,.175),sky,light);
     rgb=mix(rgb,bounce,.185+.58*fresnel)+.88*glint;
     rgb+=.13*(c-.52)+.27*smoothstep(.59,.77,c)*light;
     float chop=fine(q*.65+vec2(.14*t,.38*t)+swell*.04);
     float breakup=noise(q*.51+.23*chop)+.38*(chop-.5);
     float foam=bank*smoothstep(.48,.74,breakup);
     ${pool?`
       float d=length((p.xz-vec2(.12,25.26))*vec2(.48,1.));
       float waves=sin(d*14.-t*9.+b*4.);
       float wash=1.-smoothstep(.38,2.78,d+.23*waves+.83*(swell-.5));
       foam+=.91*wash*smoothstep(.09,.79,breakup+.11*wash);
       foam+=.148*wash+.12*waves*max(0.,1.-d/3.46);
       foam+=.25*smoothstep(27.,29.62,p.z)*smoothstep(.44,.65,breakup);
     `:`
       float under=abs(p.z-15.25-.13*p.x);
       rgb*=.55+.45*smoothstep(1.5,3.5,under);
       float pier=abs(abs(p.x)-1.42);
       foam+=.75*(1.-smoothstep(.13,.51,pier))*smoothstep(16.,17.3,p.z)
         *(1.-smoothstep(17.2,20.1,p.z))*smoothstep(.23,.78,breakup);
       foam+=.44*smoothstep(20.4,22.7,p.z)*smoothstep(.38,.61,breakup);
     `}
     return mix(rgb,white,clamp(foam,0.,1.));
   }
   void main(){
    float t=uTime;
    float alpha=1.;
    vec3 rgb;
    ${falling?`
     float x=st.x,age=st.y;
     // Distinct jets, a thin translucent veil and finer, entrained bubbles.
     float drift=age*(.013*sin(31.*x+2.*t+4.*age)+.005*sin(87.*x+4.*t));
     float lane=x+drift;
     float time=age-.864*t;
     float body=noise(vec2(lane*1.41,.115*t-.14*age));
     float streak=noise(vec2(lane*4.28+.09*body,time*.44));
     float thread=fine(vec2(lane*1.17+.03*streak,time*.074));
     float spume=fine(vec2(lane*1.65+.063*body,time*.32));
     float broken=noise(vec2(lane*5.3,time*1.38+.45*body));
     float power=.435*body+.28*streak+.26*thread;
     float billow=power+.14*(spume-.5)+.23*(broken-.5);
     float fringe=abs(2.*x-1.);
     float impact=smoothstep(.61,1.,age);
     float cover=smoothstep(.222,.617,billow+.081*impact-.084*fringe);
     vec3 water=mix(vec3(.04,.248,.281),vec3(.46,.81,.88),.4*age+.45*body+.31*streak);
     float bubbles=smoothstep(.31,.78,billow+.116*age+.32*(thread-.5)+.38*(spume-.5));
     rgb=mix(water,white,clamp(.93*bubbles+.28*impact,0.,1.));
     float curl=smoothstep(0.,.19,age);
     alpha=mix(1.,cover,curl)*(1.-smoothstep(.85,1.02,fringe+.27*(streak-.59)));
     rgb=mix(river(t),rgb,curl);
     rgb+=.07*sin(3.14159*curl);
     alpha*=1.-.42*smoothstep(.88,1.,age);
    `:`
     rgb=river(t);
    `}
    rgb*=mix(vec3(1.),vec3(.265,.45,.68),uDark);
    gl_FragColor=vec4(rgb,alpha);
   }`
 });
}
const lip=22.98,drop=6.18,base=level(lip)-drop,landing=lip+2.27;
const poolWidth=t=>4.59-.65*cos(PI*t*2)-1.26*t+.29*sin(t*9);
function aqueduct(root){
 const stone=shaded('rock');
 const center=x=>15+.15*x-.014*x*x;
 for(const c of [-2.84,0,2.84]){
  const foot=a=>-2.35+1.72*sin(a);
  const arc=(u,v,side)=>{
   const a=PI*u,x=c-1.29*cos(a);
   return [x,lerp(foot(a),.05,v),center(x)+side*2.02,new T.Color(0xb38b68)];
  };
  grid(root,36,2,(u,v)=>{
   const a=PI*u,x=c-1.29*cos(a);
   return [x,foot(a),center(x)+lerp(-2.02,2.02,v),new T.Color(0x6e5649)];
  },stone);
  for(const k of [-1,1]){
   grid(root,36,3,(u,v)=>arc(u,v,k),stone);
   grid(root,32,1,(u,v,i)=>{
    const a=PI*u,x=c-(1.29+.162*v)*cos(a);
    return [x,foot(a)+.22*v*sin(a),center(x)+k*2.07,new T.Color(i%2?0xe1cda6:0xb8906d)];
   },stone);
  }
 }
}
function crest(u){
 const rib=.14*sin(13*u+.52)+.074*sin(35*u)+.027*sin(87*u);
 return [streamX(lip)+(u*2-1)*breadth(lip),level(lip)+.32*rib,lip+rib];
}
function cascade(root,rocks){
 const wall=shaded('rock');
 // Concave, damp recess behind the spray. The slab continues into the basin.
 grid(root,73,27,(u,v)=>{
  const x=(u-.5)*10.8,z=lip-.76-1.11*sin(v*PI)+.22*dirt(x,v*5)+.13*cos(x*5.3);
  return [x,lerp(level(lip)-.105,base-1.45,v),z,new T.Color(0x334343)];
 },wall);
 // Solid shoulder under the broken rock so the river never overhangs open sky.
 grid(root,96,22,(u,v)=>{
  const a=TAU*u;
  return [sin(a)*(6.56-1.88*v),lerp(-3.79,base-1.06,v),17+3.88*v+(4.64-.27*v)*cos(a),new T.Color(0x544638)];
 },wall);
 grid(root,124,20,(u,v)=>{
  const a=TAU*u,r=(1-.41*v)*(1+.055*sin(11*a)+.043*cos(21*a));
  return [sin(a)*5.64*r+.2,base-.46-3.5*v,24.7+cos(a)*5.18*r-5.4*v,new T.Color(0x544a40)];
 },wall);

 const stream=flowMaterial('channel'),sheet=flowMaterial('sheet');
 grid(root,94,88,(u,f)=>{
  const z=lerp(-2,lip,f);
  const [x,y,r]=crest(u),join=ease(.89,1,f);
  return [lerp(streamX(z)+(2*u-1)*breadth(z),x,join),level(z)+(y-level(lip))*join,z+(r-lip)*join];
 },stream);
 // Each filament has a slightly different release velocity and impact point.
 grid(root,94,35,(u,a)=>{
  const [x,y,z]=crest(u);
  const speed=2.45+.28*sin(19*u)+.21*sin(42*u)+.064*cos(94*u);
  return [x*(1-.084*a)+.192*a*sin(13*u)+.16*a*a,
   y-drop*a*a-.18*a,z+a*speed];
 },sheet).renderOrder=2;
 // Side channels fan over two lower steps on the outcrop.
 for(const [x,z,h,w] of [[2.54,23.11,2.57,.72],[-2.50,23.03,3.45,.57]]){
  grid(root,16,19,(u,a)=>[x+(u-.5)*w*(1.+.62*a),level(lip)-h*a*a,z+1.5*a],sheet).renderOrder=2;
  const shelfY=level(lip)-h;
  rocks.add(x,shelfY-.79,z+1.16,1.36,1.88,2.7);
  const side=Math.sign(x);
  grid(root,36,12,(u,f)=>{
   const r=1.16+.1*sin(5*u*TAU)+f*.37;
   const y=lerp(shelfY+.08,base-.69,f);
   return [x+1.03*side+r*cos(u*TAU)*1.46,y,z+.91+.59*f+r*sin(u*TAU)*1.29,new T.Color(0x605149)];
  },wall);
  grid(root,16,17,(u,a)=>[x+(u-.5)*w*(1.45-.5*a),level(lip)-h-(drop-h+.26)*a*a,z+1.46+.92*a],sheet).renderOrder=2;
 }
 grid(root,42,45,(u,f)=>[(u*2-1)*poolWidth(f)+.25,base-.28*f,22+7.52*f],flowMaterial('pool'));
 // The basin drains through a narrower break in the rock sill.
 grid(root,52,15,(u,a)=>[.25+(u*2-1)*poolWidth(1)*(1-.21*a),base-.28-1.36*a*a,29.52+a*.71],sheet).renderOrder=2;
 for(let i=0;i<95;i++){
  const z=-1+23.95*random(),k=choose([-1,1]),w=.31+random()*.92;
  rocks.add(streamX(z)+k*(breadth(z)+.03+random()*.45),level(z)-.12,z,w*1.23,w*.98,w);
 }
 for(const k of [-1,1]){
  for(let i=0;i<20;i++){
   const z=17+6.16*random(),x=k*(3.36+random()*1.76),w=1.1+random()*1.6;
   rocks.add(x,level(z)-.34,z,w,w*1.37,w);
  }
  for(let i=0;i<52;i++){
   const t=random(),x=k*(3.61+random()*(6.87-3.61*t)),z=21+3.6*t+random();
   const w=.58+random()*2.95;
   rocks.add(x,-1.82-t*8.54+random()*1.25,z,w,w*1.12,w);
  }
  for(let j=0;j<32;j++){
   const t=random(),w=.51+random()*1.4;
   rocks.add(.25+k*(poolWidth(t)+random()*.69),base-.44+.55*random(),22+7.5*t,w,w*1.33,w);
  }
 }
 for(let i=0;i<57;i++){
  const t=random(),x=.25+(random()-.5)*(poolWidth(t)*2+.47),z=22+7.38*t;
  rocks.add(x,base-1.88,z,2.65,2.22,2.83);
 }
 // An irregular talus taper anchors the lower pool to the main cliff.
 for(let i=0;i<49;i++){
  const y=random(),z=lerp(27.1,12,y),x=(random()-.5)*(9.7-5.1*y);
  rocks.add(x,base-2.17-3.26*y,z,3.41,3,4.6);
 }
 const resume=state;mist(root);state=resume;
}
function mist(root){
 const n=480,mat=new T.ShaderMaterial({
  uniforms:{uTime:vel,uDark:twilight},transparent:true,side:T.DoubleSide,depthWrite:false,
  vertexShader:`
   uniform float uTime;varying vec2 point;varying float density;
   void main(){
     vec3 seeds=instanceMatrix[3].xyz;
     float swirl=fract(seeds.z*7.17)-.39;
     float age=fract(seeds.z+uTime*(.67+.49*seeds.y));
     vec3 p=vec3(seeds.x, ${base.toFixed(3)}+.07, ${landing.toFixed(3)}-.07);
     p.y+=age*(2.+seeds.y*4.32)-age*age*4.8;
     p.z+=age*(1.6+swirl*2.);
     p.x+=swirl*age;
     point=uv*2.-1.;
     vec4 eye=modelViewMatrix*vec4(p,1.);
     bool mist=seeds.y<.16;
     float size=mist?.32+age*1.73:.022+.024*swirl;
     eye.xy+=point*size;
     gl_Position=projectionMatrix*eye;
     density=sin(age*3.14159)*(mist?.074:.84);
   }`,
  fragmentShader:`
   varying vec2 point;varying float density;uniform float uDark;
   void main(){
    float a=max(0.,1.-dot(point,point));
    gl_FragColor=vec4(mix(vec3(.92,.99,1.),vec3(.26,.45,.61),uDark),a*a*density);
   }`
 });
 const mesh=new T.InstancedMesh(new T.PlaneGeometry(1,1),mat,n);
 for(let i=0;i<n;i++){
  const m=new T.Matrix4().makeTranslation((random()-.5)*5.78,random(),random());
  mesh.setMatrixAt(i,m);
 }
 mesh.frustumCulled=false;mesh.renderOrder=3;root.add(mesh);
}

// Each crown is a bundle of bowed branches with a shared pivot. Their tips
// catch the key light, with darker lower boughs over a separate woody skeleton.
const approachClearance={value:0};
function plants(root,rocks){
 const sprays=[[],[],[],[]],trunks=[],o=new T.Object3D();
 const trees=[0x94bf35,0x75a01f,0x599432,0x559743,0xadd539,0x82b12b,0x528633,0xb6d23a];
 function commit(list,geo,material){
  if(!list.length)return;
  // Keep foreground leaves out of a close approach. Cull whole instances
  // before rasterization, including their stems, so branches never get sliced.
  const decorate=material.onBeforeCompile.bind(material);
  material.onBeforeCompile=shader=>{
   decorate(shader);
   shader.uniforms.uClearance=approachClearance;
   shader.vertexShader='uniform float uClearance;\n'+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    float depth=-(viewMatrix*instanceMatrix[3]).z;
    if(uClearance>0. && depth<uClearance)gl_Position=vec4(2.,2.,2.,1.);
   `);
  };
  const mesh=new T.InstancedMesh(geo,material,list.length);
  list.forEach(([matrix,c],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,c)});
  root.add(mesh);mesh.castShadow=true;mesh.receiveShadow=list===trunks;
 }
 function crown(x,y,z,w,h,color,n=3,species=-1){
  const off=random()*TAU,c=new T.Color(color);
  const shade=clamp(c.g+.19);
  if(species<0)species=c.r>c.g*1.8?2:(z>16&&y<-.1?3:(off<2.39?1:0));
  const tint=new T.Color(0xd2edf9).multiplyScalar(.46+shade*.63);
  const fern=species===3;
  for(let i=0;i<n;i++){
   const a=off+i*TAU/n,lift=random();
   o.rotation.set(0,a,0);o.rotateX(fern?-.08-lift*.54:-.08-lift*.59);
   o.rotateZ(.43*sin(3.7*a+x+z));
   o.position.set(x+.075*w*sin(a),y-.019*h,z+.075*w*cos(a));
   o.scale.set(w*(1+.27*lift),h*(1.06+.2*lift),w);o.updateMatrix();
   const hue=tint.clone().multiplyScalar(.77+.36*lift);
   if(species===1)hue.multiply(new T.Color(0xc4d8ea));
   if(fern)hue.multiply(new T.Color(0xacbbe0));
   if(species===2)hue.multiply(new T.Color(0xffecd9)).multiplyScalar(1.81);
   sprays[species].push([o.matrix.clone(),hue]);
  }
 }
 function limb(a,b,w){
  const axis=b.clone().sub(a);o.position.copy(a).lerp(b,.5);
  o.scale.set(w,axis.length(),w);o.quaternion.setFromUnitVectors(v(0,1,0),axis.normalize());o.updateMatrix();
  trunks.push([o.matrix.clone(),new T.Color(0x614327)]);
 }
 function tree(x,z,h,col=choose(trees)){
  const y=elevation(x,z)-.15,base=v(x,y,z);
  const color=new T.Color(col),kind=color.r>color.g*1.8?2:(sin(x*16.2+z*3.17)>.21?1:0);
  const stem=base.clone().add(v(h*(random()-.5)*.08,h*.63,0));
  limb(base,stem,h*.059);contact(x,z,h*.53,h*.42,.75);
  for(let i=0;i<5;i++){
   const a=i*2.41+x,r=i===4?0:h*(.13+.115*random());
   const p=stem.clone().add(v(r*sin(a),h*(i===4?.22:random()*.17-.05),r*cos(a)));
   if(i!==4)limb(base.clone().lerp(stem,.55),p,h*.024);
   const size=(.53+random()*.28)*h;
   const tint=color.clone().multiplyScalar(i===4?1.48:.57+random()*.6);
   crown(p.x,p.y,p.z,size,size*.91,tint,3,kind);
  }
 }
 const offLimits=(x,z)=>mineRadius(x,z)<1.125||
  abs(x-streamX(z))<breadth(z)+.15&&z>-1||
  abs(x)<10.2&&z<-10.45&&z>-19.33||
  abs(x-3.9)<2.65&&abs(z+4.2)<2.58||
  Object.entries(stops).some(([id,[u,w]])=>abs(u-x)<(id==='olist'?4.56:3.69)&&abs(w-z)<(id==='olist'?3.55:2.89));
 const occupied=[];
 for(let i=0;i<2690;i++){
  const z=random()*44-22,x=random()*63-31.5;
  if(ellipse(x,z)>.99||offLimits(x,z)||toRoad(x,z)<2.94)continue;
  const setback=abs(x)<20&&z>-10&&z<2?.42:1;
  const h=(1.95+random()*3.59)*(.45+.82*ease(21,-15,z)+.47*ease(-14,-18,z))*setback;
  if(occupied.some(([u,w,r])=>(u-x)**2+(w-z)**2<.035*(r+h)**2))continue;
  occupied.push([x,z,h]);
  tree(x,z,h,random()<.086?choose([0xff4b29,0xfc6c17,0xffa022]):choose(trees));
 }
 for(let i=0;i<3400;i++){
  const z=random()*44-22,x=random()*64-32;
  if(ellipse(x,z)>1||offLimits(x,z)||toRoad(x,z)<2.26)continue;
  const h=.25+1.14*random()**2,y=elevation(x,z);
  contact(x,z,h*.7,h*.55,.69);
  if(i%5===0)rocks.add(x,y,z,h*1.47,h,h*1.15);
  else crown(x,y+h*.27,z,h*1.45,h,i%21===0?0xff7038:choose(trees),2);
 }
 for(let i=0;i<390;i++){
  const a=TAU*random(),depth=random()*.23,r=(1-pow(depth,1.52))*rim(a);
  const x=31.9*sin(a)*r,z=22.4*cos(a)*r;
  if(abs(x)<3.7&&z>15)continue;
  const y=lerp(elevation(x,z),-15.3,depth),size=random()*1.65+.21;
  crown(x,y,z,size*1.45,size*1.46,choose(trees),2,3);
 }
 for(let i=0;i<245;i++){
  const k=choose([-1,1]),f=random(),w=.49+random()*.92;
  crown(k*(3.6+random()*4.35),-1.06-8.56*f,22.21+3.67*f,w*1.33,w*.86,choose(trees),2,3);
 }
 for(let i=0;i<150;i++){
  const k=choose([-1,1]),t=random(),w=.44+random()*1.5;
  const x=k*(3.69+random()*3.69),z=21.8+t*4.62,y=-1.83-7*t;
  rocks.add(x,y,z,w,w*1.1,w);
  if(i%2)crown(x,y+.45*w,z,1.35*w,w*.85,choose(trees),3,3);
 }
 for(const [x,z] of Object.values(stops))contact(x,z,6.5,4.8,.81);
 // Low bushes hug the outcrop and soften the contact with the water.
 for(let i=0;i<88;i++){
  const side=choose([-1,1]),f=random(),x=side*(3.8+random()*2);
  const y=-2.1-f*6.54,z=22.8+f*3.01;
  for(let k=0;k<4;k++)crown(x+random()*.63,y+random()*.53,z,.72,.55,choose(trees),2,3);
 }
 // Broken ledges tie the narrow outfall to the bigger landmass, with
 // pockets of groundcover sitting in cracks above the wet splash zone.
 for(const sign of [-1,1]){
  for(let i=0;i<86;i++){
   const t=random(),u=random();
   const x=sign*(4.5+t*7.63+u*1.63);
   const z=24.76-t*5.08+u*.43;
   const y=-9.13+5.1*t+4.99*u;
   const w=.61+1.78*random();
   rocks.add(x,y,z,w*1.44,w*1.51,w*1.12);
   if(random()<.46)crown(x,y+.55*w,z+.26*w,w*1.11,w*(.43+.28*random()),choose(trees),3,i%4===0?3:0);
  }
  for(let i=0;i<32;i++){
   const u=random(),w=.36+random()*.75;
   const x=sign*(2.84+random()*.84);
   const z=24.4+u*4.9;
   rocks.add(x,base-.24+.36*random(),z,w*1.57,w,w*1.1);
   if(i%2===0)crown(x,base+w*.37,z,.86*w,w*.69,0x609e32,2,3);
  }
 }
  // Feather palms along the campus approach. Build curved ribs and individual
 // drooping leaflets into one geometry, including both sides of each frond.
 const palmXYZ=[],palmRGB=[];
 function leaf(a,b,c,col){
  palmXYZ.push(...a,...b,...c);
  for(let i=0;i<3;i++)palmRGB.push(col.r,col.g,col.b);
 }
 function palm(x,z,h){
  if(toRoad(x,z)<2.24)return;
  const y=elevation(x,z)-.14,bark=h*.048;
  const foot=v(x,y,z),waist=v(x-.16,y+.61*h,z+.07),tip=v(x+.03,y+h,z+.11);
  limb(foot,waist,bark);limb(waist,tip,bark*.82);contact(x,z,h*.34,h*.32,.83);
  for(let i=0;i<13;i++){
   const a=2.4*i+x,dx=cos(a),dz=sin(a),length=h*(.37+.11*random());
   const elevation=.27+i*.064;
   const mid=u=>[tip.x+dx*u*length,tip.y+length*(1.26*u-(1.73-elevation)*u*u),tip.z+dz*u*length];
   for(let j=0;j<16;j++){
    const s=j/16,p=mid(s),q=mid(s+.08);
    const tone=new T.Color(choose([0x87a336,0x607f25,0x4d6b1c,0xa2ad3e])).multiplyScalar(.45+i*.073);
    for(const k of [-1,1]){
     const w=length*(.047+.132*sin(PI*s));
     const rib=[p[0]-dz*.012*k,p[1],p[2]+dx*.012*k];
     const end=[q[0]-dz*w*k+dx*w*.28,q[1]-.67*w,q[2]+dx*w*k+dz*w*.28];
     leaf(rib,q,end,tone);
     leaf(p,q,rib,tone);
    }
   }
  }
 }
 for(const [x,z,h] of [[-7,-10.98,4.46],[-5.37,-10.9,3.85],[5,-11.2,4.18],[7.32,-11.98,4.55],
  [-11.17,-9.92,4.7],[10.34,-12.92,4.75],[12.15,8.49,3.84],[20.8,-2,4.64],[-22.28,3.4,3.53]])palm(x,z,h);
 const palmGeo=new T.BufferGeometry();
 palmGeo.setAttribute('position',new T.Float32BufferAttribute(palmXYZ,3));
 palmGeo.setAttribute('color',new T.Float32BufferAttribute(palmRGB,3));palmGeo.computeVertexNormals();
 const palmMaterial=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
 palmMaterial.onBeforeCompile=shader=>{
  shader.uniforms.uClearance=approachClearance;
  shader.fragmentShader='uniform float uClearance;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
    #include <clipping_planes_fragment>
    if(vViewPosition.z<uClearance) discard;
  `);
 };
 const fronds=new T.Mesh(palmGeo,palmMaterial);
 fronds.castShadow=true;root.add(fronds);

 const branch=new T.PlaneGeometry(1,1,2,2);
 const points=branch.attributes.position;
 for(let j=0;j<points.count;j++){
  const x=points.getX(j),y=points.getY(j);
  points.setZ(j,.17-.47*x*x-.28*y*y);
 }
 branch.computeVertexNormals();
 for(let i=0;i<sprays.length;i++){
  const mat=new T.MeshLambertMaterial({map:botany[i],side:T.DoubleSide,alphaTest:.28,alphaToCoverage:true});
  mat.onBeforeCompile=s=>{
   s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',`
     #include <normal_fragment_begin>
     normal=normalize(.44*normal+vec3(viewMatrix*vec4(.11,.78,.31,0.)));
   `).replace('#include <color_fragment>',`
     #include <color_fragment>
     diffuseColor.rgb*=.57+.81*smoothstep(.06,.94,vMapUv.y);
   `);
  };
  commit(sprays[i],branch,mat);
 }
 commit(trunks,new T.CylinderGeometry(.33,.58,1,6),new T.MeshLambertMaterial());
 ao.needsUpdate=true;
}
export function buildLand(root){
 relief(root);aqueduct(root);
 const rocks=boulders(root);
 cascade(root,rocks);plants(root,rocks);rocks.finish();
}
export function animateLand(seconds,dark,clearance){
 approachClearance.value=clearance;
 vel.value=seconds;twilight.value=dark?1:0;
}

// The clouds sit behind the WebGL canvas. Reuse the same octave field as
// the rock shader and paint this once, avoiding a full-screen shader pass.
function paintClouds(){
 const sky=document.getElementById('sky');
 if(!sky||sky.querySelector('canvas'))return;
 const backdrop=document.createElement('canvas');
 backdrop.width=1024;backdrop.height=576;
 const ctx=backdrop.getContext('2d'),layer=ctx.createImageData(1024,576);
 const pixels=materialNoise.image.getContext('2d').getImageData(0,0,512,512).data;
 const sample=(x,y)=>pixels[4*(((y&511)<<9)+(x&511))]/255-.5;
 const billows=[
  [.336,.128,.094,.042],[.379,.103,.056,.053],[.417,.13,.072,.041],[.93,.27,.132,.083],
  [.375,.823,.185,.15],[.29,.78,.095,.117],[.17,.91,.18,.095],
  [.79,.852,.148,.094],[.925,.785,.145,.113],[1,.66,.093,.095]
 ];
 const density=new Float32Array(1024*576);
 for(const [cx,cy,rx,ry] of billows){
  const x0=cx*1024,xr=rx*1024,y0=cy*576,yr=ry*576;
  for(let y=max(0,Math.floor(y0-yr));y<min(576,y0+yr);y++){
   for(let x=max(0,Math.floor(x0-xr));x<min(1024,x0+xr);x++){
    const i=y*1024+x;
    density[i]=max(density[i],1-((x-x0)/xr)**2-((y-y0)/yr)**2);
   }
  }
 }
 for(let i=0;i<density.length;i++){
  if(density[i]<=0)continue;
  const x=i%1024,y=i>>10;
  const n=sample(x*1.91,y*2.7)+.58*sample(x*4,y*6)+.22*sample(x*10,y*12);
  const d=density[i]+1.16*n;
  const top=clamp(.6+.75*(d-(density[i-16383]||0)));
  layer.data[4*i]=184+top*76;layer.data[4*i+1]=212+top*45;
  layer.data[4*i+2]=239+top*17;
  layer.data[4*i+3]=195*ease(0,.43,density[i])*ease(.19,.89,d);
 }
 ctx.putImageData(layer,0,0);sky.prepend(backdrop);
}
if(typeof requestIdleCallback==='function')requestIdleCallback(paintClouds,{timeout:1300});
else setTimeout(paintClouds,50);
