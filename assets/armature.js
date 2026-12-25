'use strict';
// MakeHuman hm08 Default. The 17 non-rendering IK / ragdoll handles are kept in
// character space. The deforming hierarchy uses the original 163 parent links.
const mh=suitData.mh, mhIndex=Object.fromEntries(mh.names.map((n,i)=>[n,i]));
const bindPoints=mh.head.map(a=>V(...a)), mhEnds=mh.tail.map((a,i)=>V(...a).sub(bindPoints[i]));
const offsets=bindPoints.map((v,i)=>mh.parent[i]<0?v.clone():delta(v,bindPoints[mh.parent[i]]));
const faceChannels=Array.from(new Set(Object.values(mh.poses).flatMap(rows=>rows.map(r=>r[0]))));
let mainSuit,faceWeights;
function buildArmature(f){
 const {root,skin,head}=f;
 const bones=mh.names.map((n,i)=>{const b=new T.Bone();b.name=n;b.position.copy(offsets[i]);return b});
 bones.forEach((b,i)=>(mh.parent[i]<0?root:bones[mh.parent[i]]).add(b));
 root.updateMatrixWorld(true);
 const sk=new T.Skeleton(bones);
 skin.bind(sk);if(!skin.geometry._normDone){skin.normalizeSkinWeights();skin.geometry._normDone=true}
 const face=head.userData.face.mesh;
 if(face&&face.isSkinnedMesh)bindExpression(face,sk);
 f.arm={sk,bones,angles:new Float32Array(3*bones.length),world:bones.map(()=>new T.Quaternion()),pos:bones.map(()=>V())}
}
// The custom portrait has a different topology from hm08. Fit bands of influence
// to the lids, lips, cheek pads and eyebrows, with the skull as the fallback.
function bindExpression(mesh,sk){
 const geo=mesh.geometry;
 if(!faceWeights){
  let P=geo.attributes.position,ids=[],w=[];
  for(let i=0;i<P.count;i++){
   let x=P.getX(i),y=P.getY(i),z=P.getZ(i),s=x>=0?'.L':'.R';
   const peak=(X,Y,W,H)=>Math.exp(-(((abs(x)-X)/W)**2+((y-Y)/H)**2))*clamp((-z-.026)*25);
   const area=[
    ['jaw',1.65*peak(0,-.106,.094,.032)],
    ['special04',.35*peak(.021,-.088,.04,.019)],
    ['oris01',.86*peak(0,-.075,.013,.009)],
    ['oris07'+s,.81*peak(.017,-.072,.013,.009)],
    ['oris05',.84*peak(0,-.058,.012,.007)],
    ['oris03'+s,.72*peak(.017,-.06,.013,.009)],
    ['levator05'+s,.82*peak(.028,-.066,.012,.012)],
    ['levator04'+s,.34*peak(.034,-.053,.014,.014)],
    ['levator03'+s,.32*peak(.026,-.036,.013,.014)],
    ['levator06'+s,.39*peak(.012,-.026,.009,.009)],
    ['risorius02'+s,.61*peak(.055,-.019,.025,.02)],
    ['risorius03'+s,.68*peak(.052,-.044,.022,.021)],
    ['temporalis02'+s,.24*peak(.066,0,.022,.02)],
    ['oculi01'+s,1.04*peak(.023,.037,.015,.012)],
    ['oculi02'+s,.93*peak(.045,.037,.016,.012)],
    ['temporalis01'+s,.5*peak(.059,.035,.01,.009)],
    ['orbicularis03'+s,.42*peak(.038,.021,.022,.006)],
    ['orbicularis04'+s,.60*peak(.038,.005,.021,.007)],
    ['eye'+s,.15*peak(.038,.014,.012,.005)]
   ];
   area.sort((a,b)=>b[1]-a[1]);let sum=0;
   for(let j=0;j<3;j++){ids.push(mhIndex[area[j][0]]);sum+=area[j][1];w.push(area[j][1])}
   ids.push(mhIndex.head);w.push(max(.34,1-sum*.64))
  }
  faceWeights={id:new T.Uint16BufferAttribute(ids,4),w:new T.Float32BufferAttribute(w,4)}
 }
 geo.setAttribute('skinIndex',faceWeights.id);geo.setAttribute('skinWeight',faceWeights.w);
 mesh.bind(sk,mesh.matrixWorld.clone());if(!geo._normDone){mesh.normalizeSkinWeights();geo._normDone=true}mesh.frustumCulled=false
}
function animateFaceBones(a,f,mood){
 if(f.isClone)return;
 const {bones,angles}=f.arm;
 const U=f.head.userData.face.U,M=U.mimic.value,E=U.emotion.value;
 angles.fill(0);
 function unit(name,amount){
  if(abs(amount)<.0002)return;
  for(const [i,x,y,z] of mh.poses[name]){
   angles[i*3]+=x*amount;angles[i*3+1]+=y*amount;angles[i*3+2]+=z*amount
  }
 }
 const pain=E.y,shut=M.x,cry=M.w,open=M.z;
 const gasp=clamp(E.x),inhalation=.5+.5*sin(now*3.1),down=clamp((a.reload?1:0)+cry*.56+f.treat);
 for(let [side,s] of [['Left',1],['Right',-1]]){
  let effort=1+s*(.1*sin(now*2.7)+.09*pain),lid=clamp(shut+(s>0?1:-1)*.067*pain);
  unit(side+'BrowDown',clamp(-M.y+.28*pain)*effort);
  unit(side+'OuterBrowUp',.51*gasp*effort);
  unit(side+'InnerBrowUp',max(0,M.y)*.86*effort);
  unit(side+'LowerLidUp',.42*pain*effort);
  unit(side+'UpperLidClosed',.66*lid);
  unit(side+'UpperLidOpen',.4*gasp*(1-lid));
  unit(side+'EyeturnRight',max(0,E.w)*.68);
  unit(side+'EyeturnLeft',max(0,-E.w)*.68);
  unit(side+'EyeDown',down*.72);unit(side+'EyeUp',gasp*.16);
  unit(side+'CheekUp',.39*pain*effort);
  unit('Mouth'+side+'PullDown',(.41*cry+.34*pain)*effort);
  unit('Mouth'+side+'PullSide',pain*.32*effort);
  unit('Mouth'+side+'PullUp',mood===8?.29:0)
 }
 unit('NoseWrinkler',.35*pain);unit('CheeksSuck',.28*open*inhalation);
 unit('ChinForward',pain*.14);unit('JawDrop',.58*open);
 unit('UpperLipUp',.19*pain);unit('lowerLipDown',.27*open);
 unit('MouthMoveRight',cry*.085*sin(now*13));
 unit('TongueDown',.23*open);unit('TongueUshape',.17*pain);
 for(const i of faceChannels)bones[i].rotation.set(angles[3*i],angles[3*i+1],angles[3*i+2],'XZY')
}
function driveSkeleton(f,a,act,guard,load,hit,breathe,mood){
 const {r,arm}=f,{bones,pos,world}=arm,dead=a.hp<=0;
 // Rotate in the actor frame, then solve parent-relative transforms. Preserve
 // actual elbow and knee centres as well as the two twist segments per limb.
 const inv=new T.Quaternion();
 function frame(n,i,j=i,t=0,at=null){
  const k=mhIndex[n],p=mh.parent[k],b=bones[k];
  world[k].copy(r[i].quaternion).slerp(r[j].quaternion,t);
  pos[k].copy(at||bindPoints[k]).sub(rest[i]).applyQuaternion(r[i].quaternion).add(r[i].position);
  if(p<0){anchor(b,pos[k],world[k]);return}
  inv.copy(world[p]).invert();
  b.position.subVectors(pos[k],pos[p]).applyQuaternion(inv);
  b.quaternion.multiplyQuaternions(inv,world[k])
 }
 frame('root',0);frame('spine05',0,1,.23);frame('spine04',0,1,.69);
 frame('spine03',1);frame('spine02',1,2,.56);frame('spine01',2);
 frame('neck01',3,4,.1);frame('neck02',3,4,.4);frame('neck03',3,4,.7);
 frame('head',4);
 const tilt=f.gait?.tilt||0;
 for(let side=0;side<2;side++){
  const suffix=side?'.L':'.R',s=side?1:-1,k=side?11:5,h=k+3;
  const bone=n=>bones[mhIndex[n+suffix]];
  frame('pelvis'+suffix,0,k,.15);
  frame('upperleg01'+suffix,k);frame('upperleg02'+suffix,k);
  frame('lowerleg01'+suffix,k+1);frame('lowerleg02'+suffix,k+1);
  frame('foot'+suffix,k+2);
  frame('clavicle'+suffix,2,h,.055);frame('shoulder01'+suffix,2,h,.15);
  frame('upperarm01'+suffix,h);frame('upperarm02'+suffix,h);
  frame('lowerarm01'+suffix,h+1);frame('lowerarm02'+suffix,h+1);
  frame('wrist'+suffix,h+2);
  bone('breast').rotation.x=-.44*breathe;
  const arc=dead?0:f.gait?.feet[side].roll||0;
  for(let j=1;j<=5;j++){
   const hld=dead?.21:guard?.99:s>0?mix(.8,act.hold*.63+act.pinch*.47+.19,load):.64;
   let curl=hld+(j-3)*.039+.06*hit+.019*sin(now*3+j)+tilt*.018;
   if(s>0&&j===2&&!guard)curl=mix(.22+.39*clamp(a.trigger*4),.26+.54*act.hold+.29*act.pinch,load);
   if(j===1)curl=hld*.56+(s>0?.16*act.pinch:0);
   if(f.treat>.01)curl=mix(curl,.12,f.treat);
   if(j>1)bone('metacarpal'+(j-1)).rotation.z=-s*.028*(j-2)*hld;
   for(let ph=1;ph<=3;ph++){
    const q=bone('finger'+j+'-'+ph),amount=curl*[0,.85,1.16,.71][ph];
    q.rotation.set(j===1?-.82*amount:-.29*amount,s*amount*(j===1?-.36:.51),-s*amount*(j===1?.36:.74),'ZXY');
    if(ph<=2||j>1)bone('toe'+j+'-'+ph).rotation.x=arc*(ph===1?.75:.11)*(1-.025*j)
   }
  }
 }
 // v0.22: Real-time 5-zone damped spring-inertia hair physics (crown, bangs, left, right, back)
 const hp=f.head.userData.hairPhys;
 if(hp&&f.head.visible){
  const isHero=a===p;
  const nearCam=isHero||(a.x!==undefined&&p&&hypot(a.x-p.x,a.z-p.z)<24);
  const stepDt=clamp(dt||0.016,0.001,0.05);
  hp.time.value=now;
  if(!nearCam){
   for(let zi=0;zi<5;zi++){
    hp.zones[zi].pos.multiplyScalar(Math.exp(-8*stepDt));
    hp.zones[zi].vel.multiplyScalar(Math.exp(-10*stepDt));
   }
  }else{
   f.head.updateWorldMatrix(true,false);
   const wPos=f._hpWPos||(f._hpWPos=V());
   const wQuat=f._hpWQuat||(f._hpWQuat=new T.Quaternion());
   const invQ=f._hpInvQ||(f._hpInvQ=new T.Quaternion());
   const linVel=f._hpLVel||(f._hpLVel=V());
   const linAcc=f._hpLAcc||(f._hpLAcc=V());
   const locForce=f._hpLocF||(f._hpLocF=V());
   const locGrav=f._hpLocG||(f._hpLocG=V());
   const windW=f._hpWind||(f._hpWind=V());
   f.head.getWorldPosition(wPos);
   f.head.getWorldQuaternion(wQuat);
   invQ.copy(wQuat).invert();
   let yawRate=0,pitchRate=0,rollRate=0;
   if(hp.init&&hp.lastWorldPos&&hp.lastWorldQuat){
    const jump=wPos.distanceTo(hp.lastWorldPos);
    if(jump>0.65||!Number.isFinite(jump)){
     hp.lastWorldPos.copy(wPos);hp.lastWorldVel.set(0,0,0);hp.lastWorldQuat.copy(wQuat);
     for(let zi=0;zi<5;zi++){hp.zones[zi].pos.set(0,0,0);hp.zones[zi].vel.set(0,0,0);}
    }else{
     linVel.copy(wPos).sub(hp.lastWorldPos).divideScalar(stepDt);
     linAcc.copy(linVel).sub(hp.lastWorldVel).divideScalar(stepDt).clampLength(0,26);
     hp.lastWorldVel.lerp(linVel,min(1,stepDt*18));
     const dq=f._hpDq||(f._hpDq=new T.Quaternion());
     dq.copy(hp.lastWorldQuat).invert().multiply(wQuat);
     const sign=dq.w<0?-1:1;
     const angScale=2*sign/stepDt;
     pitchRate=clamp(dq.x*angScale,-14,14);
     yawRate=clamp(dq.y*angScale,-14,14);
     rollRate=clamp(dq.z*angScale,-14,14);
     hp.lastWorldPos.copy(wPos);
     hp.lastWorldQuat.copy(wQuat);
    }
   }else{
    hp.lastWorldPos=wPos.clone();
    hp.lastWorldQuat=wQuat.clone();
    hp.lastWorldVel.set(0,0,0);
    hp.init=true;
    linAcc.set(0,0,0);
   }
   locForce.copy(linAcc).multiplyScalar(-0.0022).applyQuaternion(invQ);
   const g=f.gait;
   if(g){
    locForce.y-=0.011*(g.impact||0);
    locForce.z+=0.006*(g.lean||0);
    locForce.x+=0.0025*(g.turn||0);
   }
   if(hit>0)locForce.z+=0.009*hit;
   if(a.recoil>0.01)locForce.z+=0.014*min(1,a.recoil);
   locGrav.set(0,-1,0).applyQuaternion(invQ);
   locGrav.y+=1.0;
   locGrav.multiplyScalar(0.018);
   const outdoors=!a.under&&!insideRoom(a.x||0,a.z||0);
   if(outdoors){
    const gust=0.55+0.45*sin(now*1.35+(a.x||0)*0.21);
    windW.set(
     (0.0038*sin(now*2.7+(a.z||0)*0.3)+0.0018*cos(now*5.4))*gust,
     -0.0012*gust,
     (0.0032*cos(now*2.1+(a.x||0)*0.25)+0.0015*sin(now*4.8))*gust
    ).applyQuaternion(invQ);
   }else{
    windW.set(0,0,0);
   }
   const zCfg=[
    [195,13.5,0.022,0.72,0.65,0.65],
    [142,10.2,0.036,1.18,1.15,1.25],
    [154,11.0,0.032,1.08,1.05,1.05],
    [154,11.0,0.032,1.08,1.05,1.05],
    [136,10.0,0.034,1.12,1.10,1.00]
   ];
   for(let zi=0;zi<5;zi++){
    const z=hp.zones[zi],cfg=zCfg[zi];
    const fx=locForce.x*cfg[3]+locGrav.x*cfg[4]+windW.x*cfg[5];
    const fy=locForce.y*cfg[3]+locGrav.y*cfg[4]+windW.y*cfg[5];
    const fz=locForce.z*cfg[3]+locGrav.z*cfg[4]+windW.z*cfg[5];
    let wx=0,wy=0,wz=0;
    if(zi===1){wx=-yawRate*0.0022;wy=pitchRate*0.0016;wz=-rollRate*0.0008;}
    else if(zi===2){wz=-yawRate*0.0018;wy=-rollRate*0.0016;wx=yawRate*0.0006;}
    else if(zi===3){wz=yawRate*0.0018;wy=rollRate*0.0016;wx=-yawRate*0.0006;}
    else if(zi===4){wx=yawRate*0.0021;wy=-pitchRate*0.0015;}
    else{wx=-rollRate*0.0012;wz=pitchRate*0.0010;}
    const tx=fx+wx,ty=fy+wy,tz=fz+wz;
    const k=cfg[0],damp=cfg[1],maxD=cfg[2];
    for(let rem=stepDt;rem>0;){
     const sd=min(0.008,rem);rem-=sd;
     z.vel.x+=(tx-z.pos.x)*k*sd;
     z.vel.y+=(ty-z.pos.y)*k*sd;
     z.vel.z+=(tz-z.pos.z)*k*sd;
     const e=Math.exp(-damp*sd);
     z.vel.multiplyScalar(e);
     z.pos.addScaledVector(z.vel,sd);
     if(z.pos.lengthSq()>maxD*maxD)z.pos.setLength(maxD);
    }
    if(!Number.isFinite(z.pos.x)||!Number.isFinite(z.pos.y)||!Number.isFinite(z.pos.z)){
     z.pos.set(0,0,0);z.vel.set(0,0,0);
    }
   }
  }
 }
 animateFaceBones(a,f,mood)
}


// v0.14 — hands and fingers actually wrap the rifle, knife, wound and ground.
const gripBind={
 R:{finger:V(-0.289,-0.630,-0.721).normalize(),palm:V(0.937,-0.030,-0.349).normalize(),palmOff:V(-0.021,-0.027,-0.036)},
 L:{finger:V(0.289,-0.630,-0.721).normalize(),palm:V(-0.937,-0.030,-0.349).normalize(),palmOff:V(0.021,-0.027,-0.036)}
};
function gripBasis(fwd,palm){
 const f=fwd.clone().normalize();
 const u=palm.clone().addScaledVector(f,-palm.dot(f));
 if(u.lengthSq()<1e-8)u.set(0,1,0);
 u.normalize();
 const r=new T.Vector3().crossVectors(f,u).normalize();
 u.crossVectors(r,f).normalize();
 return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(f,u,r));
}
function gripBlend(cur,target,rate){
 return cur+(target-cur)*(1-Math.exp(-max(dt,.001)*rate));
}
function gripHands(a,f,guard,load){
 if(!f.hero||!f.arm||a.hp<=0||(a===p&&p.out))return;
 const {bones}=f.arm;
 f.gripState??={R:{curl:.3,thumb:.25,spread:0},L:{curl:.3,thumb:.25,spread:0}};
 f.root.updateMatrixWorld(true);
 const flat=f.fold||0,treat=f.treat||0;
 for(let side=0;side<2;side++){
  const suffix=side?'.L':'.R',s=side?1:-1,key=side?'L':'R';
  const st=f.gripState[key];
  const bone=n=>bones[mhIndex[n+suffix]];
  const wrist=bone('wrist');
  if(!wrist)continue;
  const holdingRifle=!guard&&!a.lostGun;
  const holdingKnife=!!guard&&!!a.knife&&f.blade&&f.blade.parent===(side?f.r[16]:f.r[10]);
  const crawling=flat>.35;
  const pressing=treat>.3;
  let mode='relaxed';
  if(crawling)mode='crawl';
  else if(pressing)mode='press';
  else if(holdingKnife)mode='knife';
  else if(guard)mode='empty';
  else if(holdingRifle)mode=side?'rifleForend':'rifleGrip';
  st.mode=mode;

  let curlTarget=.32,thumbTarget=.26,spread=0;
  if(mode==='rifleGrip'){curlTarget=1.05;thumbTarget=.9}
  else if(mode==='rifleForend'){curlTarget=1.02;thumbTarget=.86}
  else if(mode==='knife'){curlTarget=1.08;thumbTarget=.92}
  else if(mode==='empty'){curlTarget=.38;thumbTarget=.28}
  else if(mode==='press'){curlTarget=.08;thumbTarget=.06;spread=.4}
  else if(mode==='crawl'){curlTarget=.06;thumbTarget=.04;spread=.5}
  st.curl=gripBlend(st.curl,curlTarget,10);
  st.thumb=gripBlend(st.thumb,thumbTarget,10);
  st.spread=gripBlend(st.spread,spread,10);

  let obj=null,axisLocal=null,radius=.028;
  if(mode==='rifleGrip'||mode==='rifleForend'){obj=f.gun;axisLocal=V(0,0,1);radius=mode==='rifleGrip'?.026:.032}
  else if(mode==='knife'){obj=f.blade;axisLocal=V(0,1,0);radius=.016}

  if(obj){
   obj.updateMatrixWorld(true);
   wrist.updateMatrixWorld(true);
   const wq=wrist.getWorldQuaternion(new T.Quaternion());
   const bind=gripBind[key];
   const fingerDir=bind.finger.clone().applyQuaternion(wq).normalize();
   const palmN=bind.palm.clone().applyQuaternion(wq).normalize();
   const wristPos=wrist.getWorldPosition(new T.Vector3());
   const palmPos=wristPos.clone().add(bind.palmOff.clone().applyQuaternion(wq));
   const axis=axisLocal.clone().transformDirection(obj.matrixWorld).normalize();
   const objPos=obj.getWorldPosition(new T.Vector3());
   // closest point on the object axis to the palm
   const rel=palmPos.clone().sub(objPos);
   const along=rel.dot(axis);
   const axisPt=objPos.clone().addScaledVector(axis,along);
   const radial=palmPos.clone().sub(axisPt);
   radial.addScaledVector(axis,-radial.dot(axis));
   if(radial.lengthSq()<1e-6)radial.copy(palmN).multiplyScalar(-1);
   radial.normalize();
   // seat the palm on the near surface of the grip / handle
   const wantPalm=axisPt.clone().addScaledVector(radial,radius+.006);
   const shift=wantPalm.sub(palmPos);
   if(shift.length()>0.09)shift.setLength(0.09);
   const parent=wrist.parent;
   const parentQ=parent.getWorldQuaternion(new T.Quaternion());
   wrist.position.add(shift.applyQuaternion(parentQ.clone().invert()));
   wrist.updateMatrixWorld(true);

   const wq2=wrist.getWorldQuaternion(new T.Quaternion());
   const fingerNow=bind.finger.clone().applyQuaternion(wq2).normalize();
   const palmNow=bind.palm.clone().applyQuaternion(wq2).normalize();
   const wantPalmN=radial.clone().multiplyScalar(-1);
   let wantFinger=new T.Vector3().crossVectors(axis,radial);
   if(wantFinger.lengthSq()<1e-6)wantFinger.copy(fingerNow);
   wantFinger.normalize();
   if(wantFinger.dot(fingerNow)<0)wantFinger.negate();
   const from=gripBasis(fingerNow,palmNow),to=gripBasis(wantFinger,wantPalmN);
   const rot=to.multiply(from.invert());
   const partial=new T.Quaternion().slerp(rot,1);
   const targetWorld=partial.multiply(wq2);
   const pq=wrist.parent.getWorldQuaternion(new T.Quaternion());
   wrist.quaternion.copy(pq.invert().multiply(targetWorld));
   wrist.updateMatrixWorld(true);
  }else if(mode==='crawl'){
   const wq=wrist.getWorldQuaternion(new T.Quaternion());
   const palmN=gripBind[key].palm.clone().applyQuaternion(wq).normalize();
   const rot=new T.Quaternion().setFromUnitVectors(palmN,V(0,-1,0));
   const partial=new T.Quaternion().slerp(rot,.72*clamp(flat));
   const targetWorld=partial.multiply(wq);
   const pq=wrist.parent.getWorldQuaternion(new T.Quaternion());
   wrist.quaternion.copy(pq.invert().multiply(targetWorld));
   wrist.updateMatrixWorld(true);
  }

  for(let j=1;j<=5;j++){
   const isThumb=j===1;
   let curl=isThumb?st.thumb:st.curl*(1+(j-3)*.025);
   if(!isThumb&&mode==='rifleGrip'&&j===2)curl*=.62; // index stays nearer the trigger
   if(!isThumb&&st.spread>0)curl*=1-st.spread*.7;
   if(j>1){
    const meta=bone('metacarpal'+(j-1));
    if(meta)meta.rotation.z=-s*.03*(j-2)*(isThumb?0:st.curl)+(st.spread?s*.055*(j-3)*st.spread:0);
   }
   for(let ph=1;ph<=3;ph++){
    const q=bone('finger'+j+'-'+ph);
    if(!q)continue;
    const amount=curl*[0,.9,1.18,.82][ph];
    if(isThumb){
     const opp=(mode==='rifleGrip'||mode==='rifleForend'||mode==='knife')?1:.55;
     q.rotation.set(-.7*amount*opp,s*amount*.42*opp,-s*amount*.5*opp,'ZXY');
    }else{
     q.rotation.set(-.34*amount,s*amount*.5,-s*amount*.78,'ZXY');
    }
   }
  }
 }
}
