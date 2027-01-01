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

function getAnatomicalEarMaterial() {
  if (_earMatCache) return _earMatCache;
  // Exact match to Classic Ethan's sideSkin linear(0.605, 0.405, 0.376) -> sRGB 0xd6b1a8, with matching subtle emissive lift
  const mat = new T.MeshStandardMaterial({
    color: 0xd6b1a8,
    vertexColors: true,
    roughness: 0.64,
    metalness: 0.0,
    side: T.FrontSide,
  });
  mat.customProgramCacheKey = () => 'ethan-ear-01';
  mat.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * 0.30;'
    );
  };
  _earMatCache = mat;
  return mat;
}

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
  // Three relative morph targets move the jaw, the inner eyebrows and the cheeks.
  geo.morphTargetsRelative=true;
  geo.morphAttributes.position=[0,1,2].map(n=>{
   const out=[];
   for(let i=0;i<points.length;i+=3){
    let x=points[i],y=points[i+1],z=points[i+2];
    const peak=(X,Y,W,H)=>Math.exp(-(((abs(x)-X)/W)**2+((y-Y)/H)**2))*clamp(-z*16);
    let k=n===0?peak(0,-.097,.081,.037):n===1?peak(.022,.035,.024,.016):peak(.043,-.004,.025,.02);
    out.push(0,k*[-.012,.006,.003][n],k*[.006,-.003,-.002][n])
   }
   return new T.Float32BufferAttribute(out,3)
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
 skin.customProgramCacheKey=()=>'ethan-face-02';
 U={bruises:{value:new T.Vector3()},mudTexture:{value:tex("Ground048")},customMap,photoAmount,photoMatrix,faceHit:{value:new T.Vector2(-1,-1)},mimic:{value:new T.Vector4()},emotion:{value:new T.Vector4()}};
 skin.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,U);clayVarying(shader);surfaceShader(shader);
  shader.vertexShader='attribute float runoff;varying float frontFaceE;varying float vein;varying vec3 vHeadPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfrontFaceE=-position.z;vein=runoff;vHeadPos=position;');
  shader.fragmentShader='varying float frontFaceE;varying float vein;varying vec3 vHeadPos;uniform vec3 bruises;uniform sampler2D mudTexture;uniform vec4 mimic,emotion;uniform sampler2D customMap;uniform float photoAmount;uniform mat3 photoMatrix;uniform vec2 faceHit;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
   vec2 st=vMapUv;
   float x=st.x-.511, d=abs(x), C=st.y-.589;
   float region=1.-smoothstep(.032,.064,abs(d-.097));
   float lidCurve=C+.007-.004*pow(abs(d-.096)/.042,2.);
   float eyelid=1.-smoothstep(.58,1.12,length(vec2((d-.096)/.057,lidCurve/.045)));
   float lid=clamp(mimic.x+.23*(x<0.?bruises.x:bruises.y),0.,1.)*eyelid;
   float brow=1.-smoothstep(.028,.065,abs(C-.062));
   st.y-=mimic.y*.011*brow*smoothstep(.017,.048,C)*(1.-smoothstep(.054,.153,d))*smoothstep(.003,.051,d);
   st.y+=eyelid*(C*.18*(-emotion.x)+lid*.007+clamp(C*lid*1.1,-.013,.018));
   st.x+=emotion.w*eyelid*.009*(1.-smoothstep(.016,.039,abs(d-.097)));
   float L=1.-smoothstep(.04,.081,d);
   float lip=st.y-.382+.007*smoothstep(.02,.068,d);
   float part=mimic.z*(1.-smoothstep(.014,.064,d))*.014;
   st.y+=L*emotion.y*.009*smoothstep(.01,.064,d)*(1.-smoothstep(.032,.07,abs(lip)));
   st.y-=sign(lip)*min(part,abs(lip))*(1.-smoothstep(.028,.073,abs(lip)));
   vec3 col=texture2D(map,st).rgb;
   float mask=photoAmount*(1.-smoothstep(.83,1.,length((st-vec2(.511,.503))/vec2(.207,.265))));
   if(mask>.0)col=mix(col,texture2D(customMap,(photoMatrix*vec3(st,1.)).xy).rgb,mask);
   float blade=1.-smoothstep(.029,.048,abs(d-.096));
   float lash=(1.-smoothstep(.0008,.0032,abs(lidCurve)))*blade;
   vec3 shut=texture2D(map,vec2(st.x,.548+lidCurve*.26)).rgb;
   float crease=1.-smoothstep(.0,.004,abs(lidCurve-.012));
   shut*=.91-.17*crease-.18*exp(-abs(lidCurve)*185.);
   float cover=smoothstep(.32,.95,mimic.x)*smoothstep(.03,.81,eyelid);
   col=mix(col,shut,cover);
   col=mix(col,vec3(.025,.011,.013),.96*lash*lid);
   col=mix(col,vec3(.024,.002,.003)+vec3(.148,.095,.073)*smoothstep(.004,.012,lip),1.-smoothstep(part,part+.0016,abs(lip)+.001));
   float tX=d-.108-.012*sin(C*26.+sign(x))+.029*C;
   float drip=mimic.w*smoothstep(-.218,-.11,C)*smoothstep(-.16*mimic.w-.026,-.16*mimic.w+.01,C)*smoothstep(.009,.027,-C);
   col*=1.-drip*.24*(1.-smoothstep(.002,.008,abs(tX)));
   col+=vec3(.12,.17,.19)*drip*(1.-smoothstep(.0002,.0019,abs(tX-.002)));
   col.gb*=1.-emotion.y*eyelid*.22;
   float jawW=mix(.112,.160,smoothstep(.30,.50,st.y));
   jawW=mix(jawW,.158,smoothstep(.52,.64,st.y));
   jawW=mix(jawW,.138,smoothstep(.65,.73,st.y));
   float faceMaskX=1.-smoothstep(jawW-.030,jawW,d);
   float faceMaskY=smoothstep(.285,.345,st.y)*(1.-smoothstep(.66,.71,st.y));
   float faceMaskZ=smoothstep(.020,.064,frontFaceE);
   float skinGrain=(texture2D(mudTexture,st*5.2).r-.5)*.024;
   float jawShade=smoothstep(-.115,-.02,vHeadPos.y);
   vec3 sideSkin=mix(vec3(.495,.320,.292),vec3(.605,.405,.376),jawShade)+vec3(skinGrain);
   col=mix(sideSkin,col,faceMaskX*faceMaskY*faceMaskZ);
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
 const cavity=new T.Mesh(fRes.sph,fRes.cavityMat);cavity.position.set(0,-0.056,-0.066);cavity.scale.set(0.028,0.022,0.028);head.add(cavity);
 const uTeeth=new T.Mesh(fRes.cyl,fRes.teethMat);uTeeth.position.set(0,-0.049,-0.083);uTeeth.scale.set(0.019,0.006,0.010);head.add(uTeeth);
 const uLip=new T.Mesh(fRes.sph,fRes.lipMat);uLip.position.set(0,-0.048,-0.082);uLip.scale.set(0.020,0.0038,0.005);head.add(uLip);anat.upperLip=uLip;
 // Articulated opening lower jaw pivot (rotates smoothly open during screams, agony, gasps, fear, exhaustion!)
 const jaw=group(head,0,-0.048,-0.032);
 const lTeeth=new T.Mesh(fRes.cyl,fRes.teethMat);lTeeth.position.set(0,-0.008,-0.050);lTeeth.scale.set(0.017,0.0055,0.009);jaw.add(lTeeth);
 const lLip=new T.Mesh(fRes.sph,fRes.lipMat);lLip.position.set(0,-0.009,-0.051);lLip.scale.set(0.018,0.0040,0.0055);jaw.add(lLip);anat.lowerLip=lLip;
 const tongue=new T.Mesh(fRes.sph,fRes.tongueMat);tongue.position.set(0,-0.006,-0.039);tongue.scale.set(0.014,0.0055,0.018);jaw.add(tongue);anat.tongue=tongue;
 anat.jaw=jaw;
 head.userData.face.anat=anat;
 // Build internal 3D skull inside head (revealed beneath deep head wounds/destruction; hidden in 1P view!)
 if(typeof buildInternalSkull==='function')buildInternalSkull(head);
}
function emote(a,f){
 if(f.isIshimura&&typeof emoteIshimura==='function'){emoteIshimura(a,f);return;}
 if(f.isClone||!f.head?.userData?.face?.mesh?.morphTargetInfluences)return;
 let {U,mesh}=f.head.userData.face,i=expression();
 const _fo=a===p?window._labFaceOverride:null;
 if(_fo==='calm')i=0;else if(_fo==='pain')i=3;else if(_fo==='angry')i=1;else if(_fo==='fear')i=5;else if(_fo==='tired')i=8;else if(_fo==='blink')i=7;
 U.bruises.value.fromArray(a.brush||[0,0,0]);
 const at=!prefs.less&&a.holes?.find(h=>h.uv);U.faceHit.value.set(...(at?.uv||[-1,-1]));
 const panic=i===5,cry=i===4,ache=i===3||i===6,shock=panic||i===2,resting=i===8;
 let cycle=now%(panic?1.54:cry?1.97:4.7);
 const blink=easeBand(cycle,.63,.717)*(1-easeBand(cycle,.753,.892)),sob=.5+.5*sin(now*7+sin(now*3));
 const tension=ache?1:cry?.83:shock?.57:i===1?.26:0;
 const closed=i===7?1:ache?.45+.22*sin(now*4.5):cry?.37*sob:resting?.15:0;
 const brows=shock?1:cry?.87:i===1?.46:ache?-.5:.04;
 const exhale=(f.gait?.effort||0)*(.11+.12*cos(f.gait?.breath||0));
 const mouth=panic?.69+sob*.31:i===6?.95:ache?.4+sob*.29:cry?.18+.53*sob:shock?.29+sob*.17:resting?.19:.024+exhale;
 const t=1-Math.exp(-max(.001,dt)*13);
 let M=U.mimic.value;
 M.lerp(new T.Vector4(closed,brows,mouth,cry||i===6?1:0),t);M.x=max(M.x,blink);
 const dart=Math.tanh(2.2*sin(2.14*now+.63*sin(now*5.2)));
 const glance=(shock?.72:i===1?.49:.19)*dart+.04*sin(now*8);
 U.emotion.value.lerp(new T.Vector4(shock?.74:i===1?.27:-tension*.26,tension,prefs.less?0:a.injury[0],glance),t);
 // v0.22: 12-expression facial mimicry driving 3D opening jaw, eyelids, eye darting, tongue & scream sync!
 const screaming=a._screamUntil&&now<a._screamUntil;
 const screamOpen=screaming?(a._screamAmp||0.88)*(0.75+0.25*sin(now*19)):0;
 const agonyOpen=a.agony?.active?(0.72+0.28*sin(now*11)):0;
 const coldShiver=(a.cold||0)>42?0.18*abs(sin(now*24)):0;
 const deadSlack=(a.hp<=0||a.dead)&&!a.agony?.active;
 const jawAmt=deadSlack?0.32:max(M.z,screamOpen,agonyOpen,coldShiver);
 mesh.morphTargetInfluences[0]=jawAmt*.28;mesh.morphTargetInfluences[1]=M.y*.25;mesh.morphTargetInfluences[2]=max(tension,screaming?0.9:0)*.28;
 const anat=f.head.userData.face.anat;
 if(anat){
  if(anat.jaw){anat.jaw.rotation.x=clamp(jawAmt*0.52,0,0.56);anat.jaw.visible=jawAmt>0.12;}
  if(anat.tongue)anat.tongue.position.z=-0.039-jawAmt*0.008;
  const lidClose=deadSlack?0.85:M.x;
  for(let ei=0;ei<2;ei++){
   if(anat.upperLids[ei])anat.upperLids[ei].position.y=0.020-lidClose*0.0075;
   if(anat.lowerLids[ei])anat.lowerLids[ei].position.y=0.006+tension*0.0025;
   if(anat.eyes[ei])anat.eyes[ei].rotation.y=clamp(U.emotion.value.w*0.28,-0.25,0.25);
  }
 }
 const shiver=cry?.085*sob:ache?.055*sin(6*now):panic?.038*sin(now*14):.005*sin(now);
 f.r[4].rotateX(shiver-(cry?.11:0));f.r[4].rotateZ(ache?.125:cry?-.071:0);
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
