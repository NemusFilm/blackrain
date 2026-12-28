'use strict';
// 16 ground samples per metre. RGBA stores the compressed bed, water, tread and soft sediment.
const bedW=1280,bedH=2816,scaleY=.15/255; // v0.25: trimmed City z -88..+88 (both L-alleys inside mud field)
const atGround=(x,z)=>4*(clamp(Math.floor((x+40)*16),0,bedW-1)+bedW*clamp(Math.floor((z+88)*16),0,bedH-1));
const soil=new Uint8Array(bedW*bedH*4),soilMap=new T.DataTexture(soil,bedW,bedH);
let pristine,steps=[],washers=[],ripples=[],suitMaterials=[],lastTrackReset=0;
const stampPixels=new Uint8Array(12*12*4),stampMap=new T.DataTexture(stampPixels,12,12);
const waterFx=new T.MeshBasicMaterial({color:0x9fb8c0,transparent:true,opacity:.68}),siltFx=new T.MeshBasicMaterial({color:0x514034});
const ringFx=new T.MeshBasicMaterial({color:0xc6e4ed,transparent:true,opacity:.48,side:T.DoubleSide,depthWrite:false});
const _dirtySoilTiles=new Map(),_stampPos=new T.Vector2();
let _treadsDirty=false,_lastSoilFlush=0,_lastTreadFlush=0;
function queueSoilTile(ix,iz){
 if(ix<0||iz<0||ix+12>bedW||iz+12>bedH)return;
 _dirtySoilTiles.set((iz<<12)|ix,[ix,iz]);
}
function flushSoilUpdates(force=false){
 const t=performance.now();
 if(_dirtySoilTiles.size&&(force||t-_lastSoilFlush>=90)){
  _lastSoilFlush=t;
  let budget=force?16:4;
  for(const [key,coord] of _dirtySoilTiles){
   _dirtySoilTiles.delete(key);
   const ix=coord[0],iz=coord[1];
   for(let j=0;j<12;j++){
    const p0=4*((iz+j)*bedW+ix);
    stampPixels.set(soil.subarray(p0,p0+48),j*48);
   }
   _stampPos.set(ix,iz);
   renderer.copyTextureToTexture(_stampPos,stampMap,soilMap);
   if(--budget<=0)break;
  }
 }
 if(_treadsDirty&&(force||t-_lastTreadFlush>=100)){
  _lastTreadFlush=t;_treadsDirty=false;updateTreads();
 }
}
function makeSoil(){
 soilMap.minFilter=soilMap.magFilter=T.LinearFilter;
 for(let j=0;j<bedH;j++){
  let z=(j+.5)/16-88,edgeZ=clamp((abs(abs(z)%20-10)-6.85)*2.9);
  for(let i=0;i<bedW;i++){
   let x=(i+.5)/16-40,dx=abs(x-Math.round(x/21)*21),k=(j*bedW+i)*4;
   let open=max(edgeZ,clamp((4.44-dx)*2.9));
   if(!open)continue;
   let basin=sin(x*.93+z*.385)+sin(z*.89-x*.21)+cos(1.88*x+.91*z)*.55;
   let slots=sin(z*2.45+x*3.41)*.62+sin(5*x-2*z)*.49+sin(9.34*x+11.32*z)*.18;
   let mud=clamp(.39+.27*basin+.18*slots+.124*dx);
   let soft=clamp(1.2*mud-.09);
   let h=clamp(.019+mud*soft*(.56+.19*sin(z*1.07-x)+.15*slots)+.103*sin(x*6+.8*cos(z))*.5)*open;
   let water=clamp(.147+.142*cos(z*.59-x*.23)-.068*basin+.26*max(0,sin(z*.4+x*.52)))*open;
   // Recessed street grates remain visible in wet weather.
   let grate=abs(dx-2.5)<1.01&&abs(z-Math.round(z/40)*40)<.99;
   if(grate){h*=.32;water*=.35}
   // Keep sewer breach sinkhole rims flat (no raised mud inside collapsed asphalt holes)
   if((abs(x-2.5)<2.4&&abs(z+12.0)<4.2)||(abs(x+18.5)<2.4&&abs(z-18.0)<4.2)){h=0;water=0;soft=0;}
   soil[k]=Math.round(255*h);soil[k+1]=Math.round(255*water);soil[k+3]=Math.round(255*soft*open)
  }
 }
 // v0.23: the deepened starting L-alley fell outside the procedural mud bands (soil stayed 0),
 // so footprints could not indent it. Lay soft deformable mud across both legs of the alley.
 const alleyMud=(x0,x1,z0,z1)=>{
  for(let j=0;j<bedH;j++){
   const z=(j+.5)/16-88;if(z<z0||z>z1)continue;
   for(let i=0;i<bedW;i++){
    const x=(i+.5)/16-40;if(x<x0||x>x1)continue;
    const k=(j*bedW+i)*4;
    const n=.62+.22*sin(x*1.31+z*.77)+.12*sin(x*4.1-z*3.3);
    soil[k]=max(soil[k],Math.round(255*clamp(.075+.055*n,.05,.14)));
    soil[k+1]=max(soil[k+1],Math.round(255*clamp(.05+.05*n,.03,.11)));
    soil[k+3]=max(soil[k+3],Math.round(255*clamp(.62+.25*n,.55,.92)));
   }
  }
 };
 // South L-alley base
 alleyMud(-4.7,4.7,43.6,70.1);
 alleyMud(-27.6,-4.4,57.6,70.1);
 // North L-alley base
 alleyMud(-4.7,4.7,-70.1,-43.6);
 alleyMud(4.4,27.6,-70.1,-57.6);
 pristine=soil.slice();soilMap.needsUpdate=true;
}
function mudGrid(low=false){
 let n=low?60:112;
 let geo=new T.PlaneGeometry(1,1,2*n,2*n),a=geo.attributes.position;
 function offset(d){let s=abs(d)*(low?112/60:1);return Math.sign(d)*(s<=72?s/16:4.5+(s-72)/16+.0015*(s-72)**3)}
 for(let i=0;i<a.count;i++){a.setXYZ(i,offset(i%(2*n+1)-n),offset(n-Math.floor(i/(2*n+1))),0)}
 return geo
}
function bedY(x,z){const k=atGround(x,z);return max(soil[k],soil[k+1])*scaleY}
function mudDrag(a){
 if(typeof isNorway==='function'&&isNorway()){if(a.norwayZone==='bunker')return 1;if(typeof norwayIsDeepSwamp==='function'&&norwayIsDeepSwamp(a.x,a.z))return 0.42;const sd=typeof norwaySnowDepth==='function'?norwaySnowDepth(a.x,a.z):0;return 1-sd*0.42;}
 if(typeof isMountainKing==='function'&&isMountainKing())return 0.94;
 if(a.under||a.y>.04||insideRoom(a.x,a.z))return 1;
 const i=atGround(a.x,a.z);
 return 1-(.255*soil[i]+.098*max(0,soil[i+1]-soil[i]))/255
}
function pressSoil(track,upload=true){
 const [x,z,angle,wide,pressure]=track,ix=Math.floor((x+40)*16)-6,iz=Math.floor((z+192)*16)-6;
 if(ix<0||iz<0||ix+12>bedW||iz+12>bedH)return;
 const sx=sin(angle),cx=cos(angle);
 for(let j=0;j<12;j++){
  let p0=4*((iz+j)*bedW+ix);
  for(let i=0;i<12;i++){
   const k=p0+i*4;
   let dx=(i+ix+.5)/16-40-x,dz=(j+iz+.5)/16-192-z;
   let X=dx*cx+dz*sx,Z=dx*sx-dz*cx;
   let size=wide?.205:Z<-.032?.08:.096;
   let L=wide?.295:.177;
   let r=(abs(X)/size)**2.6+(abs(Z)/L)**3.8;
   if(r>6)continue;
   let weight=pressure*clamp(1.59-r),soft=soil[k+3]/255,orig=pristine[k];
   if(weight>0){
    let heel=wide?1:(Z<-.012&&Z>-.051?.52:.97);
    let amount=clamp(weight*heel);
    soil[k]=max(0,Math.round(min(soil[k],orig*(1-amount*(.45+.43*soft)))));
    soil[k+2]=max(soil[k+2],Math.round(amount*255));
   }else if(!soil[k+2]){
    const rim=clamp(1-abs(r-2.28)*.45);
    soil[k]=min(255,max(soil[k],orig+Math.round(rim*soft*30*pressure)))
   }
  }
 }
 if(upload)queueSoilTile(ix,iz);
}
function restoreTracks(saved){
 _dirtySoilTiles.clear();_treadsDirty=false;
 steps=saved||[];soil.set(pristine);restoreDents();
 for(let s of steps)pressSoil(s,false);
 soilMap.needsUpdate=true;updateTreads()
}
function footprint(a,angle,point=null){
 const hero=a===p,belly=(a.stance===2),isRight=!a.leftFoot,offset=belly?0:(a.leftFoot?-.101:.101);
 let x=a.x+cos(angle)*offset,z=a.z+sin(angle)*offset;
 if(point){x=point.x;z=point.z}
 a.leftFoot=!a.leftFoot;if(!hero||belly)foot(a);
 const u=a.under||0,barefoot=hero||!!a.isClone;
 const fy=levelAt(x,z,a.y||0,u);
 // v0.21: Bloody footsteps (works both outdoors & indoors!)
 if(!belly&&typeof queryBloodPuddle==='function'){
  const pd=queryBloodPuddle(x,z,a.y||0,u);
  if(pd&&pd.wetness>0.12){
   if(isRight)a.bloodyStepsR=5;else a.bloodyStepsL=5;
   a.bloodyFootWet=pd.wetness;
  }else{
   const rem=isRight?(a.bloodyStepsR||0):(a.bloodyStepsL||0);
   if(rem>0){
    const strength=clamp((rem/5)*(a.bloodyFootWet||0.85),0.22,0.95);
    if(typeof addBloodyFootprint==='function')addBloodyFootprint(x,fy,z,angle,u,barefoot,isRight,strength);
    if(typeof _bloodMetrics!=='undefined')_bloodMetrics.bloodyFootsteps++;
    if(isRight)a.bloodyStepsR=rem-1;else a.bloodyStepsL=rem-1;
   }
  }
 }
 if(a.y>.08||u||insideRoom(x,z))return;
 const k=atGround(x,z),depth=soil[k+1]-soil[k],soft=soil[k+3]/255,wetness=max(soil[k],soil[k+1])/255;
 if(wetness<.03)return;
 const track=[x,z,angle,belly?1:0,belly?.72:1,Math.floor(now),barefoot?1:0];
 const nearHero=hero||dist(a,p)<=14;
 if(!belly&&(!a.isClone||nearHero)){pressSoil(track);steps.push(track);if(steps.length>10000)steps.shift();_treadsDirty=true}
 if(typeof addPersistentFootprint==='function')addPersistentFootprint(x,fy,z,angle,belly,u,barefoot,isRight);
 if(hero){
  p.dirt=clamp((p.dirt||0)+soft*wetness*(belly?.47:.105));
  if(belly)p.smeared=clamp((p.smeared||0)+.14+soft*.18);
  if(depth>5)p.wet=clamp(p.wet+(belly?11:1.7),0,100);
  if(depth>1)sound(rand()>.5?'splash1':'splash2',.13+.159*wetness,a,.87)
 }
 if(!nearHero||effects.length>18)return;
 if(depth>0){
  let circle=new T.Mesh(ringMesh,ringFx);
  circle.position.set(x,soil[k+1]*scaleY+.006,z);circle.rotation.x=-PI/2;circle.scale.setScalar(.04);city.add(circle);
  effects.push({mesh:circle,t:.66,ring:true,fade:false})
 }
 if(wetness>.12)for(let i=0;i<(prefs.low?1:2);i++){
  const splash=new T.Mesh(stone,depth>0?waterFx:siltFx);
  let t=ran(0,TAU),r=ran(.4,1.44);
  splash.position.set(x+.09*sin(t),wetness*.15,z+.09*cos(t));
  splash.scale.setScalar(ran(.009,.034));splash.scale.y*=1.7;city.add(splash);
  effects.push({mesh:splash,t:.34,v:V(r*cos(t),ran(.48,1.91),r*sin(t))})
 }
}
const ringMesh=new T.RingGeometry(.948,1,32);
function dirtTick(a){
 if(!a)return;
 const f=a===p?player:a.model;
 const outdoors=!a.under&&(a.y||0)<.2&&!insideRoom(a.x,a.z);
 // v0.22: Contact-accurate NPC mud (dead lying in wet mud gradually get muddy on contact)
 if(a.hp<=0||a.dead){
  a.sole=0;a.stepX=a.x;a.stepZ=a.z;
  if(a!==p&&outdoors&&f){
   const k=atGround(a.x,a.z),wet=max(soil[k],soil[k+1])/255,soft=soil[k+3]/255;
   if(wet>.05&&soft>.05){
    a.mudLevel=clamp((a.mudLevel||0)+dt*0.32*(0.4+wet*0.7+soft*0.4),0,1);
    a.dirt=a.mudLevel;
    const tier=typeof npcMudTierFor==='function'?npcMudTierFor(a.mudLevel):0;
    if(typeof applyNpcMudTier==='function')applyNpcMudTier(a,f,tier);
   }
  }
  return;
 }
 if(outdoors){
  const k=atGround(a.x,a.z);
  const wet=max(soil[k],soil[k+1])/255,soft=soil[k+3]/255;
  a.sole=mix(a.sole||0,soil[k]*scaleY*(.58-.47*soft),min(1,dt*12));
  // v0.22: Strict contact-only mud for NPCs (0 accumulation when standing still!)
  if(a!==p&&f&&wet>.05&&soft>.055){
   const moving=(a.striding||0)>0.06||hypot(a.vx||0,a.vz||0)>0.18;
   const rate=a.stance===2?(moving?0.28:0.09):a.stance===1?(moving?0.15:0.035):(moving?0.075:0);
   const cap=a.stance===2?1.0:a.stance===1?0.68:0.40;
   if(rate>0&&(a.mudLevel||0)<cap){
    a.mudLevel=min(cap,(a.mudLevel||0)+dt*rate*(0.35+wet*0.75+soft*0.45));
    a.dirt=a.mudLevel;
   }
   const tier=typeof npcMudTierFor==='function'?npcMudTierFor(a.mudLevel):0;
   if(typeof applyNpcMudTier==='function')applyNpcMudTier(a,f,tier);
  }
 }else{
  a.sole=0;
 }
 // Ethan upright uses stride.js for footstep timing; Ethan prone + ALL soldiers + ALL clones emit footsteps here!
 if(a===p&&p.stance!==2){a.stepX=a.x;a.stepZ=a.z;return}
 if(a.stepX===undefined){a.stepX=a.x;a.stepZ=a.z}
 let dx=a.x-a.stepX,dz=a.z-a.stepZ,d=hypot(dx,dz);
 if(d>1.6){a.stepX=a.x;a.stepZ=a.z;return}
 if(d>=(a.stance===2?.26:a.stance===1?.44:.58)){
  if(a===p||dist(a,p)<28)footprint(a,atan2(dx,-dz));
  a.stepX=a.x;a.stepZ=a.z
 }
}
function coat(group,partName,fp=false){
 group.traverse(m=>{
  if(!m.isMesh||m.material.shininess<55||!m.material.shininess||m.userData.coated)return;
  m.userData.coated=true;
  const mat=m.material=m.material.clone();
  const info={grime:{value:0},bleeding:{value:0},damp:{value:.4},time:{value:0},soil:{value:tex('Ground048')}};
  suitMaterials.push({info,partName,mat});
  mat.customProgramCacheKey=()=> 'wetcoat_'+partName+(fp?1:0);
  mat.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,info);
   shader.vertexShader='varying vec3 coatPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncoatPos=position;');
   shader.fragmentShader=`float spotValue(vec2 uv){
    vec2 i=floor(uv),f=fract(uv);f=f*f*(3.-2.*f);
    vec4 j=fract(sin(dot(i,vec2(45.251,33.173))+vec4(0.,45.251,33.173,78.424))*1735.174);
    return mix(mix(j.x,j.y,f.x),mix(j.z,j.w,f.x),f.y);
   }` + 'varying vec3 coatPos; uniform float grime,bleeding,damp,time;uniform sampler2D soil;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 q=coatPos;
    vec2 coord=q.xy+vec2(q.z*.53,q.x*.13);
    ${fp?'coord*=.081;':''}
    float maskNoise=texture2D(soil,coord*1.3).r;
    float dust=texture2D(soil,coord*.78+.3).g;
    float fleck=texture2D(soil,coord*3.9+.67).r;
    float vertical=${partName==='boot'?'clamp(-q.y*2.7,0.,1.)':'0.'};
    float broad=spotValue(coord*8.+1.17);
    float clumps=spotValue(coord*23.9);
    float speck=spotValue(coord*104.3);
    float cluster=.5*broad+.27*clumps+.16*speck+.07*min(1.,fleck*4.);
    float stained=smoothstep(.76,.855,cluster+.283*grime+.106*vertical)*min(1.,grime*3.);
    vec2 center=${partName==='torso'?'vec2(.037,.302)':partName==='hand'?'vec2(0.)':'vec2(.001,-.156)'};
    vec2 rel=coord-center;
    float spread=exp(-dot(rel*vec2(9.,6.5),rel*vec2(9.,6.5)));
    float run=spotValue(coord*vec2(66.,7.));
    float wound=smoothstep(.725,.835,.4*spread+.34*run+.29*clumps+.21*speck+.08*fleck+bleeding*.128)*min(1.,bleeding*2.9);
    wound*=smoothstep(0.,.44,bleeding);
    vec2 beads=fract(coord*vec2(38.,26.)+vec2(0.,time*.62+maskNoise*2.))-.5;
    float waterBead=1.-smoothstep(.026,.082,length(beads));
    outgoingLight=mix(outgoingLight,vec3(.103,.059,.033)*(.31+2.2*maskNoise),stained*.92);
    outgoingLight=mix(outgoingLight,vec3(.18,.008,.004)*(.38+2.1*dust),wound*.94);
    outgoingLight+=damp*(vec3(.16,.211,.29)*waterBead*(.2+.8*clumps)+vec3(.02,.032,.05)*fleck);
    #include <opaque_fragment>
   `)
  }
 })
}
function prepareCoat(){
 coat(hand,'hand',true);
}
function updateCoat(){
 const damp=clamp(.18+p.wet/120);
 for(let {info,partName,mat} of suitMaterials){
  let low=partName==='boot',upper=partName==='torso'||partName==='sleeve'||partName==='hand';
  info.grime.value=0;
  let injury=low||partName==='leg'?p.injury[4]:partName==='hand'||partName==='sleeve'?p.injury[3]:max(p.injury[1],p.injury[2]);
  info.bleeding.value=prefs.less?0:clamp(injury*.99+(p.blood||0)*(upper?.6:.36));
  info.damp.value=damp;info.time.value=now;
  mat.reflectivity=.062+damp*.14;
 }
}
let imprints;
function makeTread(){
 const ink=canvasTex(144,280,c=>{
  c.fillStyle='#fff';
  c.beginPath();c.moveTo(16,101);
  c.bezierCurveTo(-3,1,67,-4,91,9);
  c.bezierCurveTo(139,15,142,65,126,117);
  c.lineTo(108,168);c.lineTo(31,168);c.closePath();c.fill();
  c.beginPath();c.moveTo(26,184);c.lineTo(116,184);c.lineTo(119,221);
  c.bezierCurveTo(119,290,20,292,24,225);c.closePath();c.fill();
  c.globalCompositeOperation='destination-out';c.lineWidth=6;c.strokeStyle='black';
  for(let y=17;y<267;y+=27){
   c.beginPath();c.moveTo(3,y);c.lineTo(73,y+17);c.lineTo(141,y);c.stroke()
  }
  c.clearRect(63,7,9,149);
  for(let j=0;j<450;j++)c.clearRect(Math.random()*144,Math.random()*280,Math.random()*5,Math.random()*5)
 });
 const mat=new T.ShaderMaterial({
  uniforms:{ink:{value:ink},bed:{value:soilMap}},
  vertexShader:`uniform sampler2D bed;varying vec2 coord;varying float visibility;
   void main(){
    vec4 p=instanceMatrix*vec4(position.x,0.,-position.y,1.);
    vec4 g=texture2D(bed,vec2(p.x/80.+.5,p.z/288.+.6666667));
    p.y=max(g.r,g.g)*.15+.012;
    visibility=mix(.32,.85,g.a)*(1.-smoothstep(.03,.43,g.g-g.r))*(1.-smoothstep(4.,11.,length(cameraPosition.xz-p.xz)));
    coord=uv;
    gl_Position=projectionMatrix*viewMatrix*p;
   }`,
  fragmentShader:`uniform sampler2D ink;varying vec2 coord;varying float visibility;
   void main(){gl_FragColor=vec4(.045,.026,.015,texture2D(ink,coord).a*visibility);}`,
  transparent:true,depthWrite:false,side:T.DoubleSide
 });
 imprints=new T.InstancedMesh(new T.PlaneGeometry(.167,.315,8,16),mat,216);
 imprints.frustumCulled=false;imprints.count=0;city.add(imprints)
}
function updateTreads(){
 if(!imprints||!p)return;
 let n=0;
 for(let i=steps.length-1;i>=0&&n<216;i--){
  let s=steps[i];
  if(s[3]||s[6]||hypot(p.x-s[0],p.z-s[1])>12)continue;
  mat4.makeRotationY(-s[2]).setPosition(s[0],0,s[1]);imprints.setMatrixAt(n++,mat4)
 }
 imprints.count=n;imprints.instanceMatrix.needsUpdate=true
}
