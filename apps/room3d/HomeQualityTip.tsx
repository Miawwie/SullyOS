import React,{useEffect,useRef,useState} from 'react';
import type {HomeEditor} from './editor.js';
import { useLanguage } from '../../context/LanguageContext';

const TIP_KEY='sully-home3d-quality-tip-v1';
export default function HomeQualityTip({editor,active}:{editor:HomeEditor;active:boolean}){
  const { t } = useLanguage();
 const dialog=useRef<HTMLDialogElement>(null);
 const [seen,setSeen]=useState(()=>{try{return localStorage.getItem(TIP_KEY)==='seen';}catch{return false;}});
 useEffect(()=>{const el=dialog.current;if(!el)return;if(active&&!seen){if(!el.open)el.showModal();}else if(el.open)el.close();},[active,seen]);
 const dismiss=()=>{try{localStorage.setItem(TIP_KEY,'seen');}catch{}setSeen(true);};
 return <dialog ref={dialog} className="home-quality-tip" aria-labelledby="home-quality-tip-title" onCancel={dismiss}>
  <h2 id="home-quality-tip-title">{t('auto_094c57b0')}</h2>
  <p>{t('auto_cf83f497')}</p>
  <p>{t('auto_9b7f15b0')}</p>
  <div><button type="button" onClick={dismiss}>{t('auto_cb63c62e')}</button><button type="button" onClick={()=>{dismiss();editor.openPanel('quality');}}>{t('auto_66157208')}</button></div>
 </dialog>;
}
