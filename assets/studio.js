'use strict';
// Movement lab. The same skinned character, gait solver and weapon controls as in
// the game, driven by separate inputs. No world tick, ammo consumption or damage.
const moves=['ХОДЬБА','БЕГ','КРАДУЧИСЬ','ХРОМОТА','ПЕРЕЗАРЯДКА','УДАР','БЕЗ ЛЕВОГО ПРЕДПЛЕЧЬЯ','БЕЗ ПРАВОГО ПРЕДПЛЕЧЬЯ','ОПОРА НА ПРАВУЮ НОГУ','ОПОРА НА ЛЕВУЮ НОГУ','ПОЛЗКОМ НА ЛОКТЯХ','БЕЗ ПРЕДПЛЕЧИЙ','ВЗРЫВНАЯ ВОЛНА'];
let movementView=false,moveIndex=0,slowReview=false,rigView=false,previewTime=0,motionClock=0;
let demoFlash,demoRing,stageGrid,jointLines,jointDots,groundShadows;
function prepareReview(){
 demoFlash=sprite(studio,0,.29,-1.4,4,0xffb65c);demoFlash.visible=false;
 demoRing=new T.Mesh(new T.RingGeometry(.96,1,64),new T.MeshBasicMaterial({color:0xffbd80,transparent:true,depthWrite:false,side:T.DoubleSide}));
 demoRing.rotation.x=-PI/2;demoRing.position.set(0,.008,-1.4);studio.add(demoRing);demoRing.visible=false;
 stageGrid=new T.GridHelper(16,32,0x738a95,0x738a95);
 stageGrid.material.transparent=true;stageGrid.material.opacity=.19;
 stageGrid.material.depthWrite=false;studio.add(stageGrid);
 groundShadows=[0,1].map(()=>decal(studio,0,.005,0,.33,.51,0x000508,.88));
 const points=new T.BufferGeometry(),lines=new T.BufferGeometry(),colors=[],dots=[];
 for(let i=0;i<mh.names.length;i++){
  const n=mh.names[i];
  const shade=new T.Color(/finger|wrist|foot|toe/.test(n)?0xffb46a:mh.driver[i]===4?0x9df6d8:0xbcecff);
  colors.push(...shade.toArray(),...shade.toArray());dots.push(...shade.toArray())
 }
 for(let [geo,arr] of [[points,dots],[lines,colors]]){
  geo.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(arr.length),3));
  geo.setAttribute('color',new T.Float32BufferAttribute(arr,3))
 }
 const props={vertexColors:true,transparent:true,opacity:.95,depthTest:false,depthWrite:false};
 jointLines=new T.LineSegments(lines,new T.LineBasicMaterial(props));
 jointDots=new T.Points(points,new T.PointsMaterial({...props,size:3.7,sizeAttenuation:false,map:glowTex}));
 for(let obj of [jointLines,jointDots]){
  obj.renderOrder=199;obj.frustumCulled=false;studio.add(obj)
 }
}
function drawReviewRig(){
 jointLines.visible=jointDots.visible=rigView;
 if(typeof updateInternalSkeleton==='function')updateInternalSkeleton(poseSample,standIn,rigView);
 if(!rigView)return;
 const b=standIn.arm.bones,L=jointLines.geometry.attributes.position,P=jointDots.geometry.attributes.position;
 const v=V(),w=V();
 for(let i=0;i<b.length;i++){
  const _drvTbl=standIn.driverTable||mh.driver;
  const driver=_drvTbl[i]??0,bp=standIn.isIshimura?standIn.arm.bindPos[i]:bindPoints[i];
  const missing=driver>=5?isAbsent(driver):driver===4&&!!(standIn.loss&headBits)||!!(standIn.loss&bodyBits)&&regions.some(z=>standIn.loss&z.flag&&z.group==="body"&&(bp?bp.y:1)<z.level);
  if(missing){L.setXYZ(i*2,0,-100,0);L.setXYZ(i*2+1,0,-100,0);P.setXYZ(i,0,-100,0);continue}
  v.setFromMatrixPosition(b[i].matrixWorld);
  if(standIn.isIshimura){w.set(0,0.04,0).applyMatrix4(b[i].matrixWorld);}else{w.copy(mhEnds[i]).applyMatrix4(b[i].matrixWorld);}
  L.setXYZ(i*2,v.x,v.y,v.z);L.setXYZ(i*2+1,w.x,w.y,w.z);P.setXYZ(i,v.x,v.y,v.z)
 }
 L.needsUpdate=P.needsUpdate=true
}
// A read-only copy of the current injury state. World time is frozen here.
let injuryView=false,examMarks=[],examIndex=0;
function isAbsent(bone){return missing(standIn,regions.find(l=>l.side&&l.at===bone))}
function examineBody(){
 clearRag(standIn);demoRing.visible=demoFlash.visible=false;movementView=false;injuryView=true;
 sampleMood(rememberMood);
 Object.assign(poseSample,{loss:p.loss,holes:(p.holes||[]).slice(),examining:true,hands:true,burns:p.burns||0,injury:p.injury.slice()});
 if(standIn.stream){standIn.stream.array.fill(0);standIn.stream.needsUpdate=true}if(standIn.headStream){standIn.headStream.array.fill(0);standIn.headStream.needsUpdate=true}
 standIn.covered=null;
 examMarks=[null,...poseSample.holes.filter(h=>{
  const l=byFlag[h.edge]||zoneAt(h);
  if(!l)return false;
  if(h.edge)return !(l.group==='leg'&&p.loss&bodyBits)&&!regions.some(z=>p.loss&z.flag&&limbChain(l,z)&&z.rank>l.rank);
  return !missing(p,l)
 })];
 for(const z of regions)if((p.loss&z.flag)&&!poseSample.holes.some(h=>h.edge===z.flag)&&!regions.some(b=>p.loss&b.flag&&limbChain(b,z)&&b.rank>z.rank))
  examMarks.push({edge:z.flag,bone:z.at});
 prepareStep(poseSample,standIn);selectWound(0)
}
function selectWound(index){
 examIndex=(index+examMarks.length)%examMarks.length;
 const h=examMarks[examIndex],l=h&&(byFlag[h.edge||h.rejoined]||zoneAt(h));
 orbitTilt=h?.edge?(l.group==='head'?.37:-.32):.03;
 orbitAngle=h?(h.uv?0:(h.z>0&&!h.edge?PI:0)+(l.side?.43*l.side:0)):-.27;
 reviewUI()
}
function examineTarget(h){
 if(!h)return V(0,.84,0);
 if(h.edge){
  const cap=standIn.caps.find(c=>c.userData.region===h.edge);
  if(cap?.localToWorld&&cap.geometry?.attributes?.position)return cap.localToWorld(V().fromBufferAttribute(cap.geometry.attributes.position,2));
 }
 const obj=h.uv?standIn.head?.userData?.face?.mesh:standIn.skin;
 if(obj?.getVertexPosition&&obj.localToWorld&&h.ids&&h.weights){
  const v=V();
  for(let j=0;j<3;j++)v.addScaledVector(obj.getVertexPosition(h.ids[j],V()),h.weights[j]);
  return obj.localToWorld(v)
 }
 if(h.uv)return standIn.head.getWorldPosition(V());
 const b=clamp(h.bone??0,0,(standIn.r?.length||1)-1);
 if(standIn.r?.[b]?.localToWorld&&rest?.[b])return standIn.r[b].localToWorld(V(h.x||0,h.y??rest[b].y,h.z||0).sub(rest[b]));
 return V(0,.84,0)
}
function reviewUI(){
 $('inspectMode').classList.toggle('selected',injuryView);
 $('inspectMode').textContent=injuryView?'МИМИКА':'РАНЫ';
 $('reviewMode').textContent=movementView?'МИМИКА':'ДВИЖЕНИЕ';
 $('faceTitle').textContent=movementView?'ИТАН   /   ДВИЖЕНИЕ':'ИТАН   /   МИМИКА';
 $('speedMode').classList.toggle('selected',slowReview);
 $('speedMode').textContent=slowReview?'× 0,35':'× 1';
 $('boneMode').classList.toggle('selected',rigView);
 $('boneMode').textContent='СКЕЛЕТ · '+mh.names.length;
 if(injuryView){
  const h=examMarks[examIndex],l=h&&(byFlag[h.edge||h.rejoined]||zoneAt(h));
  $('faceTitle').textContent='ИТАН   /   ОСМОТР';
  $('moodView').dataset.mood='';
  const zName=h?.zoneLabel||l?.label||'';
  $('moodView').textContent=h?zName.toUpperCase()+(h.edge?' · ПОТЕРЯ':h.evisc?' · ПОТРОШЕНИЕ':h.fractured?' · ПЕРЕЛОМ':h.rejoined?' · ШРАМ':h.deep?' · ГЛУБОКАЯ РАНА':''):examMarks.length===1?'НЕТ РАН':'ОБЩИЙ ВИД';
  $('moodN').textContent=String(examIndex+1).padStart(2,'0')+' / '+String(examMarks.length).padStart(2,'0')
 }else if(movementView){
  $('moodView').textContent=moves[moveIndex];$('moodView').dataset.mood='';
  $('moodN').textContent=String(moveIndex+1).padStart(2,'0')+' / '+moves.length
 }
}
function selectMove(n){
 clearRag(standIn);demoRing.visible=demoFlash.visible=false;
 moveIndex=(n+moves.length)%moves.length;
 motionClock=0;sampleMood([0,1,1,3,0,1][moveIndex]??3);
 poseSample.loss=[1,2,4,8,12,3][moveIndex-6]||0;
 poseSample.stance=moveIndex===10?2:moveIndex===2?1:0;poseSample.running=moveIndex===1;
 poseSample.hands=moveIndex>=5;poseSample.knife=moveIndex===7;poseSample.duration=.67;
 poseSample.injury=[0,0,0,0,moveIndex===3?.92:0];
 poseSample.v=poseSample.vx=poseSample.vz=0;
 poseSample.holes=[];poseSample.blood=poseSample.smeared=poseSample.dirt=0;
 poseSample.round=1;poseSample.ejected=false;poseSample.cycle=0;
 prepareStep(poseSample,standIn);reviewUI()
}
function playMotion(d){
 const a=poseSample;
 motionClock+=d;
 if(moveIndex===12){
  if(motionClock>=3.25){selectMove(12);return}
  const t=motionClock-.54;
  demoFlash.visible=t>=0&&t<.32;demoRing.visible=t>=0&&t<.61;
  demoFlash.material.opacity=clamp(1-t/.32);demoRing.material.opacity=clamp(1-t/.61);
  demoRing.scale.setScalar(.03+max(0,t)*9);
  if(t>=0&&!standIn.rag){
   const originalSeed=seed;
   a.hp=0;a.impulseX=a.impulseZ=0;startRag(a,standIn);
   blastImpulse(standIn,V(0,.11,-1.4),.66);
   standIn.rag.preview=true;standIn.rag.walls=[];seed=originalSeed
  }
  if(standIn.rag){ragStep(a,standIn);return}
 }else if(moveIndex>=6){
  const v=(moveIndex===10?.46:goneLegs(a)?.87:1.19)*easeBand(motionClock,0,.34);
  a.striding=1;a.z-=v*d;a.step+=v*d*4.5
 }else if(moveIndex<4){
  const v=[1.46,3.8,1.08,.97][moveIndex]*easeBand(motionClock,0,.36);
  a.z-=v*d;a.striding=clamp(v);a.step+=d*v*4.5;
 }else if(moveIndex===4){
  let t=motionClock%4.54;
  a.kick=clamp(1-(t-.38)*5.1)*(t>=.38);
  a.round=t<.38||t>3.97?1:0;
  a.cycle=t<1.8||t>=3.97?0:t<3.11?1:2;
  a.reload=t>.88&&t<3.97?1-(t-[.88,1.8,3.11][a.cycle])/strokeLengths[a.cycle]:0;
  a.ejected=t>=1.48&&t<=3.97
 }else{
  const time=motionClock%1.77;
  a.swing=time>.47?max(0,a.duration-time+.47):0
 }
 advanceGait(a,standIn,d)
}
function reviewFrame(deltaTime){
 const realTime=now,realStep=dt;
 const elapsed=deltaTime*(slowReview?.35:1);
 const count=max(1,Math.ceil(elapsed*60));
 dt=elapsed/count;
 for(let j=0;j<count;j++){
  previewTime+=dt;now=previewTime;
  if(movementView)playMotion(dt);
  else advanceGait(poseSample,standIn,dt);
  animate(poseSample,standIn)
 }
 standIn.gun.visible=movementView&&!poseSample.hands;
 if(injuryView){
  for(const o of Object.values(standIn.loadout))if(o.isObject3D)o.visible=false;
  standIn.blade.visible=false
 }
 standIn.root.updateMatrixWorld(true);
 stageGrid.visible=movementView;
 standIn.shadow.visible=movementView;standIn.shadow.position.y=.008;
 for(let i=0;i<2;i++){
  const shadow=groundShadows[i];shadow.visible=movementView&&!standIn.rag&&!(poseSample.loss&(4<<i));
  if(!movementView)continue;
  const b=standIn.gait.feet[i];shadow.position.set(b.at.x,.004,b.at.z-.054);
  shadow.material.opacity=.88*clamp(1-3.5*(b.at.y-.077))
 }
 stageGrid.position.z=Math.round(poseSample.z*.5)*2;
 drawReviewRig();
 let center=movementView?V(0,poseSample.stance===2?.34:poseSample.stance===1?.7:.84,poseSample.z-.063):standIn.head.getWorldPosition(V()).add(V(0,-.035,-.026));
 if(standIn.rag){
  const hip=standIn.rag.n[0];center.set(hip.x,.75+.49*(hip.y-.78),hip.z-.15);
  standIn.shadow.material.opacity=clamp(1.2-hip.y*.69)
 }else standIn.shadow.material.opacity=.85;
 const end=V(sin(orbitAngle)*cos(orbitTilt),sin(orbitTilt),-cos(orbitAngle)*cos(orbitTilt)).multiplyScalar(movementView?moveIndex===12?4.98:3.37:.84);
 if(injuryView){
  const h=examMarks[examIndex];center=examineTarget(h);
  end.setLength(!h?3.43:h.uv?.61:h.open?1.18:h.edge?.98:.8)
 }
 camera.position.copy(center).add(end);camera.lookAt(center);camera.updateMatrixWorld();
 renderer.render(studio,camera);now=realTime;dt=realStep
}
function setReviewMode(moving){
 injuryView=false;examMarks=[];
 clearRag(standIn);demoRing.visible=demoFlash.visible=false;movementView=moving;
 orbitAngle=moving?-1.27:-.12;orbitTilt=moving?.106:.03;
 if(moving)selectMove(moveIndex);
 else{sampleMood(rememberMood);prepareStep(poseSample,standIn)}
 reviewUI()
}
let rememberMood=0;
$('boneMode').onclick=()=>{rigView=!rigView;reviewUI()};
$('speedMode').onclick=()=>{slowReview=!slowReview;reviewUI()};
$('inspectMode').onclick=()=>{if(injuryView)setReviewMode(false);else{if(!movementView)rememberMood=demoMood;examineBody()}};
$('reviewMode').onclick=()=>{if(!movementView&&!injuryView)rememberMood=demoMood;setReviewMode(!movementView)};
$('prevMood').onclick=()=>injuryView?selectWound(examIndex-1):movementView?selectMove(moveIndex-1):sampleMood(demoMood-1);
$('nextMood').onclick=()=>injuryView?selectWound(examIndex+1):movementView?selectMove(moveIndex+1):sampleMood(demoMood+1);
function syncFluidButtons(){
 const u=clamp(Math.round((poseSample?.urine??p?.urine)||0),0,3);
 const d=clamp(Math.round((poseSample?.diarrhea??p?.diarrhea)||0),0,3);
 if($('urineMode')){$('urineMode').textContent='МОЧА: '+FLUID_LABELS[u];$('urineMode').classList.toggle('on',u>0)}
 if($('diarrheaMode')){$('diarrheaMode').textContent='ПОНОС: '+FLUID_LABELS[d];$('diarrheaMode').classList.toggle('on',d>0)}
}
if($('urineMode'))$('urineMode').onclick=()=>{const next=((Math.round((poseSample?.urine??p?.urine)||0))+1)%4;setFluidStains(next,poseSample?.diarrhea??p?.diarrhea??0)};
if($('diarrheaMode'))$('diarrheaMode').onclick=()=>{const next=((Math.round((poseSample?.diarrhea??p?.diarrhea)||0))+1)%4;setFluidStains(poseSample?.urine??p?.urine??0,next)};
