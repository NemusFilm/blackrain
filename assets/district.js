const streets=[-21,0,21],roads=['ЗАВОДСКАЯ','ПРОСПЕКТ МИРА','ВОКЗАЛЬНАЯ'],vents=[],nests=[];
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
     part(u,y+.48,step*.72,.11,.67,'grit',0x999d9e);
     if((a+i)%3===0)part(u,y+.07,step,.14,.56,'wall',0x8d8e8b);
     continue
    }
    part(u,y+.43,step,.86,.41);part(u,y+2.7,step,.5,.41);
    const edge=.24*step;
    part(u-step*.38,y+1.655,edge,1.59,.41);part(u+step*.38,y+1.655,edge,1.59,.41);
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
function cache(x,z,id){
 let b=addPlace('loot',x,z,id);b.obj=group(window._distParent||city,x,.29,z);
 let m=new T.Mesh(unit,new T.MeshPhongMaterial({color:0x897a4d,map:tex('Metal039')}));
 m.scale.set(.66,.49,.52);b.obj.add(m);
 for(let i of [-.2,.2]){m=new T.Mesh(unit,new T.MeshBasicMaterial({color:0xdeb96b}));m.scale.set(.064,.51,.54);m.position.x=i;b.obj.add(m)}
 
}
function beacon(x,z,id){
 let b=addPlace('beacon',x,z,id);
 pole('rust',x,1.32,z,.062,2.6,0x4f565b);box('rust',x,.74,z,.64,.9,.49,0x686b62);
 for(let a of [-1,1])line(V(x,.9,z),V(x+.66*a,.03,z+.44*a),.061,0x353839);
 for(let k=0;k<3;k++)box('dry',x,1.92+k*.2,z,.7-k*.14,.041,.053,0x302d2c);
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
 for(let row=0;row<3;row++)for(let n=0;n<4;n++){
  scenery('grit',ball,x+(n-1.5)*.86+(row%2)*.17,y+.15+.265*row,z+.85,.55,.2,.33,0xaca183,.04,ran(-.1,.1),.07);
 }
 solid(x,z+.85,3.7,.64,y+.84,y,'vault');
 if(!sniper){pole('rust',x,.54,z+.56,.065,1.08,0x191f21);box('rust',x,1.08,z+.82,.22,.24,1,0x1c221f);pole('dry',x,1.12,z+1.65,.06,.87,0x212529,PI/2)}
 nests.push({x,z,y,kind:sniper?'sniper':'mg'});
}
function wreck(x,z,angle=0){
 const c=pick([0x584334,0x515552,0x704635,0x404245]);
 box('rust',x,.55,z,1.93,.62,4.3,c,.049,angle,.052);
 for(let side of [-1,1]){
  for(let d of [-1.08,.004,.98])box('rust',x+side*.948,.594,z+d,.052,.536,.964,0x514940,.03,0,.04);
  box('dry',x+side*.96,.45,z,.021,.06,3.9,0x191717);
  box('dry',x+side*.839,1.085,z-.24,.073,.534,.115,0x232123,.17);
  box('rust',x+side*.984,.858,z+.65,.16,.092,.16,0x333232,.08);
  box('rust',x+side*.91,.66,z+2.09,.16,.5,.19,c,.035)
 }
 box('dry',x,.636,z+2.182,.99,.253,.068,0x1d1b19);
 for(let y=.54;y<.77;y+=.037)box('dry',x,y,z+2.224,.938,.015,.023,0x655952);
 box('rust',x+.02,.87,z+1.681,1.85,.09,1.07,0x654b36,-.065,-.063,.063);
 box('dry',x,.325,z+2.302,.52,.15,.026,0x847b69);
 for(let i=0;i<16;i++)line(V(x-1+.13*i,.381+cos(i)*.2,z+2.28),V(x-.76+.12*i,.41+sin(i)*.2,z+2.28),.018,0x373731);
 for(let j of [-1,1]){rodDetail(j)}
 function rodDetail(s){
  for(let i=0;i<5;i++)box('dry',x+.69*s+.066*sin(i),.67+cos(i)*.07,z+2.233,.066,.054,.05,0x18191b);
  for(let i of [-1,1])box('dry',x+i*.61,1.012,z+1.08,.65,.031,.038,0x272321,.12,0,.22*i)
 }
 box('rust',x,1.34,z-.23,1.73,.11,2.25,c,.06,angle,.09);
 for(let i of [-1,1])for(let j of [-1,1]){
  pole('dry',x+.89*i,.37,z+1.47*j,.418,.25,0x1b1e20,0,0,PI/2);
  pole('rust',x+1.03*i,.37,z+1.47*j,.26,.045,0x63594e,0,0,PI/2);
  box('rust',x+i*.79,1.071,z-.2+1.17*j,.085,.71,.1,c,-j*.39,angle,i*.05);
  box('wall',x+.71*i,.7,z+j*2.2,.36,.19,.04,0xb99478);
 }
 for(let i of [-1,1]){
  box('rust',x,.41,z+i*2.24,1.96,.17,.11,0x353537);
  box('grit',x+.38*i,1,z-.47,.65,.59,.2,0x302929,-.1);
 }
 solid(x,z,2.1,4.6,1.42,0,'vault',0,'metal');scatter(x,z,3.4,24,.6);
 decal(window._distParent||city,x,.032,z,4.6,7.8);if(rand()<.64)bonfire(x+.55,z+1.5,1)
}
function bonfire(x,z,y){
 const prev=seed;source(x,y||.83,z,y?'car':'drum');seed=prev;
 for(let i=0;i<45;i++)rand()
}
function barricade(x,z,w,h=1.12){
 block('wall',x,z,w,.68,h,0x8b8e8c,0,'vault');
 box('grit',x,.13,z,w+.14,.26,.96,0x717476);
 for(let k=0;k<2;k++){
  let X=x+(k===1?1:-1)*w*.32;
  box('dry',X,h+.034,z,.18,.022,.03,0x42352a);
  for(let s of [-1,1])box('dry',X+s*.086,h,z,.022,.1,.033,0x493831)
 }
 scenery('ruin',unit,x,h*.53,z,w*.995,h*.91,.69,0xb1b5bb,0,0,0,[3,.47,.02,.45,.145]);
 for(let i=-w*.4;i<=w*.4;i+=.65)box('dry',x+i,h*.67,z+.354,.25,.38,.02,0x342f29,0,0,-.36);
 scatter(x,z,2.4,14,.57);decal(window._distParent||city,x,.028,z,w*1.8,2.7)
}

function addFurniture(X,Z,y,rot){
 // Baked static furniture props (table, chairs, wardrobe, shelf, crates) — 0 extra draw calls
 box('wood',X,y+.74,Z,1.28,.06,.74,0x5f4d3b,0,rot);
 for(let sx of [-.56,.56])for(let sz of [-.30,.30])box('wood',X+sx,y+.37,Z+sz,.06,.74,.06,0x4a3b2c,0,rot);
 solid(X,Z,1.28,.74,y+.78,y,'vault',0,'wood');
 box('wood',X+.86,y+.44,Z,.44,.06,.44,0x564636,0,rot+.25);
 box('wood',X+.86,y+.22,Z,.38,.44,.38,0x45372a,0,rot+.25);
 box('wood',X+.86,y+.72,Z-.19,.44,.52,.05,0x504032,0,rot+.25);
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
  // Solid concrete staircase all the way down to y0 (zero floating gap!) + under-stair collision blocks
  for(let k=0;k<steps;k++){
   const t=(k+.5)/steps;
   const along=mix(st.a0,st.a1,t), h=mix(y0,y1,(k+1)/steps);
   const stepH=max(.18, h-y0);
   const X=st.axis==='x'?along:st.x, Z=st.axis==='z'?along:st.z;
   const sw=st.axis==='x'?stepLen+.03:wid, sd=st.axis==='z'?stepLen+.03:wid;
   box('grit',X,y0+stepH*.5,Z,sw,stepH,sd,0xa2a6a6);
   // Solid under-stair support collider on upper steps so player CANNOT crawl underneath
   if(k>=3){
    solid(X,Z,sw-.04,sd-.04,h-.36,y0,'stair');
   }
  }
  // Side stringer curbs framing the concrete staircase
  for(const s of [-1,1]){
   const midA=(st.a0+st.a1)*.5;
   const X=st.axis==='x'?midA:st.x+s*(wid*.5+.04);
   const Z=st.axis==='x'?st.z+s*(wid*.5+.04):midA;
   box('grit',X,y0+(y1-y0)*.5,Z,st.axis==='x'?span+.06:.08,y1-y0,st.axis==='x'?.08:span+.06,0x6e7275);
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
  const ix0=cx-w*.5+.25, ix1=cx+w*.5-.25, iz0=cz-d*.5+.25, iz1=cz+d*.5-.25;
  const cell=0.7;
  const xs=[],zs=[];
  for(let x=ix0;x<ix1-.01;x+=cell)xs.push(x);
  for(let z=iz0;z<iz1-.01;z+=cell)zs.push(z);
  const nx=xs.length,nz=zs.length;
  const occ=new Uint8Array(nx*nz);
  for(let a=0;a<nx;a++)for(let b=0;b<nz;b++){
   const cw=min(cell,ix1-xs[a]), cd=min(cell,iz1-zs[b]), mx=xs[a]+cw*.5, mz=zs[b]+cd*.5;
   let hole=false;
   for(const st of holes){
    const along=st.axis==='x'?mx:mz, across=st.axis==='x'?mz:mx, ac=st.axis==='x'?st.z:st.x;
    const dir=st.a1>=st.a0?1:-1, span=abs(st.a1-st.a0);
    // Cut ONLY over lower 78% of stair run so top step connects directly to solid upper floor!
    const hA0=min(st.a0, st.a0+dir*span*.78), hA1=max(st.a0, st.a0+dir*span*.78);
    if(abs(across-ac)<st.halfW+.12 && along>hA0-.15 && along<hA1+.05){hole=true;break;}
   }
   occ[a*nz+b]=hole?0:1;
  }
  const used=new Uint8Array(nx*nz);
  for(let a=0;a<nx;a++)for(let b=0;b<nz;b++){
   if(!occ[a*nz+b]||used[a*nz+b])continue;
   let b1=b; while(b1+1<nz&&occ[a*nz+b1+1]&&!used[a*nz+b1+1])b1++;
   let a1=a;
   outer: while(a1+1<nx){
    for(let q=b;q<=b1;q++)if(!occ[(a1+1)*nz+q]||used[(a1+1)*nz+q])break outer;
    a1++;
   }
   for(let u=a;u<=a1;u++)for(let q=b;q<=b1;q++)used[u*nz+q]=1;
   const x0=xs[a], x1=min(xs[a1]+cell,ix1), z0=zs[b], z1=min(zs[b1]+cell,iz1);
   const cw=x1-x0, cd=z1-z0, mx=(x0+x1)*.5, mz=(z0+z1)*.5;
   box('grit',mx,fy-.08,mz,cw+.02,.16,cd+.02,0x6d7376);
   solid(mx,mz,cw+.02,cd+.02,fy,fy-.16,'floor');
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
 // Upper-floor nest: sniper or MG on a floor 2..floors overlooking the street
 const nf=2+((id*7)%max(1,floors-1));
 const ny=(min(nf,floors)-1)*EDGE_FH;
 let nx=cx,nz=cz,bearing=0;
 if(sideDir==='W'){nx=cx-w*.5+1.3;bearing=-PI/2;}
 else if(sideDir==='E'){nx=cx+w*.5-1.3;bearing=PI/2;}
 else if(sideDir==='S'){nz=cz+d*.5-1.3;bearing=0;}
 else {nz=cz-d*.5+1.3;bearing=PI;}
 if(sideDir==='W'||sideDir==='E') nz=cz+d*.28; else nx=cx+w*.28;
 const kind=(id%2)?'mg':'sniper';
 nests.push({kind,x:nx,y:ny,z:nz,bearing,inBuilding:true});
 for(let i=0;i<3;i++)for(let j=-1;j<=1;j++){
  const ox=(sideDir==='W'?-.5:sideDir==='E'?.5:0), oz=(sideDir==='S'?.5:sideDir==='N'?-.5:0);
  scenery('grit',ball,nx+ox+(sideDir==='S'||sideDir==='N'?j*.5:0),ny+.13+i*.2,nz+oz+(alongZ?j*.5:0),.24,.13,.34,0x8a8065,0,.04,.06);
 }
}
function buildDistrict(parent){
 const _wr=parent||window.worldRoot||city;window._distParent=_wr;
 let _erId=0;
 // === SECTOR 1: 4 rows x 2 columns (z = -30, -10, 10, 30) ===
 for(let s of [-1,1]){
   for(let i=0;i<4;i++)room(s*10.5,-30+i*20,i+(s+1)*2);
   // Playable enterable side perimeter buildings (Sector 1), 2-5 stories
   const sideFloors=[3,5,2,4,3];
   for(let i=-2;i<=2;i++){
    edgeRoom(s*31.9,i*18,10.0,16.8,s>0?'W':'E',sideFloors[i+2],_erId++);
    for(let j=0;j<2;j++)box('grit',s*ran(42,54),sideFloors[i+2]*1.8,i*18+j*8,ran(4,8),sideFloors[i+2]*3.4,7,0x393d41);
   }
   // South perimeter buildings (z = +49.5): leave i=0 open for Left-Center L-shaped Alley!
   // North boundary between Sector 1 & Sector 2 (z = -49): solid divider walls except center passage x in [-4.5,+4.5]
   const endFloors=[4,2,5,3,4];
   for(let i=-2;i<=2;i++){
    if(s===1&&i===0)continue; // Open for L-shaped alley at (0, +44..+58)
    if(s===-1&&i===0)continue; // Open for Right-Center short passage at (0, -44..-54)
    if(s===1){
     // v0.23 fix: extend to the L-alley edges: inner ones (i=+-1) widen toward the straight leg,
     // outer ones (i=+-2) deepen north to the bent leg.
     let bx=i*13, bw=12.2, bz=49.5, bd=10.0;
     if(abs(i)===1){bw=14.35; bx=i*(4.75+bw*.5);}
     if(abs(i)===2){bd=13.2; bz=44.5+bd*.5;}
     edgeRoom(bx,bz,bw,bd,'N',endFloors[i+2],_erId++);
    }else{
     // Divider buildings flanking the right-center short passage (enterable from Sector 1 side!)
     edgeRoom(i*13,-49.0,12.2,9.2,'S',endFloors[i+2],_erId++);
    }
   }
 }

 // === LEFT-CENTER L-SHAPED ALLEY (Г-образный переулок: Start, Evacuation, Clone Spawn) ===
 // v0.22 hotfix: deeper L — straight leg runs z in [+44, +70], bent leg runs x in [-27.5, -4.5], z in [+58, +70].
 // Ethan & clones spawn deep in the bent leg (around the corner), hidden from the street.
 box('grit',0,-.24,57.0,9.4,.06,26.2,0x585e62);
 box('grit',-16.0,-.24,64.0,23.4,.06,12.2,0x585e62);
 // v0.23: ruined multi-story perimeter buildings frame the deepened L-alley (replacing bare walls).
 // East side of the straight leg (facade faces west into the alley)
 // v0.23 fix: lower straight-leg sides and south side of the bent leg are formed by the
 // south perimeter buildings (x=+-13, +-26, z=49.5); extra buildings there overlapped them
 // and blocked their stairs. Those existing buildings are extended to the alley edges.
 edgeRoom(10.3,64.6,10.6,13.2,'W',3,_erId++);
 // Back (north) side of the L-alley (facade faces south into the alley)
 edgeRoom(-16.0,75.6,23.0,10.0,'N',4,_erId++);
 edgeRoom(0.2,75.6,9.0,10.0,'N',3,_erId++);
 // West cap of the bent leg (facade faces east into the alley)
 edgeRoom(-32.6,64.0,9.2,12.4,'E',4,_erId++);
 // Seal gaps between the alley buildings so no void is visible
 block('wall',10.3,57.9,10.6,0.6,13.5,0x666a6d);
 block('red',-10.3,57.9,10.6,0.6,13.5,0x6e6058);
 block('wall',4.9,75.6,0.8,10.0,13.5,0x666a6d);
 block('wall',-27.9,75.6,1.2,10.0,13.5,0x666a6d);
 block('red',-32.6,70.6,9.2,1.0,13.5,0x6e6058);
 block('wall',-32.6,57.5,9.2,1.0,13.5,0x666a6d);
 // v0.23 fix: removed seal that stood inside the deepened south-west building
 block('wall',-4.6,75.6,0.6,10.0,13.5,0x666a6d);
 // Outer backing walls behind the new alley buildings
 block('wall',-11.0,81.0,46.0,.7,16.5,0x55595c);
 block('wall',-37.6,66.0,.7,32.0,16.5,0x55595c);
 // Cover props inside L-alley (sandbags/crates)
 scatter(-2.8,62.5,1.8,8,.45);
 scatter(-9.0,66.5,1.6,8,.45);
 scatter(1.5,52.0,1.4,6,.4);

 // === RIGHT-CENTER DIRECT SHORT PASSAGE (x in [-4.5, +4.5], z in [-54, -44]) ===
 box('grit',0,-.24,-49.0,9.4,.06,10.8,0x555b5f);
 block('wall',-4.75,-49.0,.5,10.4,6.4,0x73787c);
 block('wall',4.75,-49.0,.5,10.4,6.4,0x73787c);
 // Overhead concrete arch/bridge framing the passage
 box('grit',0,5.2,-49.0,9.6,.65,4.2,0x5b6064);

 // === SECTOR 2: Expanded 2x to the right + 2 more rows = 6 rows (z = -68, -88, -108, -128, -148, -168) ===
 let _s2RoomId=8;
 const s2Rows=[-68,-88,-108,-128,-148,-168];
 for(let s of [-1,1]){
  for(let ri=0;ri<s2Rows.length;ri++){
   room(s*10.5,s2Rows[ri],_s2RoomId++);
  }
  // Playable enterable side perimeter buildings along Sector 2 (2 to 5 stories)
  const s2SideFloors=[4,2,5,3,5,2,4];
  for(let ri=0;ri<7;ri++){
   const cz=-64-ri*18;
   edgeRoom(s*31.9,cz,10.0,16.8,s>0?'W':'E',s2SideFloors[ri],_erId++);
  }
 }
 // Far-right (North end of Sector 2) playable enterable perimeter buildings at z = -183
 const farFloors=[3,5,4,2,5];
 for(let i=-2;i<=2;i++){
  edgeRoom(i*13,-183.0,12.2,10.0,'S',farFloors[i+2],_erId++);
 }
 // === v0.20: SEAL ALL PERIMETER BOUNDARY GAPS, SLITS & CORNERS (zero void visible anywhere!) ===
 for(let s of [-1,1]){
  // Inter-building masonry filler piers along West & East Sector 1 perimeter (between cz = -36,-18,0,18,36)
  for(let zm of [-27,-9,9,27])block('red',s*32.1,zm,9.4,1.9,15.4,0x626669);
  // Inter-building masonry filler piers along West & East Sector 2 perimeter (between cz = -64..-172)
  for(let zm of [-73,-91,-109,-127,-145,-163])block('wall',s*32.1,zm,9.4,1.9,15.4,0x616568);
  // Seal gap between Sector 1 (z=-44.4) and Sector 2 (z=-55.6) along West & East perimeter
  // v0.23 fix: corner seals stay outside the corner buildings' outer wall (|x|>=32.1) so they no longer fill the stair side.
  block('wall',s*34.55,-50.0,4.9,12.4,15.4,0x64686b);
  // Seal all 4 outer corners (SW, SE, NW, NE) solid
  block('red',s*34.55,49.5,4.9,11.0,15.4,0x606467);
  block('wall',s*34.55,-183.0,4.9,11.0,15.4,0x606467);
  // Continuous full-height solid outer backing wall along entire West & East map edge
  block('wall',s*37.0,-66.5,.7,244.0,16.5,0x55595c);
  // Inter-building slits along South (z=+49.5) and Divider (z=-49.0)
  block('wall',s*19.5,49.6,1.8,9.4,15.4,0x626669);
  block('wall',s*19.5,-49.0,1.8,9.4,15.4,0x626669);
  // Seal gaps between Divider buildings (x=±6.9) and central passage walls (x=±4.75)
  block('wall',s*5.85,-49.0,2.7,9.8,15.4,0x666a6d);
 }
 // Seal gaps between South perimeter buildings (x=±6.9) and L-alley walls (x=±4.75)
 // v0.23 fix: gap seals removed; widened south buildings now reach the L-alley edges.
 // Inter-building slits along North (far-right) Sector 2 perimeter (z=-183)
 for(let xm of [-19.5,-6.5,6.5,19.5])block('red',xm,-183.1,1.8,9.4,15.4,0x626669);
 // Continuous full-height solid North & South outer backing walls
 block('wall',0,-188.1,74.8,.7,16.5,0x55595c);
 // v0.23 fix: backing walls moved behind the deepened outer south buildings (north edge z=57.7)
 block('wall',28.05,58.05,8.1,.7,16.5,0x55595c);
 block('wall',-28.05,58.05,8.1,.7,16.5,0x55595c);
 // Ground asphalt slab underneath Sector 2 (so Sector 2 streets are solid wet dark asphalt even beyond mudGrid)
 for(let [za,zb] of [[-54,-79.3],[-80.7,-119.3],[-120.7,-159.3],[-160.7,-184]])box('grit',0,-.24,(za+zb)*.5,56,.08,abs(zb-za),0x495056);

 // === STREET POLES, CURBS, MANHOLES (Sector 1 & Sector 2) ===
 for(let x of streets){
  let prev;
  for(let i=0;i<15;i++){
   let X=x-3.7,Z=-184+16*i,Y=ran(5.1,7.6),head=V(X+ran(-.6,.6),Y,Z);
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
  for(let s of [-1,1])for(let i=-19;i<=4;i++){
    let Z=i*9+ran(-2,2),X=x+4.05*s;
    scatter(X,Z,2.66,22,1.25);box('wall',X,.063,Z,.33,.18,ran(3,8),0x616362,0,.025);
    if(rand()<.48){
     scenery('wall',stone,X-s*.48,.41,Z,1.76,1.32,2.7,0x938778,.24,.18,.5*s);
     solid(X-s*.45,Z,1.23,2.24,.84,0,'vault');
    }
  }
  // Open manhole shafts connecting street to unified underground sewer (Sector 1 + Sector 2!)
  for(let z of [-160,-120,-80,-40,0,40]){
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

 // Wrecks, barricades, nests across Sector 1 & Sector 2
 wreck(-1.68,28);wreck(1.64,6);wreck(-22,14);wreck(19,-10);wreck(-19,-27);wreck(21,26);wreck(-1,-34);
 wreck(1.5,-78);wreck(-20,-98);wreck(20,-118);wreck(-1.2,-142);wreck(19,-158);
 wreck(-2.2,-62);wreck(21,-86);wreck(-21,-124);wreck(2.4,-128);wreck(-19,-160);wreck(20,-172);wreck(-1.8,-170);
 for(let [x,z,w] of [[1.8,32,3.22],[-2,15,3.51],[.8,-7,3.7],[-2.3,-24,2.9],[-20,30,4.5],[23,8,3],[-22,-4,3.5],[19,-27,3.1],[10,0,5],[-12,20,4.4],[-2,-62,3.4],[2,-96,3.6],[-21,-112,3.8],[21,-136,3.6],[0,-156,3.8],[20,-70,3.4],[-21,-84,3.6],[1.2,-116,3.2],[-20,-140,3.5],[21,-166,3.4],[-2,-176,3.2]])barricade(x,z,w);
 for(let [x,z] of [[-10,0],[12,20],[11,-20],[-9,-20],[-10,-88],[10,-128]]){
  block('wall',x,z,6.8,1,1.84,0x797772,.79,'crawl');
  for(let s of [-1,1])block('wall',x+s*3,z,.8,1.25,.79,0x625b52);
 }
 nest(-.1,-17);nest(22,17);nest(.2,-108);nest(-21,-148);
 // v0.20: Beacon 1 moved OUT of the starting L-alley onto Заводская street in Sector 1 (-21, 8)!
 beacon(-21,8,0);beacon(22,-18,1);beacon(.1,-128,2);
 bonfire(-3.35,34.2,0);for(let x of [-18.5,3.7,17.5])bonfire(x,-29,0);
 bonfire(-2.5,-74,0);bonfire(18.5,-132,0);
 for(let i=0;i<50;i++)scatter(ran(-25,25),ran(-46,41),1.65,12,.38);
 for(let i=0;i<80;i++)scatter(ran(-25,25),ran(-178,-50),1.65,12,.38);
 bake(_wr);
}
function buildTunnels(){
 // Extended unified sewer running continuously under BOTH Sector 1 & Sector 2 (z = +44 down to -178)
 box('grit',0,-.09,-67,60,.18,226,0x54585e);
 box('grit',0,2.64,-67,60,.19,226,0x38373a);
 // Partition blocks between the 3 sewer corridors (x = -18.5, +2.5, +23.5) with cross-tunnels every 40m
 for(let x of [-24.5,-8,13,28]){
  for(let z of [20,-20,-60,-100,-140]){
   block('red',x,z,x===28?5:x===-24.5?8:17,34,2.61,0x665952,0,'wall',1);
  }
 }
 block('wall',0,42.2,60,.45,2.58,0x46505a,0,'wall',1);
 block('wall',0,-176.2,60,.45,2.58,0x46505a,0,'wall',1);
 for(let x of [-20.65,25.65])block('wall',x,-67,.35,220,2.6,0x35393d,0,'wall',1);
 for(let v of vents){
   let {x,z}=v;
   // Continuous 3.45m vertical ladder running from sewer floor straight up into the city manhole!
   for(let s of [-1,1])pole('rust',x+s*.36,1.72,z-.38,.042,3.44,0x949080);
   for(let i=0;i<11;i++)box('rust',x,.28+i*.295,z-.38,.72,.044,.048,0xbdb8a6);
   addPlace('ladder',x,z,vents.indexOf(v),1);
 }
 for(let x of [-18.5,2.5,23.5]){
  for(let z=-165;z<=35;z+=15){
   box('rust',x,2.35,z,4,.13,.15,0x474641);
   scatter(x+1.65,z,1.32,10,.38);
  }
  for(let dx of [-1.62,-1.27])pole('rust',x+dx,2.27,-67,.127,218,0xaa8361,PI/2);
 }
 bake(cellar,.76);
}
