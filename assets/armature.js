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
 skin.bind(sk);skin.normalizeSkinWeights();
 const face=head.userData.face.mesh;
 bindExpression(face,sk);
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
 mesh.bind(sk,mesh.matrixWorld.clone());mesh.normalizeSkinWeights();mesh.frustumCulled=false
}
function animateFaceBones(a,f,mood){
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
 // Secondary motion of damp locks. Integrate the tip response in short steps.
 const hair=f.head.userData.hairDrift?.value;
 if(hair){
  const g=f.gait,force=V(.0028*(g?.turn||0),.23*(g?.impact||0),.046*(g?.lean||0)+.004*hit);
  const velocity=f.hairVelocity||(f.hairVelocity=V());
  if(f.lastHead){
   const q=f.lastHead.clone().invert().multiply(r[4].quaternion);
   velocity.x+=clamp(q.y*.69+q.z*.6,-.095,.095);
   velocity.z+=clamp(q.x*.55,-.085,.085)
  }
  f.lastHead=r[4].quaternion.clone();
  for(let t=dt;t>0;){
   const d=min(.009,t);t-=d;
   velocity.addScaledVector(force,228*d).addScaledVector(hair,-228*d).multiplyScalar(Math.exp(-14*d));
   hair.addScaledVector(velocity,d).clampLength(0,.012)
  }
 }
 animateFaceBones(a,f,mood)
}
