'use strict';

// v0.24 hotfix: safe detach. Blood-stain bookkeeping stores plain {visible:true} markers in marks[],
// which have no removeFromParent(); calling it threw "removeFromParent is not a function" and aborted mission switching.
function detachObj(o){
 if(!o)return;
 if(o.parent&&typeof o.parent.remove==='function')o.parent.remove(o);
}
const T=THREE, $=id=>document.getElementById(id), V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const PI=Math.PI, TAU=2*PI,{sin,cos,sqrt,abs,hypot,min,max,atan2}=Math;
const clamp=(x,a=0,b=1)=>min(b,max(a,x)), mix=(a,b,k)=>a+(b-a)*k, turn=a=>atan2(sin(a),cos(a));
let seed=19873;
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296),ran=(l,h)=>mix(l,h,rand()),pick=a=>a[Math.floor(rand()*a.length)],dist=(a,b)=>hypot(a.x-b.x,a.z-b.z);
const prefs={mute:false,low:false,ethanModel:'classic'}, textures={},loader=new T.TextureLoader();
let renderer,camera,city,cellar,scene,stage,dt=0,now=0,clock=0,lightning=0,loaded=false,playing=false,started=false;
const SEWER_Y=-3.4;
let p,enemy=[],effects=[],zones=[],places=[],solids=[[],[]],dropped=[],marks=[],rooms=[],edgeRooms=[],shelterRooms=[],doors=[],lights=[],hazards=[];
let hand,player,clouds,rain,road,reflectCam,reflection,wet,viewSun,tunnelLight,streetLight,shadowTex,glowTex;
function group(parent,x=0,y=0,z=0){
 const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g;
}
const vec=V(),mat4=new T.Matrix4(),quat=new T.Quaternion(),eu=new T.Euler();
const hdNames=['Ground048','Bricks050','Concrete032'];
function switchTextures(){
 const low=prefs.low;
 for(const name of hdNames){
  const map=textures[name];
  if(map)loader.load(name+(low?'':'HD')+'.jpg',next=>{
   if(prefs.low!==low)return;
   map.dispose();map.image=next.image;map.needsUpdate=true
  })
 }
}
function tex(name,color=true){
 if(textures[name])return textures[name];
 let hd=!prefs.low&&hdNames.includes(name);
 let m=loader.load(name+(hd?'HD':'')+(name==='facade'?'.png':'.jpg'));m.wrapS=m.wrapT=T.RepeatWrapping;m.anisotropy=2;
 if(color)m.colorSpace=T.SRGBColorSpace;return textures[name]=m;
}
function canvasTex(w,h,draw){
 let c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
 let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;
}
function glow(alpha){
 return canvasTex(128,128,c=>{
 const g=c.createRadialGradient(64,64,0,64,64,64);
 alpha.forEach(([i,a])=>g.addColorStop(i,'rgba(255,255,255,'+a+')'));c.fillStyle=g;c.fillRect(0,0,128,128)
 });
}
const _glowSpritePool=[];
function sprite(parent,x,y,z,size,col,opacity=1){
 let o=_glowSpritePool.pop();
 if(!o){
  let m=new T.SpriteMaterial({map:glowTex,color:col,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending});
  o=new T.Sprite(m);
 }else{
  o.material.color.setHex(col);
  o.material.opacity=opacity;
  o.material.blending=T.AdditiveBlending;
  o.visible=true;
 }
 o.position.set(x,y,z);o.scale.setScalar(size);parent.add(o);return o;
}
function recycleGlowSprite(o){
 if(!o||!o.isSprite)return false;
 detachObj(o);
 if(_glowSpritePool.length<48)_glowSpritePool.push(o);
 return true;
}
let quad=new T.PlaneGeometry(1,1);
function decal(parent,x,y,z,w,h,col=0x000000,opacity=.85,map=shadowTex){
 let m=new T.MeshBasicMaterial({color:col,map,transparent:true,opacity,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1});
 let o=new T.Mesh(quad,m);o.rotation.x=-PI/2;o.scale.set(w,h,1);o.position.set(x,y,z);parent.add(o);return o;
}
const unit=new T.BoxGeometry(),ball=new T.SphereGeometry(1,12,9),pipe=new T.CylinderGeometry(1,1,1,10),stone=new T.DodecahedronGeometry(.5,0);
const surfaces={ruin:['facade',1],wall:['Concrete023',3.5],red:['Bricks050',2.5],grit:['Concrete032',4.4],wood:['Wood049',2.6],rust:['Metal039',2.8],mud:['Ground048',5],dry:[null,1],shine:[null,1]};
const surfacesMat={},staticBins=new Map();
function partsToGroup(parts,markShared=false,castShadow=true){
 const g=new T.Group();
 const hasPBR=typeof BlackRainPBR!=='undefined';
 for(const [matKey,geo] of Object.entries(parts)){
  if(markShared){geo.userData=geo.userData||{};geo.userData.shared=true;}
  const mat=hasPBR?BlackRainPBR.getMaterial(matKey,{vertexColors:true}):new T.MeshStandardMaterial({vertexColors:true});
  const m=new T.Mesh(geo,mat);
  m.castShadow=castShadow&&matKey!=='shine'&&matKey!=='glass';
  m.receiveShadow=true;
  m.userData.pbrPreset=matKey;
  g.add(m);
 }
 return g;
}
function scenery(t,geo,x,y,z,w,h,d,col,rx=0,ry=0,rz=0,atlas=null){
 const key=t;
 let b=staticBins.get(key);
 if(!b){b={t,pos:[],norm:[],uv:[],color:[],idx:[]};staticBins.set(key,b)}
 const {position:a,normal:n,uv}=geo.attributes,L=b.pos.length/3,u=surfaces[t][1],c=new T.Color(col);
 quat.setFromEuler(eu.set(rx,ry,rz));
 const slope=V(),k=ran(.93,1.06),self=t==='shine';
 for(let i=0;i<a.count;i++){
   vec.fromBufferAttribute(a,i).multiply({x:w,y:h,z:d}).applyQuaternion(quat);
   const X=x+vec.x,Y=y+vec.y,Z=z+vec.z;
   b.pos.push(X,Y,Z);
   slope.fromBufferAttribute(n,i).applyQuaternion(quat).normalize();
   b.norm.push(slope.x,slope.y,slope.z);
   const ny=slope.y;
   if(atlas){
     const [row,offset,upper,width,height]=atlas;
     b.uv.push(offset+uv.getX(i)*width,1-(row+1)*.25+upper+uv.getY(i)*height);
   }else if(abs(ny)>.7)b.uv.push(X/u,Z/u);
   else b.uv.push((abs(slope.z)>.7?X:Z)/u,Y/u);
   const ao=clamp(.52+Y*.22,.52,1.05),l=self?1:k*ao*clamp(.88+ny*.16,.70,1.12);
   b.color.push(c.r*l,c.g*l,c.b*l);
 }
 if(geo.index){for(let i=0;i<geo.index.count;i++)b.idx.push(L+geo.index.array[i])}
 else for(let i=0;i<a.count;i++)b.idx.push(L+i);
}
function box(t,x,y,z,w,h,d,c=0xffffff,rx,ry,rz){scenery(t,unit,x,y,z,w,h,d,c,rx,ry,rz)}
function pole(t,x,y,z,r,h,c,rx,ry,rz){scenery(t,pipe,x,y,z,r,h,r,c,rx,ry,rz)}
function line(a,b,w,c,t='dry'){
 const q=new T.Quaternion().setFromUnitVectors(V(0,1,0),b.clone().sub(a).normalize()),rot=new T.Euler().setFromQuaternion(q);
 box(t,(a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2,w,a.distanceTo(b),w,c,rot.x,rot.y,rot.z)
}
function bake(parent,dim=1){
 if(typeof BlackRainPBR!=='undefined'&&BlackRainPBR.bakeStaticBinsPBR){
  BlackRainPBR.bakeStaticBinsPBR(parent,staticBins,dim);
  return;
 }
 for(const b of staticBins.values()){
   const geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.Float32BufferAttribute(b.pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));geo.setAttribute('color',new T.Float32BufferAttribute(b.color,3));geo.setIndex(b.idx);
   const name=surfaces[b.t][0],key=b.t+dim;
   let m=surfacesMat[key]||(surfacesMat[key]=new T.MeshBasicMaterial({map:name?tex(name):null,vertexColors:true,color:new T.Color().setScalar(dim)}));
   let mesh=new T.Mesh(geo,m);parent.add(mesh);
 }
 staticBins.clear()
}
function _surfMat(t){
 return t==='red'?'brick':t==='rust'?'metal':t==='dry'?'wood':'concrete';
}
function solid(x,z,w,d,top,base=0,kind='wall',floor=0,mat='concrete'){
 let o={x,z,w,d,l:x-w/2,r:x+w/2,n:z-d/2,s:z+d/2,top,base,kind,mat};solids[floor].push(o);return o;
}
function block(t,x,z,w,d,h,c=0xffffff,base=0,kind='wall',floor=0){
 box(t,x,base+h*.5,z,w,h,d,c);return solid(x,z,w,d,h+base,base,kind,floor,_surfMat(t));
}
function makeSky(){
 const sphere=new T.SphereGeometry(140,24,12);
 clouds=new T.Mesh(sphere,new T.ShaderMaterial({
 side:T.BackSide,depthWrite:false,uniforms:{time:{value:0},flash:{value:0},noiseMap:{value:tex('Concrete032')}},
 vertexShader:'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec3 dir; uniform float time,flash; uniform sampler2D noiseMap;
 void main(){
 vec3 d=normalize(dir);float y=max(d.y,0.);
 vec2 uv=d.xz/(.1+y)*.37+time*.0016;
 float v=texture2D(noiseMap,uv).r*3.+texture2D(noiseMap,uv*2.4).r*1.5;
 vec3 col=mix(vec3(.605,.68,.744),vec3(.36,.43,.52),sqrt(y)) + (v-.34)*.26*smoothstep(.04,.31,y);
 gl_FragColor=vec4(col+flash*.58,1.);}
 `}));
 clouds.renderOrder=-10;city.add(clouds);
}
function bakeOcclusion(){
 const tex=canvasTex(1024,1024,(c)=>{
   c.fillStyle='white';c.fillRect(0,0,1024,1024);
   // v0.25: AO covers trimmed City + both L-alleys (z -88..+88)
   const R=1024/176;
   for(let o of solids[0])if(o.base<.42){
    c.fillStyle='#0d1016';
    const x=512+o.l*R,y=512+o.n*R;
    for(let i=0;i<11;i++){
     const r=(i+1)*R*.13;
     c.globalAlpha=.18-i*.014;
     c.fillRect(x-r,y-r,o.w*R+2*r,o.d*R+2*r)
    }
   }
 });
 tex.flipY=false;tex.colorSpace=T.NoColorSpace;return tex
}
function makeRoad(){
 reflection=new T.WebGLRenderTarget(320,180,{depthBuffer:true});
 reflectCam=new T.PerspectiveCamera(65,1,.05,160);
 makeSoil();
 wet={mudField:{value:soilMap},aoMap:{value:bakeOcclusion()},mirror:{value:reflection.texture},stoneMap:{value:tex('Asphalt010')},dirt:{value:tex('Ground048')},noiseMap:{value:tex('Concrete032')},N:{value:tex('roadN',false)},time:{value:0},matrix:{value:new T.Matrix4()},useMirror:{value:1},fogCol:{value:city.fog.color}};
 const mat=new T.ShaderMaterial({uniforms:wet,vertexShader:`
 varying vec3 world;varying vec4 ref; uniform mat4 matrix;uniform sampler2D mudField;
 void main(){vec4 p=modelMatrix*vec4(position,1.);vec4 ground=texture2D(mudField,vec2(p.x/80.+.5,p.z/176.+.5));p.y+=max(ground.r,ground.g)*.15;world=p.xyz;ref=matrix*p;gl_Position=projectionMatrix*viewMatrix*p;}`,
 fragmentShader:`varying vec3 world;varying vec4 ref;uniform sampler2D mudField,aoMap,mirror,stoneMap,dirt,noiseMap,N;uniform float time,useMirror;uniform vec3 fogCol;
 void main(){
 vec2 uv=world.xz;vec2 a=uv*.24;
 // Real open manhole cutouts at every vent shaft (x = -18.5, 2.5, 23.5; z = -40, 0, +40)
 if(uv.y<42.&&uv.y>-42.&&min(min(abs(uv.x+18.5),abs(uv.x-2.5)),abs(uv.x-23.5))<.56&&abs(mod(uv.y+20.,40.)-20.)<.56)discard;
 // v0.25: Open collapsed asphalt sinkholes into the sewer (Проспект Мира + Заводская)
 vec2 br1=uv-vec2(2.5,-12.0);
 float bj1=sin(atan(br1.y,br1.x)*5.0)*0.16+cos(atan(br1.y,br1.x)*3.0)*0.11;
 if(abs(br1.x)<1.82+bj1&&abs(br1.y)<3.65+bj1)discard;
 vec2 br2=uv-vec2(-18.5,18.0);
 float bj2=sin(atan(br2.y,br2.x)*5.0+1.1)*0.16+cos(atan(br2.y,br2.x)*3.0)*0.11;
 if(abs(br2.x)<1.82+bj2&&abs(br2.y)<3.65+bj2)discard;
 float dist=length(world-cameraPosition);
 float g=texture2D(noiseMap,uv*.093).r;
 float n=texture2D(noiseMap,uv*.4).r;
 float edge=abs(mod(uv.x+10.5,21.)-10.5);
 vec2 mUV=vec2(uv.x/80.+.5,uv.y/176.+.5);
 vec4 state=texture2D(mudField,mUV);
 float mud=clamp(.77*state.a+.29*smoothstep(.068,.161,g+n*.21+smoothstep(2.5,5.,edge)*.072),0.,1.);
 float trail=state.b;
 vec2 du=vec2(.00097656,0.),dv=vec2(0.,.0007102);
 float east=texture2D(mudField,mUV+du).r-texture2D(mudField,mUV-du).r;
 float north=texture2D(mudField,mUV+dv).r-texture2D(mudField,mUV-dv).r;
 vec3 groundN=normalize(vec3(-1.2*east,1.,-1.2*north));
 vec3 col=mix(texture2D(stoneMap,a).rgb,texture2D(dirt,a*.86).rgb*vec3(.52,.41,.33),mud)*vec3(.48,.58,.69);
 vec2 rip=(texture2D(N,a*1.34+time*.028).xy-.5);
 vec2 cell=uv*2.;
 vec2 q=floor(cell);
 float jitter=fract(sin(dot(q,vec2(23.76,57.2)))*4015.47);
 vec2 pt=fract(cell)-.5+vec2(jitter-.5,sin(jitter*6.283))*.28;
 float radius=fract(time*1.28+jitter*3.);
 float ring=(1.-smoothstep(.0,.021,abs(length(pt)-radius*.36)))*(1.-radius);
 vec2 wave=(texture2D(N,a*.36).xy-.5)*.095+rip*.044+ring*pt*.066;
 float water=smoothstep(-.017,.055,state.g-state.r);
 float sheen=1.-smoothstep(.08,.152,n*.32+g);
 water=clamp(water*.88+.36*sheen,0.,1.);
 float relief=dot(groundN,normalize(vec3(-.32,.69,-.76)));
 col*=clamp(.28+relief*.94,.15,1.19);
 col+=vec3(.084,.091,.11)*pow(max(0.,relief),9.)*mud;
 wave+=groundN.xz*.047*(1.-water);
 
 vec3 refl=vec3(.15,.23,.30);
 if(useMirror>.5)refl=texture2D(mirror,clamp(ref.xy/ref.w*.5+.5+wave*(1.3-water*.93),.005,.995)).rgb;
 float fresnel=1.-abs(normalize(world-cameraPosition).y);
 col=mix(col,refl,clamp((.07+water*.75)*(.38+fresnel*.83)+rip.y*.23,0.,.9));
 float mark=trail*(.98-.27*water);
 col*=1.-mark*.83;
 float tread=smoothstep(.52,.92,trail);
 col+=vec3(.033,.024,.018)*tread;
 col+=vec3(pow(max(0.,rip.y*1.6),4.))*.45;
 col+=vec3(.092,.121,.15)*ring*water*(1.-smoothstep(1.,8.,dist));
 float ao=texture2D(aoMap,vec2(uv.x/176.+.5,uv.y/176.+.5)).r;
 col*=mix(.09,1.,ao);
 vec2 marks=abs(mod(uv+vec2(10.5,2.),vec2(21.,4.))-vec2(10.5,2.));
 float paint=(1.-smoothstep(.053,.069,marks.x))*(1.-smoothstep(.8,1.,marks.y))*smoothstep(.065,.113,n+g*.3);
 col+=vec3(.17,.14,.087)*paint*.38;
 col*=1.-.6*smoothstep(3.6,5.,edge)*smoothstep(2.,4.,abs(mod(uv.y+10.,20.)-10.));
 gl_FragColor=vec4(mix(col,fogCol,1.-exp(-.00091*dist*dist)),1.);
 #include <colorspace_fragment>
 }`});
 makeTread();road=new T.Mesh(mudGrid(prefs.low),mat);road.userData.low=prefs.low;road.rotation.x=-PI/2;city.add(road)
}
function renderPuddles(){
 if(p.under||p.climb||(typeof isMountainKing==='function'&&isMountainKing()))return;
 road.position.x=Math.round(p.x*16)/16;road.position.z=Math.round(p.z*16)/16;
 wet.time.value=now;
 // Fast procedural wet sky/ripple reflection (no 2nd full-scene render pass -> 0 ms GPU stall, 0 shader compiles)
 wet.useMirror.value=0;
}
function makeRain(){
 const g=new T.BufferGeometry(),pts=[];
 for(let j=0;j<3600;j++){
   let x=ran(-14,14),y=ran(0,14),z=ran(-14,14),h=ran(.14,.75);pts.push(x,y,z,x+h*.16,y-h,z+h*.05);
 }
 g.setAttribute('position',new T.Float32BufferAttribute(pts,3));
 rain=new T.LineSegments(g,new T.LineBasicMaterial({color:0xc5e2ff,transparent:true,opacity:.39,depthWrite:false}));
 rain.frustumCulled=false;city.add(rain)
}
function animateWeather(){
 const isMK=typeof isMountainKing==='function'&&isMountainKing();
 if(window._cinemaRig&&p)window._cinemaRig.updateShadowTarget(p.x,p.y,p.z);
 if(window._cinemaVFX)window._cinemaVFX.tick(dt);
 clouds.position.copy(camera.position);clouds.material.uniforms.time.value=now;
 if(isMK){
  lightning=0;
  clouds.material.uniforms.flash.value=0;
  return;
 }
 const drawVerts=prefs.low?1600:4800;
 rain.geometry.setDrawRange(0,drawVerts);
 const a=rain.geometry.attributes.position.array,lim=min(a.length,drawVerts*3);
 const x=camera.position.x,y0=camera.position.y,z=camera.position.z;
 const hasRoofFn=typeof roofHeightAt==='function';
 for(let i=0;i<lim;i+=6){
  let h=a[i+1]-a[i+4];
  if(h<0.12||h>0.85)h=0.38;
  let u=a[i]+dt*2.15,v=a[i+1]-dt*13.6,w=a[i+2]+dt*.7;
  if(v<y0-5.5||v>y0+15||abs(u-x)>14||abs(w-z)>14){
    u=x+ran(-14,14);v=y0+ran(6,13);w=z+ran(-14,14);
  }
  const rh=hasRoofFn?roofHeightAt(u,w):(insideRoom(u,w)?6.3:0);
  if(rh>0&&(v-h)<rh){
   // Completely hide raindrop under any roofed building (zero indoor rain streaks or dots)
   a[i]=u;a[i+1]=-999;a[i+2]=w;a[i+3]=u;a[i+4]=-999;a[i+5]=w;
  }else{
   a[i]=u;a[i+1]=v;a[i+2]=w;a[i+3]=u+.16*h;a[i+4]=v-h;a[i+5]=w+.05*h;
  }
 }
 rain.geometry.attributes.position.needsUpdate=true;
 lightning=max(0,lightning-dt*2.5);
 clouds.material.uniforms.flash.value=lightning;
 city.fog.color.setHex(0x859bad).multiplyScalar(1+lightning*.8);
 viewSun.intensity=2+lightning*3;
 for(let l of lights){const f=.86+sin(now*6+l.position.x)*.08+rand()*.13;l.material.opacity=l.userData.glint?f*.52:f}
}
function resize(){
 if(!renderer)return;
 if(road&&road.userData.low!==prefs.low){road.geometry.dispose();road.geometry=mudGrid(prefs.low);road.userData.low=prefs.low}
 const w=innerWidth,h=innerHeight;
 camera.aspect=w/h;camera.updateProjectionMatrix();
 renderer.setPixelRatio(min(devicePixelRatio||1,1.5,(prefs.low?850:1380)/w,(prefs.low?490:780)/h));
 renderer.setSize(w,h,false);
}
function applyCinemaMissionPreset(mode){
 if(typeof BlackRainCinema==='undefined'||!renderer||!city)return;
 const isLab=mode==='test_lab';
 const isNw=mode==='norway_snowball';
 const isMK=mode===true||mode==='mountain_king';
 const pr=isLab?BlackRainCinema.PRESETS.testLab:(isNw?BlackRainCinema.PRESETS.norway:(isMK?BlackRainCinema.PRESETS.mountainKing:BlackRainCinema.PRESETS.cityStorm));
 renderer.toneMappingExposure=pr.exposure;
 if(isLab&&!window._envMapLab)window._envMapLab=BlackRainCinema.buildStormPMREM(renderer,'test_lab');
 if(isNw&&!window._envMapNw)window._envMapNw=BlackRainCinema.buildStormPMREM(renderer,'norway_snowball');
 const env=isLab?window._envMapLab:(isNw?window._envMapNw:(isMK?window._envMapMK:window._envMapCity));
 if(env){
  if(stage)stage.environment=env;
  if(typeof BlackRainPBR!=='undefined')BlackRainPBR.applyEnvMap(env);
 }
 if(window._cinemaRig){
  const rig=window._cinemaRig;
  rig.preset=pr;
  rig.hemi.color.setHex(pr.hemiSky);
  rig.hemi.groundColor.setHex(pr.hemiGround);
  rig.hemi.intensity=pr.hemiInt;
  rig.key.color.setHex(pr.keyHex);
  rig.key.intensity=pr.keyInt;
  rig.rim.color.setHex(pr.rimHex);
  rig.rim.intensity=pr.rimInt;
  rig.rim.position.set(pr.rimPos[0],pr.rimPos[1],pr.rimPos[2]);
 }
 if(typeof BlackRainPBR!=='undefined')BlackRainPBR.setRainWetness(pr.wetness);
}
function setupWorld(){
 renderer=new T.WebGLRenderer({canvas:$('world'),antialias:!prefs.low,alpha:false,powerPreference:'high-performance'});
 if(typeof BlackRainCinema!=='undefined')BlackRainCinema.setupCinematicRenderer(renderer,prefs.low);
 camera=new T.PerspectiveCamera(66,1,.045,220);camera.rotation.order='YXZ';
 city=new T.Scene();stage=new T.Scene();
 cellar=new T.Group();cellar.position.y=SEWER_Y;city.add(cellar);
 city.background=new T.Color(0x6f8496);
 city.fog=new T.FogExp2(0x6b7f91,.0255);
 shadowTex=glow([[0,1],[.35,.75],[.75,.21],[1,0]]);
 glowTex=glow([[0,1],[.075,.88],[.22,.33],[.53,.09],[1,0]]);
 const _isMKInit=typeof isMountainKing==='function'&&isMountainKing();
 if(typeof BlackRainCinema!=='undefined'){
  window._envMapCity=BlackRainCinema.buildStormPMREM(renderer,false);
  window._envMapMK=BlackRainCinema.buildStormPMREM(renderer,true);
  const env=_isMKInit?window._envMapMK:window._envMapCity;
  if(env){stage.environment=env;if(typeof BlackRainPBR!=='undefined')BlackRainPBR.applyEnvMap(env);}
  window._cinemaRig=BlackRainCinema.setupCinematicLighting(city,_isMKInit,prefs.low);
  if(typeof BlackRainPerf!=='undefined')BlackRainPerf.initWorldLights(city);
  streetLight=window._cinemaRig.hemi;
  viewSun=window._cinemaRig.key;
  window._cinemaVFX=new BlackRainCinema.CinematicVFXPool(city);
  // Stage (first-person weapon) lighting
  const sHemi=new T.HemisphereLight(0xcde6ff,0x585046,1.35);stage.add(sHemi);
  const sKey=new T.DirectionalLight(0xe4f3ff,2.1);sKey.position.set(-3,7,-4);stage.add(sKey);
  const sRim=new T.DirectionalLight(0x9ec5e6,0.65);sRim.position.set(4,3,5);stage.add(sRim);
 }else{
  for(let s of [city,stage]){
   const hemi=new T.HemisphereLight(0xcde6ff,0x706150,1.75);
   s.add(hemi);if(s===city)streetLight=hemi;
   let l=new T.DirectionalLight(0xe0f3ff,2);l.position.set(-3,7,-4);s.add(l);
   if(s===city)viewSun=l;
  }
 }
 tunnelLight=new T.HemisphereLight(0x8aa4b2,0x3c4347,1.35);tunnelLight.visible=true;tunnelLight.intensity=0;city.add(tunnelLight);
 makeSky();makeRoad();makeRain();
 if(typeof buildMissionWorld==='function')buildMissionWorld(currentMission);else{buildDistrict();buildTunnels();}
 player=person(true);city.add(player.root);hand=firstGun();stage.add(hand);resize();
}
addEventListener('resize',resize);
