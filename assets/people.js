'use strict';
const palette={},paint={};
let suitEnv;
function material(c,shine=0){
 if(!suitEnv){
  let imgs=[];
  for(let i=0;i<6;i++){
   let t=canvasTex(128,128,(ctx)=>{
    let g=ctx.createLinearGradient(0,0,0,128);g.addColorStop(0,'#b1c4df');g.addColorStop(.48,'#344258');g.addColorStop(.5,'#18202c');g.addColorStop(1,'#383535');ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
    for(let j=0;j<9;j++){ctx.fillStyle=j%3?'#627587':'#d4eaff';ctx.fillRect((j*32+9*i)%128,0,2+j,58-(i*j*7)%29)}
   });imgs.push(t.image)
  }
  suitEnv=new T.CubeTexture(imgs);suitEnv.colorSpace=T.SRGBColorSpace;suitEnv.needsUpdate=true
 }
 let key=c+'_'+shine;
 return palette[key]||(palette[key]=new T.MeshPhongMaterial({color:c,shininess:shine||12,specular:shine?0x566680:0x13171b,envMap:shine>55?suitEnv:null,combine:T.MixOperation,reflectivity:.117}))
}
function part(parent,geo,c,x,y,z,w,h,d,rx=0,ry=0,rz=0,s=0){
 let m=new T.Mesh(geo,typeof c==='number'?material(c,s):c);parent.add(m);m.position.set(x,y,z);m.scale.set(w,h,d);m.rotation.set(rx,ry,rz);return m
}
function oval(...a){return part(a.shift(),ball,...a)}
function cube(...a){return part(a.shift(),unit,...a)}
function rod(...a){return part(a.shift(),pipe,...a.slice(0,6),a[4],...a.slice(6))}
function curveBody(parent,c,profile,ratio,s){
 let spline=new T.SplineCurve(profile.map(([y,r])=>new T.Vector2(r,y))),geo=new T.LatheGeometry(spline.getPoints(profile.length*3),24);
 return part(parent,geo,c,0,0,0,1,1,ratio,0,0,0,s)
}
function combine(g){
 const bins={};
 for(let m of g.children.slice()){
  if(!m.isMesh||m.material.transparent||m.material.map||m.userData.keep)continue;
  let k=m.material.shininess;
  let b=bins[k]||(bins[k]={v:[],n:[],c:[],i:[],m:m.material});
  m.updateMatrix();const geo=m.geometry,f=geo.attributes,L=b.v.length/3,normal=new T.Matrix3().getNormalMatrix(m.matrix);
  for(let i=0;i<f.position.count;i++){
   vec.fromBufferAttribute(f.position,i).applyMatrix4(m.matrix);b.v.push(vec.x,vec.y,vec.z);
   vec.fromBufferAttribute(f.normal,i).applyNormalMatrix(normal);b.n.push(vec.x,vec.y,vec.z);m.material.color.toArray(b.c,b.c.length);
  }
  if(geo.index)for(let j of geo.index.array)b.i.push(j+L);else for(let i=0;i<f.position.count;i++)b.i.push(L+i);
  g.remove(m)
 }
 for(let k in bins){
  let b=bins[k],geo=new T.BufferGeometry();
  for(let [a,q] of [['position',b.v],['normal',b.n],['color',b.c]])geo.setAttribute(a,new T.Float32BufferAttribute(q,3));
  geo.setIndex(b.i);
  if(!paint[k]){paint[k]=b.m.clone();paint[k].color.setHex(0xffffff);paint[k].vertexColors=true}
  g.add(new T.Mesh(geo,paint[k]))
 }
}
let _heroRifleProto=null,_heroRifleParts=null;
function rifle(parent,hero=true,fp=false){
 if(hero&&typeof WW2Weapons!=='undefined'){
  const gun=WW2Weapons.buildWeapon('delisle',{isHero:true,fp});
  parent.add(gun);
  if(fp&&typeof loadingGlove==='function')gun.userData.fpGlove=loadingGlove(gun);
  return gun;
 }
 if(hero&&!fp&&_heroRifleProto){
  let gun=_heroRifleProto.clone(true);gun.userData={};parent.add(gun);if(typeof buildReceiver==='function')buildReceiver(gun,false);return gun;
 }
 if(hero&&typeof BlackRainModels!=='undefined'&&typeof partsToGroup==='function'){
  const gun=group(parent);
  if(!_heroRifleParts)_heroRifleParts=BlackRainModels.buildHeroRifle();
  gun.add(partsToGroup(_heroRifleParts,true));
  if(typeof buildReceiver==='function')buildReceiver(gun,fp);
  gun.userData.muzzle=group(gun,0,.039,-.83);
  if(!fp&&!_heroRifleProto){_heroRifleProto=gun.clone(true);}
  return gun;
 }
 let gun=group(parent),wood=hero?0x72432b:0x333935,steel=0x202429;
 if(fp||hero){
   wood=new T.MeshPhongMaterial({map:tex('Wood049'),color:0xab785a,specular:0x343330,shininess:24});
   steel=new T.MeshPhongMaterial({map:tex('Metal039'),color:0x414047,specular:0x4c4c55,shininess:61});
 }
 rod(gun,steel,0,.039,-.46,.015,.79,PI/2);
 if(hero&&typeof buildReceiver==='function')buildReceiver(gun,fp);
 combine(gun);
 if(hero&&!fp&&!_heroRifleProto){const tmp=gun.userData;gun.userData={};_heroRifleProto=gun.clone(true);gun.userData=tmp}
 return gun
}
function firstGun(){
 let g=new T.Group(),gun=rifle(g,true,true);
 supportGlove(gun);
 g.userData.gun=gun;return g;
}
let _hairGeoCache=null,_cloneHairGeoCache=null,_cloneHairMat=null,_hairTexCache=null;
// v0.35 — Korean wavy two-block / Leaf Cut: soft middle part, S-wave curtain bangs,
// airy layered locks over the upper ears and a tapered, gently wavy nape.
function koreanHairTextures(){
 if(_hairTexCache)return _hairTexCache;
 const W=512,H=512;
 const map=canvasTex(W,H,(ctx)=>{
  ctx.fillStyle='#3a241a';ctx.fillRect(0,0,W,H);
  let s=9137;const rnd=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<70;i++){
   const x=rnd()*W,w=4+rnd()*16,l=rnd();
   const g=ctx.createLinearGradient(x-w,0,x+w,0);
   g.addColorStop(0,'rgba(0,0,0,0)');
   g.addColorStop(.5,l>.5?'rgba(122,80,54,'+(.10+rnd()*.16).toFixed(3)+')':'rgba(18,10,7,'+(.14+rnd()*.2).toFixed(3)+')');
   g.addColorStop(1,'rgba(0,0,0,0)');
   ctx.fillStyle=g;ctx.fillRect(x-w,0,w*2,H);
  }
  for(let i=0;i<900;i++){
   const x=rnd()*W,light=rnd()>.42,a=(.08+rnd()*.30).toFixed(3);
   ctx.strokeStyle=light?'rgba(150,102,68,'+a+')':'rgba(16,9,6,'+a+')';
   ctx.lineWidth=.6+rnd()*1.3;
   const ph=rnd()*6.28,amp=.6+rnd()*1.8,per=90+rnd()*160;
   ctx.beginPath();
   for(let y=-10;y<=H+10;y+=8){const xx=x+Math.sin(y/per*6.28+ph)*amp;if(y<0)ctx.moveTo(xx,y);else ctx.lineTo(xx,y)}
   ctx.stroke();
   ctx.save();ctx.translate(x>W/2?-W:W,0);ctx.stroke();ctx.restore();
  }
  const sh=ctx.createLinearGradient(0,0,0,H);
  sh.addColorStop(0,'rgba(0,0,0,.22)');sh.addColorStop(.32,'rgba(120,78,50,.10)');sh.addColorStop(.46,'rgba(176,122,82,.16)');sh.addColorStop(.62,'rgba(90,58,38,.04)');sh.addColorStop(1,'rgba(0,0,0,.18)');
  ctx.fillStyle=sh;ctx.fillRect(0,0,W,H);
 });
 map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;
 const bump=canvasTex(W,H,(ctx)=>{
  ctx.fillStyle='#808080';ctx.fillRect(0,0,W,H);
  let s=4242;const rnd=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<1100;i++){
   const x=rnd()*W,hi=rnd()>.5;
   ctx.strokeStyle=hi?'rgba(255,255,255,'+(.15+rnd()*.35).toFixed(3)+')':'rgba(0,0,0,'+(.15+rnd()*.35).toFixed(3)+')';
   ctx.lineWidth=.7+rnd()*1.4;
   const ph=rnd()*6.28,amp=.6+rnd()*1.6,per=90+rnd()*160;
   ctx.beginPath();
   for(let y=-10;y<=H+10;y+=8){const xx=x+Math.sin(y/per*6.28+ph)*amp;if(y<0)ctx.moveTo(xx,y);else ctx.lineTo(xx,y)}
   ctx.stroke();
   ctx.save();ctx.translate(x>W/2?-W:W,0);ctx.stroke();ctx.restore();
  }
 });
 bump.wrapS=bump.wrapT=T.RepeatWrapping;bump.colorSpace=T.NoColorSpace;
 _hairTexCache={map,bump};return _hairTexCache;
}
function buildKoreanHairGeometry(lowDetail=false){
 const P=[],N=[],U=[],C=[],I=[];
 const C0=V(0,.030,0);
 const RX=.1015,RY=.114,RZ=.1085;
 const D2R=PI/180;
 function dirOf(th,ph){return V(sin(th)*sin(ph),cos(th),-sin(th)*cos(ph))}
 function surf(th,ph,off){
  const d=dirOf(th,ph);
  return V(C0.x+d.x*(RX+off),C0.y+d.y*(RY+off),C0.z+d.z*(RZ+off));
 }
 function frame(th,ph){
  const n=dirOf(th,ph).normalize();
  return {n};
 }
 function samplePath(ctrl,count){
  const pts=ctrl.map(c=>surf(c.th*D2R,c.ph*D2R,c.off));
  const curve=new T.CatmullRomCurve3(pts,false,'centripetal',.5);
  const out=[];
  for(let j=0;j<=count;j++){
   const u=j/count,f=u*(ctrl.length-1),k=min(ctrl.length-2,Math.floor(f)),t=f-k;
   const a=ctrl[k],b=ctrl[k+1];
   out.push({p:curve.getPoint(u),u,th:mix(a.th,b.th,t),ph:mix(a.ph,b.ph,t),w:mix(a.w,b.w,t),lift:mix(a.lift||0,b.lift||0,t)});
  }
  return out;
 }
 const tint=new T.Color();
 function pushV(p,n,u,v,shade){P.push(p.x,p.y,p.z);N.push(n.x,n.y,n.z);U.push(u,v);C.push(tint.r*shade,tint.g*shade,tint.b*shade)}
 function lock(ctrl,opt={}){
  const count=lowDetail?8:(opt.seg||14);
  const S=samplePath(ctrl,count);
  const prof=[[-1,0],[-.55,.78],[0,1],[.55,.78],[1,0],[.5,-.42],[-.5,-.42]];
  const NP=prof.length,L0=P.length/3;
  tint.setHex(opt.color||0xffffff);
  const thick=opt.thick||.0042;
  for(let j=0;j<=count;j++){
   const s=S[j];
   const a=S[max(0,j-1)].p,b=S[min(count,j+1)].p;
   const tg=b.clone().sub(a).normalize();
   const fr=frame(s.th*D2R,s.ph*D2R);
   let n=fr.n.clone().addScaledVector(tg,-fr.n.dot(tg));
   if(n.lengthSq()<1e-6)n=fr.n.clone();
   n.normalize();
   let side=new T.Vector3().crossVectors(tg,n).normalize();
   if(opt.twist){const tw=opt.twist*sin(s.u*PI);const c1=side.clone().multiplyScalar(cos(tw)).addScaledVector(n,sin(tw));n=n.clone().multiplyScalar(cos(tw)).addScaledVector(side,-sin(tw)).normalize();side=c1.normalize();}
   const wEnd=opt.tipW==null?.12:opt.tipW;
   const taper=s.u<.18?mix(.55,1,s.u/.18):mix(1,wEnd,Math.pow((s.u-.18)/.82,1.35));
   const w=s.w*taper;
   const th2=thick*mix(1,.35,s.u);
   const rootSink=s.u<.12?-(1-s.u/.12)*.004:0;
   const center=s.p.clone().addScaledVector(n,s.lift+rootSink);
   for(let k=0;k<NP;k++){
    const [px,py]=prof[k];
    const vp=center.clone().addScaledVector(side,px*w).addScaledVector(n,py*th2);
    const nn=side.clone().multiplyScalar(px*.85).addScaledVector(n,py>=0?(.35+py):-.6).normalize();
    const shade=(.80+.20*max(0,py))*(.86+.14*sin(PI*min(1,s.u*1.15)))*(opt.shade||1);
    pushV(vp,nn,(px*.5+.5)*(opt.uScale||1)+(opt.uOff||0),s.u*(opt.vScale||1),shade);
   }
   if(j){
    for(let k=0;k<NP;k++){
     const k2=(k+1)%NP;
     const a0=L0+(j-1)*NP+k,a1=L0+(j-1)*NP+k2,b0=L0+j*NP+k,b1=L0+j*NP+k2;
     I.push(a0,b0,b1,a0,b1,a1);
    }
   }
  }
  const tipC=P.length/3;const last=S[count];
  pushV(last.p.clone().addScaledVector(frame(last.th*D2R,last.ph*D2R).n,last.lift),frame(last.th*D2R,last.ph*D2R).n,.5,1,.8);
  for(let k=0;k<NP;k++){const k2=(k+1)%NP;I.push(L0+count*NP+k,tipC,L0+count*NP+k2)}
 }
 function hairline(ph){
  const c=cos(ph),front=max(0,c),back=max(0,-c);
  let th=132-front*80;
  const side=abs(sin(ph));
  th-=side*14*back;
  th+=Math.pow(side,3)*front*10;
  return th*D2R;
 }
 function cap(){
  const rows=lowDetail?12:22,cols=lowDetail?28:56;
  const L0=P.length/3;
  tint.setHex(0xd8c4b4);
  for(let j=0;j<=rows;j++){
   const v=j/rows;
   for(let i=0;i<=cols;i++){
    const ph=-PI+TAU*i/cols;
    const thMax=hairline(ph);
    const th=v*thMax;
    const edge=v>.92?(v-.92)/.08:0;
    const off=.0052-.0035*edge*edge+.0016*sin(th)+.0032*max(0,cos(th));
    const p=surf(th,ph,off);
    const n=dirOf(th,ph).normalize();
    const shade=.70+.30*max(0,cos(th))*.6+.12*(1-v);
    pushV(p,n,i/cols*6,v*1.6,shade*(v>.9?.8:1));
   }
  }
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
   const a=L0+j*(cols+1)+i,b=a+1,c=a+cols+1,d=c+1;
   I.push(a,c,b,b,c,d);
  }
 }
 cap();
 const K=lowDetail?.86:1;
 const tones=[0xffffff,0xf1e4d8,0xfff4ea,0xe6d6c8,0xf8ebdf];
 const tone=i=>tones[((i%tones.length)+tones.length)%tones.length];
 // Flowing lock defined in skull angles: from (th0,ph0) at the crown down to (th1,ph1), with an S-wave sway.
 function flow(ph0,ph1,th0,th1,o){
  o=o||{};
  const n=o.n||6,ctrl=[];
  const sway=o.sway==null?6.8:o.sway, phase=o.phase||0;
  for(let i=0;i<=n;i++){
   const u=i/n;
   const th=mix(th0,th1,u);
   let ph=mix(ph0,ph1,Math.pow(u,o.ease||1));
   ph+=sway*sin(u*PI*(o.waves||1.6)+phase)*sin(PI*min(1,u*1.25+.08));
   if(o.flick&&u>.8)ph+=o.flick*(u-.8)/.2;
   const off=mix(o.off0==null?.0125:o.off0,o.off1==null?.013:o.off1,u)+(o.bulge||.0095)*sin(PI*u);
   const w=(o.w||.013)*K;
   const lift=(o.lift||.0060)*sin(PI*min(1,u*1.1))+(o.tipLift&&u>.82?o.tipLift*(u-.82)/.18:0);
   ctrl.push({th,ph,off,w,lift});
  }
  lock(ctrl,{color:tone(o.tone||0),twist:o.twist||0,seg:lowDetail?8:(o.seg||16),thick:o.thick||.0070,shade:o.shade,tipW:o.tipW});
 }
 // ---- Under-layer: dense short locks covering the whole scalp so no cap gaps show ----
 {
  const count=lowDetail?26:48;
  for(let i=0;i<count;i++){
   const ph=-180+(360/count)*(i+.5);
   const a=abs(((ph+540)%360)-180); // 0 front .. 180 back
   if(a<34)continue; // leave the front for the part & curtains
   const back=a>120;
   const th1=back?126-(a-120)*.05:104-(34-min(a,34))*0; 
   const thEnd=a<70?96:a<120?108:128-(a-120)*.08;
   flow(ph*.55,ph,6,thEnd,{w:.017,sway:4.2,phase:i*1.7,waves:1.5,off0:.0085,off1:.0065,bulge:.005,lift:.0035,tone:i,shade:.86,seg:12});
  }
 }
 // ---- Crown top: locks sweeping back from the part ----
 for(const s of [1,-1]){
  for(let i=0;i<4;i++){
   const ph0=s*(8+i*10);
   flow(ph0,s*(150-i*22),4, i<2?74:64,{w:.0125,sway:6.4*s,phase:i,waves:1.45,off0:.014,off1:.013,lift:.0085,tone:i+1,bulge:.011,tipLift:.004});
  }
 }
 flow(180,180,2,128,{w:.013,sway:5,phase:.6,waves:1.8,lift:.004,tone:2,tipLift:.004});
 // ---- Sides: airy layered S-wave locks over the upper ears ----
 for(const s of [1,-1]){
  flow(s*30,s*78,8,98,{w:.013,sway:7.2*s,phase:.4,waves:1.7,lift:.008,tone:0,bulge:.0105,tipLift:.0045});
  flow(s*55,s*92,6,102,{w:.013,sway:-7.0*s,phase:.2,waves:1.75,lift:.008,tone:2,bulge:.0105,tipLift:.0045});
  flow(s*85,s*104,6,106,{w:.013,sway:7.2*s,phase:.8,waves:1.75,lift:.008,tone:1,bulge:.010,tipLift:.004});
  flow(s*110,s*124,6,116,{w:.013,sway:-7.0*s,phase:.5,waves:1.8,lift:.008,tone:3,bulge:.010,tipLift:.004});
  // shorter tucked lower layer around the ear (two-block)
  flow(s*62,s*70,52,100,{w:.010,sway:2.5*s,waves:1.2,off0:.005,off1:.004,lift:.002,tone:4,shade:.9,seg:10});
  flow(s*96,s*102,54,106,{w:.010,sway:-2.5*s,waves:1.2,off0:.005,off1:.004,lift:.002,tone:1,shade:.9,seg:10});
  flow(s*52,s*56,58,100,{w:.007,sway:1.5*s,waves:1.1,off0:.005,off1:.003,lift:.001,tone:2,shade:.88,seg:10});
 }
 // ---- Back: layered wavy locks tapering to the nape with flicked ends ----
 for(const s of [1,-1]){
  flow(s*130,s*146,6,127,{w:.0135,sway:7.8*s,phase:.3,waves:1.95,lift:.0075,tone:0,bulge:.0095,flick:6.5*s,tipLift:.007});
  flow(s*150,s*160,4,131,{w:.0135,sway:-7.6*s,phase:.7,waves:1.95,lift:.0075,tone:2,bulge:.0095,flick:-5.5*s,tipLift:.007});
  flow(s*168,s*174,4,133,{w:.013,sway:6.8*s,phase:1.1,waves:2.0,lift:.0075,tone:1,bulge:.0095,flick:5.5*s,tipLift:.0075});
  // lower nape layer
  flow(s*140,s*144,64,130,{w:.010,sway:3*s,waves:1.3,off0:.006,off1:.005,lift:.002,tone:3,shade:.9,flick:3*s,seg:12});
  flow(s*160,s*164,66,133,{w:.010,sway:-3*s,waves:1.3,off0:.006,off1:.005,lift:.002,tone:4,shade:.9,flick:-3*s,seg:12});
 }
 // ---- Front: soft middle part + S-wave curtain bangs framing the forehead ----
 for(const s of [1,-1]){
  // main curtain: airy root lift from soft middle part, sweeping outward in a loose S-wave
  lock([
   {th:10,ph:s*4,off:.015,w:.0105*K,lift:.005},
   {th:26,ph:s*8,off:.021,w:.0135*K,lift:.009},
   {th:42,ph:s*16,off:.022,w:.014*K,lift:.009},
   {th:56,ph:s*27,off:.020,w:.0135*K,lift:.007},
   {th:68,ph:s*38,off:.018,w:.012*K,lift:.007},
   {th:78,ph:s*47,off:.018,w:.0095*K,lift:.008},
   {th:85,ph:s*55,off:.021,w:.006*K,lift:.011},
   {th:85,ph:s*59,off:.019,w:.0025*K,lift:.007}
  ],{color:tone(s>0?0:1),twist:.55*s,seg:20,thick:.0072});
  // second curtain layer behind, framing the cheekbone
  lock([
   {th:10,ph:s*14,off:.013,w:.010*K,lift:.002},
   {th:26,ph:s*20,off:.018,w:.013*K,lift:.005},
   {th:42,ph:s*29,off:.019,w:.0135*K,lift:.005},
   {th:56,ph:s*39,off:.018,w:.013*K,lift:.004},
   {th:68,ph:s*49,off:.016,w:.011*K,lift:.004},
   {th:78,ph:s*58,off:.016,w:.007*K,lift:.006},
   {th:81,ph:s*61,off:.015,w:.0025*K,lift:.004}
  ],{color:tone(2),twist:-.4*s,seg:18,thick:.0065});
  // outer curtain merging into the side
  lock([
   {th:14,ph:s*26,off:.013,w:.0095*K,lift:.002},
   {th:30,ph:s*34,off:.019,w:.0125*K,lift:.005},
   {th:46,ph:s*43,off:.020,w:.013*K,lift:.005},
   {th:60,ph:s*52,off:.018,w:.012*K,lift:.004},
   {th:74,ph:s*61,off:.016,w:.009*K,lift:.004},
   {th:86,ph:s*69,off:.016,w:.003*K,lift:.006}
  ],{color:tone(3),twist:.35*s,seg:18,thick:.0065});
  // loose wispy strands framing the soft middle part & temple
  lock([
   {th:16,ph:s*3,off:.017,w:.0048*K,lift:.005},
   {th:34,ph:s*7,off:.022,w:.0062*K,lift:.008},
   {th:50,ph:s*15,off:.022,w:.0055*K,lift:.007},
   {th:65,ph:s*25,off:.019,w:.0042*K,lift:.006},
   {th:78,ph:s*35,off:.020,w:.002*K,lift:.008}
  ],{color:tone(4),twist:.35*s,seg:14,thick:.0055});
  lock([
   {th:22,ph:s*19,off:.018,w:.0042*K,lift:.006},
   {th:40,ph:s*27,off:.024,w:.0052*K,lift:.009},
   {th:58,ph:s*38,off:.022,w:.0046*K,lift:.007},
   {th:76,ph:s*48,off:.021,w:.0024*K,lift:.009}
  ],{color:tone(1),twist:-.4*s,seg:12,thick:.0052});
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(P,3));
 geo.setAttribute('normal',new T.Float32BufferAttribute(N,3));
 geo.setAttribute('uv',new T.Float32BufferAttribute(U,2));
 geo.setAttribute('color',new T.Float32BufferAttribute(C,3));
 geo.setIndex(I);
 geo.computeBoundingSphere();
 return geo;
}
function makeKoreanHairMaterial(drift){
 const tx=koreanHairTextures();
 const mat=new T.MeshStandardMaterial({map:tx.map,bumpMap:tx.bump,bumpScale:.0022,vertexColors:true,color:0xffffff,roughness:.46,metalness:.02,side:T.DoubleSide});
 mat.customProgramCacheKey=()=>'ethan-korean-hair-036';
 mat.onBeforeCompile=shader=>{
  shader.uniforms.drift=drift;
  shader.vertexShader='uniform vec3 drift;\n'+shader.vertexShader.replace('#include <begin_vertex>',[
   '#include <begin_vertex>',
   'float endWeight=1.-smoothstep(-.075,.136,position.y);',
   'transformed+=drift*endWeight*(.86+.14*sin(position.x*98.+position.z*68.));'
  ].join('\n'));
 };
 return mat;
}
function attachKoreanHairToIshimura(f){
 const meshes=f.ishimuraMeshes;if(!meshes||!f.head)return;
 if(meshes.hair){
  meshes.hair.visible=false;
  meshes.hair.userData.replacedByKoreanHair=true;
 }
 if(!_hairGeoCache)_hairGeoCache=buildKoreanHairGeometry(false);
 const drift={value:V()};f.head.userData.hairDrift=drift;
 const mat=makeKoreanHairMaterial(drift);
 const hair=new T.Mesh(_hairGeoCache,mat);
 hair.name='ethan_korean_hair';hair.userData.keep=true;
 hair.scale.set(.84,.80,.86);
 hair.position.set(.004,-.016,.007);
 hair.castShadow=false;hair.receiveShadow=true;
 f.head.add(hair);
 f.koreanHair=hair;
}
function face(head,isClone=false){
 facialMesh(head,isClone);
 let geo=isClone?_cloneHairGeoCache:_hairGeoCache;
 if(!geo){
  geo=buildKoreanHairGeometry(isClone);
  if(isClone)_cloneHairGeoCache=geo;else _hairGeoCache=geo;
 }
 let mat;
 const drift={value:V()};head.userData.hairDrift=drift;
 if(isClone&&_cloneHairMat){
  mat=_cloneHairMat;
 }else{
  mat=makeKoreanHairMaterial(isClone?{value:V()}:drift);
  if(isClone)_cloneHairMat=mat;
 }
 let hair=new T.Mesh(geo,mat);hair.name='ethan_korean_hair';hair.userData.keep=true;head.add(hair);
 oval(head,0x211515,0,.058,.020,.086,.074,.074); // v0.35: kept inside the skull so it never pokes through the new hair
}
function fists(){
 let g=group(hand);hand.userData.fists=g;
 for(let s of [-1,1]){
  let q=group(g,s*.185,0,-.002);
  oval(q,0x0b0b0f,0,-.096,.081,.066,.167,.071,-.69,0,s*.34,80);
  for(let j=0;j<4;j++)oval(q,0x101117,.018*s,j*.027,-.028,.047,.022,.049,.26,0,0,90);
  oval(q,0x14141a,-.018*s,.023,-.003,.026,.062,.037,0,0,.48*s,90);combine(q)
 }
}

