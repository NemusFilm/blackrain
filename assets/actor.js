'use strict';
const rest=suitData.rest.map(a=>V(...a)),boneScale=(i,j)=>rest[i].distanceTo(rest[j]);
const ex=V(1,0,0),ey=V(0,1,0),ez=V(0,0,1);
function rotation(x,y,z){return new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'YXZ'))}
function poseDir(a,b){return new T.Quaternion().setFromUnitVectors(a.clone().normalize(),b.clone().normalize())}
function delta(a,b){return a.clone().sub(b)}
function anchor(bone,origin,rot){bone.position.copy(origin);bone.quaternion.copy(rot)}
const RIG_PARENTS=[-1,0,1,2,3,0,5,6,2,8,9,0,11,12,2,14,15];
function follow(r,i,parent,q){
 let b=r[parent];anchor(r[i],delta(rest[i],rest[parent]).applyQuaternion(b.quaternion).add(b.position),q||b.quaternion)
}
function followPos(r,i,parent){
 let b=r[parent];r[i].position.copy(rest[i]).sub(rest[parent]).applyQuaternion(b.quaternion).add(b.position);
}
function syncTrunkFK(r,omit){
 for(const i of [1,2,3,4]){
  if(omit&&omit.has(i))continue;
  followPos(r,i,i-1);
 }
}
function omitSetFor(a,f){
 if(f&&f.rag&&f.rag.omit&&f.rag.omit.size)return f.rag.omit;
 if(!a||!a.loss||typeof regions==='undefined')return null;
 const s=new Set();
 for(const l of regions){
  if(a.loss&l.flag){
   if(l.group==='head')s.add(4);
   else if(l.group==='body'){for(const j of [5,6,7,11,12,13])s.add(j);}
   else{s.add(l.at+(l.rank===3?2:1));if(l.rank===3)s.add(l.at+1);}
  }
 }
 return s.size?s:null;
}
// Pelvis-rooted FK enforcement: keeps every connected bone strictly at its parent joint socket
// with exact bone lengths and zero separation, while respecting intentionally severed limbs.
function enforceHierarchyFK(r,omit){
 if(!r||r.length<17)return;
 syncTrunkFK(r,omit);
 const tmpDir=new T.Vector3();
 for(const i of [5,11,8,14]){
  const pIdx=RIG_PARENTS[i];
  if(omit&&(omit.has(i)||omit.has(pIdx)))continue;
  followPos(r,i,pIdx);
  if(omit&&omit.has(i+1))continue;
  const A=boneScale(i,i+1);
  tmpDir.subVectors(r[i+1].position,r[i].position);
  if(tmpDir.lengthSq()<1e-8)tmpDir.subVectors(rest[i+1],rest[i]).applyQuaternion(r[pIdx].quaternion);
  tmpDir.normalize();
  r[i+1].position.copy(r[i].position).addScaledVector(tmpDir,A);
  aimLimb(r,i,i+1);
  if(omit&&omit.has(i+2)){followPos(r,i+2,i+1);continue;}
  const B=boneScale(i+1,i+2);
  tmpDir.subVectors(r[i+2].position,r[i+1].position);
  if(tmpDir.lengthSq()<1e-8)tmpDir.subVectors(rest[i+2],rest[i+1]).applyQuaternion(r[i].quaternion);
  tmpDir.normalize();
  r[i+2].position.copy(r[i+1].position).addScaledVector(tmpDir,B);
  aimLimb(r,i+1,i+2);
 }
}
window.enforceHierarchyFK=enforceHierarchyFK;
window.syncTrunkFK=syncTrunkFK;
window.followPos=followPos;
function aimLimb(r,i,j){
 const toward=delta(r[j].position,r[i].position);
 if(toward.lengthSq()>.00001)r[i].quaternion.copy(poseDir(delta(rest[j],rest[i]),toward))
}
function bend(r,i,goal,pole){
 const frame=r[legChain(i)?0:2].quaternion;
 projectLimb(i,r[i].position,goal,pole,frame,r[i+1].position,r[i+2].position);
 aimLimb(r,i,i+1);aimLimb(r,i+1,i+2)
}
let skinGeo,soldierGeo;
const fuseTexCache={};
function fuseTex(file,isColor=true){
 if(fuseTexCache[file])return fuseTexCache[file];
 const m=loader.load(file);
 m.wrapS=m.wrapT=T.RepeatWrapping;m.anisotropy=2;
 if(isColor)m.colorSpace=T.SRGBColorSpace;
 return fuseTexCache[file]=m;
}
function makeSoldierSuit(){
 const d=soldierRigData,geo=new T.BufferGeometry();
 const posArr=d.v.map(v=>v*.0001);
 geo.setAttribute('position',new T.Float32BufferAttribute(posArr,3));
 geo.setAttribute('normal',new T.Float32BufferAttribute(d.n.map(v=>v*.001),3));
 geo.setAttribute('uv',new T.Float32BufferAttribute(d.uv.map(v=>v*.0001),2));
 geo.setAttribute('runoff',bytesAttr(geo.attributes.position.count));
 geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(d.i,4));
 geo.setAttribute('skinWeight',new T.Float32BufferAttribute(d.w.map(v=>v*.0001),4));
 // v0.18: Strip all Body skin triangles below the neck/head so the body NEVER clips through clothing!
 const newIdx=[],groupNames=[];
 for(let gi=0;gi<d.groups.length;gi++){
  const g=d.groups[gi];
  const st=newIdx.length;
  if(g.name==='Body'){
   for(let k=g.start;k<g.start+g.count;k+=3){
    const a=d.f[k],b=d.f[k+1],c=d.f[k+2];
    const yMin=Math.min(posArr[a*3+1],posArr[b*3+1],posArr[c*3+1]);
    const ba=d.i[a*4],bb=d.i[b*4],bc=d.i[c*4];
    if(yMin>=1.42&&(ba===4||ba===3)&&(bb===4||bb===3)&&(bc===4||bc===3)){
     newIdx.push(a,b,c);
    }
   }
  }else{
   for(let k=g.start;k<g.start+g.count;k++)newIdx.push(d.f[k]);
  }
  geo.addGroup(st,newIdx.length-st,gi);
  groupNames.push(g.name);
 }
 geo.setIndex(newIdx);
 geo.userData.groupNames=groupNames;
 scarAttribute(geo);
 geo.computeBoundingSphere();
 return geo;
}
function soldierMaterials(){
 const d=soldierRigData;
 const shineMap={Eyewear:96,Hat:38,Shoes:36,Glove:24,Top:20,Bottom:18,Mask:16,Body:22};
 const specMap={Eyewear:0x88aacc,Hat:0x323638,Shoes:0x2b2d2e,Glove:0x222424,Top:0x202320,Bottom:0x1b1e1b,Mask:0x191b1a,Body:0x26201e};
 const mats=d.groups.map(g=>{
  const meta=d.tex[g.name];
  const isEye=g.name==='Eyewear';
  const mat=new T.MeshPhongMaterial({
   color:0xffffff,
   map:fuseTex(meta.d,true),
   normalMap:fuseTex(meta.n,false),
   normalScale:new T.Vector2(0.85,0.85),
   shininess:shineMap[g.name]||22,
   specular:specMap[g.name]||0x222422,
   transparent:isEye,
   opacity:isEye?0.92:1.0,
   alphaTest:meta.alpha&&!isEye?0.25:0,
   side:isEye?T.DoubleSide:T.FrontSide
  });
  return mat;
 });
 return mats;
}
function makeSuit(bind=suitData){
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(suitData.v.map(v=>v*.0001),3));
 geo.setAttribute('runoff',bytesAttr(geo.attributes.position.count));
 geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(bind.i,4));
 geo.setAttribute('skinWeight',new T.Float32BufferAttribute(bind.w.map(v=>v*.0001),4));
 geo.setIndex(suitData.f);geo.computeVertexNormals();scarAttribute(geo);
 return geo
}
let _burnTexCache=null;
function getBurnTex(){
 if(_burnTexCache)return _burnTexCache;
 _burnTexCache=canvasTex(256,256,(ctx)=>{
  ctx.fillStyle='#140d0a';ctx.fillRect(0,0,256,256);
  // R: charred cracked crust & soot speckles, G: raw blistered crimson-pink edge mask, B: ash/melted-gloss roughness contrast
  for(let i=0;i<620;i++){
   const x=(i*73)%256,y=(i*137)%256,r=2+(i%9);
   const cr=30+((i*29)%170),cg=20+((i*47)%210),cb=40+((i*61)%200);
   ctx.fillStyle='rgb('+cr+','+cg+','+cb+')';
   ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();
  }
  // Charred crack network
  ctx.strokeStyle='rgba(255,20,10,0.85)';ctx.lineWidth=1.5;
  for(let i=0;i<64;i++){
   let x=(i*41)%256,y=(i*89)%256;
   ctx.beginPath();ctx.moveTo(x,y);
   for(let s=0;s<6;s++){x+=Math.sin(i+s*2.1)*18;y+=Math.cos(i*1.3+s*1.7)*18;ctx.lineTo(x,y);}
   ctx.stroke();
  }
  // Blistered raw edge pockets (G channel bright)
  for(let i=0;i<110;i++){
   const x=(i*53+19)%256,y=(i*97+11)%256,r=3+(i%7);
   ctx.fillStyle='rgba(90,235,140,0.65)';
   ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();
  }
 });
 _burnTexCache.wrapS=_burnTexCache.wrapT=T.RepeatWrapping;
 return _burnTexCache;
}
window.getBurnTex=getBurnTex;
function fleshMaterial(hero){
 const mat=hero?material(0x07080b,112).clone():new T.MeshPhongMaterial({color:0x575948,shininess:11,specular:0x191c1c});
 const vars={scorch:{value:0},drain:{value:new Float32Array(24)},damageP:{value:Array.from({length:24},()=>new T.Vector4(0,-2,0,.001))},amount:{value:new T.Vector4()},mov:{value:0},fabric:{value:tex('Ground048')},burnMap:{value:getBurnTex()}};
 mat.userData.vars=vars;
 mat.customProgramCacheKey=()=>hero?'ethan-027':'patrol-027';
 mat.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,vars);surfaceShader(shader);if(!shader.vertexShader.includes('mudDepth'))clayVarying(shader);
  shader.vertexShader='attribute float runoff;attribute float bandage;attribute float bandageSoak;varying float vein;varying float gauze;varying float gauzeSoak;varying vec3 restPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nrestPos=position;vein=runoff;gauze=bandage;gauzeSoak=bandageSoak;');
  shader.fragmentShader=`varying float vein;varying float gauze;varying float gauzeSoak;varying vec3 restPos;uniform float scorch;uniform vec4 damageP[24],amount;uniform float drain[24];uniform float mov;uniform sampler2D fabric;uniform sampler2D burnMap;
   float scatter(vec2 p){return fract(sin(dot(floor(p),vec2(13.312,31.411)))*3123.27);}\n`+shader.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 q=restPos;
   vec2 st=q.xy+q.z*vec2(.73,.11);
   vec3 soil=texture2D(fabric,st*.83).rgb;
   float n=soil.r*2.7;
   float blot=texture2D(fabric,st*.24+vec2(.3)).r;
   ${hero?`
   float ripple=texture2D(fabric,st*3.7).g;
   float patch09=smoothstep(.025,.40,mudDepth)*smoothstep(.12,.74,mudDepth*.78+n*.43+blot*.37+ripple*.38);
   vec3 loam=vec3(.072,.046,.028)*(.51+1.57*n+.71*ripple);
   float sheen=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.7);
   vec3 wetLight=(.062*sheen+.042*pow(clamp(n+ripple,.0,1.),4.))*vec3(.74,.87,.99);
   vec3 coating=loam+wetLight+.83*reflectedLight.directSpecular+.067*outgoingLight;
   outgoingLight=mix(outgoingLight,coating,patch09);
   `:''}
   ${hero?`float seam=1.-smoothstep(.0009,.0026,abs(q.x));
   if(q.z>.02&&q.y>.83&&q.y<1.375)outgoingLight=mix(outgoingLight,vec3(.04,.04,.05),seam*.81);
   vec2 beads=fract(st*vec2(43.,24.)+vec2(0.,mov+n*.44))-.5;
   outgoingLight+=vec3(.14,.21,.31)*amount.z*(1.-smoothstep(.007,.088,length(beads)))*blot*4.;`:`
   float camo=step(.51,blot*1.52+n*.48);
   outgoingLight*=vec3(.52,.56,.47)+.56*camo+n*.22;
   `}
   if(scorch>.0){
    vec3 bTex=texture2D(burnMap,st*3.8).rgb;
    vec3 bFine=texture2D(burnMap,st*11.5).rgb;
    float bDist=length((q-vec3(.04,1.05,-.02))*vec3(1.85,1.45,1.55));
    float bField=scorch*0.26 + bTex.r*0.42 + bFine.r*0.22 - bDist;
    float sootHalo=smoothstep(-0.22,0.18,bField);
    float blisterEdge=smoothstep(0.02,0.22,bField)*(1.0-smoothstep(0.24,0.52,bField))*bTex.g;
    float charCore=smoothstep(0.18,0.56,bField);
    // Matte soot halo + ragged singed edge
    outgoingLight=mix(outgoingLight,outgoingLight*0.32+vec3(0.032,0.024,0.020)*bFine.b,sootHalo*0.72);
    // Raw blistered crimson-pink tissue / melted collar edge
    vec3 blisterCol=vec3(0.36,0.055,0.042)*(0.7+0.6*bFine.g)+0.28*reflectedLight.directSpecular;
    outgoingLight=mix(outgoingLight,blisterCol,clamp(blisterEdge*0.92,0.0,0.92));
    // Cracked black charred crust with ash flecks & seared specular contrast
    float ashFleck=smoothstep(0.68,0.92,bFine.b);
    vec3 charCol=mix(vec3(0.018,0.011,0.008),vec3(0.16,0.14,0.13),ashFleck*0.55)+vec3(0.06,0.012,0.004)*bTex.r+(0.12+0.35*(1.0-ashFleck))*reflectedLight.directSpecular;
    outgoingLight=mix(outgoingLight,charCol,clamp(charCore*0.96,0.0,0.96));
   }
   if(amount.w>.0)for(int j=0;j<24;j++){
    if(damageP[j].y< -1.)continue;
    vec4 mark=damageP[j];vec3 D=(q-mark.xyz)/mark.w;
    float r=length(D)+.18*(n-.38)+.115*scatter(st*400.);
    float bruise=1.-smoothstep(.32,1.13,r-.17*n+.127*sin(6.*D.y+3.*sin(4.*D.x)));
    vec3 blood=mix(vec3(.055,.002,.003),vec3(.125,.004,.006),n*.55)+.22*reflectedLight.directSpecular;
    outgoingLight=mix(outgoingLight,blood,bruise*.89);
    float slit=r+.06*sin(D.x*9.+n);
    outgoingLight=mix(outgoingLight,vec3(.006,.00003,.00008),1.-smoothstep(.16,.29,slit));

    if(mark.w>.09){
     float tear=length(vec3(D.x,D.y*1.47,D.z))+.1*n+.02*sin(D.x*34.)+.059*scatter(st*300.);
     vec3 tissue=mix(vec3(.026,.0008,.001),vec3(.13,.006,.006),smoothstep(.27,.79,tear)*(.79+.14*sin(D.x*47.+n)));
     outgoingLight=mix(outgoingLight,tissue,1.-smoothstep(.69,.85,tear));
    }
   }
   if(amount.w>.0&&scarShade.x>.005){
    float stain=smoothstep(.06,.78,scarShade.x+.09*n+.14*scatter(st*413.));
    vec3 raised=mix(vec3(.084,.002,.002),vec3(.027,.001,.0006),smoothstep(.45,.97,scarShade.x));
    outgoingLight=mix(outgoingLight,raised*(.76+n*.53)+.33*reflectedLight.directSpecular,stain*.86);
   }
   if(amount.w>.0&&vein>.08){
    float line=smoothstep(.30,.73,vein+.24*n-.081*scatter(st*290.));
    float gloss=.019+.075*pow(max(0.,1.-abs(dot(normal,normalize(vViewPosition)))),3.);
    outgoingLight=mix(outgoingLight,vec3(.11+.092*n,.003,.005)+gloss*reflectedLight.directSpecular*5.,line*.94);
   }
   // v0.27: textured woven-gauze bandage painted on the body surface (no extra meshes / draw calls)
   if(gauze>.02){
    float cover=smoothstep(.05,.42,gauze);
    float wx=restPos.x+restPos.z*.83,wy=restPos.y;
    float warp=smoothstep(.18,.82,.5+.5*sin(wx*560.));
    float weft=smoothstep(.18,.82,.5+.5*sin(wy*560.+1.3));
    float weave=mix(warp,weft,step(.5,fract(wx*89.)));
    float strip=smoothstep(.0,.22,abs(fract(wy*11.5+(restPos.x+restPos.z)*2.2)-.5));
    vec3 gz=mix(vec3(.70,.68,.62),vec3(.91,.89,.83),weave)*(.90+.10*strip);
    gz*=.93+.07*scatter(st*520.);
    // mud / dirt from the clay attribute (crawling, rain, blasts)
    float gd=smoothstep(.02,.85,mudDepth)*(.72+.28*n);
    gz=mix(gz,vec3(.20,.135,.075)*(.7+.6*n),clamp(gd,0.,.88));
    // bleed-through: dark crimson soaking outward through the gauze
    float sk=clamp(gauzeSoak,0.,1.);
    float soak=smoothstep(.04,.62,sk*(.78+.34*gauze)+.10*(weave-.5)*sk);
    vec3 soaked=mix(vec3(.12,.006,.007),vec3(.05,.002,.003),smoothstep(.35,1.,sk));
    gz=mix(gz,soaked*(.85+.3*weave),soak*.94);
    float gg=.05*pow(max(0.,1.-abs(dot(normal,normalize(vViewPosition)))),3.);
    outgoingLight=mix(outgoingLight,gz+gg*reflectedLight.directSpecular*soak*4.,cover);
   }

   #include <opaque_fragment>`)
 };
 return mat
}

// ===== v0.27: textured bandages (per-vertex attributes painted on the body surface) =====
const bandageBytes=n=>new T.Uint8BufferAttribute(new Uint8Array(n),1,true).setUsage(T.DynamicDrawUsage);
function bandageLayer(f){
 if(!f?.skin)return null;
 let g=f.skin.geometry;
 const baseG=f.baseGeo||(f.hero?mainSuit:skinGeo);
 if(g===baseG&&(g===skinGeo||g===soldierGeo||(typeof _cloneSuitGeo!=='undefined'&&g===_cloneSuitGeo))){g=baseG.clone();f.skin.geometry=g}
 const n=g.attributes.position.count;
 if(!f.bandageCov||f.bandageCov.count!==n){f.bandageCov=bandageBytes(n);f.bandageSoak=bandageBytes(n);f._bandageDirty=true}
 if(g.attributes.bandage!==f.bandageCov){g.setAttribute('bandage',f.bandageCov);f._bandageDirty=true}
 if(g.attributes.bandageSoak!==f.bandageSoak){g.setAttribute('bandageSoak',f.bandageSoak);f._bandageDirty=true}
 return f.bandageCov
}
window.bandageLayer=bandageLayer;
// Soldier (Fuse) materials: add the 0.10 runoff vein + textured bandage to every clothing/body material.
function injectSoldierSurface(mat,key){
 if(!mat||mat.userData._surf027)return mat;
 mat.userData._surf027=true;
 const prevCompile=mat.onBeforeCompile,prevKey=mat.customProgramCacheKey;
 mat.customProgramCacheKey=function(){return (prevKey?prevKey.call(this):'')+'|surf027-'+key};
 mat.onBeforeCompile=function(shader,renderer){
  if(prevCompile)prevCompile.call(this,shader,renderer);
  if(!shader.vertexShader.includes('mudDepth'))clayVarying(shader);
  if(shader.vertexShader.includes('varying float vein;'))return;
  shader.vertexShader='attribute float runoff;attribute float bandage;attribute float bandageSoak;varying float vein;varying float gauze;varying float gauzeSoak;varying vec3 restPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nrestPos=position;vein=runoff;gauze=bandage;gauzeSoak=bandageSoak;');
  shader.fragmentShader=`varying float vein;varying float gauze;varying float gauzeSoak;varying vec3 restPos;uniform sampler2D fabric;
   float scatter(vec2 p){return fract(sin(dot(floor(p),vec2(13.312,31.411)))*3123.27);}\n`+shader.fragmentShader.replace('#include <opaque_fragment>',`
   {
   vec3 q=restPos;
   vec2 st=q.xy+q.z*vec2(.73,.11);
   vec3 soil=texture2D(fabric,st*.83).rgb;
   float n=soil.r*2.7;
   if(vein>.08){
    float line=smoothstep(.30,.73,vein+.24*n-.081*scatter(st*290.));
    float gloss=.019+.075*pow(max(0.,1.-abs(dot(normal,normalize(vViewPosition)))),3.);
    outgoingLight=mix(outgoingLight,vec3(.11+.092*n,.003,.005)+gloss*reflectedLight.directSpecular*5.,line*.94);
   }
   // v0.27: textured woven-gauze bandage painted on the body surface (no extra meshes / draw calls)
   if(gauze>.02){
    float cover=smoothstep(.05,.42,gauze);
    float wx=restPos.x+restPos.z*.83,wy=restPos.y;
    float warp=smoothstep(.18,.82,.5+.5*sin(wx*560.));
    float weft=smoothstep(.18,.82,.5+.5*sin(wy*560.+1.3));
    float weave=mix(warp,weft,step(.5,fract(wx*89.)));
    float strip=smoothstep(.0,.22,abs(fract(wy*11.5+(restPos.x+restPos.z)*2.2)-.5));
    vec3 gz=mix(vec3(.70,.68,.62),vec3(.91,.89,.83),weave)*(.90+.10*strip);
    gz*=.93+.07*scatter(st*520.);
    // mud / dirt from the clay attribute (crawling, rain, blasts)
    float gd=smoothstep(.02,.85,mudDepth)*(.72+.28*n);
    gz=mix(gz,vec3(.20,.135,.075)*(.7+.6*n),clamp(gd,0.,.88));
    // bleed-through: dark crimson soaking outward through the gauze
    float sk=clamp(gauzeSoak,0.,1.);
    float soak=smoothstep(.04,.62,sk*(.78+.34*gauze)+.10*(weave-.5)*sk);
    vec3 soaked=mix(vec3(.12,.006,.007),vec3(.05,.002,.003),smoothstep(.35,1.,sk));
    gz=mix(gz,soaked*(.85+.3*weave),soak*.94);
    float gg=.05*pow(max(0.,1.-abs(dot(normal,normalize(vViewPosition)))),3.);
    outgoingLight=mix(outgoingLight,gz+gg*reflectedLight.directSpecular*soak*4.,cover);
   }
   }
   #include <opaque_fragment>`);
 };
 mat.needsUpdate=true;
 return mat
}

let _cloneSuitGeo=null,_cloneCleanSuitMat=null,_heroCollarProto=null,_heroShoeProto=null;
const _cloneMudMats=[null,null,null,null,null];
const _soldierMudMats=[null,null,null,null,null];
// Contact-accurate mud tiers (exact real-world Y meters on both Ethan/clones and Fuse soldiers):
// 0: clean, 1: light boot/ankle splash (<=0.15m), 2: muddy boots/ankles (<=0.22m), 3: crouch/knees (<=0.50m), 4: prone/dead full body (<=1.46m)
const _npcMudCfg=[
 [0.00, 0.00],
 [0.46, 0.15],
 [0.78, 0.22],
 [0.84, 0.50],
 [0.90, 1.46]
];
function npcMudTierFor(level){
 const v=level||0;
 return v>=0.74?4:v>=0.46?3:v>=0.26?2:v>=0.06?1:0;
}
window.npcMudTierFor=npcMudTierFor;
const _npcMudFragChunk=[
 'if(npcMud>0.01){',
 ' float hFade=1.0-smoothstep(npcMudH-0.065,npcMudH+0.035,npcMudPos.y);',
 ' float mudD=npcMud*hFade;',
 ' if(mudD>0.015){',
 '  vec2 mst=npcMudPos.xy+npcMudPos.z*vec2(.73,.11);',
 '  vec3 mSoil=texture2D(npcMudTex,mst*.83).rgb;',
 '  float mn=mSoil.r*2.7;',
 '  float mBlot=texture2D(npcMudTex,mst*.24+vec2(.3)).r;',
 '  float mRipple=texture2D(npcMudTex,mst*3.7).g;',
 '  float mPatch=smoothstep(.025,.40,mudD)*smoothstep(.12,.74,mudD*.78+mn*.43+mBlot*.37+mRipple*.38);',
 '  vec3 mLoam=vec3(.072,.046,.028)*(.51+1.57*mn+.71*mRipple);',
 '  float mSheen=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.7);',
 '  vec3 mWet=(.062*mSheen+.042*pow(clamp(mn+mRipple,.0,1.),4.))*vec3(.74,.87,.99);',
 '  vec3 mCoat=mLoam+mWet+.83*reflectedLight.directSpecular+.067*outgoingLight;',
 '  outgoingLight=mix(outgoingLight,mCoat,mPatch);',
 ' }',
 '}',
 '#include <opaque_fragment>'
].join('\n');
function _injectNpcMudShader(mat,cacheKey,mudLevel,mudH){
 mat.userData.npcMud={value:mudLevel};
 mat.userData.npcMudH={value:mudH};
 mat.userData.npcMudTex={value:tex('Ground048')};
 mat.customProgramCacheKey=()=>cacheKey;
 const prevCompile=mat.onBeforeCompile;
 mat.onBeforeCompile=shader=>{
  if(prevCompile)prevCompile(shader);
  shader.uniforms.npcMud=mat.userData.npcMud;
  shader.uniforms.npcMudH=mat.userData.npcMudH;
  shader.uniforms.npcMudTex=mat.userData.npcMudTex;
  if(!shader.vertexShader.includes('varying vec3 npcMudPos;')){
   shader.vertexShader='varying vec3 npcMudPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nnpcMudPos=position;');
  }
  shader.fragmentShader='varying vec3 npcMudPos;uniform float npcMud;uniform float npcMudH;uniform sampler2D npcMudTex;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',_npcMudFragChunk);
 };
 return mat;
}
function getCloneMudMat(tier){
 const t=clamp(tier|0,0,4);
 if(t===0){
  if(!_cloneCleanSuitMat)_cloneCleanSuitMat=fleshMaterial(true);
  return _cloneCleanSuitMat;
 }
 if(!_cloneMudMats[t]){
  const m=fleshMaterial(true);
  const [lvl,hLim]=_npcMudCfg[t];
  _injectNpcMudShader(m,'clone-mud-v22-t'+t,lvl,hLim);
  _cloneMudMats[t]=m;
 }
 return _cloneMudMats[t];
}
function getSoldierMudMats(tier){
 const t=clamp(tier|0,0,4);
 if(!_soldierMudMats[t]){
  const mats=soldierMaterials();
  mats.forEach((m,i)=>injectSoldierSurface(m,'t'+t+'g'+i));
  if(t>0){
   const [lvl,hLim]=_npcMudCfg[t];
   const gNames=soldierRigData.groups.map(g=>g.name);
   for(let i=0;i<mats.length;i++){
    const gName=gNames[i];
    if(gName==='Eyewear')continue;
    // Standing/walking (t<=2, hLim<=0.22) and crouching (t===3, hLim<=0.50) ONLY touch Shoes & Bottom!
    if(t<=3&&gName!=='Shoes'&&gName!=='Bottom')continue;
    _injectNpcMudShader(mats[i],'fuse-mud-v22-'+gName+'-t'+t,lvl,hLim);
   }
  }
  _soldierMudMats[t]=mats;
 }
 return _soldierMudMats[t];
}
function applyNpcMudTier(a,f,tier){
 if(!f||!f.skin)return;
 const t=clamp(tier|0,0,4);
 if(f._mudTier===t)return;
 f._mudTier=t;
 if(f.isClone)f.skin.material=getCloneMudMat(t);
 else if(f.isFuse)f.skin.material=getSoldierMudMats(t);
}
window.applyNpcMudTier=applyNpcMudTier;
function person(hero,kind='soldier',isClone=false){
 const root=new T.Group(),r=rest.map(c=>{let b=hero?new T.Object3D():new T.Bone();b.position.copy(c);root.add(b);return b});
 if(!skinGeo)skinGeo=makeSuit();
 if(hero&&!mainSuit)mainSuit=makeSuit(mh);
 if(hero&&!isClone&&prefs.ethanModel==='ishimura'&&window._ishimuraData&&typeof buildIshimuraHero==='function'){
  const ishi=buildIshimuraHero(root,r,isClone);
  if(ishi){
   const gun=rifle(root,true),shadow=decal(root,0,.042,0,1.12,.91,0x000000,.85);
   const f={root,r,skin:ishi.skin,head:ishi.head,hero:true,isFuse:false,isClone:false,isIshimura:true,driverTable:ishi.driverTable,ishimuraMeshes:ishi.ishimuraMeshes,ishimuraGeos:ishi.ishimuraGeos,ishimuraVars:ishi.ishimuraVars,baseGeo:ishi.baseGeo,arm:ishi.arm,gun,shadow,collar:null,kit:null,step:0,bend:0,walk:0,lean:0,fold:0,damp:0,armed:1,sharedSuit:false};
   if(typeof attachFluidOverlays==='function')attachFluidOverlays(f);
   if(typeof buildInternalSkeleton==='function')buildInternalSkeleton(f);
   return f;
  }
 }
 if(!skinGeo)skinGeo=makeSuit();
 if(hero&&!mainSuit)mainSuit=makeSuit(mh);
 const isFuse=!hero&&typeof soldierRigData!=='undefined';
 if(isFuse&&!soldierGeo)soldierGeo=makeSoldierSuit();
 // v0.22 hotfix: clones get their own clean copy of Ethan's suit geometry so Ethan's mud (clay),
 // blood runoff and scars never appear on newly spawned clones.
 if(hero&&isClone&&mainSuit){
  if(!_cloneSuitGeo||_cloneSuitGeo.attributes.position.count!==mainSuit.attributes.position.count){
   _cloneSuitGeo=mainSuit.clone();
   for(const nm of ['clay','scar','runoff']){const at=_cloneSuitGeo.attributes[nm];if(at){at.array.fill(0);at.needsUpdate=true}}
  }
 }
 const baseGeo=hero?(isClone&&_cloneSuitGeo?_cloneSuitGeo:mainSuit):(isFuse?soldierGeo:skinGeo);
 let suitMat;
 if(isFuse)suitMat=getSoldierMudMats(0);
 else if(hero&&isClone){if(!_cloneCleanSuitMat)_cloneCleanSuitMat=fleshMaterial(true);suitMat=_cloneCleanSuitMat;}
 else suitMat=fleshMaterial(hero);
 const skin=new T.SkinnedMesh(baseGeo,suitMat);skin.frustumCulled=false;root.add(skin);
 if(!hero){root.updateMatrixWorld(true);skin.bind(new T.Skeleton(r));skin.normalizeSkinWeights()}
 const head=group(r[4],0,.027,-.013),gun=hero?rifle(root,true):patrolWeapon(root,kind);
 const shadow=decal(root,0,.042,0,1.12,.91,0x000000,.85);
 let collar=group(r[3]),kit;
 if(hero){
  face(head,isClone);
  if(_heroCollarProto){
   for(const part of _heroCollarProto)collar.add(new T.Mesh(part.geo,part.mat));
  }else{
   curveBody(collar,0x080809,[[-.033,.087],[-.016,.074],[.006,.072],[.033,.069],[.04,.071],[.051,.069],[.055,.065],[.062,.065]],.935,98);
   for(let i=0;i<4;i++)oval(collar,0x0c0d10,0,.008+i*.011,0,.072,.009,.067,-.12+i*.07,0,.085*cos(i*4),76);
   combine(collar);
   {
    const neckGeo=new T.SphereGeometry(1,22,16);
    neckGeo.scale(.061,.072,.063);
    neckGeo.translate(0,.076,-.006);
    const neckMat=typeof getEthanNeckMaterial==='function'?getEthanNeckMaterial():new T.MeshStandardMaterial({color:0xdab5ac,roughness:.64});
    const neckMesh=new T.Mesh(neckGeo,neckMat);
    neckMesh.name='ethan_neck_skin';
    collar.add(neckMesh);
   }
   _heroCollarProto=collar.children.filter(c=>c.isMesh).map(c=>({geo:c.geometry,mat:c.material}));
  }
 }else if(!isFuse){
  oval(head,0x302a25,0,-.013,0,.1,.132,.11);oval(head,0x8e735a,0,.003,-.084,.089,.033,.026);
  oval(head,0x292f28,0,.063,.002,.131,.098,.147);
  oval(head,0x191919,0,.007,-.103,.086,.023,.02);combine(head);
  kit=group(r[2]);
  oval(kit,0x272d24,0,.022,.005,.185,.177,.152);
  for(let k=-1;k<=1;k++)cube(kit,0x565746,.092*k,-.012,-.151,.081,.099,.063,.08);
  for(let s of [-1,1])cube(kit,0x373a30,.113*s,.116,-.097,.047,.165,.062,.51,0,-.08*s);
  oval(kit,0x3e4033,0,.034,.149,.143,.184,.078);
  combine(kit);
 }
 if(hero||!isFuse)for(let j of [7,13]){
  const shoe=group(r[j]),c=hero?0x080a0e:0x151613;
  if(hero&&_heroShoeProto){
   for(const part of _heroShoeProto)shoe.add(new T.Mesh(part.geo,part.mat));
  }else{
   oval(shoe,c,0,-.038,-.116,.054,.034,.071,-.07,0,0,hero?65:14);
   oval(shoe,0x101214,0,-.061,-.065,.054,.014,.128,-.01,0,0,16);
   oval(shoe,c,0,-.034,.018,.039,.037,.048,0,0,0,65);
   combine(shoe);
   if(hero&&!_heroShoeProto)_heroShoeProto=shoe.children.filter(c=>c.isMesh).map(c=>({geo:c.geometry,mat:c.material}));
  }
 }
 const f={root,r,skin,head,hero,isFuse,isClone:!!isClone,baseGeo,gun,shadow,collar,kit,step:0,bend:0,walk:0,lean:0,fold:0,damp:0,armed:1,sharedSuit:!!(hero&&isClone)};
 if(hero){buildArmature(f);if(!isClone&&typeof attachFluidOverlays==='function')attachFluidOverlays(f)}
 if(!isClone&&typeof buildInternalSkeleton==='function')buildInternalSkeleton(f);
 if(isClone)root.traverse(o=>{if(o.isMesh)o.castShadow=false});
 return f
}
function prewarmCloneMaterials(){
 if(!_cloneCleanSuitMat)_cloneCleanSuitMat=fleshMaterial(true);
}
function suitCondition(a,f){
 if(f.hero&&typeof updateFluidOverlays==='function')updateFluidOverlays(a,f);
 if(f.sharedSuit||f.isClone){
  // Keep clones permanently on shared suit material to prevent WebGL shader/material churn!
  return;
 }
 if(a.holes?.length&&!prefs.less)streamLayer(a,f);
 if(typeof bandageLayer==='function')bandageLayer(f);
 if(typeof syncTexturedBandages==='function')syncTexturedBandages(a,f);
 const mat0=Array.isArray(f.skin.material)?f.skin.material[0]:f.skin.material;
 const U=mat0?.userData?.vars;
 if(!U)return;
 U.scorch.value=min(6,a.burns||0);
 U.amount.value.set(a.dirt||0,a.smeared||0,.25+(a.wet||12)*.0075,!prefs.less&&a.holes?.length?1:0);
 U.mov.value=now*.48;
 if(f.hero&&!f.isIshimura)f.skin.material.reflectivity=.128+(a.wet||0)*.00128;
 if(f.isIshimura&&f.ishimuraMeshes?.body?.material)f.ishimuraMeshes.body.material.roughness=clamp(1.0-(a.wet||0)*.0035,0.58,1.0);
 const _bodyHoles=(a.holes||[]).filter(h=>h&&!h.edge&&!h.face&&!h.uv&&!h.headHit&&h.bone!==4);
 for(let j=0;j<24;j++){
  const h=_bodyHoles[j];U.drain.value[j]=clamp((now-(h?.time??-10))*.44);if(h)U.damageP.value[j].set(h.x,h.y,h.z,h.r);else U.damageP.value[j].set(0,-2,0,.001)
 }
}

function applyStanceAndGaitFixes(a,f){
 if(!f||!f.r||!a||a.hp<=0||a.dead||a.captive||f.rag)return;
 if(a._rpManual)return;
 const r=f.r;
 const flat=f.fold||0, low=f.bend||0, walk=f.walk||0;
 const moving=walk>0.08||!!a.striding;
 const savedHands=[r[10].position.clone(),r[16].position.clone()];
 const savedFeet=[r[7].position.clone(),r[13].position.clone()];
 let trunkChanged=false;
 // Half-sideways tactical walk: pelvis and torso yaw ~24 deg, head counter-rotates to look forward.
 if(flat<0.35 && moving && (a.stance===0 || a.stance===1)){
  const side=0.42*clamp(walk,0.15,1);
  r[0].rotateY(side);
  r[1].rotateY(-side*0.28);
  r[2].rotateY(-side*0.34);
  r[4].rotateY(-side*0.42);
  trunkChanged=true;
 }
 // One-knee tactical crouch: shift pelvis, propagate full trunk FK, solve legs & arms via IK.
 if(low>0.45 && flat<0.35 && a.stance===1){
  const k=clamp((low-0.45)/0.55,0,1);
  const pel=r[0].position;
  pel.y=mix(pel.y,0.50,k);
  pel.z=mix(pel.z,-0.02,k);
  pel.x=mix(pel.x,-0.015,k);
  r[0].rotateY(0.18*k);
  r[0].rotateX(0.10*k);
  r[1].rotateX(0.08*k);
  r[2].rotateX(0.06*k);
  r[4].rotateX(-0.06*k);
  syncTrunkFK(r);
  const ph=a.step||0;
  const swing=moving?sin(ph)*0.10*walk:0;
  // Right leg (5..7) planted forward, knee ~90 deg; Left leg (11..13) kneeling behind.
  follow(r,5,0);
  const footR=r[7].position.clone().lerp(V(-0.14,0.075,-0.30+swing),k);
  bend(r,5,footR,V(-0.22,0.18,-1));
  r[7].quaternion.copy(rotation(0.02,0.04,0));
  follow(r,11,0);
  const footL=r[13].position.clone().lerp(V(0.15,0.085,0.46-swing*0.6),k);
  bend(r,11,footL,V(0.24,-0.35,-0.85));
  r[13].quaternion.copy(rotation(-1.15,0.05,0));
  // Re-anchor shoulders to lowered chest and keep hands on weapon/guard via IK
  for(let side=0;side<2;side++){
   const s=side?1:-1,h=side?14:8;
   follow(r,h,2);
   bend(r,h,savedHands[side],V(s*0.85,-0.85,0.3));
  }
  trunkChanged=false;
 }
 // Prone: legs extended back, not frog-splayed. Crawl uses cross-body pull/push via IK.
 if(flat>0.35 && a.stance===2){
  const k=clamp((flat-0.35)/0.65,0,1);
  const phase=(f._crawlDist||0)*(TAU/0.62);
  const crawl=moving?clamp(walk,0,1):0;
  r[0].position.y=mix(r[0].position.y,0.20,k);
  r[0].rotateZ(sin(phase)*0.10*crawl*k);
  r[0].rotateY(sin(phase)*0.12*crawl*k);
  r[1].rotateY(-sin(phase)*0.10*crawl*k);
  r[2].rotateY(-sin(phase)*0.16*crawl*k);
  r[4].rotateX(-0.18*k);
  syncTrunkFK(r);
  for(let side=0;side<2;side++){
   const s=side?1:-1, i=side?11:5;
   follow(r,i,0);
   const legPh=phase+(side?PI:0);
   const push=sin(legPh);
   const recover=max(0,cos(legPh));
   const footTarget=r[i+2].position.clone().lerp(V(s*(0.12+crawl*0.02*recover),0.075,0.78-crawl*0.22*push),k);
   bend(r,i,footTarget,V(s*(0.85+0.15*recover),0.22,-0.25));
   r[i+2].quaternion.copy(rotation(-0.15-crawl*0.25*max(0,-push), s*0.08, 0));
  }
  for(let side=0;side<2;side++){
   const s=side?1:-1, h=side?14:8;
   follow(r,h,2);
   const armPh=phase+(side?0:PI);
   const reach=sin(armPh);
   const lift=max(0,cos(armPh));
   const handGoal=r[h+2].position.clone().lerp(V(s*(0.20+0.03*crawl), 0.10+crawl*0.05*lift, -0.42-crawl*0.16*reach),k*(crawl>0.05?1:0.85));
   bend(r,h,handGoal,V(s*0.92,0.22,0.28));
  }
  trunkChanged=false;
 }
 if(trunkChanged){
  syncTrunkFK(r);
  for(let side=0;side<2;side++){
   const s=side?1:-1,i=side?11:5,h=side?14:8;
   follow(r,i,0);
   bend(r,i,savedFeet[side],V(s*(0.14+0.4*low),0.02,-1));
   follow(r,h,2);
   bend(r,h,savedHands[side],V(s*0.85,-0.85,0.3));
  }
 }
}

function animate(a,f){
 const {root,hero,r,gun,head}=f;applyLoss(f,a.loss);
 let stand=hero?a.stance:(a.stance!=null?a.stance:(a.hold>now&&a.alert>0?1:0)),dead=a.hp<=0,phase=a.step;
 const smooth=clamp(1-Math.exp(-max(dt,.001)*12));
 f.walk=mix(f.walk,a.striding||0,smooth);
 f.bend=mix(f.bend,stand===1?1:0,smooth);
 f.fold=mix(f.fold,stand===2?1:0,smooth);
 let faceYaw=hero?(a.flee?a.autoYaw:(a.facing??a.yaw)):a.yaw;
 const stride=!dead&&(!f.isClone||(typeof p!=='undefined'&&p&&dist(a,p)<20))&&a.stance!==2&&!(a.vault>0)&&!f.gait?.air&&(hero||a.stance===0)?(f.gait||prepareStep(a,f)):null;
 const hurt=a.pain||0,fear=a.fear||0;
 const mood=a===p?expression():0,shrink=mood===4||mood===6,stress=mood===5;
 f.sob=mix(f.sob||0,shrink?1:0,smooth*.49);
 const hitch=f.sob*(.5+.5*sin(now*7+sin(now*3)));

 let push=clamp(a.swing/(a.duration||.55)),strike=sin(PI*push)**3,windup=sin(push*TAU)*.15;
 let low=f.bend,flat=f.fold,walk=f.walk,leg=sin(phase)*walk,guard=hero?a.hands:a.close;
 if(stride){leg=stride.twist;walk=stride.active}
 const breathe=(stride?sin(stride.breath):sin(now*(1.88+fear*.035+hurt*.013)+a.x*.37))*(.008+fear*.00019),shaking=hero?sin(now*29)*(a.panic*.00023+a.cold*.00005):0;
 const vaulting=hero?sin(PI*clamp((a.vault||0)/.63)):0;
 const sprint=hero&&a.running?(stride?.active??1):0;
 f.rush=mix(f.rush||0,sprint,smooth*.6);
 f.treat=mix(f.treat||0,hero&&(a.press>0||a.healing>0)?1:0,smooth*.51);
 const recoil=clamp((a.flinch||0)/.42),impact=sin(PI*recoil**2);
 const pull=impact*(a.lastRegion===2?-.21:a.lastRegion===0?.34:.145);
 const flail=impact*clamp((a.impulseX||0)*cos(faceYaw)+(a.impulseZ||0)*sin(faceYaw),-1,1);
 let shudder=a.flinch||0;
 const footStrike=a.attack==='kick'&&guard?strike:0,grapple=pairPose(a);
 const bisected=!!(a.loss&bodyBits);
 let pelvis=.858-.075*footStrike-.11*grapple-.045*vaulting-.083*f.treat-.098*impact*(a.lastRegion===4?1:0)-.028*f.sob-.283*low-(bisected?.715:.686)*flat+.31*breathe+(stride?stride.bob:-.039*abs(leg));
 let lean=-.102+.46*footStrike+(hero?-.09:-.39)*grapple+pull-.31*vaulting-.145*f.rush-.3*f.treat-.115*f.sob-.042*hitch-.48*low-1.42*flat-.079*walk+.26*shudder-.17*strike-.0017*hurt-.0014*fear;
 // Coiling precedes an attack. Weight moves forward on impact and settles
 // after the hands recover. A second, delayed wave travels up the back.
 const prep=push>.51?sin(PI*(push-.51)/.49):0;
 const recoilLag=push<.5?sin(2*PI*push):0;
 if(stride){
  lean+=.082*prep-.047*recoilLag-stride.lean+.043*stride.lag;
  pelvis-=.047*prep+.022*recoilLag
 }
 const _worldBaseY=a.climb?a.climb.worldY:(a.under?SEWER_Y:0)+a.y;
 root.position.set(a.x,_worldBaseY+(a.sole||0),a.z);root.rotation.set(0,-faceYaw,0);
 const S=hero?1:1.074;root.scale.setScalar(S);
 f.shadow.position.y=((a.under?.015:a.y>0?.013:insideRoom(a.x,a.z)?.074:bedY(a.x,a.z)+.018)-(a.sole||0))/S;
 f.shadow.scale.y=1+flat*.86;
 const fall=hero&&a.dodge>0?a.dodgeDir*sin(a.dodge*PI/.38)*.36:0;
 const sway=(stride?-stride.bank-.34*stride.tilt:0)-flail*.138-(a.injury?.[4]||0)*.118*max(leg,0)-fall+shaking;
 // v0.22: Sideways/strafe walk & run lower-body rotation with upper-body counter-rotation (all actors: Ethan, clones & soldiers)
 const mvx=stride?(stride.velocity?.x||0):(a.vx||0),mvz=stride?(stride.velocity?.z||0):(a.vz||0);
 const mSpd=hypot(mvx,mvz);
 let targetStrafeTwist=0;
 if(!dead&&flat<0.25&&mSpd>0.25){
  const moveYaw=atan2(mvx,-mvz);
  let rel=turn(moveYaw-faceYaw);
  if(abs(rel)>PI*0.62)rel=turn(rel+PI);
  targetStrafeTwist=clamp(rel,-0.88,0.88)*clamp((mSpd-0.25)/1.1,0,1);
 }
 f._strafeTwist=mix(f._strafeTwist||0,targetStrafeTwist,smooth*0.72);
 const stTw=f._strafeTwist||0;
 anchor(r[0],V(stride?stride.hip+.031*prep-.024*strike:.023*leg,pelvis,low*.127+.18*flat+(stride ? .053*prep-.082*strike-.123*stride.lean : 0)),rotation(lean*.22-.95*flat,stTw+leg*.105+.117*prep-.24*strike,sway*.4+(stride?.tilt||0)));
 if(stride)positionHips(f,a,faceYaw);
 // v0.24 hotfix: True signed distance-synced alternating cross-body crawl (forward & backward, zero sliding!)
 if(flat>.3){
  const dcx=f._lastCrawlPos?(a.x-f._lastCrawlPos.x):0;
  const dcz=f._lastCrawlPos?(a.z-f._lastCrawlPos.z):0;
  const dCrawl=hypot(dcx,dcz);
  const fwdDot=dcx*sin(faceYaw)-dcz*cos(faceYaw);
  const cSign=fwdDot<-0.0005?-1:1;
  f._lastCrawlPos={x:a.x,z:a.z};
  f._crawlDist=(f._crawlDist||0)+cSign*min(0.45,dCrawl);
 }else{f._lastCrawlPos={x:a.x,z:a.z};}
 const crawlPhase=(f._crawlDist||0)*(TAU/0.58);
 const crawlMoving=flat>0.35&&walk>0.08&&!a.aim;
 const oneArmCrawl=flat>.3&&goneArms(a)>0&&goneArms(a)<3;
 if(!dead&&hero&&(a.loss||flat>.3)){
  if(flat>.3){
   const pull=walk*flat;
   const surge=oneArmCrawl?sin(crawlPhase):sin(crawlPhase*2);
   const sideShift=oneArmCrawl?loneHand(a)*(.042*cos(crawlPhase)):(.036*sin(crawlPhase));
   r[0].position.x+=pull*sideShift;
   r[0].position.y+=pull*(.024+.012*oneArmCrawl)*max(0,surge);
   r[0].position.z+=pull*(.074+.028*oneArmCrawl)*cos(oneArmCrawl?crawlPhase:crawlPhase*2);
   r[0].rotateY(pull*(oneArmCrawl?.17*loneHand(a)*sin(crawlPhase):.135*sin(crawlPhase)));
   r[0].rotateZ(pull*(.075*sin(crawlPhase)));
   if(bisected)r[0].position.y=max(.145,r[0].position.y-.018*flat);
   lean+=.15*flat+.082*pull*cos(oneArmCrawl?crawlPhase:crawlPhase*2)
  }else if(goneArms(a))lean-=.107*(1-flat)
 }
 follow(r,1,0,rotation(lean*.66-.48*flat,-stTw*.38-.042*leg,sway*.84));
 follow(r,2,1,rotation(lean+breathe+windup,-stTw*.56+.17*(1-flat)-.126*(stride?stride.lag:leg)-.54*strike+.16*prep+(stride?.turn||0)*.021,sway));
 follow(r,3,2,rotation(lean*.53+shaking-.04*hitch,.13,sway));
 follow(r,4,3);
 let look=hero?turn(a.yaw-faceYaw):0;
 let scan=hero?(stress?.43*sin(now*5.2):abs(look)<1.9?-look*.48*clamp((1.9-abs(look))*2.2):0):a.pause>0?.66*sin(now*1.42):0;
 let jitter=fear*.0013*sin(now*3.1)+shaking;
 let nod=hero?(a.pitch*.28-.0021*hurt+.04*shudder+.62*pull-.15*f.treat):0;
 const crawlLook=flat>.3?(.21+.06*walk)*flat:0;
 r[4].quaternion.copy(rotation(nod+crawlLook-.05*flat+.05*sin(now*1.6)*walk+breathe,scan+jitter-(stride?.turn||0)*.042,sway*.52+.039*sin(now*1.23)));
 if(hero)emote(a,f);
 if(hero&&!dead&&goneArms(a)&&!a.aim){
  const s=goneArms(a)===1?-1:1;
  r[2].rotateZ(.095*s);r[4].rotateZ(-.14*s);
  r[4].rotateX(-.099*(1+sin(now*1.9)))
 }
 const action=hero?actionFrame(a):null;
 const _heroPreview=hero&&!!a._labReloadPreview&&(a.rBlend||0)>0.005;
 const _npcReload=((!hero||f.isClone||_heroPreview)&&!dead&&typeof WW2Weapons!=='undefined')?WW2Weapons.applyWeaponReloadAnim(a,a.mountedMg&&a._mgRig?.weapon?a._mgRig.weapon:gun):null;
 let load=hero?(_heroPreview?(_npcReload?_npcReload.blend:0):action.focus):(_npcReload?_npcReload.blend:0),sight=hero?(a.aim||a.trigger>.03)&&!_heroPreview:(a.watch>.58&&a.alert>0&&!a.rActive);
 f.armed=mix(f.armed,sight?1:0,smooth);
 let lift=hero?a.pitch*.56:p.duty?.id===a.uid?atan2(-1.28,max(.8,dist(p,a))):a.see?atan2(eye().y-a.y-1.45,max(1,dist(p,a)))*f.armed:0;
 gun.rotation.set((-.32-.33*f.rush-.19*f.treat+.29*f.armed)+lift+load*.34+strike*.43+(a.kick||0)*.18,.54-.48*f.armed+load*.5-strike*.91,.06-load*.68+shaking);
 gun.position.copy(r[2].position).add(V(.072,.056+.058*f.armed+leg*.021-load*.055+breathe,-.256-.25*strike-flat*.22));
 if(flat>.35){
  if(crawlMoving){
   // Sling rifle cleanly along upper back during active crawl so both arms pull naturally without intersecting torso/rifle
   gun.position.copy(r[2].position).add(V(0.05,0.145,0.11));
   gun.rotation.set(-1.38,0.18,0.34);
  }else{
   // Stationary prone / aiming: rest rifle forward clear of chest
   gun.position.copy(r[2].position).add(V(0.055,0.04,-0.36));
   gun.rotation.set(clamp(lift,-0.35,0.45),0.14*(1-f.armed),0);
  }
 }
 const _heroAnim=hero&&load>0&&!guard&&!dead?(_heroPreview?_npcReload:(typeof WW2Weapons!=='undefined'?WW2Weapons.applyWeaponReloadAnim(a,gun,{stage:action.s,u:action.t,blend:action.focus}):null)):null;
 if(hero&&load>0&&!guard){
  const carry=r[2].position.clone().add(V(.092-flat*.05,.082+.013*leg-flat*.04,-.268-flat*.10));
  if(flat>.4)carry.y=.265;
  gun.position.lerp(carry,load);
  gun.quaternion.slerp(flat>.4?rotation(.04,.12,.06):rotation(.12,.32,.24),load);
  if(_heroAnim){
   gun.position.add(_heroAnim.gunPosOff);
   gun.rotation.x+=_heroAnim.gunRotOff.x;
   gun.rotation.y+=_heroAnim.gunRotOff.y;
   gun.rotation.z+=_heroAnim.gunRotOff.z;
   r[0].position.add(_heroAnim.pelvisShift);
   r[2].rotateY(_heroAnim.torsoTwist);
   r[4].rotateX(_heroAnim.headPitch);
   syncTrunkFK(r);
  }else{
   r[4].rotateX(-.28*load);
  }
 }
 if((!hero||f.isClone)&&_npcReload&&!guard&&!a.mountedMg){
  gun.position.add(_npcReload.gunPosOff);
  gun.rotation.x+=_npcReload.gunRotOff.x;
  gun.rotation.y+=_npcReload.gunRotOff.y;
  gun.rotation.z+=_npcReload.gunRotOff.z;
  r[0].position.add(_npcReload.pelvisShift);
  r[2].rotateY(_npcReload.torsoTwist);
  r[4].rotateX(-0.18*_npcReload.blend);
  syncTrunkFK(r);
 }
 if(stride){
  const loose=(1-load)*(a.aim?.19:1);
  gun.rotation.y+=loose*(-.068*stride.lag-.031*stride.turn+.22*prep);
  gun.rotation.z+=loose*(.35*stride.tilt-.05*stride.lag);
  gun.position.y+=loose*(stride.impact*.72+.028*stride.load+0.022*f.rush*abs(stride.twist));
  gun.position.x+=loose*(-0.026*stride.lag-0.018*(stride.forearmLag||0));
  gun.position.z+=loose*(.066*prep+.047*stride.lean);
  gun.rotation.x+=loose*(-.09*stride.lean+.27*stride.impact)
 }
 const workingHand=hero?(_heroPreview&&_npcReload&&_npcReload.handTargetLocal?Object.assign(_npcReload.handTargetLocal.clone(),{side:_npcReload.workingSide,gripPose:_npcReload.gripPose,gripObjLocal:_npcReload.gripObjLocal,animOut:_npcReload}):positionAction(a,gun,action)):null;
 gun.visible=!guard&&!dead&&!a.mountedMg&&f.treat<.4&&!goneArms(a);
 for(let side=0;side<2;side++){
  const s=side?1:-1,i=side?11:5,h=i+3,step=s*cos(phase)*walk;
  follow(r,i,0);
  let heel=max(0,step)*(.118-.04*low)+.008;
  const crawlLegPh=crawlPhase+(s<0?0:PI);
  const crawlLegPush=sin(crawlLegPh)*walk,crawlLegLift=max(0,cos(crawlLegPh))*walk;
  let boot=V(s*(.122+.036*flat-.027*low),.073+heel,-.25*leg*s+.107*s*low);
  // Active crawl push for any intact leg: knee flares outward, foot plants & pushes back, toes aligned naturally
  // Cross-body push-off: knee draws out laterally during recovery, foot/toes plant firmly above floor & push pelvis forward!
  const cStance=max(0,-crawlLegPush);
  boot.lerp(V(s*(.19+.115*crawlLegLift),.092+.068*crawlLegLift,.80-.26*crawlLegPush+.04*cStance),flat);
  boot.x+=s*leg*(a.strafe||0)*.19;
  boot.z=boot.z*(1-flat)*((a.forward??1)+.14*f.rush)+boot.z*flat;
  boot.y+=.045*f.rush*max(0,step);
  boot.lerp(V(.163*s,s>0?.51:.31,s>0?-.265:.26),vaulting);
  if(stride){
   const b=stride.feet[side];
   boot.copy(footLocal(b,a,faceYaw));
   if(!vaulting&&!footStrike)boot.y=clamp(boot.y,-.24,low>.3?.30:.46);
   if(s>0&&footStrike)boot.lerp(V(.13,.94,-.83),footStrike);
   bend(r,i,boot,V(s*(.115+.42*low),.01,-1));
   r[i+2].quaternion.copy(rotation(b.angle,turn(faceYaw-b.yaw),0))
  }else{
   // hotfix: prone crawl knees flare OUTWARD/up (never down through the floor), so the knee stays visibly bent
   bend(r,i,boot,V(s*(.14+.52*low+.95*flat),.22*flat-.0,-1+.72*flat));
   r[i+2].quaternion.copy(rotation(-.53*max(0,step)-.68*flat,-s*.091,0))
  }
  if(hero&&!dead&&(goneLegs(a)&(4<<side))){
   // Leg stump actively rocks forward & pushes against the ground during crawl
   const stumpPh=crawlPhase+(s<0?0:PI);
   const stumpPush=sin(stumpPh)*walk,stumpLift=max(0,cos(stumpPh))*walk;
   const knee=V(s*.127,-.32,-.214-.087*walk*sin(phase*2));
   knee.lerp(V(s*(.17+.065*stumpLift),-.095-.055*max(0,-stumpPush)+.048*stumpLift,.35-.14*stumpPush),flat);
   r[i+1].position.copy(r[i].position).addScaledVector(knee.normalize(),boneScale(i,i+1));
   aimLimb(r,i,i+1);r[i+1].quaternion.copy(r[i].quaternion);follow(r,i+2,i+1)
  }
  follow(r,h,2);
  const _gVec=(!a.mountedMg&&gun.userData)?(s<0?gun.userData.gripL:gun.userData.gripR):null;
  let grip=a.mountedMg&&!dead
   ? V(s*0.085, (a.mgPos?.y!=null?a.mgPos.y-(a.y||0)-0.06:1.10), -0.50)
   : (_gVec?_gVec.clone():V(s<0?-.023:.012,-.048,s<0?-.207:.074)).applyQuaternion(gun.quaternion).add(gun.position);
  if(!a.mountedMg&&!_gVec)grip.y+=.018;
  if((!hero||f.isClone)&&_npcReload&&_npcReload.handTargetLocal&&s===_npcReload.workingSide){
   if(a.mountedMg&&a._mgRig?.weapon){
    a._mgRig.weapon.updateWorldMatrix(true,false);
    const _wt=_npcReload.handTargetLocal.clone().applyMatrix4(a._mgRig.weapon.matrixWorld);
    root.updateMatrixWorld(true);
    grip.lerp(root.worldToLocal(_wt),_npcReload.blend);
   }else if(!a.mountedMg){
    const _lt=_npcReload.handTargetLocal.clone().applyQuaternion(gun.quaternion).add(gun.position);
    grip.lerp(_lt,_npcReload.blend);
   }
  }
  if(guard){
   const fighting=strike>0.04||prep>0.04||!!a.knife;
   if(fighting){
    // Proper melee/knife guard: fists forward, elbows tucked, never drooping
    grip.copy(r[2].position).add(V(s*(.155+.04*prep),.04+.03*s+.04*prep-.03*recoilLag,-.24-(s===loneHand(a)?strike*.34-.10*prep:0)));
   }else{
    // v0.22: Full-skeleton active contralateral arm swing in walk & run (shoulder leads -> forearm lags -> hand follows!)
    const armSw=stride?(-s*stride.lag):(-s*sin(phase)*walk);
    const foreSw=stride?(-s*(stride.forearmLag||stride.lag)):armSw;
    const ampZ=(0.24+0.26*f.rush)*walk;
    const ampY=(0.055+0.14*f.rush)*walk;
    grip.copy(r[0].position).add(V(s*(0.225+0.025*walk-0.03*max(0,armSw)*f.rush),-0.03+ampY*max(0,foreSw)+0.06*f.rush,-0.04-ampZ*foreSw));
   }
  }
  if(hero&&!a.aim&&!a.reload&&!a.swing&&s<0){
   const wipe=f.sob*clamp(1.7*sin(now*1.65)-.59);
   grip.lerp(r[4].position.clone().add(V(-.06,.002,-.13)),wipe);
   if(a.sinceHit>.5)grip.lerp(r[1].position.clone().add(V(-.032,0,-.147)),clamp((a.sinceHit-.5)*.8))
  }
  if(f.treat>.01){
   // Press wound with right/dominant hand (or left if right missing); keep other arm natural
   const activeSide=(goneArms(a)&2)?-1:1;
   if(s===activeSide){
    const wBone=a.lastRegion===0?4:(a.lastRegion===2?1:2);
    const wOff=a.lastRegion===0?V(.055*s,-.015,-.105):V(.025*s,-.02+.01*sin(now*5),-.145);
    grip.lerp(r[wBone].position.clone().add(wOff),f.treat);
   }
  }
  if(vaulting>.01&&s<0)grip.lerp(r[2].position.clone().add(V(-.2,-.33,-.267)),vaulting);
  if(!hero&&a.throwTime>0&&s>0){
   const wind=clamp(a.throwTime/.94);
   grip.lerp(r[2].position.clone().add(V(.213,.395,wind*.87-.77)),sin(PI*wind))
  }
  if(!hero&&a.throwPlan&&s<0)grip.copy(r[2].position).add(V(-.2,.01,-.32));
  if(!hero&&p.captive?.id===a.uid&&p.captive.phase==='carry')grip.copy(r[2].position).add(V(s*.296,.34,-.16));
  if(!hero&&a.pause>0&&s<0)grip.lerp(r[4].position.clone().add(V(-.095,-.036,-.02)),clamp(sin(now*.99+a.z)*2));
  if(flat>.3){
   // Opposite forearm/elbow reaches forward, plants on ground & pulls ribcage forward when crawling;
   // when stationary prone with rifle, keep hands cleanly on rifle grip/forend!
   const armPh=crawlPhase+(s<0?PI:0);
   const armReach=sin(armPh)*walk,armLift=max(0,cos(armPh))*walk;
   const crawlHand=V(s*(.21+.055*armLift),.115+.065*armLift,-.46-.20*armReach);
   const useCrawlHand=(guard||!gun.visible||crawlMoving)?flat:flat*clamp(walk*3.5,0,1);
   grip.lerp(crawlHand,useCrawlHand);
  }
  if(hero&&!guard&&load>0&&workingHand&&s===(workingHand.side||1)){
   const _wh=workingHand.clone();
   _wh.y=max(-.32,_wh.y);_wh.z=min(.24,_wh.z);
   let reach=_wh.applyQuaternion(gun.quaternion).add(gun.position);
   const maxArm=boneScale(h,h+1)+boneScale(h+1,h+2)-0.048;
   const span=reach.distanceTo(r[h].position);
   if(span>maxArm&&span>1e-5){
    const pullDir=delta(r[h].position,reach).normalize();
    gun.position.addScaledVector(pullDir,(span-maxArm)*load);
    reach=_wh.clone().applyQuaternion(gun.quaternion).add(gun.position);
   }
   grip.lerp(reach,load);
   if(workingHand.gripObjLocal){
    a._reloadGripObjLocal=workingHand.gripObjLocal.clone().applyQuaternion(gun.quaternion).add(gun.position);
    a._reloadGripSide=s;
   }
  }
  if(guard&&s===loneHand(a)&&strike>0)grip.x+=s*sin(push*TAU)*(a.knife?.32:.19)*strike;
  if(grapple>0)grip.lerp(r[2].position.clone().add(V(s*.154,hero?.19:.13,hero?-.51:-.22)),grapple);
  if(a.loss&&!dead)injuryGrip(a,s,r,grip,walk,flat,strike);
  if(a.examining)grip.copy(r[h].position).add(V(.239*s,-.435,-.058));
  const armPole=(load>0&&!guard)
   ? (flat>.35?V(s*.88,-.35,-.20):V(s*.72,-1.0,-.05))
   : (flat>.35?V(s*.92,.22,.28):V(s*.83,-1,.27));
  bend(r,h,grip,armPole);
  const armDir=delta(grip,r[h+1].position).normalize();
  const fingers=guard?armDir.clone():armDir.clone().lerp(V(0,-.22,-.92),.38).normalize();
  if(hero&&!guard&&load>0){
   const target=(s>0?V(-.114,.061,-.085):V(-.063,.068,-.088)).applyQuaternion(gun.quaternion).normalize();
   fingers.lerp(target,load*.89)
  }
  r[h+2].quaternion.copy(poseDir(V(.43*s,-.68,-.81),fingers));
 }

 // Contralateral upper-chest follow-through (keeps shoulder sockets 100% locked to chest)
 if(!dead&&flat<.45){
  const gtw=stride?stride.twist:sin(phase)*walk;
  const glag=stride?(stride.lag??gtw):gtw;
  const amp=(0.06+0.05*(stride?stride.run:0))*walk*(1-.55*flat);
  if(r[2]&&amp>0.0005){
   r[2].rotateY(-glag*amp);
   syncTrunkFK(r);
  }
 }
 if(hero&&!dead&&typeof applyIshimuraLocomotion==='function')applyIshimuraLocomotion(a,f,r,stride,guard,flat,low,walk,sprint);
 // v0.37: Inertialization-style smooth pose blend on off-screen -> visible re-entry (zero snap/pop)
 if(!hero&&!dead&&f._lodReenterBlend>0&&r){
  if(!f._prevQuats){f._prevQuats=r.map(b=>b?b.quaternion.clone():null);}
  else{
   const alpha=1-Math.exp(-Math.max(0.008,dt||0.016)*16);
   for(let bi=0;bi<r.length;bi++){
    if(r[bi]&&f._prevQuats[bi]){
     f._prevQuats[bi].slerp(r[bi].quaternion,alpha);
     r[bi].quaternion.copy(f._prevQuats[bi]);
    }
   }
   enforceHierarchyFK(r,omitSetFor(a,f));
  }
  f._lodReenterBlend=Math.max(0,f._lodReenterBlend-(dt||0.016));
 }else if(!hero&&!dead&&r){
  if(!f._prevQuats)f._prevQuats=r.map(b=>b?b.quaternion.clone():null);
  else for(let bi=0;bi<r.length;bi++)if(r[bi]&&f._prevQuats[bi])f._prevQuats[bi].copy(r[bi].quaternion);
 }
 if(!dead&&typeof applyHealAnimPose==='function')applyHealAnimPose(a,f,r);
 if(!dead&&typeof applyCombatAnimPose==='function')applyCombatAnimPose(a,f,r);
 if((!dead||a.agony?.active)&&typeof applyRpAnimPose==='function')applyRpAnimPose(a,f,r);
 if(a.climb&&a.climb.phase==='climb'){
  // v0.20: Upright rung-locked ladder climb with follow() bone hierarchy & natural pelvis weight transfer
  const RUNG=0.295;
  const climbRung=a.climb.rungPhase; // world-locked rung coordinate: (worldY - SEWER_Y) / 0.295
  const ph=climbRung*PI;
  const sw=sin(ph),cw=cos(ph);
  // Pelvis leads: subtle lateral weight shift toward supporting foot + slight 7-deg forward lean toward rungs (-Z)
  const pelY=0.865+0.022*cos(ph*2);
  anchor(r[0],V(sw*0.042,pelY,0.015),rotation(-0.11,sw*0.055,-sw*0.042));
  follow(r,1,0,rotation(-0.13,-sw*0.025,-sw*0.02));
  follow(r,2,1,rotation(-0.10,sw*0.048,sw*0.025));
  follow(r,3,2,rotation(a.climb.dir>0?0.08:-0.18,sw*0.03,0));
  follow(r,4,3,rotation(a.climb.dir>0?0.24:-0.28,sw*0.05,0));
  if(hero)emote(a,f);
  // Helper: lock limb to real 3D rung during stance/grip [0..1) and arc smoothly up 2 rungs during reach [1..2)
  const rungLimb=(uRaw,baseLocalY,zGrip,zArc)=>{
   const m=((uRaw%2)+2)%2;
   if(m<1){
    // Locked to physical rung: as worldY rises by m*RUNG, localY descends by m*RUNG -> zero sliding!
    return {y:baseLocalY-m*RUNG,z:zGrip,grip:1};
   }else{
    const t=m-1;
    const s3=t*t*(3-2*t);
    const arc=sin(t*PI);
    // Arcs off rung (+zArc toward body), lifts 2 rungs up, then plants cleanly onto rung N+2
    return {y:baseLocalY-RUNG+s3*(2*RUNG),z:zGrip+zArc*arc,grip:0};
   }
  };
  for(const s of [-1,1]){
   const arm=s<0?8:14,leg=s<0?5:11;
   follow(r,arm,2);
   follow(r,leg,0);
   // Contralateral coordination: left hand grips while right foot pushes, right hand reaches while left foot steps
   const handSample=rungLimb(climbRung+(s<0?0:1),1.58,-0.32,0.075);
   const footSample=rungLimb(climbRung+(s<0?1:0),0.40,-0.28,0.085);
   // Hands grip rungs at ±0.23m width; elbows point slightly outward and down
   const hTarget=V(s*0.23,clamp(handSample.y,1.16,1.78),handSample.z);
   bend(r,arm,hTarget,V(s*0.65,-0.35,0.45));
   const hDir=delta(hTarget,r[arm+1].position).normalize().lerp(V(0,0.35,-0.92),0.55);
   r[arm+2].quaternion.copy(poseDir(V(0.43*s,-0.68,-0.81),hDir));
   // Feet step on rungs at ±0.145m width; knees point forward toward ladder (-Z)
   const fTarget=V(s*0.145,clamp(footSample.y,0.08,0.68),footSample.z);
   bend(r,leg,fTarget,V(s*0.16,0.14,-1));
   r[leg+2].quaternion.copy(rotation(-0.08+0.12*(1-footSample.grip),-s*0.05,0));
  }
  gun.visible=false;
  if(f.blade)f.blade.visible=false;
  if(hero)driveSkeleton(f,a,0,true,0,0,breathe,mood);
  equipment(f,a);if((hero&&f._idleHideGun||f._locoHideGun)&&f.gun)f.gun.visible=false;componentVisibility(f);updateDamage(a,f);suitCondition(a,f);
  return;
 }
 if(dead&&f.rag&&!a.agony?.active){root.updateMatrixWorld(true);applyRag(a,f)}else if(hero&&f.rise)riseBlend(a,f);
 captivePose(a,f);constrainFrame(r,f);
 // v0.22: Strict prone/crawl ground & mesh clearance — knees, shins, ankles, feet, elbows & hands NEVER sink under floor!
 if(flat>0.25&&!dead){
  const minClear=[0.135,0.125,0.135,0.12,0.14, 0.11,0.098,0.088, 0.11,0.092,0.082, 0.11,0.098,0.088, 0.11,0.092,0.082];
  // hotfix: keep knees bent — if a knee sank below the floor, swing it outward/up around the hip
  // instead of lifting it straight onto the hip->foot line (which straightened the leg and froze the crawl).
  for(const li of [5,11]){
   const hip=r[li].position,knee=r[li+1].position,foot=r[li+2].position;
   if(knee.y<minClear[li+1]){
    const side=li===5?-1:1, A=boneScale(li,li+1);
    knee.y=minClear[li+1];
    const dy=knee.y-hip.y;
    const horiz=sqrt(max(0.0025,A*A-dy*dy));
    let dx=knee.x-hip.x,dz=knee.z-hip.z,dl=hypot(dx,dz);
    if(dl<1e-4){dx=side;dz=.2;dl=hypot(dx,dz);}
    // keep the knee behind the hip instead of flaring it out like a frog
    if(dz<0.04)dz=0.04;
    dl=hypot(dx,dz);
    knee.x=hip.x+dx/dl*horiz;knee.z=hip.z+dz/dl*horiz;
    const B=boneScale(li+1,li+2);
    const fd=delta(foot,knee);
    if(fd.length()>B*1.02||fd.length()<B*.6){foot.copy(knee).addScaledVector(fd.normalize(),B);}
    if(foot.y<minClear[li+2])foot.y=minClear[li+2];
   }
  }
  if(r[0].position.y<minClear[0])r[0].position.y=minClear[0];
  syncTrunkFK(r,omitSetFor(a,f));
  for(const ci of [5,11,8,14]){
   const end=r[ci+2].position.clone();
   if(end.y<minClear[ci+2])end.y=minClear[ci+2];
   followPos(r,ci,RIG_PARENTS[ci]);
   const s=ci<11?-1:1;
   bend(r,ci,end,legChain(ci)?V(s*0.92,0.22,-0.25):V(s*0.92,0.22,0.28));
  }
 }
 if(hero){
  const holding=r[loneHand(a)>0?16:10];
  if(!f.blade)f.blade=makeBlade(holding);
  if(f.blade.parent!==holding)holding.add(f.blade);
  f.blade.visible=!!a.knife&&!dead&&goneArms(a)!==3;f.blade.rotation.y=.42+sin(push*TAU)*.67*strike
 }
 if(!dead&&!a.captive&&(a===p||a.kind)&&!pair)wallReach(a,f);
 if(hero)applyStanceAndGaitFixes(a,f);
 if(typeof applyLocomotionAnimPose==='function')applyLocomotionAnimPose(a,f,r,{stride,guard,flat,low,walk,sprint,load,strike,breathe,mood,faceYaw,dead,action,workingHand,npcReload:_npcReload});
 if(hero&&typeof applyIdleAnimPose==='function')applyIdleAnimPose(a,f,r,{stride,guard,flat,low,walk,sprint,load,strike,breathe,mood,faceYaw,dead,action,workingHand});
 if(hero&&!guard&&!dead&&load>0.05&&workingHand){
  const ws=workingHand.side||1, wh=ws>0?14:8;
  const _omit=omitSetFor(a,f);
  if(!_omit||(!_omit.has(wh)&&!_omit.has(wh+1)&&!_omit.has(wh+2))){
   followPos(r,wh,2);
   const base=r[wh].position;
   const target=workingHand.clone().applyQuaternion(gun.quaternion).add(gun.position);
   const A=boneScale(wh,wh+1), B=boneScale(wh+1,wh+2);
   const toT=delta(target,base);
   const d=toT.length();
   const minD=Math.abs(A-B)+0.03, maxD=A+B-0.012;
   if(d>maxD&&d>1e-5){
    // Gently pull weapon toward shoulder so hand stays locked to object with zero joint gap
    gun.position.addScaledVector(toT,-(d-maxD)/d);
    target.copy(workingHand).applyQuaternion(gun.quaternion).add(gun.position);
   }
   const u=delta(target,base);
   const dist=clamp(u.length(),minD,maxD);
   u.normalize();
   // Natural ergonomic elbow pole: outward & downward (never flips over head!)
   const pole=(flat>.35?V(ws*0.92,-0.25,0.22):V(ws*0.78,-0.85,0.32)).normalize();
   pole.addScaledVector(u,-u.dot(pole));
   if(pole.lengthSq()<1e-6)pole.set(ws,0,0);
   pole.normalize();
   const x=(A*A+dist*dist-B*B)/(2*dist);
   const hOff=sqrt(max(0,A*A-x*x));
   r[wh+1].position.copy(base).addScaledVector(u,x).addScaledVector(pole,hOff);
   r[wh+2].position.copy(base).addScaledVector(u,dist);
   aimLimb(r,wh,wh+1);aimLimb(r,wh+1,wh+2);
   const fDir=delta(r[wh+2].position,r[wh+1].position).normalize();
   r[wh+2].quaternion.copy(poseDir(V(.43*ws,-.68,-.81),fDir));
   if(workingHand.gripObjLocal){
    a._reloadGripObjLocal=workingHand.gripObjLocal.clone().applyQuaternion(gun.quaternion).add(gun.position);
    a._reloadGripSide=ws;
   }
  }
 }
 enforceHierarchyFK(r,omitSetFor(a,f));
 if(hero)driveSkeleton(f,a,action,guard,load,strike,breathe,mood);
 if(hero&&typeof gripHands==='function'&&(!f.isClone||(typeof p!=='undefined'&&p&&dist(a,p)<15)))gripHands(a,f,guard,load);
 if(hero&&typeof applyIdleFingerPolish==='function')applyIdleFingerPolish(a,f);
 // v0.14: death pose is applied last so later pose code cannot stand Ethan back up
 if(hero||a.kind)holdDeathPose(a,f,action,guard,load,strike,breathe,mood);
 if(f.loss){
  root.updateMatrixWorld(true);
  for(const cap of f.caps)cap.userData.refresh()
 }
 equipment(f,a);if((hero&&f._idleHideGun||f._locoHideGun)&&f.gun)f.gun.visible=false;componentVisibility(f);updateDamage(a,f);suitCondition(a,f);
 if(a===p&&!dead&&demoMood<0)firstPose(a,strike,breathe,leg)
}
function firstPose(a,strike,breathe,leg){
 let stride=player.rush||0;
 hand.position.set((a.aim?0:.207)+leg*.014+breathe*.13-strike*.18,(a.aim?-.118:-.186)+abs(leg)*.012+strike*.12,-.427-.058*stride+a.kick*.123-strike*.23);
 const gait=player.gait;
 if(gait&&!a.aim&&!a.reload){
  hand.position.x+=gait.hip*.21-.01*gait.turn;
  hand.position.y+=gait.bob*.26+gait.impact*.2;
  hand.position.z+=.076*gait.lean
 }
 hand.rotation.set((a.aim?.0006:.06)+breathe*.21+a.kick*.19-stride*.17,(a.aim?0:.151)-strike*.86,leg*.015);
 firstAction(a,hand,breathe,leg);
 hand.userData.gun.visible=!a.hands
}
