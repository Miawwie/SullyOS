import React, {useEffect, useRef, useState} from 'react';
import {ImageSquare} from '@phosphor-icons/react';
import {putImageBlob,useBlobRefUrl} from '../utils/blobRef';
import {processImageToBlob} from '../utils/file';
import {saveFriendFeedCover} from '../utils/friendFeedCover';
import './friendFeedCover.css';
import { useLanguage } from '../context/LanguageContext';

export function FriendFeedCoverLayer({value,onEdit}:{value?:string;onEdit?:()=>void}) {
  const { t } = useLanguage();
    const src=useBlobRefUrl(value),[failed,setFailed]=useState(false);
    useEffect(()=>setFailed(false),[src]);
    return <div className="ff-cover-layer">
        {src&&!failed&&<img className="ff-cover-image" src={src} alt={t('auto_95961419')} onError={()=>setFailed(true)}/>}
        {onEdit&&<button type="button" className="ff-cover-edit" aria-label={t('auto_0c150fab')} title={t('auto_716f48f4')} onClick={onEdit}/>}
    </div>;
}

export default function FriendFeedCoverEditor({ownerId,value,onBack,onSaved,onBusy}:{ownerId:string;value?:string;onBack:()=>void;onSaved:()=>void;onBusy:(value:boolean)=>void}) {
  const { t } = useLanguage();
    const [blob,setBlob]=useState<Blob>(),[reset,setReset]=useState(false),[preview,setPreview]=useState('');
    const saved=useBlobRefUrl(value),[busy,setBusy]=useState(false),[error,setError]=useState('');
    const alive=useRef(true),working=useRef(false);
    useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
    useEffect(()=>{if(!blob){setPreview('');return;}const url=URL.createObjectURL(blob);setPreview(url);return()=>URL.revokeObjectURL(url);},[blob]);
    const run=async(action:()=>Promise<void>)=>{if(working.current)return;working.current=true;setBusy(true);onBusy(true);setError('');
        try{await action();}catch(e){if(alive.current)setError(e instanceof Error?e.message:t('auto_82844da7'));}
        finally{working.current=false;onBusy(false);if(alive.current)setBusy(false);}
    };
    const select=(event:React.ChangeEvent<HTMLInputElement>)=>{
        const file=event.target.files?.[0];event.target.value='';if(!file)return;
        if(!['image/jpeg','image/png','image/webp','image/gif','image/avif'].includes(file.type)||file.size>10*1024*1024){setError(t('auto_391aa71a'));return;}
        void run(async()=>{const next=await processImageToBlob(file,{maxWidth:1600,quality:.85});if(alive.current){setBlob(next);setReset(false);}});
    };
    const save=()=>void run(async()=>{
        const image=reset?undefined:blob?await putImageBlob(blob):value;
        if(!alive.current)return;
        await saveFriendFeedCover(ownerId,image);
        // Release the navigation guard before returning to the parent page.
        onBusy(false);if(alive.current)onSaved();
    });
    const image=reset?'':preview||saved;
    return <div className="friend-feed-form ff-settings-page ff-cover-editor">
        <div className="ff-cover-preview">{image?<img src={image} alt={t('auto_8aa69306')}/>:<span>{t('auto_1068cf9b')}</span>}</div>
        <label className="ff-cover-upload"><ImageSquare size={20}/>{busy?t('auto_ce9fd54c'):t('auto_f40986d1')}<input type="file" aria-label={t('auto_852bc73d')} accept="image/jpeg,image/png,image/webp,image/gif,image/avif" disabled={busy} onChange={select}/></label>
        <p className="ff-setting-status">{t('auto_29100bdc')}</p>
        <button type="button" className="ff-setting-link" disabled={busy} onClick={()=>{setReset(true);setBlob(undefined);}}>{t('auto_3fc4b49f')}</button>
        {error&&<p role="alert" className="friend-feed-error">{error}</p>}
        <div className="friend-feed-form-actions"><button type="button" disabled={busy} onClick={onBack}>{t('cancel')}</button><button type="button" disabled={busy} className="friend-feed-primary" onClick={save}>{busy?t('auto_9ca32f98'):t('auto_1bf98394')}</button></div>
    </div>;
}
