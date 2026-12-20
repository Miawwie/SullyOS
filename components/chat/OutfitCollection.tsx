import type {WardrobeUsageReader} from '../../utils/wardrobeUsage';
import React,{useEffect,useMemo,useRef,useState} from 'react';
import type {WardrobeEntry} from '../appearance/BeautyWardrobe';
import DecorationPresetThumb from './DecorationPresetThumb';
import './OutfitCollection.css';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';
const PAGE_SIZE=6;
export default function OutfitCollection({getUsage,entries,busy,error,onClose,onChoose,onDelete,onSave}:{getUsage?:WardrobeUsageReader;entries:WardrobeEntry[];busy:boolean;error:string;onClose:()=>void;onChoose:(entry:WardrobeEntry)=>void;onDelete:(entry:WardrobeEntry)=>void;onSave:()=>void}){
  const { t } = useLanguage();
 const dialog=useRef<HTMLDialogElement>(null),results=useRef<HTMLDivElement>(null);const [query,setQuery]=useState('');const [page,setPage]=useState(0);
 const matches=useMemo(()=>entries.filter(entry=>entry.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())),[entries,query]);
 const pages=Math.max(1,Math.ceil(matches.length/PAGE_SIZE));const current=Math.min(page,pages-1);
 useEffect(()=>{dialog.current?.showModal();return()=>dialog.current?.close();},[]);
 useEffect(()=>{setPage(current);if(results.current)results.current.scrollTop=0;},[current,query]);
 return <dialog ref={dialog} className="outfit-collection" aria-labelledby="outfit-collection-title" onCancel={event=>{event.preventDefault();if(!busy)onClose();}}>
  <header><div><h2 id="outfit-collection-title">{t('auto_bacd71b7')}</h2><p>{t('auto_ad7c62df')}</p></div><button disabled={busy} aria-label={t('auto_f61431ef')} onClick={onClose}>×</button></header>
  <div className="outfit-collection-tools"><input type="search" aria-label={t('auto_0d9fb44e')} placeholder={t('auto_19f53848')} value={query} onChange={event=>{setQuery(event.target.value);setPage(0);}}/><button disabled={busy} onClick={onSave}>{t('auto_30c17e9a')}</button></div>
  <div className="outfit-collection-count" role="status">{query.trim()?t('auto_e0049cc0').split('{length}').join(String(matches.length)):t('auto_2137e21b').split('{length}').join(String(entries.length))}{' '}{tx('· 每页 {PAGE_SIZE} 套', { PAGE_SIZE })}</div>
  <div className="outfit-collection-results" ref={results}>{matches.slice(current*PAGE_SIZE,(current+1)*PAGE_SIZE).map(entry=><article key={entry.id}><DecorationPresetThumb getUsage={getUsage} entry={entry} category="whitebox" disabled={busy} onChoose={()=>onChoose(entry)}/><button className="outfit-collection-delete" disabled={busy} aria-label={t('auto_d5f0f736').split('{name}').join(String(entry.name))} onClick={()=>onDelete(entry)}>{t('auto_3755f56f')}</button></article>)}{!matches.length&&<p className="outfit-collection-empty">{query.trim()?t('auto_06c483b6'):t('auto_667d6ae0')}</p>}</div>
  {error&&<p role="alert">{error}</p>}
  <footer><button disabled={busy||current===0} onClick={()=>setPage(current-1)}>{t('auto_b41561d8')}</button><label><select aria-label={t('auto_7148af95')} disabled={busy||pages===1} value={current} onChange={event=>setPage(Number(event.target.value))}>{Array.from({length:pages},(_,index)=><option key={index} value={index}>{tx('第 {p} / {pages} 页', { p: index+1, pages })}</option>)}</select></label><button disabled={busy||current===pages-1} onClick={()=>setPage(current+1)}>{t('auto_67a246a3')}</button></footer>
 </dialog>;
}
