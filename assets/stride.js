'use strict';
// Contact solver in metres. Advance from fixed simulation ticks, never from camera frames.
// One unit of phase spans successive landings. During support the contact transform
// is immutable in world space. A sprint shortens support to leave a ballistic flight.
function toeFloor(a,x,z){
 if(a!==p&&!a.kind)return 0;
 const maxUp=a.stance===1?.20:.34, maxDn=a.stance===1?.22:.28;
 if(a===p&&!a.under){
  const rY=ramp(x,z,0,a.y);
  if(rY>=0)return clamp(rY,a.y-maxDn,a.y+maxUp);
 }
 if(a.under||a.y>.04)return a.y;
 if(insideRoom(x,z))return clamp(.055,a.y-maxDn,a.y+maxUp);
 const i=atGround(x,z);
 return clamp(soil[i]*scaleY*(.58-.47*soil[i+3]/255),a.y-maxDn,a.y+maxUp)
}
function footPlan(a,s,yaw,vx,vz,horizon){
 const w=a.stance===1?.146:.108,trail=(a.stance===1?.09:.021)*(1-clamp(hypot(vx,vz)))*s;
 const x=a.x+cos(yaw)*s*w-sin(yaw)*trail+vx*horizon;
 const z=a.z+sin(yaw)*s*w+cos(yaw)*trail+vz*horizon;
 return V(x,toeFloor(a,x,z)+.077*(a.kind?1.074:1),z)
}
function prepareStep(a,f){
 const yaw=a.facing??a.yaw;
 const feet=[-1,1].map(s=>{
  let at=footPlan(a,s,yaw,0,0,0);
  return {s,at,from:at.clone(),goal:at.clone(),yaw:yaw+s*.078,planted:true,roll:0,angle:0,u:0,serial:0}
 });
 f.gait={x:a.x,z:a.z,under:a.under,feet,phase:.35,pace:.37,run:0,active:0,velocity:V(),lag:0,tilt:0,speed:0,bob:0,
  impact:0,impactV:0,load:0,lean:0,bank:0,twist:0,hip:0,hipV:0,asleep:true,air:false,yaw,turn:0,breath:0,effort:0};
 return f.gait
}
function advanceGait(a,f,d){
 if(d<.00001||a.hp<=0){if(a.hp<=0)f.gait=null;return}
 const yaw=a.flee?a.autoYaw:(a.facing??a.yaw);
 let g=f.gait;
 if(!g||dist(a,g)>1.05||a.under!==g.under)g=prepareStep(a,f);
 let vx=(a.x-g.x)/d,vz=(a.z-g.z)/d;
 g.x=a.x;g.z=a.z;
 const dsTravel=hypot(vx,vz)*d;
 const speed=min(4.5,hypot(vx,vz)),moving=speed>.07;
 const k=1-Math.exp(-d*14),slope=1-Math.exp(-d*8);
 const ax=clamp((vx-g.velocity.x)/d,-16,16),az=clamp((vz-g.velocity.z)/d,-16,16);
 g.velocity.set(vx,0,vz);
 const rot=turn(yaw-g.yaw);g.yaw=yaw;
 g.turn=mix(g.turn,clamp(rot/d,-4,4),slope);
 g.lean=mix(g.lean,clamp((ax*sin(yaw)-az*cos(yaw))*.013,-.118,.163),k);
 g.bank=mix(g.bank,clamp((ax*cos(yaw)+az*sin(yaw))*.01,-.12,.12),k);
 g.speed=mix(g.speed,speed,k);
 g.run=mix(g.run,a.running&&speed>2.05?1:clamp((speed-1.82)/1.56),slope);
 g.active=mix(g.active,clamp(speed*1.6),k);
 const run=g.run,low=a.stance===1?1:0;
 const hurt=a.injury?.[4]||0;
 g.effort=mix(g.effort,clamp(run+(a.fear||0)*.007+(a.pain||0)*.005),1-Math.exp(-d*(run?2.3:.56)));
 g.breath+=d*(1.9+g.effort*3.1);
 // v0.12: no one-legged hopping — any leg loss uses prone crawling
 if(a.stance===2||goneLegs(a)||a.vault>0||a.v>0||a.y>.08&&a.v<0){
  g.air=true;g.asleep=true;g.active=0;
  for(let foot of g.feet)foot.planted=false;
  return
 }
 if(g.air){
  const before=g;g=prepareStep(a,f);g.impactV=before.speed*.18+.78;
  g.breath=before.breath;g.effort=before.effort;
  if(a===p)foot(a)
 }
 let reseat=g.feet.find(b=>b.planted&&(b.at.distanceTo(footPlan(a,b.s,yaw,0,0,0))>.12||abs(turn(b.yaw-yaw))>.49));
 if(g.asleep&&(moving||reseat)){
  const s=reseat?reseat.s:(vx*cos(yaw)+vz*sin(yaw)>.14?1:-1);
  // Unload the first foot. The other foot stays planted during acceleration.
  g.phase=s<0?1.26:.26;g.asleep=false;
  if(!moving)g.pace=.24;
 }
 const pace=mix(clamp(.685/max(.01,g.speed),.385,.565),.308,run)*(low?.90:1);
 g.pace=mix(g.pace,moving?pace:.223,k);
 const stride=g.pace*(1+.14*hurt*(g.phase%2<1?1:-1));
 const duration=clamp(min(1.085+.15*low-.531*run,.62/(max(.1,speed)*stride)),.535,1.255);
 // hotfix: stride phase follows real horizontal ground travel / geometric step length (no foot sliding)
 if(!g.asleep){
  const stepLen=max(.22,g.speed*stride);
  const adv=moving?min(.5,dsTravel/stepLen):d/stride;
  g.phase=(g.phase+adv)%2;
 }
 const q=g.phase%1;
 if(!moving&&!reseat&&g.feet.every(b=>b.planted))g.asleep=true;
 for(let j=0;j<2;j++){
  const b=g.feet[j],t=(g.phase+2-j)%2;
  const stepping=!g.asleep&&t>=duration;
  const targetYaw=yaw+b.s*.078;
  if(b.planted&&stepping){
   // Avoid an empty step on stopping, or lifting both feet to turn in place.
   if(!moving&&(!g.feet[1-j].planted||b!==reseat))continue;
   b.planted=false;b.u=0;b.from.copy(b.at);b.startYaw=b.yaw;
   b.clock=0;
   b.run=run;b.startPhase=t
  }
  if(b.planted){
   // v0.22: True heel-to-toe foot roll during stance (heel strike -> flat -> toe-off push)
   const sp=clamp(t/max(0.06,duration),0,1);
   if(sp<0.24){const h=1-sp/0.24;b.angle=(0.26+0.14*run)*h*h;b.roll=0;}
   else if(sp>0.70){const to=(sp-0.70)/0.30;b.angle=-(0.34+0.18*run)*to*to;b.roll=(0.36+0.18*run)*to;}
   else{b.angle=0;b.roll=0;}
   continue
  }
  b.clock+=d;
  const u=b.u=clamp(max(b.u,stepping?(t-b.startPhase)/(2-b.startPhase):1));
  const remain=stepping?max(0,(2-t)*stride):0;
  const reach=min(.56,.62*duration*stride*speed);
  const horizon=moving?remain+reach/max(.001,speed):0;
  const yawRate=clamp(g.turn,-3,3),theta=horizon*yawRate*.5;
  const goal=footPlan(a,b.s,yaw+remain*yawRate,vx*cos(theta)-vz*sin(theta),vz*cos(theta)+vx*sin(theta),horizon);
  if(!stepping&&moving){
   const predict=footPlan(a,b.s,yaw,vx,vz,max(0,reach/speed-t*stride));
   if(b.goal.distanceTo(predict)>.062)b.goal.copy(predict)
  }
  if(u<.19||b.clock<=d)b.goal.copy(goal);
  else if(u<.91)b.goal.lerp(goal,clamp(d*18*(1-u)+.07));
  // Quintic transfer, faster at mid-swing. The heel rises before the knee leads.
  const blend=u*u*(3-2*u),arc=sin(PI*u);
  b.at.lerpVectors(b.from,b.goal,blend);
  b.at.y+=arc*arc*(.069+.183*b.run+.023*low)*(.99+.35*cos(u*PI))*(1-.46*hurt*(j===1));
  const outside=b.s*(.021+.025*low)*arc*arc;
  b.at.x+=cos(yaw)*outside;b.at.z+=sin(yaw)*outside;
  b.yaw=b.startYaw+turn(targetYaw-b.startYaw)*blend;
  b.angle=u>0.72?mix(0.08,0.34+0.16*b.run,(u-0.72)/0.28):(arc*arc*(-.42-.48*b.run+.76*u)+.11*sin(2*PI*(u-.5))*arc);
  b.roll=.28*sin(PI*clamp(u*2.7));
  if(u>=.9999){
   b.planted=true;b.at.copy(b.goal);b.angle=b.roll=0;b.yaw=targetYaw;b.serial++;
   g.impactV+=.12+.27*run+.12*hurt*(j===1);
   if(a===p||a.kind&&dist(a,p)<16){
    if(a===p)foot(a);
    footprint(a,b.yaw,{x:b.at.x+.062*sin(b.yaw),z:b.at.z-.062*cos(b.yaw)})
   }
  }
 }
 // Pelvis leads the thorax. Spring-damped compression at touchdown plus
 // gravitational flight. Anti-phase shoulder rotation absorbs angular momentum.
 const weight=-sin(PI*g.phase)*g.active;
 const load=weight*(.046-.021*run+.019*low);
 for(let t=d;t>0;){
  const h=min(t,.008);t-=h;
  g.impactV+=h*(-400*g.impact-26*g.impactV);g.impact+=h*g.impactV;
  g.hipV+=h*(530*(load-g.hip)-29*g.hipV);g.hip+=h*g.hipV;
 }
 g.tilt=mix(g.tilt,.087*weight+.08*hurt*max(0,weight),k);
 g.twist=mix(g.twist,-cos(PI*g.phase)*g.active,k);
 g.lag=mix(g.lag,g.twist,1-Math.exp(-d*8));
 g.forearmLag=mix(g.forearmLag||0,g.lag,1-Math.exp(-d*6.5));
 g.handLag=mix(g.handLag||0,g.forearmLag,1-Math.exp(-d*5.2));
 const fly=max(0,(1-duration)*stride),u=clamp((q-duration)/max(.001,1-duration));
 const hop=4.905*fly*fly*u*(1-u);
 g.bob=g.active*mix(-.067+.052*sin(PI*q)**2,-.063-.046*sin(PI*clamp(q/duration))**2+hop,run)-g.impact;
 g.load=weight
}
function footLocal(b,a,yaw){
 const x=b.at.x-a.x,z=b.at.z-a.z;
 const maxY=a.stance===1?.28:.42;
 const ly=clamp(b.at.y-a.y-(a.sole||0),-.28,maxY);
 return V(x*cos(yaw)+z*sin(yaw),ly,-x*sin(yaw)+z*cos(yaw)).multiplyScalar(a.kind?1/1.074:1)
}
// Both legs must be able to reach their locked soles. Compress pelvis before IK
// instead of shortening a step after contact or extending the shin.
function positionHips(f,a,yaw){
 const {r,gait:g}=f;
 let limit=Infinity;
 for(let j=0;j<2;j++){
  if(goneLegs(a)&(4<<j))continue;
  const i=j?11:5,b=g.feet[j],ankle=footLocal(b,a,yaw);
  const hip=delta(rest[i],rest[0]).applyQuaternion(r[0].quaternion);
  const dx=ankle.x-r[0].position.x-hip.x,dz=ankle.z-r[0].position.z-hip.z;
  const extent=boneScale(i,i+1)+boneScale(i+1,i+2)-.003;
  const ceiling=ankle.y-hip.y+sqrt(max(.18,extent*extent-dx*dx-dz*dz));
  if(b.planted)limit=min(limit,ceiling);
  else limit=min(limit,ceiling+.19*sin(PI*b.u)**2)
 }
 const y=r[0].position.y;
 // Smooth minimum and controlled recoil after the loaded leg is released.
 const dest=min(y,limit)-.009*clamp(1-abs(y-limit)/.036)**2;
 r[0].position.y=g.lastHip=min(dest,(g.lastHip??dest)+max(.001,dt)*.89)
}
