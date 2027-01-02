const keys={},stick={x:0,z:0};
const woundsRU=['голова','грудь','живот','рука','нога'],dmgScale=[2.1,1.22,1,.62,.75];
let notice=0,caption=0,voiceTimer=0,chatterTimer=0,reminder=0,seen=0,closeEnemy,pressed=false,target,guardTime=0,checkpoint=0,hitMark=0,warn='',call=0,sway=0,bloodTex,stepTime=0,aimDir=V(),compassAngle=0;
let audio,wind,volume,noiseBuf,track,beat=0,nextStorm=8;
// v0.17: Enemy subtitles, hit-zone text, and popup notifications disabled
const say=()=>{};
const sub=()=>{};
function soundStart(){
 if(audio){audio.resume();return}
 if(!window.AudioContext)return;
 audio=new AudioContext();volume=audio.createGain();volume.gain.value=prefs.mute?0:.78;volume.connect(audio.destination);
 noiseBuf=audio.createBuffer(1,audio.sampleRate*3,audio.sampleRate);
 let data=noiseBuf.getChannelData(0);
 for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
 loadRecordings();
 if(typeof BlackRainAudio!=='undefined'&&!window._cinemaAudio){
  window._cinemaAudio=new BlackRainAudio.CinematicAudioEngine();
  window._cinemaAudio.init(audio,volume);
  window._cinemaAudio.startWeatherAmbience(0.18);
  window._cinemaAudio.setMuted(!!prefs.mute);
 }
}
const recordings={};
function loadRecordings(){
 wind=audio.createGain();wind.gain.value=.45;wind.connect(volume);
 const names='rain sky 22 action bolt auto scope blast shoe0 shoe1 shoe2 shoe3 splash1 splash2 hit0 hit1 hit2 wet0 wet1 wet2 breath0 breath1 breath2 effort0 effort1 effort2 effort3 effort4 effort5 mud0 mud1 mud2 mud3 mud4 mud5'.split(' ');
 for(let name of names)fetch('s'+name+'.wav').then(r=>r.arrayBuffer()).then(buf=>audio.decodeAudioData(buf)).then(buf=>{
  recordings[name]=buf;
  if(name==='rain'){
   const source=audio.createBufferSource();source.buffer=buf;source.loop=true;source.connect(wind);source.start()
  }
 }).catch(e=>console.warn('s'+name,e));
 if(typeof WW2Weapons!=='undefined')WW2Weapons.loadWeaponAudio(audio,recordings)
}
function sound(name,gain=1,where=null,rate=1,delay=0,echo=false){
 if(!audio||!recordings[name]||prefs.mute)return;
 let source=audio.createBufferSource(),g=audio.createGain(),d=where?dist(where,p):0;
 source.buffer=recordings[name];source.playbackRate.value=rate*(.973+.05*Math.random());
 let out=source;
 if(d>.15){
  const pan=audio.createStereoPanner(),lp=audio.createBiquadFilter();
  lp.type='lowpass';lp.frequency.value=max(780,(p.under?1400:14500)/(1+d*.054));
  pan.pan.value=clamp(((where.x-p.x)*cos(p.yaw)+(where.z-p.z)*sin(p.yaw))/d,-.97,.97);
  source.connect(lp).connect(pan);out=pan
 }
 g.gain.value=gain;out.connect(g).connect(volume);
 if(echo){
  let tap=audio.createDelay(),reflection=audio.createGain(),filter=audio.createBiquadFilter();
  filter.type='lowpass';filter.frequency.value=1850;tap.delayTime.value=p.under?.095:.164;
  reflection.gain.value=p.under?.44:.26;
  g.connect(tap).connect(filter).connect(reflection).connect(volume);
  reflection.connect(tap);
  setTimeout(()=>{try{reflection.disconnect();tap.disconnect();filter.disconnect();g.disconnect();}catch(e){}},1600);
 }
 source.start(audio.currentTime+delay+d/345);return source
}
function foot(a){
 const d=dist(p,a),scale=a===p?.27/(1+p.stance):.175/max(1,d*.49);
 if(a===p&&!a.under&&!a.y&&!insideRoom(a.x,a.z)&&bedY(a.x,a.z)>.032)sound('mud'+Math.floor(Math.random()*6),.26,a,ran(.93,1.08));
 sound('shoe'+Math.floor(Math.random()*4),scale,a,a.stance===2?.66:.97);
 if(window._cinemaAudio&&d<24){
  const surf=a.under?'concrete':insideRoom(a.x,a.z)?'wood':(bedY(a.x,a.z)>.032?'mud':'asphalt');
  window._cinemaAudio.playFootstep(surf,a,p,p.yaw,(a.striding||0)>0.7);
 }
}
function fx(freq,len,strength,tone=false,delay=0){
 if(!audio||prefs.mute)return;
 let t=audio.currentTime+delay,g=audio.createGain(),a;
 g.gain.setValueAtTime(strength,t);g.gain.exponentialRampToValueAtTime(.0001,t+len);
 if(tone){
  a=audio.createOscillator();a.frequency.setValueAtTime(freq,t);a.frequency.exponentialRampToValueAtTime(freq*.52,t+len);a.connect(g)
 }else{
  a=audio.createBufferSource();a.buffer=noiseBuf;let f=audio.createBiquadFilter();f.type='lowpass';f.frequency.value=freq;a.connect(f);f.connect(g)
 }
 g.connect(volume);a.start(t);a.stop(t+len)
}
// Wordless reactions share one voice. Footsteps, movement and the breath
// envelope use the same simulation clock, including across pause and resume.
let exhaleAt=0,voiceCue=-1,lastVocal='',queuedCue=0,vocalUntil=0;
function hush(){
 if(track){try{track.stop()}catch(e){}track=null}
}
function vocalSample(group,gain,rate){
 if(!audio||prefs.mute)return false;
 const n=group==='effort'?6:3;
 let index=Math.floor(Math.random()*n);
 if(group+index===lastVocal)index=(index+1)%n;
 const name=group+index;
 if(!recordings[name])return false;
 hush();lastVocal=name;
 track=sound(name,gain,null,rate);
 vocalUntil=now+recordings[name].duration/rate;
 if(typeof p!=='undefined'&&p){p._vocalSpeakUntil=vocalUntil;p._vocalKind=group==='effort'?'effort':'breath';}
 return true
}
function voice(i,urgent=false){
 if(typeof playEthanVocal==='function'&&(i===0||i===2||i===3||i===4)){
  const cat=(p.hp<=0||p.out)?'death':(i===0||p.pain>60||p.burns>1)?'agony':i===3?'panic':'hit';
  if(urgent||voiceTimer<=0){voiceTimer=cat==='death'?1.8:cat==='agony'?1.15:0.75;if(p){p._vocalSpeakUntil=now+(cat==='agony'?1.35:0.85);p._vocalKind=cat==='agony'?'scream':'effort';}playEthanVocal(cat,p,urgent);return;}
 }
 if(prefs.mute||!audio)return;
 const exert=i===2||i===9||i===13;
 if(!urgent&&((!exert&&voiceTimer>0)||(exert&&now+0.12<vocalUntil&&lastVocal.startsWith('effort'))))return;
 const sharp=i===3||i===6||i===2,group=exert?'effort':'breath';
 let gain=exert?(i===13?.33:.51):sharp?.47:.27,rate=sharp?1.13:i===4?.86:1;
 if(!vocalSample(group,gain,rate)){
  voiceCue=i;queuedCue=now+2;return
 }
 voiceTimer=urgent?4:7;voiceCue=-1;exhaleAt=vocalUntil+.33
}
function breatheTick(){
 if(!audio||prefs.mute||p.out>0)return;
 if(voiceCue>=0&&now<queuedCue){voice(voiceCue,true);return}
 const g=player.gait;
 if(!g||exhaleAt>now||vocalUntil>now)return;
 const effort=clamp(g.effort*.72+(100-p.stamina)*.006+p.panic*.006+p.cold*.0016);
 if(effort<.23)return;
 const rate=.83+.4*effort;
 if(vocalSample('breath',.045+.265*effort,rate)){
  exhaleAt=now+2.19-1.23*effort+Math.random()*.16;
  g.breath=PI*.5
 }
}
const CITY_PATROL_LOOP=[
 {x:-21,z:-18},{x:0,z:-18},{x:21,z:-18},
 {x:21,z:0},{x:0,z:0},{x:-21,z:0},
 {x:-21,z:10},{x:0,z:10},{x:21,z:10}
];
window.CITY_PATROL_LOOP=CITY_PATROL_LOOP;

function spawnCityDynamicEnemies(){
 const streetSamples=[-18,-12,-6,0,6,12,18];
 const raw=(typeof cityVantageSpots!=='undefined'&&cityVantageSpots.length)?cityVantageSpots:[];
 const scored=raw.map(sp=>{
  const fx=sin(sp.bearing), fz=-cos(sp.bearing);
  const eyePt=V(sp.x+fx*0.92, sp.y+1.45, sp.z+fz*0.92);
  let hits=0;
  for(const sz of streetSamples){
   if(trace(eyePt, V(0, 1.45, sz), 0) > 0.99) hits++;
  }
  return Object.assign({}, sp, {losHits:hits, losTotal:streetSamples.length});
 });
 let pool=scored.filter(sp=>sp.losHits>=4);
 if(pool.length<2) pool=scored.filter(sp=>sp.losHits>=2);
 if(pool.length<2) pool=scored.slice();

 let mgSpot=null, snSpot=null;
 if(pool.length){
  mgSpot=pool[Math.floor(Math.random()*pool.length)];
  const diffBld=pool.filter(sp=>sp.buildingId!==mgSpot.buildingId);
  const snPool=diffBld.length?diffBld:pool.filter(sp=>sp.id!==mgSpot.id);
  snSpot=snPool.length?snPool[Math.floor(Math.random()*snPool.length)]:mgSpot;
 }

 if(typeof cityMgMounts!=='undefined') cityMgMounts.length=0;
 if(mgSpot){
  const fx=sin(mgSpot.bearing), fz=-cos(mgSpot.bearing);
  if(typeof cityMgMounts!=='undefined'){
   cityMgMounts.push({x:mgSpot.x+fx*0.55, y:mgSpot.y+1.08, z:mgSpot.z+fz*0.55, yaw:mgSpot.bearing, kind:'bld'});
  }
  if(typeof buildMountedMgRigs==='function') buildMountedMgRigs();
  spawn('mg', mgSpot.x, mgSpot.z, mgSpot.y, {
   bearing:mgSpot.bearing, mgBearing:mgSpot.bearing, yaw:mgSpot.bearing,
   mountedMg:true, hp:115, vantageId:mgSpot.id, buildingId:mgSpot.buildingId
  });
 }
 if(snSpot){
  spawn('sniper', snSpot.x, snSpot.z, snSpot.y, {
   bearing:snSpot.bearing, yaw:snSpot.bearing,
   hp:100, vantageId:snSpot.id, buildingId:snSpot.buildingId
  });
 }

 // 1 roaming patrol squad of 1..4 soldiers (random count each run)
 const patrolCount=1+Math.floor(Math.random()*4);
 const farIndices=[];
 for(let i=0;i<CITY_PATROL_LOOP.length;i++){
  const wp=CITY_PATROL_LOOP[i];
  if(hypot(wp.x-(p?p.x:-2.2), wp.z-(p?p.z:19.5))>=15) farIndices.push(i);
 }
 const startIdx=farIndices.length?farIndices[Math.floor(Math.random()*farIndices.length)]:0;
 const startWp=CITY_PATROL_LOOP[startIdx];
 const dir=Math.random()<0.5?1:-1;
 const offsets=[[0,0],[-1.5,1.2],[1.5,1.2],[0,2.3]];
 for(let i=0;i<patrolCount;i++){
  const ox=offsets[i][0], oz=offsets[i][1];
  const squadKind=(patrolCount>=3&&i===0)?'commander':'soldier';
  spawn(squadKind, startWp.x+ox, startWp.z+oz, 0, {
   patrolSquad:true, patrolIdx:startIdx, patrolDir:dir, patrolSlot:i
  });
 }
 window._cityV036Spawns={
  mg:mgSpot, sniper:snSpot, patrolCount, patrolStart:startWp,
  validated:scored.map(v=>({id:v.id, buildingId:v.buildingId, losHits:v.losHits, losTotal:v.losTotal}))
 };
}
window.spawnCityDynamicEnemies=spawnCityDynamicEnemies;

function startSim(save){
 hush();exhaleAt=vocalUntil=voiceTimer=0;voiceCue=-1;
 const _isLab=typeof isTestLab==='function'&&isTestLab();
 const _isNw=typeof isNorway==='function'&&isNorway();
 const _sx=_isLab?0:(_isNw?(typeof NW_DROP!=='undefined'?NW_DROP.x:-26):-2.2);
 const _sz=_isLab?0:(_isNw?(typeof NW_DROP!=='undefined'?NW_DROP.z:42):19.5);
 const _sy=_isNw?terrainY(_sx,_sz):0;
 p={nextUid:1,mission:typeof currentMission!=='undefined'?currentMission:'city',brush:[0,0,0],loss:0,x:_sx,y:_sy,z:_sz,dirt:0,smeared:0,blood:0,flee:0,escape:[],cooldown:0,sinceHit:0,autoYaw:0,yaw:0,pitch:_isLab?0:-.015,under:0,v:0,step:0,striding:0,hp:250,maxHp:250,cold:_isLab?0:8,stress:_isLab?0:10,fear:0,panic:0,pain:0,belly:0,wet:_isLab?0:15,thirst:10,hunger:12,bleed:0,bleedMinor:0,bleedSerious:0,urine:0,diarrhea:0,stamina:100,injury:[0,0,0,0,0],bandage:_isLab?10:3,water:0,food:0,stance:0,home:-1,third:true,round:1,reload:0,trigger:0,aim:false,hands:false,swing:0,dodge:0,dodgeDir:0,flinch:0,kick:0,out:0,guard:_isLab?0:6,press:0,pressure:0,aid:0,stressEvent:0,lastDrop:0,alert:0,time:0,spawn:92,comeback:0,kills:0,beacons:[false,false,false],mk:{totalCmd:4,killedCmd:0,rallyUnlocked:false,rallyReached:false},looted:{},lootCooldown:0,voice:0};
 if(save){
  Object.assign(p,save.p);p.maxHp=250;if(save.p&&(save.p.maxHp||100)<250&&p.hp>0)p.hp=Math.min(250,p.hp*250/(save.p.maxHp||100));p.press=0;p.striding=0;p.dodge=0;
  if(p.bleedMinor==null&&p.bleedSerious==null){p.bleedMinor=p.bleed||0;p.bleedSerious=0}if(p.urine==null)p.urine=0;if(p.diarrhea==null)p.diarrhea=0;
  syncBleed(p);
  if(goneLegs(p))p.stance=2;
  for(let a of save.enemies)spawn(a.kind,a.x,a.z,a.y,a);
  for(let v of save.stains||[])stain(...v)
 }else if(_isLab){
  // Test Lab starts clean with zero automatic enemies
 }else if(_isNw){
  p.norwayZone='surface';
  if(typeof spawnNorwayEnemies==='function')spawnNorwayEnemies();
  if(typeof startNorwayOpeningCutscene==='function')startNorwayOpeningCutscene();
 }else{
  spawnCityDynamicEnemies();
 }
 // Saves from 0.3 have no loading stage. Keep the chamber empty if the old
 // reload was unfinished, and never manufacture a round on opening a save.
 if(![0,1,2].includes(p.cycle)){
  p.reload=0;p.cycle=0;p.ejected=false
 }
 if(save&&!p.out&&typeof findSafeSpot==='function'){
  const safePt=findSafeSpot(p.x,p.z,p.y,moverHeight(),p.stance===2?.36:.28,p.under,_sx,_sz);
  p.x=safePt.x;p.z=safePt.z;
   }
 p.vx=p.vz=0;player.gait=null;player.fold=p.stance===2?1:0;player.bend=p.stance===1?1:0;prepareStep(p,player);
 p.facing??=p.yaw;p.shots??=0;p.fallenAt??=-20;
 now=p.time;updateItems();createGrid();
 city.add(player.root);
 if(typeof ensureHitZones==='function')ensureHitZones(p);applyLoss(player,p.loss);
 if(p.out&&!p.captive){p.out=1;startRag(p,player);loadPose(player,save?.pose,p.under)}
 for(let [i,a] of enemy.entries()){
  if(a.mudLevel>0.06&&typeof applyNpcMudTier==='function')applyNpcMudTier(a,a.model,typeof npcMudTierFor==='function'?npcMudTierFor(a.mudLevel):1);
  if(a.holes?.length&&typeof refreshDamage==='function')refreshDamage(a,a.model);
  if(a.dead){
   if(a.trauma&&!a.loss)a.loss=a.lost===3?1:8;
   applyLoss(a.model,a.loss);startRag(a,a.model);loadPose(a.model,save?.bodies?.[i],0)
  }
 }
 if(save?.clones&&typeof restoreClonesState==='function')restoreClonesState(save.clones);
 if(save?.bloodPuddles&&typeof restoreBloodState==='function')restoreBloodState(save.bloodPuddles);
 if(save?.impacts&&typeof restoreImpactsState==='function')restoreImpactsState(save.impacts);
 if(p.bandagedZones?.length&&typeof restoreBodyBandages==='function')restoreBodyBandages(p,player);
 if(!save)reminder=6;scenarioStart();loadMud(save?.mud);
}
function updateItems(){
 for(let a of places){
  if(a.kind==='beacon'){let col=p.beacons[a.id]?0x75f5d2:0xff9545;a.core.material.color.setHex(col);a.lamp.material.color.setHex(col)}
  if(a.kind==='loot')a.obj.visible=!p.looted[a.id]
 }
}
function _isOverStairHole(x,z,y){
 if(y<0.5||typeof stairs==='undefined')return false;
 for(const st of stairs){
  if(!st.v023)continue;
  if(abs(max(st.y0,st.y1)-y)>0.35)continue;
  const along=st.axis==='x'?x:z, across=st.axis==='x'?z:x, ac=st.axis==='x'?st.z:st.x;
  const dir=st.a1>=st.a0?1:-1, span=abs(st.a1-st.a0);
  const hA0=min(st.a0,st.a0+dir*span*.78), hA1=max(st.a0,st.a0+dir*span*.78);
  if(abs(across-ac)<st.halfW+.32&&along>hA0-.32&&along<hA1+.22)return true;
 }
 return false;
}
function spawn(kind,x,z,y,state){
 let a={x,z,y,kind,isCommander:kind==='commander',hp:kind==='commander'?145:kind==='mg'?105:82,injury:[0,0,0,0,0],step:0,striding:0,yaw:(kind==='soldier'||kind==='commander')?ran(-PI,PI):PI,wait:ran(.5,2),pause:ran(0,4),watch:0,alert:0,lastX:x,lastZ:z,see:0,burst:0,fire:ran(1.2,3),grenade:ran(6,14),swing:0,wind:0,chain:0,flinch:0,close:false,bleed:0,reload:0,action:0,life:0,scan:0,check:0,path:[],nav:0};
 if(state)Object.assign(a,state);
 if(typeof ensureHitZones==='function')ensureHitZones(a);
 if(kind==='mg'){
  a.mountedMg=true;
  a.mgBearing=a.mgBearing??a.bearing??PI;
  a.bearing=a.mgBearing;
  a.yaw=a.mgBearing;
  if(!a.mgPos)a.mgPos={x:a.x+sin(a.mgBearing)*0.82,y:a.y+1.16,z:a.z-cos(a.mgBearing)*0.82};
 }
 // v0.25 hotfix: validate spawn position against ALL walls, stairs, guardrails, furniture & upper-floor stair holes!
 if(!a.dead&&a.hp>0&&typeof collides==='function'){
  const u=a.under||0, rad=0.38;
  const isBlocked=(sx,sz,sy)=>!!collides(sx,sz,sy,1.64,rad,u)||_isOverStairHole(sx,sz,sy);
  if(isBlocked(a.x,a.z,a.y)){
   let found=null;
   for(let r=0.35;r<=3.6&&!found;r+=0.35){
    for(let k=0;k<16;k++){
     const ang=(k/16)*TAU, nx=a.x+cos(ang)*r, nz=a.z+sin(ang)*r;
     const ny=(!u&&typeof isNorway==='function'&&isNorway())?terrainY(nx,nz):a.y;
     if(!isBlocked(nx,nz,ny)){found={x:nx,z:nz,y:ny};break;}
    }
   }
   if(found){a.x=found.x;a.z=found.z;a.y=found.y;a.lastX=found.x;a.lastZ=found.z;}
   else if(!state?.uid){return null;} // never spawn an enemy stuck inside a wall or stair block!
  }
 }
 if(kind==='commander')a.isCommander=true;
 if(!a.uid&&p)a.uid=p.nextUid++;kit(a);a.model=person(false,kind);if(typeof WW2Weapons!=='undefined')WW2Weapons.initNpcWeaponState(a);
 if(a.isCommander&&typeof attachCommanderAccents==='function')attachCommanderAccents(a.model);
 if(a.mountedMg&&typeof bindMountedGunner==='function')bindMountedGunner(a);
 city.add(a.model.root);enemy.push(a);return a
}
function collides(x,z,y,h,r=.28,floor=0){
 if(typeof isNorway==='function'&&isNorway()){if(x<-48||x>52||z<-80||z>36)return true;}
 else if(floor===1){if(abs(x)>25.5||z>24.5||z<-24.5)return true;}
 else{if(abs(x)>36.8||z>36.0||z<-36.0)return true;}
 for(let b of solids[floor]){
  // v0.23 hotfix: cheap bounds rejection first; ramp() scans every stair, so only run it for solids that overlap.
  if(b.top<=y+.04||b.base>=y+h||x+r<=b.l||x-r>=b.r||z+r<=b.n||z-r>=b.s)continue;
  if(b.kind==='stair'&&ramp(x,z,.06,y)>=0&&abs(ramp(x,z,.06,y)-y)<.34)continue;
  if(b.kind==='floor'&&ramp(x,z,.04,y)>=0&&abs(ramp(x,z,.04,y)-y)<.27)continue;
  return b
 }
 if(typeof BlackRainHitboxes!=='undefined'){
  const ex=BlackRainHitboxes.collidesExact(x,z,y,h,r,floor);
  if(ex)return ex;
 }
 return false
}
function findSafeSpot(x,z,y,h,r=.28,floor=0,prefX=null,prefZ=null){
 if(!collides(x,z,y,h,r,floor))return {x,z};
 let best=null,bestScore=1e9;
 for(let distR=0.18;distR<=2.4;distR+=0.18){
  const dirs=distR<0.7?12:16;
  for(let k=0;k<dirs;k++){
   const ang=(k/dirs)*TAU;
   const nx=x+cos(ang)*distR,nz=z+sin(ang)*distR;
   const ny=(!floor&&typeof isNorway==='function'&&isNorway())?terrainY(nx,nz):y;
   if(!collides(nx,nz,ny,h,r,floor)){
    const sc=distR+(prefX!=null?hypot(nx-prefX,nz-prefZ)*0.15:0);
    if(sc<bestScore){bestScore=sc;best={x:nx,z:nz};}
   }
  }
  if(best)return best;
 }
 if(prefX!=null&&!collides(prefX,prefZ,y,h,r,floor))return {x:prefX,z:prefZ};
 return {x,z};
}
function move(a,dx,dz,h){
 stepMove(a,dx,dz,h);
}
// Segment versus axis aligned solids. Returns fractional distance to the first contact.
function trace(A,B,floor=0){
 let s=1,dx=B.x-A.x,dy=B.y-A.y,dz=B.z-A.z;
 const ix=1/(dx||.000001),iy=1/(dy||.000001),iz=1/(dz||.000001);
 for(let v of solids[floor]){
   let x=(v.l-A.x)*ix,X=(v.r-A.x)*ix,z=(v.n-A.z)*iz,Z=(v.s-A.z)*iz,y=(v.base-A.y)*iy,Y=(v.top-A.y)*iy;
   let t=max(0,min(x,X),min(z,Z),min(y,Y));
   if(t<s&&t<=min(max(x,X),max(z,Z),max(y,Y)))s=t;
 }
 if(typeof BlackRainHitboxes!=='undefined'){
  const ex=BlackRainHitboxes.traceHitExact(A,B,floor);
  if(ex&&ex.t<s)s=ex.t;
 }
 if(B.y<0&&!(typeof breachRampY==='function'&&(breachRampY(A.x,A.z,.35)||breachRampY(B.x,B.z,.35))))s=min(s,-A.y/dy);
 return s
}
const gw=39,gh=86,grid=new Uint8Array(gw*gh),queue=new Int32Array(gw*gh),paths=new Int32Array(gw*gh);
function index(x,z){
 if(typeof isNorway==='function'&&isNorway())return clamp(Math.round((x+48)/2.8),0,gw-1)+clamp(Math.round((z+80)/3.0),0,40)*gw;
 return clamp(Math.round((x+38)/2),0,gw-1)+clamp(Math.round((z+36)/2),0,36)*gw
}
function point(i){
 if(typeof isNorway==='function'&&isNorway())return {x:(i%gw)*2.8-48,z:Math.floor(i/gw)*3.0-80};
 return {x:(i%gw)*2-38,z:Math.floor(i/gw)*2-36}
}
function createGrid(){
 const nw=typeof isNorway==='function'&&isNorway();
 const lim=nw?gw*41:gw*37;
 grid.fill(0);
 for(let i=0;i<lim;i++){let {x,z}=point(i);grid[i]=collides(x,z,nw?terrainY(x,z):0,1.78,.35)?0:1}
}
function route(a,B){
 let start=index(a.x,a.z),best=start,tail=0,limit=1,metric=1e5;
 queue[0]=start;paths.fill(-1);paths[start]=start;
 while(tail<limit){
  let i=queue[tail++],q=point(i);let d=(q.x-B.x)**2+(q.z-B.z)**2;
  if(d<metric){metric=d;best=i;if(d<.62)break}
  for(let j of [i-1,i+1,i-gw,i+gw])if(grid[j]&&paths[j]<0){queue[limit++]=j;paths[j]=i}
 }
 let arr=[];
 for(let i=best;i!==start;i=paths[i])arr.push(point(i));
 return arr.reverse()
}

// hotfix: one bandage / one press treats only ONE wound (the most severe unbandaged bleeding one)
function woundSeverityRank(h){
 if(!h)return 0;
 return (h.evisc?4:0)+(h.open?3:0)+(h.deep?2:0)+(h.fractured?1:0)+(h.edge?3:0)+(h.r||0.03)*10;
}
function pickWorstWound(a,allowPressed){
 let best=null,bs=-1;
 for(const h of a.holes||[]){
  if(!h||h.bandaged||h.clotted)continue;
  // v0.27: never pick a wound on an amputated / missing limb segment
  if(typeof bandageZoneMissing==='function'&&typeof classifyWoundZone==='function'&&bandageZoneMissing(a,classifyWoundZone(a,h).id,h))continue;
  if(!allowPressed&&h.pressed)continue;
  const s=woundSeverityRank(h);
  if(s>bs){bs=s;best=h;}
 }
 return best;
}
function recomputeBleedFromWounds(a){
 const hs=(a.holes||[]).filter(h=>h&&!h.bandaged&&!h.clotted);
 if(!a.holes||!a.holes.length)return;
 let minor=0,serious=0;
 for(const h of hs){
  const hard=!!(h.deep||h.open||h.evisc||h.fractured||h.edge);
  const k=h.pressed?0.35:1;
  if(hard)serious+=0.7*k;else minor+=0.22*k;
 }
 a.bleedMinor=clamp(minor,0,1.5);a.bleedSerious=clamp(serious,0,5);syncBleed(a);
}
function syncBleed(a){
 a.bleedMinor=clamp(a.bleedMinor||0,0,1.5);
 a.bleedSerious=clamp(a.bleedSerious||0,0,5.0);
 a.bleed=a.bleedMinor+a.bleedSerious;
 return a.bleed
}
function addBleed(a,minor,serious){
 a.bleedMinor=clamp((a.bleedMinor||0)+(minor||0),0,1.5);
 a.bleedSerious=clamp((a.bleedSerious||0)+(serious||0),0,5.0);
 return syncBleed(a)
}
function eye(){
 const h=p.stance===2&&(p.loss&bodyBits)?.32:[1.48,1.066,.39][p.stance];
 return V(p.x,p.y+(p.sole||0)+h,p.z)
}
function moverHeight(){return [1.64,1.23,.65][p.stance]}
function facePoint(a,y=1.54){return V(a.x,a.y+(a.sole||0)+y,a.z)}
function safe(a,b,y=1){return trace(facePoint(a,y),facePoint(b,y),a.under||0)>.996}
function bang(x,z,r){
 if(p.under)return;
 const rr=max(r,46);for(let a of enemy)if(a.hp>0&&hypot(a.x-x,a.z-z)<rr){contact(a,{x,z,y:p.y},34,false);a.replan=0;a.watch=max(a.watch,.62);if(hypot(a.x-x,a.z-z)<26&&typeof raiseSquadAlarm==='function')raiseSquadAlarm(a,{x,z,y:p.y},0)}
}
function spark(A,B,blast=false){
 const m=typeof _blastSprite==='function'?_blastSprite(0xff913e,T.AdditiveBlending):sprite(city,A.x,A.y,A.z,blast?9:1.5,0xff913e);
 m.position.set(A.x,A.y,A.z);m.scale.setScalar(blast?9:1.5);
 effects.push({mesh:m,t:blast?.42:.095,fade:true,pooled:typeof _blastSprite==='function',isAdd:true});
}
function particles(){
 for(let i=effects.length-1;i>=0;i--){
  const o=effects[i],m=o.mesh;
  o.t-=dt;
  if(o.puff){m.scale.multiplyScalar(1+dt*1.1);m.position.addScaledVector(o.v,dt);o.v.multiplyScalar(1-dt*1.5)}else if(o.v){o.v.y-=9.81*dt;m.position.addScaledVector(o.v,dt);m.rotation.z+=dt*9}
  if(o.ring){m.scale.setScalar(.05+(.66-o.t)*.66);m.material.opacity=.62*o.t}else if(o.fade)m.material.opacity=o.puff?clamp(o.t*.52):clamp(o.t*7);
  if(o.t<=0||m.position.y<0){
   if(o.pooled){detachObj(m);const _sp=o.isAdd?_blastSpritePoolAdd:_blastSpritePoolNorm;if(_sp.length<24)_sp.push(m);}
   else if(o.tracer&&typeof _cloneTracerPool!=='undefined'){detachObj(m);if(_cloneTracerPool.length<40)_cloneTracerPool.push(m);}
   else if(o.ring&&typeof _recycleImpactMesh==='function'){_recycleImpactMesh(m);}
   else if(m.isSprite&&typeof recycleGlowSprite==='function'){recycleGlowSprite(m);}
   else {detachObj(m);}

   effects.splice(i,1)
  }
  if(typeof _blastLight!=='undefined'&&_blastLight&&_blastLight.intensity>0){
   _blastLight.userData.life=(_blastLight.userData.life||0)-dt;
   _blastLight.intensity=_blastLight.userData.life>0?7.5*(_blastLight.userData.life/.28):0;
  }
 }
}
// v0.18: Military armor on Fuse soldiers — Ethan's weapons (rifle/knife/fists) cannot penetrate helmet, vest, or kneepads!
function enemyArmorZone(a,region,mark){
 if(!a||a===p||a.isClone||!a.model?.isFuse)return null;
 // 1. Helmet (каска): Fuse Hat group OR top/back/upper-sides of head; front exposed face, jaw & neck remain penetrable!
 if(mark?.matGroup==='Hat')return 'helmet';
 if(region===0||mark?.headHit||mark?.bone===4){
  if(mark?.face){
   const fx=mark.face[0],fy=mark.face[1],fz=mark.face[2];
   if(fy>0.055||fz>0.015||(abs(fx)>0.068&&fy>0.01))return 'helmet';
  }
  return null;
 }
 // 2. Body armor vest (бронежилет): chest/ribcage/upper-back plate (y 1.13..1.44, |x|<=0.175); lower abdomen & arms remain penetrable!
 const b=mark?.bone;
 const my=mark?.y;
 const mx=mark?.x||0;
 if((b===2||b===3||region===1)&&(my==null||(my>=1.13&&my<=1.44&&abs(mx)<=0.175))){
  if(b===8||b===9||b===10||b===14||b===15||b===16)return null;
  return 'vest';
 }
 // 3. Kneepads (колени): knee joint band around y 0.39..0.56 (rest[6].y=0.4615); thighs & shins remain penetrable!
 if((region===4||b===5||b===6||b===7||b===11||b===12||b===13)&&my!=null&&my>=0.39&&my<=0.56){
  return 'knee';
 }
 return null;
}
window.enemyArmorZone=enemyArmorZone;
function hit(a,i,power,bloody=true,bullet=false,mark=null,attacker=null){
 let dmg=power*dmgScale[i],me=a===p,isCl=!!a.isClone;
 if(a.hp<=0||me&&(p.out>0||p.guard>0||window._labGodMode))return;
 // v0.18: Armor ricochet for Ethan & clone weapons (rifle, knife, fists) against military helmet/vest/knees
 if(!me&&!isCl&&bloody&&(!attacker||attacker===p||attacker.isClone)){
  const armorZ=enemyArmorZone(a,i,mark);
  if(armorZ){
   a.flinch=.18;a.watch=1;if(typeof raiseSquadAlarm==='function')raiseSquadAlarm(a,attacker||p,0);else contact(a,attacker||p,55,true);a.replan=0;
   const pt=mark?._worldPt?V(...mark._worldPt):facePoint(a,armorZ==='helmet'?1.58:armorZ==='vest'?1.24:.48);
   const nrm=mark?._worldN?V(...mark._worldN):V(-sin(a.yaw),0.15,cos(a.yaw)).normalize();
   if(typeof spawnMaterialImpact==='function')spawnMaterialImpact(pt,nrm,'metal',a.under||0,false,true);
   fx(1480+rand()*520,.085,.22,false);fx(2280+rand()*580,.05,.14,false,.014);
   return;
  }
 }
 if(me&&bullet){
  p.shots++;
  dmg=i===0||p.shots>=6?(p.maxHp||250):min(15,max(0,p.hp-1))
 }
 sound('hit'+Math.floor(Math.random()*3),me?.51:.41/max(1,dist(a,p)*.33),a,.87);
 if(bloody)sound('wet'+Math.floor(Math.random()*3),me?.24:.35/max(1,dist(a,p)*.4),a,.96,.04);
 a.injury[i]=min(1,a.injury[i]+dmg/78);a.hp=max(0,a.hp-dmg);
 a.lastRegion=i;a.flinch=.42;if(!me&&!isCl&&typeof raiseSquadAlarm==='function')raiseSquadAlarm(a,attacker||p,0);
 if(bloody&&(me||dist(p,a)<2.22))p.blood=clamp((p.blood||0)+(me?.0065:.003)*dmg);
 if(bloody){
  // hotfix: ordinary rifle/pistol hits leave small bullet holes; large torn wounds only on heavy/repeated hits
  const priorNear=mark&&(a.holes||[]).some(h=>!h.edge&&hypot((h.x||0)-(mark.x||0),(h.y||0)-(mark.y||0),(h.z||0)-(mark.z||0))<.07);
  // v0.27: slightly fewer big/deep wounds — ordinary hits stay small wounds with blood trails
  const heavyHit=power>=40||!bullet&&power>=32||priorNear&&power>=28;
  if(mark&&heavyHit){
   const az=typeof anatomicalZoneAt==='function'?anatomicalZoneAt(mark):null;
   const ev=az?.evisc&&power>=40?az.evisc:(i===2&&power>=44?'abdomen_mid':(i===1&&power>=46?'chest_l':null));
   const isHeavy=true;
   mark={...mark,deep:isHeavy||!!ev,open:!!ev||((i===1||i===2)&&power>=31),evisc:ev,zoneId:az?.id,zoneCode:az?.code,zoneLabel:az?.label,boneKey:az?.boneKey,fractured:power>=28}
  }
  if(!mark&&!me&&i===1&&p.knife&&power>=40&&dist(p,a)<2.1)
   mark={x:.05,y:1.012,z:-.105,bone:1,deep:true,open:true};
  wound(a,i,dmg>37,mark);
  if(typeof reopenBandageNear==='function'&&a.bandagedZones?.length)reopenBandageNear(a,mark)
 }
 const severed=localTrauma(a,mark,bullet,bloody,power);
 if(severed){
  if((!me&&!isCl)||vital(a))a.hp=0;
  else if(me){a.hp=max(20,a.hp);if(goneLegs(a)){a.stance=2;a.aim=false;buttons()}}
  else if(isCl){if(goneLegs(a)){a.stance=2;a.aim=false}}
 }
 const newestHole=a.holes?.[0];
 const seriousHit=severed||!!(newestHole&&(newestHole.deep||newestHole.open||newestHole.evisc||newestHole.fractured||newestHole.edge))||power>=36;
 if(me){
  p.pain=clamp(p.pain+dmg*1.12,0,100);p.fear=min(100,p.fear+26);p.stress=min(100,p.stress+16);
  if(bloody){
   if(seriousHit)addBleed(p,0,bullet?.62+power*.012:.85+power*.018);
   else addBleed(p,bullet?.18:.24+power*.005,0)
  }
  p.press=0;p.sinceHit=3.6;p.aim=false;
  say('Ранение · '+woundsRU[i]+(p.bleedSerious>0?'  /  СЕРЬЁЗНАЯ КРОВЬ · БИНТ':p.bleedMinor>0?'  /  мелкая кровь':''));
  voice(2);p.alert=.52;
  if(p.hp<=0)knockOut();
 }else if(isCl){
  a._minHp=min(a._minHp??100,a.hp);a.hp=a._minHp;
  a.pain=clamp((a.pain||0)+dmg*1.05,0,100);
  if(attacker&&typeof registerCloneAttacker==='function')registerCloneAttacker(a,attacker);
  if(bloody){
   if(seriousHit)addBleed(a,0,bullet?.62+power*.012:.85+power*.018);
   else addBleed(a,bullet?.18:.24+power*.005,0);
  }
  if(a.hp<=0&&typeof killClone==='function')killClone(a);
 }else{
  a._minHp=min(a._minHp??100,a.hp);a.hp=a._minHp;
  a.watch=1;contact(a,attacker||p,8,true);a.replan=0;
  if(bloody)addBleed(a,seriousHit?0:.35,seriousHit?1.15:0);
  else addBleed(a,.04,0);
  if(!attacker||attacker===p)hitMark=.16;if(!a.hp)kill(a)
 }
}
function kill(a){
 if(a.dead)return;
 a.hp=0;a.dead=true;a.throwPlan=null;if(p.duty?.id===a.uid)endDuty();a.life=55;p.kills++;startRag(a,a.model);
 if(a.kind==='soldier'&&rand()<.23)a.drop=true;
}
function knockOut(){
 if(p.out>0)return;
 pair=null;p.out=1;
 p.vx=p.vz=0;interruptReload();p.hp=0;p.flee=0;p.aim=false;p.swing=0;p.press=0;p.running=false;p.striding=0;p.comeback++;clearTouch();
 p.fallenAt=p.time;p.alert=0;startRag(p,player);p._deathX=p.x;p._deathZ=p.z;p._deathY=p.y;loseWeapon();chooseDuty();$('skip').hidden=false;saveGame();
}
function awake(){
 if(!readyToRise())return;
 const hip=player.rag?.n[0];
 // hotfix: stand up exactly where the body lies (death spot), never glide in from a clamped map chunk
 if(hip&&Number.isFinite(hip.x)&&Number.isFinite(hip.z)){
  p.x=hip.x;p.z=hip.z;
  if(!p.under){
   {const rr=ramp(p.x,p.z),ef=typeof edgeFloorAt==='function'?edgeFloorAt(p.x,p.z,hip.y):-1;p.y=rr>=0?rr:(ef>=0?ef:(insideRoom(p.x,p.z)&&hip.y>slabTop-.05?slabTop:0));}
  }
 }else if(p._deathX!=null){p.x=p._deathX;p.z=p._deathZ;}
 const _wantStance=goneLegs(p)?2:(collides(p.x,p.z,p.y,1.23,.28,p.under)?2:1);
 const _safeWake=findSafeSpot(p.x,p.z,p.y,[1.64,1.23,.65][_wantStance],_wantStance===2?.36:.28,p.under,p._deathX,p._deathZ);
 p.x=_safeWake.x;p.z=_safeWake.z;
 p.vx=p.vz=0;
 if(p.duty)endDuty(enemy.find(a=>a.uid===p.duty.id));rejoin();rememberRise(player);clearRag(player);p.shots=0;p.out=0;p.hp=p.maxHp||250;p.panic=min(52,p.panic);
 p.alert=p.sinceHit=p.flinch=p.v=0;p.cooldown=12;p.guard=3;p.stance=_wantStance;
 // v0.12: any leg loss forces crawling — never hop on one leg
 if(goneLegs(p))p.stance=2;
 // Initialize fold/bend to match target stance so riseBlend inertializes cleanly without snapping through upright A-pose
 player.fold=p.stance===2?1:0;player.bend=p.stance===1?1:0;
 p.impulseX=p.impulseZ=0;player.gait=null;prepareStep(p,player);buttons();
 voice(6,true);say(p.lostGun?'Винтовка на земле · отметка на карте':p.loss?lossName(p):p.bleed?'Зажмите рану или используйте бинт':'Итан поднялся',2);saveGame()
}
function reload(){return startStroke()}
function fire(){
 if(!playing||pair||p.flee||p.out>0||p.press||p.swing||p.trigger>0||p.reload)return;
 if(p.hands||p.lostGun||goneArms(p)){melee();return}
 if(!p.round){awakeHud=p.time+2.35;if(!p.cycle){fx(1600,.075,.22);voice(12)}return}
 faceForward();
 let start=camera.position.clone(),dir=camera.getWorldDirection(V());
 let spread=(p.aim?.0018:.008)+p.striding*.015+p.injury[3]*.009+p.panic*.00007;
 dir.x+=ran(-spread,spread);dir.y+=ran(-spread,spread);dir.normalize();
 let end=start.clone().addScaledVector(dir,84);
 const target=nearestBody(p,start,end);
 launchProjectile(target?.point||end,dir);
 resetReload();p.trigger=.34;p.kick=1;awakeHud=p.time+2.6;
 if(p.norwayParachute&&typeof norwayOnAirborneShot==='function')norwayOnAirborneShot();
 if(recordings['w_delisle_shot']){sound('w_delisle_shot',.72,null,1,0,false);}
 else{if(window._cinemaAudio)window._cinemaAudio.playGunshot('rifle22',p,p,p.yaw);sound('22',.42,null,1,0,false);}
 bang(p.x,p.z,11);p.stress=min(100,p.stress+3)
}
function melee(){
 if(!playing||pair||p.swing||p.out||p.press||p.dodge)return;
 if(p.reload)interruptReload();
 if(goneArms(p)===3&&(goneLegs(p)||p.stance!==0)){say('Нет опоры для удара');return}
 if(p.stamina<16){say('Нужно отдышаться');return}
 p.attack=goneArms(p)===3?'kick':p.knife?'knife':!p.hands?'stock':!goneLegs(p)&&p.stance===0&&p.attack==='fist'&&now-p.hitTime<1.66?'kick':'fist';
 p.hitTime=now;
 faceForward();p.aim=false;p.stamina-=p.hands?16:23;p.duration=(p.hands?.67:.84)*(1+p.panic*.003);p.swing=p.duration;p.contact=false;
 fx(550,.23,.08);voice(13);bang(p.x,p.z,6)
}
function connect(){
 let best=p.hands?1.65:2.05,foe=null;
 const cl=typeof clones!=='undefined'?clones:[];
 const cands=p.under?[]:[...enemy,...cl];
 for(let a of cands){
  const dead=a.hp<=0||a.dead;
  let ax=a.x,az=a.z,ay=a.y;
  if(dead&&liveRig(a)?.rag?.n?.[2]){const rp=liveRig(a).rag.n[2];ax=rp.x;az=rp.z;ay=rp.y;}
  let d=hypot(ax-p.x,az-p.z),ang=abs(turn(atan2(ax-p.x,p.z-az)-p.yaw));
  if(abs(ay-p.y)<1.7&&d<best&&ang<1.25&&(dead||safe(p,a))){foe=a;best=d}
 }
 if(foe){
  if(foe.hp<=0||foe.dead){
   const f=liveRig(foe);if(f)f._frozenPose=false;
   const pt=f?.rag?.n?.[2]?f.rag.n[2].clone():facePoint(foe,.3);
   const dir=V(sin(p.yaw),-.35,-cos(p.yaw)).normalize();
   const mk={bone:2,x:0,y:1.15,z:0,_worldPt:pt.toArray(),_worldN:dir.clone().negate().toArray()};
   if(typeof isArmoredMilitaryHit==='function'&&isArmoredMilitaryHit(foe,1,mk)){
    if(typeof spawnMaterialImpact==='function')spawnMaterialImpact(pt,dir.clone().negate(),'metal',0,false,true);
    sound('hit2',.48,foe,1.4);
   }else{
    wound(foe,1,false,mk);localTrauma(foe,mk,!!p.knife,true,p.knife?36:18);
    if(typeof spray==='function')spray(pt,dir,p.knife?6:3,0);
    if(typeof stain==='function')stain(pt.x,pt.z,.35,0);
    sound('hit'+(Math.floor(rand()*3)),.45,foe);
   }
   return;
  }
  let back=abs(turn(foe.yaw-p.yaw))<1.1&&foe.watch<.5,stunned=foe.flinch>.12;
  if(!p.loss&&p.hands&&best<1.48&&(back||stunned&&foe.hp<42)){
   pair={foe,t:0};p.swing=0;p.striding=foe.striding=0;foe.wind=0;clearTouch();return
  }
  const power=(back?95:p.knife?44:p.attack==='kick'?24:p.hands?12:25)*(stunned?1.66:1);
  if(!stunned&&!back&&foe.wind<=0&&rand()<.26){say('Удар заблокирован');sound('hit2',.44);return}
  hit(foe,p.attack==='kick'?2:1,power,!!p.knife||!p.hands||stunned);foe.wind=0;
  move(foe,sin(p.yaw)*.35,-cos(p.yaw)*.35,1.78);
  if(back)say('Тихая атака со спины')
 }else if(typeof BlackRainDestructible!=='undefined'&&typeof traceHit==='function'){
  const mA=V(p.x,p.y+1.05,p.z),mDir=V(sin(p.yaw),-0.08,-cos(p.yaw)).normalize();
  const mB=mA.clone().addScaledVector(mDir,2.15);
  const mh=traceHit(mA,mB,p.under||0);
  if(mh&&mh.solid&&mh.solid.ownerId){
   const mDmg=p.knife?38:p.attack==='kick'?30:!p.hands?34:22;
   BlackRainDestructible.damageByShape(mh.solid,mDmg,mh.point,mDir,false);
   if(typeof spawnMaterialImpact==='function')spawnMaterialImpact(mh.point,mh.normal,mh.matKind,p.under||0,false);
  }
 }
}
function dodge(){
 if(!playing||pair||goneLegs(p)||p.out||p.stance===2||p.press||p.dodge||p.stamina<22)return;
 interruptReload();
 p.dodge=.38;p.stamina-=22;p.dodgeDir=stick.x<-.15||keys.KeyA?-1:1;p.aim=false;fx(800,.42,.3)
}
function grenades(){
 for(let i=hazards.length-1;i>=0;i--){
  let g=hazards[i];g.t-=dt;
  if(!g.landed){g.m.rotation.x+=dt*12.74;g.m.rotation.z+=dt*5.4;
   let u=clamp((2.85-g.t)/1.6),to=(window._grTmp||(window._grTmp=new T.Vector3())).copy(g.A).lerp(g.B,u);to.y+=3.25*sin(PI*u);
   if(trace(g.m.position,to)<1)g.landed=true;else g.m.position.copy(to);
   if(u===1)g.landed=true;
  }else{
   let q=g.m.position,next=(window._grTmp||(window._grTmp=new T.Vector3())).copy(q);next.y-=dt*4.2;
   let r=trace(q,next);q.y=max(levelAt(q.x,q.z,q.y)+.066,mix(q.y,next.y,r));
   g.m.rotation.z=1.57
  }
  let pos=g.m.position,d=dist(p,pos);
  if(!p.under&&d<8&&p.out<=0)warn='ГРАНАТА  ·  '+g.t.toFixed(1);
  if(g.t<=0){
   spill(pos,3.7);fragments(pos);spark(pos,null,true);sound('blast',clamp(10/(d+1),.13,1.21),pos,.6,0,true);fx(82,1.4,.51,true);
   shockWave(pos);
   if(typeof BlackRainDestructible!=='undefined')BlackRainDestructible.blast(pos,6.0,185,0);
   detachObj(g.m);hazards.splice(i,1)
  }
 }
}
function hostileFire(a,d,tgt=p){
 if(a.rActive)return;
 const mg=a.kind==='mg',sn=a.kind==='sniper';
 const wSpec=(typeof WW2Weapons!=='undefined')?WW2Weapons.SPECS[a.weaponType||WW2Weapons.weaponTypeForKind(a.kind)]:null;
 if(wSpec&&a.mag!=null&&a.mag<=0){WW2Weapons.startNpcReload(a,false);return;}
 const tf=tgt===p?player:tgt.model;
 const wasNewBurst=!a.burst;
 if(!a.burst)a.burst=wSpec?(wSpec.burstMin===wSpec.burstMax?wSpec.burstMin:Math.floor(ran(wSpec.burstMin,wSpec.burstMax+1))):(sn?1:mg?12:3);
 a.burst--;
 if(wSpec&&a.mag!=null)a.mag=Math.max(0,a.mag-1);
 a.fire=a.burst>0?(wSpec?wSpec.fireInterval:(mg?.050:.115)):(wSpec?ran(wSpec.burstCooldown[0],wSpec.burstCooldown[1]):ran(1.6,2.8)+(sn?1.55:mg?1.15:0));
 let chance=clamp((sn?.82:mg?.46:.58)-d*(sn?.006:.011)-(tgt.striding||0)*.12-(tgt.stance||0)*.085,.12,.93);
 // v0.15: Full-body aim distribution (head/face, chest, abdomen, pelvis/groin/buttocks, arms, thighs/knees/shins)
 const roll=rand();
 const boneIdx=roll<(sn?.12:.07)?4:roll<.38?2:roll<.52?1:roll<.68?0:roll<.78?pick([8,9,14,15]):pick([5,6,7,11,12,13]);
 const land=rand()<chance;
 const gun=a.model.gun;
 a.model.root.updateMatrixWorld(true);
 tf.root.updateMatrixWorld(true);
 const A=(typeof BlackRainCullLOD!=='undefined'?BlackRainCullLOD.getLiveMuzzleWorld(a,gun,V()):(a.mountedMg?(typeof mountedMgMuzzle==='function'?mountedMgMuzzle(a):V(a.x+sin(a.yaw)*1.12,(a.mgPos?.y??(a.y+1.16)),a.z-cos(a.yaw)*1.12)):gun.userData.muzzle.getWorldPosition(V()))),B=V();
 const node=tf.r[boneIdx];
 node.getWorldPosition(B);
 if(boneIdx===0){B.y+=ran(-.06,.05);B.x+=ran(-.07,.07);B.z+=ran(-.07,.07)}
 else if(boneIdx===4){B.y+=ran(-.04,.07);B.x+=ran(-.04,.04)}
 if(!land){B.x+=ran(-1.25,1.25);B.z+=ran(-1.25,1.25);B.y+=ran(-.65,.55)}
 const end=A.clone().addScaledVector(delta(B,A).normalize(),75);
 const _sup=!!(wSpec&&wSpec.suppressed);
 if(!_sup){spark(A,null);if(window._cinemaVFX&&dist(a,p)<55)window._cinemaVFX.spawnMuzzleFlash(A,delta(B,A).normalize());}
 eject(a);
 const _vol=clamp(5.2/max(1,dist(a,p)),.10,.82);
 if(wSpec&&recordings[wSpec.shotSound]){
  sound(wSpec.shotSound,_sup?_vol*.48:_vol,a,1,0,!_sup);
  if(wSpec.burstSound&&wasNewBurst&&recordings[wSpec.burstSound])sound(wSpec.burstSound,_vol*.78,a,1,0.015,true);
 }else{
  if(!_sup&&window._cinemaAudio&&dist(a,p)<65)window._cinemaAudio.playGunshot(sn?'sniper':mg?'mg':'m16',A,p,p.yaw);
  sound(sn?'scope':'auto',_sup?_vol*.32:_vol,a,mg?.86:1,0,!_sup);
 }
 if(wSpec&&wSpec.boltSound&&a.mag>0){
  a.boltCycle=1;
  if(recordings[wSpec.boltSound])sound(wSpec.boltSound,clamp(3.2/max(1,dist(a,p)),.08,.55),a,1,0.28,false);
 }
 if(wSpec&&a.mag!=null&&a.mag<=0){a.burst=0;WW2Weapons.startNpcReload(a,false);}
 if(lineSafe(a,A,B))ordnance(patrolAmmo('5.56-bullet'),a,A,end,0,wSpec?wSpec.bulletSpeed:(sn?830:720));
 if(!land&&tgt===p){p.fear=min(100,p.fear+6);p.stress=min(100,p.stress+2);fx(2400,.18,.1)}
}
function fight(a,d,tgt=p){
 a.close=true;a.yaw=atan2(tgt.x-a.x,a.z-tgt.z);
 if(a.wind>0){
  a.wind-=dt;if(tgt===p)warn='УДАР  ·  УКЛОНИТЕСЬ';
  if(a.wind<=0){
   a.swing=.39;a.duration=.39;a.chain=(a.chain+1)%3;a.attack=a.chain?'fist':'kick';
   if(d<1.94&&(tgt.dodge||0)<=0&&a.flinch<=.06){
    const zone=pick(a.chain?[0,0,1,2,4]:[0,1,2,4]);
    if(zone===0&&tgt===p)bruise(a.chain===2?-1:1,a.chain?1:1.26);
    hit(tgt,zone,a.chain===0?23:13,false,false,null,a);
    move(tgt,.34*sin(a.yaw),-.34*cos(a.yaw),tgt===p?moverHeight():[1.64,1.23,.65][tgt.stance||0])
   }else if(tgt===p&&p.dodge>0&&d<3.4){a.flinch=.75;a.fire=1;say('Окно для контратаки',.77)}
   a.fire=max(a.fire,a.chain===0?1.24:.23);
  }
 }else if(a.fire<=0&&a.flinch<=0)a.wind=a.chain?.34:.6;
}
function reinforcement(){
 let living=enemy.filter(e=>e.hp>0);
 if(living.length>=26)return;
 const empty=nests.find(n=>!living.some(e=>e.kind===n.kind&&dist(n,e)<1)&&dist(n,p)>24);
 if(empty&&rand()<.42){spawn(empty.kind,empty.x,empty.z,empty.y,{bearing:empty.bearing??PI,yaw:empty.bearing??PI});return}
 let edges=[{x:-24.5,z:20},{x:24.5,z:0},{x:-24,z:-20},{x:24,z:-36},{x:-24,z:-76},{x:24,z:-96},{x:-24,z:-126},{x:24,z:-154}];
 let opts=edges.filter(o=>dist(p,o)>24&&!collides(o.x,o.z,0,1.8)&&(!safe(p,{...o,y:0})||dist(p,o)>37));
 if(opts.length){let a=pick(opts);spawn('soldier',a.x,a.z,0)}
}
function nearby(){
 if(p.out||p.climb)return null;
 if(typeof isNorway==='function'&&isNorway()&&typeof norwayNearestAction==='function'){const na=norwayNearestAction();if(na)return na;}
 const item=pickup();if(item)return item;
 let best=2.48,place=null;
 for(let a of places){
  const gY=typeof terrainY==='function'?terrainY(a.x,a.z):0;
  if(a.kind==='rally'&&(!p.mk?.rallyUnlocked||p.finished))continue;
  if(a.floor!==p.under||abs(p.y-gY)>1.6||a.kind==='beacon'&&p.beacons[a.id]||a.kind==='loot'&&p.looted[a.id])continue;
  let d=dist(p,a);
  if(d<best&&trace(eye(),V(a.x,gY+1,a.z),p.under)>.97){place=a;best=d}
 }
 if(!p.under)for(let a of enemy)if(a.drop&&abs(a.y-p.y)<1.54&&dist(a,p)<best){place={kind:'drop',actor:a};best=dist(a,p)}
 return place
}
function doUse(){
 if(!playing||pair||p.out||p.press)return;
 let a=nearby();if(!a)return;
 if(a.kind&&a.kind.startsWith('nw_')&&typeof norwayDoUse==='function'){norwayDoUse(a);return;}
 if(a.kind==='gun'){getWeapon();return}
 if(a.kind==='evac'){finishStory();return}
 if(a.kind==='shaft'||a.kind==='ladder'){
  if(p.climb)return;
  interruptReload();
  const goingUp=a.kind==='ladder';
  p.vx=p.vz=0;p.v=0;p.aim=false;p.stance=0;p.press=0;
  p.climb={
   dir:goingUp?1:-1,
   phase:'approach',
   t:0,
   ventX:a.x,
   ventZ:a.z,
   startX:p.x,
   startZ:p.z,
   startYaw:p.yaw,
   worldY:goingUp?SEWER_Y:0,
   rungPhase:0
  };
  buttons();fx(300,.45,.28);return;
 }else if(a.kind==='beacon'){return;}else if(a.kind==='home'){
  if(seen>.45){say('Сначала оторвитесь от патруля');return}
  p.home=a.id;cleanMud();p.wet=0;p.dirt=0;p.smeared=0;p.blood=0;p.cold=max(0,p.cold-28);p.stress=max(0,p.stress-22);p.belly=0;p.aid=8;
  voice(8);say('Ваше убежище · одежда сохнет у печи')
 }else if(a.kind==='loot'){
  p.looted[a.id]=true;p.food++;p.water++;p.bandage++;say('Найдено · вода, паёк и бинт')
 }else if(a.kind==='drop'){
  p.bandage++;a.actor.drop=false;say('Подобран бинт')
 }
 updateItems();saveGame()
}
function useBag(key,stayInGame=false){
 if(!p||p.out||p.flee)return false;
 if(key==='bandage'){
  if(goneArms(p)===3){say('Нет рук для перевязки',1.8);return false}
  if(!p.bandage){say('Нет бинтов · найдите припасы',2);return false}
  if(p.hp>=(p.maxHp||250)&&!p.bleed&&!p.bleedSerious&&!p.bleedMinor)return false;
  const hadSerious=p.bleedSerious>0;
  p.press=0;
  const target=pickWorstWound(p,true);
  if(target){target.bandaged=true;target.pressed=false;}
  recomputeBleedFromWounds(p);
  if(!target){p.bleedSerious=0;p.bleedMinor=0;syncBleed(p);}
  p._bandageTarget=target||null;
  p.hp=min(p.maxHp||250,p.hp+40);p.pain*=.5;
  p.bandage--;fx(1100,.51,.23);
  if(typeof startHealAnim==='function')startHealAnim(p,player);
  say(hadSerious?'Серьёзная рана перевязана · кровь остановлена':'Рана перевязана',2.2);
  saveGame();if(!stayInGame&&controlMode==='panel')panel('health');return true
 }
 if(!p[key])return false;
 if(key==='food')p.hunger=max(0,p.hunger-53);
 if(key==='water')p.thirst=max(0,p.thirst-55);
 p[key]--;fx(1100,.51,.23);saveGame();if(!stayInGame&&controlMode==='panel')panel('health');return true
}
function quickBandage(){return useBag('bandage',true)}
// v0.14: separate crouch and prone controls
function setStance(n){
 if(collides(p.x,p.z,p.y,[1.64,1.23,.65][n],.27,p.under)){say('Низкий потолок');return}
 p.stance=n;p.aim=false;buttons()
}
function crouchToggle(){
 if(!playing||p.out)return;
 if(goneLegs(p)){p.stance=2;p.aim=false;buttons();say('Без ноги можно только ползти');return}
 // From prone, crouch rises into a crouch; otherwise toggle stand <-> crouch
 setStance(p.stance===1?0:1)
}
function proneToggle(){
 if(!playing||p.out)return;
 if(goneLegs(p)){p.stance=2;p.aim=false;buttons();say('Без ноги можно только ползти');return}
 setStance(p.stance===2?0:2)
}
function stance(){
 if(!playing||p.out)return;
 if(goneLegs(p)){p.stance=2;p.aim=false;buttons();say('Без ноги можно только ползти');return}
 let n=(p.stance+1)%3;
 if(collides(p.x,p.z,p.y,[1.64,1.23,.65][n],.27,p.under)){say('Низкий потолок');return}
 p.stance=n;p.aim=false;buttons()
}
function vault(){
 if(!playing||pair||p.loss||p.out||p.y>.05||p.press)return;
 let x=sin(p.yaw),z=-cos(p.yaw);
 let obj;
 for(let t=.23;t<=1.32;t+=.18){
  obj=collides(p.x+x*t,p.z+z*t,0,1.61,.27,p.under);
  if(obj)break
 }
 if(!obj||obj.kind!=='vault'||p.stance===2){say(obj&&obj.kind==='crawl'?'Лягте, чтобы пролезть':'Подойдите к низкой преграде');return}
 if(p.stamina<18){say('Нужно отдышаться');return}
 interruptReload();faceForward();p.v=sqrt(21*(obj.top+.27));p.y=.05;p.stamina-=18;p.aim=false;p.vault=.63;fx(320,.38,.5)
}
function pressWound(){
 if(p.out||p.press||goneArms(p)===3)return;
 syncBleed(p);
 if(p.bleed<=0)return;
 interruptReload();p.aim=false;
 {
  const tw=pickWorstWound(p,false)||pickWorstWound(p,true);
  if(tw){tw.pressed=true;p._pressTarget=tw;}
 }
 if(p.bleedMinor>0){
  p.press=2.6;
  say(p.bleedSerious>0?'Зажимаю мелкую рану · для серьёзной нужен бинт':'Не двигайтесь · зажимаю мелкую рану',1.8)
 }else{
  p.press=2.0;
  say('Серьёзная рана — рукой не остановить, нужен бинт',2.4)
 }
}
function physiological(){
 const cover=insideRoom(p.x,p.z)&&!p.under,sr=p.home>=0?shelterRooms[p.home]:null,shelter=!!(sr&&cover&&abs(p.x-sr.x)<sr.w*.52&&abs(p.z-sr.z)<sr.d*.52&&abs(p.y-sr.y)<1.5);
 let under=p.under,safezone=shelter&&seen<.18;
 let C=(k,d)=>p[k]=clamp(p[k]+dt*d,0,k==='hp'?(p.maxHp||250):100);
 if(!under&&!cover){p.dirt=max(0,(p.dirt||0)-dt*.0016);p.smeared=max(0,(p.smeared||0)-dt*.0011);p.blood=max(0,(p.blood||0)-dt*.0014)}
 const _isMKPhys=false;
 C('wet',_isMKPhys?-.85:under?-.17:cover?shelter?-5:-.9:.62);
 C('cold',safezone?-2.6:under?-.099:cover?-.125:(.095+.0011*p.wet)-p.striding*.066);
 C('hunger',.032+p.striding*.012);C('thirst',.052+p.striding*.022);
 C('fear',seen>.45?11*seen:-3.8);C('stress',seen>.36?5.9*seen:under||safezone?-2:p.fear>52?.8:-.62);
 C('panic',p.stress>68&&p.fear>40?12:-4);
 C('belly',-.48);C('pain',p.belly>19&&p.pain<38?.8:p.bleed>1?.22:safezone?-2:-.37);
 if(p.stress>80&&p.panic>45&&p.time>p.stressEvent){
  let bowel=rand()<.4;p.wet=100;p.cold=min(100,p.cold+8);p.belly=bowel?59:31;p.stressEvent=p.time+137;
  say(bowel?'Спазм кишечника · диарея':'Стрессовое недержание · одежда промокла',5);voice(9,true)
 }
 if(p.cold>64&&p.voice<=0){voice(1);p.voice=80}
 else if(p.thirst>72&&p.voice<=0){voice(5);p.voice=65}
 else if(p.panic>46&&p.voice<=0){voice(3);p.voice=33}
 if(p.y===0&&p.panic>=61&&!p.cooldown&&!p.out)panicStart();
 syncBleed(p);
 if(typeof tickFluidTrauma==='function')tickFluidTrauma(p);
 if(p.bleed>0){
  const drain=p.bleedMinor*(p.press?.15:.65)+p.bleedSerious*(p.press?.55:1.35);
  C('hp',-drain);
  // Minor wounds clot & stop naturally on their own; serious wounds NEVER clot passively!
  if(p.bleedMinor>0){
   const prevMinor=p.bleedMinor;
   p.bleedMinor=max(0,p.bleedMinor-dt*(p.sinceHit>0?.018:.048));
   syncBleed(p);
   if(prevMinor>0&&p.bleedMinor===0&&p.bleedSerious===0)say('Мелкое кровотечение остановилось само',1.8)
  }
  p.lastDrop=p.time;
  if(p.hp<=0){knockOut();return}
 }else if(safezone||seen===0&&p.time-p.lastDrop>28){
  C('hp',safezone?1.85:p.hunger>80||p.thirst>80?.018:.147);
 }
 if(p.press>0){
  p.press=max(0,p.press-dt);
  if(!p.press){
   if(p._pressTarget&&!p._pressTarget.bandaged&&!(p._pressTarget.deep||p._pressTarget.open||p._pressTarget.evisc||p._pressTarget.fractured||p._pressTarget.edge)){
    p._pressTarget.clotted=true;
   }
   if(p._pressTarget)p._pressTarget.pressed=false;
   p._pressTarget=null;
   recomputeBleedFromWounds(p);
   if(p.bleedMinor>0){
    syncBleed(p);
    say(p.bleedSerious>0?'Мелкая рана закрыта · для серьёзной нужен бинт':'Мелкое кровотечение остановлено',2.2)
   }else if(p.bleedSerious>0){
    say('Серьёзная рана не остановилась — нужен бинт',2.4)
   }
  }
 }
 if(p.hp<(p.maxHp||250)*0.38||p.panic>32){if(beat<=0){beat=.7;fx(77,.29,.45,true);fx(62,.23,.31,true,.21)}}
}

function tickLadderClimb(){
 const cl=p.climb;if(!cl)return false;
 cl.t+=dt;
 p.vx=p.vz=0;p.striding=0;p.aim=false;
 const rungX=cl.ventX,rungZ=cl.ventZ-0.06;
 if(cl.phase==='approach'){
  const u=clamp(cl.t/0.38);
  const s=u*u*(3-2*u);
  p.x=mix(cl.startX,rungX,s);
  p.z=mix(cl.startZ,rungZ,s);
  p.yaw=turn(cl.startYaw+turn(0-cl.startYaw)*s);
  p.facing=p.yaw;
  p.striding=0.52*(1-u);
  p.step+=dt*5;
  if(u>=1){cl.phase='climb';cl.t=0;}
 }else if(cl.phase==='climb'){
  const dur=2.25;
  const u=clamp(cl.t/dur);
  const fromY=cl.dir>0?SEWER_Y:0;
  const toY=cl.dir>0?0:SEWER_Y;
  const baseY=mix(fromY,toY,u);
  const rawRung=(baseY-SEWER_Y)/0.295;
  // Subtle weight-pull modulation synced to real 0.295m rung spacing
  cl.worldY=clamp(baseY+0.011*sin(rawRung*TAU),SEWER_Y,0);
  cl.rungPhase=(cl.worldY-SEWER_Y)/0.295;
  p.x=rungX;p.z=rungZ;p.yaw=0;p.facing=0;
  p.under=cl.worldY<-1.55?1:0;
  p.y=0;
  if(u>=1){cl.phase=cl.dir>0?'clamber':'exit';cl.t=0;cl.exitStartX=p.x;cl.exitStartZ=p.z;}
 }else if(cl.phase==='clamber'){
  // v0.22: Full-skeleton clambering/scrambling off the top of the ladder onto the asphalt!
  const u=clamp(cl.t/0.95);
  const s=u*u*(3-2*u);
  const endZ=cl.ventZ+0.92;
  p.x=mix(cl.exitStartX,cl.ventX,s);
  p.z=mix(cl.exitStartZ,endZ,clamp((u-0.18)/0.82,0,1));
  p.under=0;p.y=0;
  cl.worldY=mix(-0.42,0,clamp(u/0.62,0,1));
  cl.clamberU=u;
  p.yaw=0;p.facing=0;
  if(u>=1){p.climb=null;p.y=0;saveGame();}
 }else{
  const u=clamp(cl.t/0.46);
  const s=u*u*(3-2*u);
  const endZ=cl.ventZ+0.86;
  p.x=mix(cl.exitStartX,cl.ventX,s);
  p.z=mix(cl.exitStartZ,endZ,s);
  p.under=cl.dir>0?0:1;
  cl.worldY=cl.dir>0?0:SEWER_Y;
  cl.dismountU=u;
  p.y=0;
  p.striding=0.42*(1-u);
  p.step+=dt*4.5;
  if(u>=1){p.climb=null;p.y=0;saveGame();}
 }
 return true;
}
function tickDoors(){
 if(!doors.length)return;
 for(let i=0;i<doors.length;i++){
  const d=doors[i];
  if(p&&d.pivot){
   const dVis=!p.under&&abs(p.x-d.x)<24&&abs(p.z-d.z)<24;
   if(d.pivot.visible!==dVis)d.pivot.visible=dVis;
   if(!dVis)continue;
  }
  let want=0;
  if(p&&!p.under&&abs(p.y-d.y)<1.4&&hypot(p.x-d.x,p.z-d.z)<1.65)want=1;
  if(!want){
   for(let j=0;j<enemy.length;j++){
    const e=enemy[j];if(!e.dead&&e.hp>0&&abs(e.y-d.y)<1.4&&hypot(e.x-d.x,e.z-d.z)<1.5){want=1;break;}
   }
  }
  if(!want&&typeof clones!=='undefined'){
   for(let j=0;j<clones.length;j++){
    const c=clones[j];if(!c.dead&&c.hp>0&&abs(c.y-d.y)<1.4&&hypot(c.x-d.x,c.z-d.z)<1.5){want=1;break;}
   }
  }
  d.target=want;
  const next=mix(d.open,d.target,clamp(dt*7,0,1));
  if(abs(next-d.open)>0.0005){
   d.open=next;
   d.pivot.rotation.y=d.baseRot+d.open*1.48;
  }
 }
}
function tickPlayer(){
 if(p.climb){tickLadderClimb();return;}
 if(typeof isNorwayAirborne==='function'&&isNorwayAirborne()){p.sinceHit=max(0,p.sinceHit-dt);p.cooldown=max(0,p.cooldown-dt);p.trigger=max(0,p.trigger-dt);p.kick=max(0,p.kick-dt*5);return;}
 p.sinceHit=max(0,p.sinceHit-dt);p.cooldown=max(0,p.cooldown-dt);p.aid=max(0,p.aid-dt);
 if(goneLegs(p)&&p.stance!==2){p.stance=2;p.aim=false;buttons()}
 if(p.flee>0&&(abs(stick.x)>.08||abs(stick.z)>.08||keys.KeyW||keys.KeyS||keys.KeyA||keys.KeyD)){
  p.flee=0;p.panic=min(p.panic,24);buttons();
 }
 if(p.flee>0){
  p.vx=p.vz=0;flee();p.running=!goneLegs(p);p.strafe=0;p.forward=1;
  p.flinch=max(0,p.flinch-dt);p.alert=max(0,p.alert-dt);p.kick=max(0,p.kick-dt*5);
  const _fgY=p.under?0:(typeof terrainY==='function'?terrainY(p.x,p.z):0);
  p.y=max(_fgY,p.y-dt*3.35);p.v=0;
  physiological();return
 }
 let dx=clamp(stick.x+(keys.KeyD?1:0)-(keys.KeyA?1:0),-1,1),dz=clamp(stick.z+(keys.KeyW?1:0)-(keys.KeyS?1:0),-1,1);
 let amount=hypot(dx,dz),run=!goneLegs(p)&&(amount>.91&&(!keys.KeyW||keys.ShiftLeft))&&p.stamina>5&&!p.aim&&p.stance===0;
 if(amount>.12&&p.press){p.press=0;say('Прижатие прервано')}
 if(amount>1){dx/=amount;dz/=amount}
 p.striding=clamp(amount);p.vault=max(0,(p.vault||0)-dt);
 if(!p.third||p.aim)faceForward();
 else if(amount>.11||p.swing||p.dodge||p.vault)p.facing=turn(p.facing+turn(p.yaw-p.facing)*min(1,dt*12));
 p.running=!!run;p.strafe=amount>.05?dx/min(1,amount):0;p.forward=amount>.05?dz/min(1,amount):1;
 const _crawlBase=p.stance===2?(p.forward<-0.15?0.44:0.66):1;
 const _crawlPh=(player?._crawlDist||0)*(TAU/0.62);
 const _pull=Math.max(0,Math.sin(_crawlPh));
 const _crawlStroke=p.stance===2?(0.28+1.15*_pull*_pull):1;
 let speed=mudDrag(p)*[run?3.91:2.41,1.48,_crawlBase*_crawlStroke][p.stance]*(1-p.injury[4]*.49)*(1-p.cold*.0024-p.pain*.0016-p.hunger*.001)*(p.aim?.62:1);
 if(player?.rise)speed*=0.25;
 if(goneLegs(p))speed*=(goneArms(p)===3?.45:goneArms(p)?.72:.95);
 if(p.dodge>0){dx=p.dodgeDir*.75;dz=-.52;speed=4.2}
 if(p.vault>0)dz=1;
 let x=(dx*cos(p.yaw)+dz*sin(p.yaw))*speed*dt,z=(dx*sin(p.yaw)-dz*cos(p.yaw))*speed*dt;
 const _br=typeof breachRampY==='function'?breachRampY(p.x,p.z,.08):null;
 const _gY=_br?(p.under?(_br.worldY-SEWER_Y):_br.worldY):(p.under?0:(typeof terrainY==='function'?terrainY(p.x,p.z):0));
 const _efY=p.under?-1:(typeof edgeFloorAt==='function'?edgeFloorAt(p.x,p.z,p.y):-1);
  if(p.v||(p.y>_gY+0.02&&ramp(p.x,p.z,.03,p.y)<0&&abs(p.y-slabTop)>.005&&(_efY<0||abs(p.y-_efY)>.12))){
  p.v-=10.5*dt;let Y=max(_gY,p.y+p.v*dt);
  let hit=collides(p.x,p.z,Y,moverHeight(),.27,p.under);
  if(hit&&p.v<0&&hit.top<=p.y+.15){Y=hit.top;p.v=0}
  if(Y<=_gY+0.001){Y=_gY;p.v=0}p.y=Y
 }else if(!p.under&&p.y<_gY){p.y=_gY;p.v=0}
 if(_br){
  if(!p.under&&p.y<SEWER_Y*0.5){p.under=1;p.y-=SEWER_Y;}
  else if(p.under&&p.y>-SEWER_Y*0.5){p.under=0;p.y+=SEWER_Y;}
 }
 // Stop and start under finite acceleration. Keep the dodge and vault impulses.
 if(!p.vault&&!p.dodge&&!p.v&&dt>0){
  let X=x/dt,Z=z/dt,dx=X-(p.vx||0),dz=Z-(p.vz||0);
  const decel=X*(p.vx||0)+Z*(p.vz||0)<(p.vx||0)**2+(p.vz||0)**2;
  const amount=min(1,(decel?20:13.6)*dt/max(.001,hypot(dx,dz)));
  p.vx=(p.vx||0)+dx*amount;p.vz=(p.vz||0)+dz*amount;
  x=p.vx*dt;z=p.vz*dt
 }else p.vx=p.vz=0;
 const oldX=p.x,oldZ=p.z,preVx=p.vx||0,preVz=p.vz||0;
 p.wallHitCd=max(0,(p.wallHitCd||0)-dt);
 move(p,x,z,moverHeight());
 const bx=abs(x)>0.002&&abs(p.x-oldX)<abs(x)*0.32;
 const bz=abs(z)>0.002&&abs(p.z-oldZ)<abs(z)*0.32;
 if((bx||bz)&&run&&p.stance===0&&p.wallHitCd<=0&&!p.vault&&!p.dodge){
  const preSpd=hypot(preVx,preVz);
  if(preSpd>2.55){
   let nx=bx?-Math.sign(preVx):0,nz=bz?-Math.sign(preVz):0;
   const nl=hypot(nx,nz)||1;nx/=nl;nz/=nl;
   const headOn=-(preVx*nx+preVz*nz)/preSpd;
   if(headOn>=0.62){
    const dmg=Math.round(mix(9,16,clamp((preSpd-2.55)/1.35)));
    p.hp=max(1,p.hp-dmg);
    p.pain=clamp((p.pain||0)+12,0,100);
    p.stress=clamp((p.stress||0)+10,0,100);
    p.flinch=0.42;p.lastRegion=0;p.kick=0.55;p.wallHitCd=0.95;
    p.impulseX=nx*1.2;p.impulseZ=nz*1.2;
    p.vx=nx*0.85;p.vz=nz*0.85;
    sound('hit1',0.68,p,0.78);voice(2);
    p._lastWallHitDmg=dmg;
   }
  }
 }
 if(oldX===p.x&&!(p.wallHitCd>0.9))p.vx=0;
 if(oldZ===p.z&&!(p.wallHitCd>0.9))p.vz=0;
 if(amount>.1&&!p.v){
  p.step+=dt*speed*4.5*p.striding;

 }
 p.stamina=clamp(p.stamina+dt*(run?-12:p.swing||p.dodge?0:18-p.thirst*.09-p.hunger*.05),0,100);
 for(let i of ['kick','flinch','trigger','swing','dodge','guard','alert','voice'])p[i]=max(0,p[i]-dt*(i==='kick'?4.6:1));
 if(p.swing&&!p.contact&&p.swing<=p.duration*.49){p.contact=true;connect()}
 if(p.reload&&(p.running||p.flinch>.35))interruptReload();
 if(p.reload)strokeTick();
 physiological()
}
function tick(){
 p.time+=dt;now=p.time;
 hitMark-=dt;voiceTimer-=dt;chatterTimer-=dt;beat-=dt;stepTime-=dt;nextStorm-=dt;reminder-=dt;
 seen=0;warn='';
 const _isLabTick=typeof isTestLab==='function'&&isTestLab();
 const _isNwTick=typeof isNorway==='function'&&isNorway();
 if(!_isLabTick&&!_isNwTick&&nextStorm<=0){nextStorm=ran(19,43);lightning=1;sound('sky',p.under?.15:.59,null,.95,.48)}
 if(pair)advancePair();else if(!p.out)tickPlayer();scenarioTick();
 for(let i=enemy.length-1;i>=0;i--){
  let a=enemy[i];
  if(_isNwTick&&((a.norwayZone==='bunker')!==(p.norwayZone==='bunker')))continue;
  npc(a);dirtTick(a);if(!a.dead){advanceGait(a,a.model,dt)}
 }
 if(typeof tickClones==='function')tickClones();
 if(typeof clones!=='undefined')for(const c of clones){if(!c.dead&&c.model)advanceGait(c,c.model,dt);}
 if(typeof tickHealAnims==='function')tickHealAnims();
 if(typeof tickRpAnims==='function')tickRpAnims();
 if(typeof tickHeadFragments==='function')tickHeadFragments();
 tickDoors();
 dirtTick(p);if(!window._labPaused)advanceGait(p,player,dt*(window._labTimeScale||1));breatheTick();dangerous(p);for(let i=0;i<enemy.length;i++)dangerous(enemy[i]);if(typeof clones!=='undefined'){for(let i=0;i<clones.length;i++)dangerous(clones[i]);}grenades();tickOrdnance();particles();if(typeof tickImpactVFX==='function')tickImpactVFX();if(typeof BlackRainDestructible!=='undefined')BlackRainDestructible.tick(dt);physicsTick();
 if(_isNwTick){if(typeof tickNorway==='function')tickNorway();}
 else if(_isLabTick){if(typeof tickTestLab==='function')tickTestLab();}
 else if(typeof tickCityArtillery==='function'&&typeof prefs!=='undefined'&&prefs.artillery===true){tickCityArtillery();}
 p.lootCooldown+=dt;if(p.lootCooldown>490){p.lootCooldown=0;p.looted={};updateItems()}
 if(notice>0&&(notice-=dt)<=0)$('note').textContent='';
 if(caption>0&&(caption-=dt)<=0)$('sub').textContent='';
 if(wind)wind.gain.setTargetAtTime(_isLabTick?0:(p.out?.055:p.under?.067:insideRoom(p.x,p.z)?.18:.47),audio.currentTime,.28);
 if(window._cinemaAudio){
  window._cinemaAudio.setEnvironment((_isLabTick||p.under||insideRoom(p.x,p.z))?'indoor_concrete':'outdoor_city');
  window._cinemaAudio.setMuted(!!prefs.mute);
 }
}
