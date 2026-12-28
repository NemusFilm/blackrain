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
let _hairGeoCache=null,_cloneHairGeoCache=null,_cloneHairMat=null;
function face(head,isClone=false){
 facialMesh(head,isClone);
 let geo=isClone?_cloneHairGeoCache:_hairGeoCache;
 if(!geo){
 const savedSeed=seed;seed=201373;
 // A continuous cap and tapered locks following the curve of the skull.
 const P=[],N=[],C=[],I=[],brow=a=>Math.max(0,-cos(a));
 function smoothLift(a){return clamp((-cos(a)-.45)*2.1)}
 function strand(a,root,tip,radius,width,phase,curl,highlight){
  let count=isClone?8:19,L=P.length/3,old=V(),X=new T.Color(highlight);
  for(let j=0;j<=count;j++){
   let u=j/count,theta=u*PI/2;
   let A=a+curl*(1-u)+.13*sin(u*8+phase)+.12*sin(phase*.5)*u+.09*sin(u*7.8)*Math.sign(sin(a));
   let R=radius*sin(theta)*(1+.074*sin(phase+u*8))+.014*sin(u*PI);
   let y=mix(root,tip,1-cos(theta))+.007*sin(phase+u*8)+.018*sin(u*14+phase)*u*u;
   R+=.009*sin(u*12+phase)*u+.018*Math.pow(u,4);
   y+=.043*u*smoothLift(A);
   const wave=smoothLift(a),curved=sin(PI*clamp((u-.56)*2.3));
   A-=Math.sign(sin(a))*wave*(.31*u*u+.14*curved);
   R+=sin(PI*u)*.008+.015*curved-(1-wave)*u*u*.021;
   y+=.029*u*smoothLift(A)+(.019+.022*sin(phase))*(1-wave)*u*u;
   y+=.019*u*u*cos(u*16+phase);
   if(phase>20){
    const quadrant=Math.sign(PI-a);
    const k=phase-25;
    A=PI-quadrant*(.012+abs(a-PI)*u+.10*sin(k+u*5.7)+.056*sin(k+u*10));
    R=.052+.065*sin(theta)+.01*sin(k+u*9);
    y=mix(root,tip,u*u)+.007*sin(k+u*8)+.016*sin(u*PI)
   }
   let m=V(R*sin(A),y,R*cos(A)+.013);
   let base=V(cos(A),0,-sin(A)),norm=V(sin(A)*sin(theta),cos(theta),cos(A)*sin(theta));
   let w=width*(.65+.38*sin(PI*u))*min(1,(1-u)*3+.018);
   for(let k=-1;k<=1;k++){
    let B=m.clone().addScaledVector(base,k*w).addScaledVector(norm,k===0?w*.48:0);
    P.push(B.x,B.y,B.z);
    let normal=norm.clone().addScaledVector(base,k*.7).normalize();
    N.push(normal.x,normal.y,normal.z);
    let shade=(.54+.46*cos(u*6+phase))*.62+.48;
    C.push(X.r*shade,X.g*shade,X.b*shade);
    if(j&&k<1){let n=L+j*3+k+1;I.push(n-3,n,n+1,n-3,n+1,n-2)}
   }
   old=m
  }
 }
 const nMain=isClone?175:740,nTop=isClone?36:130,nSide=isClone?52:206,wMul=isClone?2.25:1;
 for(let i=0;i<nMain;i++){
  let a=i*2.39996,b=brow(a),q=ran(-.39,.39);
  let tip=ran(-.118,-.052)+.091*b**2+.012*cos(4*a);
  if(b>.82)tip=max(-.012,tip+.008);
  let r=ran(.111,.14);
  if(i<(isClone?45:160)){r=.113;tip+=.012}
  strand(a,ran(.144,.17),tip,r,(i<(isClone?45:160)?.012:ran(.00068,.0041))*wMul,ran(0,6.28),q,pick([0x241817,0x30201b,0x1e171a,0x35211b,0x402a23,0x211719,0x181014]));
 }
 for(let i=0;i<nTop;i++){
  let a=ran(PI-.94,PI+.94);let off=abs(PI-a);
  strand(a,ran(.143,.163),ran(-.012,.029)-.029*off,ran(.109,.13),ran(.00055,.0024)*wMul,ran(0,6.28),ran(-.43,.43),pick([0x251918,0x42251b,0x191416]))
 }
 for(let j=0;j<nSide;j++){
  const arc=ran(.17,1.04);
  strand(PI+arc*(j%2?1:-1),ran(.114,.141),ran(.051,.092)-arc*.018,.14,ran(.00051,.0039)*wMul,ran(25,31.28),.23,pick([0x251517,0x211515,0x33211d,0x281a16,0x53352a]))
 }
 geo=new T.BufferGeometry();
 for(let [k,data] of [['position',P],['normal',N],['color',C]])geo.setAttribute(k,new T.Float32BufferAttribute(data,3));
 geo.setIndex(I);
 if(isClone)_cloneHairGeoCache=geo;else _hairGeoCache=geo;
 seed=savedSeed;
 }
 let mat;
 const drift={value:V()};head.userData.hairDrift=drift;
 if(isClone&&_cloneHairMat){
  mat=_cloneHairMat;
 }else{
  mat=new T.MeshPhongMaterial({side:T.DoubleSide,shininess:21,vertexColors:true,specular:0x171112});
  mat.customProgramCacheKey=()=>'ethan-hair-01';
  const dRef=isClone?{value:V()}:drift;
  mat.onBeforeCompile=shader=>{
   shader.uniforms.drift=dRef;
   shader.vertexShader='uniform vec3 drift;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    float endWeight=1.-smoothstep(-.075,.136,position.y);
    transformed+=drift*endWeight*(.86+.14*sin(position.x*98.+position.z*68.));
   `)
  };
  if(isClone)_cloneHairMat=mat;
 }
 let hair=new T.Mesh(geo,mat);hair.userData.keep=true;head.add(hair);
 oval(head,0x211515,0,.063,.029,.108,.089,.092);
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

