import {createLocalId} from '../../utils/localId.js';
import React,{useState} from 'react';
import type {PhotoLook} from './photoEffects';
import {readPhotoLooks,writePhotoLooks,samePhotoLook,type SavedPhotoLook} from './photoLookStorage';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

export default function PhotoLookLibrary({look,onApply}:{look:PhotoLook;onApply:(look:PhotoLook)=>void}){
  const { t } = useLanguage();
 const [items,setItems]=useState(readPhotoLooks),[name,setName]=useState(''),[error,setError]=useState(''),[removed,setRemoved]=useState<SavedPhotoLook>();
 const commit=(next:SavedPhotoLook[])=>{try{writePhotoLooks(next);setItems(next);setError('');return true;}catch{setError(t('auto_f1ce1c46'));return false;}};
 const save=()=>{const title=name.trim();if(!title)return;if(items.length>=60){setError(t('auto_1dd11940'));return;}if(commit([...items,{id:createLocalId(),name:title,look:{...look}}]))setName('');};
 return <details className="photo-look-library"><summary>{t('auto_66f2f897')}{' '}<span>{tx('{length} 组', { length: items.length })}</span></summary>
  <p>{t('auto_d0d7c86e')}</p>
  <form onSubmit={e=>{e.preventDefault();save();}}><input aria-label={t('auto_f1e6590b')} placeholder={t('auto_824ca9c5')} maxLength={24} value={name} onChange={e=>setName(e.target.value)}/><button disabled={!name.trim()} type="submit">{t('auto_41f6268e')}</button></form>
  {!items.length&&<p>{t('auto_eacefe0b')}</p>}
  {items.map(item=><div className="photo-look-row" key={item.id}>
   <button className="photo-look-apply" aria-pressed={samePhotoLook(look,item.look)} onClick={()=>onApply({...item.look})}><strong>{item.name}</strong><span>{item.look.glow.toFixed(2)} / {item.look.fringe.toFixed(2)} / {item.look.vignette.toFixed(2)} / {item.look.exposure.toFixed(2)}</span></button>
   <button aria-label={t('auto_7c0be8f5').split('{name}').join(String(item.name))} onClick={()=>{if(commit(items.filter(p=>p.id!==item.id)))setRemoved(item);}}>×</button>
  </div>)}
  {removed&&<p>{tx('已移除「{name}」', { name: removed.name })}<button onClick={()=>{if(commit([...items,removed]))setRemoved(undefined);}}>{t('auto_9fcefd8d')}</button></p>}
  {error&&<p role="alert">{error}</p>}
 </details>;
}
