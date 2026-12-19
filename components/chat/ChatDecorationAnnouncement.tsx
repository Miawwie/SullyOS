import React, {useEffect, useId, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import './ChatDecorationAnnouncement.css';
import { useFirstUseGuideStep } from '../../utils/firstUseGuide';
import { useLanguage } from '../../context/LanguageContext';
const acknowledged = new Set<string>();
const prefix = 'sully-chat-decoration-announcement-v1:';
export default function ChatDecorationAnnouncement({surface}:{surface:'appearance'|'chat'}) {
  const { t } = useLanguage();
 const guideActive=useFirstUseGuideStep()!==null;
 const key=prefix+surface;
 const legacyKey=surface==='chat'?prefix+'decoration':key;
 const [visible,setVisible]=useState(()=>{try{return !acknowledged.has(key)&&localStorage.getItem(key)!=='seen'&&localStorage.getItem(legacyKey)!=='seen';}catch{return !acknowledged.has(key);}});
 const dialog=useRef<HTMLDialogElement>(null);const title=useId();
 useEffect(()=>{if(visible&&!guideActive&&!dialog.current?.open)dialog.current?.showModal();},[visible,guideActive]);
 const dismiss=()=>{acknowledged.add(key);try{localStorage.setItem(key,'seen');}catch{/* Read-only storage: remember for this session. */}dialog.current?.close();setVisible(false);};
 if(!visible||guideActive)return null;
 return createPortal(<dialog ref={dialog} className="chat-decoration-announcement" aria-labelledby={title} onCancel={event=>{event.preventDefault();dismiss();}}>
  <small>{t('auto_0a27702a')}</small>
  <h2 id={title}>{t('auto_5dc8f1e0')}</h2>
  <p className="decoration-announcement-intro">{t('auto_19840cba')}</p>
  <ol>
   <li><h3>{t('auto_01bbf07b')}</h3><p>{t('auto_f083347e')}</p></li>
   <li><h3>{t('auto_25208d91')}</h3><p>{t('auto_c101160b')}</p></li>
   <li><h3>{t('auto_8ce558d2')}</h3><p>{t('auto_34d6f9bc')}</p></li>
  </ol>
  <button type="button" onClick={dismiss} autoFocus>{t('auto_cb63c62e')}</button>
 </dialog>,document.body);
}
