let _sharedFlameMat=null,_sharedSparkLineMat=null,_sharedHaloMat=null;
function getFlameMat(){
 if(_sharedFlameMat)return _sharedFlameMat;
 _sharedFlameMat=new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,
  uniforms:{time:{value:0}},
  vertexShader:`varying vec3 localPos;varying vec3 vRay;
   void main(){localPos=position;vec3 wp=(modelMatrix*vec4(position,1.)).xyz;vRay=normalize(wp-cameraPosition);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform float time;varying vec3 localPos;varying vec3 vRay;
   float h(vec3 p){p=fract(p*.3183099+vec3(.11,.17,.23));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
   float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
   float fbm(vec3 p){float v=0.,a=.5;for(int i=0;i<3;i++){v+=a*n3(p);p=p*2.03+vec3(1.4,0.,-1.1);a*=.5;}return v;}
   void main(){
    vec3 orig=localPos,dir=normalize(vRay);
    vec3 acc=vec3(0.);float alpha=0.;
    const int count=14;
    for(int i=0;i<count;i++){
     vec3 q=orig+dir*(float(i)/float(count)*.92);
     if(abs(q.x)>.55||abs(q.z)>.55||q.y<-.55||q.y>.65)continue;
     float hgt=clamp(q.y+.5,0.,1.);
     float sway=sin(time*5.2+hgt*4.5)*.08*hgt;
     vec3 w=vec3((q.x+sway)*2.6,(q.y-time*1.35)*2.1,q.z*2.6);
     float d=1.-length(vec2(q.x+sway,q.z))/(max(.05,.46*(1.-hgt*.72)));
     d+=fbm(w)*.78-.36;
     if(d>0.){
      float e=d*(1.-hgt*.55)*.17;
      vec3 col=mix(vec3(1.,.92,.58),mix(vec3(1.,.42,.08),vec3(.26,.09,.04),clamp(hgt*1.35,0.,1.)),clamp(hgt*1.4,0.,1.));
      acc+=(1.-alpha)*col*e*1.55;alpha+=(1.-alpha)*e;
      if(alpha>.93)break;
     }
    }
    if(alpha<.02)discard;
    gl_FragColor=vec4(acc,alpha);
   }`
 });
 return _sharedFlameMat;
}
function getSparkLineMat(){
 if(!_sharedSparkLineMat)_sharedSparkLineMat=new T.LineBasicMaterial({color:0xffbe68,transparent:true,opacity:.85});
 return _sharedSparkLineMat;
}
function getHaloMat(){
 if(!_sharedHaloMat)_sharedHaloMat=new T.SpriteMaterial({map:glowTex,color:0xff7b28,transparent:true,opacity:.42,depthWrite:false,blending:T.AdditiveBlending});
 return _sharedHaloMat;
}
function prewarmFire(){
 const pt=firePoint||(firePoint=new T.PointLight(0xff862c,0,5.7));
 if(!pt.parent)city.add(pt);
 const m=new T.Mesh(unit,getFlameMat());m.position.set(0,-999,0);m.scale.set(.01,.01,.01);city.add(m);
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(6),3));
 const l=new T.LineSegments(g,getSparkLineMat());l.position.set(0,-999,0);city.add(l);
 const s=new T.Sprite(getHaloMat());s.position.set(0,-999,0);s.scale.set(.01,.01,.01);city.add(s);
}
'use strict';
const fires=[];
function fireMesh(parent,geometry,c,x,y,z,w=1,h=1,d=1,rx=0){
 return part(parent,geometry,c,x,y,z,w,h,d,rx)
}
function drumPart(t,c,x,y,z,w,h,d,rx=0,ry=0,rz=0,geo=unit){
 scenery(t==='lit'?'shine':t,geo,x,y,z,w,h,d,c,rx,ry,rz)
}
let noise3D,barrelMat;
function flame(x,y,z,size=.89,phase=0){
 let m=new T.Mesh(unit,getFlameMat());m.position.set(x,y+.45*size,z);m.scale.set(size*1.12,size*1.32,size*1.12);m.renderOrder=4;city.add(m);
 let g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(24*6),3));
 let sparks=new T.LineSegments(g,getSparkLineMat());sparks.position.set(x,y,z);city.add(sparks);
 let halo=new T.Sprite(getHaloMat());halo.position.set(x,y+.22*size,z);halo.scale.set(size*2.3,size*2.3,1);city.add(halo);
 return {x,y,z,size,phase,m,sparks,halo};
}
function drum(x,z){
 if(!barrelMat){
  let skin=canvasTex(768,384,(c,w,h)=>{
   let g=c.createLinearGradient(0,0,0,h);
   for(let [t,col] of [[0,'#16161a'],[.11,'#3b2b26'],[.26,'#934b31'],[.56,'#ac5934'],[.84,'#75361e'],[1,'#2d2424']])g.addColorStop(t,col);
   c.fillStyle=g;c.fillRect(0,0,w,h);c.fillStyle='#cec097';c.fillRect(0,149,w,80);
   c.fillStyle='#373632';c.font='bold 34px monospace';c.textAlign='center';for(let i of [172,564])c.fillText('ДТ   200 Л',i,201);
   c.font='bold 14px monospace';for(let i of [172,564])c.fillText('СЕКТОР 07  •  СКЛАД 3',i,220);
   for(let j=0;j<31000;j++){
    c.fillStyle=rand()<.17?'#eab17445':'#13100c50';c.fillRect(rand()*w,rand()*h,rand()*2+.5,1.1+rand()**10*9)
   }
  });barrelMat=new T.MeshPhongMaterial({map:skin,bumpMap:tex('Metal039'),bumpScale:.018,shininess:27,side:T.DoubleSide})
 }
 let profile=[[.297,.03],[.295,.06],[.292,.242],[.306,.272],[.292,.299],[.292,.582],[.306,.61],[.292,.638],[.294,.866],[.299,.89]];
 const _bp=window.worldRoot||city;fireMesh(_bp,new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),40),barrelMat,x,0,z);
 for(let y of [.036,.274,.608,.887])fireMesh(_bp,new T.TorusGeometry(.3,.012,6,36),0x433832,x,y,z,1,1,1,PI/2);
 drumPart('dry',0x1c1513,x,.75,z,.29,.12,.29,0,0,0,pipe);
 for(let j=0;j<6;j++)drumPart('wood',0x482519,x+.073*sin(j),.85+.023*cos(j),z+.083*cos(j),.04,.398,.04,0,j*1.7,PI/2+.24*sin(j),pipe);
 for(let j=0;j<40;j++)drumPart(j%3?'dry':'lit',j%3?0x342018:0xff5d1a,x+.192*sin(j*2.4),.811+.029*sin(j),z+.192*cos(j*2.4),.091,.066,.081,j,.3,j,stone);
 for(let j=0;j<9;j++)drumPart('lit',0xff7a31,x+.301*sin(.698*j),.714,z+.301*cos(.698*j),.012,.041,.008,0,.698*j);
 solid(x,z,.56,.56,.9,0,'drum',0,'metal');decal(_bp,x,.11,z,1.8,1.8,0x0d0a09)
}
function source(x,y,z,kind,actor=null){
 if(kind==='drum')drum(x,z);
 let f=flame(x,y,z,kind==='drum'?.81:kind==='car'?1.21:actor?.52:.89,x+z);Object.assign(f,{kind,actor,life:kind==='fuel'?8:Infinity});fires.push(f)
}
let firePoint;
function flameTick(){
 const point=firePoint||(firePoint=new T.PointLight(0xff862c,0,5.7));if(!point.parent)city.add(point);let nearest=Infinity;
 for(let j=fires.length-1;j>=0;j--){
  let f=fires[j],{m,sparks,halo,phase,actor:a,size}=f;
  if((f.life-=dt)<=0||a&&(!a.burn||a.dead)){
   for(let o of [m,sparks,halo])detachObj(o);sparks.geometry.dispose();fires.splice(j,1);continue
  }
  if(a){const _af=a===p?player:a.model;let q=_af?.rag?.n?.[2]||(_af?.r?.[2]?.localToWorld?_af.r[2].localToWorld(V(.091,0,.137)):V(a.x||0,(a.y||0)+1,a.z||0));f.x=q.x;f.y=q.y-.21;f.z=q.z;m.position.set(q.x,q.y+.24,q.z);halo.position.copy(q);sparks.position.copy(q)}
  let d=dist(f,p),u=now+phase;
  m.visible=halo.visible=sparks.visible=!p.under&&d<(prefs.low?22:47)&&(!a||a!==p||player.root.visible);
  if(!m.visible)continue;
  if(d<nearest){nearest=d;point.position.set(f.x,f.y+.36,f.z)}
  if(_sharedFlameMat)_sharedFlameMat.uniforms.time.value=now;
  let b=sparks.geometry.attributes.position;
  for(let i=0;i<24;i++){
   let h=((u*(.52+.22*sin(i))+i*.381)%1+1)%1;
   let x=.14*cos(i*13.11)+h*(.41+.34*sin(i*1.42))+.105*sin(i+h*7.9),y=.08+h*(1.12+.91*cos(i*.376)),z=.22*sin(i*2.83)+h*.13;
   b.setXYZ(2*i,x*size,y*size,z*size);b.setXYZ(2*i+1,(x+.007)*size,(y+.029*(1.-h))*size,z*size)
  }b.needsUpdate=true
 }
 point.intensity=nearest<7?5*(1+.11*sin(now*16)):0;
 if(nearest<5&&rand()<dt*6)fx(4100,.058,.1/(1+nearest))
}

function spill(q,r){
 for(let b of fires.slice())if((b.kind==='drum'||b.kind==='car')&&dist(q,b)<r&&abs(b.y-q.y)<1.72&&!(b.cool>now)){
  b.cool=now+11;
  for(let i=0;i<4;i++){
   let x=b.x+sin(i*1.57)*1.27,z=b.z+cos(i*1.57)*1.27;
   if(!collides(x,z,0,.4,.09))source(x,.06,z,'fuel')
  }
 }
}
function dangerous(a){
 if(a.dead||a.under)return;
 const f=a===p?player:a.model,q=f.rag?.n[1]||a;
 const hot=fires.some(b=>b.actor!==a&&abs(b.y-q.y)<1.45&&dist(b,q)<(b.kind==='drum'?.78:1.09));
 a.heat=clamp((a.heat||0)+dt*(hot?2.73:-1.7));
 if(a.heat===1&&!a.burn){
  a.burn=5;a.sear=0;
  if(a===p){p.aim=false;say('Одежда горит · отойдите и лягте');voice(2,true)}
 }
 if(a.burn){
  if(!fires.some(b=>b.actor===a))source(a.x,a.y,a.z,'cloth',a);
  a.burn=max(0,a.burn-dt*(a.out||a.stance===2?4:insideRoom(a.x,a.z)?1:1.44));
  if((a.sear-=dt)<=0){
   a.sear=.74;a.burns=(a.burns||0)+1;
   if(!a.out)hit(a,2,8,false)
  }
 }
 if(a.pierced>now)return;
 const pts=f.rag?.n||(a.running||a.vault||a.dodge?[a]:[]);
 for(const pt of pts)for(let b of spikes)if(abs(pt.y-b.y)<1.36&&dist(b,pt)<.59){
  a.pierced=now+4;
  if(a.out){a.bleed+=.33;a.injury[4]=min(1,a.injury[4]+.39);wound(a,4,true)}
  else hit(a,4,36);
  if(a===p)say('Рваная рана · арматура');return
 }
}
