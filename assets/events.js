'use strict';
// World objects and campaign state. Only plain serializable data goes in p.
const extraction={x:-12.0,z:64.0,y:0};
let evacuation,groundGun,post;
function fasten(o,b,x,y,z,rx=0,ry=0,rz=0){
 if(o.parent!==b)b.add(o);
 o.position.set(x,y,z);o.rotation.set(rx,ry,rz)
}
function equipment(f,a){
 const {r,hero,gun}=f;
 let k=f.loadout;
 if(!k){
  k=f.loadout={grenades:[]};
  k.sling=group(r[2]);
  const belt=hero?0x443c2c:0x393826;
  for(let s of [-1,1]){
   cube(k.sling,belt,.109*s,.018,.013,.036,.037,hero?.255:.376,.01,0,-.2);
   cube(k.sling,belt,.105*s,.108,hero?.101:.156,.031,.21,.023,-.31,0,.04*s)
  }
  combine(k.sling)
  const web=k.web=group(r[0],0,.066,.002);
  oval(web,0x353330,0,0,0,.162,.042,.121);
  cube(web,0x776b52,0,.001,-.121,.064,.036,.014);
  for(const s of [-1,1])cube(web,0x433e32,s*.13,.01,.078,.04,.05,.024,0,s*.45);
  combine(web);
  if(hero){
   k.sheath=group(r[0],.168,.041,.002);
   cube(k.sheath,0x423425,0,-.074,0,.037,.204,.062,.1);
   cube(k.sheath,0x877151,0,.016,0,.042,.021,.065);
   combine(k.sheath);
   k.pack=group(r[0],-.161,.018,0);
   cube(k.pack,0x484534,0,0,0,.092,.146,.15);
   cube(k.pack,0x686044,0,.035,0,.102,.069,.154);
   cube(k.pack,0xa08965,-.052,.008,0,.009,.032,.029);combine(k.pack);
   k.flask=group(r[0],-.113,.022,.126);
   oval(k.flask,0x666a60,0,0,0,.062,.086,.038);rod(k.flask,0x30332e,0,.085,0,.023,.024);combine(k.flask);
   k.ammo=group(r[0],0,.058,.129);
   cube(k.ammo,0x513624,0,0,0,.123,.062,.026);
   for(let j=-2;j<=2;j++)rod(k.ammo,0xc3a162,j*.021,.018,.016,.006,.043);
   combine(k.ammo)
  }else for(let j=0;j<a.stock;j++)k.grenades.push(stickGrenade())
 }
 const cap=!!a.captive,held=hero&&cap||!hero&&p?.captive?.id===a.uid;
 // v0.23: a hidden gun mesh no longer means "sling it on the back". RP/panic/cold/sit poses hid the gun,
 // and that put the rifle on the back while the character still held the rifle pose.
 const dead=!!a.dead||a.hp<=0;
 const unarmed=hero&&!!a.hands;
 const climbing=!!a.climb;
 const healing=(f.treat||0)>=.4||(a.healing||0)>0;
 const surrender=!!a.surrendering||a._rpManual==='panic_surrender';
 const sling=held||!!a.throwPlan||unarmed||climbing||healing||surrender;
 k.sling.visible=sling&&!a.lostGun&&!dead;
 if(dead){gun.visible=false;}
 else if(!sling&&!a.lostGun&&hero){gun.visible=true;}
 if(sling&&!dead){
  gun.visible=!hero||!a.lostGun;
  const offset=hero?.177:.265;
  gun.position.copy(V(-.125,-.076,offset).applyQuaternion(r[2].quaternion)).add(r[2].position);
  gun.quaternion.copy(r[2].quaternion).multiply(rotation(1.13,-1.47,-.15))
 }
 if(hero){
  if(a.lostGun)gun.visible=false;
  k.pack.visible=!!(a.food||a.bandage);k.flask.visible=!!a.water;
  if(f.blade){
   if(!f.blade.visible||held){
    fasten(f.blade,k.sheath,0,.051,-.006,PI+.1);
    f.blade.visible=true;f.blade.scale.setScalar(.79)
   }else{
    f.blade.position.set(0,.024,-.045);f.blade.rotation.x=0;f.blade.scale.setScalar(1)
   }
  }
 }else{
  k.grenades.forEach((g,j)=>{
   g.visible=j<a.stock;
   if(a.throwPlan&&j===a.stock-1&&!a.dead)fasten(g,r[16],0,.034,-.045,-.36,0,-.35);
   else fasten(g,r[0],j?.202:-.202,.036,-.02,.06,0,j?-.11:.11)
  })
 }
}
function loseWeapon(force=false){
 if(p.lostGun||!force&&(p.hands&&!p.returnRifle||rand()>.36))return false;
 interruptReload();
 p.lostGun={x:p.x,z:p.z,y:p.y,u:p.under,angle:p.facing+.32,age:0};
 p.hands=true;p.knife=false;p.aim=false;p.returnRifle=false;buttons();syncWeapon();return true
}
function syncWeapon(){
 const q=p.lostGun;
 if(!q){if(groundGun)groundGun.visible=false;return}
 const parent=q.u?cellar:city;
 if(!groundGun)groundGun=rifle(parent,true);
 if(groundGun.parent!==parent)parent.add(groundGun);
 groundGun.visible=true;
 const u=clamp((q.age??1)/.54);
 positionAction(p,groundGun,actionFrame(p));
 groundGun.position.set(q.x,levelAt(q.x,q.z,q.y,q.u)+.045+(1-u*u)*.68,q.z);
 groundGun.rotation.set((1-u)*.74,-q.angle,PI*.5+sin(u*PI)*2.34,'YXZ')
}
function pickup(){
 let q=p.lostGun;
 if(q&&q.u===p.under&&dist(q,p)<1.86&&abs(q.y-p.y)<1.05&&trace(eye(),V(q.x,q.y+.24,q.z),q.u)>.97)return {kind:'gun'};
 if(!p.finished&&p.beacons.every(Boolean)&&!p.under&&p.y<.3&&dist(extraction,p)<2.06)return {kind:'evac'}
}
function getWeapon(){
 p.lostGun=null;p.hands=!!goneArms(p);p.knife=false;p.returnRifle=p.hands;
 syncWeapon();buttons();sound('action',.31);say('Винтовка подобрана');saveGame()
}
function bruise(side,force=1){
 const b=p.brush??=[0,0,0];
 const k=side>0?1:0;
 b[k]=clamp(b[k]+.64*force);b[2]=clamp(b[2]+.45*force);
 p.pain=min(100,p.pain+6*force);p.injury[0]=clamp(p.injury[0]+.1*force);
}
function chooseDuty(){
 p.duty=null;
 if(vital(p)||p.under||p.y>.25||p.burn||p.time<(p.noCapture||0))return;
 const roll=rand();if(roll>=.43)return;
 p.duty={kind:roll<.17?'take':'check',id:0,rounds:1+Math.floor(rand()*5),fired:0,until:now+13,next:now+1.6}
}
function endDuty(a){
 p.duty=null;
 if(a){a.path=[];a.role='patrol';a.alert=0;a.watch=0;a.pause=2;a.fire=1.6;a.close=false;a.see=false}
}
function downDuty(a,d){
 if(!p.out)return false;
 a.see=false;a.alert=a.watch=a.wind=0;a.throwPlan=null;
 if(p.captive){
  if(p.captive.id===a.uid)return true;
  if(d<6){a.path=[];return true}
  return false
 }
 const j=p.duty;if(!j||now<j.next&&j.id===0)return false;
 if(now>j.until||p.y>.28||p.under){endDuty();return false}
 if(!j.id){
  const who=enemy.filter(b=>b.hp>0&&b.kind==='soldier'&&b.y<.3&&dist(p,b)<14&&trace(facePoint(b),player.rag.n[2])>.998).sort((a,b)=>dist(p,a)-dist(p,b))[0];
  if(!who){endDuty();return false}
  j.id=who.uid;j.nav=0;who.path=[];who.wait=0;who.pause=who.reload=0;
  who.role=j.kind;j.next=now+1.12
 }
 if(a.uid!==j.id){if(d<5)return true;return false}
 const q=player.rag.n[2],clear=trace(facePoint(a),q)>.998;
 a.yaw=atan2(q.x-a.x,a.z-q.z);a.watch=1;a.alert=2;
 if(a.flinch>0||hazards.length||!readyToRise()&&!j.fired||p.burn){endDuty(a);return true}
 if(!clear||d>(j.kind==='take'?1.42:3.85)){
  if(!clear&&d<1.55){endDuty(a);return true}
  if(now>j.nav){a.path=route(a,p);j.nav=now+.9}
  march(a,1.58);j.next=now+.7;return true
 }
 if(now<j.next)return true;
 if(j.kind==='take'){if(!takePrisoner(a))endDuty(a);return true}
 // Finite response for this fall only. Collision and the wound use the same mesh hit.
 animate(a,a.model);animate(p,player);
 const A=a.model.gun.userData.muzzle.getWorldPosition(V());
 const goal=player.rag.n[pick([1,1,2,0])].clone();
 if(!lineSafe(a,A,goal)){endDuty(a);return true}
 spark(A,null);eject(a);sound('auto',.57,a,1,0,true);
 ordnance(patrolAmmo('5.56-bullet'),a,A,goal.clone().addScaledVector(delta(goal,A).normalize(),.42),0,720);
 inFlight[inFlight.length-1].checkShot=true;
 a.fire=.23;j.fired++;j.next=now+ran(.28,.55);
 if(j.fired>=j.rounds)endDuty(a);
 return true
}
function downHit(h,dir){
 if(!p.out||p.captive||!player.rag)return;
 p.bleed=min(3.5,p.bleed+.123);p.injury[h.region]=clamp(p.injury[h.region]+.16);
 wound(p,h.region,false,h.mark);localTrauma(p,h.mark,true,true,24);sound('hit0',.35);
 let r=player.rag;
 const node=r.n.map((v,i)=>[i,v.distanceTo(h.point)]).sort((a,b)=>a[1]-b[1])[0][0];
 r.prev[node].addScaledVector(dir,-.011);r.age=3.79;r.quiet=0
}
function prisonRoute(a){
 for(const b of [...rooms].sort((a,b)=>dist(p,a)-dist(p,b))){
  if(b.id===p.home)continue;
  for(const s of [-1,1]){
   const q={x:Math.round(b.x-2.2),z:b.z+s*4,y:0};
   if(dist(a,q)<4||collides(q.x,q.z,0,1.7,.74))continue;
   const path=route(a,q);
   if(path.length>0&&path.length<=38&&dist(path.at(-1),q)<.67)return {path,q}
  }
 }
}
function takePrisoner(a){
 const dest=prisonRoute(a);if(!dest)return false;
 p.captive={id:a.uid,phase:'carry',q:dest.q,t:0,progress:0,hits:0,next:3.2,jerk:0};
 p.duty=null;a.path=dest.path;a.wait=0;a.role='carry';a.close=true;
 p.burn=0;clearRag(player);player.gait=null;p.stance=0;
 clearTouch();loseWeapon(true);say('');sub('');saveGame();return true
}
function tieUp(a){
 const c=p.captive;
 c.phase='bound';c.t=0;
 a.path=[];a.x=c.q.x;a.z=c.q.z;
 let bearing=0;
 for(const angle of [0,PI,PI/2,-PI/2]){
  const x=c.q.x+.79*sin(angle),z=c.q.z-.79*cos(angle);
  if(!collides(x,z,0,1.8)&&trace(V(c.q.x,1,c.q.z),V(x,1,z))>.99){a.x=x;a.z=z;bearing=angle;break}
 }
 p.x=c.q.x;p.z=c.q.z;p.y=0;p.yaw=bearing+1.96;p.facing=bearing;
 a.yaw=bearing+PI;a.role='guard';a.striding=0;a.close=true;
 prepareStep(a,a.model);saveGame()
}
let pulling=false;
function struggle(){
 if(!p.captive||p.captive.phase!=='bound')return;
 p.captive.progress+=.075;p.captive.jerk=.29;
 if(p.captive.progress>=1)escapePrison()
}
function escapePrison(){
 const c=p.captive;if(!c)return;
 const a=enemy.find(b=>b.uid===c.id);if(a&&a.hp>0){endDuty(a);a.flinch=1.6;a.pause=4;a.swing=0}
 p.captive=null;pulling=false;clearTouch();if(post)post.visible=false;
 p.noCapture=now+60;p.guard=6;p.out=0;p.hp=Math.round((p.maxHp||250)*0.67);p.shots=0;p.cooldown=12;p.panic=26;p.fear=42;
 p.stance=goneLegs(p)===12?2:goneLegs(p)?0:1;p.striding=0;p.flinch=0;p.v=0;p.third=true;
 clearRag(player);prepareStep(p,player);p.breakouts=(p.breakouts||0)+1;
 say('Вы свободны · винтовка отмечена на карте',4);buttons();ui();saveGame()
}
function captiveTick(){
 const c=p.captive,a=enemy.find(b=>b.uid===c.id);
 if(!a||a.dead||a.hp<=0||p.burn){escapePrison();return}
 c.t+=dt;a.close=true;a.wind=a.reload=a.pause=0;
 if(c.phase==='carry'){
  a.striding=0;march(a,2.01,true,true);
  p.x=a.x;p.z=a.z;p.y=0;p.facing=a.yaw;p.yaw=turn(a.yaw+1.4);
  if(!a.path.length)tieUp(a);
  else if(a.wait>1.5||c.t>32)escapePrison();
  return
 }
 c.jerk=max(0,c.jerk-dt);p.flinch=max(0,p.flinch-dt);
 // v0.22: Unlimited dynamic interrogation/torture AI (no 3-hit cap!):
 // Cycles freely among fists/kicks/rifle-butt/knife/fire-fuel/firearm, can walk away & leave Ethan, or hand off to another soldier!
 const methods=['fist','kick','rifle_butt','knife','fire','firearm'];
 if(!c.method)c.method=methods[Math.floor(rand()*methods.length)];
 if(c.t>=c.next-.52&&!c.wind){
  c.wind=true;
  const tProf=typeof pickTortureAnim==='function'?pickTortureAnim(c.method):null;
  c.curProf=tProf;
  a.swing=a.duration=tProf?.dur||.79;
  a.attack=(c.method==='kick'||c.method==='stomp')?'kick':c.method;
 }
 if(c.t>=c.next){
  c.wind=false;c.hits=(c.hits||0)+1;
  const tProf=c.curProf||(typeof pickTortureAnim==='function'?pickTortureAnim(c.method):{method:c.method,dmg:10,burns:0,bleed:0.1});
  c.next=c.t+ran(2.4,4.2);
  // Apply realistic damage/wounds/textured burns/screams matching chosen torture method
  if(tProf.method==='fire'){
   p.burns=min(6,(p.burns||0)+(tProf.burns||1.15));
   p.pain=min(100,(p.pain||0)+18);p.stress=min(100,(p.stress||0)+16);
   sound('blast',0.42,a,1.35);if(typeof playEthanVocal==='function')playEthanVocal('agony',p,true);
  }else if(tProf.method==='firearm'){
   sound('auto',0.65,a,0.98);wound(p,pick([1,2,3,4]),true);
   p.bleed=min(3.5,(p.bleed||0)+0.35);p.pain=min(100,(p.pain||0)+20);
   if(typeof playEthanVocal==='function')playEthanVocal('agony',p,true);
  }else if(tProf.method==='knife'){
   sound('hit0',0.58,a,1.12);wound(p,pick([1,2,3]),true);
   p.bleed=min(3.5,(p.bleed||0)+0.28);p.pain=min(100,(p.pain||0)+15);
   if(typeof playEthanVocal==='function')playEthanVocal('agony',p,true);
  }else{
   bruise(c.hits%2?1:-1);sound('hit1',0.56,a,0.9);
   p.pain=min(100,(p.pain||0)+11);if(typeof playEthanVocal==='function')playEthanVocal('hit',p,true);
  }
  p.flinch=.44;p.stress=min(100,(p.stress||0)+12);
  p.hp=max(1,p.hp-(tProf.dmg||9));
  // Dynamic AI decision: keep torturing (switch method), hand off to another soldier, or walk away & leave prisoner!
  const roll=rand();
  if(c.hits>=3&&roll<0.16){
   // Soldier decides to leave Ethan alone (walk away)
   escapePrison();return;
  }else if(c.hits>=2&&roll<0.38){
   // Hand off interrogation to another nearby soldier who switches to a different method!
   const other=enemy.find(b=>b&&!b.dead&&b.hp>0&&b.uid!==a.uid&&dist(b,p)<22);
   if(other){
    endDuty(a);c.id=other.uid;other.x=a.x;other.z=a.z;other.yaw=a.yaw;other.role='guard';other.close=true;
    const alt=methods.filter(m=>m!==c.method);
    c.method=alt[Math.floor(rand()*alt.length)]||'fist';
    c.handoffs=(c.handoffs||0)+1;
   }
  }else if(roll<0.68){
   // Same soldier switches freely to another tool/method!
   c.method=methods[Math.floor(rand()*methods.length)];
  }
 }
}
function captivePose(a,f){
 const c=p.captive;
 if(f.cords)f.cords.visible=false;
 if(a!==p||!c)return;
 const {r,root}=f;
 if(c.phase==='carry'){
  const guard=enemy.find(b=>b.uid===c.id);
  root.rotation.set(0,-p.facing,0);root.rotateZ(1.47);
  root.position.y=1.46+.035*sin(guard?.step||0);
  root.position.sub(r[0].position.clone().applyQuaternion(root.quaternion));
  for(const i of [5,8,11,14])bend(r,i,r[i].position.clone().add(V(-.43,legChain(i)?-.51:.24,-.26)),V(.42,-.8,-.25));
  return
 }
 if(!post){
  post=group(city);
  cube(post,0x554539,0,1.23,.175,.21,2.46,.21);
  for(let i=0;i<4;i++)cube(post,0x383836,0,.23+i*.63,.175,.224,.054,.224);
  combine(post)
 }
 post.visible=true;post.position.set(p.x,0,p.z);post.rotation.y=-p.facing;
 if(!f.cords){
  f.cords=group(r[2]);
  for(let i=-1;i<=1;i++)part(f.cords,new T.TorusGeometry(.24,.009,6,36),0xc19d6b,0,-.068+i*.02,.047,.96,.91,1,PI/2,0,i*.06);
 }
 f.cords.visible=true;
 r[4].rotateX(.28-.54*p.flinch+.08*sin(c.t*3));r[4].rotateZ(-p.flinch*.58+c.jerk*.49);
 for(const i of [8,14]){
  const s=i===8?-1:1;
  bend(r,i,r[2].position.clone().add(V(.155*s,-.285+c.jerk*.092,.174)),V(s,-1,.53))
 }
}
function scenarioTick(){
 if(p.lostGun&&p.lostGun.age<.54){p.lostGun.age+=dt;syncWeapon()}
 if(p.captive)captiveTick()
}
function scenarioStart(){
 syncWeapon();
 if(p.captive){clearRag(player);pulling=false}
 if(p.lostGun){p.hands=true;p.aim=false}
 if(p.beacons.every(Boolean)&&!p.finished){openGate();say('Эвакуация · южные ворота на карте',5)}
}
function openGate(){
 if(!evacuation){
  evacuation=group(city,extraction.x,0,extraction.z);
  for(let s of [-1,1]){
   rod(evacuation,0x565e5b,s*1.52,1.57,0,.066,3.14);
   for(let k=0;k<6;k++)rod(evacuation,0x998755,s*1.52,.36+.41*k,0,.069,.18);
  }
  cube(evacuation,0x313d3b,0,2.95,0,3.3,.14,.12);
  combine(evacuation)
 }
 evacuation.visible=true
}
function finishStory(){
 if(p.finished||!p.beacons.every(Boolean))return;
 p.finished={time:p.time,falls:p.comeback,escapes:p.breakouts||0,kills:p.kills};
 clearTouch();playing=false;controlMode='end';$('hud').hidden=true;$('ending').hidden=false;$('ending').style.pointerEvents='none';setTimeout(()=>$('ending').style.pointerEvents='auto',650);
 const _endEl=$('ending');if(_endEl){const _tg=_endEl.querySelector('.tagline'),_h2=_endEl.querySelector('h2'),_ep=_endEl.querySelector('p');if(_tg)_tg.innerHTML='<span class="mark"><i></i><i></i><i></i></span> СЕВЕРНЫЙ РАЙОН &nbsp; / &nbsp; 07';if(_h2)_h2.innerHTML='ПОСЛЕДНИЙ<br>СИГНАЛ';if(_ep)_ep.textContent='Три огня зажглись над кварталом. На той стороне реки ответили. Итан вывел первый конвой через южные ворота. К рассвету из подвалов успели забрать остальных.';$('roam').innerHTML='ВЕРНУТЬСЯ В ГОРОД <i data-i="arrow">'+icon('arrow')+'</i>';}
 $('endingStats').textContent=Math.floor(p.time/60)+' МИН В ГОРОДЕ    /    ПАДЕНИЙ '+p.comeback+'    /    ПОБЕГОВ '+(p.breakouts||0)+'    /    ВСЕ МИССИИ ВЫПОЛНЕНЫ';
 sound('sky',.32,null,.67);fx(970,.35,.17,true);fx(1300,.51,.14,true,.32);
 if(evacuation)evacuation.visible=false;
 // Clear saved progress completely and prevent any autosave/pagehide from re-writing it
 if(typeof needFreshReset!=='undefined')needFreshReset=true;
 if(typeof saveData!=='undefined')saveData=null;
 if(typeof saved!=='undefined')saved=false;
 if(typeof clearMissionSave==='function')clearMissionSave(currentMission);else try{localStorage.removeItem(slot)}catch(e){}
 if(window._endingAutoTimer)clearTimeout(window._endingAutoTimer);
 window._endingAutoTimer=setTimeout(()=>{
  if(typeof returnToMenuNewGame==='function')returnToMenuNewGame();
 },2600);
}
function afterEnd(cityMode){
 if(window._endingAutoTimer){clearTimeout(window._endingAutoTimer);window._endingAutoTimer=null}
 $('ending').hidden=true;
 if(cityMode){p.guard=max(p.guard,4);resume();say('Свободное исследование · связь восстановлена',4)}
 else if(typeof returnToMenuNewGame==='function'){returnToMenuNewGame()}
 else {if(audio)audio.suspend();menu()}
}
$('roam').onclick=()=>afterEnd(true);
$('toMenu').onclick=()=>afterEnd(false);
