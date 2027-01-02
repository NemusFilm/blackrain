'use strict';
const moods=['СПОКОЙСТВИЕ','ТРЕВОГА','СТРАХ','БОЛЬ','ПЛАЧ','ПАНИКА','АГОНИЯ','ПОСЛЕ ПАДЕНИЯ','ОБЛЕГЧЕНИЕ'];
function expression(){
 if(demoMood>=0)return demoMood;
 if(p.out>0)return 3;
 if(p.flee>0)return 5;
 if(p.hp<(p.maxHp||250)*0.17||p.pain>87&&p.alert>0)return 6;
 if(p.sinceHit>0)return 3;
 if(p.pain>54||p.stress>76&&p.fear<39)return 4;
 if(p.fear>49)return 2;
 if(p.pain>30)return 3;
 if(p.guard>0||p.aid>0)return 8;
 return seen>.1||p.fear>15||p.stress>35||p.cold>50?1:0
}
function portrait(el,i){
 if(el.dataset.mood==String(i))return;
 el.dataset.mood=i;
 el.textContent=moods[i]
}
function panicStart(){
 if(p.under||p.out||p.flee>0||p.cooldown>0)return;
 interruptReload();p.flee=5.5;p.cooldown=48;p.aim=false;p.swing=p.reload=p.dodge=p.press=0;
 clearTouch();p.escape=[];p.escapeStart={x:p.x,z:p.z};
 let danger=enemy.filter(e=>e.hp>0).sort((a,b)=>dist(p,a)-dist(p,b))[0];
 let best=-1e5;
 for(let r of rooms){
  if(dist(p,r)>23)continue;
  for(let k of [-1,1]){
   let dest={x:r.x+2*k,z:r.z-3.5*k,y:0},way=route(p,dest);
   if(way.length>20||!way.length)continue;
   let score=(danger?!safe(danger,dest)?11:0:0)+(danger?dist(danger,dest)*.3:0)-way.length;
   if(score>best){p.escape=way;best=score}
  }
 }
 if(!p.escape.length){
  for(let v of solids[0]){
   if(v.kind!=='vault'||dist(p,v)>9)continue;
   let sign=danger?Math.sign(v.z-danger.z)||1:1;
   let q={x:v.x,z:v.z+(v.d/2+.68)*sign};
   if(!collides(q.x,q.z,0,1.61)&&dist(p,q)<9){p.escape=route(p,q);break}
  }
 }
 if(!goneLegs(p)&&!collides(p.x,p.z,p.y,1.64))p.stance=0;
 if(p.stance===2&&!goneLegs(p))p.escape=[];
 buttons();voice(3,true);fx(90,.57,.5,true)
}
function flee(){
 p.flee=max(0,p.flee-dt);
 let next=p.escape[0];
 if(next&&p.flee>.8){
  let dir=atan2(next.x-p.x,p.z-next.z);
  let travel=min(dist(next,p),dt*(goneLegs(p)?p.stance===2?.89:1.87:3.45)*mudDrag(p)*(1-p.injury[4]*.51));
  move(p,sin(dir)*travel,-cos(dir)*travel,moverHeight());
  p.autoYaw=dir;p.step+=travel*4.65;p.striding=.94;
  if(dist(p,next)<.1)p.escape.shift();

 }else{
  p.striding=0;
  if(p.stance!==2&&!goneLegs(p))p.stance=1;
  p.autoYaw=p.yaw+sin(now*3)*.4
 }
 p.facing=p.autoYaw;
 if(!p.flee){
  p.panic=18;p.fear=34;p.stress=63;p.striding=0;clearTouch();buttons();
  say('Управление вернулось',1.9);voice(4,true)
 }
}

let _earGeoCache = [null, null], _cloneEarGeoCache = [null, null], _earMatCache = null;

function _distToPolyline2D(py, pz, pts) {
  let bestD = Infinity, bestT = 0, totalLen = 0;
  const segLens = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    segLens.push(l); totalLen += l;
  }
  let acc = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const ay = pts[i][0], az = pts[i][1], by = pts[i + 1][0], bz = pts[i + 1][1];
    const dy = by - ay, dz = bz - az;
    const lenSq = dy * dy + dz * dz || 1e-9;
    let t = ((py - ay) * dy + (pz - az) * dz) / lenSq;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const d = Math.hypot(py - (ay + dy * t), pz - (az + dz * t));
    if (d < bestD) { bestD = d; bestT = (acc + segLens[i] * t) / (totalLen || 1); }
    acc += segLens[i];
  }
  return [bestD, bestT];
}

function buildAnatomicalEarGeometry(side, isClone) {
  const cache = isClone ? _cloneEarGeoCache : _earGeoCache;
  const ci = side < 0 ? 0 : 1;
  if (cache[ci]) return cache[ci];

  // Single continuous sculpted human auricle mesh (zero sphere seams or disconnected blobs)
  // Built in right-ear local space: +X outward, +Y up, -Z forward (toward face), +Z back
  const segU = isClone ? 12 : 24;
  const segV = isClone ? 10 : 20;
  const geo = new T.SphereGeometry(1, segU, segV);
  const pos = geo.attributes.position;
  const col = new Float32Array(pos.count * 3);

  // Anatomical curves in normalized ear-plane coordinates (yn in [-1,1], zn in [-1,1])
  const helixCurve = [
    [ 0.10, -0.26], // crus of helix inside upper concha
    [ 0.38, -0.74], // anterior ascending helix
    [ 0.78, -0.52], // anterosuperior arch
    [ 0.94,  0.06], // superior apex
    [ 0.76,  0.68], // posterosuperior curve
    [ 0.28,  0.88], // posterior mid rim
    [-0.24,  0.76], // lower posterior rim
    [-0.64,  0.42], // helix tail blending smoothly into lobule
  ];
  const antiHelixCurve = [
    [-0.44,  0.14], // lower stem above antitragus
    [-0.08,  0.44], // mid antihelix ridge
    [ 0.30,  0.42], // upper stem
    [ 0.44,  0.02], // inferior crus
    [ 0.38, -0.36], // anterior inferior crus under helix
  ];
  const supCrusCurve = [
    [ 0.30,  0.42],
    [ 0.56,  0.26],
    [ 0.72,  0.00],
  ];
  const gauss = (d, w) => Math.exp(-(d * d) / (w * w));

  for (let i = 0; i < pos.count; i++) {
    const ux = pos.getX(i), uy = pos.getY(i), uz = pos.getZ(i);

    // 1. Organic human ear silhouette: fuller upper ear, gracefully tapered lobule, straighter anterior edge
    const lobeTaper = uy < 0 ? 1.0 - 0.28 * (-uy) * (-uy) : 1.0 + 0.08 * Math.sin(uy * Math.PI);
    const yn = uy;
    const zn = uz * lobeTaper + uy * 0.10;

    // Base metric dimensions (~56mm tall, ~31mm wide)
    let sy = yn * 0.0285;
    let sz = zn * 0.0155;
    // Slight natural backward cup/flare toward posterior rim (+Z)
    const flare = Math.max(0, zn + 0.55) * 0.0068;

    let sx, ao = 1.0;
    if (ux >= 0) {
      // Base smooth outer shell thickness
      const dome = Math.pow(ux, 0.72) * 0.0046;
      // Compute smooth anatomical relief heightfield on lateral face
      const [dHelix, tHelix] = _distToPolyline2D(yn, zn, helixCurve);
      const helixRoll = 0.0052 * gauss(dHelix, 0.18) * (0.72 + 0.28 * Math.sin(tHelix * Math.PI));

      // Scapha groove tucked just inside posterior/superior helix
      const rEdge = Math.hypot((yn - 0.14) / 0.76, (zn - 0.08) / 0.74);
      const scapha = (zn > -0.15 && yn > -0.35) ? 0.0020 * gauss(rEdge - 0.80, 0.14) : 0;

      // Antihelix main ridge + inferior crus + superior crus
      const [dAnti] = _distToPolyline2D(yn, zn, antiHelixCurve);
      const [dSup] = _distToPolyline2D(yn, zn, supCrusCurve);
      const antiRidge = 0.0036 * gauss(dAnti, 0.15) + 0.0024 * gauss(dSup, 0.13);

      // Triangular fossa subtle depression between superior and inferior crura
      const dFossa = Math.hypot((yn - 0.54) / 0.16, (zn + 0.10) / 0.20);
      const fossaDip = 0.0022 * gauss(dFossa, 1.0);

      // Deep concave concha bowl (cymba + cavum)
      const dConcha = Math.hypot((yn + 0.08) / 0.34, (zn + 0.16) / 0.34);
      const conchaBowl = 0.0066 * gauss(dConcha, 1.0);

      // Ear canal meatus recess behind tragus
      const dCanal = Math.hypot((yn + 0.19) / 0.15, (zn + 0.42) / 0.16);
      const canalDip = 0.0044 * gauss(dCanal, 1.0);

      // Tragus (smooth anterior cartilaginous flap over canal)
      const dTragus = Math.hypot((yn + 0.18) / 0.17, (zn + 0.68) / 0.18);
      const tragusBump = 0.0046 * gauss(dTragus, 1.0);

      // Antitragus & intertragic notch
      const dAntiTragus = Math.hypot((yn + 0.46) / 0.15, (zn + 0.10) / 0.18);
      const antiTragusBump = 0.0030 * gauss(dAntiTragus, 1.0);
      const dNotch = Math.hypot((yn + 0.44) / 0.13, (zn + 0.40) / 0.15);
      const notchDip = 0.0024 * gauss(dNotch, 1.0);

      // Soft fleshy lobule (earlobe) at bottom
      const dLobe = Math.hypot((yn + 0.78) / 0.28, (zn + 0.04) / 0.46);
      const lobeFull = 0.0026 * gauss(dLobe, 1.0);

      // Blend relief smoothly to zero right at the silhouette edge (ux -> 0)
      const faceW = Math.min(1.0, ux * 2.2);
      const relief = (helixRoll + antiRidge + tragusBump + antiTragusBump + lobeFull - scapha - fossaDip - conchaBowl - canalDip - notchDip) * faceW;
      sx = flare + dome + relief;

      // Subtle warm anatomical AO shading in crevices (concha, canal, scapha, triangular fossa, notch)
      ao = 1.0
        - 0.36 * gauss(dConcha, 0.95) * faceW
        - 0.38 * gauss(dCanal, 0.95) * faceW
        - 0.14 * gauss(dFossa, 0.95) * faceW
        - 0.12 * (scapha / 0.0020) * faceW
        - 0.14 * gauss(dNotch, 0.95) * faceW;
      ao = Math.max(0.32, Math.min(1.02, ao));
    } else {
      // Smooth medial back surface: cupped posteriorly, anterior/central root embeds ~9mm into skull (zero gap)
      const rootMask = Math.exp(-(((zn + 0.35) / 0.65) ** 2 + ((yn + 0.05) / 0.78) ** 2));
      sx = flare + ux * 0.0045 - rootMask * 0.0095;
      ao = 0.86;
    }

    pos.setXYZ(i, sx, sy, sz);
    // Warm rosy subsurface-like crevice tint matching Ethan's skin tone
    col[i * 3]     = ao;
    col[i * 3 + 1] = ao * (0.88 + 0.12 * ao);
    col[i * 3 + 2] = ao * (0.85 + 0.15 * ao);
  }

  geo.setAttribute('color', new T.BufferAttribute(col, 3));
  geo.computeVertexNormals();

  if (side < 0) {
    const p = geo.attributes.position, n = geo.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      p.setX(i, -p.getX(i));
      n.setX(i, -n.getX(i));
    }
    const ix = geo.index.array;
    for (let i = 0; i < ix.length; i += 3) {
      const tmp = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = tmp;
    }
    geo.computeBoundingSphere();
  }
  cache[ci] = geo;
  return geo;
}

let poreMap=null;
function getEthanPoreMap(){
 if(!poreMap){poreMap=loader.load('ethan_skin_pores.png');poreMap.colorSpace=T.SRGBColorSpace;poreMap.wrapS=poreMap.wrapT=T.RepeatWrapping;poreMap.anisotropy=4}
 return poreMap;
}
function getAnatomicalEarMaterial() {
  if (_earMatCache) return _earMatCache;
  // Exact match to Classic Ethan's face/sideSkin (linear ~0.625, 0.428, 0.400 -> sRGB 0xdab5ac) with identical roughness & lighting response
  const mat = new T.MeshStandardMaterial({
    color: 0xdab5ac,
    vertexColors: true,
    roughness: 0.64,
    metalness: 0.0,
    side: T.FrontSide,
  });
  mat.customProgramCacheKey = () => 'ethan-ear-03';
  mat.onBeforeCompile = shader => {
    shader.uniforms.earPore = { value: getEthanPoreMap() };
    shader.vertexShader = 'varying vec3 vEarPos;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvEarPos = position;'
    );
    shader.fragmentShader = 'varying vec3 vEarPos;uniform sampler2D earPore;\n' + shader.fragmentShader.replace(
      '#include <map_fragment>',
      `#include <map_fragment>
      vec3 earSkin = texture2D(earPore, vEarPos.zy * 22.7 + vec2(.21,.47)).rgb;
      diffuseColor.rgb = earSkin * vColor.rgb;
      `
    ).replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * 0.30;'
    );
  };
  _earMatCache = mat;
  return mat;
}
let _neckMatCache = null;
function getEthanNeckMaterial() {
  if (_neckMatCache) return _neckMatCache;
  // Identical tone, hue, roughness, micro-grain, subtle under-jaw warmth & lighting response as Classic Ethan's face/jaw
  const mat = new T.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.64,
    metalness: 0.0,
    side: T.FrontSide,
  });
  mat.customProgramCacheKey = () => 'ethan-neck-02';
  const grainTex = typeof tex === 'function' ? tex('Ground048') : null;
  mat.onBeforeCompile = shader => {
    shader.uniforms.neckGrain = { value: grainTex };
    shader.uniforms.neckPore = { value: getEthanPoreMap() };
    shader.vertexShader = 'varying vec3 vNeckPos;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvNeckPos = position;'
    );
    shader.fragmentShader = 'varying vec3 vNeckPos;uniform sampler2D neckGrain;uniform sampler2D neckPore;\n' + shader.fragmentShader.replace(
      '#include <map_fragment>',
      `#include <map_fragment>
      // Same photographed cheek-skin texture as the head (triplanar, same scale)
      vec3 nan3 = abs(normalize(vNeckPos - vec3(0.,.076,-.006))) + 1e-4;
      vec3 nbw = pow(nan3, vec3(5.)); nbw /= nbw.x + nbw.y + nbw.z;
      vec3 neckCol = texture2D(neckPore, vNeckPos.zy * 22.7).rgb * nbw.x
        + texture2D(neckPore, vNeckPos.xz * 22.7 + vec2(.37,.11)).rgb * nbw.y
        + texture2D(neckPore, vNeckPos.xy * 22.7 + vec2(.63,.29)).rgb * nbw.z;
      diffuseColor.rgb = neckCol;
      `
    ).replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * 0.30;'
    );
  };
  _neckMatCache = mat;
  return mat;
}
window.getEthanNeckMaterial = getEthanNeckMaterial;

let skinMap,_faceGeoCache=null,_cloneFaceGeoCache=null,_cloneFaceMat=null,_cloneFaceU=null;
function facialMesh(head,isClone=false){
 let geo=isClone?_cloneFaceGeoCache:_faceGeoCache;
 if(!geo){
 const points=[],uv=[],idx=[],slices=isClone?24:98,rows=isClone?24:102;
 const profile=[[-.118,0,-.044],[-.115,.022,-.056],[-.107,.044,-.048],[-.085,.066,-.024],[-.052,.086,-.010],[-.018,.095,-.003],[.025,.095,.001],[.085,.092,.006],[.118,.061,.009],[.138,.018,.010],[.141,0,.010]];
 for(let j=0;j<=rows;j++){
  let y=mix(-.118,.141,j/rows),hi=profile.findIndex(r=>r[0]>=y);
  if(hi<0)hi=profile.length-1;
  let [y0,w0,z0]=profile[max(0,hi-1)],[y1,w1,z1]=profile[hi],u=(y-y0)/(y1-y0||1);
  let W=mix(w0,w1,u),Z=mix(z0,z1,u);
  for(let i=0;i<=slices;i++){
   let angle=(i/slices-.5)*TAU,x=W*sin(angle),c=cos(angle);
   const shape=(x0,y0,w,h)=>Math.exp(-(((abs(x)-x0)/w)**2+((y-y0)/h)**2));
   let relief=.019*shape(0,-.024,.013,.017)+.013*shape(0,-.004,.012,.041)+.009*shape(.012,-.027,.009,.008)+.006*shape(.036,.037,.033,.013)-.007*shape(.036,.013,.019,.012)+.008*shape(.051,-.025,.031,.026)+.005*shape(0,-.061,.029,.014);
   let z=Z-W*(c>0?Math.pow(c,.74):c)-max(0,c)*relief;
   points.push(x,y,z);
   uv.push(clamp(.511-x*2.50,.286,.736),clamp(.554+y*2.58,.27,.958));
   let b=j*(slices+1)+i;
   if(i&&j)idx.push(b-slices-2,b-1,b,b-slices-2,b,b-slices-1)
  }
 }
 geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(points,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();
 {
  // Smooth back-of-head seam normals and closed chin/crown pole normals (no shading pinch or chin hole)
  const na=geo.attributes.normal;
  for(let j=0;j<=rows;j++){
   const rowStart=j*(slices+1);
   if(j===0||j===rows){
    const py=j===0?-1:1;
    for(let i=0;i<=slices;i++)na.setXYZ(rowStart+i,0,py,0);
   }else{
    const a=rowStart,b=rowStart+slices;
    const nx=na.getX(a)+na.getX(b),ny=na.getY(a)+na.getY(b),nz=na.getZ(a)+na.getZ(b);
    const l=Math.hypot(nx,ny,nz)||1;
    na.setXYZ(a,nx/l,ny/l,nz/l);na.setXYZ(b,nx/l,ny/l,nz/l);
   }
  }
  na.needsUpdate=true;
 }
 geo.setAttribute('runoff',new T.Uint8BufferAttribute(new Uint8Array(points.length/3),1,true));
 if(!isClone){
  // 6 anatomical relative morph targets (jaw_open, mouth_wide, mouth_funnel, brow_up_inner, brow_down_furrow, cheek_squint)
  geo.morphTargetsRelative=true;
  geo.morphAttributes.position=[0,1,2,3,4,5].map(n=>{
   const out=[];
   for(let i=0;i<points.length;i+=3){
    let x=points[i],y=points[i+1],z=points[i+2];
    const front=clamp(-z*15,0,1);
    const peak=(X,Y,W,H)=>Math.exp(-(((abs(x)-X)/W)**2+((y-Y)/H)**2))*front;
    let dx=0,dy=0,dz=0;
    if(n===0){
     const st0=clamp((-0.048-y)/0.018,0,1), s0=st0*st0*(3-2*st0);
     const k=Math.exp(-((x/0.068)**2+((y+0.088)/0.036)**2))*clamp((-z+0.015)*14,0,1)*s0;
     dy=-0.021*k; dz=0.0085*k;
    }else if(n===1){
     const corner=peak(0.028,-0.062,0.024,0.018);
     const uLip=peak(0.012,-0.052,0.022,0.010);
     dx=Math.sign(x)*0.0085*corner; dy=0.0038*uLip-0.0022*corner; dz=0.0025*corner;
    }else if(n===2){
     const lipRing=peak(0.016,-0.061,0.026,0.018);
     dx=-Math.sign(x)*0.0055*lipRing; dy=-0.0020*lipRing; dz=-0.0068*lipRing;
    }else if(n===3){
     const bIn=peak(0.024,0.038,0.026,0.018);
     dx=-Math.sign(x)*0.0025*bIn; dy=0.0085*bIn; dz=-0.0025*bIn;
    }else if(n===4){
     const bFull=peak(0.032,0.036,0.032,0.017);
     dx=-Math.sign(x)*0.0035*bFull; dy=-0.0075*bFull; dz=-0.0035*bFull;
    }else{
     const ch=peak(0.040,-0.006,0.028,0.022);
     dy=0.0065*ch; dz=-0.0032*ch;
    }
    out.push(dx,dy,dz);
   }
   return new T.Float32BufferAttribute(out,3);
  });
  scarAttribute(geo);
  _faceGeoCache=geo;
 }else{
  geo.setAttribute('clay',new T.Uint8BufferAttribute(new Uint8Array(points.length/3),1,true));
  scarAttribute(geo);
  _cloneFaceGeoCache=geo;
 }
 }
 if(!skinMap){skinMap=loader.load('portrait.png');skinMap.colorSpace=T.SRGBColorSpace;skinMap.anisotropy=4}
 let skin,U;
 if(isClone&&_cloneFaceMat){
  skin=_cloneFaceMat;U=_cloneFaceU;
 }else{
 skin=new T.MeshStandardMaterial({map:skinMap,roughness:.64,side:T.DoubleSide});
 skin.customProgramCacheKey=()=>'ethan-face-04';
 U={bruises:{value:new T.Vector3()},mudTexture:{value:tex("Ground048")},customMap,photoAmount,photoMatrix,faceHit:{value:new T.Vector2(-1,-1)},mimic:{value:new T.Vector4()},emotion:{value:new T.Vector4()},faceAnim2:{value:new T.Vector4()},poreMap:{value:getEthanPoreMap()}};
 skin.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,U);clayVarying(shader);surfaceShader(shader);
  shader.vertexShader='attribute float runoff;varying float frontFaceE;varying float vein;varying vec3 vHeadPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfrontFaceE=-position.z;vein=runoff;vHeadPos=position;');
  shader.fragmentShader='varying float frontFaceE;varying float vein;varying vec3 vHeadPos;uniform vec3 bruises;uniform sampler2D mudTexture;uniform vec4 mimic,emotion,faceAnim2;uniform sampler2D customMap;uniform sampler2D poreMap;uniform float photoAmount;uniform mat3 photoMatrix;uniform vec2 faceHit;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
   vec2 st=vMapUv;
   float x=st.x-.511, d=abs(x), C=st.y-.589;
   float region=1.-smoothstep(.032,.064,abs(d-.097));
   float lidCurve=C+.007-.004*pow(abs(d-.096)/.042,2.);
   float eyelid=1.-smoothstep(.58,1.12,length(vec2((d-.096)/.057,lidCurve/.045)));
   float lid=clamp(mimic.x+.23*(x<0.?bruises.x:bruises.y),0.,1.)*eyelid;
   // Deformable eyebrows (moves restored original eyebrows with pain/fear/focus/anger!)
   float browBand=1.-smoothstep(.024,.068,abs(C-.056));
   float browSpan=smoothstep(.018,.055,d)*(1.-smoothstep(.130,.185,d));
   float browInner=1.-smoothstep(.028,.110,d);
   st.y-=mimic.y*.018*browBand*browSpan;
   st.y-=faceAnim2.w*.011*browBand*browInner;
   st.x-=sign(x)*faceAnim2.w*.007*browBand*browInner;
   // Eyes: widen/squint, lid close, horizontal & vertical micro-saccade / threat look-at
   st.y+=eyelid*(C*.09*(-emotion.x)+lid*.008+clamp(C*lid*1.15,-.014,.019)+faceAnim2.x*.006*(1.-smoothstep(.014,.038,abs(d-.096))));
   st.x+=emotion.w*eyelid*.012*(1.-smoothstep(.014,.040,abs(d-.096)));
   // Mouth: smooth anatomical oval lip parting (breathing, talking, screaming, panting), corner stretch & funnel
   float mouthW=mix(.062,.076,clamp(emotion.y,0.,1.))*mix(1.,.86,clamp(-emotion.y,0.,1.));
   float L=1.-smoothstep(.028,mouthW,d);
   float cornerCurve=emotion.y*.007*smoothstep(.018,.064,d);
   float lip=st.y-.382+.004*smoothstep(.02,.068,d)-cornerCurve;
   float ovalProfile=sqrt(max(0.,1.-pow(min(1.,d/max(.02,mouthW*.90)),2.)));
   float part=mimic.z*ovalProfile*.020;
   float lipZone=1.-smoothstep(.016,.056,abs(lip));
   st.y+=L*emotion.y*.006*smoothstep(.01,.064,d)*lipZone;
   st.y-=sign(lip)*min(part,abs(lip))*lipZone;
   float nosF=exp(-(((d-.030)/.018)*((d-.030)/.018)+((st.y-.465)/.018)*((st.y-.465)/.018)));
   st.x-=sign(x)*faceAnim2.z*.004*nosF;
   vec3 col=texture2D(map,st).rgb;
   float mask=photoAmount*(1.-smoothstep(.83,1.,length((st-vec2(.511,.503))/vec2(.207,.265))));
   if(mask>.0)col=mix(col,texture2D(customMap,(photoMatrix*vec3(st,1.)).xy).rgb,mask);
   float blade=1.-smoothstep(.029,.048,abs(d-.096));
   float lash=(1.-smoothstep(.0008,.0032,abs(lidCurve)))*blade;
   vec3 shut=texture2D(map,vec2(st.x,.548+lidCurve*.26)).rgb;
   float crease=1.-smoothstep(.0,.004,abs(lidCurve-.012));
   shut*=.91-.17*crease-.18*exp(-abs(lidCurve)*185.);
   float cover=smoothstep(.30,.94,mimic.x)*smoothstep(.03,.81,eyelid);
   col=mix(col,shut,cover);
   col=mix(col,vec3(.025,.011,.013),.96*lash*lid);
   float openMask=1.-smoothstep(max(.0004,part-.0015),part+.0015,abs(lip)+.0006);
   openMask*=smoothstep(.0012,.0045,part);
   vec3 cavityCol=vec3(.030,.003,.005)+vec3(.055,.012,.015)*smoothstep(-.004,-.016,lip);
   // Subtle, anatomically proportioned upper teeth edge + clenched lower edge when gritting
   float uTeethBand=smoothstep(part*.32,part*.62,lip)*smoothstep(part*1.02,part*.82,lip)*(1.-smoothstep(.018,.044,d));
   float lTeethBand=smoothstep(-part*.38,-part*.66,lip)*smoothstep(-part*1.02,-part*.82,lip)*(1.-smoothstep(.016,.040,d))*faceAnim2.y;
   float toothSep=0.90+0.10*smoothstep(.2,.8,abs(sin(x*340.)));
   vec3 teethCol=vec3(.58,.54,.48)*toothSep*(0.82+0.18*smoothstep(.045,.0,d));
   float teethVis=clamp(uTeethBand*(0.28+0.55*faceAnim2.y)+lTeethBand*0.70,0.,0.88);
   vec3 mouthInner=mix(cavityCol,teethCol,teethVis);
   col=mix(col,mouthInner,openMask);
   float tX=d-.108-.012*sin(C*26.+sign(x))+.029*C;
   float drip=mimic.w*smoothstep(-.218,-.11,C)*smoothstep(-.16*mimic.w-.026,-.16*mimic.w+.01,C)*smoothstep(.009,.027,-C);
   col*=1.-drip*.24*(1.-smoothstep(.002,.008,abs(tX)));
   col+=vec3(.12,.17,.19)*drip*(1.-smoothstep(.0002,.0019,abs(tX-.002)));
   col.gb*=1.-clamp(emotion.y,0.,1.)*eyelid*.18;
   // Restored eyebrows & freckles mask: keeps 100% of original brows (v=0.62..0.68) and portrait freckles (d<=0.174),
   // while still cleanly cutting off BEFORE the dark cheek hair stripes at u=0.31/0.70 (d>=0.185)!
   float jawW=mix(.136,.174,smoothstep(.30,.47,st.y));
   jawW=mix(jawW,.170,smoothstep(.56,.68,st.y));
   float faceMaskX=1.-smoothstep(jawW-.026,jawW,d);
   float faceMaskY=smoothstep(.285,.340,st.y)*(1.-smoothstep(.695,.755,st.y));
   float faceMaskZ=smoothstep(.018,.060,frontFaceE);
   float faceKeep=faceMaskX*faceMaskY*faceMaskZ;
   vec3 an=abs(normalize(vHeadPos-vec3(0.,.012,.004)))+1e-4;
   vec3 bw=pow(an,vec3(5.));bw/=bw.x+bw.y+bw.z;
   float sc=22.7;
   vec3 photoSkin=texture2D(poreMap,vHeadPos.zy*sc).rgb*bw.x+texture2D(poreMap,vHeadPos.xz*sc+vec2(.37,.11)).rgb*bw.y+texture2D(poreMap,vHeadPos.xy*sc+vec2(.63,.29)).rgb*bw.z;
   // Extend matching subtle organic freckles seamlessly onto the outer cheeks so they never terminate at a mask edge
   vec2 fCell=floor(vHeadPos.xy*155.);
   vec2 fLocal=fract(vHeadPos.xy*155.)-.5;
   float fRnd=fract(sin(dot(fCell,vec2(127.1,311.7)))*43758.5453);
   vec2 fOff=(vec2(fract(fRnd*17.3),fract(fRnd*31.7))-.5)*.55;
   float fDot=(1.-smoothstep(.08,.26,length(fLocal-fOff)))*step(.87,fRnd);
   float fZone=smoothstep(-.058,-.030,vHeadPos.y)*(1.-smoothstep(.006,.028,vHeadPos.y))*smoothstep(.025,.058,abs(vHeadPos.x))*(1.-smoothstep(.076,.092,abs(vHeadPos.x)))*smoothstep(.010,.045,frontFaceE);
   photoSkin=mix(photoSkin,photoSkin*vec3(.66,.56,.50),fDot*fZone*.55);
   vec3 sideSkin=photoSkin;
   vec3 faceCol=col;
   // Continue the same portrait skin outward: pull the sample back into the cheek
   // so sides, jaw and chin underside use photographed skin instead of a flat fill.
   // Stay inside the cheek band so the old cheek hair stripes are not sampled.
   float pullD=min(d,.142);
   vec2 sideUv=vec2(.511+sign(x)*pullD, clamp(vMapUv.y,.335,.555));
   vec3 pulled=texture2D(map,sideUv).rgb;
   float pulledLum=dot(pulled,vec3(.299,.587,.114));
   float pulledSkin=smoothstep(.42,.56,pulledLum)*smoothstep(.02,.07,pulled.r-pulled.b);
   // Surround is the photographed cheek skin itself, tiled seamlessly. Pulling the portrait
   // inward reintroduced facial features and clamped side streaks, so it is not used.
   vec3 surround=photoSkin;
   // Wide feather so the portrait face dissolves into the surrounding photographed skin.
   float softX=1.-smoothstep(jawW-.070,jawW+.012,d);
   float softY=smoothstep(.250,.330,st.y)*(1.-smoothstep(.680,.760,st.y));
   float softZ=smoothstep(.000,.055,frontFaceE);
   float softKeep=softX*softY*softZ;
   col=mix(surround,faceCol,max(faceKeep,softKeep));

   // Restore the portrait hair texture on the scalp (as in 3eee5ff): hairline, forehead bangs, temples, sideburns,
   // sides and back of the head. Only dark hair pixels come back, so skin gaps inside the hair stay photographed skin,
   // and the front cheeks/jaw stay free of the old cheek hair stripes.
   vec3 hairSrc=texture2D(map,vMapUv).rgb;
   float hairLum=dot(hairSrc,vec3(.299,.587,.114));
   float hairPix=1.-smoothstep(.40,.64,hairLum);
   // Hair anywhere on the front/top of the head above the cheek line (bangs, hairline, temples), plus sideburns.
   float frontHalf=smoothstep(-.055,.040,frontFaceE);
   float upperHair=smoothstep(.565,.600,vMapUv.y)*frontHalf;
   float sideburn=smoothstep(.070,.082,abs(vHeadPos.x))*frontHalf*smoothstep(-.060,-.038,vHeadPos.y)*(1.-smoothstep(.030,.055,vHeadPos.y));
   float hairZone=upperHair; // sideburn zone sampled the clamped portrait edge and smeared hair across the cheek
   float hairW=hairPix*hairZone;
   col=mix(col,hairSrc,hairW);
   // Full portrait scalp, including the lighter strands, so the forehead square disappears.
   float scalpFull=smoothstep(.66,.72,vMapUv.y)*frontHalf;
   col=mix(col,hairSrc,scalpFull);
   // Outer temple / sideburn rim, using the original portrait UV (as in 3eee5ff).
   // Kept to the silhouette so the old cheek hair stripes do not return.
   float rim=smoothstep(.168,.188,d)*smoothstep(.010,.032,frontFaceE)*(1.-smoothstep(.070,.092,frontFaceE));
   rim*=smoothstep(.455,.500,vMapUv.y)*(1.-smoothstep(.78,.86,vMapUv.y));
   col=mix(col,hairSrc,hairPix*rim);

   // Side temple / sideburn hair from the portrait, sampled with a cylindrical coordinate
   // so the horizontal coordinate follows depth instead of the clamped front UV (which smears).
   float headAng=atan(vHeadPos.x,-vHeadPos.z);
   float cylU=clamp(.511-headAng*.235,.02,.98);
   vec3 cylCol=texture2D(map,vec2(cylU,clamp(vMapUv.y,.27,.958))).rgb;
   float cylLum=dot(cylCol,vec3(.299,.587,.114));
   float cylHair=1.-smoothstep(.40,.64,cylLum);
   float lateral=smoothstep(.62,1.00,abs(headAng))*(1.-smoothstep(1.85,2.35,abs(headAng)));
   float sideBand=smoothstep(.42,.48,vMapUv.y)*(1.-smoothstep(.74,.84,vMapUv.y));
   // Keep the restored side hair off the cheek: only the outer silhouette and the strip in front of the ear.
   float outer=smoothstep(.055,.072,abs(vHeadPos.x));
   col=mix(col,cylCol,cylHair*lateral*sideBand*outer);
   float impactSide=x<0.?bruises.x:bruises.y;
   float freckles=texture2D(mudTexture,st*2.81).r;
   float socket=length(vec2((d-.106)/.077,(C+.036+.017*(d-.1))/.051))+.29*freckles;
   float cheek=length(vec2((d-.124)/.075,(C+.094)/.062))+.39*freckles;
   float swell=impactSide*(1.-smoothstep(.26,1.14,socket));
   col=mix(col,col*vec3(.74,.37,.45),swell);
   col=mix(col,vec3(.102,.034,.079),impactSide*.59*(1.-smoothstep(.18,.96,cheek)));
   float knuckle=abs(C+.079+(d-.122)*.32+freckles*.006);
   col=mix(col,vec3(.22,.042,.033),impactSide*(1.-smoothstep(.0009,.004,knuckle))*(1.-smoothstep(.008,.029,abs(d-.124))));
   float split=abs(x-.023+.008*sin(lip*72.));
   float cutLip=(1.-smoothstep(.001,.005,split))*(1.-smoothstep(.008,.033,abs(lip+.012)));
   col=mix(col,vec3(.19,.005,.008),bruises.z*cutLip);
   col.gb*=1.-bruises.z*.36*(1.-smoothstep(.008,.032,abs(lip)))*(1.-smoothstep(.036,.081,d));
   vec3 mud=texture2D(mudTexture,st*1.4).rgb;
   col=mix(col,vec3(.055,.038,.021)+mud*.19,smoothstep(.07,.54,mudDepth));
   float wound=1.-smoothstep(.014,.026,length(vMapUv-faceHit));
   col=mix(col,vec3(.17,.003,.003),emotion.z*wound);
   col=mix(col,vec3(.105,.002,.0025)+.025*freckles,smoothstep(.08,.72,scarShade.x));
   col=mix(col,vec3(.022,.0004,.0008),smoothstep(.52,.95,scarShade.y));
   float headVeinMask=0.0;
   if(vein>.04){
    headVeinMask=smoothstep(.06,.55,vein+.14*(freckles-.35));
    vec3 bloodStreamCol=mix(vec3(.110,.0022,.0030),vec3(.036,.0005,.0008),smoothstep(.55,.96,vein));
    col=mix(col,bloodStreamCol,headVeinMask*.95);
   }
   diffuseColor.rgb=col;totalEmissiveRadiance+=col*(.30*(1.-headVeinMask*.75));
  `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   if(vein>.06){roughnessFactor=mix(roughnessFactor,.14,smoothstep(.08,.55,vein));}
  `)
 };
 if(isClone){_cloneFaceMat=skin;_cloneFaceU=U}
 }
 let mesh=isClone?new T.Mesh(geo,skin):new T.SkinnedMesh(geo,skin);if(isClone)mesh.castShadow=false;head.add(mesh);head.userData.face={U,mesh};
 const earMat=getAnatomicalEarMaterial();
 for(let s of [-1,1]){
  const earMesh=new T.Mesh(buildAnatomicalEarGeometry(s,isClone),earMat);
  earMesh.name=s<0?'ethan_ear_L':'ethan_ear_R';
  earMesh.position.set(s*.0935,-.004,.010);
  earMesh.rotation.set(-.16,s*-.22,s*-.06);
  earMesh.castShadow=!isClone;
  earMesh.receiveShadow=true;
  head.add(earMesh);
 }
 // v0.22: Detailed 3D face anatomy (eye cutouts/eyeballs/eyelids, sculpted lips, opening lower jaw, oral cavity, teeth, 3D tongue)
 const fRes=window._faceAnatRes||(window._faceAnatRes={
  sph:new T.SphereGeometry(1,10,8),
  cyl:new T.CylinderGeometry(1,1,1,8,1),
  scleraMat:new T.MeshPhongMaterial({color:0xf2ece6,specular:0xffffff,shininess:95}),
  irisMat:new T.MeshPhongMaterial({color:0x4a3322,specular:0x88aacc,shininess:110}),
  pupilMat:new T.MeshBasicMaterial({color:0x070607}),
  lidMat:new T.MeshPhongMaterial({color:0xc99c8e,specular:0x2b1d19,shininess:18}),
  lipMat:new T.MeshPhongMaterial({color:0x9e5954,specular:0x542c2a,shininess:42}),
  cavityMat:new T.MeshPhongMaterial({color:0x28090c,specular:0x441216,shininess:55,side:T.DoubleSide}),
  teethMat:new T.MeshPhongMaterial({color:0xe8e2d5,specular:0xffffff,shininess:78}),
  tongueMat:new T.MeshPhongMaterial({color:0x9a3a3d,specular:0x663032,shininess:58})
 });
 const anat={eyes:[],upperLids:[],lowerLids:[],jaw:null,tongue:null,upperLip:null,lowerLip:null};
 // Recessed eye sockets, eyeballs (sclera/iris/pupil) & articulated upper/lower eyelids
 for(const s of [-1,1]){
  const eyeG=group(head,s*0.033,0.013,-0.072);eyeG.visible=false;
  const scl=new T.Mesh(fRes.sph,fRes.scleraMat);scl.scale.set(0.011,0.010,0.011);eyeG.add(scl);
  const iri=new T.Mesh(fRes.sph,fRes.irisMat);iri.position.set(0,0,-0.0085);iri.scale.set(0.0062,0.0062,0.0035);eyeG.add(iri);
  const pup=new T.Mesh(fRes.sph,fRes.pupilMat);pup.position.set(0,0,-0.0106);pup.scale.set(0.0030,0.0030,0.0020);eyeG.add(pup);
  anat.eyes.push(eyeG);
  const uLid=new T.Mesh(fRes.sph,fRes.lidMat);uLid.position.set(s*0.033,0.020,-0.076);uLid.scale.set(0.013,0.004,0.007);uLid.visible=false;head.add(uLid);anat.upperLids.push(uLid);
  const lLid=new T.Mesh(fRes.sph,fRes.lidMat);lLid.position.set(s*0.033,0.006,-0.076);lLid.scale.set(0.012,0.003,0.006);lLid.visible=false;head.add(lLid);anat.lowerLids.push(lLid);
 }
 // Dark inner oral cavity + upper teeth + sculpted upper lip
 const cavity=new T.Mesh(fRes.sph,fRes.cavityMat);cavity.position.set(0,-0.056,-0.066);cavity.scale.set(0.028,0.022,0.028);cavity.visible=false;head.add(cavity);
 const uTeeth=new T.Mesh(fRes.cyl,fRes.teethMat);uTeeth.position.set(0,-0.049,-0.071);uTeeth.scale.set(0.016,0.005,0.008);uTeeth.visible=false;head.add(uTeeth);
 const uLip=new T.Mesh(fRes.sph,fRes.lipMat);uLip.position.set(0,-0.048,-0.072);uLip.scale.set(0.016,0.003,0.004);uLip.visible=false;head.add(uLip);anat.upperLip=uLip;
 // Articulated opening lower jaw pivot (rotates smoothly open during screams, agony, gasps, fear, exhaustion!)
 const jaw=group(head,0,-0.048,-0.032);
 const lTeeth=new T.Mesh(fRes.cyl,fRes.teethMat);lTeeth.position.set(0,-0.008,-0.050);lTeeth.scale.set(0.017,0.0055,0.009);lTeeth.visible=false;jaw.add(lTeeth);
 const lLip=new T.Mesh(fRes.sph,fRes.lipMat);lLip.position.set(0,-0.009,-0.042);lLip.scale.set(0.015,0.003,0.004);lLip.visible=false;jaw.add(lLip);anat.lowerLip=lLip;
 const tongue=new T.Mesh(fRes.sph,fRes.tongueMat);tongue.position.set(0,-0.006,-0.039);tongue.scale.set(0.014,0.0055,0.018);tongue.visible=false;jaw.add(tongue);anat.tongue=tongue;
 anat.jaw=jaw;
 head.userData.face.anat=anat;
 // Build internal 3D skull inside head (revealed beneath deep head wounds/destruction; hidden in 1P view!)
 if(typeof buildInternalSkull==='function')buildInternalSkull(head);
}
// Critically-damped inertialization spring step (zero snapping, natural ease-in/out & velocity continuity)
function _faceSpring(cur, vel, target, omega, h) {
  const f = 1 + 2 * h * omega;
  const oo = omega * omega;
  const hoo = h * oo;
  const hhoo = h * hoo;
  const detInv = 1 / (f + hhoo);
  const nextX = (f * cur + h * vel + hhoo * target) * detInv;
  const nextV = (vel + hoo * (target - cur)) * detInv;
  return [nextX, nextV];
}

// Compute live blended facial emotion weights & articulated face channels (shared by Classic Ethan & Ethan Ishimura)
function computeFacialState(a, f) {
  const tNow = typeof now !== 'undefined' ? now : 0;
  const stepDt = clamp(typeof dt === 'number' && dt > 0 ? dt : 0.016, 0.004, 0.08);
  const st = f._faceState || (f._faceState = {
    // Inertialized output channels + velocities (hierarchical omega: jaw leads -> lips -> cheeks/brows)
    jaw: 0, jawV: 0,
    mouthWide: 0, mouthWideV: 0,
    mouthFunnel: 0, mouthFunnelV: 0,
    browUp: 0, browUpV: 0,
    browDown: 0, browDownV: 0,
    cheek: 0, cheekV: 0,
    lid: 0, lidV: 0,
    eyeWide: 0, eyeWideV: 0,
    grit: 0, gritV: 0,
    gazeX: 0, gazeXV: 0, gazeY: 0, gazeYV: 0,
    nextBlinkAt: tNow + 1.8 + Math.random() * 2.2,
    blinkPhase: 0,
    nextSaccadeAt: tNow + 1.1,
    saccadeX: 0, saccadeY: 0,
    breathPhase: 0,
    emotion: 'neutral',
  });

  const hpFrac = clamp((a.hp ?? 250) / max(1, a.maxHp || 250), 0, 1);
  const dead = (a.hp <= 0 || a.dead || (a.out > 0 && hpFrac <= 0.05)) && !a.agony?.active;
  const downed = a.out > 0 && !dead;
  const painVal = a.pain || 0;
  const fearVal = a.fear || 0;
  const panicVal = a.panic || 0;
  const stamina = a.stamina ?? 100;
  const effort = clamp((f.gait?.effort || 0) + (a.running ? 0.45 : 0) + max(0, (55 - stamina) / 55) * 0.75, 0, 1.3);
  const hurt = (a.sinceHit || 0) > 0 || (a.bleed || 0) > 0.35 || painVal > 28 || hpFrac < 0.55;
  const aiming = !!a.aim || (a.reload || 0) > 0;
  const attacking = (a.swing || 0) > 0 || (a.trigger || 0) > 0 || (a.kick || 0) > 0;
  const inCombat = (typeof seen !== 'undefined' && seen > 0.1) || (a.alert || 0) > 0.15;

  // Determine target emotion weights (7 states: neutral, focused, pain, fear, anger, exhaustion, death)
  const w = { neutral: 0, focused: 0, pain: 0, fear: 0, anger: 0, exhaustion: 0, death: 0 };
  const fo = (a === p && typeof window !== 'undefined') ? window._labFaceOverride : null;
  const demo = (typeof demoMood !== 'undefined' && demoMood >= 0) ? demoMood : -1;

  if (fo && fo !== 'auto' && fo !== 'blink' && fo !== 'talk') {
    if (fo === 'calm' || fo === 'neutral') w.neutral = 1;
    else if (fo === 'focused' || fo === 'focus') w.focused = 1;
    else if (fo === 'pain') w.pain = 1;
    else if (fo === 'fear') w.fear = 1;
    else if (fo === 'angry' || fo === 'anger') w.anger = 1;
    else if (fo === 'tired' || fo === 'exhaustion') w.exhaustion = 1;
    else if (fo === 'death' || fo === 'dead') w.death = 1;
    else w.neutral = 1;
  } else if (demo >= 0) {
    if (demo === 0 || demo === 8) w.neutral = 1;
    else if (demo === 1) w.focused = 1;
    else if (demo === 2) w.fear = 0.85, w.focused = 0.15;
    else if (demo === 3 || demo === 4 || demo === 6) w.pain = 1;
    else if (demo === 5) w.fear = 1;
    else w.exhaustion = 1;
  } else if (dead) {
    w.death = 1;
  } else {
    w.pain = clamp((a.sinceHit > 0 ? 0.92 : 0) + (painVal / 75) + (1 - hpFrac) * 0.75 + (downed ? 0.55 : 0) + (a.agony?.active ? 1.0 : 0), 0, 1);
    w.fear = clamp((fearVal / 65) + (panicVal / 60) + (a.flee > 0 ? 0.85 : 0), 0, 1);
    w.anger = clamp((attacking ? 0.78 : 0) + (a.swing > 0 ? 0.85 : 0) + ((a.trigger > 0 && inCombat) ? 0.65 : 0), 0, 1);
    w.focused = clamp((aiming ? 0.85 : 0) + (inCombat ? 0.45 : 0) + ((a.reload || 0) > 0 ? 0.65 : 0), 0, 1);
    w.exhaustion = clamp((effort > 0.32 ? (effort - 0.25) * 1.1 : 0) + ((a.cold || 0) > 55 ? 0.35 : 0), 0, 1);
    // Prioritize acute combat/pain/fear while keeping soft blending
    const sum = w.pain + w.fear + w.anger + w.focused + w.exhaustion;
    if (sum < 0.05) {
      w.neutral = 1;
    } else if (sum > 1) {
      const inv = 1 / sum;
      w.pain *= inv; w.fear *= inv; w.anger *= inv; w.focused *= inv; w.exhaustion *= inv;
    } else {
      w.neutral = 1 - sum;
    }
  }

  // Record dominant emotion label
  let bestK = 'neutral', bestV = -1;
  for (const k in w) if (w[k] > bestV) { bestV = w[k]; bestK = k; }
  st.emotion = bestK;

  // Breathing cycle: calm ~0.27 Hz, elevated after sprinting/hurt/exhausted up to ~0.95 Hz, stopped on death
  const breathHz = dead ? 0 : mix(0.27, 0.92, clamp(effort * 0.7 + w.exhaustion * 0.65 + w.fear * 0.45 + w.pain * 0.35, 0, 1));
  st.breathPhase = (st.breathPhase + stepDt * breathHz * TAU) % TAU;
  const breathWave = dead ? 0 : (0.5 - 0.5 * Math.cos(st.breathPhase)); // smooth 0..1 inhale/exhale
  const breathAmp = dead ? 0 : (0.09 + 0.34 * clamp(effort + w.exhaustion * 0.8 + (hurt ? 0.32 : 0), 0, 1));

  // Speech / vocal / scream / effort lip-sync amplitude modulation
  const screaming = !!(a._screamUntil && tNow < a._screamUntil);
  const speaking = !!(a._vocalSpeakUntil && tNow < a._vocalSpeakUntil) || fo === 'talk';
  const speakKind = a._vocalKind || (fo === 'talk' ? 'talk' : 'effort');
  let vocalJaw = 0, vocalFunnel = 0, vocalWide = 0;
  if (!dead && (screaming || speaking || a.agony?.active)) {
    const syl = 0.5 + 0.5 * Math.sin(tNow * 13.5 + Math.sin(tNow * 5.2) * 1.4);
    const syl2 = 0.5 + 0.5 * Math.cos(tNow * 8.7);
    if (screaming || a.agony?.active || speakKind === 'scream' || speakKind === 'agony') {
      vocalJaw = 0.72 + 0.24 * syl;
      vocalWide = 0.55 + 0.25 * syl2;
      vocalFunnel = 0.38 * (1 - syl2);
    } else if (speakKind === 'effort') {
      vocalJaw = 0.32 + 0.22 * syl;
      vocalWide = 0.48;
    } else {
      // Natural conversational / bark lip-sync cadence
      vocalJaw = 0.18 + 0.46 * syl;
      vocalFunnel = 0.45 * syl2;
      vocalWide = 0.32 * (1 - syl2);
    }
  }

  // Stress-adaptive natural blinking (every 3.2-5.0s calm, 1.5-2.3s under fear/pain/stress)
  const stress = clamp(w.fear + w.pain * 0.8 + w.anger * 0.5 + (inCombat ? 0.35 : 0), 0, 1);
  if (fo === 'blink') {
    st.blinkPhase = 0.5 + 0.5 * Math.sin(tNow * 5.0);
  } else if (dead) {
    st.blinkPhase = 0;
  } else {
    if (tNow >= st.nextBlinkAt && st.blinkPhase <= 0) {
      st.blinkPhase = 0.001;
      const baseInt = mix(4.2, 1.9, stress);
      st.nextBlinkAt = tNow + baseInt * (0.72 + Math.random() * 0.56);
    }
    if (st.blinkPhase > 0) {
      st.blinkPhase += stepDt / 0.16; // crisp 160ms anatomical blink
      if (st.blinkPhase >= 1) st.blinkPhase = 0;
    }
  }
  const blinkAmt = fo === 'blink' ? st.blinkPhase : (st.blinkPhase > 0 ? Math.sin(st.blinkPhase * Math.PI) : 0);

  // Micro-saccades + subtle threat look-at toward nearest visible enemy
  if (!dead && tNow >= st.nextSaccadeAt) {
    st.nextSaccadeAt = tNow + mix(2.2, 0.75, stress) * (0.65 + Math.random() * 0.7);
    st.saccadeX = (Math.random() - 0.5) * mix(0.32, 0.68, stress);
    st.saccadeY = (Math.random() - 0.5) * 0.24;
  }
  let targetGazeX = dead ? 0 : st.saccadeX;
  let targetGazeY = dead ? -0.25 : st.saccadeY;
  if (!dead && a === p && typeof enemy !== 'undefined' && enemy?.length) {
    let bestD = 18, near = null;
    for (let ei = 0; ei < enemy.length; ei++) {
      const e = enemy[ei];
      if (!e || e.hp <= 0 || e.dead) continue;
      const dd = hypot(e.x - a.x, e.z - a.z);
      if (dd < bestD) { bestD = dd; near = e; }
    }
    if (near) {
      const ang = atan2(near.x - a.x, -(near.z - a.z)) - (a.facing || 0);
      const rel = atan2(sin(ang), cos(ang));
      targetGazeX = clamp(rel * 1.1, -0.85, 0.85) * 0.65 + st.saccadeX * 0.35;
    }
  }

  // Combine target facial channels from all 7 blended emotions + breathing + vocal + recoil/effort
  const recoilGrit = ((a.trigger || 0) > 0 || (a.swing || 0) > 0 || (a.reload || 0) > 0) ? 0.65 : 0;
  const coldShiver = (!dead && (a.cold || 0) > 45) ? 0.16 * abs(sin(tNow * 24)) : 0;

  let tJaw = clamp(
    w.neutral * (breathWave * breathAmp * 0.75) +
    w.focused * (0.06 + breathWave * 0.08) +
    w.pain * (0.42 + breathWave * 0.16) +
    w.fear * (0.34 + breathWave * 0.22) +
    w.anger * (0.24 + recoilGrit * 0.18) +
    w.exhaustion * (0.32 + breathWave * 0.32) +
    w.death * 0.44,
    0, 1
  );
  tJaw = max(tJaw, vocalJaw, coldShiver);

  let tWide = clamp(
    w.pain * 0.88 +
    w.anger * 0.72 +
    w.focused * (0.22 + recoilGrit * 0.35) +
    vocalWide * 0.75,
    0, 1
  );
  let tFunnel = clamp(
    w.fear * 0.52 +
    w.exhaustion * (0.38 + breathWave * 0.30) +
    w.neutral * (breathWave * breathAmp * 0.65) +
    vocalFunnel * 0.85,
    0, 1
  );
  let tBrowUp = clamp(w.pain * 0.82 + w.fear * 0.95, 0, 1);
  let tBrowDown = clamp(w.focused * 0.62 + w.anger * 0.96 + recoilGrit * 0.25, 0, 1);
  let tCheek = clamp(w.pain * 0.88 + w.anger * 0.55 + w.focused * 0.30 + recoilGrit * 0.28, 0, 1);
  let tLid = clamp(
    max(
      blinkAmt,
      w.death * 0.48,
      w.pain * 0.48,
      w.exhaustion * (0.34 + 0.12 * (1 - breathWave)),
      w.focused * 0.18,
      w.anger * 0.24
    ),
    0, 1
  );
  let tEyeWide = clamp(w.fear * 0.38 - w.focused * 0.26 - w.pain * 0.36 - w.anger * 0.22, -0.45, 0.45);
  let tGrit = clamp(w.anger * 0.92 + w.pain * 0.75 + w.focused * (0.25 + recoilGrit * 0.65) + (screaming ? 0.55 : 0), 0, 1);

  // Hierarchical inertialization springs (12 principles: jaw leads -> lips follow -> cheeks/brows follow with micro-delay!)
  [st.jaw, st.jawV] = _faceSpring(st.jaw, st.jawV, tJaw, 15.0, stepDt);
  [st.mouthWide, st.mouthWideV] = _faceSpring(st.mouthWide, st.mouthWideV, tWide, 11.5, stepDt);
  [st.mouthFunnel, st.mouthFunnelV] = _faceSpring(st.mouthFunnel, st.mouthFunnelV, tFunnel, 11.0, stepDt);
  [st.browUp, st.browUpV] = _faceSpring(st.browUp, st.browUpV, tBrowUp, 9.5, stepDt);
  [st.browDown, st.browDownV] = _faceSpring(st.browDown, st.browDownV, tBrowDown, 10.0, stepDt);
  [st.cheek, st.cheekV] = _faceSpring(st.cheek, st.cheekV, tCheek, 9.0, stepDt);
  [st.lid, st.lidV] = _faceSpring(st.lid, st.lidV, tLid, blinkAmt > 0.1 ? 30.0 : 12.0, stepDt);
  [st.eyeWide, st.eyeWideV] = _faceSpring(st.eyeWide, st.eyeWideV, tEyeWide, 11.0, stepDt);
  [st.grit, st.gritV] = _faceSpring(st.grit, st.gritV, tGrit, 12.0, stepDt);
  [st.gazeX, st.gazeXV] = _faceSpring(st.gazeX, st.gazeXV, targetGazeX, 18.0, stepDt);
  [st.gazeY, st.gazeYV] = _faceSpring(st.gazeY, st.gazeYV, targetGazeY, 16.0, stepDt);

  return {
    w, emotion: st.emotion, dead,
    jaw: clamp(st.jaw, 0, 1),
    mouthWide: clamp(st.mouthWide, 0, 1),
    mouthFunnel: clamp(st.mouthFunnel, 0, 1),
    browUp: clamp(st.browUp, 0, 1),
    browDown: clamp(st.browDown, 0, 1),
    cheek: clamp(st.cheek, 0, 1),
    lid: clamp(st.lid, 0, 1),
    eyeWide: clamp(st.eyeWide, -0.5, 1),
    grit: clamp(st.grit, 0, 1),
    gazeX: clamp(st.gazeX, -1, 1),
    gazeY: clamp(st.gazeY, -1, 1),
    breathWave,
    tear: clamp(w.pain * 0.75 + (painVal > 60 ? 0.5 : 0), 0, 1),
    flare: clamp(breathWave * (w.exhaustion * 0.8 + effort * 0.5) + w.anger * 0.65, 0, 1),
  };
}
window.computeFacialState = computeFacialState;

function emote(a,f){
 if(f.isIshimura&&typeof emoteIshimura==='function'){emoteIshimura(a,f);return;}
 if(!f.head?.userData?.face?.U)return;
 const {U,mesh}=f.head.userData.face;
 const fs=computeFacialState(a,f);
 if(U.bruises)U.bruises.value.fromArray(a.brush||[0,0,0]);
 const at=!prefs.less&&a.holes?.find(h=>h.uv);
 if(U.faceHit)U.faceHit.value.set(...(at?.uv||[-1,-1]));
 // Drive shader uniforms (eyelids, brows, lip parting, tears, eye widen/squint, mouth stretch/funnel, gaze, teeth grit, nostril flare)
 U.mimic.value.set(fs.lid, fs.browUp - fs.browDown, fs.jaw, fs.tear);
 U.emotion.value.set(fs.eyeWide, fs.mouthWide - fs.mouthFunnel * 0.65, prefs.less?0:(a.injury?.[0]||0), fs.gazeX);
 if(U.faceAnim2)U.faceAnim2.value.set(fs.gazeY, fs.grit, fs.flare, clamp(fs.browDown*0.8 + fs.browUp*0.5, 0, 1));
 // Drive 6 anatomical 3D morph targets on Classic Ethan (non-clone)
 const inf=mesh?.morphTargetInfluences;
 if(inf&&inf.length>=6){
  inf[0]=fs.jaw;
  inf[1]=fs.mouthWide;
  inf[2]=fs.mouthFunnel;
  inf[3]=fs.browUp;
  inf[4]=fs.browDown;
  inf[5]=fs.cheek;
 }
 // Subtle organic head micro-motion tied to pain/fear/exhaustion/breathing
 if(!f.isClone&&f.r?.[4]&&!fs.dead){
  const tNow=typeof now!=='undefined'?now:0;
  const shiver=fs.w.pain*.045*sin(6*tNow)+fs.w.fear*.032*sin(14*tNow)+fs.w.exhaustion*.022*fs.breathWave;
  f.r[4].rotateX(shiver - fs.w.exhaustion*.04);
  f.r[4].rotateZ(fs.w.pain*.085 - fs.w.fear*.045);
 }
}

// Inspection is animated on a separate clock. It never advances the patrols or changes a save.
let demoMood=-1,studio,standIn,orbitAngle=0,orbitTilt=0,faceFrame=0,faceTime=0,poseSample,dragEye;
function sampleMood(n){
 demoMood=(n+moods.length)%moods.length;
 portrait($('moodView'),demoMood);
 $('moodN').textContent='0'+(demoMood+1)+' / 09';
 let [fear,pain,panic]=[[0,0,0],[32,0,16],[65,0,38],[22,52,16],[23,68,33],[93,24,90],[60,96,44],[0,0,0],[6,0,0]][demoMood];
 poseSample={...p,lostGun:null,captive:null,loss:0,knife:false,burns:0,x:0,y:0,z:0,under:0,sole:0,stance:0,step:0,striding:0,press:0,vault:0,running:false,hands:false,facing:0,yaw:0,pitch:0,swing:0,flinch:0,dodge:0,kick:0,aim:false,hp:100,flee:0,trigger:0,reload:0,sinceHit:0,out:0,v:0,cycle:0,round:1,fear,pain,panic}
}
function showHead(){
 if(!p||!loaded)return;
 if(!studio){
  studio=new T.Scene();
  studio.background=canvasTex(512,256,c=>{
   let bg=c.createRadialGradient(309,122,10,290,130,320);
   bg.addColorStop(0,'#506571');bg.addColorStop(.59,'#263843');bg.addColorStop(1,'#0a141c');
   c.fillStyle=bg;c.fillRect(0,0,512,256)
  });
  studio.add(new T.HemisphereLight(0xfff3e7,0x776a6b,1.44));
  const key=new T.DirectionalLight(0xffe6d9,1.29),rim=new T.DirectionalLight(0xbdd9ff,3.8);
  key.position.set(-2,3,-4);rim.position.set(3,3,1);studio.add(key,rim);
  standIn=person(true);studio.add(standIn.root);prepareReview()
 }
 $('hud').hidden=true;$('panel').hidden=true;$('viewer').hidden=false;controlMode='face';
 faceTime=0;dragEye=null;previewTime=2;rememberMood=expression();rigView=slowReview=false;moveIndex=0;setReviewMode(false);
 camera.fov=34;camera.updateProjectionMatrix();faceLoop(performance.now())
}
function faceLoop(ms){
 if(controlMode!=='face')return;
 const interval=faceTime?clamp((ms-faceTime)*.001,.001,.12):.075;
 faceTime=ms;reviewFrame(interval);faceFrame=requestAnimationFrame(faceLoop)
}
$('viewer').onpointerdown=e=>{
 if(e.target.closest('button'))return;
 dragEye=[e.clientX,e.clientY,e.pointerId];$('viewer').setPointerCapture(e.pointerId)
};
$('viewer').onpointermove=e=>{
 if(!dragEye||dragEye[2]!==e.pointerId)return;
 orbitAngle=turn(orbitAngle-(e.clientX-dragEye[0])*3/innerHeight);
 orbitTilt=clamp(orbitTilt+(e.clientY-dragEye[1])*1.9/innerHeight,-.57,.67);
 dragEye=[e.clientX,e.clientY,e.pointerId]
};
$('viewer').onpointerup=$('viewer').onpointercancel=()=>{dragEye=null};
function closeHead(){
 cancelAnimationFrame(faceFrame);demoMood=-1;dragEye=null;$('viewer').hidden=true;panel('health')
}

window.FACE_EXPRESSIONS = ['neutral','focus','wince_pain','agony_scream','fear_terror','panic_gasp','anger_grit','cold_shiver','exhaustion_pant','shock','cry_sob','dead_slack'];
