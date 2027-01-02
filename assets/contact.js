'use strict';
// Persist surface coverage per vertex, independent of pose, camera, and visibility.
let nextSurface=-1,nextRinse=0,_lowerSuitIdx=null;
const patches=[],dents=new Map();
const bytesAttr=n=>new T.Uint8BufferAttribute(new Uint8Array(n),1,true).setUsage(T.DynamicDrawUsage);
function loadMud(data){
 const body=player.skin,face=player.head.userData.face.mesh;
 const add=(m,type,bone)=>{
  const g=m===body?(player.baseGeo||mainSuit):m.geometry;
  const attr=bytesAttr(g.attributes.position.count);
  g.setAttribute('clay',attr);if(m.geometry!==g)m.geometry.setAttribute('clay',attr);
  const raw=data?.layers?.[patches.length];
  if(raw&&raw.length<=2*attr.count+8){
   const a=atob(raw);for(let i=0;i<min(a.length,attr.count);i++)attr.array[i]=a.charCodeAt(i)
  }
  patches.push({m,type,bone,attr});
  if(type==='boot'){
   const mat=m.material=m.material.clone();mat.customProgramCacheKey=()=> 'boot-wet09';
   mat.onBeforeCompile=shader=>{
    clayVarying(shader);
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
     float speck=fract(sin(dot(floor(mudUV.xy*370.),vec2(127.3,311.7)))*4123.27);
     float clump=smoothstep(.04,.5,mudDepth)*(.65+.35*speck);
     outgoingLight=mix(outgoingLight,vec3(.108,.069,.037)+.74*reflectedLight.directSpecular,clump);
     #include <opaque_fragment>`)
   }
  }
 };
 add(body,'suit');add(face,'face',4);
 for(let i of [7,13])player.r[i].traverse(m=>{if(m.isMesh)add(m,'boot',i)});
 for(let [idx,val] of data?.dents||[])if(idx>=0&&idx<soil.length&&idx%4===0)dents.set(idx,val)
}
function clayVarying(shader){
 shader.vertexShader='attribute float clay;varying float mudDepth;varying vec3 mudUV;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nmudDepth=clay;mudUV=position;');
 shader.fragmentShader='varying float mudDepth;varying vec3 mudUV;\n'+shader.fragmentShader
}
function saveMud(){
 return {layers:patches.map(({attr})=>{
  let str='';for(let k=0;k<attr.count;k+=4096)str+=String.fromCharCode(...attr.array.subarray(k,k+4096));
  return btoa(str)
 }),dents:Array.from(dents).slice(-3000)}
}
function cleanMud(){
 for(let o of patches){o.attr.array.fill(0);o.attr.needsUpdate=true}
}
function restoreDents(){
 for(const [k,v] of dents){
  if(now-v[1]>235){dents.delete(k);continue}
  soil[k]=min(soil[k],v[0]);soil[k+2]=max(soil[k+2],168)
 }
}
function mudContact(){
 if(!patches.length||now<nextSurface)return;
 const low=p.out||p.stance===2||player.rise||player.fold>.36;
 nextSurface=now+(low?.16:.25);
 const outdoors=!p.under&&p.y<.2&&!p.captive&&!insideRoom(p.x,p.z);
 if(!outdoors)return;
 const rinse=now>nextRinse;
 if(rinse)nextRinse=now+2.2;
 if(!low&&!rinse&&(p.striding||0)<.05)return;
 player.root.updateMatrixWorld(true);
 const _suitBase=player.baseGeo||mainSuit,q=V(),G=_suitBase.attributes.position,mask=cutRegions(_suitBase,true);
 if(!_lowerSuitIdx){
  const tmp=[];for(let i=0;i<G.count;i++)if(G.getY(i)<.38)tmp.push(i);
  _lowerSuitIdx=new Uint32Array(tmp);
 }
 const presses=new Map();
 for(const o of patches){
  const {m,type,attr,bone}=o;
  if(m===player.skin&&m.geometry.attributes.clay!==attr)m.geometry.setAttribute('clay',attr);
  if(bone&&!player.r[bone].visible)continue;
  // Never iterate 10,197 face vertices while standing/walking upright
  if(type==='face'&&!low&&!rinse)continue;
  const lifted=bone&&player.r[bone].getWorldPosition(q).y>.32;
  if(lifted&&!rinse)continue;
  let changed=false;
  if(type==='suit'&&!low&&!rinse){
   for(let idx=0;idx<_lowerSuitIdx.length;idx++){
    const i=_lowerSuitIdx[idx];
    if(p.loss&mask[i])continue;
    let old=attr.array[i],v=old;
    m.getVertexPosition(i,q);q.applyMatrix4(m.matrixWorld);
    if(q.y<=.162){
     let k=atGround(q.x,q.z),depth=soil[k]*scaleY,soft=soil[k+3]/255;
     if(soft>.055&&depth>.003&&q.y<=depth+.005){
      const weight=clamp((depth+.005-q.y)*19+.28);
      v=max(v,Math.round(255*clamp(.44+.46*weight+.22*soft)));
     }
    }
    if(v!==old){attr.array[i]=v;changed=true}
   }
  }else{
   const stride=type==='face'?4:1;
   for(let i=0;i<attr.count;i+=stride){
    let old=attr.array[i],v=rinse?max(0,old-3):old;
    if(!lifted&&(type!=='suit'||(!(p.loss&mask[i])&&(low||G.getY(i)<.38)))){
     m.getVertexPosition(i,q);q.applyMatrix4(m.matrixWorld);
     if(q.y<=.162){
      let k=atGround(q.x,q.z),depth=soil[k]*scaleY,soft=soil[k+3]/255;
      if(soft>.055&&depth>.003&&q.y<=depth+.005){
       const weight=clamp((depth+.005-q.y)*19+.28);
       v=max(v,Math.round(255*clamp(.44+.46*weight+.22*soft)));
       if(low)presses.set(k,max(presses.get(k)||0,weight))
      }
     }
    }
    if(v!==old){attr.array[i]=v;changed=true}
   }
  }
  if(changed)attr.needsUpdate=true
 }
 if(presses.size)compactMud(presses)
}
// Update only touched 12x12 tiles. Body dents are not boot decals.
function compactMud(presses){
 const tiles=new Set();
 for(const [k,w] of presses){
  for(const d of [0,-4,4,-4*bedW,4*bedW]){
   let j=k+d,newY=Math.round(pristine[j]*(1-(d?.32:.77)*w));
   if(soil[j]<=newY)continue;
   soil[j]=newY;soil[j+2]=max(soil[j+2],Math.round(190*w));
   dents.set(j,[newY,Math.floor(now)]);
   let i=j/4;tiles.add(Math.floor(i%bedW/12)*12+Math.floor(i/bedW/12)*12*bedW)
  }
 }
 if(dents.size>3300)for(const key of dents.keys()){dents.delete(key);if(dents.size<=3000)break}
 for(let offset of tiles){
  queueSoilTile(offset%bedW,Math.floor(offset/bedW))
 }
}
// Follow a surface downhill in its current world pose, leaving a material-space stain.
// Only active tips advance. A change of orientation can start flow in a new direction.
const surfaceLinks=new WeakMap();
function runoffGraph(g){
 if(g&&g.userData&&g.userData.ishimuraAdj)return g.userData.ishimuraAdj;
 if(surfaceLinks.has(g))return surfaceLinks.get(g);
 const adj=Array.from({length:g.attributes.position.count},()=>new Set()),idx=g.index.array;
 for(let i=0;i<idx.length;i+=3)for(let j=0;j<3;j++){
  const u=idx[i+j],v=idx[i+(j+1)%3];adj[u].add(v);adj[v].add(u)
 }
 const links=adj.map(k=>[...k]);surfaceLinks.set(g,links);return links
}
function streamLayer(a,f){
 let g=f.skin.geometry;
 if(!f.stream)f.stream=bytesAttr(g.attributes.position.count);
 const baseG=f.baseGeo||(f.hero?mainSuit:skinGeo);
 // Per-character runoff: never paint a shared geometry (NPC suit, shared clone suit)
 if(g===baseG&&(g===skinGeo||g===soldierGeo||(typeof _cloneSuitGeo!=='undefined'&&g===_cloneSuitGeo))){g=baseG.clone();f.skin.geometry=g}
 if(f.stream.count!==g.attributes.position.count)f.stream=bytesAttr(g.attributes.position.count);
 if(g.attributes.runoff!==f.stream){
  g.setAttribute('runoff',f.stream);
  for(const h of a.holes||[])for(const i of h.path||[])if(i<f.stream.count)f.stream.array[i]=228;
  f.stream.needsUpdate=true
 }
 return f.stream
}
// v0.27: BlackRain 0.10 runoff — downhill vertex walking in the current pose (slope > .035),
// up to 160 vertices per trail, trail values 226..254, crisp vein in the shader.
function headStreamLayer(a,f,headMesh){
 let g=headMesh.geometry;
 if(g===_faceGeoCache||g===_cloneFaceGeoCache){g=g.clone();headMesh.geometry=g}
 if(!f.headStream||f.headStream.count!==g.attributes.position.count){
  f.headStream=bytesAttr(g.attributes.position.count);
 }
 if(g.attributes.runoff!==f.headStream){
  g.setAttribute('runoff',f.headStream);
  for(const h of a.holes||[])for(const i of h.headPath||[])if(i<f.headStream.count)f.headStream.array[i]=235;
  f.headStream.needsUpdate=true;
 }
 return f.headStream;
}
function headBloodFlow(a,f){
 const marks=a.holes;
 if(!marks?.length||prefs.less||!f||f.isFuse)return [];
 const headMesh=f.isIshimura?f.ishimuraMeshes?.head:f.head?.userData?.face?.mesh;
 if(!headMesh||!headMesh.geometry||!headMesh.visible)return [];
 if(f.head&&!f.head.visible)return [];
 headMesh.updateMatrixWorld(true);
 const layer=headStreamLayer(a,f,headMesh);
 const g=headMesh.geometry;
 const pos=g.attributes.position;
 const n=Math.min(pos.count,layer.array.length);
 const adj=runoffGraph(g);
 if(!adj||!adj.length)return [];
 const isSkinned=!!(headMesh.isSkinnedMesh&&headMesh.skeleton&&headMesh.getVertexPosition);
 const world=i=>(isSkinned?headMesh.getVertexPosition(i,V()):V().fromBufferAttribute(pos,i)).applyMatrix4(headMesh.matrixWorld);
 const headTips=[];
 for(const h of marks.slice(0,12)){
  if(h.edge)continue;
  if(!(h.headHit||h.uv||h.face||h.bone===4))continue;
  if(h.bandaged&&!((h.bandageSoak||0)>.55))continue;
  if(h.headPath&&(h.headPath[0]>=n))h.headPath=null;
  if(!h.headPath){
   let best=Infinity,id=-1;
   if(!f.isIshimura&&h.face){
    const q=V(h.face[0],h.face[1],h.face[2]),pt=V();
    for(let i=0;i<n;i++){
     const d=q.distanceToSquared(pt.fromBufferAttribute(pos,i));
     if(d<best){id=i;best=d}
    }
   }else if(!f.isIshimura&&h.uv&&g.attributes.uv){
    const uva=g.attributes.uv;
    for(let i=0;i<n;i++){
     const du=uva.getX(i)-h.uv[0],dv=uva.getY(i)-h.uv[1];
     const d=du*du+dv*dv;
     if(d<best){id=i;best=d}
    }
   }else{
    const targetW=(h.face&&f.head?.localToWorld)?f.head.localToWorld(V(h.face[0],h.face[1],h.face[2])):(typeof woundWorldPos==='function'?woundWorldPos(a,f,h):null);
    if(targetW){
     for(let i=0;i<n;i++){
      const d=targetW.distanceToSquared(world(i));
      if(d<best){id=i;best=d}
     }
    }
   }
   if(id<0||id>=n)continue;
   h.headPath=[id];
   h.headReachedBottom=false;
   layer.array[id]=250;
   for(const nb of adj[id]||[]){
    if(nb<n)layer.array[nb]=max(layer.array[nb],205+Math.floor(rand()*35));
   }
   layer.needsUpdate=true;
  }
  let index=h.headPath[h.headPath.length-1];
  if(index>=n)continue;
  let A=world(index);
  let moved=false;
  const stepDt=clamp(typeof dt==='number'&&dt>0?dt:0.016,0.008,0.25);
  h._headStepAcc=(h._headStepAcc||0)+stepDt*32;
  const maxSteps=Math.min(28,Math.max(1,Math.floor(h._headStepAcc)));
  h._headStepAcc=Math.max(0,h._headStepAcc-maxSteps);
  for(let step=0;step<maxSteps&&h.headPath.length<130;step++){
   let slope=.022,point=null,next=-1;
   for(const j of adj[index]||[]){
    if(j>=n||h.headPath.includes(j))continue;
    const q=world(j),grade=(A.y-q.y)/max(.0001,A.distanceTo(q));
    if(grade>slope){slope=grade;point=q;next=j}
   }
   if(next<0){
    // Bridge small anatomical overhangs/creases (nostril, eyelid, lip) to nearest lower vertex within 18mm
    let bestDrop=Infinity,bPt=null,bId=-1;
    for(let k=0;k<n;k++){
     if(h.headPath.includes(k))continue;
     const q=world(k);
     const dy=A.y-q.y;
     if(dy<0.003||dy>0.026)continue;
     const dx=q.x-A.x,dz=q.z-A.z,dh2=dx*dx+dz*dz;
     if(dh2>0.00032)continue;
     const sc=dh2+dy*dy*0.25;
     if(sc<bestDrop){bestDrop=sc;bPt=q;bId=k}
    }
    if(bId>=0){next=bId;point=bPt;}
    else{h.headReachedBottom=true;break;}
   }
   h.headPath.push(next);
   layer.array[next]=232+Math.floor(rand()*23);
   // Organic taper: slightly wider near the wound, natural slender rivulet down the cheek/jaw/neck
   const taper=Math.max(0.45,1.0-h.headPath.length*0.009);
   const baseRad=(h.deep||h.open||h.serious)?0.0052:0.0038;
   const radSq=(baseRad*taper)*(baseRad*taper);
   for(const nb of adj[next]||[]){
    if(nb>=n)continue;
    const qn=world(nb);
    if(qn.distanceToSquared(point)<radSq){
     const v=175+Math.floor(rand()*58);
     if(v>layer.array[nb])layer.array[nb]=v;
    }
   }
   A=point;index=next;moved=true;
  }
  if(moved)layer.needsUpdate=true;
  if(h.headPath.length>=34)h.headReachedBottom=true;
  h.headTipWorld=A.clone();
  headTips.push({pos:A.clone(),h,edge:false,len:h.headPath.length,isHead:true});
 }
 return headTips;
}
function bloodFlow(a,f){
 const marks=a.holes;
 if(!marks?.length||prefs.less||!f?.skin)return;
 const headTips=headBloodFlow(a,f);
 const hasSeparateHead=!f.isFuse&&!!(f.isIshimura?f.ishimuraMeshes?.head:f.head?.userData?.face?.mesh);
 const layer=streamLayer(a,f);
 const g=f.baseGeo||(f.hero?mainSuit:skinGeo),adj=runoffGraph(g),mask=cutRegions(g,f.hero),skin=f.skin;
 const world=i=>skin.getVertexPosition(i,V()).applyMatrix4(skin.matrixWorld);
 const n=Math.min(adj.length,layer.array.length,skin.geometry.attributes.position.count);
 let tip;
 const tips=[];
 // v0.27: more small wounds -> up to 12 trails (was 6)
 for(const h of marks.slice(0,12)){
  const isHeadWound=!!(h.headHit||h.uv||h.face||h.bone===4);
  if((!isHeadWound&&h.y<0)||(h.uv&&!hasSeparateHead))continue;
  // Soaked bandages bleed through and drip again from the trail tip
  if(h.bandaged&&!((h.bandageSoak||0)>.55))continue;
  // Continuous head->body handoff: wait until blood flows down the head to jaw/neck before starting suit trail
  if(isHeadWound&&hasSeparateHead&&!h.headReachedBottom)continue;
  if(h.edge){
   const cap=f.caps?.find(m=>m.userData.region===h.edge);
   if(cap?.localToWorld&&cap.geometry?.attributes?.position){
    const c=cap.localToWorld(V().fromBufferAttribute(cap.geometry.attributes.position,2));
    if(!tip)tip=c.clone();
    tips.push({pos:c,h,edge:true,len:0})
   }
   continue
  }
  if(h.path&&(h.path[0]>=n))h.path=null;
  if(!h.path){
   let best=Infinity,id=-1;
   if(h.ids&&!isHeadWound)id=h.ids[h.weights.indexOf(max(...h.weights))];
   if(id<0||id>=n){
    id=0;
    if(isHeadWound&&(h.headTipWorld||(f.isFuse&&h.face&&f.r?.[4]?.localToWorld))){
     const targetW=h.headTipWorld?h.headTipWorld:f.r[4].localToWorld(V(h.face[0],h.face[1],h.face[2]));
     for(let i=0;i<n;i++){
      if(mask[i]&a.loss)continue;
      const d=targetW.distanceToSquared(world(i));
      if(d<best){id=i;best=d}
     }
    }else{
     const hy=h.face?1.50+(h.face[1]||0):(h.y??1.2),hx=h.face?(h.face[0]||0):(h.x||0),hz=h.face?(h.face[2]||-.09):(h.z||0);
     const q=V(hx,hy,hz),pt=V();
     for(let i=0;i<n;i++){
      if(mask[i]&a.loss)continue;
      const d=q.distanceToSquared(pt.fromBufferAttribute(g.attributes.position,i));
      if(d<best){id=i;best=d}
     }
    }
   }
   h.path=[id];layer.array[id]=235
  }
  let index=h.path[h.path.length-1];
  if(index>=n)continue;
  if(mask[index]&a.loss)continue;
  let A=world(index);
  for(let step=0;step<2&&h.path.length<160;step++){
   let slope=.035,point,next=-1;
   for(const j of adj[index]){
    if(j>=n||mask[j]&a.loss||h.path.includes(j))continue;
    const q=world(j),grade=(A.y-q.y)/max(.0001,A.distanceTo(q));
    if(grade>slope){slope=grade;point=q;next=j}
   }
   if(next<0)break;
   h.path.push(next);layer.array[next]=226+Math.floor(rand()*29);
   A=point;index=next;layer.needsUpdate=true
  }
  if(!tip||rand()<.24)tip=A;
  // The runoff tip is where this rivulet leaves the body and drips straight down.
  let drip=A.clone();
  const floor=levelAt(A.x,A.z,A.y,a.under||0);
  if(drip.y < floor+0.11 && h.path.length>2){
   let best=null;
   for(let pi=h.path.length-1;pi>=0;pi--){
    if(h.path[pi]>=n)continue;
    const q=world(h.path[pi]);
    if(q.y>=floor+0.11){best=q.clone();break}
   }
   if(best)drip=best;
  }
  h.tipLen=h.path.length;
  tips.push({pos:drip,h,edge:false,len:h.path.length})
 }
 if(headTips.length){for(const ht of headTips)tips.push(ht);if(!tip)tip=headTips[0].pos;}
 f.runoffTips=tips;
 return tip||bleedPos(a,f)
}
// Shorten reach near scenery before the visible skeleton is driven. Filtering nearby
// boxes once per character keeps this independent of the number of render vertices.
function wallReach(a,f){
 if(a!==p&&dist(p,a)>15)return;
 const u=a.under||0;
 if(!f.contactZone||dist(f.contactZone,a)>.48||abs(f.contactZone.y-a.y)>.34||f.contactZone.u!==u){
  f.contactZone={x:a.x,y:a.y,z:a.z,u};
  f.localWalls=solids[u].filter(b=>b.l<a.x+1.9&&b.r>a.x-1.9&&b.n<a.z+1.9&&b.s>a.z-1.9&&b.top>a.y+.09&&b.base<a.y+2.04)
 }
 if(!f.localWalls.length)return;
 const {r,root}=f;root.updateMatrix();const inv=root.matrix.clone().invert();
 for(const i of chains){
  if(f.loss&(i===5?4:i===11?8:i===8?1:2))continue;
  const world=j=>r[j].position.clone().applyMatrix4(root.matrix);
  let changed=false;
  for(let j=i+1;j<=i+2;j++){
   const from=world(j-1),q=world(j),r0=radii[j];
   const sample=V();
   for(let step=1;step<=4;step++){
    const k=step*.25;
    sample.lerpVectors(from,q,k);
    for(const b of f.localWalls){
     if(!displace(sample,b,r0,from))continue;
     q.lerpVectors(from,sample,min(1/k,1.36));
     if(k<1)q.lerp(sample,.86);
     changed=true
    }
   }
   r[j].position.copy(q.applyMatrix4(inv))
  }
  if(changed){
   const frame=r[legChain(i)?0:2].quaternion;
   projectLimb(i,r[i].position,r[i+2].position,hingePole(i,frame),frame,r[i+1].position,r[i+2].position);
   aimLimb(r,i,i+1);aimLimb(r,i+1,i+2);
  }
 }
}
