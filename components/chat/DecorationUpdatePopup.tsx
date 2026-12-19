import React,{useEffect,useRef} from 'react';
import {DECORATION_UPDATE_KEY} from '../../utils/decorationGuide';
import './DecorationGuide.css';
import { useLanguage } from '../../context/LanguageContext';
export default function DecorationUpdatePopup({onClose}:{onClose:()=>void}){
  const { t } = useLanguage();
 const dialog=useRef<HTMLDialogElement>(null);
 useEffect(()=>{dialog.current?.showModal();return()=>dialog.current?.close();},[]);
 const close=()=>{try{localStorage.setItem(DECORATION_UPDATE_KEY,'1');}catch{}onClose();};
 return <dialog ref={dialog} className="dress-update" aria-labelledby="dress-update-title" onCancel={e=>{e.preventDefault();close();}}>
  <div className="dress-update-content"><div className="dress-update-kicker">{t('auto_b6d4e587')}</div><h2 id="dress-update-title">{t('auto_4539f8cb')}<br/>{t('auto_6d57fac0')}</h2><p>{t('auto_fed4f2de')}</p>
   <div className="dress-update-demo" aria-hidden="true"><span className="dress-update-bubble">{t('auto_e7288efc')}</span><span className="dress-update-bubble">{t('auto_7185d135')}</span></div>
   <nav aria-label={t('auto_17c205b2')}>{['白框','气泡','头像框','聊天背景','心象','提示音'].map(s=><span key={s}>{s}</span>)}</nav>
   <p>{t('auto_ff38104d')}</p>
  </div><footer><button autoFocus onClick={close}>{t('auto_cb63c62e')}</button><small>{t('auto_ea596501')}</small></footer>
 </dialog>;
}
