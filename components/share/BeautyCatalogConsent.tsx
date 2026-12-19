import React, {useEffect, useRef, useState} from 'react';
import BeautyPresetPreview, {type BeautyPreviewHandle} from './BeautyPresetPreview';
import {encodeBeautyCatalogCover, readBeautyCatalogCover} from '../../utils/beautyCatalogCover';
import { useLanguage } from '../../context/LanguageContext';

/** Capture the same synthetic preview the author sees; never capture their real chat. */
export default function BeautyCatalogConsent({pack,cover,onCover}:{pack:unknown;cover:string;onCover:(cover:string)=>void}){
  const { t } = useLanguage();
  const latestPack=useRef(pack);latestPack.current=pack;
  const alive=useRef(true);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
  const preview=useRef<BeautyPreviewHandle>(null);
  const upload=useRef<HTMLInputElement>(null);
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  return <div className="beauty-catalog-consent">
    <p>{t('auto_91d50376')}</p>
    <BeautyPresetPreview ref={preview} data={pack}/>
    <button type="button" disabled={busy} onClick={async()=>{
      const startedPack=pack;
      setBusy(true);setError('');onCover('');
      try{
        if(!preview.current)throw Error('请等待预览载入');
        const source=await preview.current.capture();
        if(alive.current&&latestPack.current===startedPack)onCover(encodeBeautyCatalogCover(source,source.width,source.height));
      }catch(e){setError(e instanceof Error?e.message:t('auto_93c36082'));}finally{setBusy(false);}
    }}>{busy?t('auto_e96cbc10'):cover?t('auto_0f6c1a93'):t('auto_e47ad557')}</button>
    <p>{t('auto_e87c66fb')}</p>
    <input ref={upload} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={async event=>{
      const file=event.target.files?.[0];event.target.value='';if(!file||busy)return;
      const startedPack=pack;
      setBusy(true);setError('');onCover('');
      try{const next=await readBeautyCatalogCover(file);if(alive.current&&latestPack.current===startedPack)onCover(next);}
      catch(e){setError(e instanceof Error?e.message:t('auto_f2b8b363'));}
      finally{setBusy(false);}
    }}/>
    <button type="button" disabled={busy} onClick={()=>upload.current?.click()}>{t('auto_d6a5016f')}</button>
    {cover&&<div><img src={cover} alt={t('auto_bd602503')} style={{maxWidth:120,maxHeight:200,objectFit:'contain'}}/><p>{t('auto_bd844ca8')}</p></div>}
    {error&&<p role="alert">{error}</p>}
  </div>;
}
