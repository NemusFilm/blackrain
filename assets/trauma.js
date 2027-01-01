'use strict';
let _sharedCapMat=null;
function capMaterial(){
 if(!_sharedCapMat)_sharedCapMat=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,specular:0x583131,shininess:26});
 return _sharedCapMat
}
function makeCap(parent,rim){
 const g=new T.BufferGeometry(),count=rim.length*1.5;
 const colors=new Float32Array(count*3);
 for(let i=0;i<count;i++)new T.Color(prefs.less?0x514e46:i%3===2?0x320305:i%4===0?0x5e080b:0x4a0608).toArray(colors,i*3);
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
 c.root.traverse(m=>{if(m.isMesh&&!m.userData.borrowed){if(!m.userData.borrowedGeo&&m.geometry)m.geometry.dispose();if(!m.userData.borrowedMat&&m.material&&m.material!==_sharedCapMat)m.material.dispose()}})
}
const _ptV0=new T.Vector3(),_ptV1=new T.Vector3(),_ptV2=new T.Vector3(),_ptQ=new T.Quaternion();
function _tickRagChain(c){
 const rc=c.ragChain,nodes=rc.nodes,prev=rc.prev,L=rc.restLen,u=c.u;
 if(rc.settled)return;
 const sub=3,h=min(dt,0.033)/sub,gStep=9.81*h*h;
 let maxMove=0;
 for(let s=0;s<sub;s++){
  // Verlet integrate
  for(let k=0;k<nodes.length;k++){
   const cur=nodes[k],pr=prev[k];
   const vx=(cur.x-pr.x)*0.985,vy=(cur.y-pr.y)*0.985,vz=(cur.z-pr.z)*0.985;
   pr.copy(cur);
   cur.x+=vx;cur.y+=vy-gStep;cur.z+=vz;
   // Wall collision
   const wall=trace(pr,cur,u);
   if(wall<1){
    cur.lerpVectors(pr,cur,max(0,wall-0.04));
    pr.x=cur.x+vx*0.25;pr.z=cur.z+vz*0.25;
   }
  }
  // Distance & anatomical hinge constraints (3 iterations)
  for(let it=0;it<3;it++){
   for(let k=0;k<L.length;k++){
    const a=nodes[k],b=nodes[k+1];
    _ptV0.subVectors(b,a);
    const d=_ptV0.length();
    if(d>1e-4){
     const diff=(d-L[k])/d*0.5;
     _ptV0.multiplyScalar(diff);
     a.add(_ptV0);b.sub(_ptV0);
    }
   }
   // Strict anatomical joint limit at middle joint (knee/elbow/ankle/wrist)
   if(nodes.length===3){
    _ptV0.subVectors(nodes[1],nodes[0]).normalize(); // proximal bone dir
    _ptV1.subVectors(nodes[2],nodes[1]).normalize(); // distal bone dir
    const dotV=clamp(_ptV0.dot(_ptV1),-1,1);
    const maxBendCos=(rc.hingeType==='knee'||rc.hingeType==='elbow')?-0.70:0.78; // 135 deg for knee/elbow, ~38 deg for ankle/wrist
    if(dotV<maxBendCos){
     // Pull distal node back within anatomical flexion limit
     _ptV2.copy(_ptV1).lerp(_ptV0,0.35).normalize();
     nodes[2].copy(nodes[1]).addScaledVector(_ptV2,L[1]);
    }
    // Prevent hyperextension / backward knee-or-elbow bend using bendDir
    if(rc.hingeType==='knee'||rc.hingeType==='elbow'){
     _ptV2.subVectors(_ptV1,_ptV0);
     const bendSign=_ptV2.dot(rc.bendDir);
     if(bendSign<-0.06){
      // Project out forbidden hyperextension direction
      nodes[2].addScaledVector(rc.bendDir,-bendSign*L[1]*0.55);
      _ptV1.subVectors(nodes[2],nodes[1]).normalize();
      nodes[2].copy(nodes[1]).addScaledVector(_ptV1,L[1]);
     }
    }
   }
   // Ground collision (flush on ground, +0.012m radius so never floating or sinking)
   for(let k=0;k<nodes.length;k++){
    const nd=nodes[k],pr=prev[k];
    const gy=levelAt(nd.x,nd.z,pr.y,u)+0.014;
    if(nd.y<gy){
     const vy=nd.y-pr.y;
     nd.y=gy;
     pr.x=mix(pr.x,nd.x,0.35);pr.z=mix(pr.z,nd.z,0.35);
     pr.y=nd.y+vy*0.18;
     if(!c.contact){c.contact=true;feedPool(nd.x,nd.z,u,0.28,gy)}
    }
   }
  }
 }
 // Sync articulated segment meshes to live joint nodes
 for(let k=0;k<rc.segs.length;k++){
  const sg=rc.segs[k];
  sg.root.position.copy(nodes[k]);
  _ptV0.subVectors(nodes[k+1],nodes[k]);
  if(_ptV0.lengthSq()>1e-6){
   _ptV0.normalize();
   _ptQ.setFromUnitVectors(ey,_ptV0);
   sg.root.quaternion.copy(_ptQ);
  }
  maxMove=max(maxMove,nodes[k].distanceTo(prev[k]));
 }
 maxMove=max(maxMove,nodes[nodes.length-1].distanceTo(prev[nodes.length-1]));
 if(c.age>1.1&&maxMove<0.0012&&c.contact)rc.settled=true;
}
function partTick(){
 if(typeof tickBoneShards==='function')tickBoneShards();
 if(typeof tickTissueFrags==='function')tickTissueFrags();
 for(let i=looseParts.length-1;i>=0;i--){
  let c=looseParts[i],{root,spin,velocity:v,u}=c;
  if(prefs.less){removePart(c);looseParts.splice(i,1);continue}
  c.age+=dt;
  if(c.ragChain){_tickRagChain(c);continue;}
  if(c.settled||c.age>4.8)continue;
  const n=Math.ceil(dt*60),h=dt/n,q=root.position;
  let onGround=false;
  for(let j=0;j<n;j++){
   const before=(window._ptBefore||(window._ptBefore=new T.Vector3())).copy(q);v.y-=9.81*h;q.addScaledVector(v,h);
   const wall=trace(before,q,u);
   if(wall<1){q.lerpVectors(before,q,max(0,wall-.05));v.x*=-.26;v.z*=-.26;v.y*=.45;spin.multiplyScalar(.62)}
   root.rotateX(spin.x*h);root.rotateY(spin.y*h);root.rotateZ(spin.z*h);
   let adjust=-Infinity;
   for(const t of c.samples){
    const tip=_ptV0.copy(t).applyQuaternion(root.quaternion).add(q);
    adjust=max(adjust,levelAt(tip.x,tip.z,before.y,u)+.004-tip.y)
   }
   if(adjust>0){
    onGround=true;
    q.y+=adjust;v.y=abs(v.y)*.20;v.x*=.74;v.z*=.74;spin.multiplyScalar(.78);
    if(!c.contact){c.contact=true;feedPool(q.x,q.z,u,.23,q.y)}
   }
  }
  if(onGround&&v.lengthSq()<0.015&&spin.lengthSq()<0.08&&c.age>0.7)c.settled=true;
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
 p.brush=[0,0,0];p.injury=[0,0,0,0,0];if(typeof resetAnatomyState==='function')resetAnatomyState(p);else p.limbHits={};p.holes=[];if(player.stream){player.stream.array.fill(0);player.stream.needsUpdate=true}if(player.headStream){player.headStream.array.fill(0);player.headStream.needsUpdate=true}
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
  if(c.u)continue;
  if(c.ragChain){
   const nd0=c.ragChain.nodes[0],d=nd0.distanceTo(origin);
   if(d>6||trace(origin,nd0)<.99)continue;
   const imp=delta(nd0,origin).normalize().multiplyScalar((7-d)*0.85);imp.y+=2.8;
   for(let k=0;k<c.ragChain.nodes.length;k++){
    c.ragChain.prev[k].copy(c.ragChain.nodes[k]).addScaledVector(imp,-fixedStep);
   }
   c.ragChain.settled=false;c.age=0;continue;
  }
  const q=c.root.position,d=q.distanceTo(origin);
  if(d>6||trace(origin,q)<.99)continue;
  c.velocity.copy(delta(q,origin)).normalize().multiplyScalar(8-d);c.velocity.y+=3.3;
  c.spin.set(7,-11,6);c.age=0;c.settled=false
 }
 const _swList=window._swActors||(window._swActors=[]);_swList.length=0;_swList.push(p);
 for(let _i=0;_i<enemy.length;_i++)_swList.push(enemy[_i]);
 if(typeof clones!=='undefined'){for(let _i=0;_i<clones.length;_i++)_swList.push(clones[_i]);}
 for(let _ai=0;_ai<_swList.length;_ai++){const a=_swList[_ai];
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
  // v0.27: blasts/shrapnel pepper exposed body parts with several distinct SMALL wounds (blood trails)
  if(force>.06&&typeof wound==='function'){
   const smallN=force>.45?4:force>.2?3:2;
   const spots=[[0,1.50,-.09,4],[.03,1.22,-.11,2],[-.04,1.02,-.11,1],[.17,1.12,-.03,8],[-.18,1.0,-.02,14],[.1,0.62,-.08,5],[-.1,0.34,-.07,12],[.11,0.66,-.07,11]];
   const off=Math.floor(rand()*spots.length);
   for(let k=0;k<smallN;k++){
    const sp=spots[(off+k*3)%spots.length];
    if(a.loss&&sp[3]!==4&&typeof cutRegions==='function'){/* keep */}
    const mk={x:sp[0]+ran(-.02,.02),y:sp[1]+ran(-.03,.03),z:sp[2]+ran(-.01,.01),bone:sp[3],r:ran(.024,.04),small:true};
    if(sp[3]===4){mk.headHit=true;mk.face=[mk.x,mk.y-1.50,mk.z]}
    a.holes=a.holes||[];
    a.holes.unshift({...mk,time:now});
   }
  }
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
 const isMK=false;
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
