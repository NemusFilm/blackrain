'use strict';
function scarAttribute(g){
 g.setAttribute('scar',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count*2),2));
 return g
}
function surfaceShader(shader){
 shader.vertexShader='attribute vec2 scar;varying vec2 scarShade;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nscarShade=scar;');
 shader.fragmentShader='varying vec2 scarShade;\n'+shader.fragmentShader
}
function releaseWounds(f){
 for(const m of f.interior||[]){m.removeFromParent();m.geometry.dispose();m.material.dispose()}
 f.interior=[];f.trailKey=null;
 const base=f.hero?mainSuit:skinGeo;
 if(f.skin.geometry!==base)f.skin.geometry.dispose();
 f.skin.geometry=base;
 if(f.faceBase){
  const face=f.head.userData.face.mesh;
  if(face.geometry!==f.faceBase)face.geometry.dispose();
  face.geometry=f.faceBase
 }
}
function applyLoss(f,flags=0){
 flags&=262143;
 if((f.loss||0)===flags&&f.covered===!!prefs.less)return;
 f.loss=flags;f.covered=!!prefs.less;
 releaseWounds(f);
 for(const c of f.caps||[]){c.removeFromParent();c.material.dispose();c.geometry.dispose()}
 f.caps=[];componentVisibility(f);
 if(!flags)return;
 const base=f.hero?mainSuit:skinGeo;
 const {inside,rim}=partition(base,f.hero,flags,false);
 const geo=base.clone();geo.setIndex(inside);f.skin.geometry=geo;
 if(base.attributes.clay)geo.setAttribute('clay',base.attributes.clay);
 for(const [flag,edge] of Object.entries(rim)){
  const cap=makeCap(f.root,edge);cap.userData.region=Number(flag);
  cap.userData.refresh=()=>cap.userData.fit((i,v)=>f.skin.getVertexPosition(i,v));
  f.caps.push(cap)
 }
}
function randomDetail(i){const q=sin(39.173*i+.31)*23847.719;return q-Math.floor(q)}
// Each recess follows the remaining boundary triangles after skinning. Three bands
// join the outer fabric to a recessed, irregular base with the same animated rim.
function cavity(f,skin,pairs,radius){
 const N=pairs.length,points=pairs.map(()=>V()),geo=new T.BufferGeometry(),indices=[];
 const position=new T.BufferAttribute(new Float32Array((N*3+1)*3),3).setUsage(T.DynamicDrawUsage);
 const colors=new T.BufferAttribute(new Float32Array((N*3+1)*3),3);
 for(let i=0;i<N;i++){
  const t=randomDetail(pairs[i]);
  colors.setXYZ(i,.052+t*.115,.002,.004);
  colors.setXYZ(i+N,.136+t*.128,.006+t*.018,.012+t*.021);
  colors.setXYZ(i+N*2,.021+t*.045,.001,.003);
  if(i%2===0){
   for(let j of [i,i+N])indices.push(j,j+1,j+N,j+N,j+1,j+N+1);
   indices.push(i+2*N,i+2*N+1,N*3)
  }
 }
 colors.setXYZ(N*3,.009,0,.001);
 geo.setAttribute('position',position);geo.setAttribute('color',colors);geo.setIndex(indices);
 const mesh=new T.Mesh(geo,tissueSurface());mesh.frustumCulled=false;skin.parent.add(mesh);f.interior.push(mesh);
 const center=V(),normal=V(),work=V(),a=V(),b=V();
 mesh.userData.fit=()=>{
  center.set(0,0,0);normal.set(0,0,0);
  for(let i=0;i<N;i++)center.add(skin.getVertexPosition(pairs[i],points[i]));
  center.multiplyScalar(1/N);
  for(let i=0;i<N;i+=2)normal.add(a.subVectors(points[i],center).cross(b.subVectors(points[i+1],center)));
  normal.normalize().negate();
  const depth=min(.031,radius*.49);
  for(let i=0;i<N;i++){
   const n=randomDetail(pairs[i])*.78;
   position.setXYZ(i,points[i].x,points[i].y,points[i].z);
   work.copy(points[i]).lerp(center,.12+n*.21).addScaledVector(normal,depth*(.16+.24*n));
   position.setXYZ(i+N,work.x,work.y,work.z);
   work.copy(points[i]).lerp(center,.39+n*.29).addScaledVector(normal,depth*(.52+.23*n));
   position.setXYZ(i+2*N,work.x,work.y,work.z);
  }
  work.copy(center).addScaledVector(normal,depth);position.setXYZ(3*N,work.x,work.y,work.z);
  position.needsUpdate=true;geo.computeVertexNormals()
 }
}
function tissueSurface(){
 const mat=capMaterial();
 mat.shininess=61;mat.specular.setHex(0x916f69);
 mat.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 localFibers;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlocalFibers=position;');
  s.fragmentShader='varying vec3 localFibers;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 F=localFibers*270.;
   float wave=sin(F.x+F.z*.29+1.8*sin(.49*F.y+.7*sin(.47*F.x)));
   float mottling=sin(F.y+F.z*.73+2.7*wave);
   float rim=1.-abs(dot(normal,normalize(vViewPosition)));
   outgoingLight*=.86+.102*wave+.084*mottling;
   outgoingLight+=vec3(.083,.047,.037)*pow(rim,3.)*(.8+.20*mottling);
   #include <opaque_fragment>`)
 };
 return mat
}
// Dynamic soft loops, anchored at both ends in the animated abdominal wall.
function exposeAbdomen(f,id){
 for(let layer=0;layer<3;layer++){
  const n=14,rings=n*3,m=10,geo=new T.BufferGeometry(),idx=[];
  const position=new T.BufferAttribute(new Float32Array((rings+1)*m*3),3).setUsage(T.DynamicDrawUsage);
  const colors=new T.BufferAttribute(new Float32Array((rings+1)*m*3),3);
  for(let j=0;j<=rings;j++)for(let k=0;k<m;k++){
   let i=j*m+k,t=.73+.18*cos(j*.84+k*.6)+.13*randomDetail(i*4+layer);
   colors.setXYZ(i,t*(.245-.028*layer),t*.027,t*.023);
   const next=j*m+(k+1)%m;
   if(j)idx.push(i-m,next-m,i,next-m,next,i)
  }
  geo.setAttribute('position',position);geo.setAttribute('color',colors);geo.setIndex(idx);
  const obj=new T.Mesh(geo,tissueSurface());obj.frustumCulled=false;f.root.add(obj);f.interior.push(obj);
  const pts=Array.from({length:n+1},()=>V()),prev=pts.map(()=>V()),A=V(),B=V(),q=V(),v=V(),tangent=V(),u=V(),w=V();
  const rail=new T.CatmullRomCurve3(pts),smooth=Array.from({length:rings+1},()=>V());
  const len=(.284+layer*.103)/n,side=V(),out=V(),mid=V(),inv=new T.Matrix4();
  let last=-1;
  obj.userData.fit=()=>{
   const bone=f.r[1];
   mid.copy(f.skin.getVertexPosition(id,q)).applyMatrix4(f.root.matrixWorld);
   side.set(1,0,0).transformDirection(bone.matrixWorld);
   out.set(0,0,-1).transformDirection(bone.matrixWorld);
   A.copy(mid).addScaledVector(side,-.036+layer*.012).addScaledVector(out,-.014);
   B.copy(mid).addScaledVector(side,.011+layer*.014).addScaledVector(out,-.01);
   const start=last<0||last>now||A.distanceTo(pts[0])>.53;
   if(start){
    for(let j=0;j<=n;j++){
     const k=j/n;
     pts[j].lerpVectors(A,B,k).addScaledVector(side,-.038*sin(k*TAU)+.01*layer*sin(k*PI)).addScaledVector(out,(.064+.017*layer)*sin(PI*k));
     pts[j].y-=sin(PI*k)*(.098+.052*layer);
     prev[j].copy(pts[j])
    }
   }
   const d=clamp(now-last,0,.033);last=now;
   if(d>0)for(let j=1;j<n;j++){
    v.subVectors(pts[j],prev[j]).multiplyScalar(.902).clampLength(0,.032);prev[j].copy(pts[j]);
    pts[j].add(v);pts[j].y-=9.81*d*d
   }
   const base=f.root.position.y+.016;
   pts[0].copy(A);pts[n].copy(B);
   for(let k=0;k<9;k++){
    for(let i=0;i<n;i++){
     const j=k%2?n-1-i:i;
     v.subVectors(pts[j+1],pts[j]);
     v.multiplyScalar((1-len/max(v.length(),1e-6))*(j===0||j===n-1?1:.5));
     if(j)pts[j].add(v);if(j<n-1)pts[j+1].sub(v)
    }
    for(let j=1;j<n;j++){
     const h=j/n,s=sin(PI*h);
     const q0=pts[j];
     const reach=.061+.014*layer;
     const depth=v.subVectors(q0,mid).dot(out);
     const arc=reach*min(1,s*1.86);
     if(depth<arc)q0.addScaledVector(out,(arc-depth)*.79);
     const separation=v.subVectors(q0,mid).dot(side);
     const curl=-.038*sin(h*TAU)+.032*(layer-1)*s+.012*sin(h*PI*3+layer)*s;
     q0.addScaledVector(side,(curl-separation)*.044);
     q0.lerp(v.lerpVectors(pts[j-1],pts[j+1],.5),.082);
     q0.y=max(q0.y,base)
    }
   }
   inv.copy(f.root.matrixWorld).invert();
   for(let j=0;j<=rings;j++)rail.getPoint(j/rings,smooth[j]);
   u.copy(out);
   for(let j=0;j<=rings;j++){
    tangent.subVectors(smooth[min(rings,j+1)],smooth[max(0,j-1)]).normalize();
    u.addScaledVector(tangent,-u.dot(tangent));
    if(u.lengthSq()<1e-5)u.crossVectors(tangent,abs(tangent.z)>.89?ex:ez);
    u.normalize();w.crossVectors(tangent,u).normalize();
    const rad=(.0131+.0009*cos(j*1.18+layer)+.0013*sin(j*.37+layer))*(.7+.3*min(1,j/4,(rings-j)/4));
    for(let k=0;k<m;k++){
     q.copy(smooth[j]).addScaledVector(u,rad*cos(TAU*k/m)).addScaledVector(w,rad*sin(TAU*k/m)).applyMatrix4(inv);
     position.setXYZ(j*m+k,q.x,q.y,q.z)
    }
   }
   position.needsUpdate=true;geo.computeVertexNormals()
  }
 }
}
function woundMesh(f,base,skin,history,face){
 if(!history.length)return;
 const src=base.attributes,geo=base.clone(),g=geo.attributes;
 if(src.clay)geo.setAttribute('clay',src.clay);
 const mask=face?null:cutRegions(base,f.hero);
 const cuts=new Int32Array(src.position.count),pits=[];
 let belly=-1;
 const p0=V(),pt=V(),normal=V(),deformed=V();
 for(const h of history){
  if(face){
   if(h.ids&&h.weights){
    p0.set(0,0,0);
    for(let k=0;k<3;k++)p0.addScaledVector(pt.fromBufferAttribute(src.position,h.ids[k]),h.weights[k])
   }else p0.set((.511-h.uv[0])/2.5,(h.uv[1]-.554)/2.58,-.092)
  }else p0.set(h.x,h.y,h.z);
  const deep=!!h.deep||h.r>.092,rad=face?min(.045,h.r*.59):h.r;
  let best=Infinity,nearest=-1;
  const gap=deep&&!face&&rad>=.038;
  if(gap)pits.push(rad);
  for(let i=0;i<src.position.count;i++){
   if(mask&&f.loss&mask[i])continue;
   pt.fromBufferAttribute(src.position,i);
   if(h.rejoined&&(abs(pt.x)>.18||mask[i]&4095))continue;
   const d=h.rejoined?abs(pt.y-p0.y):pt.distanceTo(p0);
   if(d<best){best=d;nearest=i}
   if(d>rad*1.36)continue;
   const ratio=d/max(.001,rad)+.15*(randomDetail(i)-.5),intensity=clamp(1.2-ratio);
   g.scar.setXY(i,max(g.scar.getX(i),intensity),max(g.scar.getY(i),deep?intensity:0));
   if(gap&&ratio<.46)cuts[i]=pits.length;
   const depth=(deep?min(face?.017:.034,.5*rad):min(.006,rad*.114))*intensity*intensity;
   const delta0=pt.distanceTo(deformed.fromBufferAttribute(g.position,i));
   if(depth>delta0){
    normal.fromBufferAttribute(src.normal,i);
    pt.fromBufferAttribute(src.position,i).addScaledVector(normal,-depth);
    g.position.setXYZ(i,pt.x,pt.y,pt.z)
   }
  }
  if(nearest>=0&&best<rad*1.5){
   g.scar.setX(nearest,max(.77,g.scar.getX(nearest)));
   if(gap)cuts[nearest]=pits.length;
   if(h.open&&!face&&p0.z<0&&p0.y>.894&&p0.y<1.111&&abs(p0.x)<.134)belly=nearest
  }
 }
 if(!face){
  const input=f.loss?partition(base,f.hero,f.loss,false).inside:base.index.array;
  const tri=[],rings=pits.map(()=>[]);
  for(let j=0;j<input.length;j+=3){
   let a=input[j],b=input[j+1],c=input[j+2],A=cuts[a],B=cuts[b],C=cuts[c];
   if(!A&&!B&&!C)tri.push(a,b,c);
   else if(A&&!B&&!C)rings[A-1].push(b,c);
   else if(!A&&B&&!C)rings[B-1].push(c,a);
   else if(!A&&!B&&C)rings[C-1].push(a,b)
  }
  geo.setIndex(tri);
  for(let i=0;i<pits.length;i++)if(rings[i].length>=6)cavity(f,skin,rings[i],pits[i]);
  if(belly>=0)exposeAbdomen(f,belly)
 }
 geo.computeVertexNormals();geo.computeBoundingSphere();
 if(skin.geometry!==base)skin.geometry.dispose();
 skin.geometry=geo
}
function updateDamage(a,f){
 const marks=a.holes||[],first=marks[0];
 const key=[marks.length,f.loss,+!!prefs.less,first?.r,first?.time,+!!first?.deep,+!!first?.open].join('/');
 if(f.trailKey!==key||f.lastMark!==first){
  if(f.trailKey!==null&&f.trailKey!==undefined){
   f.covered=null;applyLoss(f,a.loss)
  }
  f.lastMark=first;f.trailKey=key;f.interior??=[];
  if(!prefs.less&&marks.length){
   woundMesh(f,f.hero?mainSuit:skinGeo,f.skin,marks.filter(h=>!h.uv&&!h.face&&!h.edge),false);
   if(f.hero&&f.head.visible){
    const face=f.head.userData.face.mesh;
    f.faceBase??=face.geometry;
    woundMesh(f,f.faceBase,face,marks.filter(h=>h.uv),true)
   }
   if(!f.hero&&f.head.visible)for(const h of marks)if(h.face){
    const dot=oval(f.head,0x540c0c,...h.face,h.r*.84,h.r*.79,h.r*.67);
    dot.geometry=dot.geometry.clone();dot.material=dot.material.clone();
    f.interior.push(dot)
   }
  }
 }
 if(f.interior?.length){
  f.root.updateMatrixWorld(true);
  for(const m of f.interior)m.userData.fit?.()
 }
}
function fragmentTissue(a,f,h){
 if(prefs.less||h.edge||!h.deep)return;
 const point=bleedPos(a,f);if(!point)return;
 const parent=a.under?cellar:city;
 for(let j=0;j<(prefs.low?2:4);j++){
  const root=group(parent);root.position.copy(point);
  const geo=new T.IcosahedronGeometry(.019+randomDetail(j)*.012,1);
  const P=geo.attributes.position;
  for(let i=0;i<P.count;i++){
   const k=.74+.31*sin(P.getX(i)*181+P.getY(i)*78+P.getZ(i)*112+j);
   P.setXYZ(i,k*P.getX(i),k*P.getY(i)*1.35,k*P.getZ(i)*.7)
  }
  geo.computeVertexNormals();
  root.add(new T.Mesh(geo,new T.MeshPhongMaterial({color:j%2?0x702120:0x521210,shininess:53})));
  looseParts.push({root,u:a.under||0,velocity:V(ran(-1.9,1.9),ran(.71,2.7),ran(-1.9,1.9)),spin:V(5,3,8),samples:[V()],age:0,life:15,contact:false,small:true});
  if(looseParts.length>28)removePart(looseParts.shift())
 }
}
