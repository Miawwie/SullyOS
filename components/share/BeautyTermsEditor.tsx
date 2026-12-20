import React,{useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import type {BeautySubmission,BeautyMetadata} from '../../utils/beautyShareContract';
import {beautyRequest,type BeautySession} from '../../utils/beautyShareClient';
import {readBeautyBinding,bindBeautySource} from '../../utils/beautySourceBinding';
import Checkbox from '../os/Checkbox';
import {BEAUTY_CHECKBOX_CLASS} from './BeautyShareContents';
import './BeautyConfirmDialog.css';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

type Result={ok:boolean;message:string};
/** Patch only selected protocol fields. Public visibility is never part of a bulk edit. */
export default function BeautyTermsEditor({items,session,onClose,onDone}:{items:BeautySubmission[];session:BeautySession;onClose:()=>void;onDone:()=>Promise<void>}){
  const { t } = useLanguage();
  const single=items.length===1,first=items[0].metadata;
  const [remix,setRemix]=useState(single?String(first.allowRemix):'keep');
  const [redistribute,setRedistribute]=useState(single?String(first.allowRedistribute):'keep');
  const [feedback,setFeedback]=useState(single?first.bugFeedback:'keep');
  const [editMessage,setEditMessage]=useState(single),[message,setMessage]=useState(single?first.message:'');
  const [results,setResults]=useState<Record<string,Result>>({}),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const ref=useRef<HTMLDialogElement>(null),inFlight=useRef(false);
  useEffect(()=>{ref.current?.showModal();return()=>ref.current?.close();},[]);
  const completed=items.every(item=>results[item.id]?.ok);
  return createPortal(<dialog ref={ref} className="beauty-confirm-dialog beauty-terms-editor" aria-label={t('auto_1cd80b70')} onCancel={e=>{e.preventDefault();if(!inFlight.current)onClose();}}>
    <h3>{single?t('auto_1cd80b70'):t('auto_39f48b73').split('{length}').join(String(items.length))}</h3>
    <div className="beauty-confirm-body"><p>{t('auto_fd9a6ba4')}</p>
      <fieldset disabled={busy||Object.keys(results).length>0}>
        <label>{t('auto_c0ebc6dc')}<select value={remix} onChange={e=>setRemix(e.target.value)}><option value="keep">{t('auto_bee970c4')}</option><option value="true">{t('auto_3e01c2ea')}</option><option value="false">{t('auto_29cb321c')}</option></select></label>
        <label>{t('auto_67c0654d')}<select value={redistribute} onChange={e=>setRedistribute(e.target.value)}><option value="keep">{t('auto_bee970c4')}</option><option value="true">{t('auto_c8851d2a')}</option><option value="false">{t('auto_83d9d7c7')}</option></select></label>
        <label>{t('auto_029604c3')}<select value={feedback} onChange={e=>setFeedback(e.target.value)}><option value="keep">{t('auto_bee970c4')}</option><option value="welcome">{t('auto_b8fd1c66')}</option><option value="self-fix">{t('auto_eb80f955')}</option></select></label>
        <label className="beauty-share-check"><Checkbox className={BEAUTY_CHECKBOX_CLASS} checked={editMessage} onChange={next=>setEditMessage(next)}/>{single?t('auto_25517397'):t('auto_6ee29083')}</label>
        {editMessage&&<textarea aria-label={t('auto_d1f7bba7')} rows={4} maxLength={2000} value={message} onChange={e=>setMessage(e.target.value)}/>}
      </fieldset>
      <p>{t('auto_73c877b4')}</p>
      <ul>{items.map(item=><li key={item.id}>{item.metadata.name}{results[item.id]&&<span role="status"> · {results[item.id].message}</span>}</li>)}</ul>
      {error&&<p role="alert">{error}</p>}
    </div>
    <footer><button disabled={busy} onClick={onClose}>{completed?t('auto_33246f6a'):t('auto_6c14bd7f')}</button><button disabled={busy||completed} onClick={async()=>{
      if(inFlight.current)return;
      const terms:Partial<BeautyMetadata>={};
      if(remix!=='keep')terms.allowRemix=remix==='true';if(redistribute!=='keep')terms.allowRedistribute=redistribute==='true';
      if(feedback!=='keep')terms.bugFeedback=feedback as BeautyMetadata['bugFeedback'];if(editMessage)terms.message=message;
      if(!Object.keys(terms).length){setError(t('auto_ab5c379e'));return;}
      inFlight.current=true;setBusy(true);setError('');
      try{
        // Sequential requests bound backend load. Successful items are not resubmitted on retry.
        for(const item of items){if(results[item.id]?.ok)continue;
          try{
            const result=await beautyRequest<{revision:string;unchanged?:boolean}>(`/submissions/${item.id}/terms`,{method:'POST',token:session.token,body:{terms,expectedRevision:item.latestRevision}});
            let bindingWarning=false;
            if(!result.unchanged)try{const binding=await readBeautyBinding(session.authorCode,item.id);if(binding?.revision===item.latestRevision&&item.latestRevision===item.publishedRevision)await bindBeautySource(session.authorCode,item.id,{...binding,revision:result.revision});}catch{bindingWarning=true;}
            setResults(v=>({...v,[item.id]:{ok:true,message:result.unchanged?tx('协议未变化，无需提交'):bindingWarning?tx('已送审；本机关联更新失败，请勿重复提交'):tx('已送交人工审核')}}));
          }catch(e){setResults(v=>({...v,[item.id]:{ok:false,message:e instanceof Error?e.message:tx('提交失败，可重试')}}));}
        }
        try{await onDone();}catch{setError(t('auto_ca0c1819'));}
      }finally{inFlight.current=false;setBusy(false);}
    }}>{busy?t('auto_10b2dbd5'):completed?t('auto_219bde30'):Object.keys(results).length?t('auto_a192394b'):t('auto_e2975b8e')}</button></footer>
  </dialog>,document.body);
}
