export interface AudioMetadata {title:string;artist:string;album:string;genre:string;year:number|null;duration:number;artworkDataUrl?:string;}
const decodeText=(bytes:Uint8Array,encoding:number)=>{
  try{
    if(encoding===0)return new TextDecoder('iso-8859-1').decode(bytes).replace(/\0/g,'').trim();
    if(encoding===1)return new TextDecoder('utf-16').decode(bytes).replace(/\0/g,'').trim();
    if(encoding===2)return new TextDecoder('utf-16be').decode(bytes).replace(/\0/g,'').trim();
    return new TextDecoder('utf-8').decode(bytes).replace(/\0/g,'').trim();
  }catch{return '';}
};
function syncSafe(b:Uint8Array,at:number){return ((b[at]&127)<<21)|((b[at+1]&127)<<14)|((b[at+2]&127)<<7)|(b[at+3]&127);}
function readId3(bytes:Uint8Array){
  const result:{title?:string;artist?:string;album?:string;genre?:string;year?:number;artworkDataUrl?:string}={};
  if(bytes.length<10||String.fromCharCode(...bytes.slice(0,3))!=='ID3')return result;
  const version=bytes[3],tagSize=syncSafe(bytes,6),end=Math.min(bytes.length,10+tagSize);
  let offset=10;
  while(offset+10<=end){
    const id=String.fromCharCode(...bytes.slice(offset,offset+4));
    if(!/^[A-Z0-9]{4}$/.test(id))break;
    const size=version===4?syncSafe(bytes,offset+4):((bytes[offset+4]<<24)|(bytes[offset+5]<<16)|(bytes[offset+6]<<8)|bytes[offset+7]);
    if(size<=0||offset+10+size>end)break;
    const payload=bytes.slice(offset+10,offset+10+size);
    if(id==='APIC'&&payload.length>16&&!result.artworkDataUrl){
      const mimeEnd=payload.indexOf(0,1),mime=decodeText(payload.slice(1,mimeEnd),0).toLowerCase();
      if(mime==='image/jpeg'||mime==='image/png'||mime==='image/webp'){
        let descStart=mimeEnd+2;
        if(payload[0]===1||payload[0]===2){while(descStart+1<payload.length&&(payload[descStart]!==0||payload[descStart+1]!==0))descStart+=2;descStart+=2;}
        else{while(descStart<payload.length&&payload[descStart]!==0)descStart++;descStart++;}
        const image=payload.slice(descStart);
        if(image.length>0&&image.length<=512*1024){let binary='';for(let i=0;i<image.length;i+=0x8000)binary+=String.fromCharCode(...image.slice(i,i+0x8000));result.artworkDataUrl='data:'+mime+';base64,'+btoa(binary);}
      }
    }
    if(['TIT2','TPE1','TALB','TCON','TYER','TDRC'].includes(id)&&payload.length>1){
      const value=decodeText(payload.slice(1),payload[0]);
      if(id==='TIT2')result.title=value;
      if(id==='TPE1')result.artist=value;
      if(id==='TALB')result.album=value;
      if(id==='TCON')result.genre=value.replace(/^\(\d+\)/,'');
      if(id==='TYER'||id==='TDRC'){const year=Number(value.slice(0,4));if(year>1800&&year<3000)result.year=year;}
    }
    offset+=10+size;
  }
  return result;
}
export async function extractAudioMetadata(file:File):Promise<AudioMetadata>{
  const titleFromName=file.name.replace(/\.[^.]+$/,'');
  const head=new Uint8Array(await file.slice(0,2*1024*1024).arrayBuffer());
  const tags=readId3(head);
  const duration=await new Promise<number>(resolve=>{
    const audio=document.createElement('audio'),url=URL.createObjectURL(file);
    audio.preload='metadata';
    audio.onloadedmetadata=()=>{const d=Number.isFinite(audio.duration)?audio.duration:0;URL.revokeObjectURL(url);resolve(d);};
    audio.onerror=()=>{URL.revokeObjectURL(url);resolve(0);};
    audio.src=url;
  });
  return {title:tags.title||titleFromName,artist:tags.artist||'',album:tags.album||'',genre:tags.genre||'',year:tags.year||null,duration,artworkDataUrl:tags.artworkDataUrl};
}
export const formatAudioTime=(seconds:number)=>{
  if(!Number.isFinite(seconds)||seconds<0)return '—';
  return Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0');
};
export const formatBytes=(bytes:number)=>{
  if(!Number.isFinite(bytes)||bytes<=0)return '0 B';
  const units=['B','KB','MB','GB'],i=Math.min(Math.floor(Math.log(bytes)/Math.log(1024)),3);
  return (bytes/Math.pow(1024,i)).toFixed(i>1?1:0)+' '+units[i];
};
