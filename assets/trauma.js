'use strict';
function capMaterial(){
 return new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,specular:0x583131,shininess:26})
}
function makeCap(parent,rim){
 const g=new T.BufferGeometry(),count=rim.length*1.5;
 const colors=new Float32Array(count*3);
 for(let i=0;i<count;i++)new T.Color(prefs.less?0x514e46:i%3===2?0x381212:i%4===0?0x751818:0x581214).toArray(colors,i*3);
 g.setAttribute('position',new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage));
 g.setAttribute('color',new T.BufferAttribute(colors,3));
 const m=new T.Mesh(g,capMaterial());m.frustumCulled=false;parent.add(m);
 const center=V(),tmp=V(),points=rim.map(()=>V());
 m.userData.fit=get=>{
  center.set(0,0,0);
  for(let i=0;i<points.length;i++){get(rim[i],points[i]);center.add(points[i])}
  center.multiplyScalar(1/max(1,points.length));
  const v=g.attributes.position;
  for(let i=0,j=0;i<rim.length;i+=2){
   for(let q of [points[i],points[i+1],center]){tmp.copy(q);v.setXYZ(j++,tmp.x,tmp.y,tmp.z)}
  }
  v.needsUpdate=true;g.computeVertexNormals()
 };
 return m
}
function removePart(c){
 detachObj(c.root);
 c.root.traverse(m=>{if(m.isMesh&&!m.userData.borrowed){m.geometry.dispose();m.material.dispose()}})
}
function partTick(){
 for(let i=looseParts.length-1;i>=0;i--){
  let c=looseParts[i],{root,spin,velocity:v,u}=c;
  if(prefs.less){removePart(c);looseParts.splice(i,1);continue}
  if((c.age+=dt)>3.6)continue;
  const n=Math.ceil(dt*90),h=dt/n,q=root.position;
  for(let j=0;j<n;j++){
   const before=q.clone();v.y-=9.81*h;q.addScaledVector(v,h);
   const wall=trace(before,q,u);
   if(wall<1){q.lerpVectors(before,q,max(0,wall-.05));v.x*=-.26;v.z*=-.26;v.y*=.45;spin.multiplyScalar(.62)}
   root.rotateX(spin.x*h);root.rotateY(spin.y*h);root.rotateZ(spin.z*h);
   let adjust=-Infinity;
   for(const t of c.samples){
    const tip=t.clone().applyQuaternion(root.quaternion).add(q);
    adjust=max(adjust,levelAt(tip.x,tip.z,before.y,u)+.048-tip.y)
   }
   if(adjust>0){
    q.y+=adjust;v.y=abs(v.y)*.23;v.x*=.77;v.z*=.77;spin.multiplyScalar(.82);
    if(!c.contact){c.contact=true;feedPool(q.x,q.z,u,.23,q.y)}
   }
  }
 }
}
function readyToRise(){
 return !p.captive&&!!p.out&&p.time-p.fallenAt>=.72&&(!player.rag||player.rag.age>3.8||player.rag.age>=.6&&player.rag.n[0].distanceTo(player.rag.prev[0])<.033)
}
function canRecover(){
 return !p.captive&&!!(p.loss||p.out||p.holes?.length||p.burns||p.injury.some(x=>x>0)||p.bleed||p.hp<(p.maxHp||250))
}
function recoverBody(){
 if(!canRecover()||pair||p.out&&!readyToRise())return;
 if(p.out)awake();
 p.loss=p.lastLoss=p.trauma=p.burns=p.burn=p.heat=p.pierced=p.shots=0;
 p.brush=[0,0,0];p.injury=[0,0,0,0,0];if(typeof resetAnatomyState==='function')resetAnatomyState(p);else p.limbHits={};p.holes=[];if(player.stream){player.stream.array.fill(0);player.stream.needsUpdate=true}
 p.bleed=p.bleedMinor=p.bleedSerious=p.urine=p.diarrhea=p.blood=p.pain=p.flinch=p.sinceHit=p.alert=p.press=p.panic=p.flee=0;
 p.hp=p.maxHp||250;p.bloodMl=p.bloodMaxMl||4800;p._healAnim=null;if(typeof clearBodyBandages==='function')clearBodyBandages(p,player);p._bloodDepletedLogged=false;p.guard=max(p.guard,2);p.cooldown=max(8,p.cooldown);
 if(p.returnRifle&&!p.lostGun){p.hands=false;p.knife=false}
 p.returnRifle=false;p.attack='';p.swing=p.dodge=0;player.drip=0;
 player.covered=null;applyLoss(player,0);prepareStep(p,player);buttons();ui();saveGame();
 say('Тело восстановлено',2)
}
// World-space impulse into the Verlet solver. Rebuild nearby collision candidates
// after each new shock so a resting body can travel beyond its first contact zone.
function contactsNear(rag,u){
 const hip=rag.n[0];
 rag.walls=solids[u||0].filter(b=>b.l<hip.x+4&&b.r>hip.x-4&&b.n<hip.z+4&&b.s>hip.z-4);
 rag.zone=hip.clone()
}
function blastImpulse(f,center,amount,under=0){
 const rag=f.rag,hip=rag.n[0],axis=delta(hip,center);
 axis.y=0;if(axis.lengthSq()<.002)axis.set(.36,0,-.93);
 axis.normalize();
 const tangent=V(-axis.z,0,axis.x);
 const velocity=axis.clone().multiplyScalar(2.4+6.4*amount);
 velocity.y=1.4+4.6*amount;
 const spin=tangent.multiplyScalar(-(1.7+amount*2.65)).addScaledVector(ey,1.66*(amount-.32));
 for(let i=0;i<rag.n.length;i++){
  const q=rag.n[i],last=rag.prev[i],offset=delta(q,hip);
  const v=delta(q,last).multiplyScalar(.32/fixedStep);
  v.addScaledVector(velocity,i<=4?1.04:.97);
  v.add(spin.clone().cross(offset).clampLength(0,3.7));
  v.addScaledVector(delta(q,center).normalize(),.39*amount);
  if(!Number.isFinite(v.x)||!Number.isFinite(v.y)||!Number.isFinite(v.z))v.set(0,0,0);
  last.copy(q).addScaledVector(v.clampLength(0,14),-fixedStep)
 }
 rag.age=rag.sum=0;rag.quiet=0;rag.thump=false;contactsNear(rag,under)
}
function shockWave(origin){
 for(const c of looseParts){
  const q=c.root.position,d=q.distanceTo(origin);
  if(c.u||d>6||trace(origin,q)<.99)continue;
  c.velocity.copy(delta(q,origin)).normalize().multiplyScalar(8-d);c.velocity.y+=3.3;
  c.spin.set(7,-11,6);c.age=0
 }
 for(const a of [p,...enemy,...(typeof clones!=='undefined'?clones:[])]){
  if(a.under)continue;
  if(a.captive){if(dist(a,origin)>8.7)continue;escapePrison()}
  const f=liveRig(a),before=!!f.rag;
  if(!before&&dist(a,origin)>8.7)continue;
  if(!before){animate(a,f);f.root.updateMatrixWorld(true)}
  const nodes=f.rag?.n||f.r.map(b=>b.getWorldPosition(V()));
  const mid=nodes[1],d=mid.distanceTo(origin);
  if(d>=7.3)continue;
  const visible=j=>trace(origin,nodes[j])>.997;
  let exposure=0;
  for(const i of [0,1,2,4,5,11])if(visible(i))exposure++;
  if(!exposure)continue;
  exposure/=6;
  const force=clamp(1-d/7.3)*exposure;
  if(force<.025)continue;
  blastZones(a,nodes,origin,visible,force);
  if(force>.53&&!missing(a,byFlag[32768])&&visible(1)){
   let q=origin.clone().sub(nodes[1]).applyQuaternion(f.root.quaternion.clone().invert());
   const front=q.z<=0||force>.79;
   const e1=front?'abdomen_mid':'lower_back';
   wound(a,2,true,{x:clamp(q.x*.052,-.075,.075),y:.991,z:front?-.098:.084,bone:1,deep:true,open:force>.62,evisc:force>.62?e1:null,fractured:force>.68});
   if(force>.68){
    const e2=front?(q.x<0?'chest_l':'chest_r'):'upper_back';
    wound(a,1,true,{x:front?(q.x<0?-.088:.088):0,y:1.195,z:front?-.102:.095,bone:2,deep:true,open:true,evisc:e2,fractured:true,boneKey:e2==='upper_back'?'spine_thoracic':(q.x<0?'ribcage_l':'ribcage_r')});
   }
   if(force>.76&&front){
    const e3=q.x<0?'flank_l':'flank_r';
    wound(a,2,true,{x:q.x<0?-.115:.115,y:1.01,z:-.02,bone:1,deep:true,open:true,evisc:e3,fractured:true});
   }
   if(typeof addBleed==='function')addBleed(a,0,1.25);else a.bleed=min(5,(a.bleed||0)+1.25)
  }
  if(!before&&a.hp>0){
   if(force>=.38&&a===p)p.guard=0;
   hit(a,2,force*122);
   if(force>=.38&&a.hp>0){
    if(a===p){
     if(vital(p))knockOut();
     else if(goneLegs(p)){p.stance=2;p.aim=false;buttons()}
     else knockOut()
    }else kill(a)
   }
  }
  if(f.rag){
   updateRagMask(f);
   blastImpulse(f,origin,force);
   if(a===p){p.fallenAt=p.time;p.flee=0;p.aim=false;clearTouch();saveGame()}
  }else if(a===p){p.fear=min(100,p.fear+33*force);p.alert=.39}
 }
}
function updateRagMask(f){
 const rag=f.rag;if(!rag)return;
 rag.omit=new Set();
 for(const l of regions)if(f.loss&l.flag){
  if(l.group==='head')rag.omit.add(4);
  if(l.group==='body')for(let j of [5,6,7,11,12,13])rag.omit.add(j);
  if(l.side&&l.rank>=2){
   rag.omit.add(l.at+(l.rank===3?2:1));
   if(l.rank===3)rag.omit.add(l.at+1)
  }
 }
 rag.edges=rag.edges.filter(e=>!rag.omit.has(e.i)&&!rag.omit.has(e.j))
}
function savePose(f){
 if(!f?.rag)return;
 const {n,prev,age}=f.rag;
 return {n:n.map(q=>q.toArray()),prev:prev.map(q=>q.toArray()),age}
}
function loadPose(f,pose,u){
 if(!f.rag||!pose)return;
 const ok=list=>Array.isArray(list)&&list.length===17&&list.every(v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite));
 if(!ok(pose.n)||!ok(pose.prev))return;
 for(let i=0;i<17;i++){
  f.rag.n[i].fromArray(pose.n[i]);f.rag.prev[i].fromArray(pose.prev[i])
 }
 f.rag.age=clamp(pose.age||0,0,5);
 contactsNear(f.rag,u)
}
function syncBodyPosition(a,rag){
 const q=rag.n[0];
 const isMK=typeof isMountainKing==='function'&&isMountainKing();
 if(isMK){a.x=clamp(q.x,-55.8,55.8);a.z=clamp(q.z,-71.8,71.8);}
 else{a.x=clamp(q.x,-36.6,36.6);a.z=clamp(q.z,-187.5,83.8);}
 if(!a.under){
  if(isMK){a.y=terrainY(a.x,a.z);}
  else{
   const r=ramp(a.x,a.z),ef=typeof edgeFloorAt==='function'?edgeFloorAt(a.x,a.z,q.y):-1;
   a.y=r>=0?r:(ef>=0?ef:(insideRoom(a.x,a.z)&&q.y>slabTop-.05?slabTop:0));
  }
 }
}
// One planted foot, then a short ballistic transfer. No contacts or footprints
// for the other leg. Time-based spring response keeps the body balanced at rest.
function supportStep(a,f,d,yaw,vx,vz){
 let g=f.gait;
 if(g.air)g=prepareStep(a,f);
 const j=goneLegs(a)===4?1:0,b=g.feet[j],s=b.s,vel=hypot(vx,vz),moving=vel>.055;
 const support=footPlan(a,s,yaw,0,0,0),period=.62,start=.49;
 g.feet[1-j].planted=false;g.air=false;g.run=0;
 if(g.jumpPhase==null)g.jumpPhase=0;
 if(moving||g.jumpPhase>0||support.distanceTo(b.at)>.19){
  g.jumpPhase+=d/period;
  if(g.jumpPhase>=1){
   g.jumpPhase=0;b.at.copy(b.goal);b.planted=true;b.angle=b.roll=b.u=0;b.serial++;
   if(a===p){foot(a);footprint(a,yaw,{x:b.at.x+.06*sin(yaw),z:b.at.z-.06*cos(yaw)})}
  }
 }
 const t=g.jumpPhase,u=clamp((t-start)/(1-start)),lift=sin(PI*u);
 if(t>=start){
  if(b.planted){b.from.copy(b.at);b.planted=false}
  b.goal.copy(footPlan(a,s,yaw,vx,vz,period*(1-t+.19)));
  b.u=u;b.at.lerpVectors(b.from,b.goal,u*u*(3-2*u));b.at.y+=.157*lift;
  b.yaw=yaw;b.angle=-.31*lift;b.roll=.18*lift
 }
 const w=1-Math.exp(-d*14),compression=t<start?sin(PI*t/start):0;
 g.hip=mix(g.hip,s*(.077-.022*lift),w);g.load=s*(1-lift);
 g.tilt=mix(g.tilt,.11*s*(1-.66*lift),w);
 g.twist=mix(g.twist,.48*s*(compression-lift),w);
 g.lag=mix(g.lag,g.twist,w*.46);g.impact=.045*compression;
 g.bob=-.052-.077*compression+4.905*(period*(1-start))**2*u*(1-u);
 g.active=mix(g.active,moving?1:0,w);
}
function injuryGrip(a,s,r,grip,walk,flat,strike){
 const missing=goneArms(a)&(s<0?1:2),leg=goneLegs(a),hurt=goneArms(a);
 const oneArm=hurt>0&&hurt<3;
 const cPhase=a.step*2.8+(oneArm?0:(s<0?PI:0));
 if(flat>.25){
  if(missing){
   // Arm stump rocks forward & pushes against ground in anti-phase to help propel crawl
   const stumpPh=a.step*2.8+(s<0?PI:0);
   const reach=sin(stumpPh)*walk,up=max(0,cos(stumpPh))*walk;
   grip.lerp(V(s*(.20+.05*up),.055+.07*up,-.34-.13*reach),flat);
   return
  }
  const reach=sin(cPhase)*walk,up=max(0,cos(cPhase))*walk;
  const reachZ=oneArm?(-.48-.22*reach):(-.48-.18*reach);
  const handX=oneArm?(s*(.155+.055*up)):(s*(.21+.05*up));
  grip.lerp(V(handX,.062+.095*up,reachZ),flat);
  return
 }
 if(missing){
  grip.copy(r[1].position).add(V(s*.134,.018+.03*sin(now*2.4),-.20-.04*walk))
 }else if(hurt&&!a.knife&&flat<.25){
  const restHand=r[2].position.clone().add(V(-s*.132,-.08+.014*sin(now*1.7),-.148));
  grip.lerp(restHand,(1-strike)*(.92-.49*walk))
 }
}
function injuredFirstPerson(){
 const fists=hand.userData.fists.children,bind=loneHand(p)>0?1:0;
 const fist=fists[bind];
 if(!hand.userData.blade)hand.userData.blade=makeBlade(fist);
 if(hand.userData.blade.parent!==fist)fist.add(hand.userData.blade);
 hand.userData.blade.visible=!!p.knife;
 const swing=sin(PI*p.swing/(p.duration||1));
 for(let j=0;j<2;j++){
  const o=fists[j];
  o.visible=!(goneArms(p)&(1<<j));
  o.position.z=-.002-(j===bind&&p.attack!=='kick'?swing*.26:0);
  o.rotation.y=p.knife&&j===bind?.56*swing*loneHand(p):0;
  o.position.y=p.stance===2&&goneLegs(p)?-.082+.062*p.striding*sin(p.step*3.5+j*PI):0
 }
 if(p.hands){hand.position.set(0,-.165,-.346);hand.rotation.set(0,0,0)}
}
// Get up from the last solved pose instead of resetting to a standing keyframe.
function rememberRise(f){
 if(!f.rag)return;
 f.root.updateMatrixWorld(true);applyRag(p,f);
 // Sanitize ragdoll snapshot before riseBlend so blast-inverted pelvis/stretched limbs never mangle recovery
 const pose=f.r.map((b,i)=>{
  b.scale.set(1,1,1);
  const pos=b.position.clone(), q=b.quaternion.clone();
  if(!Number.isFinite(pos.x)||!Number.isFinite(pos.y)||!Number.isFinite(pos.z))pos.copy(rest[i]);
  if(i===0){
   pos.x=clamp(pos.x,-.45,.45);pos.y=clamp(pos.y,.14,1.05);pos.z=clamp(pos.z,-.45,.45);
   const up=ey.clone().applyQuaternion(q);
   if(up.y<-.15){q.setFromEuler(new T.Euler(0.35,0,0));}
  }
  return {p:pos,q};
 });
 for(const i of chains){
  const rootIdx=legChain(i)?0:2;
  const maxR=boneScale(i,i+1)+boneScale(i+1,i+2)+.08;
  const d=pose[i+2].p.clone().sub(pose[rootIdx].p);
  if(d.length()>maxR)pose[i+2].p.copy(pose[rootIdx].p).addScaledVector(d.normalize(),maxR);
 }
 f.rise={time:now,pose};
}
function riseBlend(a,f){
 const start=f.rise;if(!start)return;
 const u=clamp((now-start.time)/(a.stance===2?.65:.88));
 if(u>=1||a.hp<=0||(u>.62&&(a.striding>.35||a.aim||a.swing||a.reload))){f.rise=null;return}
 const r=f.r,from=start.pose;
 const weight=easeBand(u,.02,.96),reach=easeBand(u,0,.77);
 // Chest rolls into the push first. Knees and hips follow, head recovers last.
 for(let i=0;i<5;i++){
  const t=i===4?easeBand(u,.18,1):i===0?weight:reach;
  r[i].quaternion.slerp(from[i].q,1-t);
  if(!i)r[i].position.lerp(from[i].p,1-t);
  else r[i].position.copy(delta(rest[i],rest[i-1]).applyQuaternion(r[i-1].quaternion)).add(r[i-1].position)
 }
 for(let i of chains){
  const leg=legChain(i),parent=leg?0:2,s=i<11?-1:1;
  const goal=r[i+2].position.clone().lerp(from[i+2].p,1-(leg?reach:weight));
  follow(r,i,parent);
  if(!leg&&!(goneArms(a)&(s<0?1:2))){
   const support=V(s*.32,.085,-.26);
   goal.lerp(support,easeBand(u,0,.28)*(1-easeBand(u,.39,.76)))
  }
  const _pole=a.stance===2?(leg?V(s*.35,.32,-.45):V(s*.85,.28,.55)):hingePole(i,r[parent].quaternion);
  bend(r,i,goal,_pole);
  r[i+2].quaternion.slerp(from[i+2].q,1-weight)
 }
 f.gun.visible=f.gun.visible&&u>.74
}
