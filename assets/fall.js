'use strict';
// A 17-node position based ragdoll. The solver runs in world space with a fixed step.
// The neck, pelvis and shoulders are braced. Hands and feet can swing on impact.
const links=[[0,1],[1,2],[2,3],[3,4],[0,2],[1,3],[2,4],[0,5],[0,11],[5,11],[5,1],[11,1],[2,8],[2,14],[8,14],[3,8],[3,14],[1,8],[1,14],[5,14],[11,8]];
const radii=[.128,.104,.133,.071,.128,.09,.062,.066,.071,.046,.054,.09,.062,.066,.071,.046,.054];
const groundAt=(x,z,u=0)=>u?.008:((typeof isMountainKing==='function'&&isMountainKing())||(typeof isNorway==='function'&&isNorway()))?terrainY(x,z):(insideRoom(x,z)?.065:bedY(x,z));
const fixedStep=1/80;
function clearRag(f){
 f.rag=null;f.shadow.position.x=f.shadow.position.z=0;
}
function startRag(a,f){
 if(f.rag)return;
 animate(a,f);f.root.updateMatrixWorld(true);
 let n=f.r.map(b=>b.getWorldPosition(V()));
 let ix=a.impulseX, iz=a.impulseZ;
 if(ix==null&&iz==null){ix=a.vx||0; iz=a.vz||0;}
 if(Math.hypot(ix||0,iz||0)<0.08){
  const yaw=a.facing??a.yaw??0;
  // no stored hit: inherit facing only as a tiny drift, never a forced face-down pitch
  ix=Math.sin(yaw)*0.12+ran(-.18,.18);
  iz=-Math.cos(yaw)*0.12+ran(-.18,.18);
 }
 const impulse=V(ix||0,0,iz||0);
 const hitHigh=(a.lastRegion===0||a.lastRegion===1||a.lastRegion===4);
 const hitLeg=(a.lastRegion===3||a.lastRegion===4&&false);
 let prev=n.map((x,i)=>{
  // v0.20: Never impart upward velocity on death — collapse naturally downward under gravity with real weight
  const upper=i<=4||i===8||i===9||i===10||i===14||i===15||i===16;
  const legs=i===5||i===6||i===7||i===11||i===12||i===13;
  let scale=upper?(hitHigh?1.05:0.72):legs?(a.lastRegion===3?0.35:0.55):0.6;
  let v=V(ran(-.16,.16),ran(-.36,-.04),ran(-.16,.16)).addScaledVector(impulse,scale);
  if(a.lastRegion===3&&legs)v.y-=0.15;
  v.y=min(0,v.y);
  return x.clone().addScaledVector(v,-fixedStep)
 });
 let edges=[];
 function constrain(i,j,k=1,minimum=false){
  const L=boneScale(i,j)*f.root.scale.x*k;
  edges.push({i,j,L,minimum})
 }
 for(let [i,j] of links)constrain(i,j);
 for(let i of [5,8,11,14]){
  {
   constrain(i,i+1);constrain(i,i+2,i===5||i===11?.72:.51,true);
   constrain(i+1,i<8||i===11?1:3,.52,true)
  }
  constrain(i+1,i+2)
 }
 // Keep the shins, knees and elbows clear of the trunk while allowing a curl.
 for(let i of [5,11]){

  constrain(i+1,3,.78,true);
  constrain(i+2,1,.77,true);
  constrain(i+2,4,i===5?.78:.86,true);
  constrain(i+1,4,.78,true);
 }
 for(let i of [8,14]){

  constrain(i+1,2,.56,true);constrain(i+1,4,.64,true);
  constrain(i+2,4,.34,true);constrain(i+2,1,.49,true)
 }
 constrain(6,12,.66,true);
 // v0.22: Extra anti-self-intersection minimum clearances for ragdoll limbs
 constrain(7,13,.52,true);constrain(9,15,.58,true);constrain(10,16,.38,true);
 constrain(9,0,.62,true);constrain(15,0,.62,true);constrain(10,2,.55,true);constrain(16,2,.55,true);
 f.rag={n,prev,edges,age:0,sum:0,thump:false};
 updateRagMask(f);contactsNear(f.rag,a.under);
 f.gun.visible=false
}
const contactLinks=[[0,1,.115],[1,2,.121],[2,3,.086],[2,8,.094],[2,14,.094],[5,6,.081],[6,7,.065],[11,12,.081],[12,13,.065],[8,9,.054],[9,10,.049],[14,15,.054],[15,16,.049]];
// Project penetration out of the closest face. The entry face wins for thin walls.
function displace(v,b,r,last){
 if(v.x<=b.l-r||v.x>=b.r+r||v.z<=b.n-r||v.z>=b.s+r||v.y>=b.top+r||v.y<=b.base-r)return false;
 const xp=b.r+r-v.x,xm=v.x-b.l+r,yp=b.top+r-v.y,ym=v.y-b.base+r,zp=b.s+r-v.z,zm=v.z-b.n+r;
 const out=last&&last.x<=b.l-r?xm:last&&last.x>=b.r+r?xp:last&&last.y>=b.top+r?yp:last&&last.y<=b.base-r?ym:last&&last.z<=b.n-r?zm:last&&last.z>=b.s+r?zp:min(xp,xm,yp,ym,zp,zm);
 if(out===xp)v.x+=xp;else if(out===xm)v.x-=xm;
 else if(out===yp)v.y+=yp;else if(out===ym)v.y-=ym;
 else if(out===zp)v.z+=zp;else v.z-=zm;
 return true
}
function ragAirborne(a,rag){
 let hi=-1e9;
 for(let i=0;i<rag.n.length;i++){
  if(rag.omit&&rag.omit.has(i))continue;
  const q=rag.n[i];
  if(!Number.isFinite(q.x)||!Number.isFinite(q.y)||!Number.isFinite(q.z))return true;
  const fl=(a.under&&!rag.preview?SEWER_Y:0)+(rag.preview?0:levelAt(q.x,q.z,q.y,a.under||0));
  hi=max(hi,q.y-fl);
 }
 return hi>0.08+0.16;
}
function ragStep(a,f){
 const rag=f.rag;
 // hotfix: never freeze a ragdoll that is still above the ground (grenade blasts)
 if(rag.age>4){
  if(!ragAirborne(a,rag))return;
  rag.age=3.2;rag.quiet=0;
 }
 const {n,prev,edges}=rag;
 rag.sum+=dt;
 const diff=V(),tmp=V(),mid=V(),prior=V(),before=V(),touch=new Uint8Array(n.length);
 while(rag.sum>=fixedStep){
  rag.sum-=fixedStep;rag.age+=fixedStep;
  if(!rag.preview&&dist(n[0],rag.zone)>1.18)contactsNear(rag,a.under);
  const walls=rag.walls;
  touch.fill(0);
  for(let i=0;i<n.length;i++){
   if(rag.omit.has(i)){n[i].copy(n[i===11||i===5?0:i-1]);prev[i].copy(n[i]);continue}
   let q=n[i],last=prev[i];
   tmp.subVectors(q,last).multiplyScalar(.992);
   if(!Number.isFinite(tmp.x)||!Number.isFinite(tmp.y)||!Number.isFinite(tmp.z))tmp.set(0,0,0);
   tmp.clampLength(0,14*fixedStep);
   last.copy(q);q.add(tmp);q.y-=9.81*fixedStep*fixedStep;
   if(!Number.isFinite(q.x)||!Number.isFinite(q.y)||!Number.isFinite(q.z)){q.copy(last);if(!Number.isFinite(q.y))q.set(a.x,(a.y||0)+.3,a.z);}
  }
  for(let step=0;step<8;step++){
   for(let {i,j,L,minimum} of edges){
    diff.subVectors(n[i],n[j]);let d=diff.length();
    if(d<1e-5||minimum&&d>L)continue;
    diff.multiplyScalar(.5*(1-L/d));n[i].sub(diff);n[j].add(diff)
   }
   // Intermediate samples prevent straddling railings, door frames or slab edges.
   if(walls.length&&step%2)for(const [i,j,r] of contactLinks){
    if(rag.omit.has(j))continue;
    for(let k=1;k<=3;k++){
     const t=.25*k;
     mid.lerpVectors(n[i],n[j],t);before.copy(mid);prior.lerpVectors(prev[i],prev[j],t);
     for(const b of walls)displace(mid,b,r,prior);
     if(!before.equals(mid)){
      diff.subVectors(mid,before).clampLength(0,.062);
      n[i].addScaledVector(diff,1-t);n[j].addScaledVector(diff,t);
      prev[i].addScaledVector(diff,1-t);prev[j].addScaledVector(diff,t)
     }
    }
   }
   for(let i=0;i<n.length;i++){
    if(rag.omit.has(i))continue;
    const q=n[i],r=radii[i],last=prev[i];
    const base=(a.under&&!rag.preview?SEWER_Y:0)+(rag.preview?0:groundAt(q.x,q.z,a.under))+r;
    before.copy(q);
    const _mkR=typeof isMountainKing==='function'&&isMountainKing();
    if(_mkR){q.x=clamp(q.x,-55.8+r,55.8-r);q.z=clamp(q.z,-71.8+r,71.8-r);}
    else if(a.under){q.x=clamp(q.x,-25.3+r,25.3-r);q.z=clamp(q.z,-41.8+r,41.8-r);}
    else{q.x=clamp(q.x,-36.6+r,36.6-r);q.z=clamp(q.z,-83.8+r,83.8-r);}
    for(const b of walls)displace(q,b,r,last);
    q.y=max(base,q.y);
    if(q.x!==before.x)last.x=q.x;
    if(q.z!==before.z)last.z=q.z;
    if(q.y!==before.y){
     last.y=q.y;
     if(q.y>before.y){
      last.x=mix(last.x,q.x,.36);last.z=mix(last.z,q.z,.36);
      touch[i]=1;
      if(!rag.preview&&!rag.thump&&i<3){
       sound('hit1',.48/max(1,dist(a,p)*.33),a,.67);rag.thump=true;
       if(a.holes?.length)feedPool(q.x,q.z,a.under||0,1.14,q.y)
      }
     }
    }
   }
  }
  // Dissipate impact energy once per integration step, independent of iteration count.
  let peak=0;
  for(let i=0;i<n.length;i++){
   if(rag.omit.has(i))continue;
   const v=diff.subVectors(n[i],prev[i]);
   if(touch[i]){v.y=0;v.multiplyScalar(.58)}
   else if(rag.thump)v.multiplyScalar(.941);
   if(rag.thump&&v.y>0)v.y*=.71;
   peak=max(peak,v.lengthSq());prev[i].copy(n[i]).sub(v)
  }
  rag.quiet=peak<.0000025&&touch.some(Boolean)?(rag.quiet||0)+1:0;
  if(rag.quiet>21&&!ragAirborne(a,rag)){for(let i=0;i<n.length;i++)prev[i].copy(n[i]);rag.age=4.01;rag.sum=0;return}
  if(rag.quiet>21)rag.quiet=0;
 }
}
function applyRag(a,f){
 const {r,rag}=f;
 let inv=f.root.matrixWorld.clone().invert();
 for(let i=0;i<r.length;i++)r[i].position.copy(rag.n[i]).applyMatrix4(inv);
 const up=delta(r[3].position,r[0].position).normalize();
 let right=delta(r[14].position,r[8].position).normalize();
 let back=right.clone().cross(up).normalize();right=up.clone().cross(back);
 let basis=new T.Matrix4().makeBasis(right,up,back);
 for(let i=0;i<5;i++)r[i].quaternion.setFromRotationMatrix(basis);
 let droop=poseDir(up,delta(r[4].position,r[3].position));
 r[3].quaternion.premultiply(droop);r[4].quaternion.copy(r[3].quaternion);r[4].rotateY(.24);
 for(let i of [5,8,11,14]){
  if(rag.omit.has(i+2)){
   aimLimb(r,i,i+1);r[i+1].quaternion.copy(r[i].quaternion);r[i+2].quaternion.copy(r[i].quaternion);
   follow(r,i+2,i+1);continue
  }
  else {
   const q=r[legChain(i)?0:2].quaternion,originalMid=r[i+1].position.clone(),originalEnd=r[i+2].position.clone();
   projectLimb(i,r[i].position,r[i+2].position,hingePole(i,q),q,r[i+1].position,r[i+2].position);
   // Never re-project the rendered limb through a contact solved above.
   const blocked=(b,c,rad)=>{
    const t=V();
    for(let k=1;k<=4;k++){
     t.lerpVectors(b,c,k/4).applyMatrix4(f.root.matrixWorld);
     if(t.y<(rag.preview?0:groundAt(t.x,t.z,a.under))+rad-.004||rag.walls.some(w=>displace(t,w,rad)))return true
    }
   };
   if(blocked(r[i].position,r[i+1].position,radii[i+1])||blocked(r[i+1].position,r[i+2].position,radii[i+2])){
    r[i+1].position.copy(originalMid);r[i+2].position.copy(originalEnd)
   }
   aimLimb(r,i,i+1)
  }
  aimLimb(r,i+1,i+2);
  r[i+2].quaternion.copy(r[i+1].quaternion)
 }
 if(typeof enforceAnatomicalLimits==='function')enforceAnatomicalLimits(r,f,true);
 f.gun.visible=false;f.shadow.position.x=r[0].position.x;f.shadow.position.z=r[0].position.z;
}

// Fluid on the ground is a set of small local fields. Neighbor exchange conserves
// the volume of each field. Roughness, terrain height and continuous drops control spread.
const droplets=[],runs=[],pools=[],poolN=40,poolSide=2.1;
let wallInk,sprayTex,dropsMesh=[],poolTime=0;
function addMark(spot,v,field=null){
 marks.push({spot,v,field});
 if(marks.length<=62)return;
 let index=marks.findIndex(m=>m&&m.spot&&typeof m.spot.removeFromParent==='function'&&(!m.field||m.field.age>12));
 if(index<0)index=marks.findIndex(m=>!m.field||m.field.age>12);
 let old=marks.splice(max(0,index),1)[0];
 if(old?.spot){
  if(typeof old.spot.removeFromParent==='function')detachObj(old.spot);
  if(old.spot.material&&typeof old.spot.material.dispose==='function')old.spot.material.dispose();
 }
 if(old?.field){
  const pi=pools.indexOf(old.field);if(!old.field.sleep&&pi>=0)pools.splice(pi,1);
  if(old.field.tex&&typeof old.field.tex.dispose==='function')old.field.tex.dispose();
  if(old.spot?.geometry&&typeof old.spot.geometry.dispose==='function')old.spot.geometry.dispose()
 }
}
function stain(x,z,size,u=0,isPool=false,y=0){
 if(prefs.less)return;
 if(isPool){feedPool(x,z,u,size,y);return}
 if(!sprayTex)sprayTex=canvasTex(128,128,c=>{
  c.fillStyle='#fff';
  for(let i=0;i<72;i++){
   let t=ran(0,TAU),d=rand()**1.4*57;
   c.beginPath();c.arc(64+cos(t)*d,64+sin(t)*d,max(.9,18-d*.61)*ran(.27,1.3),0,TAU);c.fill()
  }
 });
 if(typeof addPersistentBlood==='function'){
  addPersistentBlood(x,levelAt(x,z,y,u)+.013,z,size,u);
  if(marks.length<400)marks.push({spot:{visible:true},v:[x,z,size,u,false,y],field:null});
 }else{
  let m=decal(u?cellar:city,x,levelAt(x,z,y,u)+.013,z,size,size*.74,0x4a0608,.94,sprayTex);
  m.rotation.z=ran(0,TAU);addMark(m,[x,z,size,u,false,y])
 }
}
function feedPool(x,z,u,amount,y=0){
 if(prefs.less)return;
 if(typeof feedBloodPuddle==='function'){feedBloodPuddle(x,z,u,clamp(amount||0.06,0.02,0.45),y,null);return;}
 const sz=clamp((amount||.12)*.26,.065,.18);
 stain(x+ran(-.03,.03),z+ran(-.03,.03),sz,u,false,y);
 return;
 const n=poolN;
 let g=pools.find(t=>t.u===u&&abs(t.y-y)<1&&hypot(t.x-x,t.z-z)<.56);
 if(!g){
  if(pools.length>=18){
   let old=pools.shift();
   if(old)old.sleep=true
  }
  let tex=new T.DataTexture(new Uint8Array(4*n*n),n,n);
  tex.magFilter=tex.minFilter=T.LinearFilter;tex.needsUpdate=true;
  const mesh=new T.PlaneGeometry(poolSide,poolSide,n-1,n-1),a=mesh.attributes.position;
  const v=[x,z,0,u,true,y];
  g={x,z,y,u,v,tex,depth:new Float32Array(n*n),bed:new Float32Array(n*n),flux:new Float32Array(n*n),age:0};
  for(let i=0;i<a.count;i++){
   let h=levelAt(x+a.getX(i),z-a.getY(i),y,u);
   a.setZ(i,h+.018);g.bed[i]=h*.13+ran(0,.0027);
  }
  mesh.computeVertexNormals();
  let mat=new T.MeshPhongMaterial({map:tex,color:0x4a0608,specular:0x241214,shininess:78,transparent:true,opacity:.92,alphaTest:.12,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4});
  let spot=new T.Mesh(mesh,mat);spot.rotation.x=-PI/2;spot.position.set(x,0,z);(u?cellar:city).add(spot);
  pools.push(g);addMark(spot,v,g)
 }
 const ix=Math.round((.5+(x-g.x)/poolSide)*(n-1)),iz=Math.round((.5-(z-g.z)/poolSide)*(n-1));
 g.depth[ix+n*iz]+=amount*.29;g.v[2]=min(4.5,g.v[2]+amount);g.age=0
}
function flow(g){
 const {depth:h,bed,flux,tex}=g,n=poolN;
 function pass(i,j){
  let slope=(h[i]+bed[i])-(h[j]+bed[j]);
  const transfer=clamp(slope*.19,-.23*h[j],.23*h[i]);
  flux[i]-=transfer;flux[j]+=transfer
 }
 for(let step=0;step<2;step++){
  flux.fill(0);
  for(let i=0;i<h.length;i++){
   if(i%n!==n-1)pass(i,i+1);
   if(i<h.length-n)pass(i,i+n)
  }
  for(let i=0;i<h.length;i++)h[i]+=flux[i]
 }
 let data=tex.image.data;
 for(let i=0;i<h.length;i++){
  let k=i*4;
  data[k]=data[k+1]=data[k+2]=186-74*clamp(h[i]*151);
  const x=(i%n)/(n-1)*2-1,z=Math.floor(i/n)/(n-1)*2-1;
  const radius=hypot(x,z)+.043*sin(13*x+5*z)+.031*cos(16*z-4*x)+.018*sin(35*x-21*z);
  const fade=clamp((.89-radius)*8)*clamp((.96-max(abs(x),abs(z)))*10);
  data[k+3]=Math.round(255*clamp((h[i]-.00017)*1340)*fade)
 }
 tex.needsUpdate=true
}
function wallTrace(drop,pos){
 const {u,velocity}=drop;
 let best=.065,n=V();
 for(let b of solids[u]){
  if(pos.x<b.l-.03||pos.x>b.r+.03||pos.y<b.base-.03||pos.y>b.top+.03||pos.z<b.n-.03||pos.z>b.s+.03)continue;
  for(let [d,x,y,z] of [[pos.x-b.l,-1,0,0],[pos.x-b.r,1,0,0],[pos.z-b.n,0,0,-1],[pos.z-b.s,0,0,1],[pos.y-b.top,0,1,0],[pos.y-b.base,0,-1,0]]){
   if(abs(d)<best){best=abs(d);n.set(x,y,z)}
  }
 }
 if(!n.lengthSq())return;
 if(!sprayTex)stain(pos.x,pos.z,.07,u);
 let s=clamp(velocity.length()*.042,.055,.22);
 let spot=decal(u?cellar:city,0,0,0,s,s,0x4a0608,.92,sprayTex);
 spot.position.copy(pos).addScaledVector(n,.01);
 spot.quaternion.copy(poseDir(ez,n));
 if(!wallInk)wallInk=canvasTex(64,256,c=>{
  for(let j=0;j<256;j++){
   const x=28+5*sin(j*.036)+2*cos(j*.16)+ran(-1.1,1.1);
   c.fillStyle='rgba(255,255,255,.55)';c.fillRect(x-8,j,18+ran(-4,3),1);
   c.fillStyle='#fff';c.fillRect(x-4,j,8,1);
  }
 });
 if(!wallInk.userDataMat)wallInk.userDataMat=new T.MeshBasicMaterial({color:0x320305,map:wallInk,transparent:true,opacity:.88,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4});
 const streak=new T.Mesh(quad,wallInk.userDataMat);
 spot.add(streak);streak.scale.set(.104,0,1);
 const floor=levelAt(pos.x,pos.z,pos.y,u);
 runs.push({spot,streak,t:0,u,px:pos.x,pz:pos.z,floor,pooled:false,limit:n.y?0:max(0,pos.y-floor)});
 if(runs.length>128){
  let m=runs.shift();
  if(typeof commitPersistentWallBlood==='function')commitPersistentWallBlood(m.spot,m.streak,m.u);
  detachObj(m.spot);m.spot.material.dispose();
 }
}
function dropAt(pos,u,hard,drip=false,arterial=false){
 // v0.14: leftover callers only drop fine vertical drops, never giant chunks
 if(prefs.less||!pos)return;
 if(typeof spawnBloodDrip==='function')spawnBloodDrip(pos,u,arterial?1.5:.5,!!arterial&&!drip);
}
function bloodBurst(pos,u,count=36,arterial=true){
 if(prefs.less||!pos)return;
 if(typeof bloodStreamBurst==='function')bloodStreamBurst(pos,u,min(22,Math.ceil(count*.55)),arterial);
}
function wound(a,i,hard,exact=null){
 let f=a===p?player:a.model;
 let side=rand()<.5?1:-1;
 if(!a.holes)a.holes=[];
 const baseG=f.baseGeo||(f.hero?mainSuit:skinGeo),G=baseG.attributes;
 if(exact){const _mh={...exact,r:exact.deep?(exact.open?.091:.061):hard?.038:.024,time:now};a.holes.unshift(_mh);if(typeof recordMicroZoneHit==='function')recordMicroZoneHit(a,_mh,exact.deep?48:hard?30:18);}
 else if(i!==0){
  let near=[],x=[0,ran(-.07,.07),ran(-.075,.075),side*.255,side*.13][i],y=[1.49,ran(1.132,1.255),ran(.968,1.099),1.187,ran(.41,.725)][i];
  for(let sign of [1,-1]){
   let score=1e3,id=0;
   for(let j=0;j<G.position.count;j++){
    if(f.loss&&(cutRegions(baseG,f.hero)[j]&f.loss))continue;
    const dx=G.position.getX(j)-x,dy=G.position.getY(j)-y,dz=G.position.getZ(j)-sign*(i<=2?.14:.093);
    const d=dx*dx+dy*dy+dz*dz*.43;
    if(d<score){score=d;id=j}
   }
   const q=V().fromBufferAttribute(G.position,id);
   const _rawB=G.skinIndex.getX(id),_drvB=(typeof driverBoneOf==='function')?driverBoneOf(f,baseG,_rawB):(f.hero?mh.driver[_rawB]:_rawB);
   near.push({time:now,x:q.x,y:q.y,z:q.z,r:a.trauma?.119:hard?.063:ran(.034,.047),bone:_drvB})
  }
  a.holes.unshift(...near);if(typeof recordMicroZoneHit==='function')for(const _nm of near)recordMicroZoneHit(a,_nm,hard?32:20)
 }else{
  const _hfSpots=[
   [-.038,.055,-.096],[.036,.058,-.095],[.0,.068,-.098],[-.052,.024,-.091],[.052,.022,-.091],
   [.0,.012,-.106],[-.046,-.018,-.094],[.046,-.016,-.094],[-.068,.032,-.064],[.068,.032,-.064],
   [-.034,-.054,-.086],[.034,-.054,-.086],[.0,-.072,-.088],[.0,-.032,-.098],[-.042,.084,-.062],[.042,.084,-.062]
  ];
  const idx=(a._headWoundIdx=(a._headWoundIdx||0)+1)-1;
  const sp=_hfSpots[idx%_hfSpots.length];
  const faceLocal=[sp[0]+ran(-.006,.006),sp[1]+ran(-.006,.006),sp[2]];
  const nVec=V(faceLocal[0],faceLocal[1]*.4,faceLocal[2]).normalize();
  a.holes.unshift({x:faceLocal[0],y:1.50+faceLocal[1],z:faceLocal[2],r:hard?.036:.026,bone:4,headHit:true,face:faceLocal,faceN:nVec.toArray(),time:now});
 }
 // Minimal mode suppresses rendering only, never the damage history.
 if(prefs.less)return;
 if(a.holes[0]?.deep)fragmentTissue(a,f,a.holes[0]);
 f.root.updateMatrixWorld(true);
 let center=bleedPos(a,f);
 if(!center||center.distanceTo(facePoint(a))>2)center=facePoint(a,.92);
 const h0=a.holes?.[0],isSer=!!(h0&&(h0.deep||h0.open||h0.evisc||h0.fractured||h0.edge));
 const burstN=isSer?(h0.open||h0.edge?18:13):(hard?8:4);
 if(typeof bloodStreamBurst==='function')bloodStreamBurst(center,a.under||0,burstN,isSer);
 f.drip=0
}
function bleedPos(a,f){
 if(!a||!f)return null;
 let h=a.holes?.[0];if(!h)return null;
 if(typeof woundWorldPos==='function')return woundWorldPos(a,f,h);
 const bIdx=clamp(h.bone??0,0,(f.r?.length||1)-1);
 if(h.edge){
  const cap=f.caps?.find(m=>m.userData?.region===h.edge);
  if(cap?.localToWorld&&cap.geometry?.attributes?.position){
   const center=V().fromBufferAttribute(cap.geometry.attributes.position,2);
   if(center.lengthSq()>.0001)return cap.localToWorld(center)
  }
  return f.r?.[bIdx]?.getWorldPosition?f.r[bIdx].getWorldPosition(V()):null
 }
 if(h.face&&f.head?.localToWorld)return f.head.localToWorld(V(...h.face));
 if(h.ids&&h.weights){
  const s=h.uv?f.head?.userData?.face?.mesh:f.skin;
  if(s?.getVertexPosition&&s.localToWorld){
   const q=V();for(let j=0;j<3;j++)q.addScaledVector(s.getVertexPosition(h.ids[j],V()),h.weights[j]);
   return s.localToWorld(q)
  }
 }
 if(f.rag?.n?.[bIdx])return f.rag.n[bIdx].clone().add(V(0,.04,0));
 if(f.r?.[bIdx]?.localToWorld&&rest?.[bIdx])return f.r[bIdx].localToWorld(V(h.x||0,h.y??rest[bIdx].y,h.z||0).sub(rest[bIdx]));
 return V(a.x||0,(a.y||0)+.9,a.z||0)
}
function physicsTick(){
 partTick();
 const _cl=typeof clones!=='undefined'?clones:[];
 for(let a of [p,...enemy,..._cl]){
  let f=a===p?player:a.model;
  if((a.hp<=0||(a===p&&p.out))&&!a.captive){
   if(!f.rag)startRag(a,f);
   if(f.rag.age<=4||ragAirborne(a,f.rag)){ragStep(a,f);syncBodyPosition(a,f.rag)}
  }
 }
 if(typeof tickBloodStreams==='function'){try{tickBloodStreams();}catch(e){console.error('[blood]',e);}}
 const counts=[0,0];
 for(let i=droplets.length-1;i>=0;i--){
  let d=droplets[i],{pos,velocity:v,u,scale}=d;
  let next=pos.clone().addScaledVector(v,dt);
  v.y-=dt*9.81;v.multiplyScalar(1-.42*dt);d.t-=dt;
  let base=levelAt(next.x,next.z,pos.y,u),t=trace(pos,next,u);
  if(prefs.less||d.t<=0||t<1||next.y<=base){
   if(!prefs.less){
    let contact=pos.lerp(next,t);
    if(t<1&&contact.y>base+.022)wallTrace(d,contact);
    else if(d.arterial){
     stain(contact.x,contact.z,scale*ran(14,32),u,false,base);
     feedPool(contact.x,contact.z,u,.16,base)
    }else if(d.drip)feedPool(contact.x,contact.z,u,.085,base);
    else stain(contact.x,contact.z,scale*ran(7,20),u,false,base)
   }
   droplets.splice(i,1);continue
  }
  pos.copy(next);
  if(!dropsMesh[u]){
   let m=new T.InstancedMesh(ball,new T.MeshPhongMaterial({color:0x5e080b,shininess:72,specular:0x4a2224}),320);
   m.frustumCulled=false;(u?cellar:city).add(m);dropsMesh[u]=m
  }
  mat4.compose(pos,poseDir(ey,v),V(scale,scale*clamp(v.length()*.86,1,6),scale));
  if(counts[u]<320)dropsMesh[u].setMatrixAt(counts[u]++,mat4)
 }
 dropsMesh.forEach((m,u)=>{m.count=counts[u];m.instanceMatrix.needsUpdate=true});
 for(let o of runs){
  o.spot.visible=!prefs.less;
  o.t=min(o.limit,o.t+dt*.36);
  o.streak.position.y=-o.t*.5/max(.001,o.spot.scale.y);o.streak.scale.y=o.t/max(.001,o.spot.scale.y);
  if(!o.pooled&&o.limit>0.05&&o.t>=o.limit-0.02){o.pooled=true;if(typeof feedBloodPuddle==='function')feedBloodPuddle(o.px,o.pz,o.u,0.06,o.floor,null);}
  if(o.limit&&o.t>=o.limit&&!o.done){
   o.done=true;const q=o.spot.position;feedPool(q.x,q.z,o.u,.19,q.y-o.limit)
  }
 }
 poolTime+=dt;
 if(poolTime>.06){
  for(let g of pools)if(g.age<9){g.age+=poolTime;flow(g)}
  poolTime=0
 }
}


// v0.14 — keep a dead / knocked-out Ethan in the solved ragdoll.
// Applied at the end of animate so constrainFrame, captivePose, grip and the
// procedural stance cannot restore the last living pose.
function holdDeathPose(a,f,action,guard,load,strike,breathe,mood){
 const down=(a.hp<=0||(a===p&&p.out))&&!a.captive;
 if(!down)return;
 if(!f.rag){
  if(f.startingRag)return;
  f.startingRag=true;
  try{startRag(a,f)}finally{f.startingRag=false}
 }
 if(!f.rag)return;
 if(!f.rag.omit)updateRagMask(f);
 if(!f.rag.walls)contactsNear(f.rag,a.under||0);
 try{
  f.root.updateMatrixWorld(true);
  applyRag(a,f);
 }catch(err){
  const inv=f.root.matrixWorld.clone().invert();
  for(let i=0;i<f.r.length;i++)if(f.rag.n[i])f.r[i].position.copy(f.rag.n[i]).applyMatrix4(inv);
 }
 if(f.hero&&f.arm)driveSkeleton(f,a,action,guard,load,strike,breathe,mood);
 f.rise=null;
 f.gun.visible=false;
}
