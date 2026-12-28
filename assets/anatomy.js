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
// v0.26 play-on rule: forced reattachment ("СРАСТИСЬ") ONLY if head/neck/shoulders are severed,
// OR if BOTH arms are completely gone at the shoulder/upper-arm (zero arms left).
// Minimum playable state without fusing: head + neck + shoulders + at least one arm!
const bothArmsCompletelyGone=a=>!!((a.loss||0)&256)&&!!((a.loss||0)&512);
const vital=a=>!!((a.loss||0)&(headBits|131072))||bothArmsCompletelyGone(a);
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
// ============================================================================
// 1,024 MICRO-HIT & DESTRUCTION ZONES (16 body parts x 8 axial x 8 radial, v0.26)
// Stored in compact Uint8Array(1024) per actor: 0=intact, 1=torn/bruised, 2=deep, 3=crater/bone
// ============================================================================
const HIT_ZONE_COUNT=1024;
const _HZ_PARTS=[
 // [partId, boneMin, boneMax, y0, y1, cx, cz]
 [0, 4, 4, 1.39, 1.68, 0, 0],         // head
 [1, 3, 3, 1.32, 1.40, 0, 0],         // neck
 [2, 2, 2, 1.12, 1.35, 0, 0],         // chest
 [3, 0, 1, 0.80, 1.12, 0, 0],         // abdomen + pelvis
 [4, 8, 8, 1.04, 1.32, -0.22, 0],     // L upper arm
 [5, 9, 9, 0.82, 1.06, -0.28, 0],     // L forearm
 [6, 10, 10, 0.68, 0.84, -0.32, 0],   // L hand
 [7, 14, 14, 1.04, 1.32, 0.22, 0],    // R upper arm
 [8, 15, 15, 0.82, 1.06, 0.28, 0],    // R forearm
 [9, 16, 16, 0.68, 0.84, 0.32, 0],    // R hand
 [10, 5, 5, 0.45, 0.86, -0.10, 0],    // L thigh
 [11, 6, 6, 0.11, 0.46, -0.10, 0],    // L shin
 [12, 7, 7, 0.00, 0.12, -0.10, -0.05],// L foot
 [13, 11, 11, 0.45, 0.86, 0.10, 0],   // R thigh
 [14, 12, 12, 0.11, 0.46, 0.10, 0],   // R shin
 [15, 13, 13, 0.00, 0.12, 0.10, -0.05]// R foot
];
function ensureHitZones(a){
 if(!a)return null;
 if(!(a.hitZones instanceof Uint8Array)||a.hitZones.length!==HIT_ZONE_COUNT){
  a.hitZones=new Uint8Array(HIT_ZONE_COUNT);
 }
 return a.hitZones
}
function hitZoneIndexAt(mark){
 if(!mark)return 0;
 const b=mark.bone!=null?mark.bone:1;
 const x=mark.x||0,y=mark.y!=null?mark.y:1.0,z=mark.z||0;
 let part=3;
 if(mark.headHit||mark.uv||mark.face||b===4)part=0;
 else if(b===3)part=1;
 else if(b===2)part=2;
 else if(b===0||b===1)part=3;
 else if(b===8)part=4;
 else if(b===9)part=5;
 else if(b===10)part=6;
 else if(b===14)part=7;
 else if(b===15)part=8;
 else if(b===16)part=9;
 else if(b===5)part=10;
 else if(b===6)part=11;
 else if(b===7)part=12;
 else if(b===11)part=13;
 else if(b===12)part=14;
 else if(b===13)part=15;
 else part=y>1.39?0:y>1.32?1:y>1.12?2:y>0.80?3:(x<0?(y>0.45?10:y>0.11?11:12):(y>0.45?13:y>0.11?14:15));
 const cfg=_HZ_PARTS[part];
 const u=clamp((y-cfg[3])/max(0.01,cfg[4]-cfg[3]),0,0.9999);
 const axial=Math.floor(u*8);
 const ang=atan2(z-cfg[6],x-cfg[5]);
 const sector=Math.floor(((ang+PI)/TAU)*8)&7;
 return (part<<6)|(axial<<3)|sector
}
function recordMicroZoneHit(a,mark,power=24){
 if(!a||!mark)return null;
 const hz=ensureHitZones(a);
 const idx=hitZoneIndexAt(mark);
 const add=power>=45?3:power>=26?2:1;
 const prev=hz[idx];
 const next=min(3,prev+add);
 hz[idx]=next;
 if(prev===0&&next>0)a.hitZoneCount=(a.hitZoneCount||0)+1;
 // Spread minor bruising to adjacent radial neighbors on heavy hits
 const base=idx&~7,sec=idx&7;
 if(power>=32){
  const nL=base|((sec+7)&7),nR=base|((sec+1)&7);
  if(hz[nL]<2){if(hz[nL]===0)a.hitZoneCount=(a.hitZoneCount||0)+1;hz[nL]=min(2,hz[nL]+1)}
  if(hz[nR]<2){if(hz[nR]===0)a.hitZoneCount=(a.hitZoneCount||0)+1;hz[nR]=min(2,hz[nR]+1)}
 }
 let ringSum=0;
 for(let k=0;k<8;k++)ringSum+=hz[base|k];
 mark.microZone=idx;mark.microLevel=next;
 return {idx,partId:idx>>6,axial:(idx>>3)&7,sector:sec,level:next,ringSum}
}
function resetAnatomyState(a){
 if(!a)return;
 a.zoneState={};a.limbHits={};
 a.hitZones=new Uint8Array(HIT_ZONE_COUNT);
 a.hitZoneCount=0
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
  const j=(typeof driverBoneOf==='function')?driverBoneOf({hero},g,a.getX(i)):(hero?mh.driver[a.getX(i)]:a.getX(i)),h=P.getY(i),x=abs(P.getX(i));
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
 const _hv=!(bits&headBits);f.head.visible=_hv;
 if(f.isIshimura&&f.ishimuraMeshes){f.ishimuraMeshes.head.visible=_hv;f.ishimuraMeshes.scalp.visible=_hv;f.ishimuraMeshes.hair.visible=_hv&&!f.ishimuraMeshes.hair.userData.replacedByKoreanHair;}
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
let _severedMatHero=null,_severedMatNpc=null;
function getSeveredLimbMat(hero){
 if(hero){
  if(!_severedMatHero)_severedMatHero=new T.MeshPhongMaterial({vertexColors:true,color:0xffffff,specular:0x4a4c54,shininess:64,side:T.DoubleSide});
  return _severedMatHero;
 }
 if(!_severedMatNpc)_severedMatNpc=new T.MeshPhongMaterial({vertexColors:true,color:0xffffff,specular:0x2a2626,shininess:20,side:T.DoubleSide});
 return _severedMatNpc;
}
function _bakeSeveredColor(i,base,f,actor,isRim,outRGB){
 // Base suit/skin tone
 let r=f.hero?0.065:0.225, g=f.hero?0.070:0.245, b=f.hero?0.088:0.188;
 const posA=base.attributes.position;
 const bx=posA.getX(i),by=posA.getY(i),bz=posA.getZ(i);
 // 1. Preserve dirt/mud from clay attribute (Ethan) or npc mudLevel
 const clayAttr=f.skin.geometry.attributes.clay||base.attributes.clay;
 let mud=0;
 if(clayAttr&&i<clayAttr.count)mud=clamp(clayAttr.getX(i));
 else if(actor?.mudLevel)mud=clamp(actor.mudLevel*(by<0.65?1.15:0.7));
 else if(actor?.dirt)mud=clamp(actor.dirt*0.65);
 if(mud>0.01){
  r=mix(r,0.125,mud*0.85);g=mix(g,0.082,mud*0.85);b=mix(b,0.046,mud*0.85);
 }
 // 2. Preserve burn/scorch darkening
 const burns=min(1,(actor?.burns||0)*0.22);
 if(burns>0.01){r*=(1-0.6*burns);g*=(1-0.65*burns);b*=(1-0.7*burns);}
 // 3. Preserve carved wounds from scar attribute
 const scarAttr=f.skin.geometry.attributes.scar||base.attributes.scar;
 let scar=0,deepScar=0;
 if(scarAttr&&i<scarAttr.count){scar=clamp(scarAttr.getX(i));deepScar=clamp(scarAttr.getY(i));}
 // 4. Preserve blood runoff stream
 const runAttr=f.stream||f.skin.geometry.attributes.runoff;
 let blood=0;
 if(runAttr&&i<runAttr.count)blood=clamp(runAttr.getX(i));
 // 5. Preserve exact wound holes on this limb
 const holes=actor?.holes||[];
 for(let hi=0;hi<holes.length;hi++){
  const h=holes[hi];
  if(!h||h.edge||h.uv||h.face)continue;
  const dx=bx-(h.x||0),dy=by-(h.y||0),dz=bz-(h.z||0);
  const hr=max(0.035,(h.r||0.045)*1.45);
  const d2=dx*dx+dy*dy+dz*dz;
  if(d2<hr*hr){
   const w=1-Math.sqrt(d2)/hr;
   scar=max(scar,w);
   if(h.deep||h.open)deepScar=max(deepScar,w);
   blood=max(blood,w*0.95);
  }
 }
 if(isRim){blood=max(blood,0.92);scar=max(scar,0.65);}
 // 6. Preserve textured bandages (coverage, blood soak, dirt) on the severed segment
 const bCov=f.bandageCov,bSoak=f.bandageSoak;
 if(bCov&&i<bCov.count&&bCov.getX(i)>0.05){
  const bc=clamp(bCov.getX(i)),sk=bSoak&&i<bSoak.count?clamp(bSoak.getX(i)):0;
  let br=mix(0.88,0.74,0.5),bg=mix(0.86,0.72,0.5),bb=mix(0.80,0.66,0.5);
  if(mud>0.01){br=mix(br,0.20,mud*0.8);bg=mix(bg,0.135,mud*0.8);bb=mix(bb,0.075,mud*0.8)}
  if(sk>0.02){br=mix(br,0.24,sk*0.9);bg=mix(bg,0.012,sk*0.92);bb=mix(bb,0.014,sk*0.9)}
  r=mix(r,br,bc);g=mix(g,bg,bc);b=mix(b,bb,bc);
 }
 if(blood>0.02){
  r=mix(r,0.28,blood*0.85);g=mix(g,0.018,blood*0.92);b=mix(b,0.024,blood*0.90);
 }
 if(scar>0.02){
  const k=clamp(scar);
  r=mix(r,deepScar>0.25?0.42:0.32,k*0.9);
  g=mix(g,0.022,k*0.95);
  b=mix(b,0.028,k*0.95);
 }
 outRGB[0]=r;outRGB[1]=g;outRGB[2]=b;
}
function separatePart(f,l,origin,u,actor){
 if(prefs.less)return;
 f.root.updateMatrixWorld(true);
 const base=f.baseGeo||(f.hero?mainSuit:skinGeo);
 const {inside,rim}=partition(base,f.hero,l.flag,true,f.loss||0);
 const root=group(u?cellar:city);
 const c=f.r[l.at].getWorldPosition(V()).lerp(f.r[l.end].getWorldPosition(V()),l.core?.19:.58);
 root.position.copy(c);
 const rimSet=new Set();
 for(const ids of Object.values(rim))for(const id of ids)rimSet.add(id);

 const out=delta(c,origin);out.y=0;
 if(out.length()<.05)out.x=l.side||1;
 out.normalize().multiplyScalar(ran(2.8,5.2)*(l.group==='body'?.55:1));out.y=ran(2.2,4.2);

 // Determine if this is a multi-segment articulated limb (thigh+shin+foot, shin+foot, upperArm+forearm+hand, forearm+hand)
 const isMulti=(l.group==='leg'||l.group==='arm')&&l.rank>=2&&indicesCanArticulate(inside);
 function indicesCanArticulate(arr){return arr&&arr.length>=12;}

 if(isMulti){
  // Build articulated ragdoll segments split by driver bone along the limb chain!
  const b0=l.at; // proximal bone (5/11 thigh, 6/12 shin, 8/14 upperArm, 9/15 forearm)
  const segCount=l.rank===3?2:2; // rank 3: proximal+distal(with extremity), rank 2: mid+extremity
  const j0=f.r[b0].getWorldPosition(V());
  const j1=f.r[b0+1]?f.r[b0+1].getWorldPosition(V()):j0.clone().add(V(0,-0.32,0));
  let j2;
  if(l.rank===3&&f.r[b0+2]){
   j2=f.r[b0+2].getWorldPosition(V());
  }else{
   // Distal tip past ankle/wrist
   const dir=delta(j1,j0);
   if(dir.lengthSq()<1e-4)dir.set(0,-0.16,0);
   else dir.normalize().multiplyScalar(l.group==='leg'?0.18:0.15);
   j2=j1.clone().add(dir);
  }
  const nodes=[j0.clone(),j1.clone(),j2.clone()];
  const skinIdxA=base.attributes.skinIndex;
  const segBuckets=[[],[]];
  const triMap=(vIdx)=>{
   const rawB=skinIdxA.getX(vIdx);
   const db=(typeof driverBoneOf==='function')?driverBoneOf(f,base,rawB):(f.hero?mh.driver[rawB]:rawB);
   if(l.rank===3)return db===b0?0:1;
   return db===b0?0:1;
  };
  for(let t=0;t<inside.length;t+=3){
   const a0=inside[t],a1=inside[t+1],a2=inside[t+2];
   const sId=(triMap(a0)+triMap(a1)+triMap(a2))>=2?1:0;
   segBuckets[sId].push(a0,a1,a2);
  }
  // Fallback if one bucket is empty: split geometrically by projection onto (j0->j1)
  if(!segBuckets[0].length||!segBuckets[1].length){
   segBuckets[0].length=0;segBuckets[1].length=0;
   const axis=delta(j1,j0);const lenSq=max(1e-4,axis.lengthSq());
   for(let t=0;t<inside.length;t+=3){
    const a0=inside[t],a1=inside[t+1],a2=inside[t+2];
    const vw=f.skin.getVertexPosition(a0,V()).applyMatrix4(f.skin.matrixWorld);
    const proj=vw.sub(j0).dot(axis)/lenSq;
    (proj<0.92?segBuckets[0]:segBuckets[1]).push(a0,a1,a2);
   }
  }
  const mat=getSeveredLimbMat(f.hero);
  const segs=[];
  const rgb=[0,0,0];
  for(let si=0;si<2;si++){
   const segRoot=new T.Group();
   const pA=nodes[si],pB=nodes[si+1];
   const initDir=delta(pB,pA).normalize();
   const initQ=new T.Quaternion().setFromUnitVectors(ey,initDir);
   const invInitQ=initQ.clone().invert();
   segRoot.position.copy(pA);
   segRoot.quaternion.copy(initQ);
   (u?cellar:city).add(segRoot);
   const bucket=segBuckets[si];
   if(bucket.length){
    const lmap=new Map(),pos=[],col=[],idx=[];
    const vLocs=[];
    const addV=(vi)=>{
     if(!lmap.has(vi)){
      const vw=f.skin.getVertexPosition(vi,V()).applyMatrix4(f.skin.matrixWorld).sub(pA).applyQuaternion(invInitQ);
      lmap.set(vi,vLocs.length);vLocs.push(vw);
      pos.push(vw.x,vw.y,vw.z);
      _bakeSeveredColor(vi,base,f,actor,rimSet.has(vi),rgb);
      col.push(rgb[0],rgb[1],rgb[2]);
     }
     return lmap.get(vi);
    };
    for(let k=0;k<bucket.length;k++)idx.push(addV(bucket[k]));
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(col,3));
    geo.setIndex(idx);geo.computeVertexNormals();
    const mesh=new T.Mesh(geo,mat);mesh.userData.borrowedMat=true;
    segRoot.add(mesh);
    // Attach cut cap + single-mesh bone stump to proximal segment (si===0)
    if(si===0){
     for(const edge of Object.values(rim)){
      const capEdge=[];
      for(const ei of edge){addV(ei);capEdge.push(ei);}
      if(capEdge.length>=4){
       const cap=makeCap(segRoot,capEdge);
       cap.userData.fit((i,v)=>v.copy(vLocs[lmap.get(i)]));
       if(typeof makeBoneStump==='function'){
        const ctr=V(),nrm=V(),a0=V(),b1=V();
        for(const i of capEdge)ctr.add(vLocs[lmap.get(i)]);
        ctr.multiplyScalar(1/capEdge.length);
        for(let k=0;k+1<capEdge.length;k+=2){
         a0.subVectors(vLocs[lmap.get(capEdge[k])],ctr);
         b1.subVectors(vLocs[lmap.get(capEdge[k+1])],ctr);
         nrm.add(a0.cross(b1));
        }
        if(nrm.lengthSq()<1e-6)nrm.set(0,-1,0);else nrm.normalize();
        const rad=l.group==='leg'?.019:.014,len=l.group==='leg'?.060:.046;
        const stump=makeBoneStump(segRoot,rad,len);
        fitBoneStump(stump,ctr,nrm);
       }
      }
     }
    }
   }
   // Attach boot to distal leg segment (si===1)
   if(si===1&&l.group==='leg'){
    const bootIdx=l.side<0?7:13;
    if(f.r[bootIdx]&&f.r[bootIdx].visible){
     const tmpG=new T.Group();
     detachMesh(tmpG,f.r[bootIdx],pA);
     for(const ch of [...tmpG.children]){
      ch.position.applyQuaternion(invInitQ);
      ch.quaternion.premultiply(invInitQ);
      segRoot.add(ch);
     }
    }
   }
   segs.push({root:segRoot,initDir,initQ});
  }
  // Remove unused placeholder root group (segments are directly in city/cellar)
  detachObj(root);
  const ragRoot=new T.Group();
  (u?cellar:city).add(ragRoot);
  for(const sg of segs)ragRoot.add(sg.root);
  // Initialize Verlet prev positions with blast velocity + slight angular kick
  const prev=nodes.map((nd,k)=>{
   const vel=out.clone();
   vel.x+=ran(-0.8,0.8)*(k+1)*0.45;
   vel.y+=ran(-0.4,0.9)*(k+1)*0.35;
   vel.z+=ran(-0.8,0.8)*(k+1)*0.45;
   return nd.clone().addScaledVector(vel,-fixedStep);
  });
  const restLen=[max(0.08,nodes[0].distanceTo(nodes[1])),max(0.08,nodes[1].distanceTo(nodes[2]))];
  const hingeType=l.group==='leg'?(l.rank===3?'knee':'ankle'):(l.rank===3?'elbow':'wrist');
  // Capture anatomical hinge bend axis in world space from character facing
  const bendDir=V(0,0,hingeType==='knee'?1:-1).applyQuaternion(f.root.quaternion).normalize();
  if(typeof spawnBoneShards==='function')spawnBoneShards(c,u,l.core?8:5,1);
  looseParts.push({
   root:ragRoot,u,velocity:out,spin:V(),samples:[V()],age:0,life:56,contact:false,
   ragChain:{nodes,prev,restLen,segs,hingeType,bendDir,side:l.side||1,settled:false}
  });
  if(looseParts.length>24)removePart(looseParts.shift());
  return;
 }

 // Single-segment severed limb (hand, foot, head, torso)
 const lookup=new Map(),pos=[],col=[],indices=[],vertices=[],rgb=[0,0,0];
 function vertex(i){
  if(!lookup.has(i)){
   let v=f.skin.getVertexPosition(i,V()).applyMatrix4(f.skin.matrixWorld).sub(c);
   lookup.set(i,vertices.length);vertices.push(v);v.toArray(pos,pos.length);
   _bakeSeveredColor(i,base,f,actor,rimSet.has(i),rgb);
   col.push(rgb[0],rgb[1],rgb[2]);
  }
  return lookup.get(i)
 }
 for(let i of inside)indices.push(vertex(i));
 for(let ids of Object.values(rim))for(const i of ids)vertex(i);
 if(indices.length){
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(col,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  const m=new T.Mesh(geo,getSeveredLimbMat(f.hero));
  m.userData.borrowedMat=true;
  root.add(m);
  for(let edge of Object.values(rim)){
   const cap=makeCap(root,edge);
   cap.userData.fit((i,v)=>v.copy(vertices[lookup.get(i)]));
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
 if(typeof spawnBoneShards==='function')spawnBoneShards(c,u,l.core?8:5,l.core?1.2:1);
 if(l.group==='head'){
  detachMesh(root,f.head,c);if(l===cervical)detachMesh(root,f.collar,c)
 }
 if(l.group==='body'||l.group==='leg')for(const i of [7,13]){
  if(l.core||(i===7?-1:1)===l.side)detachMesh(root,f.r[i],c)
 }
 const samples=[V()];
 for(let i=0;i<vertices.length;i+=max(1,Math.floor(vertices.length/18)))samples.push(vertices[i]);
 if(l.group==='head')samples.push(V(0,.118,0),V(0,-.077,0),V(.087,0,0),V(-.087,0,0));
 looseParts.push({root,u,velocity:out,spin:V(ran(-8,8),ran(-7,7),(l.side||1)*ran(6,10)),samples,age:0,life:56,contact:false});
 if(looseParts.length>24)removePart(looseParts.shift())
}
function loseLimb(a,l,origin){
 if(!l||missing(a,l))return false;
 // v0.35 setting «Расчленёнка»: OFF keeps damage/death but never detaches limbs or heads
 if(typeof prefs!=='undefined'&&prefs.dismember===false)return false;
 const f=liveRig(a),u=a.under||0;
 separatePart(f,l,origin,u,a);
 a.loss=(a.loss||0)|l.flag;applyLoss(f,a.loss);
 if(typeof stripBandagesOnLoss==='function')stripBandagesOnLoss(a,f);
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
 const mz=recordMicroZoneHit(a,mark,power||24);
 if(az){
  st=getZoneState(a,az);
  st.hits++;st.damaged=true;
  st.hp=max(0,st.hp-(power||24)*1.45);
 }
 const stress=a.limbHits||(a.limbHits={});
 const score=stress[l.flag]=(stress[l.flag]||0)+(bullet?1:power/26);
 // v0.27: moderated dismemberment (middle ground between v0.25 and v0.26)
 const threshold=l.core?4.5:(l.rank===1?1.6:l.rank===2?2.6:3.2);
 const h=a.holes?.[0];
 if(h&&!h.edge&&az){
  h.zoneId=az.id;h.zoneCode=az.code;h.zoneLabel=az.label;h.boneKey=az.boneKey;
 }
 // v0.27: a single ordinary bullet stays a small wound; the zone deepens only after repeated hits
 const heavyZone=st&&(st.hits>=3||(st.hits>=2&&st.hp<=az.maxHp*.45));
 if(score>=threshold+.5||power>=42||heavyZone){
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
 if(score<threshold&&(!st||st.hp>0)&&(!mz||mz.ringSum<8))return false;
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
  if(l.core&&(force<.68||distance>.95))continue;
  options.push({l,d:distance})
 }
 options.sort((a,b)=>a.d-b.d);
 const chosen=[];
 // Record blast shrapnel destruction across ALL exposed body parts (legs, arms, torso, head)
 for(const option of options.slice(0,5)){
  const l=option.l,rp=rest[l.at];
  if(rp)recordMicroZoneHit(a,{x:rp.x,y:l.level||rp.y,z:rp.z,bone:l.at},force*65);
 }
 // v0.26: Lower blast dismemberment threshold so close grenades/artillery reliably sever 1-2 limbs!
 // v0.27: close direct blasts still sever, medium-range blasts no longer dismember constantly
 const maxSever=force>.76?2:force>.50?1:0;
 for(const option of options){
  if(chosen.length>=maxSever)break;
  const l=option.l;
  if(chosen.some(z=>limbChain(l,z)||z.group==='body'&&l.group==='leg'||l.group==='body'&&z.group==='leg'))continue;
  if(loseLimb(a,l,origin))chosen.push(l)
 }
}
// For a core injury the player decides whether to rejoin the body with wounds or fully heal.
function rejoin(){
 if(!vital(p))return;
 if(bothArmsCompletelyGone(p)){
  p.loss&=~(256|512|1|2|16|32);
  if(p.limbHits)for(const fl of [256,512,1,2,16,32])delete p.limbHits[fl];
  if(p.zoneState)for(const z of ANATOMY_ZONES)if(z.regFlag&(256|512|1|2|16|32))delete p.zoneState[z.code];
  for(const h of p.holes||[])if(h.edge&(256|512|1|2|16|32)){h.rejoined=h.edge;h.edge=0;h.r=.055}
 }
 if(p.loss&(headBits|131072)){
  p.loss&=~(headBits|131072);
  for(const l of regions)if(l.core&&(l.flag&(headBits|131072))&&p.limbHits)delete p.limbHits[l.flag];
  if(p.zoneState)for(const z of ANATOMY_ZONES)if(z.region.core&&(z.regFlag&(headBits|131072)))delete p.zoneState[z.code];
  for(const h of p.holes||[])if(h.edge&(headBits|131072)){
   const z=byFlag[h.edge];
   h.y=z.level-.006;h.z=z.group==='head'?-.066:-.092;h.x=0;h.r=.061;h.rejoined=z.flag;h.edge=0
  }
 }
 applyLoss(player,p.loss);p.duty=null
}
