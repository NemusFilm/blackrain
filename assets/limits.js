const jointLimits={
 knee:[.045,2.52],elbow:[.05,2.49],
 hip:{flex:[-.56,1.88],side:[-.40,1.04]},
 shoulder:{flex:[-1.08,3.05],side:[-.81,1.56]},
 ankle:[[-.74,.51],[-.38,.38],[-.38,.45]],
 wrist:[[-1.24,1.21],[-.66,.66],[-.86,.86]],
 neck:[[-.64,.65],[-1.21,1.21],[-.59,.59]],
 spine:[-.85,.57],trunk:[[-.53,.39],[-.55,.55],[-.34,.34]]
};
const chains=[5,8,11,14],legChain=i=>i===5||i===11;
function hingePole(i,frame){
 const s=i<11?-1:1;
 return (legChain(i)?V(.135*s,0,-1):V(s*.83,-1,.27)).applyQuaternion(frame)
}
function projectLimb(i,base,goal,pole,frame,mid,end){
 // Solve the hinge analytically on the permitted side of the bend plane.
 const leg=legChain(i),A=boneScale(i,i+1),B=boneScale(i+1,i+2),u=delta(goal,base);
 const [lo,hi]=leg?jointLimits.knee:jointLimits.elbow;
 const distance=clamp(u.length(),sqrt(A*A+B*B+2*A*B*cos(hi)),sqrt(A*A+B*B+2*A*B*cos(lo)));
 if(u.lengthSq()<1e-10)u.set(0,-1,0).applyQuaternion(frame);else u.normalize();
 const preferred=pole.clone();
 pole.addScaledVector(u,-u.dot(pole));
 if(pole.lengthSq()<1e-8){
  pole.set(0,leg?-1:0,leg?0:1).applyQuaternion(frame);
  pole.addScaledVector(u,-u.dot(pole))
 }
 pole.normalize();
 const x=(A*A+distance*distance-B*B)/(2*distance);
 const upper=u.clone().multiplyScalar(x).addScaledVector(pole,sqrt(max(0,A*A-x*x))).normalize();
 // Project the whole chain onto its hip/shoulder cone. This preserves bone
 // lengths and bend angle even when a planted endpoint is out of reach.
 const local=upper.clone().applyQuaternion(frame.clone().invert()),s=i<11?-1:1;
 const lim=leg?jointLimits.hip:jointLimits.shoulder;
 let flex=atan2(-local.z,-local.y);
 if(flex<-PI*.75)flex+=TAU;
 flex=clamp(flex,...lim.flex);
 const side=clamp(Math.asin(clamp(s*local.x,-1,1)),...lim.side);
 local.set(s*sin(side),-cos(flex)*cos(side),-sin(flex)*cos(side)).applyQuaternion(frame);
 u.applyQuaternion(poseDir(upper,local));
 // A large cone correction can rotate the elbow across the preferred
 // plane. Reorient only the lower link about the upper bone when this happens.
 const along=clamp(local.dot(u),-1,1);
 if(local.dot(preferred)-along*u.dot(preferred)<-1e-8){
  // In a high guard the target can be directly above the shoulder.
  // Relax the upper link within the allowed cone before solving again.
  const neutral=(leg?V(.07*s,-1,-.38):V(.46*s,-1,-.25)).normalize().applyQuaternion(frame);
  for(let n=0;n<12&&local.dot(preferred)<-along*preferred.length()+.001;n++){
   local.lerp(neutral,.11).normalize()
  }
  const tangent=preferred.clone().addScaledVector(local,-preferred.dot(local)).normalize();
  u.copy(local).multiplyScalar(along).addScaledVector(tangent,-sqrt(max(0,1-along*along)))
 }
 mid.copy(base).addScaledVector(local,A);end.copy(base).addScaledVector(u,distance)
}
function limitLocal(r,i,j,limits){
 const parent=r[j].quaternion,child=r[i].quaternion;
 const e=new T.Euler().setFromQuaternion(parent.clone().invert().multiply(child),'YXZ');
 child.copy(parent).multiply(rotation(clamp(e.x,...limits[0]),clamp(e.y,...limits[1]),clamp(e.z,...limits[2])))
}
function constrainFrame(r,f=null){
 enforceAnatomicalLimits(r,f,false);
}

// v0.22: Unified anatomical joint limits & zero self-intersection pass (live animations AND ragdoll)
function _pushOutSphere(pt, center, minR){
 const dx=pt.x-center.x,dy=pt.y-center.y,dz=pt.z-center.z;
 const d2=dx*dx+dy*dy+dz*dz;
 if(d2<minR*minR){
  const d=sqrt(d2);
  if(d<1e-5){pt.x=center.x+minR;return true;}
  const s=minR/d;
  pt.x=center.x+dx*s;pt.y=center.y+dy*s;pt.z=center.z+dz*s;
  return true;
 }
 return false;
}
function _separatePair(a, b, minD){
 const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;
 const d2=dx*dx+dy*dy+dz*dz;
 if(d2<minD*minD){
  const d=sqrt(d2);
  const nx=d>1e-5?dx/d:1,ny=d>1e-5?dy/d:0,nz=d>1e-5?dz/d:0;
  const push=(minD-d)*0.5;
  a.x-=nx*push;a.y-=ny*push;a.z-=nz*push;
  b.x+=nx*push;b.y+=ny*push;b.z+=nz*push;
  return true;
 }
 return false;
}
function enforceAnatomicalLimits(r, f=null, isRagdoll=false){
 if(!r||r.length<17)return;
 // 1. Spine, neck, head, ankle, wrist local Euler joint limits
 for(const k of [1,2])limitLocal(r,k,k-1,jointLimits.trunk);
 limitLocal(r,3,2,jointLimits.neck);
 limitLocal(r,4,3,jointLimits.neck);
 if(typeof syncTrunkFK==='function')syncTrunkFK(r,f?.rag?.omit);
 if(typeof followPos==='function'){
  const _om=f?.rag?.omit;
  for(const _ci of chains){if(!_om||!_om.has(_ci))followPos(r,_ci,legChain(_ci)?0:2);}
 }
 // 2. Self-collision push-out: keep elbows, hands, knees, feet clear of trunk & head
 const trunkSpheres=[[0,0.128],[1,0.118],[2,0.136],[4,0.106]];
 const omit=f?.rag?.omit;
 for(const i of chains){
  if(omit&&omit.has(i+2))continue;
  const leg=legChain(i);
  const mid=r[i+1].position,end=r[i+2].position,base=r[i].position;
  let pushed=false;
  // Push mid (elbow/knee) & end (hand/foot) out of trunk/head spheres
  for(const [ti,rad] of trunkSpheres){
   if(leg&&ti===0)continue;
   const c=r[ti].position;
   const mRad=rad+(leg?0.052:0.044);
   const eRad=rad+(leg?0.048:0.036);
   if(_pushOutSphere(mid,c,mRad))pushed=true;
   if(!(!isRagdoll&&f?.treat>0.05&&!leg)){
    if(_pushOutSphere(end,c,eRad))pushed=true;
   }
  }
  // Enforce strict hinge angle & non-hyperextension on elbows & knees
  const u1=delta(mid,base),u2=delta(end,mid);
  const l1=u1.length(),l2=u2.length();
  if(l1>1e-4&&l2>1e-4){
   const cosA=clamp(u1.dot(u2)/(l1*l2),-1,1);
   const bendAngle=Math.acos(cosA); // 0=straight, PI=folded back
   const [lo,hi]=leg?jointLimits.knee:jointLimits.elbow;
   const frame=r[leg?0:2].quaternion;
   const pole=hingePole(i,frame);
   // hotfix: prone/crawling knees & elbows bend outward beside the body, never into torso or floor
   if(f&&(f.fold||0)>0.35){
    const s=i<11?-1:1;
    if(leg){
     pole.copy(V(s,0.18,-0.25).normalize().applyQuaternion(frame));
    }else{
     pole.copy(V(s*0.92,0.22,0.28).normalize());
    }
   }
   // Check if joint bent on the forbidden (hyperextended) side of the anatomical plane
   const toMid=u1.clone().normalize(),toEnd=delta(end,base).normalize();
   const chordNormal=toMid.clone().addScaledVector(toEnd,-toMid.dot(toEnd));
   const wrongSide=chordNormal.lengthSq()>1e-5&&chordNormal.dot(pole)<-0.02;
   if(pushed||wrongSide||bendAngle<lo||bendAngle>hi){
    projectLimb(i,base,end,pole,frame,mid,end);
    aimLimb(r,i,i+1);aimLimb(r,i+1,i+2);
   }
  }
 }
 // 3. Prevent left/right limbs from passing through each other (re-project to preserve bone lengths)
 const _reproject=(ci)=>{
  const leg=legChain(ci),frame=r[leg?0:2].quaternion;
  projectLimb(ci,r[ci].position,r[ci+2].position,hingePole(ci,frame),frame,r[ci+1].position,r[ci+2].position);
  aimLimb(r,ci,ci+1);aimLimb(r,ci+1,ci+2);
 };
 if(!omit||(!omit.has(6)&&!omit.has(12))){
  if(_separatePair(r[6].position,r[12].position,0.115)){_reproject(5);_reproject(11);}
 }
 if(!omit||(!omit.has(7)&&!omit.has(13))){
  if(_separatePair(r[7].position,r[13].position,0.095)){_reproject(5);_reproject(11);}
 }
 if(!omit||(!omit.has(9)&&!omit.has(15))){
  if(_separatePair(r[9].position,r[15].position,0.155)){_reproject(8);_reproject(14);}
 }
 // 4. Final ankle & wrist Euler limits
 for(const k of chains)limitLocal(r,k+2,k+1,legChain(k)?jointLimits.ankle:jointLimits.wrist);
}
window.enforceAnatomicalLimits=enforceAnatomicalLimits;
