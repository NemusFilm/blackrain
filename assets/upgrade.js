'use strict';
// Interior upgrades for 0.5. The exterior, four doorways, cots and cache positions stay in place.
const slabTop=3.12,stairs=[],spikes=[];
let _doorParts=null,_doorGeo=null,_doorMat=null,_doorHandleGeo=null,_doorHandleMat=null;
function addDoor(x,y,z,rotY=0){
 const pivot=new T.Group();
 pivot.position.set(x,y,z);
 pivot.rotation.y=rotY;
 if(typeof BlackRainModels!=='undefined'&&typeof partsToGroup==='function'){
  if(!_doorParts)_doorParts=BlackRainModels.buildDoorLeaf();
  pivot.add(partsToGroup(_doorParts,true,false));
 }else{
  if(!_doorGeo){
   _doorGeo=new T.BoxGeometry(.96,2.14,.055);_doorGeo.translate(.48,1.07,0);
   _doorMat=new T.MeshPhongMaterial({color:0x57483a,map:tex('Wood049'),shininess:14});
   _doorHandleGeo=new T.BoxGeometry(.12,.04,.11);
   _doorHandleMat=new T.MeshPhongMaterial({color:0x8e8b82,shininess:40});
  }
  const leaf=new T.Mesh(_doorGeo,_doorMat);
  const handle=new T.Mesh(_doorHandleGeo,_doorHandleMat);handle.position.set(.82,1.02,0);
  leaf.add(handle);pivot.add(leaf);
 }
 (typeof worldRoot!=='undefined'&&worldRoot?worldRoot:city).add(pivot);
 doors.push({pivot,x:x+.48*cos(rotY),y,z:z-.48*sin(rotY),baseRot:rotY,open:0,target:0});
}
function registerShelterRoom(x,z,y,w,d,name){
 const id=shelterRooms.length;
 const sr={id,x,z,y,w,d,name};
 shelterRooms.push(sr);
 addPlace('home',x,z,id,0);
 return sr;
}

function apartments(X,Z,id){
 const prev=seed;
 const slab=(x,z,w,d)=>block('grit',X+x,Z+z,w,d,.19,0x86878a,slabTop-.19,'floor');
 slab(-1.26,0,9.48,13.80);slab(5.69,0,.62,13.8);
 for(let s of [-1,1])slab(4.43,s*4.8,1.90,4.2);
 const stair={x:X+4.43,z:Z};stairs.push(stair);
 // High-poly stair flight with bullnose treads, anti-slip nosing, balusters & handrails + exact hitboxes
 if(typeof BlackRainModels!=='undefined'&&typeof partsToGroup==='function'){
  if(!window._stairFlightParts)window._stairFlightParts=BlackRainModels.buildStairFlight(18,1.8,slabTop,5.4);
  const stGrp=partsToGroup(window._stairFlightParts,true,false);
  stGrp.position.set(stair.x,0,Z);stair.mesh=stGrp;
  (window._distParent||window.worldRoot||city).add(stGrp);
  if(typeof BlackRainHitboxes!=='undefined')BlackRainHitboxes.addStairFlightHitbox(stair.x,0,Z,18,1.8,slabTop,5.4,0,0);
 }else{
  for(let k=0;k<18;k++){
   let z=Z+2.55-.30*k,h=slabTop*(k+1)/18;
   box('grit',stair.x,h*.5,z,1.79,h,.31,0xa2a6a6);
   solid(stair.x,z,1.79,.30,h,0,'stair');
  }
 }
 for(let s of [-1,1])solid(stair.x+s*.88,Z,.08,5.34,slabTop+.94,0,'rail');
 // Guard the upper edge of the stairwell.
 for(let k=-3;k<=3;k++)pole('rust',X+3.51,3.61,Z+.895*k,.024,1,0x535759);
 line(V(X+3.51,4.08,Z+2.7),V(X+3.51,4.08,Z-2.7),.055,0x484440,'rust');
 block('rust',X+4.42,Z+2.7,1.83,.08,.96,0x665645,slabTop);
 sign(city,X+4.46,2.76,Z+2.92,'2   ↑',0,1.44,.39,'#fbdda9','#293638');
 box('grit',X,6.02,Z,11.92,.16,13.9,0x585b5d);
 for(const y of [0,slabTop]){
  let hue=[0x998f82,0x79928c,0x858a90,0x978574][(id+(y?2:0))%4];
  function wall(x,z,w,d,h=2.94,b=0){
   block('wall',X+x,Z+z,w,d,h,hue,y+b);
   if(b===0){
    box('grit',X+x,y+.20,Z+z,w+.035,.38,d+.035,0x414646);
    box('wood',X+x,y+.456,Z+z,w+.048,.055,d+.048,0x75614b)
   }
  }
  // Cross hall with doorways in both apartments. Some partitions have collapsed.
  for(const s of [-1,1]){
   wall(-5.14,s*1.6,1.58,.18);
   wall(-3.645,s*1.6,1.41,.18,.68,2.23);
   wall(-1.76,s*1.6,2.38,.18,(id+y+s)%3===0?.83:2.94);
   wall(.26,s*1.6,1.67,.18,.68,2.23);
   wall(-.58,s*5.78,.19,2.35);
   wall(-.58,s*4.03,.19,1.16,.68,2.23);
   wall(-.58,s*2.51,.19,1.88);
   wall(3.36,s*1.60,.32,.19);
   wall(3.36,s*2.38,.18,1.46);
   if(s===1||y)wall(1.81,s*1.6,1.42,.18);
   for(let k of [-1,1])box('wood',X-3.64+k*.67,y+1.1,Z+1.6*s,.064,2.2,.249,0x5c5043);
   box('wood',X-3.64,y+2.24,Z+1.6*s,1.45,.09,.238,0x625448);
   addDoor(X-4.12,y,Z+1.6*s,0);
   if(!y){
    wall(-3.1,s*4.9,.18,3.2);
    if(typeof addFurniture==='function')addFurniture(X-4.55,Z+s*4.4,y,s>0?0:PI);
    block('wood',X+1.55,Z+s*4.8,1.35,.64,1.76,0x56483b,y);
    block('rust',X-.15,Z+s*5.5,.88,.72,.86,0x494b47,y);
    // v0.25: richer ground-floor apartment furnishings along walls (sofa, bookshelf, kitchen counter, crates)
    if(typeof addBookshelf==='function')addBookshelf(X-2.35,Z+s*6.2,y,s>0?PI:0);
    if(typeof addSofa==='function')addSofa(X+2.45,Z+s*2.85,y,s>0?PI:0);
    if(typeof addKitchenCounter==='function')addKitchenCounter(X-1.65,Z+s*6.15,y,0);
    registerShelterRoom(X-4.4,Z+s*4.2,y,3.1,4.6,'Комната '+(shelterRooms.length+1));
    registerShelterRoom(X+1.3,Z+s*4.2,y,3.4,4.6,'Комната '+(shelterRooms.length+1));
   }
   if(y){
    // Board beds and shelved cabinets upstairs.
    block('wood',X-(X>0&&s<0?3.35:4.85),Z+s*4.8,1.25,2.02,.41,0x5b544b,y);
    box('wall',X-(X>0&&s<0?3.35:4.85),y+.50,Z+s*4.8,1.22,.18,1.98,0xb7aca3);
    box('grit',X-(X>0&&s<0?3.35:4.85),y+.63,Z+s*5.5,1.01,.14,.49,0xc1bbaa);
    box('grit',X-(X>0&&s<0?3.35:4.85),y+.61,Z+s*4.45,1.26,.086,1.09,0x486460);
    block('wood',X+1.86,Z+s*3.75,1.54,.75,.81,0x726450,y);
    for(let k=0;k<3;k++)box('wood',X+1.86,y+.17+.24*k,Z+s*4.13,1.5,.21,.036,0x8b7857);
    pole('rust',X-1.39,y+.48,Z+s*5.9,.19,.91,0x5f594f);
    // v0.25: upstairs desk, chairs & bookshelf along back wall
    if(typeof addFurniture==='function')addFurniture(X+1.55,Z+s*5.65,y,0);
    if(typeof addBookshelf==='function')addBookshelf(X-2.35,Z+s*6.2,y,s>0?PI:0);
   }
  }
  // Exposed reinforcement in the broken column outside the main path.
  const bx=X-4.76,bz=Z+(id%2?.73:-.73);
  block('grit',bx,bz,.57,.57,.38,0x8d8278,y);
  box('grit',bx,y+2.73,bz,.54,.42,.53,0x9f9187,.09,0,.04);
  for(let k=0;k<5;k++){
   let x=bx+.19*cos(k*1.6),z=bz+.2*sin(k*1.6);
   line(V(x,y+.3,z),V(x+.21,y+ran(.79,1.49),z+.16),.029,0x9a6033,'rust')
  }
  spikes.push({x:bx+.18,y,z:bz+.13})
 }
 // v0.20: Fortified MG nests & sniper nests inside Sector 1 & Sector 2 buildings!
 const mgIds=[1,2,6,7,8,11,14,17];
 const sniperIds=[0,3,4,5,9,10,12,13,15,16,18,19];
 if(mgIds.includes(id)||sniperIds.includes(id)){
  const isMG=mgIds.includes(id);
  const side=X<0?1:-1;
  // Alternate between 2nd-floor firing windows and ground-floor fortified MG rooms overlooking streets & Sector 1->2 passage
  const ny=isMG&&(id===2||id===6||id===8||id===14)?0:slabTop;
  const x=X+side*5.18,z=Z-(isMG&&ny===0?4.6:5.55);
  nests.push({kind:isMG?'mg':'sniper',x,y:ny,z,bearing:side*PI/2,inBuilding:true});
  // Sandbag parapet shielding the nest window
  for(let i=0;i<4;i++)for(let j=-1;j<=1;j++){
   scenery('grit',ball,x+side*.46,ny+.13+i*.216,z+j*.58,.24,.136,.36,0x8a8065,0,.04,.06);
  }
  solid(x+side*.46,z,.34,1.96,ny+.92,ny,'nest');
  if(isMG){
   // 3D mounted heavy machine gun on steel tripod/bipod over the sandbag parapet
   const gx=x+side*.46,gy=ny+1.06;
   pole('rust',gx-side*.12,ny+.54,z,.042,1.02,0x252a2c);
   for(let legS of [-1,1])line(V(gx-side*.12,ny+.88,z),V(gx-side*.42,ny+.04,z+legS*.32),.028,0x252a2c,'rust');
   // v0.27: receiver + barrel are the traversing mountedMgRig
   cityMgMounts.push({x:gx,y:gy,z,yaw:side*PI/2,kind:'bld'});
   box('rust',gx-side*.06,gy-.04,z+.19,.20,.16,.14,0x494d3b); // Ammo box
  }
 }
 seed=prev
}
function stairAt(x,z,margin=0,refY=null){
 let best=null,bh=-1,bestD=1e9;
 for(const s of stairs){
  let h=-1;
  if(s.v023){
   const along=s.axis==='x'?x:z, across=s.axis==='x'?z:x, ac=s.axis==='x'?s.z:s.x;
   if(abs(across-ac)>s.halfW+margin)continue;
   const lo=min(s.a0,s.a1),hi=max(s.a0,s.a1);
   if(along<lo-margin||along>hi+margin)continue;
   h=mix(s.y0,s.y1,clamp((along-s.a0)/(s.a1-s.a0)));
  }else if(abs(x-s.x)<.92+margin&&abs(z-s.z)<2.7+margin)h=slabTop*clamp((s.z+2.7-z)/5.4);
  if(h<0)continue;
  if(refY!==null){
   const d=abs(h-refY);
   if(d>0.85)continue;
   if(d<bestD){bestD=d;bh=h;best=s;}
  }else if(h>bh){bh=h;best=s;}
 }
 return best?{s:best,h:bh}:null;
}
function ramp(x,z,margin=0,refY=null){
 const q=stairAt(x,z,margin,refY);
 return q?q.h:-1;
}
function edgeFloorAt(x,z,y){
 if(typeof edgeRooms==='undefined')return -1;
 for(let i=0;i<edgeRooms.length;i++){
  const r=edgeRooms[i];
  if(abs(x-r.x)<r.w*.5-.05&&abs(z-r.z)<r.d*.5-.05){
   let best=0;
   for(let f=1;f<(r.floors||1);f++){const fy=f*3.0;if(y>=fy-.45&&fy>best)best=fy;}
   return best;
  }
 }
 return -1;
}
function breachRampY(x,z,margin=0){
 if(typeof sewerBreaches==='undefined'||!sewerBreaches.length)return null;
 if(typeof isMountainKing==='function'&&isMountainKing())return null;
 for(let i=0;i<sewerBreaches.length;i++){
  const b=sewerBreaches[i];
  if(abs(x-b.x)<=b.hw+margin&&abs(z-b.z)<=b.hd+margin){
   const u=clamp((z-b.rampTopZ)/(b.rampBotZ-b.rampTopZ),0,1);
   return {breach:b,u,worldY:mix(0,SEWER_Y,u)};
  }
 }
 return null;
}
function levelAt(x,z,y,u=0){
 const br=breachRampY(x,z,.08);
 if(br)return u?(br.worldY-SEWER_Y):br.worldY;
 if(u)return .008;
 const s=ramp(x,z,0,y);
 if(s>=0)return s;
 const ef=edgeFloorAt(x,z,y);
 if(ef>=0)return ef;
 return y>=slabTop-.08&&insideRoom(x,z)?slabTop:groundAt(x,z,u)
}
function stepMove(a,dx,dz,h){
 const u=a.under||0;
 const isProne=a.stance===2;
 const rad=isProne?.36:.27;
 // If player somehow overlapped a solid (e.g. old save or tight recovery), gently push out first
 if(a===p&&collides(a.x,a.z,a.y,h,.26,u)&&typeof findSafeSpot==='function'){
  const out=findSafeSpot(a.x,a.z,a.y,h,rad,u);
  a.x=out.x;a.z=out.z;
 }
 function blockedProne(x,z,y){
  if(collides(x,z,y,h,rad,u))return true;
  if(a===p&&isProne){
   const fy=a.facing??a.yaw;
   const fx=sin(fy)*0.30,fz=-cos(fy)*0.30;
   if(collides(x+fx,z+fz,y,h,0.22,u)||collides(x-fx,z-fz,y,h,0.22,u))return true;
  }
  return false;
 }
 function take(x,z){
  let y=a.y;
  const curU=a.under||0;
  const br=breachRampY(x,z,.08), prevBr=breachRampY(a.x,a.z,.08);
  if(br&&!(a===p&&p.vault)){
   const bLocalY=curU?(br.worldY-SEWER_Y):br.worldY;
   if(abs(bLocalY-y)<0.72)y=bLocalY;
   else if(!curU&&bLocalY<y){/* allow stepping off sinkhole lip to drop onto rubble ramp */}
   else return;
  }else if(prevBr&&!br){
   if(!curU&&y<0&&y>-0.65)y=0;
   else if(curU&&y>0&&y<0.65)y=0;
   else if(!curU&&y<=-0.65)return; // stay inside pit walls when deep in breach
  }else if(!curU&&a===p&&!p.v&&!p.vault){
   const r=ramp(x,z,.015,y),q=ramp(a.x,a.z,.015,y);
   if(r>=0){if(abs(r-y)>.36)return;y=r}
   else if(q>=0){
    const st=stairAt(a.x,a.z,.015,y);
    if(st&&st.s.v023){const top=max(st.s.y0,st.s.y1),bot=min(st.s.y0,st.s.y1);y=abs(q-top)<abs(q-bot)?top:bot;}
    else y=q>slabTop/2?slabTop:0
   }
  }
  if(!curU&&typeof isMountainKing==='function'&&isMountainKing()&&!(a===p&&p.v)){
   const ty=terrainY(x,z);
   if(abs(ty-y)<0.95)y=ty;
  }
  if(!blockedProne(x,z,y)){
   a.x=x;a.z=z;a.y=y;
   if(br&&a===p){
    if(!a.under&&a.y<SEWER_Y*0.5){a.under=1;a.y-=SEWER_Y;}
    else if(a.under&&a.y>-SEWER_Y*0.5){a.under=0;a.y+=SEWER_Y;}
   }
  }
 }
 take(a.x+dx,a.z);take(a.x,a.z+dz)
}
// Patrol weapons have separate muzzle and ejection sockets. Cartridge profiles are cached.
const _patrolWeaponParts={};
function patrolWeapon(root,kind){
 const g=group(root),sn=kind==='sniper',mg=kind==='mg';
 g.name=sn?'Снайперская винтовка':mg?'Пулемёт':'M16';
 const end=sn?-.92:mg?-.98:-.78;
 if(typeof BlackRainModels!=='undefined'&&typeof partsToGroup==='function'){
  const k=kind||'m16';
  if(!_patrolWeaponParts[k])_patrolWeaponParts[k]=BlackRainModels.buildPatrolWeapon(k);
  g.add(partsToGroup(_patrolWeaponParts[k],true,false));
 }else{
  const steel=0x2e3436;
  rod(g,steel,0,.039,(end-.04)/2,mg?.023:.013,-end-.04,PI/2,0,0,31);
  cube(g,steel,0,.011,-.079,.071,.096,.28);
  combine(g);
 }
 g.userData.muzzle=group(g,0,.039,end);g.userData.port=group(g,.04,.043,-.054);
 return g;
}
let _stickGrenParts=null;
function stickGrenade(){
 if(typeof BlackRainModels!=='undefined'&&typeof partsToGroup==='function'){
  if(!_stickGrenParts)_stickGrenParts=BlackRainModels.buildStickGrenade();
  const m=partsToGroup(_stickGrenParts,true,false);m.name='Stielhandgranate';return m;
 }
 const m=new T.Group();m.name='Stielhandgranate';
 rod(m,0x9a6642,0,-.05,0,.018,.264);rod(m,0x525845,0,.146,0,.047,.108);
 combine(m);return m;
}
function patrolAmmo(type){
 if(!cartridgeCache.has(type)){
  let g=new T.Group();g.name=type;g.scale.setScalar(.0015);
  if(type==='5.56-case'){
   turned(g,'smoked',[[0,0],[0,4.8],[1,4.8],[1.3,4],[2.1,4],[3.1,4.8],[36,4.5],[39,3.17],[45,3.17],[45,2.84]],14);
   turned(g,'bore',[[45,2.84],[41,2.6],[40,0]],14)
  }else turned(g,'copper',[[0,0],[0,2.4],[3,2.86],[10,2.86],[13,2.65],[17,2.1],[21,1.05],[23,0]],12);
  cartridgeCache.set(type,g)
 }
 return cartridgeCache.get(type).clone()
}
function eject(a){
 const port=a.model.gun.userData.port,model=patrolAmmo('5.56-case');
 city.add(model);port.getWorldPosition(model.position);port.getWorldQuaternion(model.quaternion);
 const velocity=V(ran(1.5,2.66),ran(1.1,2.2),.27).applyQuaternion(model.quaternion);
 looseCases.push({model,velocity,u:0,spin:V(23,ran(-19,19),ran(-24,24)),age:0,bounces:0,resting:false});
 if(looseCases.length>12)detachObj(looseCases.shift().model)
}
const bodyRay=new T.Raycaster();
function contactOnMesh(a,A,B){
 const f=a===p?player:a.model,d=delta(B,A),length=d.length();
 f.root.updateMatrixWorld(true);
 const near=(a.hp<=0||a.dead||f.rag)&&f.r?.[0]?f.r[0].getWorldPosition(V()):facePoint(a,.82);
 if(!length||new T.Line3(A,B).closestPointToPoint(near,true,V()).distanceToSquared(near)>(f.rag||a.hp<=0?6.25:3.24))return;
 bodyRay.set(A,d.normalize());bodyRay.far=length;
 let best;
 if(!f.hero&&!f.isFuse&&f.head.visible){
  const x=bodyRay.intersectObject(f.head,true)[0];
  if(x)best={a,point:x.point,distance:x.distance,region:0,mark:{bone:4,headHit:true,x:0,y:1.48,z:-.02,face:f.head.worldToLocal(x.point.clone()).toArray()}}
 }
 // The face uses its own UV chart and morph targets.
 for(let obj of f.hero&&f.head.visible?[f.skin,f.head.userData.face.mesh]:[f.skin]){
  const _bsC=(f.rag||a.hp<=0)&&f.r?.[0]?obj.worldToLocal(f.r[0].getWorldPosition(V())):V(0,.84,0);
  obj.boundingSphere=new T.Sphere(_bsC,3.4);
  const x=bodyRay.intersectObject(obj,false)[0];if(!x||best&&x.distance>=best.distance)continue;
  const face=obj!==f.skin,ids=[x.face.a,x.face.b,x.face.c],v=ids.map(i=>obj.getVertexPosition(i,V()));
  const bc=T.Triangle.getBarycoord(obj.worldToLocal(x.point.clone()),...v,V());if(!bc)continue;
  const weights=bc.toArray(),bind=V(),score=new Float32Array(17),G=obj.geometry.attributes;
  for(let k=0;k<3;k++){
   const index=ids[k];
    const original=face?(f.faceBase||obj.geometry):(f.baseGeo||(f.hero?mainSuit:skinGeo));
   bind.addScaledVector(V().fromBufferAttribute(original.attributes.position,index),weights[k]);
   for(let j=0;j<4;j++){
    const joint=G.skinIndex.array[4*index+j];
    score[(typeof driverBoneOf==='function')?driverBoneOf(f,original,joint):(f.hero?mh.driver[joint]:joint)]+=weights[k]*G.skinWeight.array[4*index+j]
   }
  }
  const bone=face?4:score.indexOf(Math.max(...score));
  const region=face||bone===4?0:bone>=14||bone>=8&&bone<=10?3:bone>=5?4:bind.y>1.105?1:2;
  const mark={x:bind.x,y:bind.y,z:bind.z,bone,ids,weights};
  let worldN=null;
  if(x.face?.normal)worldN=x.face.normal.clone().transformDirection(obj.matrixWorld).normalize();
  else worldN=d.clone().negate().normalize();
  mark._worldPt=x.point.toArray();
  mark._worldN=worldN.toArray();
  if(f.isFuse&&obj===f.skin&&x.faceIndex!=null&&obj.geometry.groups?.length){
   const idxPos=x.faceIndex*3,gNames=obj.geometry.userData?.groupNames||(typeof soldierRigData!=='undefined'?soldierRigData.groups.map(g=>g.name):null);
   for(let gi=0;gi<obj.geometry.groups.length;gi++){
    const g=obj.geometry.groups[gi];
    if(idxPos>=g.start&&idxPos<g.start+g.count){if(gNames&&gNames[g.materialIndex])mark.matGroup=gNames[g.materialIndex];break;}
   }
  }
  if(face||bone===4){
   mark.headHit=true;
   const hParent=f.isFuse?f.r[4]:f.head;
   mark.face=hParent.worldToLocal(x.point.clone()).toArray();
   const invH=new T.Matrix3().getNormalMatrix(hParent.matrixWorld).invert();
   mark.faceN=worldN.clone().applyMatrix3(invH).normalize().toArray();
  }else{
   const bParent=f.r[bone]||f.r[0];
   mark.boneLocal=bParent.worldToLocal(x.point.clone()).toArray();
   const invB=new T.Matrix3().getNormalMatrix(bParent.matrixWorld).invert();
   mark.boneLocalN=worldN.clone().applyMatrix3(invB).normalize().toArray();
  }
  if(face){mark.uv=x.uv.toArray();mark.y=-2}
  best={a,point:x.point,distance:x.distance,region,mark}
 }
 return best
}
const _fastZones=[
 // [boneA, boneB, radius, region, bindY] — full-body coverage: head, chest, abdomen/groin/buttocks, arms, thighs/knees/shins
 [4, 4, .105, 0, 1.54],
 [2, 3, .155, 1, 1.24],
 [0, 1, .145, 2, .94],
 [0, 5, .140, 4, .76],
 [5, 6, .115, 4, .58],
 [6, 7, .095, 4, .28],
 [0, 11, .140, 4, .76],
 [11, 12, .115, 4, .58],
 [12, 13, .095, 4, .28],
 [8, 9, .092, 3, 1.20],
 [9, 10, .080, 3, .98],
 [14, 15, .092, 3, 1.20],
 [15, 16, .080, 3, .98]
];
const _fP0=new T.Vector3(),_fP1=new T.Vector3(),_fAB=new T.Vector3(),_fSeg=new T.Vector3(),_fTmp=new T.Vector3(),_fClosest=new T.Vector3();
function fastContactOnBody(a,A,B){
 const f=a===p?player:a.model;
 if(!f||!f.r)return null;
 _fAB.subVectors(B,A);
 const len=_fAB.length();
 if(!len)return null;
 f.root.updateMatrixWorld(true);
 let ax=a.x,az=a.z;
 if((a.hp<=0||a.dead||f.rag)&&f.r?.[0]){f.r[0].getWorldPosition(_fP0);ax=_fP0.x;az=_fP0.z;}
 const dx=ax-A.x,dz=az-A.z,dirX=_fAB.x/len,dirY=_fAB.y/len,dirZ=_fAB.z/len;
 const proj=dx*dirX+dz*dirZ;
 if(proj<-1.8||proj>len+1.8)return null;
 const perpSq=(dx-dirX*proj)**2+(dz-dirZ*proj)**2;
 if(perpSq>(a.hp<=0||a.dead?3.2:1.65))return null;
 let best=null,bestDist=len+1;
 for(let zi=0;zi<_fastZones.length;zi++){
  const z=_fastZones[zi],b0=z[0],b1=z[1],rad=z[2],region=z[3];
  if(!f.r[b0]||!f.r[b0].visible)continue;
  f.r[b0].getWorldPosition(_fP0);
  if(b0===b1){
   const vx=_fP0.x-A.x,vy=_fP0.y-A.y,vz=_fP0.z-A.z;
   const t=clamp(vx*dirX+vy*dirY+vz*dirZ,0,len);
   const cx=A.x+dirX*t,cy=A.y+dirY*t,cz=A.z+dirZ*t;
   const d2=(cx-_fP0.x)**2+(cy-_fP0.y)**2+(cz-_fP0.z)**2;
   if(d2<=rad*rad){
    const tHit=max(0,t-Math.sqrt(max(0,rad*rad-d2)));
    if(tHit<bestDist){
     bestDist=tHit;
     const hx=A.x+dirX*tHit,hy=A.y+dirY*tHit,hz=A.z+dirZ*tHit;
     const nv=new T.Vector3(hx-_fP0.x,hy-_fP0.y,hz-_fP0.z);if(nv.lengthSq()<1e-5)nv.set(-dirX,-dirY,-dirZ);else nv.normalize();
     best={bone:b0,region,pt:new T.Vector3(hx,hy,hz),n:nv,bindY:z[4]};
    }
   }
  }else{
   if(!f.r[b1]||!f.r[b1].visible)continue;
   f.r[b1].getWorldPosition(_fP1);
   // Midpoint & endpoints fast capsule check
   for(let s=0;s<=2;s++){
    const u=s*.5;
    const px=_fP0.x+(_fP1.x-_fP0.x)*u,py=_fP0.y+(_fP1.y-_fP0.y)*u,pz=_fP0.z+(_fP1.z-_fP0.z)*u;
    const vx=px-A.x,vy=py-A.y,vz=pz-A.z;
    const t=clamp(vx*dirX+vy*dirY+vz*dirZ,0,len);
    const cx=A.x+dirX*t,cy=A.y+dirY*t,cz=A.z+dirZ*t;
    const d2=(cx-px)**2+(cy-py)**2+(cz-pz)**2;
    if(d2<=rad*rad){
     const tHit=max(0,t-Math.sqrt(max(0,rad*rad-d2)));
     if(tHit<bestDist){
      bestDist=tHit;
      const hx=A.x+dirX*tHit,hy=A.y+dirY*tHit,hz=A.z+dirZ*tHit;
      const nv=new T.Vector3(hx-px,hy-py,hz-pz);if(nv.lengthSq()<1e-5)nv.set(-dirX,-dirY,-dirZ);else nv.normalize();
      best={bone:u<.5?b0:b1,region,pt:new T.Vector3(hx,hy,hz),n:nv,bindY:z[4]};
     }
    }
   }
  }
 }
 if(!best)return null;
 const bone=best.bone,region=best.region,pt=best.pt;
 const rb=rest[bone]||V(0,best.bindY,0);
 const bParent=f.r[bone]||f.r[0];
 const loc=bParent.worldToLocal(pt.clone());
 const mark={x:rb.x+clamp(loc.x,-.18,.18),y:rb.y+clamp(loc.y,-.22,.22),z:rb.z+clamp(loc.z,-.16,.16),bone,_worldPt:pt.toArray(),_worldN:[best.n.x,best.n.y,best.n.z]};
 if(bone===4){
  mark.headHit=true;
  const hParent=f.isFuse?f.r[4]:f.head;
  mark.face=hParent.worldToLocal(pt.clone()).toArray();
  const invH=new T.Matrix3().getNormalMatrix(hParent.matrixWorld).invert();
  mark.faceN=best.n.clone().applyMatrix3(invH).normalize().toArray();
 }else{
  mark.boneLocal=loc.toArray();
  const invB=new T.Matrix3().getNormalMatrix(bParent.matrixWorld).invert();
  mark.boneLocalN=best.n.clone().applyMatrix3(invB).normalize().toArray();
 }
 return {a,point:pt,distance:bestDist,region,mark};
}
function nearestBody(owner,A,B,fragment=false){
 let best;
 const ownerU=owner?owner.under||0:0;
 const cl=typeof clones!=='undefined'?clones:[];
 // v0.21: Full Friendly Fire (Ethan <-> Clones <-> Enemies; everyone can hit anyone except themselves)
 const allActors=[p,...enemy,...cl];
 const list=owner?allActors.filter(a=>a!==owner):allActors;
 for(let a of list){
  if((a.under||0)!==ownerU||a.captive)continue;
  if(fragment){
   const mx=(A.x+B.x)*.5, mz=(A.z+B.z)*.5;
   const reach=A.distanceTo(B)*.5+2.4;
   if((a.x-mx)*(a.x-mx)+(a.z-mz)*(a.z-mz)>reach*reach)continue;
  }
  const f=liveRig(a);if(!f||!f.root)continue;
  // Grenade fragments use the cheap body test: mesh raycasts against every living actor froze the frame.
  const useFast=!!fragment||(a!==p)&&((owner&&owner!==p)||(a.hp<=0||a.dead));
  let result=useFast?fastContactOnBody(a,A,B):contactOnMesh(a,A,B);
  if(!result&&(a.hp<=0||a.dead)&&owner===p)result=contactOnMesh(a,A,B);
  if(result&&(!best||result.distance<best.distance))best=result
 }
 return best
}
function ordnance(m,owner,A,B,u,speed,fragment=false){
 const dir=delta(B,A).normalize(),world=u?cellar:city;
 world.add(m);m.position.copy(A);m.quaternion.copy(poseDir(V(0,0,-1),dir));
 if(fragment){m.visible=false;m.castShadow=false;}
 inFlight.push({owner,m,dir,u,start:A.clone(),aimPoint:B.clone(),t:0,travel:max(.001,A.distanceTo(B)/speed),fragment})
}
function flyRounds(){
 for(let j=inFlight.length-1;j>=0;j--){
  let b=inFlight[j],{m,owner,dir,u,fragment}=b;
  const A=m.position,B=b.start.clone().lerp(b.aimPoint,clamp((b.t+=dt)/b.travel));
  const wHit=typeof traceHit==='function'?traceHit(A,B,u):null;
  const w=wHit?wHit.t:trace(A,B,u);
  if(w<1)B.lerpVectors(A,B,w);
  const hitInfo=b.checkShot?(p.out&&!p.captive?contactOnMesh(p,A,B):null):nearestBody(owner,A,B,fragment);
  if(b.checkShot&&hitInfo){downHit(hitInfo,dir)}else if(hitInfo){
   let {a,mark,region}=hitInfo;
   a.impulseX=dir.x;a.impulseZ=dir.z;
   if(a.hp<=0||a.dead){
    if(a===p)downHit(hitInfo,dir);
    else{
     if(!fragment&&typeof isArmoredMilitaryHit==='function'&&isArmoredMilitaryHit(a,region,mark)){
      const pt=mark?._worldPt?V(...mark._worldPt):hitInfo.point;
      const nrm=mark?._worldN?V(...mark._worldN):dir.clone().negate();
      if(typeof spawnMaterialImpact==='function')spawnMaterialImpact(pt,nrm,'metal',a.under||0,false,true);
      sound('hit2',.48,a,ran(1.3,1.65));fx(2350,.085,.22);
     }else{
      const f=liveRig(a);
      if(f)f._frozenPose=false;
      wound(a,region,false,mark);
      localTrauma(a,mark,!fragment,true,fragment?12:38);
      if(typeof spray==='function')spray(hitInfo.point,dir,fragment?3:7,a.under||0);
      if(typeof stain==='function')stain(hitInfo.point.x,hitInfo.point.z,ran(.26,.54),a.under||0);
      sound('hit'+(Math.floor(rand()*3)),.42,a);
      if(f?.rag?.n?.length){
       let ni=0,bd=1e9;
       for(let k=0;k<f.rag.n.length;k++){const dd=f.rag.n[k].distanceTo(hitInfo.point);if(dd<bd){bd=dd;ni=k;}}
       f.rag.prev[ni].addScaledVector(dir,-.018);
       f.rag.age=min(f.rag.age,3.1);f.rag.quiet=0;
      }
      a.bleed=min(3.5,(a.bleed||0)+.18);
     }
    }
   }else hit(a,region,fragment?ran(5,16):(owner===p||owner?.isClone)?region===0?51:31:24,true,!fragment,mark,owner)
  }else if(w<1){
   if(wHit&&wHit.solid&&wHit.solid.ownerId&&typeof BlackRainDestructible!=='undefined'){
    const pDmg=fragment?ran(10,22):((owner===p||owner?.isClone)?34:20);
    BlackRainDestructible.damageByShape(wHit.solid,pDmg,wHit.point,dir,!!fragment);
   }
   if(wHit&&typeof spawnMaterialImpact==='function'){
    spawnMaterialImpact(wHit.point,wHit.normal,wHit.matKind,u,fragment);
   }else if(!fragment){
    const flash=sprite(u?cellar:city,B.x,B.y,B.z,.25,0xffcb89);
    effects.push({mesh:flash,t:.074,fade:true})
   }
  }else if(b.t<b.travel){A.copy(B);continue}
  detachObj(m);
  if(fragment&&_fragPool.length<64)_fragPool.push(m);
  inFlight.splice(j,1)
 }
 _syncFragInstances();
}
const _fragPool=[],_blastSpritePoolAdd=[],_blastSpritePoolNorm=[];
let _blastLight=null,_fragSharedMat=null;
let _fragInst=null;
function _syncFragInstances(){
 if(typeof T==='undefined')return;
 if(!_fragInst){
  if(!_fragSharedMat)_fragSharedMat=material(0x434343);
  _fragInst=new T.InstancedMesh(stone,_fragSharedMat,96);
  _fragInst.frustumCulled=false;
  _fragInst.castShadow=false;
  _fragInst.receiveShadow=false;
  _fragInst.count=0;
  city.add(_fragInst);
 }
 const dummy=_fragInst.userData.dummy || (_fragInst.userData.dummy=new T.Object3D());
 let n=0;
 for(let i=0;i<inFlight.length && n<96;i++){
  const b=inFlight[i];
  if(!b.fragment||!b.m)continue;
  b.m.visible=false;
  dummy.position.copy(b.m.position);
  dummy.quaternion.copy(b.m.quaternion);
  dummy.scale.copy(b.m.scale);
  dummy.updateMatrix();
  _fragInst.setMatrixAt(n++, dummy.matrix);
 }
 _fragInst.count=n;
 _fragInst.instanceMatrix.needsUpdate=true;
}
function _fragMesh(){
 if(!_fragSharedMat)_fragSharedMat=material(0x434343);
 const o=_fragPool.pop()||new T.Mesh(stone,_fragSharedMat);o.visible=true;
 o.visible=true;o.castShadow=false;o.receiveShadow=false;o.scale.set(.031,.018,.062);
 return o;
}
function _blastSprite(col,blend){
 const isAdd=blend===T.AdditiveBlending;
 const pool=isAdd?_blastSpritePoolAdd:_blastSpritePoolNorm;
 let m=pool.pop();
 if(!m){
  m=sprite(city,0,0,0,1,col);
  m.material.blending=blend;
  m.userData.isAdd=isAdd;
 }
 if(!m.parent)city.add(m);
 m.visible=true;m.material.color.setHex(col);m.material.opacity=1;
 return m;
}
function fragments(pos){
 if(window._cinemaVFX&&window._cinemaVFX.lights){
  window._cinemaVFX.lights.trigger(pos.x,pos.y+0.6,pos.z,0xffa24a,7.5,16,0.28);
 }
 const count=prefs.low?4:6;
 for(let k=0;k<count;k++){
  const yaw=k*2.39996,h=ran(.08,.92),dir=V(cos(yaw),h,sin(yaw)).normalize();
  const o=_fragMesh();
  ordnance(o,null,pos,pos.clone().addScaledVector(dir,ran(4,10)),0,ran(35,88),true)
 }
 _syncFragInstances();
 let livePuffs=0;
 for(let i=0;i<effects.length;i++) if(effects[i].puff) livePuffs++;
 for(let k=0;k<5;k++){
  if(livePuffs>=8) break;
  const isAdd=k<3;
  const m=_blastSprite(isAdd?0xffad56:0x312e28,isAdd?T.AdditiveBlending:T.NormalBlending);
  m.position.set(pos.x,pos.y+.1,pos.z);m.scale.setScalar(ran(.9,2.4));
  m.castShadow=false;
  effects.push({mesh:m,t:isAdd?.18:ran(.62,1.45),puff:true,v:V(ran(-2.6,2.6),ran(1.6,4.8),ran(-2.6,2.6)),fade:true,pooled:true,isAdd});
  livePuffs++;
 }
}
let _bladeParts=null;
function makeBlade(grip){
 const g=group(grip,0,.024,-.045);
 if(typeof BlackRainModels!=='undefined'&&typeof partsToGroup==='function'){
  if(!_bladeParts)_bladeParts=BlackRainModels.buildCombatBlade();
  g.add(partsToGroup(_bladeParts,true));return g;
 }
 rod(g,0x41382e,0,0,0,.014,.142);combine(g);return g;
}
let pair=null;
function pairPose(a){
 return pair&&(a===p||a===pair.foe)?sin(PI*clamp(pair.t/1.21))**.6:0
}
function advancePair(){
 const b=pair.foe;pair.t+=dt;
 if(!b.hp||p.out||dist(p,b)>1.85||!safe(p,b)){pair=null;return}
 const angle=atan2(b.x-p.x,p.z-b.z),gap=dist(b,p)-.51;
 p.facing=p.yaw=angle;b.yaw=turn(angle+.34*pairPose(b));b.close=true;
 move(p,sin(angle)*gap*dt*7,-cos(angle)*gap*dt*7,moverHeight());
 if(pair.t>1.13){
  pair=null;b.impulseX=sin(angle)*1.7;b.impulseZ=-cos(angle)*1.7;
  hit(b,1,101,!!p.knife);p.attack='';p.striding=0
 }
}

function prewarmBlast(){
 // Blast light uses pooled _cinemaVFX.lights (zero extra PointLights)
 if(!_fragSharedMat)_fragSharedMat=material(0x434343);
 while(_fragPool.length<16){const o=new T.Mesh(stone,_fragSharedMat);o.position.set(0,-999,0);o.visible=false;city.add(o);_fragPool.push(o);}
 while(_blastSpritePoolAdd.length<8){const m=sprite(city,0,-999,0,.01,0xffad56);m.material.blending=T.AdditiveBlending;m.userData.isAdd=true;m.visible=false;_blastSpritePoolAdd.push(m);}
 while(_blastSpritePoolNorm.length<10){const m=sprite(city,0,-999,0,.01,0x312e28);m.material.blending=T.NormalBlending;m.userData.isAdd=false;m.visible=false;_blastSpritePoolNorm.push(m);}
 if(typeof prewarmFire==='function')prewarmFire();
}


const _shHere=new T.Vector3(),_shOrig=new T.Vector3(),_shW=new T.Vector3(),_shBest=new T.Vector3(),_shDir=new T.Vector3(),_shLoc=new T.Vector3();
const _shBones=[0,1,2,4,5,6,7,8,11,12,14];
function _checkShrapActor(a,d){
 if(!a||a.captive||a.hp<=0)return false;
 const dx=a.x-d.x,dz=a.z-d.z;
 if(dx*dx+dz*dz>2.5)return false;
 const f=typeof liveRig==='function'?liveRig(a):(a===p?player:a.model);
 if(!f||!f.r)return false;
 let best=1e9,bone=2,found=false;
 for(let i=0;i<_shBones.length;i++){
  const bi=_shBones[i],bn=f.r[bi];
  if(!bn)continue;
  bn.getWorldPosition(_shW);
  const dd=_shW.distanceTo(_shHere);
  if(dd<best){best=dd;bone=bi;_shBest.copy(_shW);found=true;}
 }
 const rad=bone===4?0.22:0.34;
 if(!found||best>rad)return false;
 const los=typeof trace==='function'?trace(_shOrig,_shBest,a.under||0):1;
 if(los<0.985)return false;
 _shDir.subVectors(_shBest,_shOrig);
 if(_shDir.lengthSq()<1e-6)_shDir.set(0,0,-1); else _shDir.normalize();
 a.impulseX=_shDir.x*1.6; a.impulseZ=_shDir.z*1.6;
 const region=bone===4?0:bone===2?1:bone===0||bone===1?2:3;
 _shLoc.copy(_shBest); f.r[bone].worldToLocal(_shLoc);
 const rb=rest[bone];
 const rbx=rb?rb.x:0,rby=rb?rb.y:0,rbz=rb?rb.z:0;
 const mark={x:rbx+clamp(_shLoc.x,-.16,.16),y:rby+clamp(_shLoc.y,-.2,.2),z:rbz+clamp(_shLoc.z,-.14,.14),bone,small:true,r:0.03};
 if(bone===4){mark.headHit=true;mark.face=[mark.x,mark.y-1.50,mark.z];}
 if(typeof wound==='function')wound(a,region,false,mark);
 if(typeof hit==='function')hit(a,region,ran(7,16),true,false,mark,null);
 if(typeof addBleed==='function')addBleed(a,region,0.35); else a.bleed=min(5,(a.bleed||0)+0.35);
 return true;
}
function applyShrapnelContact(d){
 if(!d||typeof p==='undefined'||!p)return false;
 _shHere.set(d.x,d.y,d.z);
 _shOrig.set(d.ox??d.x,d.oy??d.y,d.oz??d.z);
 if(_checkShrapActor(p,d))return true;
 if(typeof enemy!=='undefined'){for(let i=0;i<enemy.length;i++)if(_checkShrapActor(enemy[i],d))return true;}
 if(typeof clones!=='undefined'){for(let i=0;i<clones.length;i++)if(_checkShrapActor(clones[i],d))return true;}
 return false;
}
