import { getProxyWorkerUrl } from '../proxyWorker';
import type { SavedMusicPlaylist, SavedMusicStorage, SavedMusicTrack } from './types';

const API='/api/saved-music';
const TOKEN_KEY='sully_saved_music_session_v1';
const workerUrl=()=>String((import.meta as any).env?.VITE_SAVED_MUSIC_WORKER_URL||getProxyWorkerUrl()).replace(/\/+$/,'');

export function consumeSavedMusicSession():boolean {
  if(typeof window==='undefined')return false;
  const match=window.location.hash.match(/(?:^#|&)saved-music-session=([a-f0-9]{64})(?:&|$)/);
  if(!match)return false;
  try{localStorage.setItem(TOKEN_KEY,match[1]);}catch{}
  window.history.replaceState(null,'',window.location.pathname+window.location.search);
  return true;
}
export function hasSavedMusicSession(){try{return !!localStorage.getItem(TOKEN_KEY);}catch{return false;}}
function token(){try{return localStorage.getItem(TOKEN_KEY)||'';}catch{return '';}}
export function connectSavedMusic(){window.location.href=workerUrl()+'/saved-music/auth/google';}

async function request<T>(path:string,init:RequestInit={}):Promise<T>{
  const headers=new Headers(init.headers||{});
  headers.set('Accept','application/json');
  const session=token();if(session)headers.set('Authorization','Bearer '+session);
  if(init.body&&!(init.body instanceof FormData)&&!headers.has('Content-Type'))headers.set('Content-Type','application/json');
  const response=await fetch(workerUrl()+API+path,{...init,headers,credentials:'omit',cache:'no-store'});
  const body=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(body?.error||('Saved Music HTTP '+response.status));
  return body as T;
}

export const savedMusicApi={
  session:()=>request<{connected:boolean;email?:string}>('/session'),
  disconnect:async()=>{await request<{ok:boolean}>('/session',{method:'DELETE'});try{localStorage.removeItem(TOKEN_KEY);}catch{}},
  library:()=>request<{songs:SavedMusicTrack[]}>('/library'),
  song:(id:number)=>request<{song:SavedMusicTrack}>('/library/'+id),
  storage:()=>request<{storage:SavedMusicStorage}>('/storage'),
  uploadInit:(file:File)=>request<{uploadId:string;uploadUrl:string}>('/upload/init',{method:'POST',body:JSON.stringify({name:file.name,mimeType:file.type||'application/octet-stream',size:file.size})}),
  cancelUpload:(uploadId:string)=>request<{ok:boolean}>('/upload/'+uploadId,{method:'DELETE'}),
  uploadComplete:(uploadId:string,driveFileId:string,file:File,meta:{title:string;artist:string;album:string;genre:string;year:number|null;duration:number})=>
    request<{song:SavedMusicTrack}>('/upload/complete',{method:'POST',body:JSON.stringify({uploadId,driveFileId,...meta})}),
  importUrl:(url:string)=>request<{song:SavedMusicTrack}>('/import-url',{method:'POST',body:JSON.stringify({url})}),
  saveArtwork:(id:number,dataUrl:string)=>request<{song:SavedMusicTrack}>('/artwork/'+id,{method:'POST',body:JSON.stringify({dataUrl})}),
  saveLyrics:(id:number,lyricsText:string,lyricTimings:number[])=>request<{song:SavedMusicTrack}>('/lyrics/'+id,{method:'PUT',body:JSON.stringify({lyricsText,lyricTimings})}),
  updateTrack:(id:number,patch:Partial<Pick<SavedMusicTrack,'title'|'artist'|'album'|'genre'|'year'|'duration'>>)=>request<{song:SavedMusicTrack}>('/library/'+id,{method:'PATCH',body:JSON.stringify(patch)}),
  deleteTrack:(id:number)=>request<{ok:boolean;trashed?:boolean}>('/library/'+id,{method:'DELETE'}),
  trash:()=>request<{songs:SavedMusicTrack[]}>('/trash'),
  restoreTrack:(id:number)=>request<{ok:boolean}>('/trash/'+id,{method:'POST'}),
  permanentlyDeleteTrack:(id:number)=>request<{ok:boolean}>('/trash/'+id,{method:'DELETE'}),
  favorite:(id:number,favorite:boolean)=>request<{ok:boolean}>('/favorites/'+id,{method:favorite?'POST':'DELETE'}),
  playbackUrl:(id:number)=>request<{url:string}>('/playback/'+id),
  playbackUrls:(ids:number[])=>request<{urls:Record<number,string>}>('/playback',{method:'POST',body:JSON.stringify({ids})}),
  history:(id:number,position:number,started=false)=>request<{ok:boolean}>('/history',{method:'POST',body:JSON.stringify({id,position,started})}),
  historyList:()=>request<{songs:SavedMusicTrack[]}>('/history'),
  playlists:()=>request<{playlists:SavedMusicPlaylist[]}>('/playlists'),
  createPlaylist:(name:string)=>request<{playlist:SavedMusicPlaylist}>('/playlists',{method:'POST',body:JSON.stringify({name})}),
  updatePlaylist:(id:number,patch:Partial<Pick<SavedMusicPlaylist,'name'|'description'|'trackIds'|'coverUrl'>>)=>request<{playlist:SavedMusicPlaylist}>('/playlists/'+id,{method:'PATCH',body:JSON.stringify(patch)}),
  deletePlaylist:(id:number)=>request<{ok:boolean}>('/playlists/'+id,{method:'DELETE'}),
  createShare:(kind:'song'|'playlist',id:number,expiresInDays:number|null)=>request<{id:number;url:string;token:string}>('/shares',{method:'POST',body:JSON.stringify({kind,id,expiresInDays})}),
  revokeShare:(id:number)=>request<{ok:boolean}>('/shares/'+id,{method:'DELETE'}),
};

export async function uploadWithProgress(
  file:File,
  meta:{title:string;artist:string;album:string;genre:string;year:number|null;duration:number},
  onProgress:(value:number)=>void,
  signal?:AbortSignal,
):Promise<SavedMusicTrack>{
  const init=await savedMusicApi.uploadInit(file);
  let uploaded:{id:string};
  try {
    uploaded=await new Promise<{id:string}>((resolve,reject)=>{
      const xhr=new XMLHttpRequest();
      xhr.open('PUT',init.uploadUrl);
      xhr.setRequestHeader('Content-Type',file.type||'application/octet-stream');
      xhr.upload.onprogress=e=>{if(e.lengthComputable)onProgress(Math.round(e.loaded/e.total*92));};
      xhr.onerror=()=>reject(new Error('Koneksi upload Google Drive terputus.'));
      xhr.onabort=()=>reject(new DOMException('Upload dibatalkan.','AbortError'));
      xhr.onload=()=>{
        if(xhr.status<200||xhr.status>=300){reject(new Error('Upload Google Drive gagal (HTTP '+xhr.status+').'));return;}
        try{const data=JSON.parse(xhr.responseText||'{}');if(!data.id)throw new Error('Drive tidak mengembalikan file ID.');resolve({id:String(data.id)});}
        catch(e){reject(e instanceof Error?e:new Error('Respons upload Google Drive tidak valid.'));}
      };
      if(signal){if(signal.aborted){xhr.abort();return;}signal.addEventListener('abort',()=>xhr.abort(),{once:true});}
      xhr.send(file);
    });
  } catch(error) {
    void savedMusicApi.cancelUpload(init.uploadId).catch(()=>{});
    throw error;
  }
  let result=await savedMusicApi.uploadComplete(init.uploadId,uploaded.id,file,meta);
  if((meta as any).artworkDataUrl){result=await savedMusicApi.saveArtwork(result.song.id,(meta as any).artworkDataUrl);}
  onProgress(100);
  return result.song;
}
