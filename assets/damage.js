'use strict';
function scarAttribute(g){
 g.setAttribute('scar',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count*2),2));
 return g
}
function surfaceShader(shader){
 shader.vertexShader='attribute vec2 scar;varying vec2 scarShade;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nscarShade=scar;');
 shader.fragmentShader='varying vec2 scarShade;\n'+shader.fragmentShader
}

const _vertGridCache = new WeakMap();
function _getVertGrid(base) {
 let g = _vertGridCache.get(base);
 if (g) return g;
 const pos = base.attributes.position.array;
 const n = base.attributes.position.count;
 const cell = 0.12, inv = 1 / cell;
 let minX = Infinity, minY = Infinity, minZ = Infinity;
 let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
 for (let i = 0; i < n; i++) {
  const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
  if (x < minX) minX = x; if (x > maxX) maxX = x;
  if (y < minY) minY = y; if (y > maxY) maxY = y;
  if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
 }
 const nx = Math.max(1, Math.floor((maxX - minX) * inv) + 1);
 const ny = Math.max(1, Math.floor((maxY - minY) * inv) + 1);
 const nz = Math.max(1, Math.floor((maxZ - minZ) * inv) + 1);
 const total = nx * ny * nz;
 const counts = new Int32Array(total);
 const cellOf = new Int32Array(n);
 for (let i = 0; i < n; i++) {
  const ix = Math.floor((pos[i * 3] - minX) * inv);
  const iy = Math.floor((pos[i * 3 + 1] - minY) * inv);
  const iz = Math.floor((pos[i * 3 + 2] - minZ) * inv);
  const c = (ix * ny + iy) * nz + iz;
  cellOf[i] = c;
  counts[c]++;
 }
 const offsets = new Int32Array(total + 1);
 for (let c = 0; c < total; c++) offsets[c + 1] = offsets[c] + counts[c];
 const verts = new Int32Array(n);
 const cursor = offsets.slice(0, total);
 for (let i = 0; i < n; i++) verts[cursor[cellOf[i]]++] = i;
 g = { minX, minY, minZ, inv, nx, ny, nz, offsets, verts };
 _vertGridCache.set(base, g);
 return g;
}
function _shallowShareGeo(base, mutablePosScar) {
 const geo = new T.BufferGeometry();
 const src = base.attributes;
 for (const k in src) {
  if (mutablePosScar && (k === 'position' || k === 'scar')) continue;
  geo.setAttribute(k, src[k]);
 }
 if (mutablePosScar) {
  const pArr = new Float32Array(src.position.array);
  geo.setAttribute('position', new T.BufferAttribute(pArr, 3));
  const sArr = src.scar ? new Float32Array(src.scar.array.length) : new Float32Array(src.position.count * 2);
  geo.setAttribute('scar', new T.Float32BufferAttribute(sArr, 2));
  if (src.position.count <= 12000 && src.normal) {
   geo.setAttribute('normal', new T.BufferAttribute(new Float32Array(src.normal.array), 3));
  }
 }
 if (base.index) geo.setIndex(base.index);
 if (base.morphAttributes) {
  geo.morphAttributes = base.morphAttributes;
  geo.morphTargetsRelative = base.morphTargetsRelative;
 }
 if (base.boundingSphere) geo.boundingSphere = base.boundingSphere.clone();
 if (base.boundingBox) geo.boundingBox = base.boundingBox.clone();
 return geo;
}
function releaseWounds(f){
 for(const m of f.interior||[]){
  detachObj(m);
  m.traverse(c=>{if(c.isMesh&&!c.userData.borrowed){if(!c.userData.borrowedGeo&&c.geometry!==quad)c.geometry.dispose();if(!c.userData.borrowedMat)c.material.dispose()}})
 }
 f.interior=[];f.trailKey=null;
 const base=f.baseGeo||(f.hero?mainSuit:skinGeo);
 if(f.skin.geometry!==base&&f.skin.geometry!==f._woundGeo&&f.skin.geometry!==f._lossGeo)f.skin.geometry.dispose();
 f.skin.geometry=base;
 if(f.faceBase){
  const face=f.head.userData.face.mesh;
  if(face.geometry!==f.faceBase&&face.geometry!==f._faceWoundGeo)face.geometry.dispose();
  face.geometry=f.faceBase
 }
}
function applyLoss(f,flags=0){
 flags&=262143;
 if((f.loss||0)===flags&&f.covered===!!prefs.less)return;
 f.loss=flags;f.covered=!!prefs.less;
 releaseWounds(f);
 for(const c of f.caps||[]){detachObj(c);if(c.geometry)c.geometry.dispose()}
 for(const b of f.capBones||[]){detachObj(b)}
 f.caps=[];f.capBones=[];componentVisibility(f);
 if(!flags){if(typeof updateInternalSkeleton==='function')updateInternalSkeleton(null,f);return}
 const base=f.baseGeo||(f.hero?mainSuit:skinGeo);
 const {inside,rim}=partition(base,f.hero,flags,false);
 const geo=(f._lossGeo&&f._lossGeoBase===base)?f._lossGeo:(f._lossGeo=_shallowShareGeo(base,false),f._lossGeoBase=base,f._lossGeo);
 if(base.groups&&base.groups.length){
  const mask=cutRegions(base,f.hero),srcIdx=base.index.array,newIdx=[];
  geo.clearGroups();
  for(const g of base.groups){
   const st=newIdx.length;
   for(let j=g.start;j<g.start+g.count;j+=3){
    const a0=srcIdx[j],b0=srcIdx[j+1],c0=srcIdx[j+2];
    if(!((mask[a0]&flags)&&(mask[b0]&flags)&&(mask[c0]&flags)))newIdx.push(a0,b0,c0);
   }
   if(newIdx.length>st)geo.addGroup(st,newIdx.length-st,g.materialIndex);
  }
  geo.setIndex(newIdx);
 }else geo.setIndex(inside);
 f.skin.geometry=geo;
 const ctr=V(),nrm=V(),p0=V(),p1=V(),a0=V(),b0=V();
 for(const [flag,edge] of Object.entries(rim)){
  const regFlag=Number(flag);
  const reg=byFlag[regFlag];
  const cap=makeCap(f.root,edge);cap.userData.region=regFlag;
  let stump=null;
  if(!prefs.less&&typeof makeBoneStump==='function'&&edge.length>=4){
   const rad=reg?.core?.024:reg?.group==='leg'?.019:.014;
   const len=reg?.core?.068:reg?.group==='leg'?.060:.046;
   stump=makeBoneStump(f.root,rad,len);
   f.capBones.push(stump)
  }
  cap.userData.refresh=()=>{
   cap.userData.fit((i,v)=>f.skin.getVertexPosition(i,v));
   if(stump){
    ctr.set(0,0,0);nrm.set(0,0,0);
    for(let k=0;k<edge.length;k++){f.skin.getVertexPosition(edge[k],p0);ctr.add(p0)}
    ctr.multiplyScalar(1/edge.length);
    for(let k=0;k+1<edge.length;k+=2){
     f.skin.getVertexPosition(edge[k],p0);f.skin.getVertexPosition(edge[k+1],p1);
     a0.subVectors(p0,ctr);b0.subVectors(p1,ctr);nrm.add(a0.cross(b0))
    }
    if(nrm.lengthSq()<1e-6)nrm.set(0,-1,0);else nrm.normalize();
    fitBoneStump(stump,ctr,nrm)
   }
  };
  f.caps.push(cap)
 }
}
function randomDetail(i){const q=sin(39.173*i+.31)*23847.719;return q-Math.floor(q)}
// Each recess follows the remaining boundary triangles after skinning. Three bands
// join the outer fabric to a recessed, irregular base with the same animated rim.
function cavity(f,skin,pairs,radius){
 const N=pairs.length,points=pairs.map(()=>V()),geo=new T.BufferGeometry(),indices=[];
 const position=new T.BufferAttribute(new Float32Array((N*3+1)*3),3).setUsage(T.DynamicDrawUsage);
 const colors=new T.BufferAttribute(new Float32Array((N*3+1)*3),3);
 for(let i=0;i<N;i++){
  const t=randomDetail(pairs[i]);
  colors.setXYZ(i,.052+t*.115,.002,.004);
  colors.setXYZ(i+N,.136+t*.128,.006+t*.018,.012+t*.021);
  colors.setXYZ(i+N*2,.021+t*.045,.001,.003);
  if(i%2===0){
   for(let j of [i,i+N])indices.push(j,j+1,j+N,j+N,j+1,j+N+1);
   indices.push(i+2*N,i+2*N+1,N*3)
  }
 }
 colors.setXYZ(N*3,.009,0,.001);
 geo.setAttribute('position',position);geo.setAttribute('color',colors);geo.setIndex(indices);
 const mesh=new T.Mesh(geo,tissueSurface());mesh.userData.borrowedMat=true;mesh.frustumCulled=false;skin.parent.add(mesh);f.interior.push(mesh);
 const center=V(),normal=V(),work=V(),a=V(),b=V();
 mesh.userData.fit=()=>{
  center.set(0,0,0);normal.set(0,0,0);
  for(let i=0;i<N;i++)center.add(skin.getVertexPosition(pairs[i],points[i]));
  center.multiplyScalar(1/N);
  for(let i=0;i<N;i+=2)normal.add(a.subVectors(points[i],center).cross(b.subVectors(points[i+1],center)));
  normal.normalize().negate();
  const depth=min(.042,radius*.54);
  for(let i=0;i<N;i++){
   const n=randomDetail(pairs[i])*.78;
   position.setXYZ(i,points[i].x,points[i].y,points[i].z);
   work.copy(points[i]).lerp(center,.12+n*.21).addScaledVector(normal,depth*(.16+.24*n));
   position.setXYZ(i+N,work.x,work.y,work.z);
   work.copy(points[i]).lerp(center,.39+n*.29).addScaledVector(normal,depth*(.52+.23*n));
   position.setXYZ(i+2*N,work.x,work.y,work.z);
  }
  work.copy(center).addScaledVector(normal,depth);position.setXYZ(3*N,work.x,work.y,work.z);
  position.needsUpdate=true;geo.computeVertexNormals()
 }
}
let _sharedTissueMat=null;
function tissueSurface(){
 if(_sharedTissueMat)return _sharedTissueMat;
 const mat=capMaterial();
 mat.shininess=61;mat.specular.setHex(0x916f69);
 mat.customProgramCacheKey=()=>'tissue-cavity-01';
 mat.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 localFibers;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlocalFibers=position;');
  s.fragmentShader='varying vec3 localFibers;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 F=localFibers*270.;
   float wave=sin(F.x+F.z*.29+1.8*sin(.49*F.y+.7*sin(.47*F.x)));
   float mottling=sin(F.y+F.z*.73+2.7*wave);
   float rim=1.-abs(dot(normal,normalize(vViewPosition)));
   outgoingLight*=.86+.102*wave+.084*mottling;
   outgoingLight+=vec3(.083,.047,.037)*pow(rim,3.)*(.8+.20*mottling);
   #include <opaque_fragment>`)};
 _sharedTissueMat=mat;
 return mat
}

// ============================================================================
// MULTI-ZONE DISEMBOWELMENT / EVISCERATION (12 INDEPENDENT ZONES, v0.11)
// ============================================================================
const EVISC_ZONES={
 abdomen_upper:{bone:1,out:[0,0,-1],side:[1,0,0],loops:2,loopLen:.22,rad:.013,hang:.075,organ:'stomach_liver',tint:[.22,.024,.022]},
 abdomen_mid:  {bone:1,out:[0,0,-1],side:[1,0,0],loops:3,loopLen:.29,rad:.0135,hang:.105,organ:'mesentery',tint:[.25,.028,.024]},
 abdomen_lower:{bone:0,out:[0,0,-1],side:[1,0,0],loops:3,loopLen:.26,rad:.0128,hang:.115,organ:'bowel_lower',tint:[.23,.024,.022]},
 flank_l:      {bone:1,out:[-.85,0,-.52],side:[0,1,0],loops:2,loopLen:.24,rad:.0122,hang:.09,organ:'flank_l',tint:[.21,.022,.022]},
 flank_r:      {bone:1,out:[.85,0,-.52],side:[0,1,0],loops:2,loopLen:.24,rad:.0122,hang:.09,organ:'flank_r',tint:[.19,.018,.018]},
 chest_center: {bone:2,out:[0,0,-1],side:[1,0,0],loops:0,loopLen:0,rad:0,hang:0,organ:'heart',tint:[.26,.02,.02]},
 chest_l:      {bone:2,out:[-.35,0,-.94],side:[1,0,0],loops:0,loopLen:0,rad:0,hang:0,organ:'lung_l',tint:[.20,.022,.024]},
 chest_r:      {bone:2,out:[.35,0,-.94],side:[1,0,0],loops:0,loopLen:0,rad:0,hang:0,organ:'lung_r',tint:[.20,.022,.024]},
 upper_back:   {bone:2,out:[0,0,1],side:[1,0,0],loops:0,loopLen:0,rad:0,hang:0,organ:'spine_thoracic',tint:[.18,.016,.016]},
 lower_back:   {bone:1,out:[0,0,1],side:[1,0,0],loops:1,loopLen:.18,rad:.011,hang:.06,organ:'spine_lumbar',tint:[.20,.018,.018]},
 pelvis:       {bone:0,out:[0,-.25,-.96],side:[1,0,0],loops:2,loopLen:.22,rad:.012,hang:.10,organ:'pelvis_viscera',tint:[.22,.022,.022]},
 throat:       {bone:3,out:[0,0,-1],side:[1,0,0],loops:0,loopLen:0,rad:0,hang:0,organ:'trachea',tint:[.24,.025,.025]}
};

// Dynamic Verlet-simulated soft visceral/intestinal loops anchored at any body cavity vertex.
function exposeVisceraLoops(f,id,cfg){
 const layers=prefs.low?min(1,cfg.loops):cfg.loops;
 for(let layer=0;layer<layers;layer++){
  const n=12,rings=n*3,m=9,geo=new T.BufferGeometry(),idx=[];
  const position=new T.BufferAttribute(new Float32Array((rings+1)*m*3),3).setUsage(T.DynamicDrawUsage);
  const colors=new T.BufferAttribute(new Float32Array((rings+1)*m*3),3);
  const [cr,cg,cb]=cfg.tint;
  for(let j=0;j<=rings;j++)for(let k=0;k<m;k++){
   let i=j*m+k,t=.73+.18*cos(j*.84+k*.6)+.13*randomDetail(i*4+layer);
   colors.setXYZ(i,t*(cr-.024*layer),t*cg,t*cb);
   const next=j*m+(k+1)%m;
   if(j)idx.push(i-m,next-m,i,next-m,next,i)
  }
  geo.setAttribute('position',position);geo.setAttribute('color',colors);geo.setIndex(idx);
  const obj=new T.Mesh(geo,tissueSurface());obj.userData.borrowedMat=true;obj.frustumCulled=false;f.root.add(obj);f.interior.push(obj);
  const pts=Array.from({length:n+1},()=>V()),prev=pts.map(()=>V()),A=V(),B=V(),q=V(),v=V(),tangent=V(),u=V(),w=V();
  const rail=new T.CatmullRomCurve3(pts),smooth=Array.from({length:rings+1},()=>V());
  const len=(cfg.loopLen+layer*.085)/n,side=V(),out=V(),mid=V(),inv=new T.Matrix4();
  const outLocal=V(...cfg.out).normalize(),sideLocal=V(...cfg.side).normalize();
  let last=-1;
  obj.userData.fit=()=>{
   const bone=f.r[cfg.bone];
   mid.copy(f.skin.getVertexPosition(id,q)).applyMatrix4(f.root.matrixWorld);
   side.copy(sideLocal).transformDirection(bone.matrixWorld);
   out.copy(outLocal).transformDirection(bone.matrixWorld);
   A.copy(mid).addScaledVector(side,-.034+layer*.011).addScaledVector(out,-.012);
   B.copy(mid).addScaledVector(side,.012+layer*.013).addScaledVector(out,-.009);
   const start=last<0||last>now||A.distanceTo(pts[0])>.53;
   if(start){
    for(let j=0;j<=n;j++){
     const k=j/n;
     pts[j].lerpVectors(A,B,k).addScaledVector(side,-.036*sin(k*TAU)+.01*layer*sin(k*PI)).addScaledVector(out,(.056+.016*layer)*sin(PI*k));
     pts[j].y-=sin(PI*k)*(cfg.hang+.046*layer);
     prev[j].copy(pts[j])
    }
   }
   const d=clamp(now-last,0,.033);last=now;
   if(d>0)for(let j=1;j<n;j++){
    v.subVectors(pts[j],prev[j]).multiplyScalar(.902).clampLength(0,.032);prev[j].copy(pts[j]);
    pts[j].add(v);pts[j].y-=9.81*d*d
   }
   const base=f.root.position.y+.016;
   pts[0].copy(A);pts[n].copy(B);
   for(let k=0;k<7;k++){
    for(let i=0;i<n;i++){
     const j=k%2?n-1-i:i;
     v.subVectors(pts[j+1],pts[j]);
     v.multiplyScalar((1-len/max(v.length(),1e-6))*(j===0||j===n-1?1:.5));
     if(j)pts[j].add(v);if(j<n-1)pts[j+1].sub(v)
    }
    for(let j=1;j<n;j++){
     const h=j/n,s=sin(PI*h);
     const q0=pts[j];
     const reach=.054+.014*layer;
     const depth=v.subVectors(q0,mid).dot(out);
     const arc=reach*min(1,s*1.86);
     if(depth<arc)q0.addScaledVector(out,(arc-depth)*.79);
     const separation=v.subVectors(q0,mid).dot(side);
     const curl=-.036*sin(h*TAU)+.030*(layer-1)*s+.012*sin(h*PI*3+layer)*s;
     q0.addScaledVector(side,(curl-separation)*.044);
     q0.lerp(v.lerpVectors(pts[j-1],pts[j+1],.5),.082);
     q0.y=max(q0.y,base)
    }
   }
   inv.copy(f.root.matrixWorld).invert();
   for(let j=0;j<=rings;j++)rail.getPoint(j/rings,smooth[j]);
   u.copy(out);
   for(let j=0;j<=rings;j++){
    tangent.subVectors(smooth[min(rings,j+1)],smooth[max(0,j-1)]).normalize();
    u.addScaledVector(tangent,-u.dot(tangent));
    if(u.lengthSq()<1e-5)u.crossVectors(tangent,abs(tangent.z)>.89?ex:ez);
    u.normalize();w.crossVectors(tangent,u).normalize();
    const rad=(cfg.rad+.0009*cos(j*1.18+layer)+.0013*sin(j*.37+layer))*(.7+.3*min(1,j/4,(rings-j)/4));
    for(let k=0;k<m;k++){
     q.copy(smooth[j]).addScaledVector(u,rad*cos(TAU*k/m)).addScaledVector(w,rad*sin(TAU*k/m)).applyMatrix4(inv);
     position.setXYZ(j*m+k,q.x,q.y,q.z)
    }
   }
   position.needsUpdate=true;geo.computeVertexNormals()
  }
 }
}

// Sculpted wet specular internal organs anchored to each evisceration cavity.
function exposeOrganMass(f,id,cfg){
 const R=typeof initSkelRes==='function'?initSkelRes():null;
 const g=new T.Group();
 g.frustumCulled=false;
 f.root.add(g);f.interior.push(g);
 const organMat=window._sharedOrganMat||(window._sharedOrganMat=new T.MeshPhongMaterial({color:0x4b0b0c,specular:0xa85552,shininess:82}));
 const darkOrganMat=window._sharedDarkOrganMat||(window._sharedDarkOrganMat=new T.MeshPhongMaterial({color:0x2e0809,specular:0x884240,shininess:72}));
 const vesselMat=window._sharedVesselMat||(window._sharedVesselMat=new T.MeshPhongMaterial({color:0x660e11,specular:0xbb605c,shininess:90}));
 const addBlob=(mat,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0)=>{
  const m=new T.Mesh(R?R.sph:new T.SphereGeometry(1,8,6),mat);
  m.position.set(x,y,z);m.scale.set(sx,sy,sz);
  if(rx||ry||rz)m.rotation.set(rx,ry,rz);
  m.userData.borrowedMat=true;if(R)m.userData.borrowed=true;
  g.add(m);return m
 };
 let pulseTarget=null;
 if(cfg.organ==='heart'){
  // Pulsing heart + aorta & torn thoracic rim
  pulseTarget=addBlob(vesselMat,-.006,.004,-.006,.030,.038,.026,.15,0,.22);
  addBlob(darkOrganMat,.016,.024,-.002,.010,.028,.010,0,0,-.25);
  addBlob(organMat,-.022,-.012,.004,.024,.022,.018);
 }else if(cfg.organ==='lung_l'||cfg.organ==='lung_r'){
  const s=cfg.organ==='lung_l'?-1:1;
  addBlob(darkOrganMat,s*.006,.008,-.004,.034,.048,.026,0,0,s*.15);
  addBlob(organMat,s*-.010,-.016,-.008,.024,.028,.020);
 }else if(cfg.organ==='stomach_liver'){
  addBlob(darkOrganMat,.022,.012,-.008,.038,.028,.024,0,0,-.22); // liver lobe
  addBlob(organMat,-.020,-.006,-.010,.030,.026,.022,0,0,.3);   // stomach bulge
 }else if(cfg.organ==='flank_l'||cfg.organ==='flank_r'){
  const s=cfg.organ==='flank_l'?-1:1;
  addBlob(darkOrganMat,0,.008,-.004,.028,.034,.024);
  addBlob(organMat,s*.008,-.014,-.006,.022,.024,.020);
 }else if(cfg.organ==='trachea'){
  const cartMat=window._sharedCartMat||(window._sharedCartMat=new T.MeshPhongMaterial({color:0xb89e92,specular:0x775550,shininess:52}));
  for(let k=0;k<4;k++){
   const ring=new T.Mesh(R?R.cyl:new T.CylinderGeometry(1,1,1,8,1),cartMat);
   ring.position.set(0,-.015+k*.010,-.004);
   ring.scale.set(.014,.006,.013);
   ring.userData.borrowedMat=true;if(R)ring.userData.borrowed=true;
   g.add(ring)
  }
  addBlob(vesselMat,-.015,0,-.002,.007,.026,.007);
  addBlob(vesselMat,.015,0,-.002,.007,.026,.007);
 }else if(cfg.organ==='spine_thoracic'||cfg.organ==='spine_lumbar'){
  addBlob(darkOrganMat,-.020,0,-.004,.020,.038,.014);
  addBlob(darkOrganMat,.020,0,-.004,.020,.038,.014);
 }else{
  addBlob(organMat,0,-.006,-.008,.032,.026,.022);
  addBlob(darkOrganMat,.016,.008,-.004,.022,.020,.018);
 }
 const vPos=V(),outLocal=V(...cfg.out).normalize(),q=new T.Quaternion();
 g.userData.fit=()=>{
  f.skin.getVertexPosition(id,vPos);
  const inset=(cfg.organ==='heart'||cfg.organ==='lung_l'||cfg.organ==='lung_r')?-.026:-.008;
  g.position.copy(vPos).addScaledVector(outLocal,inset);
  q.copy(f.r[cfg.bone].quaternion);
  g.quaternion.copy(q);
  if(pulseTarget){
   const beat=1+.08*Math.pow(max(0,sin(now*7.2)),4);
   pulseTarget.scale.set(.030*beat,.038*beat,.026*beat)
  }
 }
}

function exposeEviscZone(f,zoneKey,vertexId){
 const cfg=EVISC_ZONES[zoneKey]||EVISC_ZONES.abdomen_mid;
 if(cfg.organ)exposeOrganMass(f,vertexId,cfg);
 if(cfg.loops>0)exposeVisceraLoops(f,vertexId,cfg)
}
// Keep legacy exposeAbdomen name as alias for backwards compatibility
function exposeAbdomen(f,id){exposeEviscZone(f,'abdomen_mid',id)}

// v0.35 setting «Серьёзные раны»: OFF renders deep/open/eviscerated wounds as ordinary small wounds (visual only)
function severeWoundsOff(){return typeof prefs!=='undefined'&&prefs.severeWounds===false}
function mildWoundView(list){
 if(!severeWoundsOff())return list;
 return list.map(h=>(h.deep||h.open||h.evisc||h.fractured||(h.r||0)>.034)?{...h,deep:false,open:false,evisc:null,fractured:false,r:Math.min(h.r||.028,.03)}:h);
}
function woundMesh(f,base,skin,history,face){
 if(!history.length)return;
 const src=base.attributes,nVerts=src.position.count;
 const cacheKey=face?'_faceWoundGeo':'_woundGeo';
 const baseKey=face?'_faceWoundGeoBase':'_woundGeoBase';
 let geo=f[cacheKey];
 if(!geo||f[baseKey]!==base){
  geo=_shallowShareGeo(base,true);
  f[cacheKey]=geo;f[baseKey]=base;
 }
 const g=geo.attributes;
 const srcPos=src.position.array,dstPos=g.position.array;
 const srcNrm=src.normal?src.normal.array:null;
 const dstScar=g.scar.array;
 dstPos.set(srcPos);
 dstScar.fill(0);
 const mask=face?null:cutRegions(base,f.hero);
 const grid=_getVertGrid(base);
 const cuts=(!f._cutsBuf||f._cutsBuf.length<nVerts)?(f._cutsBuf=new Int32Array(nVerts)):f._cutsBuf;
 cuts.fill(0);
 const pits=[];
 const eviscHits=new Map();
 const p0=V(),pt=V();
 const lossBits=f.loss||0;
 for(const h of history){
  if(face){
   if(h.ids&&h.weights){
    p0.set(0,0,0);
    for(let k=0;k<3;k++)p0.addScaledVector(pt.fromBufferAttribute(src.position,h.ids[k]),h.weights[k])
   }else p0.set((.511-h.uv[0])/2.5,(h.uv[1]-.554)/2.58,-.092)
  }else p0.set(h.x,h.y,h.z);
  const deep=!!h.deep||!!h.open||!!h.evisc||h.r>.092,rad=face?min(.048,h.r*.62):h.r;
  const rCut=rad*1.36,rCut2=rCut*rCut,rSearch=rad*1.65,rSearch2=rSearch*rSearch;
  let best2=Infinity,nearest=-1;
  const gap=deep&&!face&&rad>=.036;
  if(gap)pits.push(rad);
  const invRad=1/max(.001,rad);
  const maxDepth=deep?min(face?.019:.040,.54*rad):min(.006,rad*.114);
  const px=p0.x,py=p0.y,pz=p0.z;
  const processVert=(i)=>{
   if(mask&&(lossBits&mask[i]))return;
   const i3=i*3;
   const vx=srcPos[i3],vy=srcPos[i3+1],vz=srcPos[i3+2];
   if(h.rejoined&&(abs(vx)>.18||(mask&&mask[i]&4095)))return;
   let d2;
   if(h.rejoined){const dy=vy-py;d2=dy*dy;}
   else{const dx=vx-px,dy=vy-py,dz=vz-pz;d2=dx*dx+dy*dy+dz*dz;}
   if(d2<best2){best2=d2;nearest=i}
   if(d2>rCut2)return;
   const d=Math.sqrt(d2);
   const ratio=d*invRad+.15*(randomDetail(i)-.5),intensity=clamp(1.2-ratio);
   const i2=i*2;
   if(intensity>dstScar[i2])dstScar[i2]=intensity;
   if(deep&&intensity>dstScar[i2+1])dstScar[i2+1]=intensity;
   if(gap&&ratio<.52)cuts[i]=pits.length;
   const depth=maxDepth*intensity*intensity;
   const ddx=vx-dstPos[i3],ddy=vy-dstPos[i3+1],ddz=vz-dstPos[i3+2];
   if(depth*depth>ddx*ddx+ddy*ddy+ddz*ddz&&srcNrm){
    dstPos[i3]=vx-srcNrm[i3]*depth;
    dstPos[i3+1]=vy-srcNrm[i3+1]*depth;
    dstPos[i3+2]=vz-srcNrm[i3+2]*depth;
   }
  };
  if(h.rejoined){
   const iy0=max(0,Math.floor((py-rSearch-grid.minY)*grid.inv));
   const iy1=min(grid.ny-1,Math.floor((py+rSearch-grid.minY)*grid.inv));
   for(let ix=0;ix<grid.nx;ix++){
    for(let iy=iy0;iy<=iy1;iy++){
     for(let iz=0;iz<grid.nz;iz++){
      const c=(ix*grid.ny+iy)*grid.nz+iz;
      for(let k=grid.offsets[c],ke=grid.offsets[c+1];k<ke;k++)processVert(grid.verts[k]);
     }
    }
   }
  }else{
   const ix0=max(0,Math.floor((px-rSearch-grid.minX)*grid.inv));
   const ix1=min(grid.nx-1,Math.floor((px+rSearch-grid.minX)*grid.inv));
   const iy0=max(0,Math.floor((py-rSearch-grid.minY)*grid.inv));
   const iy1=min(grid.ny-1,Math.floor((py+rSearch-grid.minY)*grid.inv));
   const iz0=max(0,Math.floor((pz-rSearch-grid.minZ)*grid.inv));
   const iz1=min(grid.nz-1,Math.floor((pz+rSearch-grid.minZ)*grid.inv));
   for(let ix=ix0;ix<=ix1;ix++){
    for(let iy=iy0;iy<=iy1;iy++){
     for(let iz=iz0;iz<=iz1;iz++){
      const c=(ix*grid.ny+iy)*grid.nz+iz;
      for(let k=grid.offsets[c],ke=grid.offsets[c+1];k<ke;k++)processVert(grid.verts[k]);
     }
    }
   }
  }
  if(nearest>=0&&best2<rSearch2){
   const n2=nearest*2;
   if(dstScar[n2]<.77)dstScar[n2]=.77;
   if(gap)cuts[nearest]=pits.length;
   if(!face&&(h.evisc||h.open)){
    let ek=h.evisc;
    if(!ek&&typeof anatomicalZoneAt==='function'){
     const az=anatomicalZoneAt(h);ek=az?.evisc
    }
    if(!ek&&p0.z<0&&p0.y>.894&&p0.y<1.111&&abs(p0.x)<.134)ek='abdomen_mid';
    if(ek&&EVISC_ZONES[ek]&&!eviscHits.has(ek))eviscHits.set(ek,nearest)
   }
  }
 }
 g.position.needsUpdate=true;
 g.scar.needsUpdate=true;
 if(!face){
  if(pits.length>0){
   const input=lossBits?partition(base,f.hero,lossBits,false).inside:base.index.array;
   const len=input.length;
   const triBuf=(!f._triBuf||f._triBuf.length<len)?(f._triBuf=new Uint32Array(len)):f._triBuf;
   let tLen=0;
   const rings=pits.map(()=>[]);
   for(let j=0;j<len;j+=3){
    const a=input[j],b=input[j+1],c=input[j+2],A=cuts[a],B=cuts[b],C=cuts[c];
    if(!A&&!B&&!C){triBuf[tLen++]=a;triBuf[tLen++]=b;triBuf[tLen++]=c;}
    else if(A&&!B&&!C)rings[A-1].push(b,c);
    else if(!A&&B&&!C)rings[B-1].push(c,a);
    else if(!A&&!B&&C)rings[C-1].push(a,b);
   }
   geo.setIndex(new T.BufferAttribute(triBuf.subarray(0,tLen),1));
   for(let i=0;i<pits.length;i++)if(rings[i].length>=6)cavity(f,skin,rings[i],pits[i]);
  }else if(lossBits){
   geo.setIndex(partition(base,f.hero,lossBits,false).inside);
  }else if(geo.index!==base.index){
   geo.setIndex(base.index);
  }
  for(const [zoneKey,vertId] of eviscHits.entries())exposeEviscZone(f,zoneKey,vertId)
 }
 // Throttle expensive full-mesh computeVertexNormals on high-poly meshes during multi-wound blasts
 if(nVerts<=2800){geo.computeVertexNormals();g.normal.needsUpdate=true;}
 else if(nVerts<=12000){const _nt=performance.now();if(!window._lastHeavyNormT||_nt-window._lastHeavyNormT>120){window._lastHeavyNormT=_nt;geo.computeVertexNormals();g.normal.needsUpdate=true;}}
 skin.geometry=geo
}

let _headWoundTex=null,_headStreakTex=null;
function _getHeadWoundTex(){
 if(!_headWoundTex)_headWoundTex=canvasTex(128,128,c=>{
  c.clearRect(0,0,128,128);
  // Realistic bruised dark-crimson laceration / bullet entry hole
  const g=c.createRadialGradient(64,64,6,64,64,54);
  g.addColorStop(0,'rgba(16,1,3,0.98)');
  g.addColorStop(0.28,'rgba(68,5,9,0.94)');
  g.addColorStop(0.55,'rgba(74,6,8,0.68)');
  g.addColorStop(0.80,'rgba(72,14,20,0.26)');
  g.addColorStop(1,'rgba(48,8,12,0)');
  c.fillStyle=g;c.beginPath();c.arc(64,64,54,0,TAU);c.fill();
  c.fillStyle='#140102';c.beginPath();
  for(let i=0;i<=14;i++){
   const a=(i/14)*TAU,r=15+Math.sin(i*3.7)*5+(i%3?2:-3);
   const x=64+cos(a)*r,y=64+sin(a)*r;
   i===0?c.moveTo(x,y):c.lineTo(x,y);
  }
  c.closePath();c.fill();
 });
 return _headWoundTex;
}
function _getHeadStreakTex(){
 if(!_headStreakTex)_headStreakTex=canvasTex(64,128,c=>{
  c.clearRect(0,0,64,128);
  const g=c.createLinearGradient(0,0,0,128);
  g.addColorStop(0,'rgba(74,6,8,0.92)');
  g.addColorStop(0.55,'rgba(82,5,9,0.72)');
  g.addColorStop(1,'rgba(54,3,6,0)');
  c.fillStyle=g;
  c.beginPath();c.moveTo(28,0);c.quadraticCurveTo(33,44,30,128);c.lineTo(25,128);c.quadraticCurveTo(23,50,26,0);c.fill();
  c.beginPath();c.moveTo(35,4);c.quadraticCurveTo(39,36,36,88);c.lineTo(32,88);c.quadraticCurveTo(32,40,34,4);c.fill();
 });
 return _headStreakTex;
}
function _uprightQuat(nrm){
 const z=nrm.clone().normalize();
 let up=V(0,1,0);
 if(abs(z.dot(up))>0.95)up=V(0,0,-1);
 const x=V().crossVectors(up,z).normalize();
 const y=V().crossVectors(z,x).normalize();
 return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));
}
let _sharedWoundMat=null,_sharedStreakMat=null,_sharedFragGeo=null,_sharedFragMatA=null,_sharedFragMatB=null;
function _getSharedWoundMat(){
 if(!_sharedWoundMat)_sharedWoundMat=new T.MeshBasicMaterial({
  map:_getHeadWoundTex(),transparent:true,opacity:0.96,
  depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-4
 });
 return _sharedWoundMat;
}
function _getSharedStreakMat(){
 if(!_sharedStreakMat)_sharedStreakMat=new T.MeshBasicMaterial({
  map:_getHeadStreakTex(),transparent:true,opacity:0.88,
  depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3
 });
 return _sharedStreakMat;
}
function prewarmWoundResources(){
 _getSharedWoundMat();_getSharedStreakMat();tissueSurface();
 if(typeof getBloodCardMat==='function')getBloodCardMat(0);
 if(!_sharedFragMatA)_sharedFragMatA=new T.MeshPhongMaterial({color:0x4a0608,shininess:53});
 if(!_sharedFragMatB)_sharedFragMatB=new T.MeshPhongMaterial({color:0x320305,shininess:53});
 if(!_sharedFragGeo)_sharedFragGeo=new T.IcosahedronGeometry(.024,1);
 const warm=[
  new T.Mesh(quad,_getSharedWoundMat()),
  new T.Mesh(quad,_getSharedStreakMat()),
  new T.Mesh(_sharedFragGeo,_sharedFragMatA),
  new T.Mesh(_sharedFragGeo,window._sharedOrganMat||(window._sharedOrganMat=new T.MeshPhongMaterial({color:0x4b0b0c,specular:0xa85552,shininess:82}))),
  new T.Mesh(_sharedFragGeo,window._sharedCartMat||(window._sharedCartMat=new T.MeshPhongMaterial({color:0xb89e92,specular:0x775550,shininess:52})))
 ];
 const tg=new T.BufferGeometry();
 tg.setAttribute('position',new T.Float32BufferAttribute([0,0,0,.01,0,0,0,.01,0],3));
 tg.setAttribute('color',new T.Float32BufferAttribute([.5,0,0,.5,0,0,.5,0,0],3));
 tg.computeVertexNormals();
 const tm=new T.Mesh(tg,tissueSurface());tm.userData.borrowedMat=true;
 warm.push(tm);
 if(typeof getBloodCardMat==='function'){for(let vi=0;vi<4;vi++)warm.push(new T.Mesh(quad,getBloodCardMat(vi)));}
 if(typeof capMaterial==='function')warm.push(new T.Mesh(tg,capMaterial()));
 if(typeof getSeveredLimbMat==='function'){warm.push(new T.Mesh(tg,getSeveredLimbMat(true)));warm.push(new T.Mesh(tg,getSeveredLimbMat(false)));}
 if(typeof initSkelRes==='function'){const sr=initSkelRes();if(sr?.boneMat)warm.push(new T.Mesh(quad,sr.boneMat));if(sr?.marrowMat)warm.push(new T.Mesh(quad,sr.marrowMat));if(sr?.stumpMat)warm.push(new T.Mesh(sr.stumpGeo,sr.stumpMat));}
 return warm;
}

let _conformWoundMat=null;
function _getConformWoundMat(){
 if(!_conformWoundMat)_conformWoundMat=new T.MeshBasicMaterial({
  map:_getHeadWoundTex(),transparent:true,opacity:0.98,
  depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-8,polygonOffsetUnits:-8
 });
 return _conformWoundMat;
}
function _woundCenterOnMesh(mesh,h,face){
 const pos=mesh.geometry.attributes.position;
 const cands=[];
 if(!face)cands.push([h.x,h.y,h.z]);
 else {
  if(h.face)cands.push(h.face);
  cands.push([h.x,h.y,h.z]);
  if(h.uv)cands.push([(.511-h.uv[0])/2.5,(h.uv[1]-.554)/2.58,-.092]);
 }
 let best=null,bestD=Infinity;
 for(const c of cands){
  if(!c||c.length<3)continue;
  let d=Infinity;
  const step=Math.max(1,Math.floor(pos.count/2500));
  for(let i=0;i<pos.count;i+=step){
   const dx=pos.getX(i)-c[0],dy=pos.getY(i)-c[1],dz=pos.getZ(i)-c[2];
   const dd=dx*dx+dy*dy+dz*dz;
   if(dd<d)d=dd;
  }
  if(d<bestD){bestD=d;best=c;}
 }
 return best||[h.x||0,h.y||0,h.z||0];
}
function _woundTriCache(geo){
 if(geo.userData._woundTris)return geo.userData._woundTris;
 const pos=geo.attributes.position,nrm=geo.attributes.normal,idx=geo.index;
 const triCount=idx?idx.count/3:pos.count/3;
 const tris=new Array(triCount);
 for(let t=0;t<triCount;t++){
  const ia=idx?idx.getX(t*3):t*3;
  const ib=idx?idx.getX(t*3+1):t*3+1;
  const ic=idx?idx.getX(t*3+2):t*3+2;
  const ax=pos.getX(ia),ay=pos.getY(ia),az=pos.getZ(ia);
  const bx=pos.getX(ib),by=pos.getY(ib),bz=pos.getZ(ib);
  const cx=pos.getX(ic),cy=pos.getY(ic),cz=pos.getZ(ic);
  const abx=bx-ax,aby=by-ay,abz=bz-az,acx=cx-ax,acy=cy-ay,acz=cz-az;
  let nx=aby*acz-abz*acy, ny=abz*acx-abx*acz, nz=abx*acy-aby*acx;
  const nl=Math.hypot(nx,ny,nz);
  if(nl<1e-6){tris[t]=null;continue;}
  nx/=nl;ny/=nl;nz/=nl;
  tris[t]={ia,ib,ic,cx:(ax+bx+cx)/3,cy:(ay+by+cy)/3,cz:(az+bz+cz)/3,nx,ny,nz};
 }
 geo.userData._woundTris=tris;
 return tris;
}
function _buildConformWoundPatch(srcMesh,wounds,face){
 if(!srcMesh||!srcMesh.geometry||!wounds||!wounds.length)return null;
 const geo=srcMesh.geometry;
 const pos=geo.attributes.position,nrm=geo.attributes.normal;
 const si=geo.attributes.skinIndex,sw=geo.attributes.skinWeight;
 const idx=geo.index;
 const triCount=idx?idx.count/3:pos.count/3;
 const outP=[],outN=[],outUV=[],outSI=[],outSW=[];
 const prepared=wounds.map(h=>{
  const c=_woundCenterOnMesh(srcMesh,h,face);
  const rad=Math.max(face?0.018:0.022,Math.min(face?0.055:0.085,h.r|| (face?0.034:0.042)));
  return {c,rad,reach:rad*1.28};
 });
 const triCache=_woundTriCache(geo);
 for(let t=0;t<triCache.length;t++){
  const tri=triCache[t];
  if(!tri)continue;
  const ia=tri.ia,ib=tri.ib,ic=tri.ic;
  const cx=tri.cx,cy=tri.cy,cz=tri.cz;
  const fn={x:tri.nx,y:tri.ny,z:tri.nz};
  let chosen=null,chosenD=Infinity;
  for(const w of prepared){
   const dx=cx-w.c[0],dy=cy-w.c[1],dz=cz-w.c[2];
   const d=Math.sqrt(dx*dx+dy*dy+dz*dz);
   if(d>w.reach||d>=chosenD)continue;
   // keep the patch on the struck side: reject triangles facing away from the wound centre
   const ox=cx-w.c[0],oy=cy-w.c[1],oz=cz-w.c[2];
   if(fn.x*ox+fn.y*oy+fn.z*oz< -0.002 && d>w.rad*0.35)continue;
   chosen=w;chosenD=d;
  }
  if(!chosen)continue;
  const c=chosen.c,rad=chosen.rad;
  let nx=0,ny=0,nz=0;
  if(nrm){nx=nrm.getX(ia)+nrm.getX(ib)+nrm.getX(ic);ny=nrm.getY(ia)+nrm.getY(ib)+nrm.getY(ic);nz=nrm.getZ(ia)+nrm.getZ(ib)+nrm.getZ(ic);}
  else {nx=fn.x;ny=fn.y;nz=fn.z;}
  const nl=Math.hypot(nx,ny,nz)||1;nx/=nl;ny/=nl;nz/=nl;
  let tx=0,ty=1,tz=0;
  if(Math.abs(ny)>0.92){tx=1;ty=0;tz=0;}
  let bx=ny*tz-nz*ty, by=nz*tx-nx*tz, bz=nx*ty-ny*tx;
  let bl=Math.hypot(bx,by,bz)||1;bx/=bl;by/=bl;bz/=bl;
  let ux=by*nz-bz*ny, uy=bz*nx-bx*nz, uz=bx*ny-by*nx;
  const ul=Math.hypot(ux,uy,uz)||1;ux/=ul;uy/=ul;uz/=ul;
  const ids=[ia,ib,ic];
  for(const vi of ids){
   const px=pos.getX(vi),py=pos.getY(vi),pz=pos.getZ(vi);
   const nnx=nrm?nrm.getX(vi):fn.x, nny=nrm?nrm.getY(vi):fn.y, nnz=nrm?nrm.getZ(vi):fn.z;
   const lift=0.0016;
   outP.push(px+nnx*lift, py+nny*lift, pz+nnz*lift);
   outN.push(nnx,nny,nnz);
   const dx=px-c[0],dy=py-c[1],dz=pz-c[2];
   const span=rad*2.05;
   outUV.push(0.5+(dx*bx+dy*by+dz*bz)/span, 0.5+(dx*ux+dy*uy+dz*uz)/span);
   if(si&&sw){
    outSI.push(si.getX(vi),si.getY(vi),si.getZ(vi),si.getW(vi));
    outSW.push(sw.getX(vi),sw.getY(vi),sw.getZ(vi),sw.getW(vi));
   }
  }
 }
 if(outP.length<9)return null;
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(outP,3));
 g.setAttribute('normal',new T.Float32BufferAttribute(outN,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(outUV,2));
 let mesh;
 if(srcMesh.isSkinnedMesh&&si&&sw&&srcMesh.skeleton){
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(outSI,4));
  g.setAttribute('skinWeight',new T.Float32BufferAttribute(outSW,4));
  mesh=new T.SkinnedMesh(g,_getConformWoundMat());
  mesh.bind(srcMesh.skeleton,srcMesh.bindMatrix);
 }else mesh=new T.Mesh(g,_getConformWoundMat());
 mesh.position.copy(srcMesh.position);
 mesh.quaternion.copy(srcMesh.quaternion);
 mesh.scale.copy(srcMesh.scale);
 mesh.frustumCulled=false;
 mesh.renderOrder=6;
 mesh.castShadow=false;
 mesh.receiveShadow=false;
 mesh.userData.conformWound=true;
 mesh.userData.borrowedMat=true;
 (srcMesh.parent||srcMesh).add(mesh);
 return mesh;
}

function _attachWoundDecal(parent,posArr,normArr,radius,withStreak,f,isBody=false){
 const pos=V(posArr[0],posArr[1],posArr[2]);
 if(isBody){
  const radXZ=hypot(pos.x,pos.z);
  const maxRad=parent===f.r?.[2]||parent===f.r?.[1]||parent===f.r?.[0]?0.145:0.072;
  if(radXZ>maxRad){const s=maxRad/radXZ;pos.x*=s;pos.z*=s;}
 }
 let nrm;
 if(normArr){
  nrm=V(normArr[0],normArr[1],normArr[2]);
 }else if(isBody){
  // Outward radial normal in XZ so body decals never point straight up along the bone
  nrm=V(pos.x,pos.y*0.18,pos.z);
 }else{
  nrm=pos.clone();
 }
 if(nrm.lengthSq()<0.0004)nrm.set(0,0,-1);
 else nrm.normalize();
 const sz=isBody?(radius<=0.03?clamp(radius*1.15,0.020,0.034):clamp(radius*1.52,0.042,0.088)):clamp(radius*1.08,0.022,0.046);
 const lift=isBody?0.0032:0.0022;
 let uq=_uprightQuat(nrm);
 const wMesh=new T.Mesh(quad,_getSharedWoundMat());
 wMesh.userData.borrowedGeo=true;
 wMesh.userData.borrowedMat=true;
 wMesh.position.copy(pos).addScaledVector(nrm,lift);
 wMesh.quaternion.copy(uq);
 wMesh.scale.set(sz,sz*0.92,1);
 wMesh.renderOrder=4;
 if(!isBody)wMesh.userData.isHeadWound=true;
 parent.add(wMesh);
 f.interior.push(wMesh);
 if(withStreak){
  const sMesh=new T.Mesh(quad,_getSharedStreakMat());
  sMesh.userData.borrowedGeo=true;
  sMesh.userData.borrowedMat=true;
  const sLen=sz*(isBody?(radius<=0.03?2.2:3.1):3.8);
  let flow=V(0,-1,0);
  if(parent.getWorldQuaternion){
   parent.updateWorldMatrix(true,false);
   const pq=parent.getWorldQuaternion(new T.Quaternion());
   const inv=pq.clone().invert();
   flow.applyQuaternion(inv);
   const nLocal=nrm.clone().applyQuaternion(inv);
   flow.addScaledVector(nLocal,-flow.dot(nLocal));
   if(flow.lengthSq()<1e-5)flow.set(0,-1,0);
   flow.normalize();
   const yA=flow.clone().negate();
   const zA=nLocal.clone().normalize();
   yA.addScaledVector(zA,-yA.dot(zA));
   if(yA.lengthSq()<1e-6)yA.set(0,1,0);
   yA.normalize();
   const xA=V().crossVectors(yA,zA).normalize();
   uq=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(xA,yA,zA));
   wMesh.quaternion.copy(uq);
  }
  sMesh.position.copy(pos).addScaledVector(nrm,lift-0.0014).addScaledVector(flow,sLen*0.46);
  sMesh.quaternion.copy(uq);
  sMesh.scale.set(sz*(isBody?0.62:0.74),sLen,1);
  sMesh.renderOrder=3;
  if(!isBody)sMesh.userData.isHeadWound=true;
  parent.add(sMesh);
  f.interior.push(sMesh);
 }
}
function _nearestVertOnBase(base,x,y,z){
 const P=base.attributes.position;
 let best=Infinity,id=0;
 for(let i=0;i<P.count;i++){
  const dx=P.getX(i)-x,dy=P.getY(i)-y,dz=P.getZ(i)-z;
  const d=dx*dx+dy*dy+dz*dz;
  if(d<best){best=d;id=i;}
 }
 return id;
}

function updateDamage(a,f){
 const marks=a.holes||[],first=marks[0];
 const evCount=marks.reduce((n,h)=>n+(h.evisc||h.open?1:0),0);
 const frCount=marks.reduce((n,h)=>n+(h.fractured?1:0),0);
 const key=[marks.length,f.loss,+!!prefs.less,first?.r,first?.time,+!!first?.deep,+!!first?.open,evCount,frCount,+severeWoundsOff()].join('/');
 if(f.trailKey!==key||f.lastMark!==first){
  if(f.trailKey!==null&&f.trailKey!==undefined){
   if((f.loss||0)!==(a.loss||0)||f.covered!==!!prefs.less){f.covered=null;applyLoss(f,a.loss);}
   else releaseWounds(f);
  }
  f.lastMark=first;f.trailKey=key;f.interior??=[];
  if(!prefs.less&&marks.length){
   const visMarks=mildWoundView(marks);
   const bodyMarks=visMarks.filter(h=>!h.edge&&!h.headHit&&!h.uv&&!h.face&&h.bone!==4);
   // v0.20: Restore full deep carved wounds, heavy blood runoff & evisceration on Ethan's body AND face!
   // (v0.18 freeze was caused by addMark(), NOT woundMesh — shared cached materials keep this fast & stall-free.)
   if(!f.isFuse&&!f.isClone){
    if(bodyMarks.length)woundMesh(f,f.baseGeo||(f.hero?mainSuit:skinGeo),f.skin,bodyMarks,false);
    if(f.hero&&f.head?.userData?.face?.mesh){
     const face=f.head.userData.face.mesh;
     f.faceBase??=face.geometry;
     const faceWounds=visMarks.filter(h=>h.uv);
     if(faceWounds.length)woundMesh(f,f.faceBase,face,faceWounds,true);
    }
   }
   // Crisp 3D head & face wounds + blood streaks (up to 16) on Ethan, clones, AND Fuse soldiers
   const headMarks=visMarks.filter(h=>!h.edge&&(h.headHit||h.uv||h.face||h.bone===4)).slice(0,6);
   if(f.head.visible&&headMarks.length){
    const headMesh=(f.isIshimura&&f.ishimuraMeshes&&f.ishimuraMeshes.head)||(f.head.userData.face&&f.head.userData.face.mesh)||null;
    if(headMesh){
     const patch=_buildConformWoundPatch(headMesh,headMarks,true);
     if(patch)f.interior.push(patch);
    }
   }
   // v0.18: Crisp 3D body wounds + blood streaks on Fuse soldiers, Ethan clones, AND Ethan lower/body hits!
   if(f.isFuse||f.isClone||f.hero){
    const bodyPatch=_buildConformWoundPatch(f.skin,bodyMarks.slice(0,10),false);
    if(bodyPatch)f.interior.push(bodyPatch);
    // v0.18: Full evisceration / disembowelment ("потрошение") on Fuse soldiers too!
    if(f.isFuse&&evCount>0&&!severeWoundsOff()){
     const eviscDone=new Set();
     const baseG=f.baseGeo||soldierGeo;
     for(const h of bodyMarks){
      if(!(h.evisc||h.open))continue;
      let ek=h.evisc;
      if(!ek&&typeof anatomicalZoneAt==='function'){const az=anatomicalZoneAt(h);ek=az?.evisc}
      if(!ek)ek='abdomen_mid';
      if(!EVISC_ZONES[ek]||eviscDone.has(ek))continue;
      eviscDone.add(ek);
      if(h._fuseVertId==null)h._fuseVertId=_nearestVertOnBase(baseG,h.x,h.y,h.z);
      exposeEviscZone(f,ek,h._fuseVertId);
     }
    }
   }
  }
 }
 if(typeof updateInternalSkeleton==='function')updateInternalSkeleton(a,f,typeof rigView!=='undefined'&&rigView&&f===standIn);
 if(f.interior?.length){
  let hasFit=false;
  for(const m of f.interior)if(m.userData.fit){hasFit=true;break}
  if(hasFit){
   f.root.updateMatrixWorld(true);
   for(const m of f.interior)m.userData.fit?.()
  }
 }
}
const MAX_TISSUE_FRAGS=80;
const _tissueFrags=[],_tissueFragMeshes=[null,null];
const _tfQuat=new T.Quaternion(),_tfEuler=new T.Euler(),_tfScale=new T.Vector3(),_tfMat4=new T.Matrix4();
function _getTissueFragMesh(u){
 const fl=u?1:0;
 if(!_tissueFragMeshes[fl]){
  if(!_sharedFragMatA)_sharedFragMatA=new T.MeshPhongMaterial({color:0x4a0608,shininess:53});
  if(!_sharedFragGeo)_sharedFragGeo=new T.IcosahedronGeometry(.024,1);
  const m=new T.InstancedMesh(_sharedFragGeo,_sharedFragMatA,MAX_TISSUE_FRAGS);
  m.count=0;m.frustumCulled=false;
  (fl?cellar:city).add(m);
  _tissueFragMeshes[fl]=m;
 }
 return _tissueFragMeshes[fl];
}
function fragmentTissue(a,f,h){
 if(prefs.less||h.edge||!h.deep||severeWoundsOff())return;
 const point=bleedPos(a,f);if(!point)return;
 const fl=a.under?1:0;
 _getTissueFragMesh(fl);
 const cnt=prefs.low?2:4;
 for(let j=0;j<cnt;j++){
  if(_tissueFrags.length>=MAX_TISSUE_FRAGS)_tissueFrags.shift();
  _tissueFrags.push({
   u:fl,
   pos:point.clone(),
   vel:V(ran(-1.9,1.9),ran(.71,2.7),ran(-1.9,1.9)),
   rot:V(ran(0,TAU),ran(0,TAU),ran(0,TAU)),
   spin:V(5,3,8),
   sx:.75+randomDetail(j)*.45,sy:1.05+randomDetail(j+3)*.45,sz:.65,
   age:0,settled:false
  });
 }
}
function tickTissueFrags(){
 const counts=[0,0];
 for(let i=_tissueFrags.length-1;i>=0;i--){
  const s=_tissueFrags[i];
  if(prefs.less||severeWoundsOff()){_tissueFrags.splice(i,1);continue;}
  s.age+=dt;
  if(s.age>20){_tissueFrags.splice(i,1);continue;}
  if(!s.settled){
   s.vel.y-=9.81*dt;
   s.pos.addScaledVector(s.vel,dt);
   s.rot.addScaledVector(s.spin,dt);
   const gy=levelAt(s.pos.x,s.pos.z,s.pos.y,s.u)+0.012;
   if(s.pos.y<=gy){
    s.pos.y=gy;s.vel.y=abs(s.vel.y)*0.18;s.vel.x*=0.6;s.vel.z*=0.6;s.spin.multiplyScalar(0.6);
    if(s.vel.lengthSq()<0.03)s.settled=true;
   }
  }
  const inst=_tissueFragMeshes[s.u];
  if(inst&&counts[s.u]<MAX_TISSUE_FRAGS){
   _tfEuler.set(s.rot.x,s.rot.y,s.rot.z);_tfQuat.setFromEuler(_tfEuler);
   _tfScale.set(s.sx,s.sy,s.sz);_tfMat4.compose(s.pos,_tfQuat,_tfScale);
   inst.setMatrixAt(counts[s.u]++,_tfMat4);
  }
 }
 for(let fl=0;fl<2;fl++){
  if(_tissueFragMeshes[fl]){
   _tissueFragMeshes[fl].count=counts[fl];
   _tissueFragMeshes[fl].instanceMatrix.needsUpdate=true;
  }
 }
}
function clearTissueFrags(){
 _tissueFrags.length=0;
 for(let fl=0;fl<2;fl++)if(_tissueFragMeshes[fl]){_tissueFragMeshes[fl].count=0;_tissueFragMeshes[fl].instanceMatrix.needsUpdate=true;}
}

function prewarmHeroWoundCache(f){
 if(!f)return;
 const base=f.baseGeo||(f.hero?mainSuit:skinGeo);
 if(!base||!base.attributes?.position)return;
 _getVertGrid(base);
 if(typeof cutRegions==='function')cutRegions(base,!!f.hero);
 if(!f._woundGeo||f._woundGeoBase!==base){f._woundGeo=_shallowShareGeo(base,true);f._woundGeoBase=base;}
}
window.prewarmHeroWoundCache=prewarmHeroWoundCache;
