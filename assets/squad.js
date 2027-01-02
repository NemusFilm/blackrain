'use strict';
// Squad decisions use only recently seen, heard or reported positions.
function kit(a){
 a.uid??=p.nextUid++;a.stock??=Math.floor(rand()*3);
 a.side??=(a.uid%2?1:-1);a.lastY??=0;a.signal??=0;a.notice??=0;
 a.fixAt??=-99;a.hold??=0;a.replan??=0;a.volley??=0;a.exposed??=0;
 a.bearing??=a.yaw;a.radioAt??=-12;a.role??='patrol';a.report??=0;a.stance??=0;a.stillTimer??=0;a.stanceUntil??=0;
}
function contact(a,q,duration,certainty){
 if(!a.alert){a.path=[];a.nav=0;a.replan=0;a.role='search'}
 a.alert=max(a.alert,duration);a.pause=0;a.reload=0;
 if(certainty||!a.see&&now-a.fixAt>1){
  a.lastX=q.x;a.lastZ=q.z;a.lastY=q.y||0;
  if(certainty)a.fixAt=now
 }
}
function raiseSquadAlarm(a,threat,depth=0){
 if(!a||a.dead||a.hp<=0)return;
 const q=threat?{x:threat.x,y:threat.y||0,z:threat.z}:{x:a.lastX,y:a.lastY||0,z:a.lastZ};
 a.alarmed=true;
 contact(a,q,58,true);
 a.watch=1;a.pause=0;a.hold=0;a.replan=0;
 const isGunner=a.kind==='sniper'||a.kind==='mg';
 if(!isGunner){
  // Immediately break off exposed spot into hard cover / flanking!
  a.role=rand()<.62?'cover':'flank';
  a.path=[];
  a.stance=a.hp<55?2:1;
  a.stanceUntil=now+ran(1.2,2.2);
  if(typeof tacticalSpot==='function')tacticalSpot(a,q,a.role);
 }
 // Broadcast squad/sector alarm ("шухер") to allies within 48m (no LOS required) with chain propagation
 if(now>=(a.radioAt||-99)){
  a.radioAt=now+2.6;
  let listeners=0;
  for(const b of enemy){
   if(b===a||b.dead||b.hp<=0)continue;
   const bd=dist(a,b);
   if(bd>48)continue;
   if(b.alert<38){
    b.report=now;
    b.alarmed=true;
    contact(b,q,46,false);
    b.watch=max(b.watch,.78);
    b.pause=0;b.hold=0;b.replan=0;
    if(b.kind!=='sniper'&&b.kind!=='mg'){
     b.role=(listeners%2===0)?'flank':'cover';
     b.path=[];
     if(typeof tacticalSpot==='function')tacticalSpot(b,q,b.role);
    }
    listeners++;
    if(depth<1&&bd>18)raiseSquadAlarm(b,q,depth+1);
   }
  }
  if(listeners&&dist(p,a)<36&&chatterTimer<2){sub('Патруль  /  Шухер! По нам стреляют — все в укрытие и в обход!');chatterTimer=3.5}
 }
}
window.raiseSquadAlarm=raiseSquadAlarm;
function inform(a){
 raiseSquadAlarm(a,{x:a.lastX,y:a.lastY||0,z:a.lastZ},0);
}
function _targetEye(t){
 return t===p?eye():facePoint(t,t.stance===2?.39:1.48);
}
function _pickEnemyTarget(a){
 let best=null,bestD=1e9;
 if(!p.under&&!p.out&&p.guard<=0){best=p;bestD=dist(a,p)}
 if(typeof clones!=='undefined'){
  for(let i=0;i<clones.length;i++){
   const c=clones[i];
   if(c.dead||c.hp<=0||c.under)continue;
   const cd=dist(a,c);
   if(cd<bestD){best=c;bestD=cd}
  }
 }
 return best||p;
}
function perceive(a,d,sn,mg,tgt=p){
 const isP=tgt===p;
 // v0.27: mounted MG gunners never 'hold' behind cover — they watch over the parapet from the MG
 const quiet=(isP&&(p.under||p.out||p.guard>0))||(!isP&&(tgt.dead||tgt.hp<=0))||(a.hold>now&&a.alert>0&&!(mg&&a.mountedMg));
 const tgtAng=atan2(tgt.x-a.x,a.z-tgt.z);
 const rel=abs(turn(tgtAng-a.yaw));
 const mgArcLimit=(a._mgRig?.mount?.kind==='bld')?(PI*0.40):(PI/4); // ±72° for building street-control windows, ±45° for sandbag nests
 const mgOutOfArc=!!(mg&&a.mountedMg&&abs(turn(tgtAng-(a.mgBearing??a.bearing??PI)))>mgArcLimit);
 const range=(sn?58:mg?44:(a.alarmed||a.alert>0?52:30))*[1,.80,.52][tgt.stance||0]*(insideRoom(tgt.x,tgt.z)?.85:1);
 const tEye=_targetEye(tgt);
 if(a.check<=0){
  a.check=.087+rand()*.064;
  const inView=!mgOutOfArc&&d<range*(a.watch>.65?1.18:1)&&(rel<(a.watch>.7?1.57:sn?.8:1.12)||(!mg&&d<2.5));
  a.see=!quiet&&inView&&((mg&&a.mountedMg)?mountedMgSight(a,tgt):trace(facePoint(a),tEye)>.997);
  if(!quiet&&!a.see&&(tgt.striding||0)>.18&&d<(tgt.running?11:[6,2.9,1.3][tgt.stance||0])&&a.alert<1.6){
   let audible=abs(a.y-tgt.y)<1.9&&(d<3||trace(facePoint(a),tEye)>.95);
   if(audible)contact(a,{x:tgt.x+ran(-1,1),y:tgt.y,z:tgt.z+ran(-1,1)},4,false)
  }
 }
 if(quiet)a.see=false;
 if(a.see){
  contact(a,tgt,9.5,true);
  a.watch=clamp(a.watch+dt*(d<4?3.5:1.39)*((tgt.stance||0)===2?.71:1));a.notice+=dt;
  a.exposed+=dt;
  if(a.watch>=.92&&a.notice>.78)inform(a)
 }else{
  a.notice=0;a.watch=max(0,a.watch-dt*(a.alarmed?.06:.24));a.alert=max(0,a.alert-dt*(a.alarmed?.45:1));
  a.exposed=max(0,a.exposed-dt*1.6)
 }
 if(isP&&!quiet)seen=max(seen,a.watch);
 if(mg&&a.mountedMg){
  const baseB=a.mgBearing??a.bearing??PI;
  if(mgOutOfArc)a.see=false;
  if(a.alert>0){
   const targetB=atan2(a.lastX-a.x,a.z-a.lastZ);
   const clampedOff=clamp(turn(targetB-baseB),-mgArcLimit,mgArcLimit);
   const wantYaw=turn(baseB+clampedOff);
   a.yaw=turn(a.yaw+turn(wantYaw-a.yaw)*min(1,dt*(a.see?8:4)));
  }
  const finalOff=clamp(turn(a.yaw-baseB),-mgArcLimit,mgArcLimit);
  a.yaw=turn(baseB+finalOff);
 }else if(a.alert>0){
  const bearing=atan2(a.lastX-a.x,a.z-a.lastZ);
  a.yaw+=turn(bearing-a.yaw+(!a.see&&now-a.fixAt>1.3?.83*sin(now*1.56+a.uid):0))*min(1,dt*(a.see?8:4));
 }
 return rel
}
function lineSafe(a,A,B){
 const dir=delta(B,A),len=dir.length();
 if(len<.2)return false;dir.divideScalar(len);
 for(const b of enemy)if(b!==a&&b.hp>0){
  let q=delta(facePoint(b,.97),A),s=q.dot(dir);
  if(s<-.2||s>len+.24)continue;
  q.addScaledVector(dir,-s);
  if(hypot(q.x,q.z)<.62&&abs(q.y)<1.08)return false
 }
 return trace(facePoint(a,1.41),A)>.994&&trace(A,B)>.997
}
function arcPoint(A,B,u){
 const q=A.clone().lerp(B,u);q.y+=3.25*sin(PI*u);return q
}
function throwSafe(a,A,B){
 if(!a.stock||a.dead||p.under||hazards.length||now<(p.nextThrow||0))return false;
 if(dist(a,B)<9.5||dist(a,B)>24||!a.see||abs(B.y-A.y)>2.5||trace(facePoint(a,1.4),A)<.995)return false;
 for(const b of enemy)if(b.hp>0){
  if(dist(b,B)<9.5)return false;
 }
 let prev=A;
 for(let j=1;j<=24;j++){
  const q=arcPoint(A,B,j/24);
  if(trace(prev,q)<1||collides(q.x,q.z,q.y-.07,.17,.085))return false;
  prev=q
 }
 return true
}
function toss(a,tgt=p){
 if(!a.stock||a.throwPlan||enemy.some(b=>b.throwPlan)||a.throwTime>0)return false;
 if(tgt===p&&(p.out||p.guard>0))return false;
 const d=dist(a,tgt);
 // Predictive lead ("граната на опережение"): anticipate moving target's position at impact!
 const leadT=clamp(d/12.5,0.75,1.55);
 const lx=clamp((tgt.vx||0)*leadT,-4.8,4.8);
 const lz=clamp((tgt.vz||0)*leadT,-4.8,4.8);
 let B=V(tgt.x+lx,tgt.y+.11,tgt.z+lz);
 if(!throwSafe(a,facePoint(a,1.68),B)){
  B=V(tgt.x+lx*.5,tgt.y+.11,tgt.z+lz*.5);
  if(!throwSafe(a,facePoint(a,1.68),B))return false;
 }
 a.throwPlan=B.toArray();a.throwTarget=tgt;a.throwTime=.88;a.path=[];a.fire=1.45;a.stance=0;
 return true
}
function throwUpdate(a){
 if(!a.throwPlan)return false;
 const tgt=a.throwTarget||p;
 if(a.dead||a.flinch>0||!a.see||(tgt===p&&p.out)||tgt.dead){a.throwPlan=null;a.throwTime=0;return false}
 if(a.throwTime>.36)return true;
 const B=V(...a.throwPlan);
 animate(a,a.model);a.model.root.updateMatrixWorld(true);
 const m=a.model.loadout.grenades[a.stock-1];
 if(!m){a.throwPlan=null;a.throwTime=0;return false;}
 const A=m.getWorldPosition(V());
 a.throwPlan=null;
 if(dist(tgt,B)>7.2||!throwSafe(a,A,B)){a.throwTime=0;a.grenade=3.5;return false}
 city.attach(m);m.scale.setScalar(1);a.stock--;a.model.loadout.grenades.pop();
 hazards.push({m,A,B,t:2.65,landed:false});
 a.grenade=ran(14,22);p.nextThrow=now+11;
 return true
}
function safeStep(a,x,z){
 for(const b of enemy)if(b!==a&&b.hp>0&&abs(b.y-a.y)<1.4){
  const separation=hypot(b.x-x,b.z-z);
  if(separation<1.12&&separation<dist(a,b))return false
 }
 for(const g of hazards)if(hypot(x-g.B.x,z-g.B.z)<11.85&&hypot(x-g.B.x,z-g.B.z)<dist(a,g.B))return false;
 return true
}
function march(a,speed,look=false,escort=false){
 if(a.climb){tickNpcLadder(a);return;}
 const q=a.path[0];if(!q)return;
 const indoors=insideRoom(a.x,a.z);
 let d=dist(q,a);
 if(!indoors&&d<1.15&&a.path.length>1){a.path.shift();a.wait=0;return;}
 if(d<.12){a.path.shift();a.wait=0;return;}
 let tx=q.x,tz=q.z;
 if(!indoors&&a.path.length>1&&d<2.1){
  const blend=clamp((2.1-d)/1.4,0,0.48);
  tx=mix(q.x,a.path[1].x,blend);tz=mix(q.z,a.path[1].z,blend);
 }
 const wantAngle=atan2(tx-a.x,a.z-tz);
 if(indoors||a._moveAngle===undefined){a._moveAngle=wantAngle;}
 else{a._moveAngle=turn(a._moveAngle+turn(wantAngle-a._moveAngle)*min(1,dt*4.5));}
 const angle=indoors?wantAngle:a._moveAngle;
 const step=min(d,dt*speed*mudDrag(a)*(1-.48*(a.injury?.[4]||0)));
 const dx=sin(angle)*step,dz=-cos(angle)*step;
 if(look)a.yaw+=turn(angle-a.yaw)*min(1,dt*(indoors?9:4.8));
 const last=V(a.x,a.y,a.z);
 a.wallHitCd=max(0,(a.wallHitCd||0)-dt);
 const near=a.see&&!escort&&hypot(a.x+dx-p.x,a.z+dz-p.z)<6.65&&dist(q,p)<dist(a,p);
 if(!near&&(escort||safeStep(a,a.x+dx,a.z+dz))){
  move(a,dx,dz,1.78);
  if(!a.under){const ry=ramp(a.x,a.z);if(ry>=0&&abs(ry-a.y)<0.55)a.y=ry;}
 }
 const moved=dist(a,last);a.vx=dt>0?(a.x-last.x)/dt:0;a.vz=dt>0?(a.z-last.z)/dt:0;
 // Sprint-into-wall blunt impact damage for autonomous NPC agents too!
 if(speed>2.6&&step>0.03&&moved<step*0.25&&a.wallHitCd<=0){
  a.hp=max(1,a.hp-9);a.flinch=0.38;a.wallHitCd=1.0;sound('hit1',0.45/max(1,dist(a,p)*0.25),a,0.82);
 }
 a.striding=clamp(moved/(dt*1.47||1));a.step+=moved*4.62;
 if(moved<step*.19)a.wait+=dt;else a.wait=0;
 if(a.wait>.66&&!escort){a.path=[];a.replan=0;a.wait=0}
}
function startNpcLadder(a,vent,dir){
 if(!a||!vent||a.climb)return false;
 a.climb={phase:'climb',dir,t:0,ventX:vent.x,ventZ:vent.z,worldY:dir>0?SEWER_Y:0,rungPhase:dir>0?0:(-SEWER_Y)/0.295};
 a.path=[];a.vx=0;a.vz=0;a.striding=0;
 return true;
}
function tickNpcLadder(a){
 const cl=a.climb;if(!cl)return false;
 cl.t+=dt;a.vx=a.vz=0;a.striding=0;
 if(cl.phase==='climb'){
  const u=clamp(cl.t/2.4,0,1);
  cl.worldY=mix(cl.dir>0?SEWER_Y:0,cl.dir>0?0:SEWER_Y,u);
  cl.rungPhase=(cl.worldY-SEWER_Y)/0.295;
  a.x=cl.ventX;a.z=cl.ventZ-0.06;a.yaw=0;a.facing=0;
  a.under=cl.worldY<-1.55?1:0;a.y=0;
  if(u>=1){cl.phase=cl.dir>0?'clamber':'exit';cl.t=0;}
 }else if(cl.phase==='clamber'){
  const u=clamp(cl.t/0.92,0,1);
  cl.clamberU=u;cl.worldY=mix(-0.42,0,clamp(u/0.62,0,1));
  a.x=cl.ventX;a.z=mix(cl.ventZ-0.06,cl.ventZ+0.88,u);a.under=0;a.y=0;
  if(u>=1){a.climb=null;a.y=0;}
 }else{
  const u=clamp(cl.t/0.45,0,1);
  cl.dismountU=u;cl.worldY=cl.dir>0?0:SEWER_Y;
  a.x=cl.ventX;a.z=mix(cl.ventZ-0.06,cl.ventZ+0.86,u);a.under=cl.dir>0?0:1;a.y=0;
  if(u>=1){a.climb=null;a.y=0;}
 }
 return true;
}
window.startNpcLadder=startNpcLadder;window.tickNpcLadder=tickNpcLadder;
function tacticalSpot(a,target,role){
 const d=dist(a,target),search=role==='search',back=role==='retreat',flank=role==='flank';
 const facing=atan2(a.x-target.x,a.z-target.z);
 const ideal=search?3.6:back?9.8:flank?10.4:13.6;
 let top=-Infinity,best=null;
 // Score available space from the last contact, never from a hidden player's transform.
 for(let k=0;k<16;k++){
  const offset=k?ran(-.54,.54):0;
  const theta=facing+offset+(flank?a.side*.99:search?a.side*ran(.4,2.2):0);
  const rad=ideal+(k?ran(-2.2,2.45):0);
  const q=point(index(clamp(target.x+rad*sin(theta),-35,35),clamp(target.z+rad*cos(theta),-184,54)));
  q.y=0;
  if(!grid[index(q.x,q.z)]||!safeStep(a,q.x,q.z)||!search&&dist(q,target)<7.4)continue;
  if(back&&dist(q,target)<d+.55)continue;
  let score=-.34*dist(q,a)-abs(rad-ideal)*.38;
  if(enemy.some(b=>b!==a&&!b.dead&&(dist(q,b)<2.21||b.dest&&dist(q,b.dest)<2.34)))score-=10;
  const ray=facePoint(target,1.12);
  const high=trace(facePoint(q,1.52),ray)>.993;
  const low=trace(facePoint(q,.73),ray)<.99;
  if(!search)score+=(high?3.1:-1.35)+(low?back||a.hp<53?5:3.4:0);
  else score+=high?1:0;
  if(fires.some(h=>dist(h,q)<1.7))continue;
  if(score>top){top=score;best=q}
 }
 a.dest=best;
 a.path=best?route(a,best):[];
 if(!search&&a.path.some(q=>dist(q,target)<min(6.7,d-.4))){
  a.path=[];
  if(flank){
   const t={x:a.x+5*a.side*cos(facing),z:a.z-5*a.side*sin(facing)};
   const path=route(a,t);
   if(path.length<=9&&path.every(q=>dist(q,target)>6.7))a.path=path
  }
 }
 a.wait=0
}
function tactics(a,d){
 if(a.replan>now)return;
 const target={x:a.lastX,y:a.lastY,z:a.lastZ};
 const near=a.see&&d<7.7;
 const ally=enemy.find(b=>b!==a&&!b.dead&&b.alert>4&&b.watch>.52&&dist(b,a)<18);
 const flanker=enemy.some(b=>b!==a&&!b.dead&&b.role==='flank'&&b.alert>0&&dist(b,a)<19);
 const old=a.role;
 a.role=near?'retreat':!a.see?'search':ally&&!flanker&&d>8&&a.exposed>1.25?'flank':'cover';
 if(old!==a.role||!a.path.length||!a.dest||dist(a.dest,target)<6.4)tacticalSpot(a,target,a.role);
 if(a.role==='flank'&&a.path.length&&old!=='flank'&&chatterTimer<=0){sub('Патруль  /  Захожу сбоку!');chatterTimer=5}
 a.replan=now+(near?.63:a.see?ran(1.7,2.7):ran(2.2,3.8));
}
function patrol(a,gunner,sn,mg,d){
 if(a.role!=='patrol'){a.role='patrol';a.dest=null;a.path=[];a.pause=1.5;a.replan=0}
 if(d<14&&!p.out&&!p.under&&chatterTimer<=0){
  const lines=insideRoom(a.x,a.z)?['Я на входе. Проверь окно.','Когда нас сменят?','Здесь хотя бы сухо.']:['Третий, доложи.','Снова ливень…','Проверю двор.','На улице чисто.'];
  sub((mg?'Пулемётчик':sn?'Снайпер':'Патруль')+'  /  '+pick(lines));chatterTimer=ran(8,15)
 }
 if(gunner){const _b=mg&&a.mountedMg?(a.mgBearing??a.bearing??PI):a.bearing;const _amp=mg&&a.mountedMg?0.55:0.92;a.yaw=turn(_b+sin(now*.52+a.x)*_amp);a.pause=2;return}
 if(a.pause>0){a.pause-=dt;a.yaw+=.51*cos(now*1.61+a.x)*dt;return}
 if(!a.path.length){
  let q;
  if(a.patrolSquad&&typeof CITY_PATROL_LOOP!=='undefined'&&CITY_PATROL_LOOP.length){
   a.patrolIdx=((a.patrolIdx||0)+(a.patrolDir||1)+CITY_PATROL_LOOP.length)%CITY_PATROL_LOOP.length;
   const wp=CITY_PATROL_LOOP[a.patrolIdx];
   const slot=a.patrolSlot||0;
   q={x:wp.x+(slot%2?1.2:-1.2)*(slot?1:0), z:wp.z+(slot>=2?1.4:0)};
   a.path=route(a,q);a.pause=ran(0.6,2.0);a.wait=0;
  }else{
   q=(rooms&&rooms.length)?(rand()<.35?{x:pick(rooms).x,z:pick(rooms).z}:{x:pick(streets)+ran(-2,2),z:ran(-20,20)}):{x:clamp((a.lastX??a.x)+ran(-9,9),-44,44),z:clamp((a.lastZ??a.z)+ran(-9,9),-46,46)};
   a.path=route(a,q);a.pause=ran(1.5,5.0);a.wait=0;
  }
 }
 march(a,.92,true)
}
function npc(a){
 if(typeof WW2Weapons!=='undefined')WW2Weapons.tickNpcReload(a,dt);
 if(a.mountedMg&&typeof updateMountedMgRig==='function')updateMountedMgRig(a);
 if(a.climb){tickNpcLadder(a);return;}
 if(!a.dead&&a.hp>0&&typeof vents!=='undefined'&&vents.length&&(!!a.under!==!!p.under)&&a.alert>0){
  const v=vents.reduce((b,c)=>!b||dist(a,c)<dist(a,b)?c:b,null);
  if(v&&dist(a,v)<1.65){startNpcLadder(a,v,a.under?1:-1);return;}
  if(v&&(!a.path?.length||now>(a._ventReplan||0))){a.path=route(a,v);a._ventReplan=now+1.4;}
  if(a.path?.length){march(a,2.1,true);return;}
 }
 if(pair?.foe===a)return;
 // v0.15: corpses NEVER despawn
 if(a.hp<=0||a.dead){return}
 if(a._labAiMode==='frozen'||a._labAiMode==='stand'||a._labAiMode==='peaceful'||a._labAiMode==='rp_captive'||a._labAiMode==='rp_rest'||a._labAiMode==='rp_escort'||a._labAiMode==='rp_flee'){
  a.alert=0;a.see=false;a.wind=0;a.glint=0;
  if(a._labAiMode!=='rp_escort'&&a._labAiMode!=='rp_flee')a.striding=0;
  return;
 }
 // v0.15: enemies NEVER heal or clot bleeding
 a._minHp=min(a._minHp??a.hp,a.hp);
 a.hp=a._minHp;
 if(a.bleed>0){a.hp=max(0,a.hp-a.bleed*dt);a._minHp=a.hp}
 if(a.hp<=0){kill(a);return}
 const tgt=_pickEnemyTarget(a);
 let d=dist(tgt,a),mg=a.kind==='mg',sn=a.kind==='sniper',gunner=sn||mg;
 // Distance throttle for distant unalerted enemies so 50+ hostiles keep smooth FPS
 if(!a.alert&&d>66&&dist(a,p)>66){a.striding=0;a.glint=0;return}
 a.striding=0;a.throwTime=max(0,(a.throwTime||0)-dt);a.fire-=dt;a.grenade-=dt;a.swing=max(0,a.swing-dt);a.flinch=max(0,a.flinch-dt);a.check-=dt;
 a.close=false;
 if(tgt===p&&downDuty(a,d))return;
 let rel=perceive(a,d,sn,mg,tgt);
 if(throwUpdate(a))return;
 if(a.alert<=0){a.wind=0;patrol(a,gunner,sn,mg,d);return}
 if(a.flinch>.22)return;
 if(a.mountedMg)a.hold=0;
 if(a.hold>now&&d>5&&a.alert>0){a.see=false;a.wind=0;return}
 takeCover(a);
 if(!gunner)tactics(a,d);
 if(a.see&&a.watch>.92&&a.flinch<.1){
  if(d<1.83&&!sn&&!(mg&&a.mountedMg)&&abs(a.y-tgt.y)<.9&&safe(a,tgt)){
   if(!enemy.some(b=>b!==a&&b.close&&b.hp>0)){
    fight(a,d,tgt);return
   }
  }
  a.wind=0;
  // Subtle realistic sniper lens glint right before shot (non-neon) + duck behind parapet between shots
  a.glint=(sn&&a.see&&a.fire>0.06&&a.fire<1.35&&rel<0.34)?clamp(1-abs(a.fire-0.62)*1.55,0,1):0;
  if(sn){a.stance=(a.fire>1.05&&a.fire<2.25)?1:0;}
  if(tgt===p&&sn&&a.fire<1.1)warn='БЛИК ПРИЦЕЛА';
  if(!gunner&&a.grenade<=0&&a.notice>1.45&&d>=9.5&&d<=24&&a.stock&&now>=(p.nextThrow||0)){
   a.grenade=2.6;
   if(!a.burst&&rand()<.55&&toss(a,tgt))return
  }
  if(!a.rActive&&a.fire<=0&&rel<.22&&d>1.9){
   const _mgLim=(a._mgRig?.mount?.kind==='bld')?(PI*0.40):(PI/4);
   const _mgOk=!(mg&&a.mountedMg)||abs(turn(atan2(tgt.x-a.x,a.z-tgt.z)-(a.mgBearing??a.bearing??PI)))<=_mgLim;
   const _muz=(typeof BlackRainCullLOD!=='undefined')?BlackRainCullLOD.getLiveMuzzleWorld(a,a.model.gun,V()):((mg&&a.mountedMg)?mountedMgMuzzle(a):a.model.gun.userData.muzzle.getWorldPosition(V()));
   if(_mgOk&&lineSafe(a,_muz,_targetEye(tgt)))hostileFire(a,d,tgt);
   else{a.fire=.27;a.replan=0}
  }
 }else{a.wind=0;a.glint=0;if(sn&&a.fire>1.1)a.stance=1;else if(sn)a.stance=0;if(typeof WW2Weapons!=='undefined'&&!a.rActive&&(a.magMax||1)>1&&a.mag>0&&a.mag<=Math.ceil((a.magMax||5)*0.35)&&rand()<dt*0.28)WW2Weapons.startNpcReload(a,true);}
 if(gunner||a.throwTime>0)return;
 if(a.see&&d<6.9){
  const dir=atan2(a.x-tgt.x,a.z-tgt.z),x=sin(dir)*dt*2.35,z=cos(dir)*dt*2.35;
  if(safeStep(a,a.x+x,a.z+z)){
   const last=dist(a,tgt);move(a,x,z,1.78);
   if(dist(a,tgt)>last+.001){a.step+=dt*8;a.striding=.84;return}
  }
 }
 // Never stand still in the open: track stillness and force tactical flank/feint/reposition!
 if(a.striding<.12&&a.see&&!a.burst){
  a.stillTimer=(a.stillTimer||0)+dt;
  if(a.stillTimer>1.45){
   a.stillTimer=0;
   a.side=-a.side; // Feint ("хитрят"): switch flank side!
   a.role=rand()<.55?'flank':'cover';
   a.replan=0;a.stance=0;a.hold=0;a.stanceUntil=0;
   tacticalSpot(a,{x:a.lastX,y:a.lastY,z:a.lastZ},a.role);
  }
 }else{
  a.stillTimer=max(0,(a.stillTimer||0)-dt*2);
 }
 // Active stance speed scaling (standing fast, crouch tactical, prone ambush)
 if(a.stance===2&&now<a.stanceUntil&&a.see&&d>8&&d<30){
  return; // Hold prone firing/ambush position briefly, then reposition when timer expires
 }
 if(a.stance>0&&now>=a.stanceUntil)a.stance=0;
 if(!a.see||a.role!=='cover'||!a.burst&&a.fire>.35||d>15||a.path.length){
  const spd=a.stance===2?.85:a.stance===1?1.55:(a.role==='flank'?2.55:a.see?2.05:1.65);
  march(a,spd);
 }
}
// Tactical crouch & prone cover discipline (following smart NPC principles)
function takeCover(a){
 if(a.mountedMg){a.hold=0;return}
 if(a.dead||a.close||a.throwPlan||!a.see)return;
 if(now<(a.coverCheck||0))return;
 a.coverCheck=now+.42;
 const tgt=_pickEnemyTarget(a);
 const d=dist(a,tgt);
 const tEye=_targetEye(tgt);
 // Crouch behind low cover when available
 if(trace(facePoint(a,.86),tEye)<.99&&trace(facePoint(a,1.53),tEye)>.995){
  a.stance=1;a.hold=now+ran(.9,1.8);a.stanceUntil=a.hold;a.path=[];a.replan=a.hold+.35;return;
 }
 // Go prone when wounded, at medium/long range ambush, or after a burst to shrink silhouette
 if((a.hp<58||d>15)&&!a.burst&&a.role!=='retreat'&&rand()<.42){
  a.stance=2;a.stanceUntil=now+ran(1.6,2.8);a.path=[];a.replan=a.stanceUntil+.25;return;
 }
 // Cautious combat crouch while trading fire
 if(a.role==='cover'&&d>9&&rand()<.55){
  a.stance=1;a.stanceUntil=now+ran(1.1,2.0);
 }
}

// ===== v0.27: mounted MG rigs — receiver + barrel traverse with the gunner within ±45° =====
const mountedMgRigs=[];
let _mgRigMats=null;
function _mgMats(){
 if(!_mgRigMats)_mgRigMats={steel:new T.MeshPhongMaterial({color:0x1f2426,shininess:40,specular:0x333a3d}),dark:new T.MeshPhongMaterial({color:0x14181a,shininess:30,specular:0x222628}),ammo:new T.MeshPhongMaterial({color:0x494d3b,shininess:8})};
 return _mgRigMats
}
function clearMountedMgRigs(){
 for(const r of mountedMgRigs)detachObj(r.pivot);
 mountedMgRigs.length=0;
}
window.clearMountedMgRigs=clearMountedMgRigs;
function buildMountedMgRigs(){
 clearMountedMgRigs();
 const list=(typeof cityMgMounts!=='undefined'?cityMgMounts:[]);
 const parent=(typeof missionWorldGroup!=='undefined'&&missionWorldGroup)||city;
 const M=_mgMats();
 for(const m of list){
  const pivot=new T.Group();
  pivot.position.set(m.x,m.y,m.z);
  // local +Z of the pivot points along the mount's forward direction
  const baseYaw=m.kind==='mk'?m.yaw:(m.kind==='bld'?PI/2-m.yaw:m.yaw+PI); // pivot local +Z -> mount forward
  pivot.rotation.y=baseYaw;
  const L=m.kind==='mk'?0.96:1.02;
  let mgWeapon=null;
  if(typeof WW2Weapons!=='undefined'){
   mgWeapon=WW2Weapons.buildWeapon('mg42',{deployedBipod:true});
   mgWeapon.rotation.y=PI; // align weapon -Z muzzle with pivot +Z forward
   mgWeapon.position.set(0,0.04,0.18);
   pivot.add(mgWeapon);
  }else if(typeof BlackRainModels!=='undefined'&&typeof partsToGroup==='function'){
   window._mountedMgParts=window._mountedMgParts||{};
   const mkKey=m.kind==='mk'?'mk':'city';
   if(!window._mountedMgParts[mkKey])window._mountedMgParts[mkKey]=BlackRainModels.buildMountedMg(mkKey);
   pivot.add(partsToGroup(window._mountedMgParts[mkKey],true,false));
  }else{
   const rec=new T.Mesh(new T.BoxGeometry(m.kind==='mk'?0.14:0.22,m.kind==='mk'?0.14:0.24,L*0.62),M.steel);
   rec.position.set(0,0,-L*0.08);
   const barrel=new T.Mesh(new T.CylinderGeometry(0.03,0.034,L*0.62,8),M.dark);
   barrel.rotation.x=PI/2;barrel.position.set(0,0.02,L*0.45);
   pivot.add(rec,barrel);
  }
  pivot.userData.mountedMgRig=true;
  parent.add(pivot);
  const fx=m.kind==='mk'?Math.sin(m.yaw):Math.sin(m.yaw), fz=m.kind==='mk'?Math.cos(m.yaw):-Math.cos(m.yaw); // bld: forward (sin b, -cos b)
  mountedMgRigs.push({pivot,weapon:mgWeapon,mount:m,baseYaw,fx,fz,len:L,
   muzzle:new T.Vector3(m.x+fx*L*0.76,m.y+0.02,m.z+fz*L*0.76),
   gripX:m.x-fx*L*0.40,gripZ:m.z-fz*L*0.40});
 }
}
window.buildMountedMgRigs=buildMountedMgRigs;

function bindMountedGunner(a){
 if(!a||!a.mountedMg)return null;
 if(a._mgRig&&mountedMgRigs.includes(a._mgRig))return a._mgRig;
 if(!mountedMgRigs.length)buildMountedMgRigs();
 let best=null,bd=Infinity;
 for(const r of mountedMgRigs){
  const d=Math.hypot(r.mount.x-a.x,r.mount.z-a.z)+Math.abs((r.mount.y-1.1)-(a.y||0))*2;
  if(d<bd){bd=d;best=r}
 }
 if(!best||bd>4.5)return null;
 a._mgRig=best;best.gunner=a;
 // Stand directly behind the rear grips
 const back=0.42;
 a.x=best.gripX-best.fx*back;a.z=best.gripZ-best.fz*back;
 a.mgPos={x:best.mount.x,y:best.mount.y,z:best.mount.z};
 a._mgHome={x:a.x,z:a.z};
 return best
}
window.bindMountedGunner=bindMountedGunner;

function mountedMgMuzzle(a){
 const r=a._mgRig||bindMountedGunner(a);
 if(!r)return V(a.x+Math.sin(a.yaw)*1.12,(a.mgPos?.y??(a.y+1.16)),a.z-Math.cos(a.yaw)*1.12);
 const yaw=a.yaw??a.mgBearing??PI;
 const fx=Math.sin(yaw),fz=-Math.cos(yaw);
 // v0.27: muzzle sits past the sandbag parapet in front of the nest so shots clear it
 const reach=r.mount.kind==='mk'?1.25:r.mount.kind==='bld'?1.05:1.15;
 return V(r.mount.x+fx*reach,r.mount.y+0.06,r.mount.z+fz*reach)
}
window.mountedMgMuzzle=mountedMgMuzzle;

function updateMountedMgRig(a){
 if(!a?.mountedMg)return;
 const r=bindMountedGunner(a);if(!r)return;
 if(a.hp>0&&!a.dead&&a._mgHome){a.x=a._mgHome.x;a.z=a._mgHome.z}
 const base=a.mgBearing??a.bearing??PI;
 const _lim=r.mount.kind==='bld'?(PI*0.40):(PI/4);
 const off=clamp(turn((a.yaw??base)-base),-_lim,_lim);
 const yaw=turn(base+off);
 // pivot local +Z maps to (sin rot, cos rot); character forward is (sin yaw, -cos yaw) => rot = PI - yaw
 r.pivot.rotation.y=PI-yaw;
 r.pivot.visible=true;
 if(r.weapon&&typeof WW2Weapons!=='undefined')WW2Weapons.applyWeaponReloadAnim(a,r.weapon);
}
window.updateMountedMgRig=updateMountedMgRig;

function mountedMgSight(a,target){
 const A=mountedMgMuzzle(a);
 const B=typeof _targetEye==='function'?_targetEye(target):V(target.x,target.y+1.5,target.z);
 return trace(A,B)>.997
}
window.mountedMgSight=mountedMgSight;
