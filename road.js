// Closed Catmull-Rom road, resampled by distance so the jeep travels at a steady pace.
const knots=[[0,-8],[-8,-7],[-16,-6],[-23,-5],[-26,0],[-24,6],[-19,11],[-10,12],[0,15],[9,15],[17,11.5],[23,7],[26,0],[23,-5],[17,-9],[10,-10],[5,-8.6]];
export const wrap=n=>n-Math.floor(n), clamp=n=>Math.max(0,Math.min(1,n)), smooth=t=>t*t*(3-2*t);
function sample(t) {
 const k=t*knots.length, i=Math.floor(k),v=k-i;
 return [0,1].map(j=>{
  const [a,b,c,d]=[-1,0,1,2].map(o=>knots[(i+o+knots.length)%knots.length][j]);
  return b+.5*v*((c-a)+v*(2*a-5*b+4*c-d+v*(3*(b-c)+d-a)));
 });
}
const raw=[sample(0)],lengths=[0],N=1400;
for(let i=1;i<=N;i++){
 const p=sample(i/N),a=raw[i-1];raw.push(p);
 lengths.push(lengths[i-1]+Math.hypot(p[0]-a[0],p[1]-a[1]));
}
export const length=lengths[N];
function at(t){
 const d=wrap(t)*length;
 let l=0,r=N;
 while(l+1<r){const m=(l+r)>>1;if(lengths[m]>d)r=m;else l=m;}
 const f=(d-lengths[l])/(lengths[r]-lengths[l]);
 return [0,1].map(i=>raw[l][i]*(1-f)+raw[r][i]*f);
}
export function road(t,offset=0){
 const [x,z]=at(t),[a,b]=at(t+.0003),[c,d]=at(t-.0003);
 const yaw=Math.atan2(c-a,d-b);
 return {x:x+offset*Math.cos(yaw),z:z-offset*Math.sin(yaw),yaw};
}
export const stops={
 campus:[0,-16,'IIT Kharagpur'],rock:[-16,-11.8,'Geology centre'],blast:[-18,-.4,'Blast research'],ore:[-7.3,-.7,'Processing plant'],
 view:[0,20,'Overlook'],olist:[7.5,6.9,'Data lab'],path:[18,3.1,'Algorithm lab'],tutor:[16,-3.8,'Software studio'],office:[11,-15,'Experience']
};
for(const [id,p] of Object.entries(stops)){
 const [x,z]=p;let best=Infinity,t=0;
 raw.forEach(([u,v],i)=>{const dist=(u-x)**2+(v-z)**2;if(dist<best){best=dist;t=lengths[i]/length;}});
 p.push(t,id==='campus'||id==='rock'||id==='office'||id==='view'?-1:1);
}
export function mapPath(t0=0,dist=1){
 return Array.from({length:101},(_,i)=>{const {x,z}=road(t0+i*dist/100);return (i?'L':'M')+x.toFixed(2)+' '+z.toFixed(2)}).join('');
}
