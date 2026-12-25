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
let _heroRifleProto=null;
function rifle(parent,hero=true,fp=false){
 if(hero&&!fp&&_heroRifleProto){
  let gun=_heroRifleProto.clone(true);gun.userData={};parent.add(gun);return gun;
 }
 let gun=group(parent),wood=hero?0x72432b:0x333935,steel=0x202429;
 if(fp||hero){
   wood=new T.MeshPhongMaterial({map:tex('Wood049'),color:0xab785a,specular:0x343330,shininess:24});
   steel=new T.MeshPhongMaterial({map:tex('Metal039'),color:0x414047,specular:0x4c4c55,shininess:61});
 }
 // Rounded cross sections through the stock, palm swell, fore-end and butt pad.
 const stock=(mat,profile)=>{
  let positions=[],uv=[],tri=[];
  const sides=16;
  for(let i=0;i<profile.length;i++){
   let [z,y,w,h]=profile[i];
   for(let j=0;j<=sides;j++){
    const a=TAU*j/sides,k=positions.length/3,rounded=t=>Math.sign(t)*Math.pow(abs(t),.71);
    positions.push(w*rounded(cos(a)),y+h*rounded(sin(a)),z);uv.push(z+.5,j/sides);
    if(i&&j)tri.push(k-sides-2,k-sides-1,k,k-sides-2,k,k-1)
   }
  }
  let geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(tri);geo.computeVertexNormals();
  const o=new T.Mesh(geo,typeof mat==='number'?material(mat):mat);gun.add(o)
 };
 stock(wood,[[-.488,0,.001,.001],[-.483,0,.025,.024],[-.45,.002,.029,.028],[-.233,.002,.035,.032],[-.077,.003,.035,.032],[.019,-.003,.033,.024],[.072,-.02,.024,.021],[.129,-.042,.022,.023],[.166,-.038,.029,.034],[.212,-.042,.031,.047],[.294,-.056,.032,.056]]);
 stock(steel,[[.294,-.056,.033,.057],[.304,-.056,.033,.057],[.307,-.056,.029,.054],[.308,-.056,.001,.001]]);
 rod(gun,steel,0,.039,-.46,.015,.79,PI/2);
 if(!hero)rod(gun,steel,0,.04,-.1,.026,.29,PI/2,0,0,39);
 for(let z of [-.32,-.45])cube(gun,steel,0,.012,z,.071,.089,.018);
 cube(gun,steel,0,.06,-.8,.009,.038,.017);
 cube(gun,steel,0,.066,-.24,.05,.021,.029);
 if(!hero)cube(gun,steel,.049,.041,-.027,.081,.013,.013,0,0,-.26);
 if(!hero)oval(gun,0x303236,.09,.03,-.027,.021,.021,.021,0,0,0,35);
 if(hero)buildReceiver(gun,fp);
 // Raised iron sights on the actual rifle. The notch brackets the physical front post.
 if(hero){
  cube(gun,steel,0,.09,-.797,.011,.048,.016);
  cube(gun,0xb5aa90,0,.115,-.787,.007,.004,.003);
  for(let s of [-1,1]){
   cube(gun,steel,.014*s,.095,-.24,.012,.04,.013,0,0,-s*.055);
   cube(gun,0xb3aa95,.012*s,.112,-.232,.004,.003,.002)
  }
 }
 if(!hero)cube(gun,steel,0,-.09,-.21,.065,.17,.085,.16);
 combine(gun);
 if(hero&&!fp&&!_heroRifleProto){const tmp=gun.userData;gun.userData={};_heroRifleProto=gun.clone(true);gun.userData=tmp}
 return gun
}
function firstGun(){
 let g=new T.Group(),gun=rifle(g,true,true);
 supportGlove(gun);
 g.userData.gun=gun;return g;
}
let _hairGeoCache=null,_cloneHairGeoCache=null,_hairStrandTex=null;
function _getHairStrandTex(){
 if(_hairStrandTex)return _hairStrandTex;
 _hairStrandTex=canvasTex(128,128,(ctx)=>{
  ctx.fillStyle='#c8b8ae';ctx.fillRect(0,0,128,128);
  for(let x=0;x<128;x+=2){
   const shade=152+Math.floor(Math.sin(x*0.73)*32+Math.cos(x*1.9)*22);
   ctx.fillStyle='rgb('+shade+','+Math.floor(shade*0.92)+','+Math.floor(shade*0.86)+')';
   ctx.fillRect(x,0,2,128);
  }
  for(let i=0;i<90;i++){
   const x=(i*17)%128,w=1+(i%2);
   ctx.strokeStyle=i%3?'rgba(28,18,14,0.34)':'rgba(255,236,220,0.22)';
   ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x,0);
   for(let y=0;y<=128;y+=16)ctx.lineTo(x+Math.sin(y*0.09+i)*2.4,y);
   ctx.stroke();
  }
  const grad=ctx.createLinearGradient(0,0,0,128);
  grad.addColorStop(0,'rgba(18,11,9,0.42)');
  grad.addColorStop(0.28,'rgba(255,255,255,0.0)');
  grad.addColorStop(0.82,'rgba(255,244,235,0.08)');
  grad.addColorStop(1,'rgba(24,15,12,0.26)');
  ctx.fillStyle=grad;ctx.fillRect(0,0,128,128);
 });
 _hairStrandTex.wrapS=_hairStrandTex.wrapT=T.RepeatWrapping;
 _hairStrandTex.colorSpace=T.SRGBColorSpace;
 return _hairStrandTex;
}
function _buildCurlyHairGeo(isClone){
 const savedSeed=seed;seed=202622;
 const P=[],N=[],UV=[],C=[],M=[],I=[];
 const paletteHex=[0x1b120e,0x241711,0x2e1d15,0x372319,0x211510,0x422a1e,0x170f0c,0x4d3123];
 const tmpCol=new T.Color();
 function skullSurf(az,el){
  const se=sin(el),ce=cos(el),sa=sin(az),ca=cos(az);
  return V(0.096*se*sa,0.024+0.114*ce,0.005+0.100*se*ca);
 }
 const capRows=isClone?10:18,capCols=isClone?16:28,capBase=P.length/3;
 for(let j=0;j<=capRows;j++){
  const v=j/capRows;
  for(let i=0;i<=capCols;i++){
   const u=i/capCols,az=(u-0.5)*TAU;
   const front=clamp(-cos(az),0,1);
   const side=abs(sin(az));
   const maxEl=PI*(0.76-0.36*front-0.14*side*(1-front));
   const el=v*maxEl;
   const pt=skullSurf(az,el);
   const bump=0.007+0.005*sin(az*7+el*9)+0.003*cos(az*13-el*6);
   const outDir=V(pt.x,pt.y-0.024,pt.z-0.005).normalize();
   pt.addScaledVector(outDir,bump);
   P.push(pt.x,pt.y,pt.z);
   N.push(outDir.x,outDir.y,outDir.z);
   UV.push(u*4,v*3);
   const sh=0.55+0.25*v;
   tmpCol.setHex(0x1b120e);
   C.push(tmpCol.r*sh,tmpCol.g*sh,tmpCol.b*sh);
   const zId=front>0.55?1:side>0.65?(sin(az)>0?2:3):(el<0.55?0:4);
   M.push(zId,0.06+0.12*v,az*3.1);
   if(i&&j){
    const b=capBase+j*(capCols+1)+i;
    I.push(b-capCols-2,b-1,b,b-capCols-2,b,b-capCols-1);
   }
  }
 }
 function addCurlLock(az0,el0,len,width,loft,curlAmp,curlFreq,curlDir,swayAz,zoneId,colHex,napeTaper=0){
  const segs=isClone?6:10;
  const cross=isClone?3:4;
  const baseIdx=P.length/3;
  const phase=ran(0,TAU);
  const W=width*(isClone?1.38:1.0);
  tmpCol.setHex(colHex);
  const pts=[],norms=[];
  for(let j=0;j<=segs;j++){
   const t=j/segs;
   const el=el0+t*len;
   const wave=sin(t*curlFreq*PI+phase)*curlAmp*(0.28+0.72*t);
   const coil=cos(t*curlFreq*PI+phase)*curlAmp*0.42*t;
   const az=az0+swayAz*t*t+wave*curlDir;
   const basePt=skullSurf(az,min(el,PI*0.86));
   const outN=V(basePt.x,basePt.y-0.024,basePt.z-0.005).normalize();
   const arch=sin(t*PI)*0.65+(1-t)*0.22+t*0.35*(1-napeTaper*0.82);
   const radial=0.006+loft*arch+coil*0.45;
   const drop=t*t*(zoneId===1?0.016:zoneId===4?0.022:0.014);
   const pt=basePt.clone().addScaledVector(outN,radial);
   pt.y-=drop;
   if(napeTaper>0&&t>0.55){
    const nt=(t-0.55)/0.45;
    pt.z-=nt*0.014*napeTaper;
   }
   pts.push(pt);norms.push(outN);
  }
  for(let j=0;j<=segs;j++){
   const t=j/segs;
   const prev=pts[max(0,j-1)],next=pts[min(segs,j+1)];
   const tang=next.clone().sub(prev);
   if(tang.lengthSq()<1e-8)tang.set(0,-1,0);else tang.normalize();
   const outN=norms[j];
   const sideV=new T.Vector3().crossVectors(tang,outN);
   if(sideV.lengthSq()<1e-8)sideV.set(1,0,0);else sideV.normalize();
   const twist=sin(t*curlFreq*PI*0.7+phase)*0.48*curlDir;
   const ct=cos(twist),st=sin(twist);
   const sVec=sideV.clone().multiplyScalar(ct).addScaledVector(outN,st);
   const nVec=outN.clone().multiplyScalar(ct).addScaledVector(sideV,-st).normalize();
   const wProf=(0.58+0.52*sin(t*PI*0.88))*clamp((1-t)*3.2+0.12,0.12,1.0);
   const halfW=W*wProf;
   const archH=halfW*0.58;
   const tipW=clamp(Math.pow(t,1.35)*0.95+0.05,0,1);
   const lenShade=0.66+0.44*sin(t*PI*0.82)+0.14*cos(t*curlFreq*PI+phase);
   for(let k=0;k<cross;k++){
    const f=(k/(cross-1))*2-1;
    const archFactor=1-f*f;
    const vPos=pts[j].clone().addScaledVector(sVec,f*halfW).addScaledVector(nVec,archFactor*archH);
    const vNorm=nVec.clone().multiplyScalar(0.75+0.35*archFactor).addScaledVector(sVec,f*0.65).normalize();
    P.push(vPos.x,vPos.y,vPos.z);
    N.push(vNorm.x,vNorm.y,vNorm.z);
    UV.push(k/(cross-1),t*1.6);
    const edgeShade=lenShade*(0.76+0.28*archFactor);
    C.push(min(1,tmpCol.r*edgeShade),min(1,tmpCol.g*edgeShade),min(1,tmpCol.b*edgeShade));
    M.push(zoneId,tipW,phase);
    if(j>0&&k<cross-1){
     const cur=baseIdx+j*cross+k;
     const prv=cur-cross;
     I.push(prv,cur,cur+1,prv,cur+1,prv+1);
    }
   }
  }
 }
 const nCrown=isClone?32:76;
 for(let i=0;i<nCrown;i++){
  const az=i*2.39996+ran(-0.2,0.2);
  addCurlLock(az,ran(0.05,0.46),ran(0.42,0.82),ran(0.014,0.024),ran(0.024,0.042),ran(0.14,0.28),ran(1.6,2.7),rand()>.5?1:-1,ran(-0.28,0.28),0,pick(paletteHex));
 }
 const nBangs=isClone?26:62;
 for(let i=0;i<nBangs;i++){
  const t=i/nBangs;
  const spread=mix(-0.92,0.92,t)+ran(-0.08,0.08);
  const az0=PI+spread;
  const center=1-min(1,abs(spread)/0.95);
  const partDir=spread>-0.14?1:-1;
  const sway=partDir*ran(0.05,0.24)+ran(-0.14,0.14);
  addCurlLock(az0,ran(0.18,0.52),ran(0.56,0.84)+center*0.14,ran(0.012,0.022),ran(0.020,0.038)+center*0.006,ran(0.15,0.32),ran(1.8,3.1),rand()>.35?partDir:-partDir,sway,1,pick(paletteHex));
 }
 const nSide=isClone?17:40;
 for(let side=0;side<2;side++){
  const s=side===0?1:-1,zId=side===0?2:3;
  for(let i=0;i<nSide;i++){
   const f=i/nSide;
   const az0=s*mix(0.38*PI,0.82*PI,f)+ran(-0.07,0.07);
   const overEar=Math.exp(-Math.pow((abs(az0)-0.50*PI)/0.16,2));
   const len=max(0.30,ran(0.46,0.76)-overEar*0.20);
   addCurlLock(az0,ran(0.30,0.72),len,ran(0.013,0.022),ran(0.018,0.034),ran(0.14,0.28),ran(1.7,2.8),s*(rand()>.3?1:-1),s*ran(-0.18,0.22),zId,pick(paletteHex));
  }
 }
 const nBackUpper=isClone?18:44;
 for(let i=0;i<nBackUpper;i++){
  const f=i/nBackUpper;
  const az0=mix(-0.44*PI,0.44*PI,f)+ran(-0.08,0.08);
  addCurlLock(az0,ran(0.28,0.72),ran(0.55,0.90),ran(0.014,0.024),ran(0.022,0.038),ran(0.14,0.27),ran(1.7,2.9),rand()>.5?1:-1,ran(-0.22,0.22),4,pick(paletteHex),0.35);
 }
 const nBackNape=isClone?14:34;
 for(let i=0;i<nBackNape;i++){
  const f=i/nBackNape;
  const az0=mix(-0.36*PI,0.36*PI,f)+ran(-0.06,0.06);
  addCurlLock(az0,ran(0.76,1.18),ran(0.38,0.68),ran(0.011,0.019),ran(0.014,0.025),ran(0.12,0.24),ran(1.6,2.5),rand()>.5?1:-1,ran(-0.16,0.16),4,pick(paletteHex),1.0);
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(P,3));
 geo.setAttribute('normal',new T.Float32BufferAttribute(N,3));
 geo.setAttribute('uv',new T.Float32BufferAttribute(UV,2));
 geo.setAttribute('color',new T.Float32BufferAttribute(C,3));
 geo.setAttribute('hairMeta',new T.Float32BufferAttribute(M,3));
 geo.setIndex(I);
 geo.computeBoundingSphere();
 seed=savedSeed;
 return geo;
}
const _hairVertChunk=[
 '#include <begin_vertex>',
 'int hz=int(hairMeta.x+0.5);',
 'vec3 hd=hz==0?hairDisp[0]:(hz==1?hairDisp[1]:(hz==2?hairDisp[2]:(hz==3?hairDisp[3]:hairDisp[4])));',
 'float tipW=hairMeta.y;',
 'float flutter=0.88+0.12*sin(hairMeta.z+hairTime*4.2+position.y*28.0);',
 'transformed+=hd*tipW*flutter;',
 'vec3 skullRel=(transformed-vec3(0.0,0.022,0.005))/vec3(0.097,0.115,0.101);',
 'float skullLen=length(skullRel);',
 'if(skullLen<1.0&&tipW>0.04){',
 ' vec3 pushed=vec3(0.0,0.022,0.005)+(skullRel/max(skullLen,0.001))*vec3(0.097,0.115,0.101);',
 ' transformed=mix(transformed,pushed,0.88);',
 '}'
].join('\n');
function face(head,isClone=false){
 facialMesh(head,isClone);
 let geo=isClone?_cloneHairGeoCache:_hairGeoCache;
 if(!geo){
  geo=_buildCurlyHairGeo(isClone);
  if(isClone)_cloneHairGeoCache=geo;else _hairGeoCache=geo;
 }
 const zones=[0,1,2,3,4].map(()=>({pos:V(),vel:V()}));
 const dispArr=zones.map(z=>z.pos);
 const hairTime={value:0};
 head.userData.hairPhys={zones,disp:dispArr,time:hairTime,lastWorldPos:null,lastWorldVel:V(),lastWorldQuat:null,init:false};
 head.userData.hairDrift={value:zones[1].pos};
 const mat=new T.MeshPhongMaterial({map:_getHairStrandTex(),side:T.DoubleSide,shininess:26,vertexColors:true,specular:0x3b2c25});
 mat.customProgramCacheKey=()=>'ethan-curly-hair-v22';
 mat.onBeforeCompile=shader=>{
  shader.uniforms.hairDisp={value:dispArr};
  shader.uniforms.hairTime=hairTime;
  shader.vertexShader='attribute vec3 hairMeta;\nuniform vec3 hairDisp[5];\nuniform float hairTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',_hairVertChunk);
 };
 const hair=new T.Mesh(geo,mat);
 hair.userData.keep=true;
 hair.name='ethanCurlyHair';
 head.add(hair);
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

