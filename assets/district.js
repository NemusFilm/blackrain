const streets=[-21,0,21],roads=['ЗАВОДСКАЯ','ПРОСПЕКТ МИРА','ВОКЗАЛЬНАЯ'],vents=[],nests=[];
function insideRoom(x,z){
 return abs(abs(x)-10.5)<5.96&&abs(z)<37&&abs(abs(z)%20-10)<6.96;
}
function streetName(x){
 return roads[x< -10.5?0:x>10.5?2:1]
}
function lantern(parent,x,y,z,col=0xff9b49,size=3){
 let o=sprite(parent,x,y,z,size,col);lights.push(o);return o
}
function sign(parent,x,y,z,text,angle=0,w=2.6,h=.59,ink='#ede2c8',bg='#153347'){
 const map=canvasTex(512,112,(c,W,H)=>{
  c.fillStyle=bg;c.fillRect(0,0,W,H);c.strokeStyle=ink;c.lineWidth=4;c.strokeRect(9,9,W-18,H-18);
  c.fillStyle=ink;c.font='bold 61px sans-serif';c.textAlign='center';c.fillText(text,256,79,450);
  for(let j=0;j<800;j++){c.fillStyle='rgba(5,13,20,'+rand()*.6+')';c.fillRect(ran(0,512),ran(0,112),ran(1,6),ran(1,8))}
 });
 let a=new T.Mesh(quad,new T.MeshBasicMaterial({map}));a.scale.set(w,h,1);a.position.set(x,y,z);a.rotation.y=angle;parent.add(a)
}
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
 let t=id%3?'wall':'red',c=pick([0xa6a8a5,0x858e91,0x909497,0x9d9993]),floors=pick([2,3,4,5]);
 rooms.push({x,z,id});box('grit',x,.02,z,12,.08,14,0x777e81);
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
 pole('rust',X+.83,.43,Z,.25,.82,0x373632);pole('shine',X+.83,.87,Z,.214,.04,0xff9b4b);
 lantern(city,X+.83,1.03,Z,0xff9844,3);
 box('rust',X+.83,1.86,Z-.15,.09,2.16,.11,0x473633);
 sign(city,X,1.85,Z-1.01,'УКРЫТИЕ',0,1.45,.32);
 apartments(x,z,id);
 if([0,3,4,7].includes(id))cache(x-2,z+2.4,id)
}
function cache(x,z,id){
 let b=addPlace('loot',x,z,id);b.obj=group(city,x,.29,z);
 let m=new T.Mesh(unit,new T.MeshPhongMaterial({color:0x897a4d,map:tex('Metal039')}));
 m.scale.set(.66,.49,.52);b.obj.add(m);
 for(let i of [-.2,.2]){m=new T.Mesh(unit,new T.MeshBasicMaterial({color:0xdeb96b}));m.scale.set(.064,.51,.54);m.position.x=i;b.obj.add(m)}
 let a=sprite(b.obj,0,.38,0,1.1,0xffcd77,.7)
}
function beacon(x,z,id){
 let b=addPlace('beacon',x,z,id);
 pole('rust',x,1.32,z,.062,2.6,0x4f565b);box('rust',x,.74,z,.64,.9,.49,0x686b62);
 for(let a of [-1,1])line(V(x,.9,z),V(x+.66*a,.03,z+.44*a),.061,0x353839);
 for(let k=0;k<3;k++)box('dry',x,1.92+k*.2,z,.7-k*.14,.041,.053,0x302d2c);
 b.lamp=lantern(city,x,2.6,z,0xff9139,4);b.lamp.userData.glint=true;
 b.core=new T.Mesh(new T.SphereGeometry(.122,10,8),new T.MeshBasicMaterial({color:0xffaa54}));b.core.position.set(x,2.6,z);city.add(b.core);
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
 decal(city,x,.032,z,4.6,7.8);if(rand()<.64)bonfire(x+.55,z+1.5,1)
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
 scatter(x,z,2.4,14,.57);decal(city,x,.028,z,w*1.8,2.7)
}
function buildDistrict(){
 for(let s of [-1,1]){
   for(let i=0;i<4;i++)room(s*10.5,-30+i*20,i+(s+1)*2);
   for(let i=-2;i<=2;i++){
    const h=ran(10,27);
    facade(s*26.9,i*18,-s*PI*.5,18,Math.round(h/3),rand()<.5?'red':'wall',0x89898b,false);
    box('grit',s*33,h*.47,i*18,11,h*.96,17.8,0x565e60);
    for(let j=0;j<3;j++)box('grit',s*ran(34,48),h*.5,i*18+j*7,ran(3,9),h*ran(.8,1.8),7,0x393d41)
   }
   for(let i=-2;i<=2;i++){
    facade(i*13,s*44.5,s<0?0:PI,13,pick([3,4,7,9]),'wall',0x93908b,false);
    box('grit',i*13,6,s*51,13,12,10,0x434549)
   }
 }
 for(let x of streets){
  let prev;
  for(let i=0;i<6;i++){
   let X=x-3.7,Z=-40+16*i,Y=ran(5.1,7.6),head=V(X+ran(-.6,.6),Y,Z);
   line(V(X,.02,Z),head,.16,0x514c42,'rust');line(head.clone().add(V(-.81,-.25,0)),head.clone().add(V(.94,-.25,0)),.11,0x554a3d);
   if(i%2){
    line(head,head.clone().add(V(1.86,0,0)),.082,0x31343a);
    box('shine',head.x+1.71,Y-.09,Z,.68,.081,.21,0xffda93);
    lantern(city,head.x+1.71,Y-.25,Z,0xffb259,4)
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
    let Z=i*9+ran(-2,2),X=x+4.05*s;
    scatter(X,Z,2.66,30,1.38);box('wall',X,.063,Z,.33,.18,ran(3,8),0x616362,0,.025);
    if(rand()<.54){
     scenery('wall',stone,X-s*.48,.41,Z,1.76,1.32,2.7,0x938778,.24,.18,.5*s);
     for(let b=0;b<13;b++)scenery('grit',stone,X-s*(.54+.82*sin(b)),.18+(b%4)*.085,Z+1.67*cos(b),.83,.49,.77,0xa7998a,b,s*.4,b*.4);
     solid(X-s*.45,Z,1.23,2.24,.84,0,'vault');
     for(let k=0;k<4;k++)box('dry',X+ran(-.5,.5),.95,Z+ran(-1,1),.032,1.62,.035,0x4e3b2f,.55,.01,ran(-.8,.8))
    }
  }
  for(let z of [-40,0,40]){
   let X=x+2.5,id=vents.length;vents.push({x:X,z});
   pole('rust',X,.053,z,.83,.11,0x242d32);
   for(let j=-3;j<=3;j++)box('dry',X+j*.18,.12,z,.065,.028,1.22,0x556169);
   addPlace('shaft',X,z,id);
   for(let s of [-1,1])box('shine',X+s*.51,.13,z,.12,.05,.5,0x63c7c1)
 }
 }
 wreck(-1.68,28);wreck(1.64,6);wreck(-22,14);wreck(19,-10);wreck(-19,-27);wreck(21,26);wreck(-1,-34);
 for(let [x,z,w] of [[1.8,32,3.22],[-2,15,3.51],[.8,-7,3.7],[-2.3,-24,2.9],[-20,30,4.5],[23,8,3],[-22,-4,3.5],[19,-27,3.1],[10,0,5],[-12,20,4.4]])barricade(x,z,w);
 for(let [x,z] of [[-10,0],[12,20],[11,-20],[-9,-20]]){
  block('wall',x,z,6.8,1,1.84,0x797772,.79,'crawl');
  for(let s of [-1,1])block('wall',x+s*3,z,.8,1.25,.79,0x625b52);
  sign(city,x,1.45,z+.51,'ПРОЛАЗ ↓',0,2.2,.55,'#d5cb96','#3b3934')
 }
 nest(-.1,-17);nest(22,17);
 beacon(-22,3.4,0);beacon(22,-18,1);beacon(.1,-41,2);
 bonfire(-3.35,34.2,0);for(let x of [-18.5,3.7,17.5])bonfire(x,-29,0);
 pole('rust',-3.78,1.49,30,.048,2.95,0x413f3a);
 line(V(-3.78,2.81,30),V(-1.94,2.81,30),.052,0x3c3935);
 sign(city,-3.02,2.8,30.061,'ЦЕНТР ↑',0,2.42,.61);
 pole('rust',3.86,1.3,30,.044,2.55,0x3a3836);sign(city,3.86,2.46,30.06,'07',0,1.24,.84,'#d7c394','#38383a');
 for(let i=0;i<60;i++)scatter(ran(-25,25),ran(-41,41),1.65,16,.39);
 bake(city);
}
function buildTunnels(){
 box('grit',0,-.09,0,60,.18,88,0x54585e);box('grit',0,2.64,0,60,.19,88,0x38373a);
 for(let x of [-24.5,-8,13,28])for(let z of [-20,20])block('red',x,z,x===28?5:x===-24.5?8:17,36,2.61,0x665952,0,'wall',1);
 for(let s of [-1,1])block('wall',0,s*42.2,60,.45,2.58,0x46505a,0,'wall',1);
 for(let x of [-20.65,25.65])block('wall',x,0,.35,84,2.6,0x35393d,0,'wall',1);
 for(let v of vents){
   let {x,z}=v;
   pole('rust',x,2.44,z,.81,.12,0x424c50);
   for(let s of [-1,1])pole('rust',x+s*.43,1.27,z,.048,2.54,0x949080);
   for(let i=0;i<8;i++)box('rust',x,.28+i*.29,z,.86,.052,.06,0xccc7b4);
   addPlace('ladder',x,z,vents.indexOf(v),1);
   lantern(cellar,x,2.2,z,0x63ffee,3.5);
   sign(cellar,x,2.06,z+.08,'ВЫХОД',0,1.24,.39)
 }
 for(let x of [-18.5,2.5,23.5]){
  for(let z=-35;z<=35;z+=10){
   box('shine',x,2.42,z,1,.07,.14,0xefab5b);
   lantern(cellar,x,2.31,z,0xff9431,3.8);
   box('rust',x,2.35,z,4,.13,.15,0x474641);
   scatter(x+1.65,z,1.32,14,.4)
  }
  for(let dx of [-1.62,-1.27])pole('rust',x+dx,2.27,0,.127,84,0xaa8361,PI/2)
 }
 bake(cellar,.76);
}
