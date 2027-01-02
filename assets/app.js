const icons={knife:'M3 20l6-6m-3-2 6 6m-3-5L20 2l-2 9-7 5',
 rain:'M5 14a4 4 0 0 1 0-8 6 6 0 0 1 11-1 5 5 0 0 1 3 9M9 12l-3 7m8-7-4 10m8-6-2 4',
 arrow:'M3 12h18m-8-8 8 8-8 8',book:'M3 4h6l3 2 3-2h6v16h-6l-3 2-3-2H3ZM12 6v16',
 sound:'M3 9h4l5-5v16l-5-5H3ZM16 8q4 4 0 8m3-11q7 7 0 14',
 mute:'M3 9h4l5-5v16l-5-5H3ZM16 9l6 6m0-6-6 6',
 pulse:'M1 12h5l3-8 5 16 3-8h6',
 cold:'M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3M9 20l3-3 3 3M3 11l4-1-1-4M18 18l-1-4 4-1M6 18l1-4-4-1m15-7-1 4 4 1',
 brain:'M10 21H7v-5H4l-1-3 3-5q0-6 8-6a7 7 0 0 1 6 11l-2 4v4M10 9l4-2-2 4 4-1-4 5',
 map:'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3zM9 2v17m6-14v17',pause:'M8 5v14M16 5v14',close:'M5 5l14 14M5 19 19 5',
 vault:'M4 19h6v-4h4v-4h6M5 13V5h8M5 5l8 8',aim:'M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0M14 15l7 7',
 fire:'M5 14l10-10 6-1-1 6-10 10zM15 4l5 5M3 16l5 5M1 19l4 4M9 10l5 5',
 reload:'M4 10a8 8 0 0 1 14-4l2 3m0-6v6h-6M20 14a8 8 0 0 1-14 4l-2-3m0 6v-6h6',
 crouch:'M16 5a2 2 0 1 1-4 0 2 2 0 0 1 4 0M15 10l-4-1-4 6 7 1 3 5M9 14l2 6H4m8-10 4 3 4-1',
 crawl:'M20 13a2 2 0 1 1-4 0 2 2 0 0 1 4 0M2 15l4-3 4 3h5l2 2h5M2 18h8',
 stand:'M14 5a2 2 0 1 1-4 0 2 2 0 0 1 4 0M12 9v6l4 7M12 15l-4 7M6 14l6-5 6 5',
 fist:'M4 12V6q0-3 4-2 1-3 4-1 3-1 4 2 4-1 4 3v5l-3 5v3H7v-3l-3-3zM4 10h8q2 4-4 4h3l2 3M8 4v6m4-7v5m4-3v4',
 dodge:'M11 4 3 12l8 8M21 4l-8 8 8 8',rifle:'M2 18l8-8 1 1 5-5 2 2-5 5 1 1-3 2-2-1-4 6zM17 7l5-5M7 14l4 5'
};
function icon(k){return '<svg viewBox="0 0 24 24"><path d="'+icons[k]+'"/></svg>'}
document.querySelectorAll('[data-i]').forEach(e=>e.innerHTML=icon(e.dataset.i));
const slot='blackrain01';
let saveData=null,loading=false,prev=0,frame=0,controlMode='menu',saved=true;
try{
 Object.assign(prefs,JSON.parse(localStorage.prefs||'{}'));
 saveData=typeof readMissionSave==='function'?readMissionSave(currentMission):JSON.parse(localStorage.getItem(slot));
 if(saveData?.p?.finished){saveData=null;if(typeof clearMissionSave==='function')clearMissionSave(currentMission);else localStorage.removeItem(slot);}
}catch(e){}
if(typeof renderTitleMissionSelector==='function')renderTitleMissionSelector();
else if(saveData)$('play').firstChild.textContent='ПРОДОЛЖИТЬ';
function _cleanActorForSave(a){
 if(!a||typeof a!=='object')return a;
 const out={};
 for(const k in a){
  if(k==='model'||k==='_mgRig'||k==='_glintMesh'||k==='_pressTarget'||k==='gait'||k==='rag')continue;
  const v=a[k];
  if(v&&typeof v==='object'&&(v.isObject3D||v.isBufferGeometry||v.isMaterial||v.isTexture||v.isBone||v.gunner))continue;
  if(k==='holes'&&Array.isArray(v)){
   out.holes=v.map(h=>{
    if(!h||typeof h!=='object')return h;
    const c={};
    for(const hk in h){if(hk!=='path'&&hk!=='mesh')c[hk]=h[hk];}
    return c;
   });
  }else out[k]=v;
 }
 return out;
}
function saveGame(){
 if(!p)return;
 const mId=(typeof activeWorldId!=='undefined'&&activeWorldId)||p.mission||(typeof currentMission!=='undefined'?currentMission:'city');
 const key=typeof missionSlot==='function'?missionSlot(mId):slot;
 if((typeof needFreshReset!=='undefined'&&needFreshReset)||p.finished){
  if(typeof clearMissionSave==='function')clearMissionSave(mId);else try{localStorage.removeItem(key)}catch(e){}
  saveData=null;saved=false;return;
 }
 const cleanP=_cleanActorForSave(p);
 const cleanEnemies=enemy.map(_cleanActorForSave);
 const poses=enemy.map(a=>savePose(a.model));
 const heroPose=savePose(player);
 const clonesState=typeof saveClonesState==='function'?saveClonesState():[];
 const bloodState=typeof saveBloodState==='function'?saveBloodState():[];
 const impactsState=typeof saveImpactsState==='function'?saveImpactsState():null;
 try{
  const payload={
   mission:mId,
   p:cleanP,
   mud:mId==='city'?saveMud():null,
   pose:heroPose,
   bodies:poses,
   tracks:steps.slice(-400),
   enemies:cleanEnemies,
   stains:marks.slice(-120).map(a=>a.v),
   clones:clonesState,
   bloodPuddles:bloodState,
   impacts:impactsState
  };
  localStorage.setItem(key,JSON.stringify(payload));saved=true
 }catch(e){
  try{
   localStorage.setItem(key,JSON.stringify({
    mission:mId,p:cleanP,pose:heroPose,bodies:poses,
    tracks:steps.slice(-200),enemies:cleanEnemies,
    clones:clonesState,bloodPuddles:bloodState,impacts:impactsState
   }));saved=true
  }catch(e2){saved=false}
 }
}
function buttons(){
 if(!p)return;
 $('crouchBtn').querySelector('.stanceIco').innerHTML=icon('crouch');
 $('proneBtn').querySelector('.stanceIco').innerHTML=icon('crawl');
 $('crouchBtn').classList.toggle('on',p.stance===1);
 $('proneBtn').classList.toggle('on',p.stance===2);
 $('fire').innerHTML=icon(p.knife?'knife':p.hands?'fist':'fire');
 $('hands').innerHTML=icon(p.knife?'knife':p.hands?'fist':'rifle');
 $('view').textContent=p.third?'3Л':'1Л';
 $('aim').classList.toggle('on',p.aim);
 if(typeof updateCloneButton==='function')updateCloneButton();
}
// v0.42-hotfix3: orbit camera while Ethan is downed or dead
const deathOrbit={on:false,yaw:0,pitch:0,tYaw:0,tPitch:0,dist:2.7,drag:null};
function deathOrbitDefault(){
 const off=V(.52,1.56,2.1).applyQuaternion(rotation(0,-p.yaw,0));
 deathOrbit.dist=Math.max(1.2,off.length());
 deathOrbit.yaw=deathOrbit.tYaw=Math.atan2(off.x,off.z);
 deathOrbit.pitch=deathOrbit.tPitch=Math.asin(clamp(off.y/deathOrbit.dist,-1,1));
}
function deathOrbitStep(d){
 if(!p||!p.out){deathOrbit.on=false;deathOrbit.drag=null;return null}
 if(!deathOrbit.on){deathOrbit.on=true;deathOrbit.drag=null;deathOrbitDefault()}
 const k=1-Math.exp(-max(d,.004)*12);
 let dy=deathOrbit.tYaw-deathOrbit.yaw;dy=Math.atan2(Math.sin(dy),Math.cos(dy));
 deathOrbit.yaw+=dy*k;
 deathOrbit.pitch+=(deathOrbit.tPitch-deathOrbit.pitch)*k;
 return deathOrbit;
}
function deathOrbitDrag(dx,dy){
 const k=(2.4/innerHeight)*(prefs.sens||1);
 deathOrbit.tYaw-=dx*k;
 deathOrbit.tPitch=clamp(deathOrbit.tPitch+dy*k,-0.05,1.25);
}
let closeOrbit=false,zooming=0,awakeHud=0,tapAt=-1000,tapX=0,tapY=0;
function faceForward(){
 p.facing=p.yaw;closeOrbit=false
}
function zoomFace(){
 if(!p.third||p.aim||p.out||p.flee||p.reload||p.cycle&&!goneArms(p)||p.striding>.1)return;
 closeOrbit=!closeOrbit;
 p.yaw=turn(p.facing+(closeOrbit?PI:0));p.pitch=0
}
function cameraTick(){
 if(deathOrbit.on&&(!p||!p.out)){deathOrbit.on=false;deathOrbit.drag=null} // v0.42-hotfix3: next knockdown starts from the default framing again
 animate(p,player);
 const _wOff=p.climb?(p.climb.worldY-p.y):(p.under?SEWER_Y:0);
 let E=eye();
 const E_local=E.clone();
 E.y+=_wOff;
 let third=(p.third&&!p.aim),amp=(.0018+p.cold*.000036+p.panic*.000061+p.injury[3]*.004+p.pain*.000042);
 if(p.aim||!third||p.striding>.1||p.flee||p.out||p.climb)closeOrbit=false;
 zooming=mix(zooming,+closeOrbit,1-Math.exp(-max(dt,.004)*14));
 camera.rotation.set(p.pitch+p.kick*.049+sin(now*2.1)*amp,-p.yaw+cos(now*1.4)*amp,p.flinch*.164,'YXZ');
 camera.position.copy(E);
 let fov=p.aim?36:third?61-23*zooming:68;
 if(p.climb){
  if(p.third){
   third=true;
   // Clean 3/4 rear-side framing showing Ethan's full upright body climbing rung-by-rung
   const mid=V(p.x,p.climb.worldY+1.06,p.z-0.16);
   const camY=min(p.climb.worldY+1.42,p.under?SEWER_Y+2.38:p.climb.worldY+1.42);
   const camPos=V(p.x+0.78,camY,p.z+1.78);
   camera.position.copy(camPos);camera.lookAt(mid);
  }else{
   third=false;
   player.root.updateMatrixWorld(true);
   const hd=player.r[4].getWorldPosition(V());
   camera.position.set(hd.x,hd.y+0.05,hd.z-0.06);
   camera.lookAt(V(p.x,p.climb.worldY+(p.climb.dir>0?1.72:0.75),p.z-0.36));
  }
 }else if(p.captive){
  third=true;const c=p.captive;
  const mid=V(p.x,c.phase==='carry'?1.22:1.12,p.z);
  const end=mid.clone().add(V(0,.27,2.52).applyQuaternion(rotation(0,-p.yaw,0)));
  camera.position.copy(mid).lerp(end,clamp(trace(mid,end)-.065,.24,1));camera.lookAt(mid)
 }else if(p.out){
  third=true;
  const hip=player.r[0].getWorldPosition(V());
  hip.y=max(hip.y,_wOff+(typeof terrainY==='function'?terrainY(hip.x,hip.z):0)+0.22);
  let end=hip.clone().add(V(.52,1.56,2.1).applyQuaternion(rotation(0,-p.yaw,0)));
  // v0.42-hotfix3: drag-orbit around the downed / dead body (touch or mouse)
  const ob=deathOrbitStep(dt);
  if(ob){
   const cp=Math.cos(ob.pitch);
   end=hip.clone().add(V(Math.sin(ob.yaw)*cp*ob.dist, Math.sin(ob.pitch)*ob.dist, Math.cos(ob.yaw)*cp*ob.dist));
  }
  const hipL=hip.clone();hipL.y-=_wOff;const endL=end.clone();endL.y-=_wOff;
  const cu=cameraTrace(hipL,endL,p.under,0.16);
  camera.position.copy(hip).lerp(end,clamp(cu-.08,.24,1));
  const _dFloor=_wOff+(typeof terrainY==='function'?terrainY(camera.position.x,camera.position.z):0);
  if(camera.position.y<_dFloor+0.18)camera.position.y=_dFloor+0.18;
  camera.lookAt(hip)
 }else if(third){
  let behind=.5+.5*cos(p.yaw-p.facing);
  const proneLift=p.stance===2?0.26:0;
  E.y+=proneLift-.162*behind;E_local.y+=proneLift-.162*behind;
  E.lerp(player.head.getWorldPosition(V()).add(V(0,-.038,0)),zooming);
  let q=E.clone().add(V(.49*behind*(1-zooming),-.037*behind,2.16-1.42*zooming).applyQuaternion(camera.quaternion));
  const _camBr=typeof breachRampY==='function'?breachRampY(q.x,q.z,.25):null;
  const _camFloor=_camBr?_camBr.worldY:(_wOff+(typeof terrainY==='function'?terrainY(q.x,q.z):0));
  q.y=max(_camFloor+.24,q.y);
  const qL=q.clone();qL.y-=_wOff;
  let u=cameraTrace(E_local,qL,p.under,0.16);
  camera.position.copy(E).lerp(q,u<1?max(0,u-.085):1);
  if(camera.position.distanceTo(E)<.46){third=false;player.root.updateMatrixWorld(true);const hd=player.r[4].getWorldPosition(V());camera.position.set(hd.x+sin(p.yaw)*0.15,hd.y+0.052,hd.z-cos(p.yaw)*0.15);}
 }else{
  // v0.20: Anchor 1st-person & ADS camera directly to Ethan's animated head bone, cleanly forward of chest/collar!
  player.root.updateMatrixWorld(true);
  const hd=player.r[4].getWorldPosition(V());
  const fwdOff=p.pitch<-0.55?0.19:0.15;
  camera.position.set(hd.x+sin(p.yaw)*fwdOff,hd.y+0.052,hd.z-cos(p.yaw)*fwdOff);
 }
 const wantNear=third?0.08:0.055;
 if(camera.fov!==fov||camera.near!==wantNear){camera.fov=fov;camera.near=wantNear;camera.updateProjectionMatrix()}
 camera.updateMatrixWorld();
 // v0.20: In 1st-person (!third), show exterior torso/waist/legs/feet when looking down, while hiding head,
 // collar, 3rd-person arms (no 4 hands!), internal white skeleton bones, and interior organ meshes!
 player.root.visible=true;
 const showHead=third&&!(p.loss&1);
 if(player.head)player.head.visible=showHead;
 if(player.collar)player.collar.visible=third;
 if(player.skel?.parts){for(const k in player.skel.parts){if(!third)player.skel.parts[k].visible=false;}}
 if(player.interior){for(let m of player.interior)m.visible=third?(m.userData?.isHeadWound?showHead:true):false;}
 // v0.21: True single-body 1st-person view — NO separate viewmodel! Same 3rd-person arms, hands, weapon & controls.
 for(const bi of [8,9,10,14,15,16])if(player.r[bi])player.r[bi].scale.setScalar(1);
 if(player.gun&&(p.lostGun||p.hands||p.out||p.climb))player.gun.visible=false;
 hand.visible=false;
 injuredFirstPerson();
 const _cullLOD=typeof BlackRainCullLOD!=='undefined'?BlackRainCullLOD:null;
 const _perfR=typeof BlackRainPerf!=='undefined'?BlackRainPerf:null;
 if(_cullLOD&&camera)_cullLOD.update(camera,dt);
 const _focalPx=_cullLOD?_cullLOD.getStats().focalPx:600;
 if(_cullLOD&&player){
  if(!player._lodReg){_cullLOD.registerActorLOD(player,{isHero:true});player._lodReg=true;}
  _cullLOD.updateActorLOD(player,third?camera.position.distanceTo(player.root.position):0.5,_focalPx,dt);
 }
 let _simFull=0,_simRedVis=0;
 const _enemyCull=(typeof isNorway==='function'&&isNorway())?78:50;
 for(let a of enemy){
  const _nwSame=!(typeof isNorway==='function'&&isNorway())||((a.norwayZone==='bunker')===(p.norwayZone==='bunker'));
  const _zoneOk=_nwSame&&(!!a.under===!!p.under||!!a.climb);
  const _visNow=_zoneOk&&(_cullLOD?_cullLOD.testActorVisible(a,_enemyCull):(dist(a,p)<_enemyCull));
  if(_visNow){
   if(a.model._wasCulled){a.model._wasCulled=false;a.model._lodReenterBlend=0.22;}
   if(_perfR)_perfR.setActorVisible(a.model.root,true); else a.model.root.visible=true;
   if(_cullLOD){
    if(!a.model._lodReg){_cullLOD.registerActorLOD(a.model,{isHero:false});a.model._lodReg=true;}
    _cullLOD.updateActorLOD(a.model,hypot(a.x-camera.position.x,a.z-camera.position.z),_focalPx,dt);
   }
   _simFull++;
  }else{
   a.model._wasCulled=true;
   if(_perfR)_perfR.setActorVisible(a.model.root,false); else a.model.root.visible=false;
   _simRedVis++;
  }
  if(!a.dead&&a.hp>0){
   a.model.root.position.set(a.x,a.y||0,a.z);
   if(!a.model.root.matrixWorldAutoUpdate){a.model.root.matrixWorldAutoUpdate=true;}
  }
  if(a.model.root.visible){
   const settled=a.dead&&a.model.rag&&a.model.rag.age>4;
   if(!settled||!a.model._frozenPose){
    animate(a,a.model);
    if(typeof isNorway==='function'&&isNorway()&&!a.dead&&a.norwayZone!=='bunker'&&typeof norwaySnowDepth==='function'){a.model.root.position.y-=norwaySnowDepth(a.x,a.z)*0.76;}
    if(settled)a.model._frozenPose=true;
   }
   // v0.20: Subtle realistic sniper optic glint (brief pinpoint specular flash before firing, non-neon)
   if(a.kind==='sniper'&&!a.dead&&a.glint>0.08&&a.model.gun?.userData?.muzzle){
    if(!a.model._glintMesh){
     a.model._glintMesh=new T.Sprite(new T.SpriteMaterial({color:0xf6f0dc,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending}));
     city.add(a.model._glintMesh);
    }
    a.model.root.updateMatrixWorld(true);
    const gp=a.model.gun.userData.muzzle.getWorldPosition(V());
    a.model._glintMesh.position.copy(gp).add(V(0,0.06,0));
    a.model._glintMesh.scale.setScalar(0.16+0.14*a.glint);
    a.model._glintMesh.material.opacity=a.glint*0.78;
    a.model._glintMesh.visible=true;
    if(!a.model._sniperLaser){
     const lg=new T.BufferGeometry().setFromPoints([V(0,0,0),V(0,0,1)]);
     const lm=new T.LineBasicMaterial({color:0xff4038,transparent:true,opacity:0.28,depthWrite:false});
     a.model._sniperLaser=new T.Line(lg,lm);
     a.model._sniperLaser.frustumCulled=false;
     city.add(a.model._sniperLaser);
    }
    const tgtPt=p&&!p.out?V(p.x,p.y+(p.stance===2?.38:1.35),p.z):gp.clone().add(V(sin(a.yaw)*20,-1,-cos(a.yaw)*20));
    const lp=a.model._sniperLaser.geometry.attributes.position;
    lp.setXYZ(0,gp.x,gp.y+0.05,gp.z);
    lp.setXYZ(1,tgtPt.x,tgtPt.y,tgtPt.z);
    lp.needsUpdate=true;
    a.model._sniperLaser.material.opacity=a.glint*0.32;
    a.model._sniperLaser.visible=a.glint>0.16;
   }else{
    if(a.model._glintMesh)a.model._glintMesh.visible=false;
    if(a.model._sniperLaser)a.model._sniperLaser.visible=false;
   }
  }else{
   // Keep the hidden rig on the simulated body so it cannot reappear at a stale spawn/origin.
   if(!a.dead&&a.hp>0)a.model.root.position.set(a.x,a.y||0,a.z);
   if(a.model._glintMesh)a.model._glintMesh.visible=false;
   if(a.model._sniperLaser)a.model._sniperLaser.visible=false;
  }
 }
 if(typeof clones!=='undefined')for(let c of clones){
  const cd=dist(c,p);
  const _cNwSame=!(typeof isNorway==='function'&&isNorway())||((c.norwayZone==='bunker')===(p.norwayZone==='bunker'));
  const _cZoneOk=_cNwSame&&!p.under;
  const _cVisNow=_cZoneOk&&(_cullLOD?_cullLOD.testActorVisible(c,84):(cd<84));
  if(_cVisNow){
   if(c.model._wasCulled){c.model._wasCulled=false;c.model._lodReenterBlend=0.22;}
   if(_perfR)_perfR.setActorVisible(c.model.root,true); else c.model.root.visible=true;
   if(_cullLOD){
    if(!c.model._lodReg){_cullLOD.registerActorLOD(c.model,{isHero:false});c.model._lodReg=true;}
    _cullLOD.updateActorLOD(c.model,hypot(c.x-camera.position.x,c.z-camera.position.z),_focalPx,dt);
   }
   _simFull++;
  }else{
   c.model._wasCulled=true;
   if(_perfR)_perfR.setActorVisible(c.model.root,false); else c.model.root.visible=false;
   _simRedVis++;
  }
  if(!c.dead&&c.hp>0)c.model.root.position.set(c.x,c.y||0,c.z);
  if(c.model.root.visible){
   const settled=c.dead&&c.model.rag&&c.model.rag.age>3.5;
   if(!settled||!c.model._frozenPose){
    if(!c.dead&&cd>34&&((frame+(c.uid||0))&1)){
     c.model.root.position.set(c.x,c.y,c.z);
    }else{
     animate(c,c.model);
     if(typeof isNorway==='function'&&isNorway()&&!c.dead&&!c.norwayParachute&&c.norwayZone!=='bunker'&&typeof norwaySnowDepth==='function'){c.model.root.position.y-=norwaySnowDepth(c.x,c.z)*0.76;}
     if(settled){
      c.model._frozenPose=true;
      c.model.root.traverse(o=>{if(o.isMesh)o.castShadow=false});
     }
    }
   }
  }
 }
 if(_cullLOD)_cullLOD.setSimStats(_simFull,_simRedVis);
}
const _ctR=new T.Vector3(),_ctU=new T.Vector3(),_ctA=new T.Vector3(),_ctB=new T.Vector3();
function cameraTrace(from,to,floor=0,pad=0.16){
 let u=trace(from,to,floor);
 _ctR.set(1,0,0).applyQuaternion(camera.quaternion).multiplyScalar(pad);
 _ctU.set(0,1,0).applyQuaternion(camera.quaternion).multiplyScalar(pad);
 for(let sx=-1;sx<=1;sx+=2){
  _ctA.copy(from).addScaledVector(_ctR,sx);_ctB.copy(to).addScaledVector(_ctR,sx);
  const t=trace(_ctA,_ctB,floor);if(t<u)u=t;
 }
 for(let sy=-1;sy<=1;sy+=2){
  _ctA.copy(from).addScaledVector(_ctU,sy);_ctB.copy(to).addScaledVector(_ctU,sy);
  const t=trace(_ctA,_ctB,floor);if(t<u)u=t;
 }
 return u;
}
const _bgCity=new T.Color(0x8298ab),_bgSewer=new T.Color(0x0b1820),_fogCity=new T.Color(0x859bad),_fogSewer=new T.Color(0x101e25),_bgMK=new T.Color(0x9ea9a8),_fogMK=new T.Color(0x9aa6a4);
const _skyCity=new T.Color(0xcde6ff),_gndCity=new T.Color(0x706150),_skyMK=new T.Color(0xd6e0df),_gndMK=new T.Color(0x6e6454);
function draw(){
 updateCoat();cameraTick();if(typeof isTestLab==='function'&&isTestLab()&&typeof applyTestLabCamera==='function')applyTestLabCamera();if(typeof isNorway==='function'&&isNorway()&&typeof applyNorwayCamera==='function')applyNorwayCamera();mudContact();if(typeof flushSoilUpdates==='function')flushSoilUpdates();
 scene=city;
 const isMK=false;
 const isLab=typeof isTestLab==='function'&&isTestLab();
 const isNw=typeof isNorway==='function'&&isNorway();
 if(isNw&&p&&!p.out&&!p.norwayParachute&&!p.norwayCutscene&&p.norwayZone!=='bunker'&&typeof norwaySnowDepth==='function'){player.root.position.y-=norwaySnowDepth(p.x,p.z)*0.76;}
 const depthBlend=(isMK||isLab)?0:(isNw?(p&&p.norwayZone==='bunker'?0.92:0):clamp((-camera.position.y+0.15)/1.85,0,1));
 const nearVent=!isMK&&!isLab&&!isNw&&!p.under&&(vents.some(v=>hypot(v.x-p.x,v.z-p.z)<7)||(typeof sewerBreaches!=='undefined'&&sewerBreaches.some(b=>hypot(b.x-p.x,b.z-p.z)<9)));
 cellar.visible=!isMK&&!isLab&&!isNw&&(depthBlend>0.01||!!p.under||!!p.climb||nearVent);
 if(depthBlend<0.85&&(!isLab||window._labRainOn))animateWeather();
 if(isLab){
  const pr=window._cinemaRig?window._cinemaRig.preset:null;
  city.background.setHex(pr?pr.skyHex:0xf0f2f5);
  city.fog.color.setHex(pr?pr.fogHex:0xf0f2f5);
  city.fog.density=pr?pr.fogDensity:.0022;
  if(streetLight){streetLight.color.setHex(pr?pr.hemiSky:0xffffff);streetLight.groundColor.setHex(pr?pr.hemiGround:0xc8d0da);streetLight.intensity=pr?pr.hemiInt:1.48;}
  if(viewSun)viewSun.intensity=(pr?pr.keyInt:1.25)+lightning*1.8;
  if(window._cinemaRig&&window._cinemaRig.rim)window._cinemaRig.rim.intensity=pr?pr.rimInt:0.45;
 }else if(isMK){
  const pr=window._cinemaRig?window._cinemaRig.preset:null;
  city.background.setHex(pr?pr.skyHex:0x9ab0bc);
  city.fog.color.setHex(pr?pr.fogHex:0x96a9b2);
  city.fog.density=pr?pr.fogDensity:.0115;
  if(streetLight){streetLight.color.setHex(pr?pr.hemiSky:0xcfe2ee);streetLight.groundColor.setHex(pr?pr.hemiGround:0x5c5344);streetLight.intensity=pr?pr.hemiInt:1.25;}
  if(viewSun)viewSun.intensity=pr?pr.keyInt:2.65;
  if(window._cinemaRig&&window._cinemaRig.rim)window._cinemaRig.rim.intensity=pr?pr.rimInt:0.65;
 }else if(isNw){
  const pr=window._cinemaRig?window._cinemaRig.preset:null;
  const inBk=!!(p&&p.norwayZone==='bunker');
  if(inBk){
   city.background.setHex(0x090d12);
   city.fog.color.setHex(0x0c1118);
   city.fog.density=0.022;
   if(streetLight){streetLight.color.setHex(0x637e9e);streetLight.groundColor.setHex(0x252e3a);streetLight.intensity=1.08;}
   if(viewSun)viewSun.intensity=0.14;
   if(window._cinemaRig&&window._cinemaRig.rim)window._cinemaRig.rim.intensity=0.18;
  }else{
   city.background.setHex(pr?pr.skyHex:0x070d18);
   city.fog.color.setHex(pr?pr.fogHex:0x0b1524);
   city.fog.density=pr?pr.fogDensity:0.0078;
   if(streetLight){streetLight.color.setHex(pr?pr.hemiSky:0x2d4a70);streetLight.groundColor.setHex(pr?pr.hemiGround:0x101824);streetLight.intensity=pr?pr.hemiInt:1.22;}
   if(viewSun){viewSun.color.setHex(pr?pr.keyHex:0x86b5f0);viewSun.intensity=pr?pr.keyInt:1.88;}
   if(window._cinemaRig&&window._cinemaRig.rim)window._cinemaRig.rim.intensity=pr?pr.rimInt:0.58;
  }
 }else{
  const pr=window._cinemaRig?window._cinemaRig.preset:null;
  city.background.setHex(pr?pr.skyHex:0x6f8496).lerp(_bgSewer,depthBlend);
  city.fog.color.setHex(pr?pr.fogHex:0x6b7f91).lerp(_fogSewer,depthBlend);
  city.fog.density=mix(pr?pr.fogDensity:.0255,.088,depthBlend);
  if(streetLight){streetLight.color.setHex(pr?pr.hemiSky:0x9ec0dc);streetLight.groundColor.setHex(pr?pr.hemiGround:0x3b3530);streetLight.intensity=mix(pr?pr.hemiInt:1.15,.35,depthBlend);}
  if(viewSun)viewSun.intensity=mix((pr?pr.keyInt:2.35)+lightning*3.2,.18,depthBlend);
  if(window._cinemaRig&&window._cinemaRig.rim)window._cinemaRig.rim.intensity=mix(pr?pr.rimInt:0.72,.12,depthBlend);
 }
 if(tunnelLight){tunnelLight.visible=true;tunnelLight.intensity=depthBlend>0.04?1.45*depthBlend:0;}
 if(rain)rain.visible=(isLab?!!window._labRainOn:(!isMK&&!isNw&&depthBlend<0.32));
 if(clouds)clouds.visible=!isLab&&!isNw&&depthBlend<0.65;
 flameTick();renderPuddles();
 // v0.26: Fast camera-frustum & fog-distance culling for SkinnedMesh NPCs (skin.frustumCulled=false)
 // Eliminates 200-500 wasted draw calls for off-screen / behind-camera / fog-hidden soldiers!
 if(camera&&typeof enemy!=='undefined'){
  const _cx=camera.position.x,_cz=camera.position.z;
  const _fwd=camera.getWorldDirection(window._drawFwd||(window._drawFwd=new T.Vector3()));
  const _fx=_fwd.x,_fz=_fwd.z,_fl=hypot(_fx,_fz)||1,_nx=_fx/_fl,_nz=_fz/_fl;
  const _maxD2=(isNw?78:(isLab?84:(isMK?52:38)))**2;
  const _perf=typeof BlackRainPerf!=='undefined'?BlackRainPerf:null;
  const _setVis=(r,v)=>{if(_perf)_perf.setActorVisible(r,v);else r.visible=v;};
  const _cullList=window._drawCullList||(window._drawCullList=[]);
  _cullList.length=0;
  for(let i=0;i<enemy.length;i++)_cullList.push(enemy[i]);
  if(typeof clones!=='undefined'&&clones.length){for(let i=0;i<clones.length;i++)_cullList.push(clones[i]);}
  // v0.27: corpse budget — only the 10 nearest corpses (dead clones / dead NPCs) are drawn (zero per-frame allocations)
  const _corpseKeep=window._drawCorpseSet||(window._drawCorpseSet=new Set());
  _corpseKeep.clear();
  {
   const dead=window._drawDeadBuf||(window._drawDeadBuf=[]);
   dead.length=0;
   for(let i=0;i<_cullList.length;i++){const c=_cullList[i];if(c&&c.model&&(c.dead||c.hp<=0)){const dx=c.x-_cx,dz=c.z-_cz;c._tmpD2=dx*dx+dz*dz;dead.push(c);}}
   dead.sort((q,w)=>q._tmpD2-w._tmpD2);
   for(let i=0,n=Math.min(10,dead.length);i<n;i++)_corpseKeep.add(dead[i]);
  }
  for(let _ci=0;_ci<_cullList.length;_ci++){
   const _e=_cullList[_ci],_m=_e.model;
   if(!_m||!_m.root)continue;
   if(!_e.dead&&_e.hp>0){
    _m.root.position.x=_e.x; _m.root.position.z=_e.z;
    if(!_m.root.matrixWorldAutoUpdate)_m.root.matrixWorldAutoUpdate=true;
   }
   if(!!_e.under!==!!p.under&&!p.climb){_setVis(_m.root,false);continue;}
   if((_e.dead||_e.hp<=0)&&!_corpseKeep.has(_e)){_setVis(_m.root,false);continue;}
   const _dx=_e.x-_cx,_dz=_e.z-_cz,_d2=_dx*_dx+_dz*_dz;
   if(_d2>_maxD2){_setVis(_m.root,false);continue;}
   if(_d2>20){
    const _dot=_dx*_nx+_dz*_nz;
    if(_dot<-2.5){_setVis(_m.root,false);continue;}
    // Horizontal half-FOV cone check (~68 deg) so soldiers far off to the sides aren't drawn either
    const _d=Math.sqrt(_d2);
    if(_dot<_d*0.42){_setVis(_m.root,false);continue;}
   }
   if(typeof BlackRainCullLOD!=='undefined'&&!BlackRainCullLOD.testActorVisible(_e,Math.sqrt(_maxD2))){_setVis(_m.root,false);continue;}
   _setVis(_m.root,true);
   if(_m.loadout&&_m.loadout.web)_m.loadout.web.visible=_d2<484&&!((_m.loss||0)&bodyBits);
   if(_m.gun&&!_e.mountedMg)_m.gun.visible=_m.gun.visible&&_d2<784;
   if(_m.shadow)_m.shadow.visible=_d2<1225;
   // v0.27: intact clones/NPCs never draw internal skeleton, wound interiors or idle fluid overlays
   if(_e.isClone||_m.isClone){
    const intact=!(_e.loss||_m.loss);
    const deep=(_e.holes||[]).some(h=>h&&(h.deep||h.open||h.evisc||h.fractured));
    const corpse=_e.dead||_e.hp<=0;
    if(_m.skel?.parts&&((intact&&!deep)||(corpse&&_d2>64))){for(const k in _m.skel.parts){const sp=_m.skel.parts[k];if(sp)sp.visible=false;}}
    if(_m.fluidOverlays){
     const fo=_m.fluidOverlays;
     if(fo.uMesh&&!(fo.uDeg>0.01))fo.uMesh.visible=false;
     if(fo.dMesh&&!(fo.dDeg>0.01))fo.dMesh.visible=false;
    }
    if(intact&&!deep&&_m.interior?.length)for(const im of _m.interior)if(im&&!im.userData?.isHeadWound)im.visible=false;
    if(_d2>400){if(_m.collar)_m.collar.visible=false;if(_m.kit)_m.kit.visible=false;if(_m.shadow)_m.shadow.visible=false;}
    if(corpse){
     // corpses: drop small attachments that cost draw calls (shadow, collar, kit, gun already dropped)
     if(_m.shadow)_m.shadow.visible=false;
     if(_d2>144){if(_m.collar)_m.collar.visible=false;if(_m.kit)_m.kit.visible=false;if(_m.gun)_m.gun.visible=false;}
    }
   }
  }
 }
 if(camera){
  const _px=camera.position.x,_pz=camera.position.z;
  const _doorMax2=(isMK?55:36)**2,_stairMax2=(isMK?60:38)**2,_mgMax2=(isMK?65:44)**2;
  if(typeof doors!=='undefined'){for(let i=0;i<doors.length;i++){const d=doors[i];if(d&&d.pivot){const dx=d.x-_px,dz=d.z-_pz;d.pivot.visible=(dx*dx+dz*dz)<_doorMax2;}}}
  if(typeof stairs!=='undefined'){for(let i=0;i<stairs.length;i++){const st=stairs[i];if(st&&st.mesh){const dx=st.x-_px,dz=st.z-_pz;st.mesh.visible=(dx*dx+dz*dz)<_stairMax2;}}}
  if(typeof mountedMgRigs!=='undefined'){for(let i=0;i<mountedMgRigs.length;i++){const mg=mountedMgRigs[i];if(mg&&mg.root){const dx=mg.x-_px,dz=mg.z-_pz;mg.root.visible=(dx*dx+dz*dz)<_mgMax2;}}}
  if(typeof loot!=='undefined'){for(let i=0;i<loot.length;i++){const b=loot[i];if(b&&b.obj){const dx=b.x-_px,dz=b.z-_pz;b.obj.visible=!p.looted?.[b.id]&&((dx*dx+dz*dz)<_doorMax2);}}}
 }
 if(typeof WW2Weapons!=='undefined'){WW2Weapons.tickDroppedParts(dt);if(camera)WW2Weapons.updateWeaponLODs(camera.position,camera.fov/55);}
 if(camera&&typeof BlackRainPerf!=='undefined')BlackRainPerf.updateWorldLights(camera.position);
 if(renderer.shadowMap&&renderer.shadowMap.enabled){
  const _lsp=window._lastShadowPos;
  const _shMove=_lsp?(hypot(p.x-_lsp.x,p.z-_lsp.z)>0.75):true;
  if(_shMove||(frame%6===0)){
   if(window._cinemaRig&&window._cinemaRig.updateShadowTarget)window._cinemaRig.updateShadowTarget(p.x,p.y,p.z);
   renderer.shadowMap.needsUpdate=true;
   if(_lsp){_lsp.x=p.x;_lsp.z=p.z;}else window._lastShadowPos={x:p.x,z:p.z};
  }
 }
 renderer.render(scene,camera);
 if(hand.visible){renderer.autoClear=false;renderer.clearDepth();stage.position.copy(camera.position);stage.quaternion.copy(camera.quaternion);renderer.render(stage,camera);renderer.autoClear=true}
 frame++;
}
function ui(){
 $('hud').classList.toggle('down',!!p.out);$('hud').classList.toggle('sighted',!!p.aim&&!p.out);
 $('hud').classList.toggle('afraid',p.flee>0);

 const text=(k,v)=>{if($(k).textContent!==String(v))$(k).textContent=v};
 text('danger','');text('note','');text('sub','');
 if($('missionObj'))$('missionObj').hidden=true;
 $('aim').classList.toggle('on',p.aim);
 $('hud').classList.toggle('quiet',!!p.out||(!p.striding&&p.time>awakeHud&&!p.aim));
 $('hurt').style.opacity=clamp(p.alert*1.8+(1-p.hp/(p.maxHp||250))*.38);
 $('frost').style.opacity=clamp((p.cold-32)/78);
 let ammo=reloadLabel();
 $('hud').classList.toggle('loadingRound',!!p.reload);
 $('ammo').style.setProperty('--progress',p.reload?((1-p.reload)*100).toFixed(1)+'%':'0%');
 if($('ammo').dataset.a!==ammo){$('ammo').innerHTML=ammo;$('ammo').dataset.a=ammo}
 $('ammo').classList.toggle('empty',!p.round&&!p.hands);
 syncBleed(p);
 const canUseHand=goneArms(p)!==3;
 const showAid=!p.out&&canUseHand&&(p.press>0||p.bleedMinor>0||(p.bleedSerious>0&&!p.bandage));
 $('aid').hidden=!showAid;
 text('aid',p.press?'ПРИЖАТИЕ · '+Math.ceil(p.press):p.bleedMinor>0?'ПРИЖАТЬ РАНУ':'ПРИЖАТЬ РАНУ (НЕТ БИНТА)');
 const showBandage=!p.out&&canUseHand&&(p.bleedSerious>0||(p.bleed>0&&p.bandage>0));
 $('bandageBtn').hidden=!showBandage;
 $('bandageBtn').classList.toggle('empty',!p.bandage);
 text('bandageBtn',p.bandage?'ПЕРЕВЯЗАТЬ · БИНТ ('+p.bandage+')':'НУЖЕН БИНТ (0)');
 let a=nearby();
 text('use',a?(a.label||{gun:'ПОДНЯТЬ ВИНТОВКУ',evac:'ЭВАКУИРОВАТЬСЯ',rally:'ТОЧКА СБОРА',home:a.id===p.home?'СОГРЕТЬСЯ':'ОБОСНОВАТЬСЯ',beacon:'ВКЛЮЧИТЬ МАЯК',shaft:'В КОЛЛЕКТОР',ladder:'НА УЛИЦУ',loot:'ВЗЯТЬ ПРИПАСЫ',drop:'ВЗЯТЬ БИНТ'}[a.kind]||''):'');
 $('blackout').hidden=!readyToRise()&&!p.captive;
 $('riseActions').hidden=!!p.captive;$('breakFree').hidden=p.captive?.phase!=='bound';
 if(p.captive){
  const n=Math.floor(100*p.captive.progress);
  text('breakFree','ОСЛАБИТЬ ПУТЫ  ·  '+n+' %');$('breakFree').style.setProperty('--escape',n+'%')
 }
 $('regrow').hidden=!p.loss||!!p.out||!!p.flee||!!pair;
 $('aim').hidden=$('ammo').hidden=!!(p.lostGun||goneArms(p));
 $('jump').hidden=!!p.loss;$('dodge').hidden=!!goneLegs(p);
 $('hands').hidden=goneArms(p)===3;
 $('crouchBtn').hidden=$('proneBtn').hidden=!!goneLegs(p);
 if(goneArms(p)===3){$('aid').hidden=true;$('bandageBtn').hidden=true}
 if(p.out){
  text('injuryText',p.captive?p.captive.phase==='carry'?'В плену · Итан обезоружен':'Удерживайте кнопку или нажимайте несколько раз':vital(p)?lossName(p)+' · раны сохранятся':p.duty?.id?p.duty.kind==='take'?'Патруль приближается':'Опасность · стрелок рядом':p.lostGun?'Винтовка выпала · отметка на карте':p.loss?lossName(p):'Тяжёлое ранение');
  text('skip',vital(p)?'СРАСТИСЬ':'ВСТАТЬ')
 }
}
$('breakFree').onpointerdown=e=>{
 e.preventDefault();if(!playing||!p.captive)return;
 $('breakFree').setPointerCapture(e.pointerId);pulling=true;struggle()
};
for(let key of ['pointerup','pointercancel','lostpointercapture'])$('breakFree').addEventListener(key,()=>pulling=false);
function loop(ms){
 if(!playing)return;
 try{
  let delta=clamp((ms-prev)*.001,0,.125);prev=ms;
  let steps=Math.ceil(delta/.035)||1;
  dt=delta/steps;
  for(let i=0;i<steps;i++)tick();
  dt=delta;
  draw();
  ui();
  checkpoint+=delta;if(checkpoint>12){checkpoint=0;saveGame()}
 }catch(e){
  console.error(e);
  if(window.__reportRuntimeError)window.__reportRuntimeError(e?.message||String(e),'loop');
 }
 if(playing)requestAnimationFrame(loop)
}
function resume(){
 if(playing)return;
 controlMode='game';playing=true;started=true;prev=performance.now();awakeHud=p.time+3;buttons();
 $('title').hidden=$('panel').hidden=true;$('hud').hidden=false;
 if(audio)audio.resume();
 requestAnimationFrame(loop)
}
let needFreshReset=false;
function resetWorldEntitiesOnly(){
 for(let i=enemy.length-1;i>=0;i--){if(enemy[i].model?.root)detachObj(enemy[i].model.root);if(enemy[i].model?._glintMesh)detachObj(enemy[i].model._glintMesh)}
 enemy.length=0;
 if(typeof clearClones==='function')clearClones();
 if(typeof clearPersistentImpacts==='function')clearPersistentImpacts();
 if(typeof clearBloodState==='function')clearBloodState();
 for(let i=marks.length-1;i>=0;i--){if(marks[i].spot)detachObj(marks[i].spot)}
 marks.length=0;
 steps.length=0;
 if(typeof looseCases!=='undefined'){for(let i=looseCases.length-1;i>=0;i--)if(looseCases[i].model)detachObj(looseCases[i].model);looseCases.length=0}
 if(typeof looseParts!=='undefined'){for(let i=looseParts.length-1;i>=0;i--)if(typeof removePart==='function')removePart(looseParts[i]);looseParts.length=0}if(typeof clearBoneShards==='function')clearBoneShards();if(typeof clearTissueFrags==='function')clearTissueFrags();if(typeof resetCityArtillery==='function')resetCityArtillery();
 if(typeof effects!=='undefined'){for(let i=effects.length-1;i>=0;i--)if(effects[i].mesh)detachObj(effects[i].mesh);effects.length=0}
 if(typeof ord!=='undefined'){for(let i=ord.length-1;i>=0;i--)if(ord[i].mesh)detachObj(ord[i].mesh);ord.length=0}
 if(typeof bombs!=='undefined'){for(let i=bombs.length-1;i>=0;i--)if(bombs[i].mesh)detachObj(bombs[i].mesh);bombs.length=0}
 if(typeof hazards!=='undefined'){for(let i=hazards.length-1;i>=0;i--)if(hazards[i].m)detachObj(hazards[i].m);hazards.length=0}
 if(typeof evacuation!=='undefined'&&evacuation)evacuation.visible=false;
 if(typeof groundGun!=='undefined'&&groundGun){detachObj(groundGun);groundGun=null}
 if(typeof player!=='undefined'&&player){
  if(typeof clearRag==='function')clearRag(player);
  if(typeof applyLoss==='function')applyLoss(player,0);
  if(player.stream){player.stream.array.fill(0);player.stream.needsUpdate=true}if(player.headStream){player.headStream.array.fill(0);player.headStream.needsUpdate=true}if(player.headStream){player.headStream.array.fill(0);player.headStream.needsUpdate=true}
  if(player.headWounds){for(let w of player.headWounds)if(w.mesh)w.mesh.visible=false}
  if(player.bodyWounds){for(let w of player.bodyWounds)if(w.mesh)w.mesh.visible=false}
  if(player.fluidOverlays){if(player.fluidOverlays.uMesh)player.fluidOverlays.uMesh.visible=false;if(player.fluidOverlays.dMesh)player.fluidOverlays.dMesh.visible=false;player.fluidOverlays.uDeg=0;player.fluidOverlays.dDeg=0}
  player.covered=null;
 }
 if(typeof cleanMud==='function')cleanMud();
 }
window.resetWorldEntitiesOnly=resetWorldEntitiesOnly;
function resetWorldForNewGame(){
 // Remove all enemies
 for(let i=enemy.length-1;i>=0;i--){if(enemy[i].model?.root)detachObj(enemy[i].model.root)}
 enemy.length=0;
 // Remove all clones
 if(typeof clearClones==='function')clearClones();
 // Clear persistent impacts (bullet holes, casings, blood, tracks, VFX)
 if(typeof clearPersistentImpacts==='function')clearPersistentImpacts();
 if(typeof clearBloodState==='function')clearBloodState();
 // Clear dynamic world arrays
 for(let i=marks.length-1;i>=0;i--){if(marks[i].spot)detachObj(marks[i].spot)}
 marks.length=0;
 steps.length=0;
 if(typeof looseCases!=='undefined'){for(let i=looseCases.length-1;i>=0;i--)if(looseCases[i].model)detachObj(looseCases[i].model);looseCases.length=0}
 if(typeof looseParts!=='undefined'){for(let i=looseParts.length-1;i>=0;i--)if(typeof removePart==='function')removePart(looseParts[i]);looseParts.length=0}if(typeof clearBoneShards==='function')clearBoneShards();if(typeof clearTissueFrags==='function')clearTissueFrags();if(typeof resetCityArtillery==='function')resetCityArtillery();
 if(typeof effects!=='undefined'){for(let i=effects.length-1;i>=0;i--)if(effects[i].mesh)detachObj(effects[i].mesh);effects.length=0}
 if(typeof ord!=='undefined'){for(let i=ord.length-1;i>=0;i--)if(ord[i].mesh)detachObj(ord[i].mesh);ord.length=0}
 if(typeof bombs!=='undefined'){for(let i=bombs.length-1;i>=0;i--)if(bombs[i].mesh)detachObj(bombs[i].mesh);bombs.length=0}
 if(typeof evacuation!=='undefined'&&evacuation)evacuation.visible=false;
 if(typeof groundGun!=='undefined'&&groundGun){detachObj(groundGun);groundGun=null}
 if(typeof player!=='undefined'&&player){
  if(typeof clearRag==='function')clearRag(player);
  if(typeof applyLoss==='function')applyLoss(player,0);
  if(player.stream){player.stream.array.fill(0);player.stream.needsUpdate=true}
  if(player.headWounds){for(let w of player.headWounds)if(w.mesh)w.mesh.visible=false}
  if(player.bodyWounds){for(let w of player.bodyWounds)if(w.mesh)w.mesh.visible=false}
  if(player.fluidOverlays){if(player.fluidOverlays.uMesh)player.fluidOverlays.uMesh.visible=false;if(player.fluidOverlays.dMesh)player.fluidOverlays.dMesh.visible=false;player.fluidOverlays.uDeg=0;player.fluidOverlays.dDeg=0}
  player.covered=null;
 }
 if(typeof cleanMud==='function')cleanMud();
 if(typeof clearMissionSave==='function')clearMissionSave(currentMission);else try{localStorage.removeItem(slot)}catch(e){}
 saveData=null;needFreshReset=false;
}
window.resetWorldForNewGame=resetWorldForNewGame;
function returnToMenuNewGame(){
 if(window._endingAutoTimer){clearTimeout(window._endingAutoTimer);window._endingAutoTimer=null}
 $('ending').hidden=true;
 playing=false;started=false;needFreshReset=true;
 if(typeof clearMissionSave==='function')clearMissionSave(currentMission);else try{localStorage.removeItem(slot)}catch(e){}
 saveData=null;
 if(audio)audio.suspend();
 menu();
 $('load').textContent='';
 if(typeof renderTitleMissionSelector==='function')renderTitleMissionSelector();
}
window.returnToMenuNewGame=returnToMenuNewGame;
function play(){
 if(loading)return;
 soundStart();
 if(started){
  if(typeof activeWorldId!=='undefined'&&activeWorldId!==currentMission){
   switchMissionInGame(currentMission,false);return;
  }
  resume();return
 }
 if(loaded){
  if(needFreshReset){needFreshReset=false;switchMissionInGame(currentMission,true);return;}
  switchMissionInGame(currentMission,false);return;
 }
 saveData=typeof readMissionSave==='function'?readMissionSave(currentMission):saveData;
 loading=true;$('load').textContent=currentMission==='norway_snowball'?'ЗАГРУЗКА НОРВЕГИИ…':(currentMission==='test_lab'?'ЗАГРУЗКА ТЕСТ-ПОЛИГОНА…':(currentMission==='mountain_king'?'ЗАГРУЗКА ВЫСОТЫ 142…':'ЗАГРУЗКА КВАРТАЛА…'));
 setTimeout(()=>{
  try{setupWorld();if(typeof prewarmCloneMaterials==='function')prewarmCloneMaterials();fists();prepareCoat();startSim(saveData);restoreTracks(saveData?.tracks);
   // Pre-warm shaders for imprints, puddle splashes/rings, and persistent impact pools so first step/shot has zero stall
   if(typeof imprints!=='undefined'&&imprints&&imprints.count===0){imprints.count=1;mat4.makeScale(0,0,0);imprints.setMatrixAt(0,mat4);imprints.instanceMatrix.needsUpdate=true;}
   const _warmMeshes=[new T.Mesh(ringMesh,ringFx),new T.Mesh(stone,waterFx),new T.Mesh(stone,siltFx),...(typeof prewarmWoundResources==='function'?prewarmWoundResources():[])];
   if(renderer?.domElement&&!renderer.domElement._ctxLostHooked){
    renderer.domElement._ctxLostHooked=true;
    renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();if(window.__reportRuntimeError)window.__reportRuntimeError('WebGL context lost','webgl');});
   }
   for(const wm of _warmMeshes){wm.scale.setScalar(.0001);city.add(wm);}
   const _ov=player?.fluidOv;if(_ov){_ov.uMesh.visible=true;_ov.dMesh.visible=true;}
   if(typeof prewarmBlast==='function')prewarmBlast();
   // Blast light routed through _cinemaVFX.lights
   const _warmFluids=typeof prewarmFluidResources==='function'?prewarmFluidResources():[];
   if(typeof prewarmHeroWoundCache==='function'&&player)prewarmHeroWoundCache(player);
   if(typeof BlackRainPerf!=='undefined')BlackRainPerf.prewarmAllPools(city,camera,renderer); else renderer.compile(city,camera);
   if(typeof endPrewarmFluidResources==='function')endPrewarmFluidResources(_warmFluids);
   if(_ov){_ov.uMesh.visible=false;_ov.dMesh.visible=false;}
   for(const wm of _warmMeshes)detachObj(wm);
   if(typeof imprints!=='undefined'&&imprints&&steps.length===0)imprints.count=0;
   draw();ui();loaded=true;loading=false;resume();if(!saveData)voice(0)}
  catch(e){console.error(e);$('load').textContent='Ошибка 3D · '+e.message;loading=false}
 },40)
}
$('play').onclick=play;

const touches=new Map();
function clearTouch(){
 pulling=false;
 reloadPointer=null;touches.clear();Object.keys(keys).forEach(k=>delete keys[k]);stick.x=stick.z=0;$('knob').style.transform='none'
}
function toggleHands(){
 if(pair||p.out||p.reload||p.swing)return;
 if(goneArms(p)||p.lostGun){
  if(goneArms(p)===3)return;
  p.knife=!p.knife;p.hands=true;p.aim=false;say(p.knife?'Нож':'Кулак',1);buttons();return
 }
 p.knife=!!p.hands&&!p.knife;p.hands=p.knife||!p.hands;p.aim=false;say(p.knife?'Нож':p.hands?'Кулаки':'Винтовка · .22 LR',1);buttons()
}
function toggleAim(){
 if(!pair&&!p.lostGun&&!goneArms(p)&&!p.out&&!p.hands&&!p.reload&&!p.cycle&&!p.press){faceForward();p.aim=!p.aim;buttons()}
}
function toggleView(){faceForward();p.third=!p.third;prefs.third=p.third;p.aim=false;preferences();buttons()}
function stickMove(e,t){
 let x=e.clientX-t.x,z=t.y-e.clientY,m=1/max(t.r,hypot(x,z));
 stick.x=x*m;stick.z=z*m;$('knob').style.transform='translate('+stick.x*t.r+'px,'+(-stick.z*t.r)+'px)'
}
$('hud').addEventListener('pointerdown',e=>{
 if(playing&&p&&p.out&&!e.target.closest('button')){
  // v0.42-hotfix3: start orbit drag around the downed body
  e.preventDefault();
  if(!deathOrbit.on){deathOrbit.on=true;deathOrbitDefault()}
  deathOrbit.drag={id:e.pointerId,x:e.clientX,y:e.clientY};
  try{$('hud').setPointerCapture(e.pointerId)}catch(_){}
  return;
 }
 if(!playing||p.out)return;awakeHud=p.time+2.35;if(e.target.closest('button'))return;
 e.preventDefault();$('hud').setPointerCapture(e.pointerId);
 const x=e.clientX,y=e.clientY,b=$('stick').getBoundingClientRect(),left=x<innerWidth*.38&&y>innerHeight*.41;
 let t={x,y,left,sx:x,sy:y,time:e.timeStamp,r:b.width*.31};
 if(left&&hypot(x-b.x-b.width/2,y-b.y-b.height/2)<b.width*.59){if(p.flee>0){p.flee=0;buttons();}
  t.x=b.x+b.width/2;t.y=b.y+b.height/2;stickMove(e,t)
 }
 touches.set(e.pointerId,t)
});
window.addEventListener('pointermove',e=>{
 if(deathOrbit.drag&&e.pointerId===deathOrbit.drag.id){
  if(!playing||!p||!p.out){deathOrbit.drag=null;return}
  deathOrbitDrag(e.clientX-deathOrbit.drag.x,e.clientY-deathOrbit.drag.y);
  deathOrbit.drag.x=e.clientX;deathOrbit.drag.y=e.clientY;return;
 }
 let t=touches.get(e.pointerId);if(!t||!playing)return;
 if(t.left){if(p.flee>0){p.flee=0;buttons();}stickMove(e,t)}
 else{
  let k=((p.aim?.92:2.32)/innerHeight)*(prefs.sens||1);
  p.yaw=turn(p.yaw+(e.clientX-t.x)*k);
  p.pitch=clamp(p.pitch-(e.clientY-t.y)*k,-1.13,1.18);
  t.x=e.clientX;t.y=e.clientY
 }
});
for(let ev of ['pointercancel','pointerup'])window.addEventListener(ev,e=>{
 if(reloadPointer===e.pointerId)reloadPointer=null;
 if(deathOrbit.drag&&deathOrbit.drag.id===e.pointerId)deathOrbit.drag=null;
 let t=touches.get(e.pointerId);
 if(t&&t.left){stick.x=stick.z=0;$('knob').style.transform='none'}
 if(t&&!t.left&&playing&&ev==='pointerup'&&e.timeStamp-t.time<270&&hypot(t.sx-e.clientX,t.sy-e.clientY)<11){
  if(e.timeStamp-tapAt<365&&hypot(t.sx-tapX,t.sy-tapY)<54){zoomFace();tapAt=-1000}
  else {tapAt=e.timeStamp;tapX=t.sx;tapY=t.sy}
 }
 touches.delete(e.pointerId)
});
const actions={fire,aim:toggleAim,punch:melee,dodge,crouchBtn:crouchToggle,proneBtn:proneToggle,cloneBtn:summonClone,view:toggleView,hands:toggleHands,aid:pressWound,bandageBtn:quickBandage,jump:vault,use:doUse,skip:awake,restore:recoverBody,regrow:recoverBody};
for(let k in actions)$(k).onpointerdown=e=>{e.preventDefault();if(playing&&(!p.flee||k==='view'))actions[k]()};
$('ammo').onpointerdown=e=>{
 e.preventDefault();
 if(!playing||pair||p.lostGun||goneArms(p)||p.flee||p.out||reloadPointer!==null)return;
 if(p.hands){p.knife=p.hands=false;buttons();return}
 if(!p.round&&(p.reload||reload())){
  reloadPointer=e.pointerId;$('ammo').setPointerCapture(e.pointerId)
 }
};
$('ammo').onlostpointercapture=e=>{if(reloadPointer===e.pointerId)reloadPointer=null};
window.addEventListener('blur',clearTouch);
document.oncontextmenu=e=>e.preventDefault();

function mapDraw(){
 let map=$('chart');
 if(typeof isNorway==='function'&&isNorway()&&typeof drawNorwayMap==='function'){drawNorwayMap(map);return;}
  if(typeof isTestLab==='function'&&isTestLab()&&typeof drawTestLabMap==='function'){drawTestLabMap(map);return;}
 let c=map.getContext('2d');
 // v0.36: Horizontal landscape projection for compact half-size City (z +38 -> -38, x -38..+38)
 const W=map.width,H=map.height;
 const sX=(W-32)/80,sY=(H-24)/76,sc=min(sX,sY);
 const ox=W*0.5,oy=H*0.5;
 const X=z=>ox-z*sc;
 const Y=x=>oy+x*sc;
 c.fillStyle='#0d1d28';c.fillRect(0,0,W,H);
 c.fillStyle='#192d3a';
 for(let z=-35;z<=35;z+=10)c.fillRect(X(z),0,1,H);
 for(let x=-35;x<=35;x+=10)c.fillRect(0,Y(x),W,1);
 c.fillStyle='#2a404e';
 c.fillRect(X(24.5),Y(-27),49*sc,54*sc);
 for(let er of edgeRooms){
  c.fillStyle='#152733';c.strokeStyle='#395668';c.lineWidth=1;
  const rx=X(er.z+er.d*.5),ry=Y(er.x-er.w*.5),rw=er.d*sc,rh=er.w*sc;
  c.fillRect(rx,ry,rw,rh);c.strokeRect(rx,ry,rw,rh);
 }
 for(let r of rooms){
  c.fillStyle='#0e1b23';c.strokeStyle='#334e5e';c.lineWidth=1;
  c.fillRect(X(r.z+7),Y(r.x-6),14*sc,12*sc);
  c.strokeRect(X(r.z+7),Y(r.x-6),14*sc,12*sc);
 }
 if(p.home>=0&&shelterRooms[p.home]){
  const sr=shelterRooms[p.home];
  c.fillStyle='#ffa952';c.font='bold 16px sans-serif';c.textAlign='center';
  c.fillText('★',X(sr.z),Y(sr.x)+5);
 }
 c.fillStyle='#5c6e77';
 for(let v of solids[0])if(v.kind==='vault'||v.kind==='crawl'){
  c.fillRect(X(v.s),Y(v.l),max(2,v.d*sc),max(2,v.w*sc));
 }
 c.strokeStyle='#6de2d8';c.lineWidth=p.under?4:1.5;c.setLineDash([6,5]);
 c.beginPath();
 for(let x of [-18.5,2.5,23.5]){c.moveTo(X(20),Y(x));c.lineTo(X(-20),Y(x))}
 for(let z of [20,-20]){c.moveTo(X(z),Y(-18.5));c.lineTo(X(z),Y(23.5))}
 c.stroke();c.setLineDash([]);
 function disc(a,r,color){c.beginPath();c.arc(X(a.z),Y(a.x),r,0,TAU);c.fillStyle=color;c.fill()}
 for(let a of vents){disc(a,5,'#70e8d9');disc(a,2.5,'#122431')}
 if(typeof sewerBreaches!=='undefined'){
  for(let b of sewerBreaches){
   const bx=X(b.z),by=Y(b.x);
   c.save();c.translate(bx,by);
   c.fillStyle='#ff8442';c.strokeStyle='#70e8d9';c.lineWidth=2;
   c.beginPath();c.moveTo(0,-8);c.lineTo(9,0);c.lineTo(0,8);c.lineTo(-9,0);c.closePath();c.fill();c.stroke();
   c.fillStyle='#101c24';c.font='bold 10px Arial';c.textAlign='center';c.fillText('▼',0,3.5);
   c.restore();
  }
 }
 c.fillStyle='#d9e8ec';c.font='bold 13px sans-serif';c.textAlign='left';c.fillText('← Ю (ЮЖНЫЕ ВОРОТА)',12,20);
 c.textAlign='right';c.fillText('С (СЕВЕР) →',W-12,20);
 c.textAlign='left';c.font='11px sans-serif';c.fillStyle='#9dc5d4';c.fillText('▼ — Обвал в коллектор · Свободная игра',12,H-10);
 c.textAlign='center';
 if(p.lostGun){const q=p.lostGun;disc(q,8,'#edcc88');c.strokeStyle='#2d2417';c.lineWidth=2.5;c.beginPath();c.moveTo(X(q.z)-4,Y(q.x)+4);c.lineTo(X(q.z)+4,Y(q.x)-4);c.stroke()}
 // Summoned clones (living = cyan arrows, fallen = X)
 if(typeof clones!=='undefined'){
  for(let cl of clones){
   const cx=X(cl.z),cy=Y(cl.x);
   if(cl.dead||cl.hp<=0){
    c.strokeStyle='#7a9bb0';c.lineWidth=2.2;
    c.beginPath();c.moveTo(cx-5,cy-5);c.lineTo(cx+5,cy+5);c.moveTo(cx+5,cy-5);c.lineTo(cx-5,cy+5);c.stroke();
   }else{
    c.save();c.translate(cx,cy);c.rotate(PI*0.5+(cl.yaw||0));
    c.fillStyle='#3ae4ff';c.strokeStyle='#061a24';c.lineWidth=1.8;
    c.beginPath();c.moveTo(0,-8);c.lineTo(5.5,6);c.lineTo(0,3.5);c.lineTo(-5.5,6);c.closePath();c.fill();c.stroke();
    c.restore();
   }
  }
 }
 // Ethan white arrow (rotated PI/2 + p.yaw so facing North -z points straight RIGHT!)
 c.save();
 c.translate(X(p.z),Y(p.x));c.rotate(PI*0.5+p.yaw);
 c.strokeStyle='#08111a';c.lineWidth=3;c.beginPath();c.moveTo(0,-13);c.lineTo(8,9);c.lineTo(0,5.5);c.lineTo(-8,9);c.closePath();c.stroke();c.fillStyle='white';c.fill();
 c.restore();
}
function preferences(){
 if(typeof prefs.sens!=='number'||!Number.isFinite(prefs.sens))prefs.sens=1.0;
 if(typeof prefs.third!=='boolean')prefs.third=true;
 try{localStorage.prefs=JSON.stringify(prefs)}catch(e){}
 if($('sound'))$('sound').innerHTML=icon(prefs.mute?'mute':'sound')+' ЗВУК '+(prefs.mute?'ВЫКЛ':'ВКЛ');
 if($('mute'))$('mute').textContent='ЗВУК '+(prefs.mute?'ВЫКЛ':'ВКЛ');
 if($('quality'))$('quality').textContent=prefs.low?'ГРАФИКА · НИЗКАЯ':'ГРАФИКА · ВЫСОКАЯ';
 if($('gore'))$('gore').textContent=prefs.less?'КРОВЬ · МИН.':'КРОВЬ · ПОЛНАЯ';
 const _emLabel=prefs.ethanModel==='ishimura'?'МОДЕЛЬ ИТАНА · ИШИМУРА':'МОДЕЛЬ ИТАНА · КЛАССИЧЕСКИЙ';
 if($('ethanModel'))$('ethanModel').textContent=_emLabel;
 if($('ethanModelTitle'))$('ethanModelTitle').textContent=_emLabel;
 if(volume)volume.gain.value=prefs.mute?0:.78;
 if(window._cinemaAudio&&window._cinemaAudio.setMuted)window._cinemaAudio.setMuted(!!prefs.mute);
 if(prefs.mute)hush();
 if(typeof syncSettingsUI==='function')syncSettingsUI();
}
function panel(tab){
 controlMode='panel';playing=false;clearTouch();
 saveGame();if(audio)audio.suspend();
 $('panel').hidden=false;
 $('hud').hidden=true;
 $('tabs').hidden=!started;$('exit').hidden=!started;
 $('resume').innerHTML=(started?'К ИГРЕ':'НАЗАД')+icon('arrow');
 $('name').textContent=started?'ПАУЗА':'ПАМЯТКА';
 document.querySelectorAll('[data-p]').forEach(e=>e.classList.toggle('active',e.dataset.p===tab));
 let c=$('content');
 if(tab==='manual')c.innerHTML=`
 <div class="guide"><h3>ПРОЙТИ НЕЗАМЕЧЕННЫМ</h3>
 <p><b>Левый стик</b> отвечает за движение. Отклоните его до упора для бега. Остановитесь в режиме 3Л и ведите пальцем по свободной части экрана, чтобы обойти Итана камерой. Дважды коснитесь экрана для крупного плана лица. Повторите, чтобы вернуться.</p>
 <p><b>Силуэт</b> меняет стойку. Присядьте за укрытием или ползите под плитой. У невысокой преграды нажмите кнопку со ступеньками и двигайтесь вперёд.</p>
 <p><b>Бирюзовые люки</b> ведут в коллектор. Ищите лестницу вдоль стены. После падения «Встать» возвращает управление с травмами. При потере опоры на обе ноги выберите «Ползти». «Срастись» соединяет голову или торс и оставляет раны. «Восстановиться» по желанию возвращает конечности, снимает травмы и останавливает кровь. Прогресс сохраняется. У кровати в доме можно устроить убежище и согреться.</p></div>
 <div class="guide"><h3>У ИТАНА ОДИН ВЫСТРЕЛ</h3>
 <p><b>Лупа</b> поднимает винтовку к глазам. <b>Патрон</b> — выстрел. После выстрела нажмите <b>↻</b> один раз. Итан откроет затвор, вставит патрон и закроет затвор. Запас бесконечный.</p>
 <p><b>Кулак</b> — удар прикладом. Значок винтовки у стика переключает на кулаки. <b>«</b> — уклонение. Сразу после промаха бейте в ответ. Сзади можно провести захват. Повторный удар кулаком в связке сменяется ударом ногой. Переключение оружия по кругу даёт винтовку, кулаки и нож.</p>
 <p>Осмотрите повреждения в разделе «Итан» → «Анимации · 3D» → «Раны». Переключайте раны стрелками и вращайте модель пальцем.</p><p>Если оружие выпало, ищите на карте золотой круг. В плену удерживайте «Ослабить путы».</p><p>При кровотечении остановитесь и нажмите <b>«Прижать»</b> или используйте бинт во вкладке «Итан».</p></div>`;
 if(tab==='missions'&&typeof MISSIONS!=='undefined'){
  c.innerHTML='<div class="pauseMissions">'+MISSIONS.map(m=>{
   const active=m.id===currentMission;
   const hasSave=hasMissionSave(m.id)||active;
   return '<div class="pmCard'+(active?' active':'')+'">'+
    (m.shot?'<img class="pmShot" src="'+m.shot+'" alt="'+m.name+'">':'')+'<div class="pmHead"><span class="pmTitle">'+m.num+' · '+m.name+'</span><span class="mcBadge'+(hasSave?' saved':'')+'">'+(active?'ТЕКУЩАЯ':hasSave?'СОХРАНЕНИЕ':'НОВАЯ')+'</span></div>'+
    '<div class="pmDesc"><b>'+m.sub+'</b><br>'+m.desc+'</div>'+
    '<div class="pmActions">'+
     (active?'<button class="primary" data-sw="'+m.id+'">ПРОДОЛЖИТЬ</button>':'<button class="primary" data-sw="'+m.id+'">'+(hasSave?'ПЕРЕЙТИ (СОХР.)':'НАЧАТЬ МИССИЮ')+'</button>')+
     '<button data-fresh="'+m.id+'">ЗАНОВО</button>'+
    '</div></div>';
  }).join('')+'</div>';
  c.querySelectorAll('[data-sw]').forEach(b=>b.onclick=()=>{
   const id=b.dataset.sw;
   if(id===currentMission)resume();
   else switchMissionInGame(id,false);
  });
  c.querySelectorAll('[data-fresh]').forEach(b=>b.onclick=()=>{
   switchMissionInGame(b.dataset.fresh,true);
  });
 }
 if(tab==='map'&&typeof isMountainKing==='function'&&isMountainKing()){
  const kc=p.mk?.killedCmd||0, tc=p.mk?.totalCmd||4, unl=!!p.mk?.rallyUnlocked;
  c.innerHTML=`<canvas id="chart" width="760" height="420"></canvas><div><h3>ВЫСОТА 142 &nbsp; / &nbsp; ЦАРЬ ГОРЫ</h3>
  <p><b>${unl?'Точка сбора открыта!':'Уничтожьте всех командиров в ДОТе'} · ${kc} из ${tc}</b><br>${p.finished?'Миссия выполнена. Высота под контролем.':unl?'Следуйте к зелёному маркеру «С» на северо-восточном склоне за ДОТом.':'Поднимайтесь по склону через высокую траву под артобстрелом, штурмуйте ДОТ с пулемётными гнёздами и ликвидируйте командиров.'}</p>
  <p><b>▲</b> &nbsp; Итан &nbsp; &nbsp; <b style="color:#ff4444">● К</b> &nbsp; Командиры &nbsp; &nbsp; <b style="color:#ff8a42">▲</b> &nbsp; Пулемёты &nbsp; &nbsp; <b style="color:#55ff9f">● С</b> &nbsp; Точка сбора</p>
  <p class="faint">${Math.floor(p.time/60)} мин на высоте &nbsp; · &nbsp; Убито — ${p.kills} &nbsp; · &nbsp; Падений — ${p.comeback}<br>${saved?'Прогресс миссии сохранён отдельно.':'Сохранение сброшено.'}</p></div>`;
  mapDraw();
 }else if(tab==='map'){
  let n=p.beacons.filter(Boolean).length;
  c.innerHTML=`<canvas id="chart" width="760" height="420"></canvas><div><h3>СЕВЕРНЫЙ РАЙОН &nbsp; / &nbsp; 07</h3>
  <p><b>${n===3?'Связь восстановлена':'Включите аварийные маяки'} · ${n} из 3</b><br>${p.finished?'Эвакуация завершена. Город открыт для исследования.':n===3?'Ю · Южные ворота на проспекте Мира. Подойдите к зелёным огням и выберите «Эвакуироваться».':'Подойдите к антенне с оранжевым огнём. Третий маяк откроет путь к южным воротам.'}</p>
  <p><span>1</span> &nbsp; Заводская &nbsp; / &nbsp; <span>2</span> &nbsp; Вокзальная &nbsp; / &nbsp; <span>3</span> &nbsp; Северная база</p>
  <p><b>▲</b> &nbsp; Итан &nbsp; &nbsp; <b style="color:#3ae4ff">▲</b> &nbsp; Союзники &nbsp; &nbsp; <b style="color:#7a9bb0">✕</b> &nbsp; Павшие &nbsp; &nbsp; <span>★</span> &nbsp; Убежище &nbsp; &nbsp; ⌂ &nbsp; Дом &nbsp; &nbsp; <b style="color:#70e8d9">○ ┄</b> &nbsp; Люки</p>
  ${p.lostGun?'<p><span>◩</span> &nbsp; Винтовка · '+(p.lostGun.u?'коллектор':p.lostGun.y>2?'второй этаж':streetName(p.lostGun.x))+' · '+Math.ceil(dist(p,p.lostGun))+' м</p>':''}<p class="faint">${Math.floor(p.time/60)} мин в городе &nbsp; · &nbsp; Падений — ${p.comeback}<br>${saved?'Прогресс сохранён на устройстве.':'Сохранение сброшено.'}</p></div>`;
  mapDraw()
 }
 if(tab==='health'){
  const line=([v,k])=>'<div class="line"><label>'+v+'</label><meter min="0" max="'+(k==='hp'?(p.maxHp||250):100)+'" low="43" high="74" optimum="'+(['hp','stamina'].includes(k)?100:0)+'" value="'+p[k]+'"></meter><i>'+Math.ceil(p[k])+'</i></div>';
  c.innerHTML=`<div id="faceInfo"><button class="mood" id="bigMood"></button><button id="lookAt">АНИМАЦИИ · 3D</button><button id="inspectAmmo">ПАТРОН · 3D</button></div><div><h3>ИТАН &nbsp; / &nbsp; 24 ГОДА</h3>${[['Здоровье','hp'],['Силы','stamina'],['Холод','cold'],['Сырость','wet'],['Голод','hunger'],['Жажда','thirst'],['Стресс','stress'],['Страх','fear'],['Паника','panic'],['Боль','pain']].map(line).join('')}</div>
  <div><h3>РАНЕНИЯ И ПРИПАСЫ</h3>
  <p>${p.captive?'В плену':p.out?'Лежит после удара':p.bleed?'<span>Кровопотеря · '+p.bleed.toFixed(1)+' в секунду</span>':'Кровотечения нет'}</p>
  <p class="inj">${p.loss?'<span class="lost">'+lossName(p)+'</span><br>':''}${woundsRU.map((n,i)=>n+' '+Math.ceil(p.injury[i]*100)+'%').join(' &nbsp; · &nbsp; ')}<br>${p.burns?'Ожоги · '+p.burns+'  ':''}${p.belly>0?'Спазмы живота. Согрейтесь у печи.':''}</p>
  <div class="bag">${[['БИНТ','bandage'],['ВОДА','water'],['ПАЁК','food']].map(([n,k])=>'<button data-use="'+k+'" '+(!p[k]||p.out||p.flee?'disabled':'')+'>'+n+' × '+p[k]+'</button>').join('')}</div><br>
  ${canRecover()?'<button id="bodyHeal" '+(p.out&&!readyToRise()||pair?'disabled':'')+'>ВОССТАНОВИТЬСЯ</button>':'<p class="inj faint">Припасы лежат в ящиках с жёлтыми полосами. В укрытии восстанавливаются силы.</p>'}</div>`;
  if($('bodyHeal'))$('bodyHeal').onclick=()=>{recoverBody();panel('health')};
  portrait($('bigMood'),expression());$('inspectAmmo').onclick=showAmmunition;$('lookAt').onclick=$('bigMood').onclick=showHead;
  c.querySelectorAll('[data-use]').forEach(e=>e.onclick=()=>useBag(e.dataset.use))
 }
}
function menu(){
 if(p&&started)saveGame();
 $('title').hidden=false;$('hud').hidden=$('panel').hidden=true;controlMode='menu';if(typeof hideTestLabUi==='function')hideTestLabUi();
 $('load').textContent='';
 if(typeof renderTitleMissionSelector==='function')renderTitleMissionSelector();
 else if(started){$('play').firstChild.textContent='ПРОДОЛЖИТЬ'}
}
function pauseGame(){if(playing)panel('map')}
let _errFilter='all',_settingsReturnMode='title';
function syncSettingsUI(){
 const isIshi=prefs.ethanModel==='ishimura';
 if($('setEthanClassic'))$('setEthanClassic').classList.toggle('active',!isIshi);
 if($('setEthanIshimura'))$('setEthanIshimura').classList.toggle('active',isIshi);
 if($('setQualHigh'))$('setQualHigh').classList.toggle('active',!prefs.low);
 if($('setQualLow'))$('setQualLow').classList.toggle('active',!!prefs.low);
 if($('setGoreFull'))$('setGoreFull').classList.toggle('active',!prefs.less);
 if($('setGoreMin'))$('setGoreMin').classList.toggle('active',!!prefs.less);
 if($('setDismemberOn'))$('setDismemberOn').classList.toggle('active',prefs.dismember!==false);
 if($('setDismemberOff'))$('setDismemberOff').classList.toggle('active',prefs.dismember===false);
 if($('setSevereOn'))$('setSevereOn').classList.toggle('active',prefs.severeWounds!==false);
 if($('setSevereOff'))$('setSevereOff').classList.toggle('active',prefs.severeWounds===false);
 if($('setArtilleryOn'))$('setArtilleryOn').classList.toggle('active',prefs.artillery===true);
 if($('setArtilleryOff'))$('setArtilleryOff').classList.toggle('active',prefs.artillery!==true);
 const thirdOn=typeof p!=='undefined'&&p?!!p.third:(prefs.third!==false);
 if($('setCam3'))$('setCam3').classList.toggle('active',thirdOn);
 if($('setCam1'))$('setCam1').classList.toggle('active',!thirdOn);
 const sens=Number(prefs.sens||1.0);
 if($('setSens'))$('setSens').value=String(sens.toFixed(1));
 if($('setSensVal'))$('setSensVal').textContent=sens.toFixed(1)+'×';
 if($('setSoundOn'))$('setSoundOn').classList.toggle('active',!prefs.mute);
 if($('setSoundOff'))$('setSoundOff').classList.toggle('active',!!prefs.mute);
 const profOn=window.__fpsProf?!!window.__fpsProf.enabled:(localStorage.getItem('brFpsDiag')!=='0');
 if($('setProfOn'))$('setProfOn').classList.toggle('active',profOn);
 if($('setProfOff'))$('setProfOff').classList.toggle('active',!profOn);
 updateErrorBadges();
}
function _escHtml(s){return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
function updateErrorBadges(){
 const n=window.__errorHistory?window.__errorHistory.count():0;
 for(const id of ['settingsErrBadgeTitle','settingsErrBadgePause']){
  const el=$(id);if(!el)continue;
  el.textContent=String(n);el.hidden=n===0;
 }
 if($('settingsErrTabCount'))$('settingsErrTabCount').textContent='('+n+')';
 if($('setOpenErrHist'))$('setOpenErrHist').textContent='ИСТОРИЯ ОШИБОК ('+n+')';
}
function renderErrorHistory(){
 const list=$('errHistList'),meta=$('errHistMeta');
 if(!list||!window.__errorHistory)return;
 const all=window.__errorHistory.getAll();
 const filtered=all.filter(e=>{
  if(_errFilter==='all')return true;
  if(_errFilter==='err')return e.cat==='ERROR'||e.cat==='REJECTION'||e.cat==='ASSET';
  if(_errFilter==='freeze')return e.cat==='FREEZE';
  if(_errFilter==='warn')return e.cat==='WARN';
  return true;
 });
 if(meta)meta.textContent='Показано: '+filtered.length+' из '+all.length+' (всего записано за сессию)';
 if(!filtered.length){
  list.innerHTML='<div class="errEmpty">Записей в этой категории пока нет. Все ошибки, предупреждения, сбои загрузки и фризы будут автоматически сохраняться здесь.</div>';
  return;
 }
 let html='';
 for(let i=filtered.length-1;i>=0;i--){
  const e=filtered[i];
  html+='<div class="errItem"><div class="errHead"><span class="errTs">'+_escHtml(e.ts)+'</span><span class="errCat '+_escHtml(e.cat)+'">'+_escHtml(e.cat)+'</span>'+(e.count>1?'<span class="errRep">×'+e.count+'</span>':'')+(e.loc?'<span class="errLoc">'+_escHtml(e.loc)+'</span>':'')+'</div><div class="errMsg">'+_escHtml(e.msg)+'</div>'+(e.stack?'<pre class="errStack">'+_escHtml(e.stack)+'</pre>':'')+'</div>';
 }
 list.innerHTML=html;
}
function switchSettingsTab(tab){
 const isErr=tab==='errors';
 if($('settingsBody'))$('settingsBody').hidden=isErr;
 if($('errHistBody'))$('errHistBody').hidden=!isErr;
 document.querySelectorAll('#settingsTabs button').forEach(b=>b.classList.toggle('active',b.dataset.st===(isErr?'errors':'general')));
 if(isErr)renderErrorHistory();else syncSettingsUI();
}
function openSettingsMenu(tab='general'){
 _settingsReturnMode=playing?'game':(!$('panel').hidden?'panel':'title');
 if(playing){playing=false;clearTouch();}
 $('settingsModal').hidden=false;
 switchSettingsTab(tab);
}
function closeSettingsMenu(){
 if($('settingsModal').hidden)return;
 $('settingsModal').hidden=true;
 if(_settingsReturnMode==='game'){resume();}
}
window.openSettingsMenu=openSettingsMenu;
window.closeSettingsMenu=closeSettingsMenu;

async function selectEthanModel(mode){
 const want=mode==='ishimura'?'ishimura':'classic';
 const statusEl=$('setEthanStatus');
 prefs.ethanModel=want;
 preferences();
 if(statusEl)statusEl.textContent=want==='ishimura'?'Загрузка модели Итана (Ишимура)…':'Переключение на классическую модель…';
 if(typeof rebuildHeroModel==='function'){
  const ok=await rebuildHeroModel();
  if(ok){
   if(typeof renderer!=='undefined'&&renderer&&typeof city!=='undefined'&&city&&typeof camera!=='undefined'&&camera){
    try{if(typeof prewarmHeroWoundCache==='function'&&player)prewarmHeroWoundCache(player);renderer.compile(city,camera);renderer.shadowMap.needsUpdate=true;}catch(e){}
   }
   if(statusEl)statusEl.textContent=want==='ishimura'?'Выбрана модель: Итан (Ишимура, 144 кости)':'Выбрана модель: Итан (Классический)';
  }else{
   if(statusEl)statusEl.textContent='Ошибка загрузки модели Ишимуры — подробности в «Истории ошибок»';
  }
 }
 syncSettingsUI();
}

function goBack(){
 if($('settingsModal')&&!$('settingsModal').hidden){closeSettingsMenu();return true}
 if(controlMode==='end'){afterEnd(false);return true}
 if(!$('facePanel').hidden){$('facePanel').hidden=true;return true}
 if(controlMode==='ammunition'){closeAmmunition();return true}
 if(controlMode==='face'){closeHead();return true}
 if(playing){pauseGame();return true}
 if(controlMode==='panel'){started?resume():menu();return true}
 return false
}
$('faceBack').onclick=closeHead;
if($('openSettingsTitle'))$('openSettingsTitle').onclick=()=>openSettingsMenu('general');
if($('openSettingsPause'))$('openSettingsPause').onclick=()=>openSettingsMenu('general');
if($('settingsClose'))$('settingsClose').onclick=closeSettingsMenu;
if($('settingsDone'))$('settingsDone').onclick=closeSettingsMenu;
document.querySelectorAll('#settingsTabs button').forEach(b=>b.onclick=()=>switchSettingsTab(b.dataset.st));
if($('setOpenErrHist'))$('setOpenErrHist').onclick=()=>switchSettingsTab('errors');
if($('setEthanClassic'))$('setEthanClassic').onclick=()=>selectEthanModel('classic');
if($('setEthanIshimura'))$('setEthanIshimura').onclick=()=>selectEthanModel('ishimura');
if($('setQualHigh'))$('setQualHigh').onclick=()=>{prefs.low=false;preferences();resize();switchTextures()};
if($('setQualLow'))$('setQualLow').onclick=()=>{prefs.low=true;preferences();resize();switchTextures()};
if($('setGoreFull'))$('setGoreFull').onclick=()=>{prefs.less=false;preferences();for(let m of marks)m.spot.visible=true};
if($('setGoreMin'))$('setGoreMin').onclick=()=>{prefs.less=true;preferences();for(let m of marks)m.spot.visible=false};
// v0.35: separate toggles for dismemberment and severe wounds (default ON, stored in prefs)
if($('setDismemberOn'))$('setDismemberOn').onclick=()=>{prefs.dismember=true;preferences()};
if($('setDismemberOff'))$('setDismemberOff').onclick=()=>{prefs.dismember=false;preferences()};
if($('setSevereOn'))$('setSevereOn').onclick=()=>{prefs.severeWounds=true;preferences();refreshWoundVisuals()};
if($('setSevereOff'))$('setSevereOff').onclick=()=>{prefs.severeWounds=false;preferences();refreshWoundVisuals()};
if($('setArtilleryOn'))$('setArtilleryOn').onclick=()=>{prefs.artillery=true;preferences()};
if($('setArtilleryOff'))$('setArtilleryOff').onclick=()=>{prefs.artillery=false;if(typeof resetCityArtillery==='function')resetCityArtillery();preferences()};
function refreshWoundVisuals(){
 try{
  const list=[];
  if(typeof p!=='undefined'&&p)list.push([p,typeof player!=='undefined'?player:null]);
  if(typeof enemy!=='undefined')for(const a of enemy)list.push([a,a.model]);
  if(typeof clones!=='undefined')for(const c of clones)list.push([c,c.model]);
  for(const [a,f] of list)if(a&&f){f.trailKey=null;if(typeof updateDamage==='function')updateDamage(a,f)}
 }catch(e){}
}
if($('setCam3'))$('setCam3').onclick=()=>{prefs.third=true;if(typeof p!=='undefined'&&p){p.third=true;p.aim=false;buttons();}preferences()};
if($('setCam1'))$('setCam1').onclick=()=>{prefs.third=false;if(typeof p!=='undefined'&&p){p.third=false;p.aim=false;buttons();}preferences()};
if($('setSens'))$('setSens').oninput=e=>{prefs.sens=clamp(parseFloat(e.target.value)||1.0,0.5,2.0);preferences()};
if($('setSoundOn'))$('setSoundOn').onclick=()=>{prefs.mute=false;preferences()};
if($('setSoundOff'))$('setSoundOff').onclick=()=>{prefs.mute=true;preferences()};
if($('setProfOn'))$('setProfOn').onclick=()=>{if(window.__fpsProf&&window.__fpsProf.setEnabled)window.__fpsProf.setEnabled(true);else try{localStorage.setItem('brFpsDiag','1')}catch(e){}syncSettingsUI()};
if($('setProfOff'))$('setProfOff').onclick=()=>{if(window.__fpsProf&&window.__fpsProf.setEnabled)window.__fpsProf.setEnabled(false);else try{localStorage.setItem('brFpsDiag','0')}catch(e){}syncSettingsUI()};
document.querySelectorAll('#errFilters button').forEach(b=>b.onclick=()=>{
 _errFilter=b.dataset.ef||'all';
 document.querySelectorAll('#errFilters button').forEach(x=>x.classList.toggle('active',x===b));
 renderErrorHistory();
});
if($('errCopyAll'))$('errCopyAll').onclick=async()=>{
 const txt=window.__errorHistory?window.__errorHistory.formatText():'';
 let ok=false;
 try{if(navigator.clipboard&&navigator.clipboard.writeText){await navigator.clipboard.writeText(txt);ok=true;}}catch(e){}
 if(!ok){
  try{const ta=document.createElement('textarea');ta.value=txt;ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.select();document.execCommand('copy');document.body.removeChild(ta);ok=true;}catch(e){}
 }
 const btn=$('errCopyAll');
 if(btn){const prev=btn.textContent;btn.textContent=ok?'СКОПИРОВАНО!':'НЕТ ДОСТУПА';setTimeout(()=>{btn.textContent=prev;},1500);}
};
if($('errClearAll'))$('errClearAll').onclick=()=>{if(window.__errorHistory)window.__errorHistory.clear();renderErrorHistory();updateErrorBadges();};
if(window.__errorHistory)window.__errorHistory.onChange(()=>{updateErrorBadges();if($('settingsModal')&&!$('settingsModal').hidden&&$('errHistBody')&&!$('errHistBody').hidden)renderErrorHistory();});
$('help').onclick=()=>panel('manual');$('pause').onclick=pauseGame;$('exit').onclick=menu;
$('resume').onclick=$('close').onclick=goBack;
document.querySelectorAll('[data-p]').forEach(el=>el.onclick=()=>panel(el.dataset.p));
window.onkeydown=e=>{
 if(e.repeat)return;
 if(e.code==='Escape'){goBack();return}
 if(!playing)return;
 if(p.out&&['Space','KeyE'].includes(e.code)){if(p.captive){pulling=true;struggle()}else awake();return}
 if(p.flee&&['KeyW','KeyA','KeyS','KeyD'].includes(e.code)){p.flee=0;buttons();}
 if(p.flee&&!['KeyV','KeyM','KeyI'].includes(e.code))return;keys[e.code]=true;
 let f={KeyG:recoverBody,KeyK:summonClone,KeyZ:zoomFace,KeyV:toggleView,KeyC:crouchToggle,KeyL:proneToggle,KeyQ:dodge,KeyE:doUse,KeyB:pressWound,KeyT:quickBandage,KeyR:reload,KeyF:melee,KeyH:toggleHands,KeyM:pauseGame,KeyI:()=>panel('health'),Space:vault,KeyX:toggleAim,Enter:fire}[e.code];
 if(f)f()
};
window.onkeyup=e=>{delete keys[e.code];if(['KeyE','Space'].includes(e.code))pulling=false};
document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseGame()});
addEventListener('pagehide',saveGame);
preferences();
if(typeof loadIshimuraAssets==='function'){
 loadIshimuraAssets().then(()=>{if(prefs.ethanModel==='ishimura'&&typeof rebuildHeroModel==='function')rebuildHeroModel();}).catch(()=>{});
}
