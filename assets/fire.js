'use strict';
const fires=[];
function fireMesh(parent,geometry,c,x,y,z,w=1,h=1,d=1,rx=0){
 return part(parent,geometry,c,x,y,z,w,h,d,rx)
}
function drumPart(t,c,x,y,z,w,h,d,rx=0,ry=0,rz=0,geo=unit){
 scenery(t==='lit'?'shine':t,geo,x,y,z,w,h,d,c,rx,ry,rz)
}
let noise3D,barrelMat;
function flame(x,y,z,size,phase){
 if(!noise3D){
  let a=new Uint8Array(64**3);for(let i=0;i<a.length;i++)a[i]=rand()*256;
  noise3D=new T.Data3DTexture(a,64,64,64);noise3D.format=T.RedFormat;noise3D.minFilter=noise3D.magFilter=T.LinearFilter;
  noise3D.wrapS=noise3D.wrapT=noise3D.wrapR=T.RepeatWrapping;noise3D.needsUpdate=true
 }
 let shader=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.BackSide,uniforms:{time:{value:phase},field:{value:noise3D}},
 vertexShader:`varying vec3 v,eye;void main(){v=position;eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);}`,
 fragmentShader:`precision highp sampler3D;uniform sampler3D field;uniform float time;varying vec3 v,eye;
 float n(vec3 u){return texture(field,u/64.).r;}
 void main(){
 vec3 d=normalize(eye-v);vec3 bound=(sign(d)*.50001-v)/(d+.000001);
 const int count=${prefs.low||size<.74?13:24};
 float dl=min(min(bound.x,bound.y),bound.z)/float(count);
 vec3 q=v+d*dl*.49;vec4 sum=vec4(0.);float t=time;
 for(int i=0;i<count;i++,q+=d*dl){
  float h=q.y+.5;vec2 radial=q.xz-vec2(.159,.06)*h;float r=length(radial);if(r>.49)continue;
  vec3 u=vec3(radial.x,h*1.08-t*.64,radial.y);
  float a=n(u*6.4+vec3(t*.23,0.,0.)),b=n(u*15.3+2.7*a+vec3(0.,-t*1.7,t*.59)),c=n(u*34.2+b*2.35);
  float density=.5*a+.32*b+.18*c;float edge=1.-smoothstep(.26,.495,r);
  float f=.259-r-.447*h+(density-.5)*(.6+.51*h)-.125*smoothstep(.53,1.,h);
  float heat=smoothstep(-.018,.152,f);
  vec3 col=mix(vec3(.82,.105,.007),vec3(1.,.51,.055),smoothstep(0.,.4,heat));
  col=mix(col,vec3(1.,.96,.68),smoothstep(.34,.98,heat));
  float smoke=max(0.,density-.32)*.65*smoothstep(.22,.51,h)*(1.-smoothstep(.59,1.,h))*edge;
  float fire=smoothstep(-.052,.062,f)*edge*(1.-smoothstep(.68,.92,h));
  float k=1.-exp(-dl*(fire*11.+smoke*9.));
  sum=vec4(mix(vec3(.105,.099,.108)+a*.115,col,smoothstep(.015,.39,fire))*k,k)+sum*(1.-k);
 }
 if(sum.a<.004)discard;
 gl_FragColor=vec4(sum.rgb/sum.a,sum.a);
 }`});
 const _fp=window.worldRoot||city;let m=fireMesh(_fp,unit,shader,x,y+size*1.07,z,size*1.32,size*2.14,size*1.32);m.renderOrder=2;
 let halo=sprite(_fp,x,y+.21*size,z,2.4*size,0xff6821);halo.renderOrder=3;
 let g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(24*6),3));
 let sparks=new T.LineSegments(g,new T.LineBasicMaterial({color:0xffbd66,transparent:true,opacity:.87,depthWrite:false,blending:T.AdditiveBlending}));_fp.add(sparks);sparks.position.set(x,y,z);sparks.frustumCulled=false;
 return {m,halo,sparks,size,x,y,z,phase}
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
   for(let o of [m,sparks,halo]){o.removeFromParent();o.material.dispose()}sparks.geometry.dispose();fires.splice(j,1);continue
  }
  if(a){const _af=a===p?player:a.model;let q=_af?.rag?.n?.[2]||(_af?.r?.[2]?.localToWorld?_af.r[2].localToWorld(V(.091,0,.137)):V(a.x||0,(a.y||0)+1,a.z||0));f.x=q.x;f.y=q.y-.21;f.z=q.z;m.position.set(q.x,q.y+.24,q.z);halo.position.copy(q);sparks.position.copy(q)}
  let d=dist(f,p),u=now+phase;
  m.visible=halo.visible=sparks.visible=!p.under&&d<(prefs.low?22:47)&&(!a||a!==p||player.root.visible);
  if(!m.visible)continue;
  if(d<nearest){nearest=d;point.position.set(f.x,f.y+.36,f.z)}
  m.material.uniforms.time.value=u;halo.material.opacity=.39+.115*cos(u*13.9)+.066*sin(u*24.8);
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
