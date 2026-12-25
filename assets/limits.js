const jointLimits={
 knee:[.045,2.52],elbow:[.05,2.49],
 hip:{flex:[-.56,2.22],side:[-.40,1.04]},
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
function constrainFrame(r){
 for(let k of [1,2])limitLocal(r,k,k-1,jointLimits.trunk);
 limitLocal(r,3,2,jointLimits.neck);limitLocal(r,4,2,jointLimits.neck);
 for(let k of chains)limitLocal(r,k+2,k+1,legChain(k)?jointLimits.ankle:jointLimits.wrist)
}
