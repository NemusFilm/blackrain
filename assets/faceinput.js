'use strict';
// Store the unmodified local file and three normalised landmarks, never a flattened head.
let portraitDB,portraitPhoto,portraitURL,marks2D=[],stage2D,activePin=-1;
const facialUV=new T.Matrix3(),markTitles=['Центр глаза слева на фото','Центр глаза справа на фото','Линия смыкания губ по центру'];
const customMap={value:null},photoAmount={value:0},photoMatrix={value:facialUV};
function setProjection(points){
 // Eye and lip centres in 0.5's facialMesh, in original sampler space.
 const [L,R,M]=points;
 const xx=(R[0]-L[0])/.192,yx=(R[1]-L[1])/.192;
 const xy=(M[0]-(R[0]+L[0])/2)/.201,yy=(M[1]-(R[1]+L[1])/2)/.201;
 facialUV.set(xx,-xy,L[0]-xx*.415+xy*.583,-yx,yy,1-L[1]+yx*.415-yy*.583,0,0,1)
}
function attachPhoto(img,pts){
 const old=customMap.value;
 if(img){
  const t=new T.Texture(img);t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;
  t.anisotropy=4;setProjection(pts);customMap.value=t
 }else{facialUV.identity();customMap.value=null}
 if(old)old.dispose();
 photoAmount.value=Number(!!img);
 $('photoTitle').textContent=img?'ИЗМЕНИТЬ ЛИЦО':'ЛИЦО С ФОТО';
 $('removeFace').hidden=!img;
 if(loaded&&img&&!p.out){p.third=true;p.aim=false;p.pitch=0;p.yaw=turn(p.facing+PI);closeOrbit=true;buttons()}
}
function dbWrite(data){
 if(!portraitDB)return;
 const s=portraitDB.transaction('skin','readwrite').objectStore('skin');
 let req=data?s.put(data,'ethan'):s.delete('ethan');
 req.onerror=()=>alert('Не удалось сохранить фото на устройстве')
}
async function loadPicture(blob){
 let url=URL.createObjectURL(blob);
 const img=new Image();img.src=url;
 try{await img.decode()}finally{URL.revokeObjectURL(url)}
 return img
}
function initFace(){
 if(!window.indexedDB)return;
 const req=indexedDB.open('LivenPortrait',1);
 req.onupgradeneeded=()=>req.result.createObjectStore('skin');
 req.onsuccess=()=>{
  portraitDB=req.result;
  const r=portraitDB.transaction('skin').objectStore('skin').get('ethan');
  r.onsuccess=async()=>{if(r.result)try{
   const {pic,pts}=r.result;attachPhoto(await loadPicture(pic),pts)
  }catch(e){$('load').textContent='Выберите фото заново'}}
 }
}
function preset(w,h){
 const test=(W,H)=>abs(w/h-W/H)<.004;
 if(test(500,281))return [[248,59],[269,54],[263,79]].map(([x,y])=>[x/500,y/281]);
 if(abs(h-1872)<4&&abs(w-1056)<4)return [[503,186],[563,185],[533,251]].map(([x,y])=>[x/1056,y/1872]);
 if(test(941,1672))return [[437,167],[492,154],[474,219]].map(([x,y])=>[x/941,y/1672]);
 return []
}
function framePhoto(zoom){
 const img=portraitPhoto,can=$('pinboard'),w=img.naturalWidth,h=img.naturalHeight;
 const px=marks2D.map(pt=>pt[0]*w),py=marks2D.map(pt=>pt[1]*h);
 let x=w/2,y=h/2,size=max(w,h);
 if(zoom&&px.length===3){
  x=(px[0]+px[1])/2;y=(py[0]+py[2])/2;
  size=3.65*max(hypot(px[1]-px[0],py[1]-py[0]),hypot(px[2]-x,py[2]-py[0]),4)
 }
 stage2D={x,y,s:can.width/size};displayMarks()
}
function displayMarks(){
 const can=$('pinboard'),ctx=can.getContext('2d'),{x,y,s}=stage2D,n=can.width,img=portraitPhoto;
 ctx.fillStyle='#0c161b';ctx.fillRect(0,0,n,n);
 ctx.drawImage(img,n/2-x*s,n/2-y*s,img.width*s,img.height*s);
 marks2D.forEach(([u,v],k)=>{
  const X=n/2+(u*img.width-x)*s,Y=n/2+(v*img.height-y)*s;
  ctx.lineWidth=5;ctx.strokeStyle=k===activePin?'white':'#ffc077';
  ctx.beginPath();ctx.arc(X,Y,23,0,TAU);ctx.stroke();ctx.fillStyle=ctx.strokeStyle;
  ctx.beginPath();ctx.arc(X,Y,3,0,TAU);ctx.fill()
 });
 const ready=marks2D.length===3;
 $('photoApply').disabled=!ready;
 $('pinHelp').textContent=ready?'Проверьте метки на зрачках и на линии губ. Перетащите их для уточнения.':'Коснитесь точки '+(marks2D.length+1)+' из 3. '+markTitles[marks2D.length]
}
function pinAt(e){
 const b=$('pinboard').getBoundingClientRect(),{x,y,s}=stage2D,n=$('pinboard').width;
 return [clamp((x+((e.clientX-b.left)/b.width-.5)*n/s)/portraitPhoto.width),clamp((y+((e.clientY-b.top)/b.height-.5)*n/s)/portraitPhoto.height)]
}
$('pinboard').onpointerdown=e=>{
 const b=pinAt(e),len=marks2D.length;
 $('pinboard').setPointerCapture(e.pointerId);
 if(len<3)activePin=len;else{
  const ds=marks2D.map(a=>hypot((a[0]-b[0])*portraitPhoto.width,(a[1]-b[1])*portraitPhoto.height));
  activePin=ds.indexOf(min(...ds))
 }
 marks2D[activePin]=b;displayMarks()
};
$('pinboard').onpointermove=e=>{if(activePin!==-1){marks2D[activePin]=pinAt(e);displayMarks()}};
$('pinboard').onpointerup=$('pinboard').onpointercancel=()=>{activePin=-1;framePhoto(true)};
$('photoReset').onclick=()=>{marks2D=[];framePhoto(false)};
$('photoCancel').onclick=()=>{$('facePanel').hidden=true};
$('faceFile').onchange=async e=>{
 const pic=e.target.files[0];if(!pic)return;e.target.value='';
 try{
  if(pic.size>24000000)throw Error('Размер файла превышает 24 МБ');
  portraitPhoto=await loadPicture(pic);portraitURL=pic;
  marks2D=preset(portraitPhoto.width,portraitPhoto.height);
  $('facePanel').hidden=false;framePhoto(true)
 }catch(e){alert('Не удалось открыть фото. Выберите JPG или PNG до 24 МБ.')}
};
$('photoApply').onclick=()=>{
 if(marks2D.length!==3)return;
 const [l,r,m]=marks2D;
 if((r[0]-l[0])*(m[1]-l[1])-(r[1]-l[1])*(m[0]-l[0])<.00001){$('pinHelp').textContent='Проверьте порядок меток. Сначала глаз слева, затем справа и губы.';return}
 attachPhoto(portraitPhoto,marks2D);dbWrite({pic:portraitURL,pts:marks2D});
 $('facePanel').hidden=true;
 if(loaded&&!playing&&controlMode!=='menu')resume()
};
$('photoTitle').onclick=()=>$('faceFile').click();
$('removeFace').onclick=()=>{dbWrite(null);attachPhoto(null,null);portraitURL=portraitPhoto=null};
initFace()
