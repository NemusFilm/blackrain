const cityMgMounts=[];
const streets=[-21,0,21],roads=['ЗАВОДСКАЯ','ПРОСПЕКТ МИРА','ВОКЗАЛЬНАЯ'],vents=[],nests=[],sewerBreaches=[];
function insideRoom(x,z){
 for(let i=0;i<rooms.length;i++){
  const r=rooms[i];
  if(abs(x-r.x)<5.96&&abs(z-r.z)<6.96)return true;
 }
 for(let i=0;i<edgeRooms.length;i++){
  const r=edgeRooms[i];
  if(abs(x-r.x)<r.w*.5-.05&&abs(z-r.z)<r.d*.5-.05)return true;
 }
 return false;
}
function roofHeightAt(x,z){
 for(let i=0;i<rooms.length;i++){
  const r=rooms[i];
  if(abs(x-r.x)<6.45&&abs(z-r.z)<7.45)return max(6.3,(r.floors||2)*3.0+0.45);
 }
 for(let i=0;i<edgeRooms.length;i++){
  const r=edgeRooms[i];
  if(abs(x-r.x)<r.w*.5+.45&&abs(z-r.z)<r.d*.5+.45)return (r.floors||2)*3.0+0.45;
 }
 return 0;
}
function streetName(x){
 return roads[x< -10.5?0:x>10.5?2:1]
}
// v0.19: All neon glows and signs/tablets removed
function lantern(){
 return {material:{color:new T.Color(0x000000),opacity:0},userData:{}};
}
function sign(){}
function scatter(x,z,r,count,size=1){
 for(let j=0;j<count;j++){
  let a=ran(0,TAU),d=rand(),s=(1-d*.83)*ran(.12,.85)*size;
  let X=x+r*cos(a)*d,Z=z+r*sin(a)*d;
  scenery(j%3?'grit':'wall',j%6?stone:unit,X,s*.14,Z,s*1.32,s*.64,s,pick([0xb8ac9e,0x847e78,0x625248,0x909597,0x534942]),ran(0,3),a,ran(0,3));
 }
}
function facade(x,z,dir,length,floors,t,c,open){
 const dx=cos(dir),dz=-sin(dir),ox=sin(dir),oz=cos(dir);
 function part(u,y,w,h,d,mat=t,tint=c,off=0,collide=false,kind='wall'){
  let X=x+u*dx+off*ox,Z=z+u*dz+off*oz;
  if(mat===t&&d>=.39&&y<3.04&&w>.42&&h>.63){
    let row=mat==='red'?2:3;
    const offY=clamp((y-.5*h)/3.05)*.246+.002;
    scenery('ruin',unit,X,y,Z,w,h,d,0xd3d7db,0,dir,0,[row, .5+(u-.5*w)/length,offY,w/length,.245*h/3.05])
  }else box(mat,X,y,Z,w,h,d,tint,0,dir);
  if(collide)solid(X,Z,abs(dx*w)+abs(dz*d),abs(dx*d)+abs(dz*w),y+h*.5,y-h*.5,kind,0,_surfMat(mat))
 }
 const count=5,step=length/count,r=ran(-2,2);
 for(let i=0;i<count;i++){
  let u=(i-2)*step;
  if(i!==2||!open){
    const hole=open&&((i===1&&r>.55)||(i===4&&r<-.8));
    if(hole){
     part(u,.5,step,1,.43,t,c,0,true,'vault');
     part(u-step*.41,1.67,step*.18,1.36,.43,t,c,0,true);
     part(u,2.65,step,.8,.43,t,c,0,true);
    }else part(u,1.525,step,3.05,.43,t,c,0,true)
    if(rand()<.7)part(u,.17,step,.34,.52,'grit',0x808586)
    if(rand()<.4)part(u,1.5,.11,3.0,.12,'rust',0x4f4341,.24)
  }else{
    part(u,2.77,step,.56,.48,'wall',0x878c8f,0,true);
    if(rand()<.19&&abs(dx)>.5)part(u,1.66,step,1.6,.48,'wall',0x706860,0,true,'crawl');
  }
  const cap=max(open?1:0,floors-Math.floor(abs(i-r-2)*ran(.05,1.4))-Math.floor(rand()*2));
  for(let a=0;a<cap;a++){
    let y=3.05+a*2.95;
    if(open&&a===0){
     const exposed=i===0||i===4||i===2||((i+Math.floor(abs(x)))%3===0);
     if(exposed){
      part(u,3.46,step,.82,.41,t,c,0,true);
      part(u,5.72,step,.54,.41,t,c,0,true);
      for(let s of [-1,1])part(u+step*.385*s,4.738,step*.23,1.43,.41,t,c,0,true);
      part(u,3.87,step*.59,.10,.56,'grit',0xb0b0ab);
     }else{
      scenery('ruin',unit,x+dx*u,4.525,z+dz*u,step,2.95,.44,0xb0b6bb,0,dir,0,[i%2,.25*(i%4)+.001,.002,.248,.246]);
      solid(x+dx*u,z+dz*u,abs(dx*step)+abs(dz*.44),abs(dx*.44)+abs(dz*step),6,3.05)
     }
     continue
    }
    if((a+i+Math.floor(abs(z)))%4!==0){
     scenery('ruin',unit,x+dx*u,y+1.475,z+dz*u,step,2.95,.44,0xb0b6bb,0,dir,0,[(a+i)%2, .25*((a*2+i)%4)+.001,.002,.248,.246]);
     if(open)solid(x+dx*u,z+dz*u,abs(dx*step)+abs(dz*.44),abs(dx*.44)+abs(dz*step),y+2.95,y,'wall',0,_surfMat(t));
     part(u,y+.48,step*.72,.11,.67,'grit',0x999d9e);
     if((a+i)%3===0)part(u,y+.07,step,.14,.56,'wall',0x8d8e8b);
     continue
    }
    part(u,y+.43,step,.86,.41,t,c,0,open);part(u,y+2.7,step,.5,.41,t,c,0,open);
    const edge=.24*step;
    part(u-step*.38,y+1.655,edge,1.59,.41,t,c,0,open);part(u+step*.38,y+1.655,edge,1.59,.41,t,c,0,open);
    part(u,y+.83,step*.61,.10,.6,'wall',0x81878a);
    if(rand()<.65){
     part(u,y+1.62,.062,1.48,.07,'dry',0x393c3c,.03);
     part(u,y+2,step*.51,.06,.07,'dry',0x282c30,.02);
    }
    if(!open||rand()<.47)part(u,y+1.6,step*.55,1.65,.04,'dry',rand()<.025?0x956540:0x111a20,-.195);
    if(a%2===1)part(u,y+.06,step,.13,.58,'wall',0x818181);
  }
  let y=3.05+cap*2.95;
  part(u,y,step,.21,.78,'grit',0x9c988b);
  for(let n=0;n<4;n++){
    const H=ran(.12,1.23);
    part(u+(n-1.5)*step*.25,y+.5*H,step*.25,H,.39,t,c);
    scenery('grit',stone,x+(u+(n-1.5)*step*.25)*dx,y+H,z+(u+(n-1.5)*step*.25)*dz,.89,.68,.79,0xb2a79f,H,.4,H);
    if(rand()<.57)part(u+(n-1.6)*step*.25,y+H,.029,H+1,.04,'dry',0x2c2320)
  }
 }
}
function addPlace(kind,x,z,id,floor=0){let b={kind,x,z,id,floor};places.push(b);return b}
function room(x,z,id){
 let t=id%3?'wall':'red',c=pick([0xa6a8a5,0x858e91,0x909497,0x9d9993]),floors=[2,4,3,5,3,5,2,4][id%8];
 rooms.push({x,z,id,floors});box('grit',x,.02,z,12,.08,14,0x777e81);
 for(let s of [-1,1]){
  facade(x+6*s,z,s*PI*.5,14,floors,t,c,true);
  facade(x,z+7*s,s<0?PI:0,12,floors,t,c,true);

  block('wall',x+s*2.8,z+s*3.6,.46,2.5,2.92,0x7b766e);
  block('rust',x+s*3.03,z-s*5.2,1.2,.84,1.77,0x514f45);
  box('dry',x+s*3.03,.96,z-s*5.2,.025,1.5,.89,0x151c22);
  scatter(x+s*4.6,z+s*5.2,2.5,25,.86);
  box('wall',x+s*3.6,6.7,z+5.1*s,3.4,.19,3,0x655e52,-s*.36,0,.51);
 }
 sign(city,x,2.73,z+7.26,['АПТЕКА','ДОМ 12','ДЕПО','ПОЧТА','ДОМ 8','КИНО','ШКОЛА','ПРИЮТ'][id]);
 sign(city,x-Math.sign(x)*6.24,2.76,z,String(8+id),-Math.sign(x)*PI*.5,1,.56);
 const X=x+1.75,Z=z-2;
 addPlace('home',X,Z,id);
 box('dry',X,.22,Z,1,.37,1.94,0x4a5045);box('grit',X,.44,Z,.91,.12,1.87,0xa69e8d);
 box('wall',X,.55,Z-.59,.72,.14,.5,0xd1bea2);
 pole('rust',X+.83,.43,Z,.25,.82,0x373632);
 lantern(window._distParent||city,X+.83,1.03,Z,0xff9844,3);
 box('rust',X+.83,1.86,Z-.15,.09,2.16,.11,0x473633);
 sign(city,X,1.85,Z-1.01,'УКРЫТИЕ',0,1.45,.32);
 apartments(x,z,id);
 if([0,3,4,7].includes(id))cache(x-2,z+2.4,id)
}
let _distBatcher=null;
function cache(x,z,id){
 let b=addPlace('loot',x,z,id);b.obj=group(window._distParent||city,x,0,z);
 if(typeof BlackRainModels!=='undefined'&&typeof partsToGroup==='function'){
  b.obj.add(partsToGroup(BlackRainModels.buildLootCache(),false,false));
 }else{
  let m=new T.Mesh(unit,new T.MeshPhongMaterial({color:0x897a4d,map:tex('Metal039')}));
  m.scale.set(.66,.49,.52);m.position.y=.29;b.obj.add(m);
 }
}
function beacon(x,z,id){
 let b=addPlace('beacon',x,z,id);
 if(_distBatcher){
  _distBatcher.add('beacon',{x,y:0,z});
  if(typeof BlackRainHitboxes!=='undefined')BlackRainHitboxes.addOBB({x,y:0.75,z,hx:0.35,hy:0.75,hz:0.28,yaw:0,floor:0,kind:'wall',mat:'metal'});
 }else{
  pole('rust',x,1.32,z,.062,2.6,0x4f565b);box('rust',x,.74,z,.64,.9,.49,0x686b62);
 }
 const _bp=window._distParent||city;b.lamp=lantern(_bp,x,2.6,z,0xff9139,4);b.lamp.userData.glint=true;
 b.core=new T.Mesh(new T.SphereGeometry(.122,10,8),new T.MeshBasicMaterial({color:0xffaa54}));b.core.position.set(x,2.6,z);_bp.add(b.core);
 sign(city,x,1.32,z+.17,'0'+(id+1),0,.54,.35);
}
function nest(x,z,sniper=false){
 let y=sniper?3.15:0;
 if(sniper){
  block('wall',x,z,3.4,2.9,y,0x66625d);box('grit',x,y-.1,z,3.85,.2,3.3,0xb9b3a9);
  for(let a of [-1,1])for(let b of [-1,1])pole('rust',x+a*1.5,y+1.11,z+b*1.28,.065,2.22,0x534c45);
  box('rust',x,y+2.26,z,3.66,.11,3.1,0x383937,.03);
 }
 if(_distBatcher){
  for(let row=0;row<3;row++)for(let n=0;n<4;n++){
   _distBatcher.add('sandbag',{x:x+(n-1.5)*.86+(row%2)*.17,y:y+.13+.25*row,z:z+.85,ry:ran(-.08,.08),sx:1.12,sy:1.05,sz:1.05});
  }
  if(typeof BlackRainHitboxes!=='undefined')BlackRainHitboxes.addSandbagWallHitbox(x,y,z+.85,3.7,0,3,0);
 }else{
  for(let row=0;row<3;row++)for(let n=0;n<4;n++){
   scenery('grit',ball,x+(n-1.5)*.86+(row%2)*.17,y+.15+.265*row,z+.85,.55,.2,.33,0xaca183,.04,ran(-.1,.1),.07);
  }
  solid(x,z+.85,3.7,.64,y+.84,y,'vault');
 }
 if(!sniper){pole('rust',x,.54,z+.56,.065,1.08,0x191f21);/* v0.27: receiver + barrel drawn by the traversing mountedMgRig */}
 if(!sniper&&typeof cityMgMounts!=='undefined')cityMgMounts.push({x,y:1.08,z:z+.82,yaw:PI,kind:'city'});
 nests.push({x,z,y,kind:sniper?'sniper':'mg'});
}
let _distPropParts=null;
function _getDistParts(){
 if(_distPropParts||typeof BlackRainModels==='undefined')return _distPropParts;
 const M=BlackRainModels;
 _distPropParts={
  wreck:M.buildWreckCar(),
  drum:M.buildBarrelDrum(false,false),
  drumExp:M.buildBarrelDrum(false,true),
  drumDent:M.buildBarrelDrum(true,false),
  crate:M.buildAmmoCrate(),
  pallet:M.buildPallet(),
  table:M.buildTable(),
  bookshelf:M.buildBookshelf(),
  sofa:M.buildSofa(),
  cot:M.buildCot(),
  counter:M.buildKitchenCounter(),
  jersey:M.buildJerseyBarrier(),
  kiosk:M.buildKiosk(),
 };
 return _distPropParts;
}
function _spawnDestProp(key,x,y,z,yaw,matType,hp,scale=1){
 const P=_getDistParts();
 if(!P||!P[key]||!_distBatcher||typeof BlackRainDestructible==='undefined')return false;
 const idx=_distBatcher.add(key,{x,y,z,ry:yaw||0,sx:scale,sy:scale,sz:scale});
 if(idx<0)return false;
 BlackRainDestructible.registerProp({instBatcher:_distBatcher,instKey:key,instIdx:idx,parts:P[key],x,y,z,yaw:yaw||0,scale,material:matType,hp,floor:0,tag:'city_'+key});
 return true;
}
function wreck(x,z,angle=0){
 const c=pick([0x7a6554,0x6e7470,0x855a48,0x5a5e62]);
 if(_distBatcher){
  if(!_spawnDestProp('wreck',x,0,z,angle,'vehicle',240)){
   _distBatcher.add('wreck',{x,y:0,z,ry:angle,color:c});
   if(typeof BlackRainHitboxes!=='undefined')BlackRainHitboxes.addWreckCarHitbox(x,0,z,angle,0);
  }
 }else{
  box('rust',x,.55,z,1.93,.62,4.3,c,.049,angle,.052);
  solid(x,z,2.1,4.6,1.42,0,'vault',0,'metal');
 }
 scatter(x,z,3.4,14,.55);
 decal(window._distParent||city,x,.032,z,4.6,7.8);if(rand()<.64)bonfire(x+.55,z+1.5,1);
}
function bonfire(x,z,y){
 const prev=seed;source(x,y||.83,z,y?'car':'drum');seed=prev;
 for(let i=0;i<45;i++)rand()
}
function barricade(x,z,w,h=1.12){
 if(_distBatcher){
  _distBatcher.add('barricade',{x,y:0,z,sx:w/3.5,sy:h/1.12,sz:1});
  if(typeof BlackRainHitboxes!=='undefined')BlackRainHitboxes.addBarricadeHitbox(x,0,z,w,h,0,0);
 }else{
  block('wall',x,z,w,.68,h,0x8b8e8c,0,'vault');
 }
 scatter(x,z,2.4,10,.52);decal(window._distParent||city,x,.028,z,w*1.8,2.7);
}
function addFurniture(X,Z,y,rot){
 const c=cos(rot),s=sin(rot);
 if(_distBatcher){
  if(!_spawnDestProp('table',X,y,Z,rot,'wood',55)){
   _distBatcher.add('table',{x:X,y,z:Z,ry:rot});
   if(typeof BlackRainHitboxes!=='undefined')BlackRainHitboxes.addTableHitbox(X,y,Z,rot,0);
  }
  _distBatcher.add('chair',{x:X+.92*c,y,z:Z+.92*s,ry:rot+.25});
  _distBatcher.add('chair',{x:X-.92*c,y,z:Z-.92*s,ry:rot+PI-.18});
 }else{
  box('wood',X,y+.74,Z,1.28,.06,.74,0x5f4d3b,0,rot);
  solid(X,Z,abs(c)*1.28+abs(s)*.74,abs(s)*1.28+abs(c)*.74,y+.78,y,'vault',0,'wood');
 }
}
function addBookshelf(X,Z,y,rot){
 const c=cos(rot),s=sin(rot);
 if(_distBatcher){
  if(!_spawnDestProp('bookshelf',X,y,Z,rot,'wood',70)){
   _distBatcher.add('bookshelf',{x:X,y,z:Z,ry:rot});
   if(typeof BlackRainHitboxes!=='undefined')BlackRainHitboxes.addOBB({x:X,y:y+1.02,z:Z,hx:.64,hy:1.02,hz:.20,yaw:rot,floor:0,kind:'wall',mat:'wood'});
  }
 }else{
  box('wood',X,y+.92,Z,1.16,1.84,.34,0x4f3f31,0,rot);
  solid(X,Z,abs(c)*1.16+abs(s)*.36,abs(s)*1.16+abs(c)*.36,y+1.84,y,'wall',0,'wood');
 }
}
function addSofa(X,Z,y,rot){
 const c=cos(rot),s=sin(rot);
 if(_distBatcher){
  if(!_spawnDestProp('sofa',X,y,Z,rot,'wood',75)){
   _distBatcher.add('sofa',{x:X,y,z:Z,ry:rot});
   if(typeof BlackRainHitboxes!=='undefined')BlackRainHitboxes.addOBB({x:X,y:y+.44,z:Z,hx:1.05,hy:.44,hz:.46,yaw:rot,floor:0,kind:'vault',mat:'wood'});
  }
 }else{
  box('wood',X,y+.20,Z,1.64,.36,.74,0x463a30,0,rot);
  solid(X,Z,abs(c)*1.66+abs(s)*.76,abs(s)*1.66+abs(c)*.76,y+.88,y,'vault',0,'wood');
 }
}
function addKitchenCounter(X,Z,y,rot){
 const c=cos(rot),s=sin(rot);
 if(_distBatcher){
  if(!_spawnDestProp('counter',X,y,Z,rot,'metal',115)){
   _distBatcher.add('counter',{x:X,y,z:Z,ry:rot});
   if(typeof BlackRainHitboxes!=='undefined')BlackRainHitboxes.addOBB({x:X,y:y+.46,z:Z,hx:.84,hy:.46,hz:.34,yaw:rot,floor:0,kind:'vault',mat:'metal'});
  }
 }else{
  box('wood',X,y+.42,Z,1.18,.84,.54,0x5a4c3e,0,rot);
  solid(X,Z,abs(c)*1.22+abs(s)*.58,abs(s)*1.22+abs(c)*.58,y+.90,y,'vault',0,'metal');
 }
}
function addCot(X,Z,y,rot){
 const c=cos(rot),s=sin(rot);
 if(_distBatcher){
  if(!_spawnDestProp('cot',X,y,Z,rot,'wood',60)){
   _distBatcher.add('cot',{x:X,y,z:Z,ry:rot});
   if(typeof BlackRainHitboxes!=='undefined')BlackRainHitboxes.addCotHitbox(X,y,Z,rot,0);
  }
 }else{
  box('rust',X,y+.24,Z,.92,.08,1.90,0x414648,0,rot);
  solid(X,Z,abs(c)*.94+abs(s)*1.92,abs(s)*.94+abs(c)*1.92,y+.48,y,'vault',0,'wood');
 }
}
function workLamp(X,y,Z,h=2.15){
 if(_distBatcher){
  _distBatcher.add('workLamp',{x:X,y,z:Z,sy:h/2.15});
 }else{
  pole('rust',X,y+h*.5,Z,.036,h,0x3c4144);
  box('shine',X,y+h+.06,Z,.32,.16,.24,0xffd68c);
 }
}
function sandbagWall(x,z,len,rot=0,rows=3){
 const c=cos(rot),s=sin(rot);
 const n=max(2,Math.round(len/.78));
 if(_distBatcher){
  for(let row=0;row<rows;row++){
   for(let i=0;i<n;i++){
    const u=(i-(n-1)*.5)*.78+(row%2)*.14;
    _distBatcher.add('sandbag',{x:x+u*c,y:0.13+row*.24,z:z+u*s,ry:rot+ran(-.07,.07),sx:1.05,sy:1.0,sz:1.0});
   }
  }
  if(typeof BlackRainHitboxes!=='undefined')BlackRainHitboxes.addSandbagWallHitbox(x,0,z,len,rot,rows,0);
 }else{
  for(let row=0;row<rows;row++){
   for(let i=0;i<n;i++){
    const u=(i-(n-1)*.5)*.78+(row%2)*.14;
    scenery('grit',ball,x+u*c,0.14+row*.24,z+u*s,.44,.17,.29,row%2?0x9c9278:0xaca183,.03,rot+ran(-.08,.08),.04);
   }
  }
  solid(x,z,abs(c)*len+abs(s)*.62,abs(s)*len+abs(c)*.62,rows*.26+.08,0,'vault',0,'concrete');
 }
}
function jerseyBarrier(x,z,rot=0){
 const c=cos(rot),s=sin(rot);
 if(_distBatcher){
  if(!_spawnDestProp('jersey',x,0,z,rot,'concrete',220)){
   _distBatcher.add('jersey',{x,y:0,z,ry:rot});
   if(typeof BlackRainHitboxes!=='undefined')BlackRainHitboxes.addJerseyBarrierHitbox(x,0,z,rot,0);
  }
 }else{
  box('wall',x,.56,z,2.42,.52,.36,0x8d9193,0,rot);
  solid(x,z,abs(c)*2.45+abs(s)*.66,abs(s)*2.45+abs(c)*.66,.92,0,'vault',0,'concrete');
 }
}
function drumCluster(x,z){
 if(_distBatcher){
  const ok1=_spawnDestProp('drumExp',x-.34,0,z-.22,0,'explosive_barrel',45);
  const ok2=_spawnDestProp('drumDent',x+.32,0,z+.14,1.1,'metal',110);
  if(!ok1||!ok2){
   _distBatcher.add('drum',{x:x-.34,y:0,z:z-.22,color:0x607a68});
   _distBatcher.add('drumDent',{x:x+.32,y:0,z:z+.14,ry:1.1,color:0x8a5644});
  }
  _distBatcher.add('drum',{x:x-.02,y:.28,z:z+.62,rx:PI*.5,ry:.4,color:0x525c64});
  if(typeof BlackRainHitboxes!=='undefined')BlackRainHitboxes.addBarrelClusterHitbox([{x:x-.02,y:.28,z:z+.62,r:.28,h:.86,fallen:true,yaw:.4}],0);
 }else{
  pole('rust',x-.34,.44,z-.22,.28,.88,0x495c4e);
  solid(x,z,1.35,1.45,.90,0,'vault',0,'metal');
 }
}
function palletStack(x,z,rot=0){
 const c=cos(rot),s=sin(rot);
 if(_distBatcher){
  _spawnDestProp('pallet',x,0,z,rot,'wood',50);
  _spawnDestProp('crate',x-.22*c,.15,z-.22*s,rot+.05,'wood',60,1.0);
  _spawnDestProp('crate',x+.32*c,.15,z+.32*s,rot-.1,'wood',55,0.9);
  _spawnDestProp('crate',x-.06*c,.71,z-.06*s,rot+.18,'wood',55,0.88);
 }else{
  box('wood',x,.07,z,1.35,.14,1.10,0x6a5843,0,rot);
  solid(x,z,abs(c)*1.42+abs(s)*1.18,abs(s)*1.42+abs(c)*1.18,1.18,0,'vault',0,'wood');
 }
}
function y0Off(v){return v;}
function fallenPole(x,z,rot=0){
 const c=cos(rot),s=sin(rot);
 line(V(x-2.4*c,.22,z-2.4*s),V(x+2.6*c,.14,z+2.6*s),.15,0x4f4a41,'rust');
 box('rust',x+2.65*c,.18,z+2.65*s,.54,.14,.24,0x3a3e41,.1,rot,.12);
 scatter(x-2.2*c,z-2.2*s,1.1,6,.36);
}
function kiosk(x,z,rot=0){
 const c=cos(rot),s=sin(rot);
 if(_distBatcher){
  if(!_spawnDestProp('kiosk',x,0,z,rot,'metal',190)){
   _distBatcher.add('kiosk',{x,y:0,z,ry:rot});
   if(typeof BlackRainHitboxes!=='undefined')BlackRainHitboxes.addKioskHitbox(x,0,z,rot,0);
  }
 }else{
  box('rust',x,1.28,z,2.5,2.56,1.65,0x465258,0,rot);
  solid(x,z,abs(c)*2.55+abs(s)*1.7,abs(s)*2.55+abs(c)*1.7,2.65,0,'wall',0,'metal');
 }
 scatter(x,z,2.2,8,.42);
}
function crater(x,z,r=2.1){
 if(_distBatcher){
  _distBatcher.add('crater',{x,y:0,z,ry:ran(0,TAU),sx:r/2.1,sy:1,sz:r/2.1});
 }else{
  pole('dry',x,.02,z,r*.66,.04,0x1c1916);
 }
 scatter(x,z,r*1.35,8,.38);
}
function buildAlleyBase(signZ){
 // v0.25: Fortified tactical base in South (signZ=+1) and North (signZ=-1) L-shaped alleys!
 const mx=v=>v*signZ, mz=v=>v*signZ, r0=signZ>0?0:PI;
 // 1. Entrance checkpoint: zig-zag concrete jersey barriers + guard sandbag post
 jerseyBarrier(mx(-2.35),mz(47.8),r0+.18);
 jerseyBarrier(mx(2.45),mz(50.6),r0-.16);
 sandbagWall(mx(2.55),mz(53.4),2.6,r0+.12,3);
 box('rust',mx(3.35),0.45,mz(54.4),.76,.62,.58,0x495146,0,r0);
 solid(mx(3.35),mz(54.4),.78,.60,.76,0,'vault',0,'metal');
 // 2. Corner defensive sandbag bunker watching down straight leg
 sandbagWall(mx(-1.65),mz(59.8),3.1,r0-.15,3);
 box('wood',mx(-2.95),0.38,mz(61.1),.82,.56,.62,0x5a4c3b,0,r0+.1);
 solid(mx(-2.95),mz(61.1),.84,.64,.66,0,'vault',0,'wood');
 workLamp(mx(3.3),0,mz(58.8),2.2);
 // 3. Command canopy / field shelter with tactical map table & radio (along back wall of bent leg)
 const cx=mx(-12.8),cz=mz(67.6);
 for(let sx of [-2.4,2.4])for(let sz of [-1.45,1.45])pole('rust',cx+sx,1.32,cz+sz,.055,2.64,0x42474a);
 box('dry',cx,2.66,cz,5.2,.10,3.3,0x3d483e,.06*signZ,0,0);
 // Command table + tactical map + field radio
 box('wood',cx,0.78,cz,1.85,.07,.92,0x5b4a39,0,r0);
 for(let lx of [-.82,.82])for(let lz of [-.38,.38])box('wood',cx+lx,.39,cz+lz,.07,.78,.07,0x47392b,0,r0);
 box('wall',cx-.22*signZ,.83,cz,.82,.02,.56,0xd4c7a9,0,r0+.05);
 box('rust',cx+.56*signZ,.94,cz,.38,.28,.28,0x343b38,0,r0-.1);
 pole('rust',cx+.64*signZ,1.38,cz,.014,.68,0x25282a);
 solid(cx,cz,1.88,.96,.88,0,'vault',0,'wood');
 workLamp(mx(-9.6),0,mz(67.8),2.3);
 // 4. Supply depot, fuel drums & field generator at deep end of bent leg
 palletStack(mx(-24.8),mz(67.4),r0+.08);
 drumCluster(mx(-25.4),mz(60.8));
 // Field generator
 const gx=mx(-22.2),gz=mz(67.8);
 box('rust',gx,.52,gz,1.55,.94,.86,0x4a574b,0,r0);
 box('dry',gx+.38*signZ,.56,gz-.44*signZ,.54,.44,.04,0x232729,0,r0);
 pole('rust',gx-.52*signZ,1.22,gz,.065,.62,0x343739);
 solid(gx,gz,1.58,.90,.98,0,'vault',0,'metal');
 workLamp(mx(-24.6),0,mz(64.2),2.25);
 // 5. Field rest cots along inner wall (keeping center spawn & evacuation lane open!)
 addCot(mx(-15.8),mz(59.4),0,PI*.5);
 addCot(mx(-18.2),mz(59.4),0,PI*.5);
 // Extra defensive sandbag arc in North base protecting Beacon 3
 if(signZ<0){
  sandbagWall(16.2,-61.6,2.8,-.38,3);
  nest(2.4,-52.2,false);
 }
}
function buildSewerBreach(b){
 // v0.25: Broken asphalt rim, exposed rebar & warning curbs around the open sinkhole into the sewer!
 const {x,z,hw,hd,rampTopZ,rampBotZ}=b;
 const topSign=rampTopZ>z?1:-1;
 // Vertical collar lining the concrete road slab (y = 0 down to -0.82 meeting sewer ceiling)
 box('grit',x-hw-.14,-.40,z,.28,.82,hd*2+.36,0x434648);
 box('grit',x+hw+.14,-.40,z,.28,.82,hd*2+.36,0x434648);
 box('grit',x,-.40,z-topSign*(hd+.14),hw*2+.56,.82,.28,0x434648);
 // Jagged broken asphalt & concrete rim chunks around the hole (open on rampTopZ approach!)
 for(let i=-3;i<=3;i++){
  const cz=z+i*(hd*.28);
  for(let s of [-1,1]){
   box('grit',x+s*(hw+.24),0.05,cz,.52,.14,.86,i%2?0x4b4f52:0x595753,ran(-.1,.1),ran(-.2,.2),-s*.24);
   if(i%2===0)line(V(x+s*(hw+.18),.02,cz),V(x+s*(hw-.28),-.14,cz+ran(-.15,.15)),.024,0x7d4c2c,'rust');
  }
 }
 // Broken back lip at the deep drop end (rampBotZ) + exposed rebar
 for(let j=-2;j<=2;j++){
  const cx=x+j*.62;
  const bz=z-topSign*(hd+.22);
  box('grit',cx,.06,bz,.64,.16,.56,0x4c4e50,topSign*.26,ran(-.15,.15),ran(-.1,.1));
  line(V(cx,.01,bz),V(cx+ran(-.1,.1),-.18,bz+topSign*.48),.024,0x85502d,'rust');
 }
 // Warning concrete barriers along East & West rims so breach reads unmistakably from down the street
 jerseyBarrier(x-hw-.68,z-topSign*.8,PI*.5+.08);
 jerseyBarrier(x+hw+.68,z+topSign*.6,PI*.5-.06);
 scatter(x,z,hd+1.1,16,.46);
}
// v0.23 hotfix: the south side wall of the last Sector 2 side buildings (cz=-172) ran straight
// through the north-end perimeter building at (26,-183) and blocked its stair flights on every floor.
// Clip that side wall so it stops at the north-end building's outer wall (|x|>=32.1).
function cornerSideWall(t,cx,cz,w,d,sideDir,floors,which,c){
 const wz=cz+which*d*.5;
 if(abs(cz+172)<.1&&abs(abs(cx)-31.9)<.1&&which<0){
  const inner=Math.sign(cx)*32.1, outer=cx+Math.sign(cx)*(w*.5);
  const len=abs(outer-inner);
  if(len>.05){block(t,(outer+inner)*.5,wz,len,.45,floors*3.0,c);return;}
 }
 block(t,cx,wz,w,.45,floors*3.0,c);
}
function edgeRoom(cx,cz,w,d,sideDir,floors,id){
 const t=id%2?'red':'wall',c=pick([0x969898,0x888f92,0x918c86,0x9b968e]);
 const er={x:cx,z:cz,w,d,id,floors};
 edgeRooms.push(er);
 // Concrete floor & roof slab
 box('grit',cx,.02,cz,w,.08,d,0x73797c);
 box('grit',cx,floors*3.0+.08,cz,w+.24,.18,d+.24,0x525658);
 // Open street-facing facade with real doorway + upper floors (2 to 5 stories)
 if(sideDir==='W'){
  facade(cx-w*.5,cz,PI*.5,d,floors,t,c,true);
  // Solid back wall (east) and north/south side walls
  block(t,cx+w*.5,cz,.45,d,floors*3.0,0x676b6e);
  cornerSideWall(t,cx,cz,w,d,sideDir,floors,-1,0x6e7275);
  block(t,cx,cz+d*.5,w,.45,floors*3.0,0x6e7275);
  // Interior partition dividing into 2 tighter rooms with central doorway
  block('wall',cx,cz-d*.28,.22,d*.36,2.95,0x7f8285);
  block('wall',cx,cz+d*.28,.22,d*.36,2.95,0x7f8285);
  block('wall',cx+w*.24,cz,w*.42,.22,2.95,0x7b7e81);
  // Interior wardrobe, shelves, tables & crates
  addFurniture(cx+w*.24,cz-d*.26,0,0);
  addFurniture(cx+w*.24,cz+d*.26,0,PI*.5);
  block('wood',cx+w*.41,cz,.68,1.55,1.88,0x4f4337);
  block('rust',cx-w*.24,cz-d*.34,.95,.82,1.15,0x4a4d49); // v0.23 fix: keep crate off the stair lane
  scatter(cx+w*.15,cz,2.1,10,.55);
  // Register 2 occupiable rooms inside this perimeter building
  if(typeof registerShelterRoom==='function'){
   registerShelterRoom(cx+w*.22,cz-d*.24,0,w*.46,d*.46,'Комната '+(shelterRooms.length+1));
   registerShelterRoom(cx+w*.22,cz+d*.24,0,w*.46,d*.46,'Комната '+(shelterRooms.length+1));
  }
  // Upper-floor solid shell behind street facade so building reads as full 3D 2-5 story mass
  // v0.23: upper floors are hollow and enterable (solid filler removed)
 }else if(sideDir==='E'){
  facade(cx+w*.5,cz,-PI*.5,d,floors,t,c,true);
  block(t,cx-w*.5,cz,.45,d,floors*3.0,0x676b6e);
  cornerSideWall(t,cx,cz,w,d,sideDir,floors,-1,0x6e7275);
  block(t,cx,cz+d*.5,w,.45,floors*3.0,0x6e7275);
  block('wall',cx,cz-d*.28,.22,d*.36,2.95,0x7f8285);
  block('wall',cx,cz+d*.28,.22,d*.36,2.95,0x7f8285);
  block('wall',cx-w*.24,cz,w*.42,.22,2.95,0x7b7e81);
  addFurniture(cx-w*.24,cz-d*.26,0,0);
  addFurniture(cx-w*.24,cz+d*.26,0,PI*.5);
  block('wood',cx-w*.41,cz,.68,1.55,1.88,0x4f4337);
  block('rust',cx+w*.24,cz-d*.34,.95,.82,1.15,0x4a4d49);
  scatter(cx-w*.15,cz,2.1,10,.55);
  if(typeof registerShelterRoom==='function'){
   registerShelterRoom(cx-w*.22,cz-d*.24,0,w*.46,d*.46,'Комната '+(shelterRooms.length+1));
   registerShelterRoom(cx-w*.22,cz+d*.24,0,w*.46,d*.46,'Комната '+(shelterRooms.length+1));
  }
  // v0.23: upper floors are hollow and enterable (solid filler removed)
 }else if(sideDir==='S'){
  facade(cx,cz+d*.5,0,w,floors,t,c,true);
  block(t,cx,cz-d*.5,w,.45,floors*3.0,0x676b6e);
  block(t,cx-w*.5,cz,.45,d,floors*3.0,0x6e7275);
  block(t,cx+w*.5,cz,.45,d,floors*3.0,0x6e7275);
  block('wall',cx-w*.25,cz,w*.34,.22,2.95,0x7f8285);
  block('wall',cx+w*.25,cz,w*.34,.22,2.95,0x7f8285);
  addFurniture(cx-w*.24,cz-d*.22,0,0);
  block('wood',cx+w*.28,cz-d*.34,1.55,.68,1.88,0x4f4337);
  scatter(cx,cz-d*.15,2.0,10,.55);
  if(typeof registerShelterRoom==='function'){
   registerShelterRoom(cx,cz-d*.22,0,w*.8,d*.46,'Комната '+(shelterRooms.length+1));
  }
  // v0.23: upper floors are hollow and enterable (solid filler removed)
 }else{
  facade(cx,cz-d*.5,PI,w,floors,t,c,true);
  block(t,cx,cz+d*.5,w,.45,floors*3.0,0x676b6e);
  block(t,cx-w*.5,cz,.45,d,floors*3.0,0x6e7275);
  block(t,cx+w*.5,cz,.45,d,floors*3.0,0x6e7275);
  block('wall',cx-w*.25,cz,w*.34,.22,2.95,0x7f8285);
  block('wall',cx+w*.25,cz,w*.34,.22,2.95,0x7f8285);
  addFurniture(cx-w*.24,cz+d*.22,0,0);
  block('wood',cx+w*.28,cz+d*.34,1.55,.68,1.88,0x4f4337);
  scatter(cx,cz+d*.15,2.0,10,.55);
  if(typeof registerShelterRoom==='function'){
   registerShelterRoom(cx,cz+d*.22,0,w*.8,d*.46,'Комната '+(shelterRooms.length+1));
  }
  // v0.23: upper floors are hollow and enterable (solid filler removed)
 }
 addEdgeStairsAndFloors(cx,cz,w,d,sideDir,floors,id);
}

// v0.23: enterable upper floors (2..5) in perimeter buildings, linked by stair flights.
const EDGE_FH=3.0;
function addEdgeStairsAndFloors(cx,cz,w,d,sideDir,floors,id){
 if(floors<2)return;
 const alongZ = sideDir==='W'||sideDir==='E';
 const wid=1.5;
 for(let f=0;f<floors-1;f++){
  const y0=f*EDGE_FH, y1=(f+1)*EDGE_FH;
  let st;
  if(alongZ){
   const sz = cz + d*.5 - 1.6;
   const a0 = sideDir==='W' ? cx - w*.5 + 1.15 : cx + w*.5 - 1.15;
   const a1 = sideDir==='W' ? cx - 0.55 : cx + 0.55;
   st={v023:true,axis:'x',x:(a0+a1)*.5,z:sz,a0:f%2?a1:a0,a1:f%2?a0:a1,y0,y1,halfW:wid*.5};
  }else{
   const sx = cx + w*.5 - 1.6;
   const a0 = sideDir==='S' ? cz + d*.5 - 1.15 : cz - d*.5 + 1.15;
   const a1 = sideDir==='S' ? cz + 0.55 : cz - 0.55;
   st={v023:true,axis:'z',x:sx,z:(a0+a1)*.5,a0:f%2?a1:a0,a1:f%2?a0:a1,y0,y1,halfW:wid*.5};
  }
  if(alongZ) st.z -= wid*f; else st.x -= wid*f;
  stairs.push(st);
  const steps=16, span=abs(st.a1-st.a0), dir=st.a1>=st.a0?1:-1;
  const stepLen=span/steps;
  // Solid concrete staircase all the way down to y0 (zero floating gap!) + exact 1-to-1 step & sloped curb colliders
  for(let k=0;k<steps;k++){
   const t=(k+.5)/steps;
   const along=mix(st.a0,st.a1,t), h=mix(y0,y1,(k+1)/steps);
   const stepH=max(.18, h-y0);
   const X=st.axis==='x'?along:st.x, Z=st.axis==='z'?along:st.z;
   const sw=st.axis==='x'?stepLen+.02:wid, sd=st.axis==='z'?stepLen+.02:wid;
   box('grit',X,y0+stepH*.5,Z,sw,stepH,sd,0xa2a6a6);
   // Low sloped side curb hugging each step (replaces giant 3m visual-only wall that blocked rooms & buried enemies!)
   for(const s of [-1,1]){
    const curbX=st.axis==='x'?X:st.x+s*(wid*.5+.04);
    const curbZ=st.axis==='x'?st.z+s*(wid*.5+.04):Z;
    box('grit',curbX,y0+(stepH+.08)*.5,curbZ,st.axis==='x'?stepLen+.03:.08,stepH+.08,st.axis==='x'?.08:stepLen+.03,0x6e7275);
   }
   // Exact under-stair & side-edge support collider matching visual step footprint
   if(k>=2){
    solid(X,Z,sw,sd,h-.14,y0,'stair');
   }
  }
  // Flush top landing slab directly past st.a1 at y1 so player walks/crawls seamlessly onto upper floor!
  const landLen=1.1;
  const landA=st.a1+dir*(landLen*.5-.04);
  const landX=st.axis==='x'?landA:st.x, landZ=st.axis==='x'?st.z:landA;
  box('grit',landX,y1-.08,landZ,st.axis==='x'?landLen:wid+.24,.16,st.axis==='x'?wid+.24:landLen,0x7d8285);
  solid(landX,landZ,st.axis==='x'?landLen:wid+.24,st.axis==='x'?wid+.24:landLen,y1,y1-.16,'floor');
 }
 // Floor slabs for floors 2..floors, cutting stairwell hole ONLY over lower 78% of stair run (NEVER past st.a1!)
 for(let f=1;f<floors;f++){
  const fy=f*EDGE_FH;
  const holes=[];
  for(const st of stairs){
   if(!st.v023)continue;
   if(abs(max(st.y0,st.y1)-fy)>.05)continue;
   if(abs(st.x-cx)>w*.5||abs(st.z-cz)>d*.5)continue;
   holes.push(st);
  }
  // v0.25 hotfix: exact analytical rectangle subtraction around stairwell cutouts (0.00m visual-vs-hitbox precision!)
  const ix0=cx-w*.5+.22, ix1=cx+w*.5-.22, iz0=cz-d*.5+.22, iz1=cz+d*.5-.22;
  let rects=[[ix0,ix1,iz0,iz1]];
  for(const st of holes){
   const dir=st.a1>=st.a0?1:-1, span=abs(st.a1-st.a0);
   const hA0=min(st.a0, st.a0+dir*span*.78), hA1=max(st.a0, st.a0+dir*span*.78);
   const hx0=st.axis==='x'?hA0-.06:st.x-st.halfW-.06;
   const hx1=st.axis==='x'?hA1+.04:st.x+st.halfW+.06;
   const hz0=st.axis==='x'?st.z-st.halfW-.06:hA0-.06;
   const hz1=st.axis==='x'?st.z+st.halfW+.06:hA1+.04;
   const next=[];
   for(const [rx0,rx1,rz0,rz1] of rects){
    if(rx1<=hx0||rx0>=hx1||rz1<=hz0||rz0>=hz1){next.push([rx0,rx1,rz0,rz1]);continue;}
    if(rx0<hx0)next.push([rx0,hx0,rz0,rz1]);
    if(rx1>hx1)next.push([hx1,rx1,rz0,rz1]);
    const cx0=max(rx0,hx0), cx1=min(rx1,hx1);
    if(cx1-cx0>.04){
     if(rz0<hz0)next.push([cx0,cx1,rz0,hz0]);
     if(rz1>hz1)next.push([cx0,cx1,hz1,rz1]);
    }
   }
   rects=next;
  }
  for(const [x0,x1,z0,z1] of rects){
   const cw=x1-x0, cd=z1-z0;
   if(cw<.04||cd<.04)continue;
   const mx=(x0+x1)*.5, mz=(z0+z1)*.5;
   box('grit',mx,fy-.08,mz,cw,.16,cd,0x6d7376);
   solid(mx,mz,cw,cd,fy,fy-.16,'floor');
  }
  // Waist-high safety guardrail along the open side of each stairwell opening on floor fy
  for(const st of holes){
   const dir=st.a1>=st.a0?1:-1, span=abs(st.a1-st.a0);
   const hA0=min(st.a0, st.a0+dir*span*.78), hA1=max(st.a0, st.a0+dir*span*.78);
   const railSide=(st.axis==='x'?(st.z<cz?1:-1):(st.x<cx?1:-1));
   const railC=(st.axis==='x'?st.z:st.x)+railSide*(st.halfW+.14);
   const railLen=max(.6, hA1-hA0);
   const railMid=(hA0+hA1)*.5;
   const rx=st.axis==='x'?railMid:railC, rz=st.axis==='x'?railC:railMid;
   box('rust',rx,fy+.46,rz,st.axis==='x'?railLen:.08,.92,st.axis==='x'?.08:railLen,0x585c60);
   solid(rx,rz,st.axis==='x'?railLen:.16,st.axis==='x'?.16:railLen,fy+1.05,fy,'rail');
  }
 }
 // v0.25: Furnish upper floors (floors 2..floors) in corners clear of stairwells
 for(let f=1;f<floors;f++){
  const fy=f*EDGE_FH;
  if(alongZ){
   const fz=cz-d*.30;
   const fx=sideDir==='W'?cx+w*.18:cx-w*.18;
   if(f%2===1){addFurniture(fx,fz,fy,0);addBookshelf(sideDir==='W'?cx+w*.40:cx-w*.40,cz-d*.10,fy,PI*.5);}
   else{addCot(fx,fz,fy,0);addSofa(fx,cz-d*.08,fy,sideDir==='W'?PI*.5:-PI*.5);}
  }else{
   const fx=cx-w*.26;
   const fz=sideDir==='S'?cz-d*.18:cz+d*.18;
   if(f%2===1){addFurniture(fx,fz,fy,0);addBookshelf(cx-w*.40,fz,fy,PI*.5);}
   else{addCot(fx,fz,fy,PI*.5);}
  }
 }
 // Upper-floor nest: sniper or MG on a floor 2..floors overlooking the street
 // v0.25 hotfix: NEVER spawn enemies in our South starting base perimeter buildings (cz > 42),
 // and place upper-floor nests on the clear end OPPOSITE the stairwell (never inside stairs/walls!)
 if(cz<=42){
  const nf=2+((id*7)%max(1,floors-1));
  const ny=(min(nf,floors)-1)*EDGE_FH;
  let nx=cx,nz=cz,bearing=0;
  if(sideDir==='W'){nx=cx-w*.5+1.55;bearing=-PI/2;}
  else if(sideDir==='E'){nx=cx+w*.5-1.55;bearing=PI/2;}
  else if(sideDir==='S'){nz=cz+d*.5-1.55;bearing=PI;}
  else {nz=cz-d*.5+1.55;bearing=0;}
  if(sideDir==='W'||sideDir==='E') nz=cz-d*.14; else nx=cx-w*.14;
  const kind=(id%2)?'mg':'sniper';
  nests.push({kind,x:nx,y:ny,z:nz,bearing,inBuilding:true});
  if(kind==='mg'){const fw=[Math.sin(bearing),-Math.cos(bearing)];cityMgMounts.push({x:nx+fw[0]*.55,y:ny+1.08,z:nz+fw[1]*.55,yaw:bearing,kind:'bld'});}
  for(let i=0;i<3;i++)for(let j=-1;j<=1;j++){
   const ox=(sideDir==='W'?-.55:sideDir==='E'?.55:0), oz=(sideDir==='S'?.55:sideDir==='N'?-.55:0);
   scenery('grit',ball,nx+ox+(sideDir==='S'||sideDir==='N'?j*.5:0),ny+.13+i*.2,nz+oz+(alongZ?j*.5:0),.24,.13,.34,0x8a8065,0,.04,.06);
  }
 }
}
function buildDistrict(parent){
 const _wr=parent||window.worldRoot||city;window._distParent=_wr;
 if(typeof BlackRainModels!=='undefined'){
  _distBatcher=new BlackRainModels.InstancedBatcher();
  _distBatcher.register('sandbag',BlackRainModels.buildSandbag());
  _distBatcher.register('jersey',BlackRainModels.buildJerseyBarrier());
  _distBatcher.register('barricade',BlackRainModels.buildBarricade(3.5,1.12));
  _distBatcher.register('drum',BlackRainModels.buildBarrelDrum(false));
  _distBatcher.register('drumDent',BlackRainModels.buildBarrelDrum(true));
  _distBatcher.register('drumExp',BlackRainModels.buildBarrelDrum(false,true));
  _distBatcher.register('crate',BlackRainModels.buildAmmoCrate());
  _distBatcher.register('pallet',BlackRainModels.buildPallet());
  _distBatcher.register('wreck',BlackRainModels.buildWreckCar());
  _distBatcher.register('table',BlackRainModels.buildTable());
  _distBatcher.register('chair',BlackRainModels.buildChair());
  _distBatcher.register('bookshelf',BlackRainModels.buildBookshelf());
  _distBatcher.register('sofa',BlackRainModels.buildSofa());
  _distBatcher.register('cot',BlackRainModels.buildCot());
  _distBatcher.register('counter',BlackRainModels.buildKitchenCounter());
  _distBatcher.register('workLamp',BlackRainModels.buildWorkLamp(2.15));
  _distBatcher.register('kiosk',BlackRainModels.buildKiosk());
  _distBatcher.register('beacon',BlackRainModels.buildBeacon());
  _distBatcher.register('crater',BlackRainModels.buildCrater(2.1));
 }else{_distBatcher=null;}
 let _erId=0;
 // === v0.25: TRIMMED CITY (Sector 1: 4 rows x 2 columns, z = -30, -10, 10, 30) ===
 for(let s of [-1,1]){
   for(let i=0;i<4;i++)room(s*10.5,-30+i*20,i+(s+1)*2);
   // Playable enterable side perimeter buildings, 2-5 stories
   const sideFloors=[3,5,2,4,3];
   for(let i=-2;i<=2;i++){
    edgeRoom(s*31.9,i*18,10.0,16.8,s>0?'W':'E',sideFloors[i+2],_erId++);
    for(let j=0;j<2;j++)box('grit',s*ran(42,54),sideFloors[i+2]*1.8,i*18+j*8,ran(4,8),sideFloors[i+2]*3.4,7,0x393d41);
   }
   // South (s=+1, z=+49.5) AND North (s=-1, z=-49.5) perimeter buildings:
   // leave i=0 open on BOTH ends for South & North L-shaped Alley Bases!
   const endFloors=[4,2,5,3,4];
   for(let i=-2;i<=2;i++){
    if(i===0)continue;
    let bx=i*13, bw=12.2, bz=s*49.5, bd=10.0;
    if(abs(i)===1){bw=14.35; bx=i*(4.75+bw*.5);}
    if(abs(i)===2){bd=13.2; bz=s*(44.5+bd*.5);}
    edgeRoom(bx,bz,bw,bd,s>0?'N':'S',endFloors[i+2],_erId++);
   }
 }

 // === SOUTH / LEFT L-SHAPED ALLEY BASE (z in [+44, +70], bent leg x in [-27.5, -4.5], z in [+58, +70]) ===
 box('grit',0,-.24,57.0,9.4,.06,26.2,0x585e62);
 box('grit',-16.0,-.24,64.0,23.4,.06,12.2,0x585e62);
 edgeRoom(10.3,64.6,10.6,13.2,'W',3,_erId++);
 edgeRoom(-16.0,75.6,23.0,10.0,'N',4,_erId++);
 edgeRoom(0.2,75.6,9.0,10.0,'N',3,_erId++);
 edgeRoom(-32.6,64.0,9.2,12.4,'E',4,_erId++);
 block('wall',10.3,57.9,10.6,0.6,13.5,0x666a6d);
 block('red',-10.3,57.9,10.6,0.6,13.5,0x6e6058);
 block('wall',4.9,75.6,0.8,10.0,13.5,0x666a6d);
 block('wall',-27.9,75.6,1.2,10.0,13.5,0x666a6d);
 block('red',-32.6,70.6,9.2,1.0,13.5,0x6e6058);
 block('wall',-32.6,57.5,9.2,1.0,13.5,0x666a6d);
 block('wall',-4.6,75.6,0.6,10.0,13.5,0x666a6d);
 block('wall',-11.0,81.0,46.0,.7,16.5,0x55595c);
 block('wall',-37.6,66.0,.7,32.0,16.5,0x55595c);
 scatter(-2.8,62.5,1.8,8,.45);
 scatter(-9.0,66.5,1.6,8,.45);
 scatter(1.5,52.0,1.4,6,.4);

 // === v0.25: NORTH / RIGHT L-SHAPED ALLEY BASE (z in [-70, -44], bent leg x in [+4.5, +27.5], z in [-70, -58]) ===
 box('grit',0,-.24,-57.0,9.4,.06,26.2,0x585e62);
 box('grit',16.0,-.24,-64.0,23.4,.06,12.2,0x585e62);
 edgeRoom(-10.3,-64.6,10.6,13.2,'E',3,_erId++);
 edgeRoom(16.0,-75.6,23.0,10.0,'S',4,_erId++);
 edgeRoom(-0.2,-75.6,9.0,10.0,'S',3,_erId++);
 edgeRoom(32.6,-64.0,9.2,12.4,'W',4,_erId++);
 block('wall',-10.3,-57.9,10.6,0.6,13.5,0x666a6d);
 block('red',10.3,-57.9,10.6,0.6,13.5,0x6e6058);
 block('wall',-4.9,-75.6,0.8,10.0,13.5,0x666a6d);
 block('wall',27.9,-75.6,1.2,10.0,13.5,0x666a6d);
 block('red',32.6,-70.6,9.2,1.0,13.5,0x6e6058);
 block('wall',32.6,-57.5,9.2,1.0,13.5,0x666a6d);
 block('wall',4.6,-75.6,0.6,10.0,13.5,0x666a6d);
 block('wall',11.0,-81.0,46.0,.7,16.5,0x55595c);
 block('wall',37.6,-66.0,.7,32.0,16.5,0x55595c);
 scatter(2.8,-62.5,1.8,8,.45);
 scatter(9.0,-66.5,1.6,8,.45);
 scatter(-1.5,-52.0,1.4,6,.4);

 // Equip BOTH L-shaped alleys as fortified tactical bases!
 buildAlleyBase(1);
 buildAlleyBase(-1);

 // === SEAL ALL PERIMETER BOUNDARY GAPS, SLITS & CORNERS (zero void visible anywhere!) ===
 for(let s of [-1,1]){
  for(let zm of [-27,-9,9,27])block('red',s*32.1,zm,9.4,1.9,15.4,0x626669);
  block('red',s*34.55,49.5,4.9,11.0,15.4,0x606467);
  block('red',s*34.55,-49.5,4.9,11.0,15.4,0x606467);
  block('wall',s*37.0,0,.7,118.0,16.5,0x55595c);
  block('wall',s*19.5,49.6,1.8,9.4,15.4,0x626669);
  block('wall',s*19.5,-49.6,1.8,9.4,15.4,0x626669);
 }
 block('wall',28.05,58.05,8.1,.7,16.5,0x55595c);
 block('wall',-28.05,58.05,8.1,.7,16.5,0x55595c);
 block('wall',28.05,-58.05,8.1,.7,16.5,0x55595c);
 block('wall',-28.05,-58.05,8.1,.7,16.5,0x55595c);

 // === STREET POLES, CURBS, MANHOLES (trimmed City z in [-44, +44]) ===
 for(let x of streets){
  let prev;
  for(let i=0;i<6;i++){
   let X=x-3.7,Z=-40+16*i,Y=ran(5.1,7.6),head=V(X+ran(-.6,.6),Y,Z);
   line(V(X,.02,Z),head,.16,0x514c42,'rust');line(head.clone().add(V(-.81,-.25,0)),head.clone().add(V(.94,-.25,0)),.11,0x554a3d);
   if(i%2){
    line(head,head.clone().add(V(1.86,0,0)),.082,0x31343a);
    box('rust',head.x+1.71,Y-.09,Z,.68,.081,.21,0x494d50);
   }
   if(prev)for(let j=0;j<3;j++){
    let last=prev.clone().add(V((j-1)*.62,0,0)),sag=ran(1.1,3.4);
    for(let n=1;n<=9;n++){
     let cur=prev.clone().lerp(head,n/9).add(V((j-1)*.62,-sin(PI*n/9)*sag,0));
     line(last,cur,.026,0x222629);last=cur;
    }
   }
   prev=head;
  }
  for(let s of [-1,1])for(let i=-4;i<=4;i++){
    let Z=i*9+ran(-1.6,1.6),X=x+4.05*s;
    // Keep curbs clear of the 2 open sewer breaches
    if((abs(X-2.5)<3.2&&abs(Z+12.0)<5.0)||(abs(X+18.5)<3.2&&abs(Z-18.0)<5.0))continue;
    scatter(X,Z,2.4,18,1.1);box('wall',X,.063,Z,.33,.18,ran(3,7),0x616362,0,.025);
    if(rand()<.48){
     scenery('wall',stone,X-s*.48,.41,Z,1.76,1.32,2.7,0x938778,.24,.18,.5*s);
     solid(X-s*.45,Z,1.23,2.24,.84,0,'vault');
    }
  }
  // Open manhole shafts connecting street to trimmed underground sewer
  for(let z of [-40,0,40]){
   let X=x+2.5,id=vents.length;vents.push({x:X,z});
   box('rust',X,.06,z-.64,1.38,.12,.14,0x3a4044);
   box('rust',X,.06,z+.64,1.38,.12,.14,0x3a4044);
   box('rust',X-.64,.06,z,.14,.12,1.18,0x3a4044);
   box('rust',X+.64,.06,z,.14,.12,1.18,0x3a4044);
   box('dry',X,-.42,z-.58,1.16,.92,.08,0x14181b);
   box('dry',X,-.42,z+.58,1.16,.92,.08,0x14181b);
   box('dry',X-.58,-.42,z,.08,.92,1.16,0x14181b);
   box('dry',X+.58,-.42,z,.08,.92,1.16,0x14181b);
   addPlace('shaft',X,z,id);
  }
 }

 // === v0.25: OPEN ASPHALT COLLAPSES / SINKHOLES STRAIGHT INTO THE SEWER ===
 sewerBreaches.length=0;
 sewerBreaches.push(
  {x:2.5,z:-12.0,hw:1.82,hd:3.65,rampTopZ:-8.35,rampBotZ:-15.45},
  {x:-18.5,z:18.0,hw:1.82,hd:3.65,rampTopZ:21.65,rampBotZ:14.55}
 );
 for(const b of sewerBreaches)buildSewerBreach(b);

 // === v0.25: ARTILLERY SHELL CRATERS ON STREETS ===
 for(let [x,z,r] of [
  [-21,-20,2.2],[0,20,2.4],[21,0,2.1],[-21,32,1.9],[21,20,2.3],
  [0,-28,2.2],[-11,-39,1.9],[11,39,2.0],[21,-34,2.1]
 ])crater(x,z,r);

 // === WRECKS, BARRICADES, JERSEY BARRIERS, DRUMS, PALLETS, KIOSKS & NESTS ===
 wreck(-1.68,28);wreck(1.64,6);wreck(-22,12);wreck(19,-10);wreck(-19,-27);wreck(21,26);wreck(-1.4,-34);
 wreck(-21,-12,.22);wreck(22,-22,-.18);wreck(-2.4,-2,.12);
 for(let [x,z,w] of [
  [1.8,32,3.22],[-2,15,3.51],[.8,-4,3.7],[-2.3,-24,2.9],[-20,30,4.2],
  [23,8,3],[-22,-4,3.5],[19,-27,3.1],[10,0,5],[-12,20,4.4],[-10,-40,3.8],[12,-40,3.6]
 ])barricade(x,z,w);
 // Extra street cover & atmospheric clutter
 for(let [x,z,rot] of [
  [-2.6,37,.15],[2.4,24,-.22],[-19.6,2,.18],[19.5,14,-.14],[-2.5,-19,.24],
  [20.2,-6,.12],[-11.5,40,PI*.5+.1],[11.5,-20,PI*.5-.1]
 ])jerseyBarrier(x,z,rot);
 for(let [x,z] of [
  [-3.2,11],[3.1,22],[-23.2,-14],[23.5,18],[-3.1,-31],[23.2,-14],[-12.5,-20],[12.5,20]
 ])drumCluster(x,z);
 for(let [x,z,rot] of [
  [3.1,16,.2],[-23.4,24,-.15],[23.4,-2,.1],[-2.8,-40,.3],[12.2,40,-.2]
 ])palletStack(x,z,rot);
 for(let [x,z,rot] of [
  [-21.2,4,.35],[1.8,-22,-.4],[21.5,33,.25]
 ])fallenPole(x,z,rot);
 kiosk(-24.2,-22,PI*.5);
 kiosk(24.4,12,-PI*.5);

 for(let [x,z] of [[-10,0],[12,20],[11,-20],[-9,-20]]){
  block('wall',x,z,6.8,1,1.84,0x797772,.79,'crawl');
  for(let s of [-1,1])block('wall',x+s*3,z,.8,1.25,.79,0x625b52);
 }
 nest(-.6,-19);nest(22,17);
 // Beacons 1 & 2 in City streets, Beacon 3 inside fortified North L-Alley Base!
 beacon(-21,8,0);beacon(22,-18,1);beacon(19.5,-64.0,2);
 bonfire(-3.35,34.2,0);for(let x of [-18.5,3.7,17.5])bonfire(x,-29,0);
 for(let i=0;i<50;i++)scatter(ran(-25,25),ran(-44,41),1.65,12,.38);
 bake(_wr);
 if(_distBatcher){_distBatcher.build(_wr);_distBatcher=null;}
}
function buildTunnels(){
 // v0.25: Trimmed unified sewer under City (z = +44 down to -44) with open ceiling cutouts & walkable rubble ramps at sewerBreaches!
 box('grit',0,-.09,0,60,.18,92,0x54585e);
 // Build sewer ceiling in strips/cells, leaving open holes directly above every sewerBreach!
 const cx0=-30,cx1=30,cz0=-46,cz1=46,cxs=[-30,-20.5,-16.5,0.5,4.5,30],czs=[-46,-15.8,-8.2,14.2,21.8,46];
 for(let ix=0;ix<cxs.length-1;ix++){
  for(let iz=0;iz<czs.length-1;iz++){
   const mx=(cxs[ix]+cxs[ix+1])*.5,mz=(czs[iz]+czs[iz+1])*.5;
   const cw=cxs[ix+1]-cxs[ix],cd=czs[iz+1]-czs[iz];
   let isHole=false;
   for(const b of sewerBreaches){
    if(abs(mx-b.x)<b.hw+.25&&abs(mz-b.z)<b.hd+.25){isHole=true;break;}
   }
   if(!isHole)box('grit',mx,2.64,mz,cw+.04,.19,cd+.04,0x38373a);
  }
 }
 // Walkable/crawlable sloped rubble ramps rising from sewer floor (y=0) straight up to street level (y=-SEWER_Y=3.4)
 for(const b of sewerBreaches){
  const steps=14, span=abs(b.rampBotZ-b.rampTopZ), stepLen=span/steps;
  for(let k=0;k<steps;k++){
   const u=(k+.5)/steps; // 0 = street top (y=3.4), 1 = sewer floor (y=0)
   const rz=mix(b.rampTopZ,b.rampBotZ,u);
   const h=max(.16,(-SEWER_Y)*(1-u));
   box('grit',b.x,h*.5,rz,b.hw*1.92,h,stepLen+.12,k%2?0x585550:0x4b4c4d);
   // Broken rubble chunks along both sides of the collapsed ramp
   for(let s of [-1,1]){
    scenery('grit',stone,b.x+s*(b.hw*.82),h+.10,rz,.48,.34,.52,0x6e6961,ran(-.3,.3),ran(0,3),ran(-.3,.3));
   }
  }
  // Tilted collapsed asphalt slab lying on the rubble slope
  const tilt=atan2(-SEWER_Y,b.rampBotZ-b.rampTopZ);
  box('wall',b.x,(-SEWER_Y)*.48,b.z,b.hw*1.65,.18,span*.92,0x43484c,tilt,0,0);
  scatter(b.x,b.rampBotZ,2.0,14,.42);
 }
 // Partition blocks between the 3 sewer corridors (x = -18.5, +2.5, +23.5) with cross-tunnels at z = +40, 0, -40
 for(let x of [-24.5,-8,13,28]){
  for(let z of [20,-20]){
   block('red',x,z,x===28?5:x===-24.5?8:17,34,2.61,0x665952,0,'wall',1);
  }
 }
 block('wall',0,42.2,60,.45,2.58,0x46505a,0,'wall',1);
 block('wall',0,-42.2,60,.45,2.58,0x46505a,0,'wall',1);
 for(let x of [-20.65,25.65])block('wall',x,0,.35,88,2.6,0x35393d,0,'wall',1);
 for(let v of vents){
   let {x,z}=v;
   for(let s of [-1,1])pole('rust',x+s*.36,1.72,z-.38,.042,3.44,0x949080);
   for(let i=0;i<11;i++)box('rust',x,.28+i*.295,z-.38,.72,.044,.048,0xbdb8a6);
   addPlace('ladder',x,z,vents.indexOf(v),1);
 }
 for(let x of [-18.5,2.5,23.5]){
  for(let z=-35;z<=35;z+=15){
   if(sewerBreaches.some(b=>abs(x-b.x)<2.2&&abs(z-b.z)<4.5))continue;
   box('rust',x,2.35,z,4,.13,.15,0x474641);
   scatter(x+1.65,z,1.32,10,.38);
  }
  for(let dx of [-1.62,-1.27])pole('rust',x+dx,2.27,0,.127,84,0xaa8361,PI/2);
 }
 bake(cellar,.76);
}
