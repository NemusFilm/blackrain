'use strict';
// Draw every cartridge on the same axis. The rim is at the origin, the nose points along -Z.
const cartridgeCache=new Map(),finishes=new Map();
let engraving,brushed;
function caseGrain(){
 if(brushed)return brushed;
 // Do not advance the simulation RNG for decorative scratches.
 let state=4351;
 const r=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
 brushed=canvasTex(512,512,c=>{
  c.fillStyle='#888';c.fillRect(0,0,512,512);
  for(let i=0;i<19000;i++){
   c.strokeStyle=r()<.5?'white':'black';c.globalAlpha=.015+r()*.115;
   const x=r()*512,y=r()*512;
   c.beginPath();c.moveTo(x,y);c.lineTo(x+r()*124,y+.73*r());c.stroke()
  }
  for(let i=0;i<185;i++){
   c.globalAlpha=r()*.22;c.strokeStyle='#15120d';let x=r()*512,y=r()*512;
   c.beginPath();c.moveTo(x,y);c.lineTo(x+31*r()-13,y+32*r());c.stroke()
  }
 });
 brushed.colorSpace=T.NoColorSpace;brushed.wrapS=brushed.wrapT=T.RepeatWrapping;
 return brushed
}
function metalFinish(name){
 if(finishes.has(name))return finishes.get(name);
 const shade={brass:0xe9ad51,copper:0xd77444,rim:0xf5c975,smoked:0xb98a48,bolt:0xa4b2bc,carbon:0x394751,lead:0x8c8581,bore:0x29251e}[name];
 const mat=new T.ShaderMaterial({
  uniforms:{tint:{value:new T.Color(shade)},grain:{value:caseGrain()},worn:{value:name==='smoked'?1:0}},
  vertexShader:`
   varying vec3 norm,eyeDir;varying vec2 coord;
   void main(){
    vec4 pos=modelViewMatrix*vec4(position,1.);
    norm=normalMatrix*normal;eyeDir=-pos.xyz;coord=uv;
    gl_Position=projectionMatrix*pos;
   }`,
  fragmentShader:`
   uniform sampler2D grain;uniform vec3 tint;uniform float worn;
   varying vec3 norm,eyeDir;varying vec2 coord;
   float strip(vec3 r,vec3 axis,float w){float d=dot(r,normalize(axis));return exp(-d*d*w);}
   void main(){
    vec3 n=normalize(norm),v=normalize(eyeDir),r=reflect(-v,n);
    float a=texture2D(grain,coord*vec2(1.,1.7)).r;
    float b=texture2D(grain,coord.yx*vec2(.73,1.8)+.39).r;
    float dust=1.+(a-.53)*.94+(b-.53)*.63;
    float edge=pow(1.-clamp(dot(n,v),0.,1.),3.);
    float key=clamp(.24+r.y*.7+r.x*.23,.01,1.);
    float window=strip(r,vec3(.16,.84,-.54),15.)+.38*strip(r,vec3(-.25,.78,.62),10.);
    float belt=strip(r,vec3(.39,.89,.16),160.);
    vec3 col=tint*(.125+.59*key+.52*window)*dust;
    col+=mix(tint,vec3(1.),.36)*(belt*.73+pow(max(0.,dot(r,normalize(vec3(-.39,.61,.8)))),36.)*1.7)*dust;
    col+=vec3(.38,.47,.62)*edge*(.5+.5*window);
    col*=1.-worn*(.18+.65*smoothstep(.71,1.,coord.y+.17*(a-.5)));
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
   }`
 });
 finishes.set(name,mat);return mat
}
// Turn profiles about their length axis. UVs follow the material's length, not the row index.
function turned(parent,mat,rows,sides=36){
 const g=new T.LatheGeometry(rows.map(([z,r])=>new T.Vector2(r,z)),sides);
 const uv=g.attributes.uv,span=rows[rows.length-1][0]-rows[0][0];
 if(abs(span)>1e-6)for(let i=0;i<uv.count;i++)uv.setY(i,(rows[i%rows.length][0]-rows[0][0])/span);
 const m=new T.Mesh(g,metalFinish(mat));m.userData.keep=true;m.rotation.x=-PI/2;parent.add(m);return m
}
function headstamp(){
 if(engraving)return engraving;
 let map=canvasTex(256,256,c=>{
  c.translate(128,128);c.textAlign='center';c.textBaseline='middle';
  for(let k=1;k>=0;k--){
   c.fillStyle=k?'#ffeb99':'#533719';c.strokeStyle=c.fillStyle;c.lineWidth=4;
   c.beginPath();c.arc(0,k*3,98,0,TAU);c.stroke();
   c.font='bold 53px sans-serif';c.fillText('22',0,k*3-33);
   c.font='bold 39px sans-serif';c.fillText('L R',0,k*3+33);
   for(let x of [-74,74]){c.beginPath();c.arc(x,k*3,5,0,TAU);c.fill()}
  }
 });
 engraving=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,opacity:.83});return engraving
}
function ammoModel(kind,detail=false){
 const key=kind+'_'+detail;
 if(!cartridgeCache.has(key)){
  const g=new T.Group(),segments=detail?96:20;
  // Model units for the lathe are millimetres. Gameplay instances share geometry and materials.
  if(kind!=='bullet'){
   const spent=kind==='case';
   turned(g,spent?'smoked':'brass',[[0,0],[0,3.32],[.04,3.49],[.13,3.56],[.83,3.56],[.96,3.43],[1.03,3.09],[1.14,3.014],[1.24,2.964],[1.46,2.964],[1.61,3.019],[1.72,3.029],[13.88,2.99],[14.12,2.974],[14.32,2.95],[14.58,2.97],[14.79,2.92],[14.85,2.862],[14.85,2.66]],segments);
   if(spent)turned(g,'bore',[[14.85,2.66],[14.6,2.57],[1.37,2.53],[1.13,0]],segments);
   if(detail){
    let face=new T.Mesh(quad,headstamp());face.scale.setScalar(6.76);face.position.z=.006;g.add(face);
    if(spent){
     const dent=oval(g,0x382916,2.78,0,.002,.5,.75,.058,0,0,.15,18);
     dent.name='rim-strike'
    }
   }
  }
  if(kind!=='case'){
   const offset=kind==='bullet'?0:11.81;
   const profile=[[0,0],[0,2.39],[.15,2.53],[2.91,2.54],[3.07,2.85],[3.32,2.89],[3.44,2.89],[3.55,2.73],[3.72,2.73],[3.83,2.89],[4.32,2.89],[4.43,2.73],[4.6,2.73],[4.72,2.89],[5.35,2.89],[6.02,2.87],[6.89,2.79],[7.75,2.63],[8.54,2.39],[9.36,2.05],[10.13,1.60],[10.77,.99],[11.03,.54],[11.11,.22],[11.13,0]];
   turned(g,'copper',profile.map(([z,r])=>[z+offset,r]),segments)
  }
  g.scale.setScalar(.001);g.name=kind;
  cartridgeCache.set(key,g)
 }
 return cartridgeCache.get(key).clone()
}
function placeAmmo(parent,type,size){
 const m=ammoModel(type);m.scale.multiplyScalar(size);parent.add(m);return m
}
function easeBand(t,a,b){
 const w=clamp((t-a)/(b-a));return w*w*(3-2*w)
}
function actionFrame(a){
 const s=a.cycle||0,t=a.reload?1-a.reload:0;
 const e=(x,y)=>easeBand(t,x,y);
 const opening=s===0,placing=s===1;
 let lift=opening?e(.24,.43):placing?1:1-e(.53,.73);
 let open=opening?e(.43,.7):placing?1:1-e(.22,.53);
 let focus=opening?e(0,.29):placing?1:1-e(.74,1);
 let hold=opening?e(.08,.26)*(1-e(.71,.97)):placing?0:e(.02,.21)*(1-e(.72,.93));
 let pinch=placing?e(.05,.27)*(1-e(.73,.85)):0;
 return {s,t,lift,open,focus,hold,pinch}
}
function buildReceiver(gun,fp){
 const rail=group(gun,0,.044,0);
 const barrel=group(rail,0,0,-.084);
 turned(barrel,'carbon',[[0,.021],[.003,.024],[.013,.024],[.014,.022],[.019,.022],[.02,.024],[.028,.024],[.031,.021],[.142,.02],[.153,.016]],32);
 turned(barrel,'bolt',[[0,.0073],[0,.0165],[.0005,.018],[.002,.0185]],32);
 turned(barrel,'bore',[[.024,0],[.024,.007],[0,.0073]],28);
 const slot=group(rail);
 cube(slot,0x12171e,0,-.013,-.024,.045,.016,.133);
 for(let side of [-1,1]){
  cube(slot,0x39444b,side*.02,-.007,-.021,.006,.02,.137);
  cube(slot,0x6a7579,side*.019,.004,-.027,.007,.002,.118);
  for(let z of [-.07,.009])oval(slot,0x929896,side*.023,-.003,z,.0018,.004,.004,0,0,0,31)
 }
 combine(slot);
 const rear=group(rail,0,0,.043);
 turned(rear,'carbon',[[0,.0158],[0,.021],[.002,.023],[.009,.023],[.01,.021],[.013,.021],[.014,.023],[.028,.023],[.03,.021],[.03,.0158]]);
 const bolt=group(rail);
 turned(bolt,'bolt',[[-.067,0],[-.067,.012],[-.065,.015],[-.059,.0155],[-.057,.014],[-.055,.015],[.006,.015],[.008,.0138],[.011,.0138],[.012,.015],[.081,.015],[.083,.014],[.083,0]]);
 const cap=group(bolt,0,0,.07);
 turned(cap,'carbon',[[-.006,0],[-.006,.0118],[-.005,.0147],[-.002,.0158],[0,.0158],[.001,.014],[.003,.014],[.004,.0158],[.007,.0158],[.009,.014]]);
 rod(cap,0x151d23,0,0,.006,.009,.002,PI/2);
 cube(cap,0x697880,0,0,.0073,.011,.0014,.001,0,0,.56);
 combine(cap);
 const handle=group(bolt,0,0,.001);
 rod(handle,0x414951,.041,-.012,0,.0078,.076,0,0,-1.89,51);
 oval(handle,0x2d353d,.079,-.025,0,.018,.02,.018,0,0,0,85);
 oval(handle,0x505c63,.079,-.025,.016,.009,.009,.0025,0,0,0,32);
 cube(handle,0x141c22,.079,-.025,.0186,.011,.0018,.001,0,0,-.54);
 combine(handle);
 const brass=placeAmmo(rail,'case',fp?2.16:1.75),round=placeAmmo(rail,'round',fp?2.16:1.75);
 const rig={fp,rail,bolt,round,brass};
 gun.userData.mechanism=rig;
 if(fp)rig.glove=loadingGlove(rail);
 return rig
}


// A continuous, tapered glove silhouette for the close-up camera. Each finger is
// swept around its own curved centreline, with a slimmer section at the joints.
function glovePart(parent,rows,color=0x14191f,gloss=38){
 const spline=new T.CatmullRomCurve3(rows.map(row=>V(...row.slice(0,3))));
 const steps=(rows.length-1)*5,sides=12,frames=spline.computeFrenetFrames(steps,false);
 const pos=[],faces=[];
 for(let i=0;i<=steps;i++){
  const t=i/steps,u=t*(rows.length-1),k=min(rows.length-2,Math.floor(u));
  const A=rows[k],B=rows[k+1],w=mix(A[3],B[3],u-k),h=mix(A[4]||A[3],B[4]||B[3],u-k);
  let pt=spline.getPoint(t);
  const x=frames.normals[i],y=frames.binormals[i];
  for(let j=0;j<sides;j++){
   const r=TAU*j/sides,L=pt.clone().addScaledVector(x,cos(r)*w).addScaledVector(y,sin(r)*h);
   pos.push(L.x,L.y,L.z);
   if(i){const a=(i-1)*sides+j,b=(i-1)*sides+(j+1)%sides;faces.push(a,b,b+sides,a,b+sides,a+sides)}
  }
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 geo.setIndex(faces);geo.computeVertexNormals();
 parent.add(new T.Mesh(geo,material(color,gloss)))
}
function loadingGlove(parent){
 const palm=group(parent),grip=group(palm),tip=group(palm);
 const glove=0x14181e,inside=0x0b0e13;
 // Top knuckle, palm, tight cuff and sleeve.
 glovePart(grip,[[.048,.008,-.020,.008],[.057,.011,-.008,.027,.024],[.072,.009,.018,.031,.040],[.087,.002,.048,.031,.045],[.104,-.009,.070,.031,.033],[.131,-.016,.098,.035,.034],[.172,-.025,.165,.045,.05],[.312,-.026,.344,.071,.074]],glove);
 for(let i=0;i<3;i++){
  const x=.112+i*.006,z=.081+i*.007;
  oval(grip,0x15191f,x,-.013,z,.036,.036,.011,0,.68,0,38)
 }
 // Index pad above the round, thumb below it.
 glovePart(tip,[[.071,.009,.022,.005],[.061,.026,-.002,.016],[.036,.027,-.015,.014],[.017,.023,-.017,.0132],[.005,.018,-.015,.011],[0,.016,-.013,.008],[-.004,.016,-.013,.001]],glove);
 glovePart(tip,[[.091,-.008,.055,.005],[.074,-.005,.046,.017],[.047,-.01,.028,.018],[.027,-.01,.009,.016],[.009,-.011,-.002,.014],[.002,-.011,-.004,.010],[-.004,-.011,-.006,.001]],inside);
 for(let k=0;k<3;k++){
  const x=k*.011,y=-.016*k,z=.009*k;
  glovePart(grip,[[.076+x,.009+y,.016+z,.013],[.057+x,.009+y,-.008+z,.014],[.038+x,-.003+y,-.019+z,.012],[.035+x,-.019+y,-.010+z,.011],[.045+x,-.024+y,.004+z,.009],[.050+x,-.023+y,.007+z,.001]],k===1?inside:glove)
 }
 for(let k=0;k<3;k++)glovePart(grip,[[.070+k*.008,.028-k*.009,-.002+k*.002,.0012],[.094+k*.007,.017-k*.012,.025,.0013],[.112+k*.002,-.003-k*.008,.058,.0008]],0x262930);
 combine(grip);combine(tip);
 return {palm,tip}
}
function supportGlove(gun){
 let handgrip=group(gun,0,0,-.339);
 glovePart(handgrip,[[-.012,-.048,-.057,.029],[-.021,-.054,-.032,.043],[-.023,-.055,.019,.049],[-.043,-.07,.062,.041],[-.076,-.11,.104,.041],[-.19,-.275,.31,.069]]);
 glovePart(handgrip,[[-.062,-.08,.056,.023],[-.066,-.033,.057,.024],[-.058,.001,.041,.018],[-.047,.017,.007,.015],[-.043,.017,-.008,.001]]);
 for(let k=0;k<4;k++){
  let z=-.041+k*.024;
  glovePart(handgrip,[[.001,-.059,z,.013],[.034,-.037,z,.014],[.043,-.006,z,.013],[.037,.018,z,.012],[.023,.022,z,.009],[.018,.021,z,.001]])
 }
 combine(handgrip)
}
function positionAction(a,gun,F){
 if(gun?.userData?.weaponType==='delisle'&&gun.userData.anim){
  const anim=gun.userData.anim;
  const {s,t,focus,hold,pinch}=F;
  const e=(lo,hi)=>easeBand(t,lo,hi);
  // Reset De Lisle animatable parts to rest
  if(anim.bolt){anim.bolt.position.copy(anim.boltRestPos);anim.bolt.rotation.copy(anim.boltRestRot);}
  if(anim.mag){anim.mag.position.copy(anim.magRestPos);anim.mag.rotation.copy(anim.magRestRot);anim.mag.visible=true;}
  if(anim.freshMag){anim.freshMag.visible=false;}
  if(focus<.005&&!a.reload)return null;
  let handPos=V(-0.014,-0.012,-0.245),side=-1;
  if(s===0){
   // Stage 0: Pull De Lisle .45 box magazine straight down out of magwell & drop physically at t>=0.631
   const reach=e(0,.28),pull=e(.26,.63);
   const dropped=!!a.ejected||t>=.631;
   anim.mag.visible=!dropped;
   anim.mag.position.y=anim.magRestPos.y-pull*.135;
   handPos.set(mix(-.014,-.012,reach),mix(-.012,anim.mag.position.y-.018,reach),mix(-.245,anim.magRestPos.z,reach));
   if(dropped)handPos.lerp(V(-.11,-.24,.02),e(.63,1));
   side=-1;
  }else if(s===1){
   // Stage 1: Bring fresh .45 box magazine from waist pouch on a smooth arc and seat into magwell
   const arc=e(.05,.70),seat=e(.68,.95);
   anim.mag.visible=t>=.70;
   const mx=mix(-.13,anim.magRestPos.x,arc)-sin(arc*PI)*.045;
   const my=mix(-.30,anim.magRestPos.y-.032*(1-seat),arc);
   const mz=mix(.02,anim.magRestPos.z,arc);
   if(anim.freshMag){
    anim.freshMag.visible=t<.70;
    anim.freshMag.position.set(mx,my,mz);
    anim.freshMag.rotation.set(.14,0,mix(.42,0,arc));
   }
   if(t>=.70)anim.mag.position.y=anim.magRestPos.y-.024*(1-seat);
   handPos.set(mx,my-.018,mz);
   side=-1;
  }else{
   // Stage 2: Right hand lifts, pulls back, pushes forward and locks the Lee-Enfield turned-down bolt
   const lift=e(.06,.26)*(1-e(.74,.96));
   const pull=e(.22,.50)*(1-e(.54,.80));
   anim.bolt.rotation.z=lift*1.44;
   anim.bolt.position.z=anim.boltRestPos.z+pull*.088;
   handPos=V(.044,-.036,.026).applyEuler(anim.bolt.rotation).add(anim.bolt.position);
   side=1;
  }
  if(gun.userData.fpGlove){
   const h=gun.userData.fpGlove;
   h.palm.visible=focus>.02;
   h.palm.position.copy(handPos).add(V(side>0?.02:-.02,-.01,.02));
   const rolled=clamp(hold+pinch);
   h.palm.rotation.set(-.08*rolled-.28*(1-rolled),-.12*side,-.22*side);
  }
  handPos.side=side;
  return handPos;
 }
 const rig=gun.userData.mechanism;
 if(!rig)return null;
 const {s,t,open,lift,hold,pinch}=F;
 const e=(lo,hi)=>easeBand(t,lo,hi);
 rig.bolt.position.z=.002+.103*open;
 rig.bolt.rotation.z=lift*1.41;
 rig.brass.visible=!a.round&&!a.ejected&&s===0&&t<.631;
 rig.brass.position.set(0,0,-.079+open*.103);
 rig.round.visible=s===2&&open>.03||s===1&&t>=.085;
 // Pick the fresh cartridge up from below the frame and guide it into the open breech.
 const rise=e(.09,.43),align=e(.4,.645),seat=e(.64,.83);
 const feed=V(.138,-.45,.321).lerp(V(.064,.103,-.012),rise).lerp(V(0,.007,-.021),align).lerp(V(0,0,-.062),seat);
 rig.round.position.copy(s===1?feed:V(0,0,min(-.062,-.079+open*.103)));
 rig.round.rotation.set(s===1?(.72*(1-rise)-.15*rise)*(1-align):0,s===1?(.71-.38*rise)*(1-align):0,0);
 const knob=V(.079,-.025,0).applyQuaternion(rig.bolt.quaternion).add(rig.bolt.position);
 const palm=V(.023,-.082,.071);
 if(s===0){
  palm.lerp(knob,e(0,.245));
  palm.y+=.045*sin(PI*e(0,.245));
  palm.lerp(V(.138,-.45,.321),e(.692,1))
 }else if(s===1){
  palm.copy(feed).add(V(-.005,-.004,.003));palm.lerp(V(.137,.079,.095),e(.763,1))
 }else{
  palm.set(.137,.079,.095).lerp(knob,e(0,.208)).lerp(V(.023,-.082,.071),e(.74,1));
  palm.x+=.048*sin(PI*e(.74,1))
 }
 if(rig.fp){
  const h=rig.glove;
  h.palm.position.copy(palm);
  const rolled=clamp(hold+pinch);
  h.palm.rotation.set(-.04*rolled-.35*(1-rolled),-.11*hold,-.32*(1-rolled)+.14*lift);
  h.tip.position.y=hold*.002;h.tip.rotation.x=-hold*.065
 }
 return palm.add(V(.114,-.013,.085))
}
function firstAction(a,base,breathe,leg){
 const F=actionFrame(a),rig=base.userData.gun;
 positionAction(a,rig,F);
 if(!F.focus||a.hands)return;
 const sway=.004*sin(now*5)+a.cold*.000065*sin(now*25)+a.injury[3]*.005*sin(now*15);
 base.position.lerp(V(-.044+.012*F.open,-.149+sway+breathe*.28+leg*.012,-.339+.032*F.open),F.focus);
 const orient=rotation(.158+sway*1.5,.84+.092*F.open,.78+.146*F.open+leg*.033);
 base.quaternion.slerp(orient,F.focus)
}

// One tap commits all three strokes unless interrupted by an action.
const strokeNames=['МАГАЗИН −','МАГАЗИН +','ЗАТВОР'],strokeLengths=[.92,1.31,.86];
let reloadPointer=null;
function resetReload(){
 p.cycle=p.reload=0;p.ejected=false;p.round=0
}
function interruptReload(){
 if(!p||!p.reload)return;
 if(p.cycle===0&&p.ejected)p.cycle=1;
 else if(p.cycle===1&&p.reload<=.19)p.cycle=2;
 // A chambered cartridge is not fireable until the last locking stroke finishes.
 p.reload=0;reloadPointer=null
}
function startStroke(){
 if(!playing||pair||p.lostGun||goneArms(p)||p.out||p.round||p.reload||p.hands||p.swing||p.press||p.flee||p.vault||p.dodge)return false;
 p.reload=1;p.aim=false;closeOrbit=false;awakeHud=p.time+1.6;
 if(p.cycle===0){if(recordings['w_delisle_mag_out'])sound('w_delisle_mag_out',.68,null,1,.18);else sound('action',.31,null,1.08,.12);}
 return true
}
function strokeTick(){
 const step=p.cycle,last=1-p.reload;
 const factor=1+p.injury[3]*.54+p.cold*.0027+p.panic*.004;
 p.reload=max(0,p.reload-dt/(strokeLengths[step]*factor));
 const u=1-p.reload;
 if(step===0&&u>=.631&&!p.ejected){
  p.ejected=true;
  const _ar=activeRifle();
  if(_ar?.userData?.weaponType==='delisle'&&typeof WW2Weapons!=='undefined'&&_ar.userData.anim?.mag){
   WW2Weapons.spawnDroppedPart('delisle',_ar.userData.anim.mag);
  }else{throwCase();}
  clink(.123,1.12)
 }
 if(step===1&&last<.694&&u>=.694){if(recordings['w_delisle_mag_in'])sound('w_delisle_mag_in',.72,null,1);else clink(.09,.88);}
 if(step===2&&last<.285&&u>=.285){if(recordings['w_delisle_bolt'])sound('w_delisle_bolt',.72,null,1);else sound('bolt',.51,null,1.02);}
 if(p.reload>0)return;
 if(step===2){
  p.round=1;p.cycle=0;p.ejected=false;
 }else{
  p.cycle=step+1;
  startStroke()
 }
 awakeHud=p.time+1.48
}
function reloadLabel(){
 if(p.hands)return p.knife?'НОЖ':'КУЛАКИ';
 if(p.round)return icon('reload')+'<b>1</b> / ∞';
 return icon('reload')+'<span>'+strokeNames[p.cycle]+'</span>'
}
// A short inharmonic metallic attack with a separately decaying tail.
function clink(level,pitch){
 if(!audio||prefs.mute)return;
 const t=audio.currentTime;
 for(let [hz,length,amp] of [[2883,.079,.53],[4560,.119,.37],[7210,.041,.19]]){
  const tone=audio.createOscillator(),gain=audio.createGain();
  tone.frequency.value=hz*pitch;
  gain.gain.setValueAtTime(.00001,t);gain.gain.linearRampToValueAtTime(level*amp,t+.0018);
  gain.gain.exponentialRampToValueAtTime(.00001,t+length);
  tone.connect(gain).connect(volume);tone.start(t);tone.stop(t+length+.002)
 }
}
const looseCases=[],inFlight=[];
function activeRifle(){
 if(hand.visible){
  stage.position.copy(camera.position);stage.quaternion.copy(camera.quaternion);
  return hand.userData.gun
 }
 return player.gun
}
function throwCase(){
 try{
 const gun=typeof activeRifle==='function'?activeRifle():null,u=(typeof p!=='undefined'&&p&&p.under)||0;
 if(!gun)return;
 if(!gun.userData)gun.userData={};
 if(!gun.userData.mechanism&&typeof buildReceiver==='function')buildReceiver(gun,!!(typeof hand!=='undefined'&&hand.visible&&hand.userData&&hand.userData.gun===gun));
 const rail=gun.userData&&gun.userData.mechanism&&gun.userData.mechanism.rail;
 if(!rail||typeof rail.getWorldQuaternion!=='function')return;
 const model=placeAmmo(u?cellar:city,'case',hand.visible?2.16:1.75);
 rail.getWorldQuaternion(model.quaternion);
 if(rail?.localToWorld)rail.localToWorld(model.position.set(0,.009,.006));
 // Start clear of the receiver. Movement and the orientation of the weapon carry over.
 const velocity=V(1.02,1.46,.13).applyQuaternion(model.quaternion);
 velocity.y=max(1.06,velocity.y);
 velocity.x+=.48*cos(p.yaw);velocity.z+=.48*sin(p.yaw);
 const spin=V(23,ran(-14,14),ran(-17,17));
 looseCases.push({model,u,velocity,spin,age:0,bounces:0,resting:false});
 if(looseCases.length>12)detachObj(looseCases.shift().model)
 }catch(e){}
}
function flyCase(c,h){
 let {model,velocity:v,spin,u}=c;
 const x=model.position,old=x.clone();
 v.y-=9.81*h;x.addScaledVector(v,h);
 const ground=levelAt(x.x,x.z,old.y,u)+.011;
 if(x.y>ground){
  const fraction=trace(old,x,u);
  if(fraction<1){
   x.lerpVectors(old,x,max(0,fraction-.04));
   v.x*=-.42;v.z*=-.42;
   if(v.y>0)v.y*=-.22
  }
 }
 if(x.y<=ground){
  x.y=ground;
  const muddy=!u&&!insideRoom(x.x,x.z)&&bedY(x.x,x.z)>.026;
  if(c.bounces===0&&dist(x,p)<6){
   if(muddy)sound('splash1',.057,x,1.68);else clink(.15,ran(.83,1.03))
  }
  c.bounces++;
  v.y=abs(v.y)*(muddy?.075:.28);v.x*=.63;v.z*=.63;
  spin.multiplyScalar(.63);
  if(c.bounces>=3||v.y<.34){
   const fwd=V(0,0,-1).applyQuaternion(model.quaternion);
   model.rotation.set(0,atan2(-fwd.x,-fwd.z),0);x.y=ground+.001;c.resting=true;
   return
  }
 }
 model.rotateX(spin.x*h);model.rotateY(spin.y*h);model.rotateZ(spin.z*h)
}
function launchProjectile(aimPoint,dir){
 const u=p.under||0,world=u?cellar:city;
 const gun=activeRifle(),start=gun?.localToWorld?gun.localToWorld(V(0,.039,-.855)):V(p.x||0,(p.y||0)+1.3,p.z||0);
 const eyePt=eye(),wall=trace(eyePt,start,u);
 if(start.distanceTo(eyePt)>2.1||delta(aimPoint,start).dot(dir)<=0)start.copy(eyePt);
 else if(wall<1)start.lerpVectors(eyePt,start,max(0,wall-.025));
 const dest=start.clone().addScaledVector(delta(aimPoint,start).normalize(),84);
 ordnance(placeAmmo(world,'bullet',1.72),p,start,dest,u,306);
 const flash=sprite(world,start.x,start.y,start.z,.54,0xffcb82);
 effects.push({mesh:flash,t:.069,fade:true})
}
function tickOrdnance(){
 flyRounds();
 for(let i=looseCases.length-1;i>=0;i--){
  let c=looseCases[i];c.age+=dt;
  if(!c.resting){
   const count=max(1,Math.ceil(dt*120));
   for(let j=0;j<count&&!c.resting;j++)flyCase(c,dt/count)
  }
  if(c.resting&&typeof commitPersistentCasing==='function'){
   c.model.updateMatrixWorld(true);
   commitPersistentCasing(c.model.position,c.model.quaternion,c.u||0);
   detachObj(c.model);
   looseCases.splice(i,1);
  }
 }
}

// Inspection uses the same profiles as the live weapon, with extra radial segments.
let displayScene,displayCamera,displayFrame,displayModels,displayIndex=0;
let tiltAmmo,turnAmmo,spinAmmo,fingerAmmo;
const ammoNames=['ЦЕЛЫЙ ПАТРОН','ПУЛЯ','СТРЕЛЯНАЯ ГИЛЬЗА'];
function prepareDisplay(){
 displayScene=new T.Scene();
 displayCamera=new T.PerspectiveCamera(32,innerWidth/innerHeight,.01,12);
 displayCamera.position.set(0,0,5.3);
 displayScene.background=canvasTex(1024,512,c=>{
  const fade=c.createRadialGradient(530,231,20,530,231,531);
  fade.addColorStop(0,'#354954');fade.addColorStop(.48,'#20313c');fade.addColorStop(1,'#0a141e');c.fillStyle=fade;c.fillRect(0,0,1024,512);
  for(let i=0;i<1024;i+=25.6)for(let y=0;y<512;y+=25.6){
   c.fillStyle='#b8d6e126';c.fillRect(i,y,1,1)
  }
  c.save();c.translate(530,391);c.scale(1,.125);
  const shadow=c.createRadialGradient(0,0,0,0,0,260);
  shadow.addColorStop(0,'#03101891');shadow.addColorStop(1,'#03101800');c.fillStyle=shadow;c.fillRect(-260,-260,520,520);c.restore()
 });
 displayModels=['round','bullet','case'].map((name,i)=>{
  const pivot=group(displayScene,0,.105,0),asset=ammoModel(name,true);
  const size=[139,157,154][i];
  asset.scale.multiplyScalar(size);asset.position.z=[.02294,.01113,.01485][i]*size*.5;
  pivot.add(asset);pivot.visible=false;return pivot
 })
}
function selectAmmo(index){
 displayIndex=(index+3)%3;
 displayModels.forEach((m,k)=>m.visible=k===displayIndex);
 $('ammoName').textContent=ammoNames[displayIndex];
 $('ammoN').textContent='0'+(displayIndex+1)+' / 03';
 turnAmmo=[-1.81,-1.34,-2.14][displayIndex];tiltAmmo=.345;spinAmmo=.12;fingerAmmo=null
}
function showAmmunition(){
 if(!displayScene)prepareDisplay();
 $('panel').hidden=true;$('rack').hidden=false;controlMode='ammunition';selectAmmo(0);displayTick()
}
function displayTick(){
 if(controlMode!=='ammunition')return;
 displayCamera.aspect=innerWidth/innerHeight;displayCamera.updateProjectionMatrix();
 displayCamera.position.z=5.3+easeBand(abs(tiltAmmo),.43,1.18)*[2.26,.51,1.55][displayIndex];
 const m=displayModels[displayIndex];
 m.rotation.set(tiltAmmo,turnAmmo,spinAmmo,'YXZ');
 renderer.render(displayScene,displayCamera);
 displayFrame=requestAnimationFrame(displayTick)
}
function closeAmmunition(){
 cancelAnimationFrame(displayFrame);fingerAmmo=null;$('rack').hidden=true;panel('health')
}
$('ammoBack').onclick=closeAmmunition;
$('ammoPrev').onclick=()=>selectAmmo(displayIndex-1);
$('ammoNext').onclick=()=>selectAmmo(displayIndex+1);
$('rack').onpointerdown=e=>{
 if(e.target.closest('button'))return;
 fingerAmmo=[e.clientX,e.clientY,e.pointerId];$('rack').setPointerCapture(e.pointerId)
};
$('rack').onpointermove=e=>{
 if(fingerAmmo?.[2]!==e.pointerId)return;
 turnAmmo=turn(turnAmmo+(e.clientX-fingerAmmo[0])*4/innerHeight);
 tiltAmmo=clamp(tiltAmmo+(e.clientY-fingerAmmo[1])*2.4/innerHeight,-1.51,1.51);
 fingerAmmo=[e.clientX,e.clientY,e.pointerId]
};
$('rack').onpointercancel=$('rack').onpointerup=()=>{fingerAmmo=null};

