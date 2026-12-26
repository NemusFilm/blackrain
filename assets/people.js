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

