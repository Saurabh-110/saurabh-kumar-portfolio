// Relief, geology and planting for the island. Distances are in road-space metres.
import * as T from './vendor/three.js';
import {road,smooth,clamp,stops} from './road.js';

const PI=Math.PI, TAU=PI*2, {sin,cos,abs,sqrt,pow,max,min,exp}=Math;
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
function shaded(kind){
 const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
 mat.customProgramCacheKey=()=>kind;
 mat.onBeforeCompile=s=>{
  s.uniforms.uRock={value:materialNoise};s.uniforms.uAO={value:ao};
  s.vertexShader='varying vec3 groundP;\n'+s.vertexShader.replace('#include <project_vertex>',`
   groundP=(modelMatrix*vec4(transformed,1.)).xyz;
   #include <project_vertex>`);
  s.fragmentShader='uniform sampler2D uRock,uAO;varying vec3 groundP;\n'+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec3 p=groundP;
    vec2 co=p.xz+vec2(.47,.77)*p.y;
    vec3 wide=texture2D(uRock,co*.041).rgb;
    vec3 g=texture2D(uRock,co*.177).rgb;
    vec3 f=texture2D(uRock,co*.52).rgb;
    ${kind==='rock'?`
    float y=p.y+p.x*.118+wide.r*1.43+g.r*.31;
    float fiss=abs(fract(y*2.1)-.5);
    float fault=abs(fract(p.x*.7+p.z*.53+g.r*.87+wide.r*2.)-.5);
    float seam=1.-smoothstep(.004,.035,min(fiss,fault)+fwidth(y)*.18);
    vec3 shale=texture2D(uRock,vec2(co.x*.137,y*.56)).rgb;
    float strata=.09*sin(y*18.1)+.048*sin(y*37.);
    float m=smoothstep(.42,.8,wide.r+.32*(g.g-.5)+.25*(f.g-.5));
    if(p.y<-.5 && (abs(p.x)>23. || p.z>17.))
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.14,.195,.036),m*.77);
    float grain = (shale.g-.5)*2.55+(f.g-.5)*1.66;
    
    diffuseColor.rgb*=max(.11,.96+strata+grain+(shale.r-.5)*1.5+(wide.r-.5)*1.17+(g.g-.5)*1.2+(f.b-.5)*.49-.49*seam);
    diffuseColor.rgb*=mix(vec3(.42,.56,.69),vec3(1.18,1.13,.97),smoothstep(-13.,2.,p.y));
    `:`
    float shade=texture2D(uAO,vec2(.5+p.x/76.8,.5-p.z/76.8)).r;
    float grain=(g.g-.5)*.86+(f.b-.5)*.66+(wide.r-.5)*.69;
    diffuseColor.rgb*=max(.12,1.+grain)*mix(.18,1.,shade);
    diffuseColor.rg+=max(.0,g.r-.35)*vec2(.1,.052);
    `}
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
  const rugged=.049*sin(13*a+2*v)+.041*sin(a*21-v*3)+.034*cos(43*a+v*3)+.048*(random()-.55);
  const r=1+.017*sin(v*23)-pow(v,1.52)+sin(v*PI)*rugged;
  const y=lerp(h,-15.5,v)+(random()-.51)*sin(PI*v)*1.45;
  const warm=.46+.24*sin(17*a+v*2)+.24*random();
  const col=new T.Color(0x544945).lerp(new T.Color(0xb48b61),warm).multiplyScalar(.62+random()*.48);
  if(v<.08+sin(a*35)*.039)col.set(0x6a862c);
  return [x*r,y,z*r,col];
 },basalt);
 // Successive haul benches narrow toward the bottom of the cut.
 grid(root,154,24,(u,v,i,j)=>{
   const a=TAU*u,k=Math.floor(j/4),lip=[0,.18,.30,.98][j%4];
   const r=1.065-((k+lip)/6)*.70;
   const wobble=1+.023*sin(4*a+.35)+.018*sin(7*a)-.01*cos(13*a);
   const x=-14.1+8.37*r*sin(a)*wobble,z=5.03+5.27*r*cos(a)*wobble;
   const y=.03-.61*k-[0,.49,.54,.59][j%4]+.052*dirt(x,z)+(1.14-1.37*cos(a))*ease(.37,.99,r);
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
   const g=new T.IcosahedronGeometry(1,i%2).attributes.position;
   const nodes=[];
   for(let j=0;j<g.count;j++){
    const x=g.getX(j),y=g.getY(j),z=g.getZ(j);
    const s=q=>Math.sign(q)*pow(abs(q),.82);
    const m=.49+.162*dirt(x*2+i,y*2+z);
    nodes.push([s(x)*m+y*sin(i)*.14,s(y)*m+x*.068,s(z)*m+y*cos(i)*.08]);
   }
   return nodes;
 });
 const rocks=[0x846955,0x92755f,0x776157,0x896e57,0x65574b,0x796a5b,0x947d65];
 function add(x,y,z,w,h,d,c=choose(rocks),turn=random()*TAU){
  const points=choose(shapes),s=sin(turn),a=cos(turn),base=new T.Color(c);
  for(const [u,v,q] of points){
    const shade=.75+.66*v;
    vertices.push(x+u*w*a+q*d*s,y+v*h+u*.14*d,z-u*w*s+q*d*a);
    colors.push(base.r*shade,base.g*shade,base.b*shade);
  }
 }
 for(let i=0;i<192;i++){
  const a=TAU*random(),v=random()*.79+.025,r=(1-pow(v,1.52))*rim(a);
  const x=31.9*sin(a)*r,z=22.4*cos(a)*r;
  if(abs(x)<3.8&&z>12)continue;
  const w=1+random()*3.45,h=1.53+random()*4.65;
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
  const m=new T.Mesh(geo,shaded('rock'));root.add(m);m.castShadow=m.receiveShadow=true;
 }};
}

// The channel, sheet and pool share one clock and a continuous texture at the lip.
// Travel is measured in elapsed seconds. Gravity stretches the foam as it falls.
function flowMaterial(kind){
 return new T.ShaderMaterial({
  uniforms:{uTime:vel,uDark:twilight,uTex:{value:materialNoise}},side:T.DoubleSide,
  transparent:kind==='sheet',depthWrite:kind!=='sheet',
  vertexShader:`
    varying vec2 coord;
    varying vec3 p;
    uniform float uTime;
    void main(){
      coord=uv;p=position;
      ${kind==='sheet'?`
        float wind=sin(23.*uv.x+uv.y*8.-uTime*4.)*.042;
        p.z+=uv.y*(.085*sin(73.*uv.x+uv.y*4.)+wind);
        p.x+=wind*uv.y;
      `:`
        p.y+=.018*sin(p.z*3.2-uTime*4.5+p.x*3.)+.016*sin(p.x*8.+uTime*1.9);
      `}
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
  fragmentShader:`
   uniform float uTime,uDark;
   uniform sampler2D uTex;
   varying vec2 coord;
   varying vec3 p;
   void main(){
    float t=uTime;
    vec3 froth=vec3(.95,.995,1.);
    float alpha=1.;
    vec3 result;
    ${kind==='sheet'?`
     float x=coord.x,a=coord.y;
     float phase=a-t*.727;
     float drift=.017*sin(x*38.+t*2.7+2.*a)+.009*sin(89.*x+t*5.);
     vec2 base=vec2((x+drift*a)*2.12,phase*.49);
     vec3 n=texture2D(uTex,base).rgb;
     vec3 striation=texture2D(uTex,base*vec2(2.2,1.18)+n.r*.063).rgb;
     vec3 spray=texture2D(uTex,vec2(x*5.5,phase*.7+.26*n.r)).rgb;
     float ribbons=texture2D(uTex,vec2(x*7.+.33*drift,phase*2.)).g;
     float turbulence=.35*n.r+.3*striation.r+.21*spray.g+.14*ribbons;
     turbulence+=.155*sin(26.*x+1.85*n.r+.5*sin(t*2.+x*9.))*.57;
     float edges=abs(2.*x-1.);
     float veil=smoothstep(.24,.70,turbulence+.13*a-.19);
     float filaments=smoothstep(.43,.76,spray.r+.23*(striation.g-.5));
     float white=clamp(veil*.69+filaments*.26+.07*a+1.23*(ribbons-.45),0.,1.);
     result=mix(vec3(.045,.414,.48),vec3(.55,.81,.89),clamp(.54+.5*a+.77*(n.r-.5),0.,1.));
     result=mix(result,froth,white);
     float lip=smoothstep(.0,.31,a);
     result=mix(vec3(.12,.51,.562)+.47*vec3(n.g-.36),result,lip);
     alpha=(1.-smoothstep(.90,1.03,edges+(n.r-.4)*.28))*mix(1.,smoothstep(.184,.57,turbulence),lip);
     alpha*=1.-.48*smoothstep(.87,1.,a);
    `:`
     vec2 flow=vec2(coord.x*1.3,(p.z-1.36*t)*.21);
     vec3 n=texture2D(uTex,flow*vec2(1.2,1.5)).rgb;
     vec3 detail=texture2D(uTex,vec2(p.x*.18,p.z*.54-t*.69)+.08*n.rg).rgb;
     float edge=abs(2.*coord.x-1.);
     float beach=smoothstep(.61,1.,edge+n.r*.22-.09);
     float glints=smoothstep(.636,.86,detail.g*.59+.47*n.g+.22*(detail.r-.47));
     vec3 bottom=mix(vec3(.038,.30,.34),vec3(.066,.635,.665),n.r*.69+.37*beach+.42*detail.r);
     vec3 reflection=mix(vec3(.065,.32,.35),vec3(.53,.88,.96),smoothstep(.25,.82,.69*detail.r+.31*n.g));
     result=mix(bottom,reflection,.52)+glints*.55;
     float foam=beach*smoothstep(.38,.71,detail.r+.83*(n.g-.5));
     float sparkle=texture2D(uTex,vec2(.58*p.x+.023*n.g,p.z*.85-t*.92)).g;
     foam+=smoothstep(.62,.87,sparkle+.36*detail.r-.165);
     result+=vec3(.81,.84,.79)*(sparkle-.48)*.43;
     ${kind==='pool'?`
      float d=length((p.xz-vec2(.12,25.29))*vec2(.46,1.));
      float rings=sin(d*9.-t*6.+3.*n.r)*.12;
      foam+=1.-smoothstep(.49,2.1,d-.64*(n.g-.5)+rings);
      foam+=.21*smoothstep(.54,.61,detail.g)*sin(d*18.-t*12.+n.r*4.);
     `:`
      result*=.48+.52*smoothstep(1.46,2.9,abs(p.z-15.2-.14*p.x));
      foam+=.48*smoothstep(21.,22.95,p.z)*n.g;
     `}
     result=mix(result,froth,clamp(foam,0.,1.));
    `}
    result*=mix(vec3(1.),vec3(.26,.47,.68),uDark);
    gl_FragColor=vec4(result,alpha);
   }`
 });
}
const lip=22.68,drop=6.18,base=level(lip)-drop,landing=lip+2.27;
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
function cascade(root,rocks){
 const wall=shaded('rock');
 // Concave, damp recess behind the spray. The slab continues into the basin.
 grid(root,73,27,(u,v)=>{
  const x=(u-.5)*10.8,z=lip-.29-1.11*sin(v*PI)+.3*dirt(x,v*5)+.23*cos(x*5.3);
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
 grid(root,28,122,(u,f)=>{
  const z=lerp(-2,lip,f);
  return [streamX(z)+(2*u-1)*breadth(z),level(z),z];
 },stream);
 // Each filament has a slightly different release velocity and impact point.
 grid(root,94,35,(u,a)=>{
  const s=2*u-1,flute=.085*sin(19*u)+.07*sin(63*u)+.034*cos(106*u);
  return [streamX(lip)+s*breadth(lip)*(1-.135*a)+.13*a*sin(u*13),
   level(lip)-drop*a*a-.18*a,lip+2.27*a+flute*a*2.2];
 },sheet).renderOrder=2;
 // Side channels fan over two lower steps on the outcrop.
 for(const [x,z,h,w] of [[2.55,23.1,2.52,.68],[-2.28,23.05,3.74,.42]]){
  grid(root,16,19,(u,a)=>[x+(u-.5)*w*(1.+.62*a),level(lip)-h*a*a,z+1.5*a],sheet).renderOrder=2;
  const shelfY=level(lip)-h;
  rocks.add(x,shelfY-.79,z+1.16,1.36,1.88,2.7);
  const side=Math.sign(x);
  grid(root,36,12,(u,f)=>{
   const r=1.08+.14*sin(5*u*TAU)+f*.21;
   const y=lerp(shelfY+.08,base-.69,f);
   return [x+.93*side+r*cos(u*TAU)*1.46,y,z+.91+r*sin(u*TAU)*1.29,new T.Color(0x605149)];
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
  rocks.add(x,base-1.56,z,2.65,2.48,2.83);
 }
 // An irregular talus taper anchors the lower pool to the main cliff.
 for(let i=0;i<49;i++){
  const y=random(),z=lerp(27.1,12,y),x=(random()-.5)*(9.7-5.1*y);
  rocks.add(x,base-2.17-3.26*y,z,3.41,3,4.6);
 }
 const resume=state;mist(root);state=resume;
}
function mist(root){
 const n=280,mat=new T.ShaderMaterial({
  uniforms:{uTime:vel,uDark:twilight},transparent:true,side:T.DoubleSide,depthWrite:false,
  vertexShader:`
   uniform float uTime;varying vec2 point;varying float density;
   void main(){
     vec3 seeds=instanceMatrix[3].xyz;
     float swirl=fract(seeds.z*7.17)-.39;
     float age=fract(seeds.z+uTime*(.67+.49*seeds.y));
     vec3 p=vec3(seeds.x, ${base.toFixed(3)}+.07, ${landing.toFixed(3)}-.07);
     p.y+=age*(2.+seeds.y*4.1)-age*age*4.8;
     p.z+=age*(1.6+swirl*2.);
     p.x+=swirl*age;
     point=uv*2.-1.;
     vec4 eye=modelViewMatrix*vec4(p,1.);
     bool mist=seeds.y<.21;
     float size=mist?.43+age*1.56:.037+.031*swirl;
     eye.xy+=point*size;
     gl_Position=projectionMatrix*eye;
     density=sin(age*3.14159)*(mist?.135:.93);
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

// Draw leaf clusters once, then batch the crowns in several directions around
// real branching trunks. The open edges let sunlight through the canopy.
function leafTexture(){
 const c=document.createElement('canvas');c.width=c.height=256;
 const ctx=c.getContext('2d');
 for(let i=0;i<118;i++){
  const theta=i*2.4,r=107*sqrt(random());
  const x=128+r*cos(theta),y=128+r*sin(theta);
  const tone=68+random()*99+.59*(256-y);
  for(let j=0;j<26;j++){
   const a=random()*TAU,f=random()*23;
   const shade=Math.floor(tone+random()*115-45);
   ctx.fillStyle='rgb('+[shade,shade,shade].join()+')';
   ctx.beginPath();ctx.ellipse(x+f*cos(a),y+f*sin(a),2.44+random()*3.17,1.62+random()*1.68,a,0,TAU);ctx.fill();
  }
 }
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
 return tex;
}
function plants(root,rocks){
 const leaves=[],trunks=[],o=new T.Object3D();
 const trees=[0x94bf35,0x75a01f,0x599432,0x559743,0xadd539,0x82b12b,0x528633,0xb6d23a];
 function commit(list,geo,material){
  const mesh=new T.InstancedMesh(geo,material,list.length);
  list.forEach(([matrix,c],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,c)});
  root.add(mesh);mesh.castShadow=true;mesh.receiveShadow=list!==leaves;
 }
 function crown(x,y,z,w,h,color,n=3){
  const off=random()*PI,c=new T.Color(color);
  for(let i=0;i<n;i++){
   o.rotation.set(0,off+i*PI/n,0);o.rotateX(-.21-random()*.77);
   o.position.set(x,y,z);o.scale.set(w,h,1);o.updateMatrix();
   leaves.push([o.matrix.clone(),c]);
  }
 }
 function limb(a,b,w){
  const axis=b.clone().sub(a);o.position.copy(a).lerp(b,.5);
  o.scale.set(w,axis.length(),w);o.quaternion.setFromUnitVectors(v(0,1,0),axis.normalize());o.updateMatrix();
  trunks.push([o.matrix.clone(),new T.Color(0x614327)]);
 }
 function tree(x,z,h,col=choose(trees)){
  const y=elevation(x,z)-.15,base=v(x,y,z);
  const stem=base.clone().add(v(h*(random()-.5)*.08,h*.63,0));
  limb(base,stem,h*.084);contact(x,z,h*.53,h*.42,.75);
  for(let i=0;i<5;i++){
   const a=i*2.41+x,r=i===4?0:h*(.13+.115*random());
   const p=stem.clone().add(v(r*sin(a),h*(i===4?.22:random()*.17-.05),r*cos(a)));
   if(i!==4)limb(base.clone().lerp(stem,.55),p,h*.036);
   const size=(.46+random()*.31)*h;
   crown(p.x,p.y,p.z,size,size*.94,new T.Color(col).multiplyScalar(i===4?1.48:.66+random()*.55));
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
  tree(x,z,h,random()<.061?choose([0xff4b29,0xfc6c17,0xffa022]):choose(trees));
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
  crown(x,y,z,size*1.12,size*1.5,choose(trees),2);
 }
 for(let i=0;i<245;i++){
  const k=choose([-1,1]),f=random(),w=.55+random()*.93;
  crown(k*(3.6+random()*4.35),-1.06-8.56*f,22.21+3.67*f,w*1.27,w,choose(trees),2);
 }
 for(let i=0;i<150;i++){
  const k=choose([-1,1]),t=random(),w=.44+random()*1.5;
  const x=k*(3.69+random()*3.69),z=21.8+t*4.62,y=-1.83-7*t;
  rocks.add(x,y,z,w,w*1.1,w);
  if(i%2)crown(x,y+.45*w,z,1.05*w,w*.81,choose(trees),3);
 }
 for(const [x,z] of Object.values(stops))contact(x,z,6.5,4.8,.81);
 // Low bushes hug the outcrop and soften the contact with the water.
 for(let i=0;i<88;i++){
  const side=choose([-1,1]),f=random(),x=side*(3.8+random()*2);
  const y=-2.1-f*6.54,z=22.8+f*3.01;
  for(let k=0;k<4;k++)crown(x+random()*.63,y+random()*.53,z,.6,.56,choose(trees),2);
 }
 const mat=new T.MeshLambertMaterial({map:leafTexture(),side:T.DoubleSide,alphaTest:.29});
 // Soft, upward-weighted lighting models light transmitted through thin leaves.
 mat.onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',`
    #include <normal_fragment_begin>
    normal=normalize(.52*normal+vec3(viewMatrix*vec4(0.,.91,.26,0.)));
  `);
 };
 commit(leaves,new T.PlaneGeometry(),mat);
 commit(trunks,new T.CylinderGeometry(.33,.58,1,6),new T.MeshLambertMaterial());
 ao.needsUpdate=true;
}
export function buildLand(root){
 relief(root);aqueduct(root);
 const rocks=boulders(root);
 cascade(root,rocks);plants(root,rocks);rocks.finish();
}
export function animateLand(seconds,dark){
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
