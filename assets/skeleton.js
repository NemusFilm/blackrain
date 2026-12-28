'use strict';
// Internal 3D anatomical skeleton, fractured/shattered bone stumps, and flying bone splinters.
// Shared geometries & materials keep GPU overhead minimal (60 FPS target on mobile WebView).
let skelRes=null;
function initSkelRes(){
 if(skelRes)return skelRes;
 const boneMat=new T.MeshPhongMaterial({color:0xd8ccb4,specular:0x554c3e,shininess:38});
 const bloodyBoneMat=new T.MeshPhongMaterial({color:0xb89682,specular:0x663632,shininess:46});
 const fractureMat=new T.MeshPhongMaterial({color:0xe8dec8,specular:0x775e50,shininess:52});
 const marrowMat=new T.MeshPhongMaterial({color:0x4a0b0b,specular:0x7a2a2a,shininess:64});
 const cyl=new T.CylinderGeometry(1,1,1,8,1);
 const cyl6=new T.CylinderGeometry(.75,1.15,1,6,1);
 const cone=new T.ConeGeometry(1,1,5,1);
 const sph=new T.SphereGeometry(1,8,6);
 const box=new T.BoxGeometry(1,1,1);
 const shardGeo=new T.ConeGeometry(.0055,.034,4,1);
 shardGeo.scale(1,1,.45);
 // Pre-build single merged vertex-colored bone stump geometry (1 draw call instead of 6!)
 const stumpMat=new T.MeshPhongMaterial({vertexColors:true,specular:0x664640,shininess:48});
 const _parts=[];
 const _addPart=(gSrc,sx,sy,sz,px,py,pz,rx,ry,rz,hex)=>{
  const g=gSrc.clone().toNonIndexed();
  const m4=new T.Matrix4().compose(new T.Vector3(px,py,pz),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),new T.Vector3(sx,sy,sz));
  g.applyMatrix4(m4);
  const cnt=g.attributes.position.count,col=new Float32Array(cnt*3),tc=new T.Color(hex);
  for(let k=0;k<cnt;k++)tc.toArray(col,k*3);
  g.setAttribute('color',new T.BufferAttribute(col,3));
  _parts.push(g);
 };
 _addPart(cyl,0.68,0.42,0.68, 0,0.18,0, 0,0,0, 0x4a0b0b);
 _addPart(cyl6,0.85,0.72,0.85, 0,0.36,0, 0,0,0, 0xb89682);
 for(let i=0;i<4;i++){
  const a=i*TAU/4+0.3;
  _addPart(cone,0.38,0.52+(i%2)*0.24,0.28, cos(a)*0.48,0.62+(i%2)*0.18,sin(a)*0.48, sin(a)*0.22,a,-cos(a)*0.22, 0xe8dec8);
 }
 let totV=0;for(const g of _parts)totV+=g.attributes.position.count;
 const sPos=new Float32Array(totV*3),sNrm=new Float32Array(totV*3),sCol=new Float32Array(totV*3);
 let off=0;
 for(const g of _parts){
  const n=g.attributes.position.count;
  sPos.set(g.attributes.position.array,off*3);
  sNrm.set(g.attributes.normal.array,off*3);
  sCol.set(g.attributes.color.array,off*3);
  off+=n;g.dispose();
 }
 const stumpGeo=new T.BufferGeometry();
 stumpGeo.setAttribute('position',new T.BufferAttribute(sPos,3));
 stumpGeo.setAttribute('normal',new T.BufferAttribute(sNrm,3));
 stumpGeo.setAttribute('color',new T.BufferAttribute(sCol,3));
 skelRes={boneMat,bloodyBoneMat,fractureMat,marrowMat,stumpMat,stumpGeo,cyl,cyl6,cone,sph,box,shardGeo};
 return skelRes
}
function skelMesh(parent,geo,mat,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0){
 const m=new T.Mesh(geo,mat);
 m.position.set(x,y,z);m.scale.set(sx,sy,sz);
 if(rx||ry||rz)m.rotation.set(rx,ry,rz);
 m.userData.borrowed=true;
 parent.add(m);
 return m
}
// Build a curved anatomical rib arc from spine (+Z) around flank (±X) to sternum (-Z).
function addRibArc(parent,mat,side,y,rx,rzFront,rzBack,thick,broken=false){
 const segs=broken?4:6;
 let prev=null;
 for(let s=0;s<=segs;s++){
  const t=s/segs;
  const ang=t*PI*(broken?.68:.92);
  const px=side*sin(ang)*rx;
  const pz=cos(ang)*(cos(ang)>0?rzBack:rzFront);
  const py=y-sin(ang)*.016-(broken&&s===segs?.012:0);
  const cur=V(px,py,pz);
  if(prev){
   const dir=delta(cur,prev),len=dir.length();
   const mid=prev.clone().lerp(cur,.5);
   const m=new T.Mesh(skelRes.cyl,mat);
   m.position.copy(mid);
   m.scale.set(thick,len*1.08,thick*.72);
   m.quaternion.setFromUnitVectors(ey,dir.normalize());
   m.userData.borrowed=true;
   parent.add(m)
  }
  prev=cur
 }
 if(broken&&prev){
  const tip=new T.Mesh(skelRes.cone,skelRes.fractureMat);
  tip.position.copy(prev).add(V(side*.008,-.004,-.014));
  tip.scale.set(thick*1.3,.024,thick*.9);
  tip.rotation.set(-1.1,0,-side*.45);
  tip.userData.borrowed=true;
  parent.add(tip)
 }
}
// Build a long bone aligned along local vector dir with proximal/distal condyles.
function addLongBone(parent,mat,from,to,radius,twin=false,offsetVec=null){
 const dir=delta(to,from),len=dir.length();
 if(len<.005)return;
 const mid=from.clone().lerp(to,.5);
 const q=new T.Quaternion().setFromUnitVectors(ey,dir.clone().normalize());
 const makeShaft=(off,rad)=>{
  const s=new T.Mesh(skelRes.cyl,mat);
  s.position.copy(mid).add(off);
  s.quaternion.copy(q);
  s.scale.set(rad,len*.92,rad);
  s.userData.borrowed=true;
  parent.add(s);
  for(const end of [from,to]){
   const c=new T.Mesh(skelRes.sph,mat);
   c.position.copy(end).add(off);
   c.scale.set(rad*1.55,rad*1.35,rad*1.55);
   c.userData.borrowed=true;
   parent.add(c)
  }
 };
 if(twin){
  const o=offsetVec||V(radius*.95,0,0);
  makeShaft(o,radius*.78);
  makeShaft(o.clone().negate(),radius*.62)
 }else{
  makeShaft(V(),radius)
 }
}
// Add jagged shattered splinters inside a bone group (shown when that bone is fractured).
function addFractureSplinters(parent,center,axis,radius){
 const g=new T.Group();
 g.position.copy(center);
 if(axis&&axis.lengthSq()>.001)g.quaternion.setFromUnitVectors(ey,axis.clone().normalize());
 skelMesh(g,skelRes.sph,skelRes.marrowMat,0,0,0,radius*1.3,radius*.9,radius*1.3);
 for(let i=0;i<5;i++){
  const ang=i*TAU/5+.25;
  const tilt=.32+(i%2)*.26;
  const len=.022+(i%3)*.009;
  const sp=new T.Mesh(skelRes.cone,skelRes.fractureMat);
  sp.position.set(cos(ang)*radius*.65,(i%2?1:-1)*.008,sin(ang)*radius*.65);
  sp.scale.set(radius*.48,len,radius*.34);
  sp.rotation.set(sin(ang)*tilt,ang,-cos(ang)*tilt);
  sp.userData.borrowed=true;
  g.add(sp)
 }
 g.visible=false;
 parent.add(g);
 return g
}
// Build the complete internal 3D skeleton attached to f.r[0..16] (follows both animation & ragdoll).
function buildInternalSkeleton(f){
 const R=initSkelRes();
 const parts={},fractures={},boneRegion={};
 const makePart=(key,parentBone,regFlag)=>{
  const g=new T.Group();
  g.visible=false;
  g.userData.skelKey=key;
  parentBone.add(g);
  parts[key]=g;
  boneRegion[key]=regFlag||0;
  return g
 };

 // 1. SKULL & JAW on r[4]
 const skull=makePart('skull',f.r[4],4096);
 skelMesh(skull,R.sph,R.boneMat,0,.042,.004,.064,.076,.074);
 skelMesh(skull,R.box,R.boneMat,0,.008,-.046,.082,.024,.032);
 skelMesh(skull,R.sph,R.marrowMat,-.022,.015,-.056,.016,.014,.014);
 skelMesh(skull,R.sph,R.marrowMat,.022,.015,-.056,.016,.014,.014);
 skelMesh(skull,R.box,R.boneMat,0,-.016,-.052,.048,.024,.028);
 fractures.skull=addFractureSplinters(skull,V(0,.03,-.045),V(0,0,-1),.018);

 const jaw=makePart('jaw',f.r[4],4096);
 skelMesh(jaw,R.box,R.boneMat,0,-.046,-.042,.054,.022,.034);
 skelMesh(jaw,R.cyl,R.boneMat,-.036,-.026,-.022,.01,.048,.012,.35,0,-.18);
 skelMesh(jaw,R.cyl,R.boneMat,.036,-.026,-.022,.01,.048,.012,.35,0,.18);
 fractures.jaw=addFractureSplinters(jaw,V(0,-.045,-.048),V(1,0,0),.013);

 // 2. CERVICAL SPINE on r[3]
 const spineC=makePart('spine_cervical',f.r[3],8192);
 for(let i=0;i<5;i++){
  const y=-.015+i*.026;
  skelMesh(spineC,R.cyl,R.boneMat,0,y,.014,.018,.019,.018);
  skelMesh(spineC,R.box,R.boneMat,0,y,.030,.008,.012,.018)
 }
 fractures.spine_cervical=addFractureSplinters(spineC,V(0,.04,.012),ey,.015);

 // 3. THORACIC SPINE, STERNUM, RIBCAGE (L & R), CLAVICLES on r[2]
 const spineT=makePart('spine_thoracic',f.r[2],131072);
 for(let i=0;i<7;i++){
  const y=-.09+i*.038;
  skelMesh(spineT,R.cyl,R.boneMat,0,y,.052,.021,.028,.020);
  skelMesh(spineT,R.box,R.boneMat,0,y,.072,.010,.018,.022,-.35,0,0)
 }
 fractures.spine_thoracic=addFractureSplinters(spineT,V(0,.02,.054),ey,.019);

 const sternum=makePart('sternum',f.r[2],131072);
 skelMesh(sternum,R.box,R.boneMat,0,.055,-.086,.038,.048,.014,.12,0,0);
 skelMesh(sternum,R.box,R.boneMat,0,-.018,-.090,.030,.098,.013,-.04,0,0);
 skelMesh(sternum,R.cone,R.boneMat,0,-.082,-.086,.015,.028,.010,PI,0,0);
 fractures.sternum=addFractureSplinters(sternum,V(0,-.005,-.094),V(0,0,-1),.020);

 for(let s of [-1,1]){
  const tag=s<0?'l':'r';
  const ribs=makePart('ribcage_'+tag,f.r[2],65536);
  const ys=[.118,.084,.048,.012,-.024,-.060,-.094];
  const rxs=[.096,.112,.122,.124,.118,.108,.096];
  const rzf=[.074,.086,.094,.094,.088,.080,.070];
  for(let k=0;k<ys.length;k++){
   addRibArc(ribs,R.boneMat,s,ys[k],rxs[k],rzf[k],.064,.0068,false)
  }
  const fracG=new T.Group();
  fracG.visible=false;
  addRibArc(fracG,R.fractureMat,s,.048,.126,.098,.064,.0085,true);
  addRibArc(fracG,R.fractureMat,s,.012,.128,.098,.064,.0085,true);
  addRibArc(fracG,R.fractureMat,s,-.024,.122,.094,.064,.0085,true);
  ribs.add(fracG);
  fractures['ribcage_'+tag]=fracG;

  const clav=makePart('clavicle_'+tag,f.r[2],131072);
  addLongBone(clav,R.boneMat,V(s*.022,.148,-.058),V(s*.148,.138,-.018),.0095);
  fractures['clavicle_'+tag]=addFractureSplinters(clav,V(s*.085,.143,-.038),V(s,0,0),.011)
 }

 // 4. LUMBAR SPINE on r[1]
 const spineL=makePart('spine_lumbar',f.r[1],32768);
 for(let i=0;i<5;i++){
  const y=-.075+i*.038;
  skelMesh(spineL,R.cyl,R.boneMat,0,y,.038,.024,.028,.022);
  skelMesh(spineL,R.box,R.boneMat,0,y,.058,.012,.018,.022);
  skelMesh(spineL,R.box,R.boneMat,0,y,.038,.064,.009,.010)
 }
 fractures.spine_lumbar=addFractureSplinters(spineL,V(0,0,.040),ey,.020);

 // 5. PELVIS / ILIUM / SACRUM on r[0]
 const pelvis=makePart('pelvis',f.r[0],16384);
 skelMesh(pelvis,R.box,R.boneMat,0,.01,.040,.064,.078,.026,.18,0,0);
 skelMesh(pelvis,R.box,R.boneMat,0,-.048,-.046,.056,.024,.020);
 for(let s of [-1,1]){
  skelMesh(pelvis,R.sph,R.boneMat,s*.086,.024,.004,.042,.064,.054,0,0,-s*.25);
  skelMesh(pelvis,R.cyl,R.boneMat,s*.068,-.036,-.024,.014,.076,.014,.4,0,s*.85)
 }
 fractures.pelvis=addFractureSplinters(pelvis,V(0,-.02,-.042),V(1,0,0),.020);

 // 6. ARMS & LEGS on r[5..16]
 for(let i=0;i<2;i++){
  const s=i?1:-1,tag=i?'r':'l',B=i*6;
  const humEnd=delta(rest[9+B],rest[8+B]);
  const hum=makePart('humerus_'+tag,f.r[8+B],256<<i);
  addLongBone(hum,R.boneMat,V(),humEnd,.0145,false);
  fractures['humerus_'+tag]=addFractureSplinters(hum,humEnd.clone().multiplyScalar(.5),humEnd,.015);

  const faEnd=delta(rest[10+B],rest[9+B]);
  const fa=makePart('forearm_'+tag,f.r[9+B],1<<i);
  addLongBone(fa,R.boneMat,V(),faEnd,.0115,true,V(0,0,.0085));
  fractures['forearm_'+tag]=addFractureSplinters(fa,faEnd.clone().multiplyScalar(.5),faEnd,.013);

  const hand=makePart('hand_'+tag,f.r[10+B],16<<i);
  const hDir=faEnd.clone().normalize();
  for(let fi=-2;fi<=2;fi++){
   const p0=V(s*.006,fi*.011,-.008);
   const p1=p0.clone().addScaledVector(hDir,.068-(abs(fi)*.008));
   addLongBone(hand,R.boneMat,p0,p1,.0042,false)
  }
  fractures['hand_'+tag]=addFractureSplinters(hand,hDir.clone().multiplyScalar(.03),hDir,.009);

  const femEnd=delta(rest[6+B],rest[5+B]);
  const fem=makePart('femur_'+tag,f.r[5+B],1024<<i);
  addLongBone(fem,R.boneMat,V(),femEnd,.0195,false);
  skelMesh(fem,R.sph,R.boneMat,femEnd.x,femEnd.y,femEnd.z-.028,.020,.022,.012);
  fractures['femur_'+tag]=addFractureSplinters(fem,femEnd.clone().multiplyScalar(.5),femEnd,.020);

  const shinEnd=delta(rest[7+B],rest[6+B]);
  const shin=makePart('tibia_'+tag,f.r[6+B],4<<i);
  addLongBone(shin,R.boneMat,V(),shinEnd,.0155,true,V(s*.011,0,.004));
  fractures['tibia_'+tag]=addFractureSplinters(shin,shinEnd.clone().multiplyScalar(.5),shinEnd,.016);

  const foot=makePart('foot_'+tag,f.r[7+B],64<<i);
  skelMesh(foot,R.sph,R.boneMat,0,-.028,.012,.024,.020,.028);
  for(let ti=-1;ti<=1;ti++){
   addLongBone(foot,R.boneMat,V(ti*.014,-.034,-.012),V(ti*.016,-.042,-.108),.0055,false)
  }
  fractures['foot_'+tag]=addFractureSplinters(foot,V(0,-.034,-.05),V(0,0,-1),.012)
 }

 f.skel={parts,fractures,boneRegion,exposed:new Set(),broken:new Set()};
 return f.skel
}

// Create a jagged splintered bone stump attached to a cut cap (either on body stump or detached limb).
function makeBoneStump(parent,radius=.016,length=.058){
 const R=initSkelRes();
 const m=new T.Mesh(R.stumpGeo,R.stumpMat);
 m.scale.set(radius,length,radius);
 m.userData.borrowed=true;
 parent.add(m);
 return m
}

// Orient a bone stump group cleanly at a cut cap center pointing along outward normal.
function fitBoneStump(stump,center,normal){
 stump.position.copy(center);
 if(normal&&normal.lengthSq()>1e-6){
  stump.quaternion.setFromUnitVectors(ey,normal.clone().normalize())
 }
}

// Pooled InstancedMesh bone splinters/shards (1 draw call per floor, zero per-shard GC!)
const MAX_BONE_SHARDS=80;
const _boneShards=[],_boneShardMeshes=[null,null];
const _bsQuat=new T.Quaternion(),_bsEuler=new T.Euler(),_bsScale=new T.Vector3(),_bsMat4=new T.Matrix4();
function _getBoneShardMesh(u){
 const fl=u?1:0;
 if(!_boneShardMeshes[fl]){
  const R=initSkelRes();
  const m=new T.InstancedMesh(R.shardGeo,R.fractureMat,MAX_BONE_SHARDS);
  m.count=0;m.frustumCulled=false;
  (fl?cellar:city).add(m);
  _boneShardMeshes[fl]=m;
 }
 return _boneShardMeshes[fl];
}
function spawnBoneShards(pos,under=0,count=7,impulse=1){
 if(prefs.less||!pos)return;
 const fl=under?1:0;
 _getBoneShardMesh(fl);
 const n=prefs.low?min(3,count):min(8,count);
 for(let i=0;i<n;i++){
  if(_boneShards.length>=MAX_BONE_SHARDS)_boneShards.shift();
  _boneShards.push({
   u:fl,
   pos:pos.clone().add(V(ran(-.03,.03),ran(-.03,.03),ran(-.03,.03))),
   vel:V(ran(-2.6,2.6)*impulse,ran(1.1,3.6)*impulse,ran(-2.6,2.6)*impulse),
   rot:V(ran(0,TAU),ran(0,TAU),ran(0,TAU)),
   spin:V(ran(-15,15),ran(-15,15),ran(-15,15)),
   sc:ran(.75,1.4),age:0,settled:false
  });
 }
}
function tickBoneShards(){
 const counts=[0,0];
 for(let i=_boneShards.length-1;i>=0;i--){
  const s=_boneShards[i];
  if(prefs.less){_boneShards.splice(i,1);continue;}
  s.age+=dt;
  if(s.age>22){_boneShards.splice(i,1);continue;}
  if(!s.settled){
   s.vel.y-=9.81*dt;
   s.pos.addScaledVector(s.vel,dt);
   s.rot.addScaledVector(s.spin,dt);
   const gy=levelAt(s.pos.x,s.pos.z,s.pos.y,s.u)+0.008;
   if(s.pos.y<=gy){
    s.pos.y=gy;s.vel.y=abs(s.vel.y)*0.22;s.vel.x*=0.65;s.vel.z*=0.65;s.spin.multiplyScalar(0.65);
    if(s.vel.lengthSq()<0.04)s.settled=true;
   }
  }
  const inst=_boneShardMeshes[s.u];
  if(inst&&counts[s.u]<MAX_BONE_SHARDS){
   _bsEuler.set(s.rot.x,s.rot.y,s.rot.z);_bsQuat.setFromEuler(_bsEuler);
   _bsScale.setScalar(s.sc);_bsMat4.compose(s.pos,_bsQuat,_bsScale);
   inst.setMatrixAt(counts[s.u]++,_bsMat4);
  }
 }
 for(let fl=0;fl<2;fl++){
  if(_boneShardMeshes[fl]){
   _boneShardMeshes[fl].count=counts[fl];
   _boneShardMeshes[fl].instanceMatrix.needsUpdate=true;
  }
 }
}
function clearBoneShards(){
 _boneShards.length=0;
 for(let fl=0;fl<2;fl++)if(_boneShardMeshes[fl]){_boneShardMeshes[fl].count=0;_boneShardMeshes[fl].instanceMatrix.needsUpdate=true;}
}

// Update internal 3D skeleton visibility & fractured states for actor a / rig f.
function updateInternalSkeleton(a,f,showAll=false){
 if(!f)return;
 if(!f.skel){
  const need=showAll||!!(a?.loss)||(a?.holes&&a.holes.some(h=>h&&(h.deep||h.open||h.evisc||h.fractured)));
  if(!need)return;
  buildInternalSkeleton(f);
  if(!f.skel)return;
 }
 const {parts,fractures,boneRegion,exposed,broken}=f.skel;
 exposed.clear();broken.clear();

 if(!prefs.less){
  const mild=prefs.severeWounds===false;
  if(a?.zoneState){
   for(const [code,st] of Object.entries(a.zoneState)){
    const z=typeof zonesByCode!=='undefined'?zonesByCode[code]:null;
    if(!z||!z.boneKey)continue;
    if(mild){if(st.severed){exposed.add(z.boneKey);broken.add(z.boneKey)}continue}
    if(st.fractured||st.eviscerated||st.severed||st.hp<z.maxHp*.55){
     exposed.add(z.boneKey);
     if(st.fractured||st.severed||st.hp<z.maxHp*.35)broken.add(z.boneKey)
    }
   }
  }
  for(const h of a?.holes||[]){
   if(mild){if(h.edge&&h.boneKey){exposed.add(h.boneKey);broken.add(h.boneKey)}continue}
   if(h.deep||h.open||h.evisc||h.fractured){
    if(h.boneKey){
     exposed.add(h.boneKey);
     if(h.fractured||h.open)broken.add(h.boneKey)
    }
    if(h.evisc==='chest_center'){exposed.add('sternum');broken.add('sternum');exposed.add('ribcage_l');exposed.add('ribcage_r')}
    else if(h.evisc==='chest_l'){exposed.add('ribcage_l');broken.add('ribcage_l')}
    else if(h.evisc==='chest_r'){exposed.add('ribcage_r');broken.add('ribcage_r')}
    else if(h.evisc==='flank_l'){exposed.add('ribcage_l');broken.add('ribcage_l')}
    else if(h.evisc==='flank_r'){exposed.add('ribcage_r');broken.add('ribcage_r')}
    else if(h.evisc==='upper_back'){exposed.add('spine_thoracic');broken.add('spine_thoracic')}
    else if(h.evisc==='lower_back'){exposed.add('spine_lumbar');broken.add('spine_lumbar')}
    else if(h.evisc==='pelvis'){exposed.add('pelvis');broken.add('pelvis')}
    else if(h.evisc==='throat'){exposed.add('spine_cervical');broken.add('spine_cervical')}
    else if(h.evisc==='abdomen_upper'||h.evisc==='abdomen_mid'||h.evisc==='abdomen_lower'){exposed.add('spine_lumbar')}
   }
  }
 }

 const bits=f.loss||0;
 for(const [key,grp] of Object.entries(parts)){
  const regFlag=boneRegion[key];
  let isGone=false;
  if(regFlag&&typeof byFlag!=='undefined'&&byFlag[regFlag]){
   isGone=missing({loss:bits},byFlag[regFlag])
  }
  const vis=!isGone&&(showAll||exposed.has(key));
  grp.visible=vis;
  if(fractures[key])fractures[key].visible=vis&&broken.has(key)
 }
}

// v0.22: Detailed Internal 3D Skull Bones + 10-Fragment Ballistic Head Destruction
const HEAD_FRAGMENTS = [
 { id:'frontal',    label:'Лобная кость',       pos:[0, 0.068, -0.068], scale:[0.056, 0.036, 0.028] },
 { id:'parietalL',  label:'Левая теменная',     pos:[-0.062, 0.072, 0.012], scale:[0.032, 0.048, 0.052] },
 { id:'parietalR',  label:'Правая теменная',    pos:[0.062, 0.072, 0.012],  scale:[0.032, 0.048, 0.052] },
 { id:'occipital',  label:'Затылочная кость',   pos:[0, 0.035, 0.072],  scale:[0.058, 0.048, 0.028] },
 { id:'cheekL',     label:'Левая скула',        pos:[-0.054, -0.018, -0.058], scale:[0.024, 0.026, 0.026] },
 { id:'cheekR',     label:'Правая скула',       pos:[0.054, -0.018, -0.058],  scale:[0.024, 0.026, 0.026] },
 { id:'jaw',        label:'Нижняя челюсть',     pos:[0, -0.076, -0.046], scale:[0.046, 0.024, 0.038] },
 { id:'noseBrow',   label:'Переносица и бровь', pos:[0, 0.028, -0.084], scale:[0.028, 0.028, 0.020] },
 { id:'crownScalp', label:'Свод черепа',        pos:[0, 0.106, 0.004],  scale:[0.056, 0.022, 0.062] },
 { id:'temple',     label:'Височная кость',     pos:[-0.072, 0.018, -0.012], scale:[0.020, 0.034, 0.036] }
];
window.HEAD_FRAGMENTS = HEAD_FRAGMENTS;

function buildInternalSkull(head) {
 if (!head || head.userData.skullGroup) return head?.userData?.skullGroup;
 const res = initSkelRes();
 const sg = new T.Group();
 sg.name = 'internalSkull';
 sg.visible = false; // Revealed beneath deep head wounds or head destruction; ALWAYS hidden in 1P!
 // Cranium dome, frontal brow, orbital sockets, nasal bridge, zygomatic cheeks, maxilla, mandible
 const frags = {};
 for (const fd of HEAD_FRAGMENTS) {
  const m = skelMesh(sg, res.sph, res.boneMat, fd.pos[0], fd.pos[1], fd.pos[2], fd.scale[0], fd.scale[1], fd.scale[2]);
  m.name = 'skull_' + fd.id;
  frags[fd.id] = m;
 }
 // Deep dark orbital sockets & inner cranial cavity
 skelMesh(sg, res.sph, res.marrowMat, 0, 0.024, 0.004, 0.064, 0.072, 0.066);
 for (const s of [-1, 1]) skelMesh(sg, res.sph, res.marrowMat, s * 0.031, 0.014, -0.076, 0.016, 0.014, 0.014);
 head.add(sg);
 head.userData.skullGroup = sg;
 head.userData.skullFrags = frags;
 return sg;
}
window.buildInternalSkull = buildInternalSkull;

const _flyingHeadFrags = [];
function shatterHeadFragments(a, f, count = 10, impulseDir = null) {
 if (!a || !f || !f.head) return 0;
 const res = initSkelRes();
 const sg = f.head.userData.skullGroup || buildInternalSkull(f.head);
 if (sg) sg.visible = true;
 a._shatteredHeadFrags = a._shatteredHeadFrags || new Set();
 f.head.updateWorldMatrix(true, false);
 const headW = f.head.getWorldPosition(V());
 const u = a.under || 0;
 const parent = u ? cellar : city;
 let spawned = 0;
 for (const fd of HEAD_FRAGMENTS) {
  if (spawned >= count) break;
  if (a._shatteredHeadFrags.has(fd.id)) continue;
  a._shatteredHeadFrags.add(fd.id);
  const innerM = f.head.userData.skullFrags?.[fd.id];
  if (innerM) innerM.visible = false;
  const fm = new T.Mesh(res.sph, spawned % 2 === 0 ? res.bloodyBoneMat : res.fractureMat);
  fm.position.copy(headW).add(V(fd.pos[0], fd.pos[1], fd.pos[2]));
  fm.scale.set(fd.scale[0] * 0.92, fd.scale[1] * 0.92, fd.scale[2] * 0.92);
  fm.userData.borrowed = true;
  parent.add(fm);
  const vel = V(fd.pos[0] * 26 + ran(-1.6, 1.6), ran(1.4, 3.8), fd.pos[2] * 26 + ran(-1.6, 1.6));
  if (impulseDir) vel.addScaledVector(impulseDir, 2.8);
  _flyingHeadFrags.push({ mesh: fm, vel, spin: V(ran(-11,11), ran(-11,11), ran(-11,11)), u, age: 0, settled: false });
  if (_flyingHeadFrags.length > 48) {
   const old = _flyingHeadFrags.shift();
   if (old?.mesh?.parent) old.mesh.parent.remove(old.mesh);
  }
  spawned++;
 }
 if (typeof bloodStreamBurst === 'function') bloodStreamBurst(headW, u, 24, true);
 return spawned;
}
window.shatterHeadFragments = shatterHeadFragments;

function tickHeadFragments() {
 for (let i = _flyingHeadFrags.length - 1; i >= 0; i--) {
  const o = _flyingHeadFrags[i];
  if (o.settled) continue;
  o.age += dt;
  o.vel.y -= 9.81 * dt;
  o.mesh.position.addScaledVector(o.vel, dt);
  o.mesh.rotation.x += o.spin.x * dt;
  o.mesh.rotation.y += o.spin.y * dt;
  o.mesh.rotation.z += o.spin.z * dt;
  const gy = levelAt(o.mesh.position.x, o.mesh.position.z, o.mesh.position.y, o.u) + 0.02;
  if (o.mesh.position.y <= gy) {
   o.mesh.position.y = gy;
   o.vel.y = -o.vel.y * 0.28;
   o.vel.x *= 0.55; o.vel.z *= 0.55;
   o.spin.multiplyScalar(0.45);
   if (abs(o.vel.y) < 0.25 && hypot(o.vel.x, o.vel.z) < 0.18) o.settled = true;
  }
  if (o.age > 6) o.settled = true;
 }
}
window.tickHeadFragments = tickHeadFragments;
