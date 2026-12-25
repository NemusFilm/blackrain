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
const vital=a=>!!(a.loss&(headBits|bodyBits));
const limbChain=(a,b)=>a.group===b.group&&a.side===b.side;
const missing=(a,z)=>!!(z.group==='leg'&&a.loss&bodyBits)||regions.some(b=>a.loss&b.flag&&limbChain(z,b)&&b.rank>=z.rank);
const lossName=a=>regions.filter(z=>a.loss&z.flag&&!(z.group==='leg'&&a.loss&bodyBits)&&!regions.some(b=>a.loss&b.flag&&limbChain(z,b)&&b.rank>z.rank)).map(z=>z.label).join(' · ');
const loneHand=a=>goneArms(a)===2?-1:1;
const liveRig=a=>a===p?player:a.model;
const looseParts=[],cutMap=new WeakMap();
function segment(bone,y){
 if(bone===4||y>1.392)return cranial;
 if(bone===3||y>=1.355)return cervical;
 if(bone>=5)return regions.find(l=>l.side&&l.at===bone);
 return byFlag[y<.932?16384:y<1.04?32768:y<1.156?65536:131072]
}
function zoneAt(mark){
 return mark.uv||mark.face||mark.bone===4?cranial:segment(mark.bone,mark.y)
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
  if(!m.isMesh||m.userData.boundary)return;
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
 const base=f.hero?mainSuit:skinGeo;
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
  for(let edge of Object.values(rim))makeCap(root,edge).userData.fit((i,v)=>v.copy(vertices[lookup.get(i)]))
 }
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
 if(looseParts.length>14)removePart(looseParts.shift())
}
function loseLimb(a,l,origin){
 if(!l||missing(a,l))return false;
 const f=liveRig(a),u=a.under||0;
 separatePart(f,l,origin,u);
 a.loss=(a.loss||0)|l.flag;applyLoss(f,a.loss);
 if(f.rag)updateRagMask(f);
 const j=l.core?(l.group==='head'?0:l.rank>=3?1:2):l.arm?3:4;
 a.injury[j]=1;a.bleed=min(3.5,(a.bleed||0)+.66);
 const cut=rest[l.at];
 wound(a,j,true,{bone:l.at,x:cut.x,y:l.level||cut.y,z:cut.z,edge:l.flag});
 if(a===p){
  if(l.arm){
   if(!p.hands)p.returnRifle=true;
   interruptReload();p.hands=true;p.aim=false;
   if(goneArms(p)===3)p.knife=false
  }
  if(l.core){p.duty=null;loseWeapon(true)}
  p.pain=max(80,p.pain);p.panic=max(38,p.panic);
  p.dodge=p.vault=p.press=p.swing=0;p.v=0;
  p.lastLoss=l.flag;buttons()
 }
 return true
}
function localTrauma(a,mark,bullet,bloody,power){
 if(!mark||!bloody||mark.bone==null||mark.edge)return false;
 const l=zoneAt(mark);
 if(!l||missing(a,l))return false;
 const stress=a.limbHits||(a.limbHits={});
 const score=stress[l.flag]=(stress[l.flag]||0)+(bullet?1:power/26);
 const threshold=l.core?4:3;
 if(score>=threshold-1||power>=40){
  const h=a.holes?.[0];
  if(h&&!h.edge){
   const fresh=!h.deep;h.deep=true;
   if(l.flag===32768&&h.z<0&&abs(h.x)<.134)h.open=true;
   h.r=max(h.r,h.open?.091:l.core?.068:.043);
   if(fresh)fragmentTissue(a,liveRig(a),h)
  }
 }
 if(score<threshold)return false;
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
 p.loss&=~(headBits|bodyBits);
 for(const l of regions)if(l.core&&p.limbHits)delete p.limbHits[l.flag];
 for(const h of p.holes||[])if(h.edge&(headBits|bodyBits)){
  const z=byFlag[h.edge];
  h.y=z.level-.006;h.z=z.group==='head'?-.066:-.092;h.x=0;h.r=.061;h.rejoined=z.flag;h.edge=0
 }
 applyLoss(player,p.loss);p.duty=null
}
