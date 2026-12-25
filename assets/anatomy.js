'use strict';
// Old flags 1,2,4,8 keep the same meaning. Additional bits specify the cut plane.
// The strip below a more proximal cut includes all distal segments on that side.
const regions=[];
function zone(flag,label,at,end,group,rank,side=0,level=0){
 const z={flag,label,at,end,group,rank,side,level,arm:group==='arm',core:!side};
 regions.push(z);return z
}
for(let i=0;i<2;i++){
 const s=i?1:-1,B=i*6;
 zone(16<<i,i?'Правая кисть':'Левая кисть',10+B,10+B,'arm',1,s);
 zone(1<<i,i?'Правое предплечье':'Левое предплечье',9+B,10+B,'arm',2,s);
 zone(256<<i,i?'Правое плечо':'Левое плечо',8+B,9+B,'arm',3,s);
 zone(64<<i,i?'Правая стопа':'Левая стопа',7+B,7+B,'leg',1,s);
 zone(4<<i,i?'Правая голень':'Левая голень',6+B,7+B,'leg',2,s);
 zone(1024<<i,i?'Правое бедро':'Левое бедро',5+B,6+B,'leg',3,s)
}
const cranial=zone(4096,'Голова',4,4,'head',1,0,1.395);
const cervical=zone(8192,'Шея',3,4,'head',2,0,1.359);
zone(16384,'Таз',0,0,'body',1,0,.904);
zone(32768,'Живот',0,1,'body',2,0,.992);
zone(65536,'Нижние рёбра',1,2,'body',3,0,1.104);
zone(131072,'Грудная клетка',2,3,'body',4,0,1.214);
const byFlag=Object.fromEntries(regions.map(z=>[z.flag,z]));
const limbs=[1,2,4,8].map(n=>byFlag[n]),headBits=12288,bodyBits=245760;
const goneArms=a=>((a.loss||0)|a.loss>>4|a.loss>>8)&3;
const goneLegs=a=>a.loss&bodyBits?12:((a.loss||0)|a.loss>>4|a.loss>>8)&12;
// v0.12 play-on rule: bisection is playable! Forced reattachment ONLY if head/neck is severed,
// OR if all limbs are gone (both arms AND both legs/lower body).
const vital=a=>!!(a.loss&headBits)||(goneArms(a)===3&&goneLegs(a)===12);
const limbChain=(a,b)=>a.group===b.group&&a.side===b.side;
const missing=(a,z)=>!!(z.group==='leg'&&a.loss&bodyBits)||regions.some(b=>a.loss&b.flag&&limbChain(z,b)&&b.rank>=z.rank);
const lossName=a=>regions.filter(z=>a.loss&z.flag&&!(z.group==='leg'&&a.loss&bodyBits)&&!regions.some(b=>a.loss&b.flag&&limbChain(z,b)&&b.rank>z.rank)).map(z=>z.label).join(' · ');
const loneHand=a=>goneArms(a)===2?-1:1;
const liveRig=a=>a===p?player:a.model;
const looseParts=[],cutMap=new WeakMap();

// ============================================================================
// 100 ANATOMICAL & DISMEMBERMENT ZONES (v0.11)
// 16 Head/Face/Neck + 24 Torso/Back/Pelvis + 32 Arms/Hands + 28 Legs/Feet = 100
// ============================================================================
const ANATOMY_ZONES=[];
function addZone(code,label,regFlag,bone,side,group,pos,radius,maxHp,boneKey,evisc=null,severable=true){
 const z={
  id:ANATOMY_ZONES.length,code,label,region:byFlag[regFlag],regFlag,bone,side,group,
  pos,radius,maxHp,boneKey,evisc,severable
 };
 ANATOMY_ZONES.push(z);return z
}
// --- 1. HEAD, FACE & NECK (16 zones) ---
addZone('head_crown','Теменная область черепа',4096,4,0,'head',[0,1.565,-.01],.065,55,'skull',null,false);
addZone('head_occiput','Затылочная кость',4096,4,0,'head',[0,1.505,.075],.065,55,'skull',null,false);
addZone('head_temple_l','Левый висок',4096,4,-1,'head',[-.068,1.515,-.035],.045,45,'skull',null,false);
addZone('head_temple_r','Правый висок',4096,4,1,'head',[.068,1.515,-.035],.045,45,'skull',null,false);
addZone('face_forehead','Лобная кость',4096,4,0,'head',[0,1.54,-.082],.052,50,'skull',null,false);
addZone('face_orbit_l','Левая глазница',4096,4,-1,'head',[-.032,1.505,-.090],.034,38,'skull',null,false);
addZone('face_orbit_r','Правая глазница',4096,4,1,'head',[.032,1.505,-.090],.034,38,'skull',null,false);
addZone('face_cheek_l','Левая скула',4096,4,-1,'head',[-.050,1.468,-.080],.040,42,'skull',null,false);
addZone('face_cheek_r','Правая скула',4096,4,1,'head',[.050,1.468,-.080],.040,42,'skull',null,false);
addZone('face_nose','Нос и переносица',4096,4,0,'head',[0,1.482,-.102],.030,32,'skull',null,false);
addZone('face_jaw_l','Левая ветвь челюсти',4096,4,-1,'head',[-.048,1.430,-.065],.042,42,'jaw',null,false);
addZone('face_jaw_r','Правая ветвь челюсти',4096,4,1,'head',[.048,1.430,-.065],.042,42,'jaw',null,false);
addZone('face_chin','Подбородок',4096,4,0,'head',[0,1.418,-.086],.038,44,'jaw',null,false);
addZone('face_ear_l','Левое ухо',4096,4,-1,'head',[-.078,1.488,-.008],.034,26,'skull',null,false);
addZone('face_ear_r','Правое ухо',4096,4,1,'head',[.078,1.488,-.008],.034,26,'skull',null,false);
addZone('neck_throat','Горло и трахея',8192,3,0,'head',[0,1.368,-.056],.048,46,'spine_cervical','throat',false);

// --- 2. TORSO, BACK & PELVIS (24 zones -> 11 torso/back/pelvis evisceration zones) ---
addZone('neck_nape','Задняя поверхность шеи',8192,3,0,'torso',[0,1.368,.054],.052,55,'spine_cervical','upper_back',false);
addZone('chest_sternum','Грудина',131072,2,0,'torso',[0,1.215,-.106],.065,78,'sternum','chest_center',false);
addZone('chest_upper_l','Верх груди (Л)',131072,2,-1,'torso',[-.085,1.268,-.096],.062,72,'ribcage_l','chest_l',false);
addZone('chest_upper_r','Верх груди (П)',131072,2,1,'torso',[.085,1.268,-.096],.062,72,'ribcage_r','chest_r',false);
addZone('chest_mid_l','Рёбра груди (Л)',131072,2,-1,'torso',[-.092,1.195,-.102],.064,74,'ribcage_l','chest_l',false);
addZone('chest_mid_r','Рёбра груди (П)',131072,2,1,'torso',[.092,1.195,-.102],.064,74,'ribcage_r','chest_r',false);
addZone('chest_lower_l','Нижние рёбра (Л)',65536,2,-1,'torso',[-.090,1.115,-.096],.062,68,'ribcage_l','chest_l',false);
addZone('chest_lower_r','Нижние рёбра (П)',65536,2,1,'torso',[.090,1.115,-.096],.062,68,'ribcage_r','chest_r',false);
addZone('abdomen_epigastrium','Верх живота (эпигастрий)',65536,1,0,'torso',[0,1.082,-.102],.064,62,'spine_lumbar','abdomen_upper',false);
addZone('abdomen_umbilical','Центр живота (пупок)',32768,1,0,'torso',[0,1.005,-.104],.066,58,'spine_lumbar','abdomen_mid',false);
addZone('abdomen_hypogastrium','Низ живота',32768,0,0,'torso',[0,.932,-.098],.064,58,'pelvis','abdomen_lower',false);
addZone('abdomen_upper_l','Левое подреберье',65536,1,-1,'torso',[-.102,1.062,-.064],.060,60,'ribcage_l','flank_l',false);
addZone('abdomen_upper_r','Правое подреберье',65536,1,1,'torso',[.102,1.062,-.064],.060,60,'ribcage_r','flank_r',false);
addZone('flank_l','Левый бок',32768,1,-1,'torso',[-.118,.988,-.010],.062,58,'ribcage_l','flank_l',false);
addZone('flank_r','Правый бок',32768,1,1,'torso',[.118,.988,-.010],.062,58,'ribcage_r','flank_r',false);
addZone('back_upper_l','Левая лопатка',131072,2,-1,'torso',[-.085,1.248,.092],.068,78,'ribcage_l','upper_back',false);
addZone('back_upper_r','Правая лопатка',131072,2,1,'torso',[.085,1.248,.092],.068,78,'ribcage_r','upper_back',false);
addZone('back_thoracic_spine','Грудной позвоночник',131072,2,0,'torso',[0,1.195,.098],.064,82,'spine_thoracic','upper_back',false);
addZone('back_mid_l','Середина спины (Л)',65536,1,-1,'torso',[-.082,1.085,.088],.064,70,'ribcage_l','lower_back',false);
addZone('back_mid_r','Середина спины (П)',65536,1,1,'torso',[.082,1.085,.088],.064,70,'ribcage_r','lower_back',false);
addZone('back_lumbar','Поясница',32768,1,0,'torso',[0,.985,.088],.066,70,'spine_lumbar','lower_back',false);
addZone('pelvis_groin','Пах и тазовая область',16384,0,0,'torso',[0,.845,-.086],.068,72,'pelvis','pelvis',false);
addZone('pelvis_hip_l','Левая подвздошная кость',16384,0,-1,'torso',[-.116,.885,.012],.068,78,'pelvis','pelvis',false);
addZone('pelvis_hip_r','Правая подвздошная кость',16384,0,1,'torso',[.116,.885,.012],.068,78,'pelvis','pelvis',false);

// --- 3. ARMS & HANDS (16 per side x 2 = 32 zones) ---
for(let i=0;i<2;i++){
 const s=i?1:-1,tag=i?'r':'l',sr=i?' (П)':' (Л)',B=i*6;
 const rS=rest[8+B],rE=rest[9+B],rW=rest[10+B];
 const lp=(a,b,t,ox=0,oy=0,oz=0)=>[mix(a.x,b.x,t)+ox,mix(a.y,b.y,t)+oy,mix(a.z,b.z,t)+oz];
 const fDir=delta(rW,rE).normalize();
 const hp=(d,ox=0,oy=0,oz=0)=>[rW.x+fDir.x*d+ox,rW.y+fDir.y*d+oy,rW.z+fDir.z*d+oz];
 addZone('clavicle_'+tag,'Ключица'+sr,131072,2,s,'arm',[s*.105,1.318,-.055],.052,58,'clavicle_'+tag,null,false);
 addZone('shoulder_'+tag,'Плечевой сустав'+sr,256<<i,8+B,s,'arm',lp(rS,rE,.08),.060,64,'humerus_'+tag,null,true);
 addZone('bicep_upper_'+tag,'Верх плеча'+sr,256<<i,8+B,s,'arm',lp(rS,rE,.30),.055,56,'humerus_'+tag,null,true);
 addZone('bicep_mid_'+tag,'Середина плеча'+sr,256<<i,8+B,s,'arm',lp(rS,rE,.55),.055,54,'humerus_'+tag,null,true);
 addZone('bicep_lower_'+tag,'Низ плеча'+sr,256<<i,8+B,s,'arm',lp(rS,rE,.80),.052,52,'humerus_'+tag,null,true);
 addZone('elbow_'+tag,'Локтевой сустав'+sr,1<<i,9+B,s,'arm',lp(rE,rW,.04),.050,48,'forearm_'+tag,null,true);
 addZone('forearm_upper_'+tag,'Верх предплечья'+sr,1<<i,9+B,s,'arm',lp(rE,rW,.28),.048,44,'forearm_'+tag,null,true);
 addZone('forearm_mid_'+tag,'Середина предплечья'+sr,1<<i,9+B,s,'arm',lp(rE,rW,.54),.046,42,'forearm_'+tag,null,true);
 addZone('forearm_lower_'+tag,'Низ предплечья'+sr,1<<i,9+B,s,'arm',lp(rE,rW,.80),.044,38,'forearm_'+tag,null,true);
 addZone('wrist_'+tag,'Запястье'+sr,16<<i,10+B,s,'arm',hp(.005),.038,30,'hand_'+tag,null,true);
 addZone('palm_'+tag,'Ладонь'+sr,16<<i,10+B,s,'arm',hp(.038),.038,28,'hand_'+tag,null,true);
 addZone('thumb_'+tag,'Большой палец'+sr,16<<i,10+B,s,'arm',hp(.055,0,.028,-.012),.028,18,'hand_'+tag,null,true);
 addZone('index_'+tag,'Указательный палец'+sr,16<<i,10+B,s,'arm',hp(.082,0,.018,-.008),.026,18,'hand_'+tag,null,true);
 addZone('middle_'+tag,'Средний палец'+sr,16<<i,10+B,s,'arm',hp(.090,0,.003,0),.026,18,'hand_'+tag,null,true);
 addZone('ring_'+tag,'Безымянный палец'+sr,16<<i,10+B,s,'arm',hp(.084,0,-.012,.006),.026,18,'hand_'+tag,null,true);
 addZone('pinky_'+tag,'Мизинец'+sr,16<<i,10+B,s,'arm',hp(.074,0,-.024,.010),.026,16,'hand_'+tag,null,true)
}

// --- 4. LEGS & FEET (14 per side x 2 = 28 zones) ---
for(let i=0;i<2;i++){
 const s=i?1:-1,tag=i?'r':'l',sr=i?' (П)':' (Л)',B=i*6;
 const rH=rest[5+B],rK=rest[6+B],rA=rest[7+B];
 const lp=(a,b,t,ox=0,oy=0,oz=0)=>[mix(a.x,b.x,t)+ox,mix(a.y,b.y,t)+oy,mix(a.z,b.z,t)+oz];
 addZone('thigh_upper_'+tag,'Верх бедра'+sr,1024<<i,5+B,s,'leg',lp(rH,rK,.18),.072,76,'femur_'+tag,null,true);
 addZone('thigh_mid_front_'+tag,'Передняя часть бедра'+sr,1024<<i,5+B,s,'leg',lp(rH,rK,.50,0,0,-.055),.068,72,'femur_'+tag,null,true);
 addZone('thigh_mid_back_'+tag,'Задняя часть бедра'+sr,1024<<i,5+B,s,'leg',lp(rH,rK,.50,0,0,.055),.068,72,'femur_'+tag,null,true);
 addZone('thigh_lower_'+tag,'Низ бедра'+sr,1024<<i,5+B,s,'leg',lp(rH,rK,.82),.064,68,'femur_'+tag,null,true);
 addZone('knee_'+tag,'Колено и надколенник'+sr,4<<i,6+B,s,'leg',lp(rK,rA,.03,0,0,-.032),.058,58,'femur_'+tag,null,true);
 addZone('shin_upper_'+tag,'Верх голени'+sr,4<<i,6+B,s,'leg',lp(rK,rA,.26),.054,54,'tibia_'+tag,null,true);
 addZone('shin_mid_front_'+tag,'Передняя часть голени'+sr,4<<i,6+B,s,'leg',lp(rK,rA,.54,0,0,-.038),.052,50,'tibia_'+tag,null,true);
 addZone('shin_mid_back_'+tag,'Икра (задняя голень)'+sr,4<<i,6+B,s,'leg',lp(rK,rA,.54,0,0,.042),.052,50,'tibia_'+tag,null,true);
 addZone('shin_lower_'+tag,'Низ голени'+sr,4<<i,6+B,s,'leg',lp(rK,rA,.82),.048,44,'tibia_'+tag,null,true);
 addZone('ankle_'+tag,'Голеностоп и лодыжка'+sr,64<<i,7+B,s,'leg',[rA.x,rA.y,rA.z],.046,36,'foot_'+tag,null,true);
 addZone('heel_'+tag,'Пятка'+sr,64<<i,7+B,s,'leg',[rA.x,rA.y-.034,rA.z+.024],.042,32,'foot_'+tag,null,true);
 addZone('instep_'+tag,'Подъём стопы'+sr,64<<i,7+B,s,'leg',[rA.x,rA.y-.024,rA.z-.052],.042,30,'foot_'+tag,null,true);
 addZone('forefoot_'+tag,'Передняя часть стопы'+sr,64<<i,7+B,s,'leg',[rA.x,rA.y-.038,rA.z-.095],.040,26,'foot_'+tag,null,true);
 addZone('toes_'+tag,'Пальцы стопы'+sr,64<<i,7+B,s,'leg',[rA.x,rA.y-.042,rA.z-.135],.036,20,'foot_'+tag,null,true)
}
const zonesByCode=Object.fromEntries(ANATOMY_ZONES.map(z=>[z.code,z]));

function segment(bone,y){
 if(bone===4||y>1.392)return cranial;
 if(bone===3||y>=1.355)return cervical;
 if(bone>=5)return regions.find(l=>l.side&&l.at===bone);
 return byFlag[y<.932?16384:y<1.04?32768:y<1.156?65536:131072]
}
function zoneAt(mark){
 if(mark?.zoneCode&&zonesByCode[mark.zoneCode])return zonesByCode[mark.zoneCode].region;
 return mark.uv||mark.face||mark.bone===4?cranial:segment(mark.bone,mark.y)
}
// Map any hit mark (rest-space x,y,z + bone / uv / face) to the closest of the 100 anatomical zones.
function anatomicalZoneAt(mark){
 if(!mark)return null;
 if(mark.zoneCode&&zonesByCode[mark.zoneCode])return zonesByCode[mark.zoneCode];
 let px=mark.x??0,py=mark.y??1.0,pz=mark.z??-.08;
 if(mark.uv&&mark.x==null){
  px=(.511-mark.uv[0])/2.5;py=1.48+(mark.uv[1]-.554)/2.58;pz=-.092
 }else if(mark.face&&mark.x==null){
  px=mark.face[0];py=1.507+mark.face[1];pz=-.037+mark.face[2]
 }
 const bone=mark.bone;
 let best=null,bestScore=Infinity;
 for(const z of ANATOMY_ZONES){
  const dx=px-z.pos[0],dy=py-z.pos[1],dz=pz-z.pos[2];
  let d=Math.hypot(dx,dy,dz);
  if(bone!=null){
   if(z.bone===bone)d*=.55;
   else if((bone===4||mark.uv||mark.face)&&z.group!=='head')d+=.45;
   else if(bone>=5&&z.bone<5)d+=.35;
   else if(bone<5&&z.bone>=5)d+=.25
  }
  if(d<bestScore){bestScore=d;best=z}
 }
 return best
}
function getZoneState(a,z){
 const map=a.zoneState||(a.zoneState={});
 return map[z.code]||(map[z.code]={hp:z.maxHp,hits:0,damaged:false,fractured:false,eviscerated:false,severed:false})
}
function resetAnatomyState(a){
 if(!a)return;
 a.zoneState={};a.limbHits={}
}
function activeEviscZones(a){
 const out=new Set();
 for(const h of a?.holes||[])if(h.evisc)out.add(h.evisc);
 for(const [code,st] of Object.entries(a?.zoneState||{}))if(st.eviscerated&&zonesByCode[code]?.evisc)out.add(zonesByCode[code].evisc);
 return Array.from(out)
}
function cutRegions(g,hero){
 if(cutMap.has(g))return cutMap.get(g);
 const a=g.attributes.skinIndex,P=g.attributes.position,mask=new Uint32Array(a.count);
 for(let i=0;i<a.count;i++){
  const j=hero?mh.driver[a.getX(i)]:a.getX(i),h=P.getY(i),x=abs(P.getX(i));
  if(j>=5){
   const first=segment(j,h);
   for(const l of regions)if(limbChain(first,l)&&l.rank>=first.rank)mask[i]|=l.flag;
   if(first.group==='leg')mask[i]|=bodyBits
  }else{
   for(const l of regions)if(l.core&&(l.group==='body'?h<l.level:h>=l.level&&x<.099))mask[i]|=l.flag
  }
 }
 cutMap.set(g,mask);return mask
}
// Preserve index identities for barycentric bullet marks, surface stains and the rig.
function partition(g,hero,flags,part,prior=0){
 const mask=cutRegions(g,hero),tri=g.index.array,inside=[],rim={};
 const selected=i=>!!(flags&mask[i])&&!(mask[i]&prior);
 for(let k=0;k<tri.length;k+=3){
  const a=tri[k],b=tri[k+1],c=tri[k+2],A=selected(a),B=selected(b),C=selected(c);
  const count=Number(A)+Number(B)+Number(C);
  if(count===(part?3:0)){inside.push(a,b,c);continue}
  if(count!==(part?2:1))continue;
  const id=A!==part?a:B!==part?b:c;
  let bits=(flags|prior)&mask[id];
  let key=bits&-bits;
  for(const l of regions)if((l.flag&bits)&&(!key||l.rank>byFlag[key].rank||l.group==='body'))key=l.flag;
  const pairs=rim[key]||(rim[key]=[]);
  if(A===part&&B===part)pairs.push(a,b);
  else if(B===part&&C===part)pairs.push(b,c);
  else pairs.push(c,a)
 }
 return {inside,rim}
}
function componentVisibility(f){
 const bits=f.loss||0;
 f.head.visible=!(bits&headBits);
 if(f.collar)f.collar.visible=!(bits&8192);
 if(f.kit)f.kit.visible=!(bits&(65536|131072));
 f.r[7].visible=!(goneLegs(f)&4);f.r[13].visible=!(goneLegs(f)&8);
 if(f.loadout){
  f.loadout.web.visible=!(bits&bodyBits);
  for(const o of f.loadout.grenades)o.visible=o.visible&&!(bits&bodyBits);
  if(f.hero)for(const name of ['sheath','pack','flask','ammo']){
   const o=f.loadout[name];o.visible=!(bits&bodyBits)&&(name==='pack'||name==='flask'?o.visible:true)
  }
  if(f.loadout.sling&&bits&131072)f.loadout.sling.visible=false
 }
 if(bits&(131072|65536))f.gun.visible=false
}
function detachMesh(root,object,c){
 // Snapshot a head or boot in its current pose. Never clone a live skeleton.
 if(!object||!object.visible)return;
 object.traverseVisible(m=>{
  if(!m.isMesh||m.userData.boundary||m.userData.skelKey)return;
  let geom=m.geometry,mat=m.material,own=false;
  if(m.isSkinnedMesh){
   geom=geom.clone();const pos=geom.attributes.position,q=V();
   for(let i=0;i<pos.count;i++){m.getVertexPosition(i,q);pos.setXYZ(i,q.x,q.y,q.z)}
   geom.morphAttributes={};geom.computeVertexNormals();geom.computeBoundingSphere();
   mat=new T.MeshPhongMaterial({map:m.material.map,color:0xdeb4a2,side:T.DoubleSide});own=true
  }
  const copy=new T.Mesh(geom,mat);copy.userData.borrowed=!own;
  m.matrixWorld.decompose(copy.position,copy.quaternion,copy.scale);copy.position.sub(c);root.add(copy)
 })
}
function separatePart(f,l,origin,u){
 if(prefs.less)return;
 f.root.updateMatrixWorld(true);
 const base=f.baseGeo||(f.hero?mainSuit:skinGeo);
 const {inside,rim}=partition(base,f.hero,l.flag,true,f.loss||0);
 const root=group(u?cellar:city),lookup=new Map(),pos=[],indices=[],vertices=[];
 const c=f.r[l.at].getWorldPosition(V()).lerp(f.r[l.end].getWorldPosition(V()),l.core?.19:.58);
 root.position.copy(c);
 function vertex(i){
  if(!lookup.has(i)){
   let v=f.skin.getVertexPosition(i,V()).applyMatrix4(f.skin.matrixWorld).sub(c);
   lookup.set(i,vertices.length);vertices.push(v);v.toArray(pos,pos.length)
  }
  return lookup.get(i)
 }
 for(let i of inside)indices.push(vertex(i));
 for(let ids of Object.values(rim))for(const i of ids)vertex(i);
 if(indices.length){
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setIndex(indices);geo.computeVertexNormals();
  const mat=new T.MeshPhongMaterial({color:f.hero?0x0c0d12:0x3b4031,specular:f.hero?0x646770:0x242526,shininess:f.hero?90:14});
  root.add(new T.Mesh(geo,mat));
  for(let edge of Object.values(rim)){
   const cap=makeCap(root,edge);
   cap.userData.fit((i,v)=>v.copy(vertices[lookup.get(i)]));
   // Protruding jagged shattered bone stump on the detached limb
   if(typeof makeBoneStump==='function'&&edge.length>=4){
    const ctr=V(),nrm=V(),a0=V(),b0=V();
    for(const i of edge)ctr.add(vertices[lookup.get(i)]);
    ctr.multiplyScalar(1/edge.length);
    for(let k=0;k+1<edge.length;k+=2){
     a0.subVectors(vertices[lookup.get(edge[k])],ctr);
     b0.subVectors(vertices[lookup.get(edge[k+1])],ctr);
     nrm.add(a0.cross(b0))
    }
    if(nrm.lengthSq()<1e-6)nrm.set(0,1,0);else nrm.normalize();
    const rad=l.core?.024:l.group==='leg'?.019:.014;
    const len=l.core?.068:l.group==='leg'?.062:.048;
    const stump=makeBoneStump(root,rad,len);
    fitBoneStump(stump,ctr,nrm)
   }
  }
 }
 if(typeof spawnBoneShards==='function')spawnBoneShards(c,u,l.core?10:7,l.core?1.2:1);
 if(l.group==='head'){
  detachMesh(root,f.head,c);if(l===cervical)detachMesh(root,f.collar,c)
 }
 if(l.group==='body'||l.group==='leg')for(const i of [7,13]){
  if(l.core||(i===7?-1:1)===l.side)detachMesh(root,f.r[i],c)
 }
 const out=delta(c,origin);out.y=0;
 if(out.length()<.05)out.x=l.side||1;
 out.normalize().multiplyScalar(ran(3.1,5.8)*(l.group==='body'?.56:1));out.y=ran(2.4,4.6);
 const samples=[V()];
 for(let i=0;i<vertices.length;i+=max(1,Math.floor(vertices.length/24)))samples.push(vertices[i]);
 if(l.group==='head')samples.push(V(0,.118,0),V(0,-.077,0),V(.087,0,0),V(-.087,0,0));
 looseParts.push({root,u,velocity:out,spin:V(ran(-9,9),ran(-8,8),(l.side||1)*ran(7,11)),samples,age:0,life:56,contact:false});
 if(looseParts.length>200)removePart(looseParts.shift())
}
function loseLimb(a,l,origin){
 if(!l||missing(a,l))return false;
 const f=liveRig(a),u=a.under||0;
 separatePart(f,l,origin,u);
 a.loss=(a.loss||0)|l.flag;applyLoss(f,a.loss);
 if(f.rag)updateRagMask(f);
 for(const z of ANATOMY_ZONES)if(z.regFlag===l.flag){const st=getZoneState(a,z);st.severed=true;st.fractured=true;st.hp=0}
 const j=l.core?(l.group==='head'?0:l.rank>=3?1:2):l.arm?3:4;
 a.injury[j]=1;
 const seriousAdd=l.core?1.85:l.rank>=2?1.25:.85;
 if(typeof addBleed==='function')addBleed(a,0,seriousAdd);
 else a.bleed=min(5,(a.bleed||0)+seriousAdd);
 const cut=rest[l.at];
 wound(a,j,true,{bone:l.at,x:cut.x,y:l.level||cut.y,z:cut.z,edge:l.flag,deep:true});
 if(!prefs.less&&typeof bloodBurst==='function'){
  f.root.updateMatrixWorld(true);
  const bp=bleedPos(a,f)||facePoint(a,.92);
  bloodBurst(bp,u,l.core?60:38,true);
  feedPool(a.x,a.z,u,l.core?1.15:.62,a.y)
 }
 if(typeof updateInternalSkeleton==='function')updateInternalSkeleton(a,f);
 if(a===p){
  if(l.arm){
   if(!p.hands)p.returnRifle=true;
   interruptReload();p.hands=true;p.aim=false;
   if(goneArms(p)===3)p.knife=false
  }
  if(l.core){p.duty=null;loseWeapon(true)}
  if(goneLegs(p)){p.stance=2;p.aim=false}
  p.pain=max(80,p.pain);p.panic=max(38,p.panic);
  p.dodge=p.vault=p.press=p.swing=0;p.v=0;
  p.lastLoss=l.flag;buttons()
 }
 return true
}
function localTrauma(a,mark,bullet,bloody,power){
 if(!mark||!bloody||mark.bone==null||mark.edge)return false;
 const az=anatomicalZoneAt(mark);
 const l=az?az.region:zoneAt(mark);
 if(!l||missing(a,l))return false;
 const f=liveRig(a);
 // Update 100-zone anatomical state
 let st=null;
 if(az){
  st=getZoneState(a,az);
  st.hits++;st.damaged=true;
  st.hp=max(0,st.hp-(power||24));
 }
 const stress=a.limbHits||(a.limbHits={});
 const score=stress[l.flag]=(stress[l.flag]||0)+(bullet?1:power/26);
 const threshold=l.core?5:(l.rank===1?2:l.rank===2?3:4);
 const h=a.holes?.[0];
 if(h&&!h.edge&&az){
  h.zoneId=az.id;h.zoneCode=az.code;h.zoneLabel=az.label;h.boneKey=az.boneKey;
 }
 const heavyZone=st&&(st.hp<=az.maxHp*.55||st.hits>=2);
 if(score>=threshold-1||power>=36||heavyZone){
  if(h&&!h.edge){
   const fresh=!h.deep;h.deep=true;
   if(az&&st&&st.hp<=az.maxHp*.50){
    const freshFrac=!st.fractured;
    st.fractured=true;h.fractured=true;
    if(freshFrac&&typeof spawnBoneShards==='function'){
     const bp=bleedPos(a,f);if(bp)spawnBoneShards(bp,a.under||0,5,.85)
    }
   }
   // Multi-zone disembowelment: activate ANY of the 12 anatomical evisceration zones!
   if(az&&az.evisc&&(power>=36||st.hp<=az.maxHp*.55||st.hits>=2)){
    h.open=true;h.evisc=az.evisc;
    if(st)st.eviscerated=true
   }
   h.r=max(h.r,h.open?.095:l.core?.072:.048);
   if(fresh){
    fragmentTissue(a,f,h);
    if(typeof addBleed==='function')addBleed(a,0,h.open?.95:h.fractured?.65:.45)
   }
  }
 }
 if(typeof updateInternalSkeleton==='function')updateInternalSkeleton(a,f);
 // Weapon realism: rifle bullets shred zones & sever small/distal extremities, but don't cut torso/head in half.
 if(l.core&&bullet&&power<68)return false;
 if(az&&!az.severable&&bullet&&power<68)return false;
 if(score<threshold&&(!st||st.hp>0))return false;
 return loseLimb(a,l,facePoint(a,1))
}
function blastZones(a,nodes,origin,visible,force){
 const options=[];
 for(const l of regions){
  if(missing(a,l)||!visible(l.at))continue;
  const Q=nodes[l.at].clone();
  if(l.group==='body'){
   const t=(l.level-rest[l.at].y)/(rest[l.end].y-rest[l.at].y||1);
   if(l.at!==l.end)Q.lerp(nodes[l.end],clamp(t))
  }else if(l.rank>1)Q.lerp(nodes[l.end],.26);
  const distance=Q.distanceTo(origin);
  if(l.core&&(force<.75||distance>.68))continue;
  options.push({l,d:distance})
 }
 options.sort((a,b)=>a.d-b.d);
 const chosen=[];
 for(const option of options){
  if(chosen.length>=(force>.79?2:force>.59?1:0))break;
  const l=option.l;
  if(chosen.some(z=>limbChain(l,z)||z.group==='body'&&l.group==='leg'||l.group==='body'&&z.group==='leg'))continue;
  if(loseLimb(a,l,origin))chosen.push(l)
 }
}
// For a core injury the player decides whether to rejoin the body with wounds or fully heal.
function rejoin(){
 if(!vital(p))return;
 const noLimbs=goneArms(p)===3&&goneLegs(p)===12;
 if(noLimbs){
  p.loss=0;
  if(p.limbHits)p.limbHits={};
  if(p.zoneState)p.zoneState={};
  for(const h of p.holes||[])if(h.edge){h.rejoined=h.edge;h.edge=0;h.r=.055}
 }else{
  p.loss&=~(headBits|bodyBits);
  for(const l of regions)if(l.core&&p.limbHits)delete p.limbHits[l.flag];
  if(p.zoneState)for(const z of ANATOMY_ZONES)if(z.region.core)delete p.zoneState[z.code];
  for(const h of p.holes||[])if(h.edge&(headBits|bodyBits)){
   const z=byFlag[h.edge];
   h.y=z.level-.006;h.z=z.group==='head'?-.066:-.092;h.x=0;h.r=.061;h.rejoined=z.flag;h.edge=0
  }
 }
 applyLoss(player,p.loss);p.duty=null
}
