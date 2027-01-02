(function(){
 function readManifestVersion(buffer){
  const bytes=new Uint8Array(buffer),d=new DataView(buffer);
  if(d.getUint16(0,true)!==3)throw new Error('Invalid Android binary manifest');
  let strings=[],resources=[];
  for(let pos=d.getUint16(2,true);pos+8<=bytes.length;){
   const type=d.getUint16(pos,true),hs=d.getUint16(pos+2,true),size=d.getUint32(pos+4,true);
   if(size<8||pos+size>bytes.length)throw new Error('Invalid Android manifest chunk');
   if(type===0x0001){
    const count=d.getUint32(pos+8,true),utf8=(d.getUint32(pos+16,true)&0x100)!==0;
    const start=pos+d.getUint32(pos+20,true);
    for(let i=0;i<count;i++){
     let q=start+d.getUint32(pos+hs+i*4,true),len;
     if(utf8){
      const readLen=()=>{let n=bytes[q++];if(n&0x80)n=((n&0x7f)<<8)|bytes[q++];return n;};
      readLen();len=readLen();
      strings.push(new TextDecoder('utf-8').decode(bytes.subarray(q,q+len)));
     }else{
      len=d.getUint16(q,true);q+=2;
      if(len&0x8000){len=((len&0x7fff)*65536)+d.getUint16(q,true);q+=2;}
      strings.push(new TextDecoder('utf-16le').decode(bytes.subarray(q,q+len*2)));
     }
    }
   }else if(type===0x0180){
    for(let q=pos+hs;q<pos+size;q+=4)resources.push(d.getUint32(q,true));
   }else if(type===0x0102){
    const ext=pos+16,name=d.getUint32(ext+4,true);
    if(strings[name]==='manifest'){
     const start=ext+d.getUint16(ext+8,true),step=d.getUint16(ext+10,true),count=d.getUint16(ext+12,true);
     for(let i=0;i<count;i++){
      const a=start+i*step,n=d.getUint32(a+4,true);
      if(resources[n]===0x0101021c||strings[n]==='versionName'){
       const raw=d.getUint32(a+8,true),dt=bytes[a+15],value=d.getUint32(a+16,true);
       if(raw!==0xffffffff)return strings[raw];
       if(dt===3)return strings[value];
      }
     }
    }
   }
   pos+=size;
  }
  throw new Error('Android manifest has no versionName');
 }
 window.BlackRainVersion=fetch('app_manifest.bin',{cache:'no-store'})
  .then(r=>{if(!r.ok)throw new Error('Cannot load app version: '+r.status);return r.arrayBuffer();})
  .then(readManifestVersion)
  .then(v=>{
   document.getElementById('ver').textContent=v+'\u00a0 / \u00a0АЛЬФА';
   document.title='Чёрный ливень '+v;
   return v;
  })
  .catch(e=>{console.error(e);return null;});
})();
