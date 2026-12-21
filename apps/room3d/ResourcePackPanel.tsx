import React,{useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {useLocalBackHandler} from '../../hooks/useLocalBackHandler';
import {downloadResourcePack,pauseResourcePack,resourcePacks,resourcePackStatus,subscribeResourcePacks,packImageURL,isPackResource,resourcePackTransfers,subscribePackTransfers,type ResourcePack} from './resourcePacks';
import './resourcePacks.css';
import { useLanguage, LanguageProvider } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

const statusReads=new Map<string,Promise<boolean>>();
function installedStatus(id:string){
 let read=statusReads.get(id);if(!read){read=resourcePackStatus(resourcePacks.find(p=>p.id===id)!).then(status=>status.installed).finally(()=>statusReads.delete(id));statusReads.set(id,read);}return read;
}
export function useResourcePackInstalled(id:string){
 const [installed,setInstalled]=useState(false);
 useEffect(()=>{let stopped=false;const refresh=()=>{installedStatus(id).then(value=>{if(!stopped)setInstalled(value);}).catch(()=>{});};refresh();const off=subscribeResourcePacks(refresh);window.addEventListener('focus',refresh);return()=>{stopped=true;off();window.removeEventListener('focus',refresh);};},[id]);
 return installed;
}

function DownloadDialog({pack,update,onClose}:{pack:ResourcePack;update:boolean;onClose:(use:boolean)=>void}){
  const { t } = useLanguage();
 const dialog=useRef<HTMLDialogElement>(null),alive=useRef(true);
 const [progress,setProgress]=useState(resourcePackTransfers),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const downloading=progress[pack.id]!==undefined;
 const cancel=()=>{pauseResourcePack(pack.id);onClose(update);};
 useLocalBackHandler(()=>{cancel();return true;},70);
 useEffect(()=>{alive.current=true;dialog.current?.showModal();const off=subscribePackTransfers(()=>setProgress(resourcePackTransfers()));return()=>{alive.current=false;off();};},[]);
 const confirm=async()=>{
  setBusy(true);setError('');
  try{await downloadResourcePack(pack);if(alive.current)onClose(true);}
  catch(e){if(alive.current)setError(e instanceof DOMException&&e.name==='QuotaExceededError'?t('auto_6fea541a'):e instanceof DOMException&&e.name==='AbortError'?t('auto_55944bff'):e instanceof Error?e.message:t('auto_ff4d7244'));}
  finally{if(alive.current)setBusy(false);}
 };
 return <dialog ref={dialog} className="home-resource-dialog" aria-label={t('auto_ca945f0d')} onCancel={event=>{event.preventDefault();cancel();}}>
  <h2>{update?t('auto_8a31dae9'):t('auto_49d1ec45')}</h2>
  <p>{pack.name} · {(pack.bytes/1_000_000).toFixed(2)} MB</p>
  <p>{t('auto_b54ecb72')}</p>
  {downloading&&<><progress aria-label={t('auto_f3cd4cf4')} value={progress[pack.id]} max={pack.bytes}/><p role="status">{tx('正在下载 {p}%', { p: Math.floor(progress[pack.id]/pack.bytes*100) })}</p></>}
  {error&&<p role="alert">{error}</p>}
  <div className="home-resource-actions"><button onClick={cancel}>{downloading?t('auto_7115f2e2'):update?t('auto_479fcc1c'):t('cancel')}</button><button disabled={busy} onClick={()=>void confirm()}>{busy?t('auto_65188d08'):t('auto_f526c899')}</button></div>
 </dialog>;
}

let dismiss:(()=>void)|undefined;
/** A gray asset tile resumes its requested action only after a complete download. */
export async function confirmResourcePack(id:string,signal?:AbortSignal):Promise<boolean>{
 const pack=resourcePacks.find(p=>p.id===id);if(!pack||signal?.aborted)return false;
 const status=await resourcePackStatus(pack).catch(()=>({installed:false,update:false}));if(signal?.aborted)return false;
 if(status.installed&&!status.update)return true;
 dismiss?.();
 return new Promise(resolve=>{
  const previous=document.activeElement as HTMLElement|null,host=document.createElement('div');document.body.append(host);const root=createRoot(host);
  let closed=false;
  const close=(use:boolean)=>{if(closed)return;closed=true;signal?.removeEventListener('abort',abort);if(dismiss===abort)dismiss=undefined;root.unmount();host.remove();if(previous?.isConnected)previous.focus();resolve(use&&!signal?.aborted);};
  const abort=()=>{pauseResourcePack(id);close(false);};
  dismiss=abort;signal?.addEventListener('abort',abort,{once:true});root.render(<LanguageProvider><DownloadDialog pack={pack} update={status.installed} onClose={close}/></LanguageProvider>);
 });
}

export function PackImage({src,...props}:React.ImgHTMLAttributes<HTMLImageElement>&{src:string}){
 const [url,setURL]=useState('');
 useEffect(()=>{if(!isPackResource(src))return;let stopped=false,release=()=>{};setURL('');packImageURL(src).then(value=>{if(stopped)value.release();else{release=value.release;setURL(value.url);}}).catch(()=>{});return()=>{stopped=true;release();};},[src]);
 return <img {...props} src={isPackResource(src)?url||undefined:src}/>;
}
