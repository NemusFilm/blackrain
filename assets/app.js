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
try{Object.assign(prefs,JSON.parse(localStorage.prefs||'{}'));saveData=JSON.parse(localStorage.getItem(slot))}catch(e){}
if(saveData)$('play').firstChild.textContent='ПРОДОЛЖИТЬ';
function saveGame(){
 if(!p)return;
 try{
  localStorage.setItem(slot,JSON.stringify({p,mud:saveMud(),pose:savePose(player),bodies:enemy.map(a=>savePose(a.model)),tracks:steps.slice(-400),enemies:enemy.map(({model,...a})=>a),stains:marks.map(a=>a.v)}));saved=true
 }catch(e){saved=false}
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
 animate(p,player);
 let E=eye(),third=p.third&&!p.aim,amp=(.0018+p.cold*.000036+p.panic*.000061+p.injury[3]*.004+p.pain*.000042);
 if(p.aim||!third||p.striding>.1||p.flee||p.out)closeOrbit=false;
 zooming=mix(zooming,+closeOrbit,1-Math.exp(-max(dt,.004)*14));
 camera.rotation.set(p.pitch+p.kick*.049+sin(now*2.1)*amp,-p.yaw+cos(now*1.4)*amp,p.flinch*.164,'YXZ');
 camera.position.copy(E);
 let fov=p.aim?36:third?61-23*zooming:68;
 if(p.captive){
  third=true;const c=p.captive;
  const mid=V(p.x,c.phase==='carry'?1.22:1.12,p.z);
  const end=mid.clone().add(V(0,.27,2.52).applyQuaternion(rotation(0,-p.yaw,0)));
  camera.position.copy(mid).lerp(end,clamp(trace(mid,end)-.065,.24,1));camera.lookAt(mid)
 }else if(p.out){
  third=true;
  const hip=player.r[0].getWorldPosition(V());
  let end=hip.clone().add(V(.52,1.56,2.1).applyQuaternion(rotation(0,-p.yaw,0)));
  camera.position.copy(hip).lerp(end,clamp(trace(hip,end,p.under)-.06,.22,1));camera.lookAt(hip)
 }else if(third){
  let behind=.5+.5*cos(p.yaw-p.facing);
  E.y-=.162*behind;
  E.lerp(player.head.getWorldPosition(V()).add(V(0,-.038,0)),zooming);
  let q=E.clone().add(V(.49*behind*(1-zooming),-.037*behind,2.16-1.42*zooming).applyQuaternion(camera.quaternion));
  q.y=max(.215,q.y);let u=trace(E,q,p.under);
  camera.position.copy(E).lerp(q,u<1?max(0,u-.068):1);
  if(camera.position.distanceTo(E)<.34){third=false;camera.position.copy(eye())}
 }
 if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix()}
 camera.updateMatrixWorld();
 player.root.visible=third;hand.visible=!third;
 hand.userData.fists.visible=p.hands;
 injuredFirstPerson();
 for(let a of enemy){
  a.model.root.visible=!p.under&&dist(a,p)<72;
  if(a.model.root.visible){
   const settled=a.dead&&a.model.rag&&a.model.rag.age>4;
   if(!settled||!a.model._frozenPose){
    animate(a,a.model);
    if(settled)a.model._frozenPose=true;
   }
  }
 }
 if(typeof clones!=='undefined')for(let c of clones){
  const cd=dist(c,p);
  c.model.root.visible=!p.under&&cd<72;
  if(c.model.root.visible){
   const settled=c.dead&&c.model.rag&&c.model.rag.age>3.5;
   if(!settled||!c.model._frozenPose){
    if(!c.dead&&cd>34&&((frame+(c.uid||0))&1)){
     c.model.root.position.set(c.x,c.y,c.z);
    }else{
     animate(c,c.model);
     if(settled){
      c.model._frozenPose=true;
      c.model.root.traverse(o=>{if(o.isMesh)o.castShadow=false});
     }
    }
   }
  }
 }
}
function drawMiniMap(){
 const mm=$('miniMap');if(!mm||!p||!loaded)return;
 const c=mm.getContext('2d'),W=mm.width,H=mm.height,cx=W*.5,cy=H*.5,rad=W*.5-8,scale=2.35;
 c.clearRect(0,0,W,H);
 c.fillStyle='rgba(10,24,34,0.88)';c.fillRect(0,0,W,H);
 // Grid lines
 c.strokeStyle='rgba(70,115,138,0.22)';c.lineWidth=1;
 const step=8*scale,ox=((-p.x*scale)%step+step)%step,oz=((-p.z*scale)%step+step)%step;
 c.beginPath();
 for(let x=ox;x<W;x+=step){c.moveTo(x,0);c.lineTo(x,H)}
 for(let y=oz;y<H;y+=step){c.moveTo(0,y);c.lineTo(W,y)}
 c.stroke();
 const toX=wx=>cx+(wx-p.x)*scale,toY=wz=>cy+(wz-p.z)*scale;
 // Buildings / rooms
 c.fillStyle='rgba(20,38,50,0.9)';c.strokeStyle='rgba(92,140,162,0.32)';c.lineWidth=1;
 for(let r of rooms){
  const rx=toX(r.x-6),ry=toY(r.z-7),rw=12*scale,rh=14*scale;
  if(rx+rw<0||rx>W||ry+rh<0||ry>H)continue;
  c.fillRect(rx,ry,rw,rh);c.strokeRect(rx,ry,rw,rh);
 }
 // Beacons
 for(let a of places)if(a.kind==='beacon'){
  const bx=toX(a.x),by=toY(a.z);
  if(bx>4&&bx<W-4&&by>4&&by<H-4){
   c.fillStyle=p.beacons[a.id]?'#8dfcd0':'#ffad63';
   c.fillRect(bx-4,by-4,8,8);
  }
 }
 // Extraction gate
 if(p.beacons.every(Boolean)&&!p.finished){
  const ex=toX(extraction.x),ey=toY(extraction.z);
  const dx=ex-cx,dy=ey-cy,d=hypot(dx,dy);
  const px=d>rad?cx+dx/d*rad:ex,py=d>rad?cy+dy/d*rad:ey;
  c.fillStyle='#62ffbd';c.beginPath();c.arc(px,py,5,0,TAU);c.fill();
 }
 // Living enemies (subtle red dots)
 for(let e of enemy){
  if(e.dead||e.hp<=0)continue;
  const ex=toX(e.x),ey=toY(e.z);
  if(ex>4&&ex<W-4&&ey>4&&ey<H-4){
   c.fillStyle='#ff5656';c.beginPath();c.arc(ex,ey,3.2,0,TAU);c.fill();
  }
 }
 // Summoned clones: dead (persistent muted steel-blue X) & alive (bright cyan directional triangle + edge pips)
 if(typeof clones!=='undefined'){
  for(let cl of clones){
   const rawX=toX(cl.x),rawY=toY(cl.z);
   const dx=rawX-cx,dy=rawY-cy,d=hypot(dx,dy);
   const clamped=d>rad;
   const mx=clamped?cx+dx/d*rad:rawX,my=clamped?cy+dy/d*rad:rawY;
   if(cl.dead||cl.hp<=0){
    c.strokeStyle=clamped?'rgba(128,158,176,0.68)':'rgba(154,186,204,0.92)';
    c.lineWidth=clamped?1.6:2.1;
    const s=clamped?3.2:4.2;
    c.beginPath();c.moveTo(mx-s,my-s);c.lineTo(mx+s,my+s);c.moveTo(mx+s,my-s);c.lineTo(mx-s,my+s);c.stroke();
   }else{
    c.save();c.translate(mx,my);
    if(clamped){
     c.fillStyle='#3ae4ff';c.strokeStyle='#051620';c.lineWidth=1.2;
     c.beginPath();c.arc(0,0,3.6,0,TAU);c.fill();c.stroke();
    }else{
     c.rotate(cl.yaw||0);
     c.fillStyle='#3ae4ff';c.strokeStyle='#061a24';c.lineWidth=1.3;
     c.beginPath();c.moveTo(0,-6.2);c.lineTo(4.4,4.6);c.lineTo(0,2.4);c.lineTo(-4.4,4.6);c.closePath();c.fill();c.stroke();
    }
    c.restore();
   }
  }
 }
 // Player arrow at center
 c.save();c.translate(cx,cy);c.rotate(p.yaw);
 c.fillStyle='#ffffff';c.strokeStyle='#08111a';c.lineWidth=1.6;
 c.beginPath();c.moveTo(0,-7.5);c.lineTo(5,5.5);c.lineTo(0,3);c.lineTo(-5,5.5);c.closePath();c.fill();c.stroke();
 c.restore();
}
let _lastMiniMapMs=0;
function draw(){
 updateCoat();cameraTick();mudContact();if(typeof flushSoilUpdates==='function')flushSoilUpdates();
 scene=p.under?cellar:city;
 if(!p.under)animateWeather();flameTick();renderPuddles();
 renderer.render(scene,camera);
 if(hand.visible){renderer.autoClear=false;renderer.clearDepth();stage.position.copy(camera.position);stage.quaternion.copy(camera.quaternion);renderer.render(stage,camera);renderer.autoClear=true}
 const nowMs=performance.now();
 if(nowMs-_lastMiniMapMs>=100){_lastMiniMapMs=nowMs;drawMiniMap();}
 frame++;
}
function ui(){
 $('hud').classList.toggle('down',!!p.out);$('hud').classList.toggle('sighted',!!p.aim&&!p.out);
 $('hud').classList.toggle('afraid',p.flee>0);

 const text=(k,v)=>{if($(k).textContent!==String(v))$(k).textContent=v};
 text('danger','');text('note','');text('sub','');
 $('aim').classList.toggle('on',p.aim);
 $('hud').classList.toggle('quiet',!!p.out||(!p.striding&&p.time>awakeHud&&!p.aim));
 $('hurt').style.opacity=clamp(p.alert*1.8+(1-p.hp/100)*.38);
 $('frost').style.opacity=clamp((p.cold-32)/78);
 let ammo=reloadLabel();
 $('hud').classList.toggle('loadingRound',!!p.reload);
 $('ammo').style.setProperty('--progress',p.reload?((1-p.reload)*100).toFixed(1)+'%':'0%');
 if($('ammo').dataset.a!==ammo){$('ammo').innerHTML=ammo;$('ammo').dataset.a=ammo}
 $('ammo').classList.toggle('empty',!p.round&&!p.hands);
 syncBleed(p);
 const canUseHand=goneArms(p)!==3;
 $('aid').hidden=!!p.out||!canUseHand||(!p.bleed&&!p.press);
 text('aid',p.press?'ПРИЖАТИЕ · '+Math.ceil(p.press):p.bleedMinor>0?'ПРИЖАТЬ РАНУ':'ПРИЖАТЬ (НУЖЕН БИНТ)');
 const showBandage=!p.out&&canUseHand&&(p.bleedSerious>0||(p.bleed>0&&p.bandage>0));
 $('bandageBtn').hidden=!showBandage;
 $('bandageBtn').classList.toggle('empty',!p.bandage);
 text('bandageBtn',p.bandage?'ПЕРЕВЯЗАТЬ · БИНТ ('+p.bandage+')':'НУЖЕН БИНТ (0)');
 let a=nearby();
 text('use',a?{gun:'ПОДНЯТЬ ВИНТОВКУ',evac:'ЭВАКУИРОВАТЬСЯ',home:a.id===p.home?'СОГРЕТЬСЯ':'ОБОСНОВАТЬСЯ',beacon:'ВКЛЮЧИТЬ МАЯК',shaft:'В КОЛЛЕКТОР',ladder:'НА УЛИЦУ',loot:'ВЗЯТЬ ПРИПАСЫ',drop:'ВЗЯТЬ БИНТ'}[a.kind]:'');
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
  text('skip',vital(p)?'СРАСТИСЬ':goneLegs(p)?'ПОЛЗТИ':'ВСТАТЬ')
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
function resetWorldForNewGame(){
 // Remove all enemies
 for(let i=enemy.length-1;i>=0;i--){if(enemy[i].model?.root)enemy[i].model.root.removeFromParent()}
 enemy.length=0;
 // Remove all clones
 if(typeof clearClones==='function')clearClones();
 // Clear persistent impacts (bullet holes, casings, blood, tracks, VFX)
 if(typeof clearPersistentImpacts==='function')clearPersistentImpacts();
 // Clear dynamic world arrays
 for(let i=marks.length-1;i>=0;i--){if(marks[i].spot)marks[i].spot.removeFromParent()}
 marks.length=0;
 steps.length=0;
 if(typeof looseCases!=='undefined'){for(let i=looseCases.length-1;i>=0;i--)if(looseCases[i].model)looseCases[i].model.removeFromParent();looseCases.length=0}
 if(typeof looseParts!=='undefined'){for(let i=looseParts.length-1;i>=0;i--)if(typeof removePart==='function')removePart(looseParts[i]);looseParts.length=0}
 if(typeof effects!=='undefined'){for(let i=effects.length-1;i>=0;i--)if(effects[i].mesh)effects[i].mesh.removeFromParent();effects.length=0}
 if(typeof ord!=='undefined'){for(let i=ord.length-1;i>=0;i--)if(ord[i].mesh)ord[i].mesh.removeFromParent();ord.length=0}
 if(typeof bombs!=='undefined'){for(let i=bombs.length-1;i>=0;i--)if(bombs[i].mesh)bombs[i].mesh.removeFromParent();bombs.length=0}
 if(typeof evacuation!=='undefined'&&evacuation)evacuation.visible=false;
 if(typeof groundGun!=='undefined'&&groundGun){groundGun.removeFromParent();groundGun=null}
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
 try{localStorage.removeItem(slot)}catch(e){}
 saveData=null;needFreshReset=false;
}
window.resetWorldForNewGame=resetWorldForNewGame;
function returnToMenuNewGame(){
 if(window._endingAutoTimer){clearTimeout(window._endingAutoTimer);window._endingAutoTimer=null}
 $('ending').hidden=true;
 playing=false;started=false;needFreshReset=true;
 try{localStorage.removeItem(slot)}catch(e){}
 saveData=null;
 if(audio)audio.suspend();
 menu();
 $('load').textContent='';
 $('play').firstChild.textContent='ВОЙТИ В ГОРОД';
}
window.returnToMenuNewGame=returnToMenuNewGame;
function play(){
 if(loading)return;
 soundStart();
 if(started){resume();return}
 if(loaded&&needFreshReset){
  resetWorldForNewGame();
  startSim(null);restoreTracks(null);draw();ui();resume();voice(0);
  return;
 }
 loading=true;$('load').textContent='ЗАГРУЗКА КВАРТАЛА…';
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
   renderer.compile(city,camera);
   if(_ov){_ov.uMesh.visible=false;_ov.dMesh.visible=false;}
   for(const wm of _warmMeshes)wm.removeFromParent();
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
function toggleView(){faceForward();p.third=!p.third;p.aim=false;buttons()}
function stickMove(e,t){
 let x=e.clientX-t.x,z=t.y-e.clientY,m=1/max(t.r,hypot(x,z));
 stick.x=x*m;stick.z=z*m;$('knob').style.transform='translate('+stick.x*t.r+'px,'+(-stick.z*t.r)+'px)'
}
$('hud').addEventListener('pointerdown',e=>{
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
 let t=touches.get(e.pointerId);if(!t||!playing)return;
 if(t.left){if(p.flee>0){p.flee=0;buttons();}stickMove(e,t)}
 else{
  let k=(p.aim?.92:2.32)/innerHeight;
  p.yaw=turn(p.yaw+(e.clientX-t.x)*k);
  p.pitch=clamp(p.pitch-(e.clientY-t.y)*k,-1.13,1.18);
  t.x=e.clientX;t.y=e.clientY
 }
});
for(let ev of ['pointercancel','pointerup'])window.addEventListener(ev,e=>{
 if(reloadPointer===e.pointerId)reloadPointer=null;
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
 let map=$('chart'),c=map.getContext('2d'),X=x=>256+x*8,Y=z=>380+z*8;
 c.fillStyle='#112431';c.fillRect(0,0,map.width,map.height);
 for(let z=-44;z<=44;z+=4){c.fillStyle='#203441';c.fillRect(0,Y(z),512,1)}
 for(let x=-32;x<=32;x+=4)c.fillRect(X(x),0,1,760);
 c.fillStyle='#2e4553';c.fillRect(X(-26.5),Y(-44),424,704);
 for(let r of rooms){
  c.fillStyle='#0e1b23';c.fillRect(X(r.x-6),Y(r.z-7),96,112);
  c.fillStyle=p.home===r.id?'#ffa952':'#acc0c9';c.font='28px sans-serif';c.textAlign='center';c.fillText(p.home===r.id?'★':'⌂',X(r.x),Y(r.z)+9);
 }
 for(let v of solids[0])if(v.kind==='vault'||v.kind==='crawl'){c.fillStyle='#61727b';c.fillRect(X(v.l),Y(v.n),v.w*8,v.d*8)}
 c.strokeStyle='#6de2d8';c.lineWidth=p.under?8:2;c.setLineDash([9,7]);
 c.beginPath();
 for(let x of [-18.5,2.5,23.5]){c.moveTo(X(x),Y(-40));c.lineTo(X(x),Y(40))}
 for(let z of [-40,0,40]){c.moveTo(X(-18.5),Y(z));c.lineTo(X(23.5),Y(z))}
 c.stroke();c.setLineDash([]);
 function disc(a,r,color){c.beginPath();c.arc(X(a.x),Y(a.z),r,0,TAU);c.fillStyle=color;c.fill()}
 for(let a of vents){disc(a,10,'#70e8d9');disc(a,5,'#122431')}
 for(let a of places)if(a.kind==='beacon'){
  let color=p.beacons[a.id]?'#9efed0':'#ffad63';
  c.fillStyle=color;c.fillRect(X(a.x)-13,Y(a.z)-13,26,26);c.fillStyle='#0e1e29';c.font='bold 21px Arial';c.fillText(a.id+1,X(a.x),Y(a.z)+8)
 }
 c.fillStyle='#d9e8ec';c.font='bold 21px sans-serif';c.fillText('С',255,22);
 if(p.lostGun){const q=p.lostGun;disc(q,13,'#edcc88');c.strokeStyle='#2d2417';c.lineWidth=4;c.beginPath();c.moveTo(X(q.x)-7,Y(q.z)+7);c.lineTo(X(q.x)+7,Y(q.z)-7);c.stroke()}
 if(p.beacons.every(Boolean)&&!p.finished){disc(extraction,14,'#80f4cb');c.fillStyle='#153729';c.font='bold 20px Arial';c.fillText('Ю',X(0),Y(extraction.z)+7)}
 // Summoned clones on full map (living = bright cyan arrows, fallen = persistent X crosses)
 if(typeof clones!=='undefined'){
  for(let cl of clones){
   const cx=X(cl.x),cy=Y(cl.z);
   if(cl.dead||cl.hp<=0){
    c.strokeStyle='#7a9bb0';c.lineWidth=3.5;
    c.beginPath();c.moveTo(cx-8,cy-8);c.lineTo(cx+8,cy+8);c.moveTo(cx+8,cy-8);c.lineTo(cx-8,cy+8);c.stroke();
   }else{
    c.save();c.translate(cx,cy);c.rotate(cl.yaw||0);
    c.fillStyle='#3ae4ff';c.strokeStyle='#061a24';c.lineWidth=2.5;
    c.beginPath();c.moveTo(0,-14);c.lineTo(9,10);c.lineTo(0,6);c.lineTo(-9,10);c.closePath();c.fill();c.stroke();
    c.restore();
   }
  }
 }
 c.translate(X(p.x),Y(p.z));c.rotate(p.yaw);
 c.strokeStyle='#08111a';c.lineWidth=4;c.beginPath();c.moveTo(0,-23);c.lineTo(14,15);c.lineTo(0,10);c.lineTo(-14,15);c.closePath();c.stroke();c.fillStyle='white';c.fill();
}
function preferences(){
 try{localStorage.prefs=JSON.stringify(prefs)}catch(e){}
 $('sound').innerHTML=icon(prefs.mute?'mute':'sound')+' ЗВУК '+(prefs.mute?'ВЫКЛ':'ВКЛ');
 $('mute').textContent='ЗВУК '+(prefs.mute?'ВЫКЛ':'ВКЛ');
 $('quality').textContent=prefs.low?'ГРАФИКА · НИЗКАЯ':'ГРАФИКА · ВЫСОКАЯ';
 $('gore').textContent=prefs.less?'КРОВЬ · МИН.':'КРОВЬ · ПОЛНАЯ';
 if(volume)volume.gain.value=prefs.mute?0:.78;
 if(prefs.mute)hush();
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
 if(tab==='map'){
  let n=p.beacons.filter(Boolean).length;
  c.innerHTML=`<canvas id="chart" width="512" height="760"></canvas><div><h3>СЕВЕРНЫЙ РАЙОН &nbsp; / &nbsp; 07</h3>
  <p><b>${n===3?'Связь восстановлена':'Включите аварийные маяки'} · ${n} из 3</b><br>${p.finished?'Эвакуация завершена. Город открыт для исследования.':n===3?'Ю · Южные ворота на проспекте Мира. Подойдите к зелёным огням и выберите «Эвакуироваться».':'Подойдите к антенне с оранжевым огнём. Третий маяк откроет путь к южным воротам.'}</p>
  <p><span>1</span> &nbsp; Заводская &nbsp; / &nbsp; <span>2</span> &nbsp; Вокзальная &nbsp; / &nbsp; <span>3</span> &nbsp; Проспект Мира</p>
  <p><b>▲</b> &nbsp; Итан &nbsp; &nbsp; <b style="color:#3ae4ff">▲</b> &nbsp; Союзники &nbsp; &nbsp; <b style="color:#7a9bb0">✕</b> &nbsp; Павшие &nbsp; &nbsp; <span>★</span> &nbsp; Убежище &nbsp; &nbsp; ⌂ &nbsp; Дом &nbsp; &nbsp; <b style="color:#70e8d9">○ ┄</b> &nbsp; Люки</p>
  ${p.lostGun?'<p><span>◩</span> &nbsp; Винтовка · '+(p.lostGun.u?'коллектор':p.lostGun.y>2?'второй этаж':streetName(p.lostGun.x))+' · '+Math.ceil(dist(p,p.lostGun))+' м</p>':''}<p class="faint">${Math.floor(p.time/60)} мин в городе &nbsp; · &nbsp; Падений — ${p.comeback}<br>${saved?'Прогресс сохранён на устройстве.':'Не удалось сохранить игру.'}</p></div>`;
  mapDraw()
 }
 if(tab==='health'){
  const line=([v,k])=>'<div class="line"><label>'+v+'</label><meter min="0" max="100" low="43" high="74" optimum="'+(['hp','stamina'].includes(k)?100:0)+'" value="'+p[k]+'"></meter><i>'+Math.ceil(p[k])+'</i></div>';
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
 $('title').hidden=false;$('hud').hidden=$('panel').hidden=true;controlMode='menu';
 if(started){$('load').textContent='';$('play').firstChild.textContent='ПРОДОЛЖИТЬ'}
}
function pauseGame(){if(playing)panel('map')}
function goBack(){
 if(controlMode==='end'){afterEnd(true);return true}
 if(!$('facePanel').hidden){$('facePanel').hidden=true;return true}
 if(controlMode==='ammunition'){closeAmmunition();return true}
 if(controlMode==='face'){closeHead();return true}
 if(playing){pauseGame();return true}
 if(controlMode==='panel'){started?resume():menu();return true}
 return false
}
$('faceBack').onclick=closeHead;
$('mute').onclick=$('sound').onclick=()=>{prefs.mute=!prefs.mute;preferences()};
$('quality').onclick=()=>{prefs.low=!prefs.low;preferences();resize();switchTextures()};
$('gore').onclick=()=>{prefs.less=!prefs.less;preferences();for(let m of marks)m.spot.visible=!prefs.less};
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
preferences()
