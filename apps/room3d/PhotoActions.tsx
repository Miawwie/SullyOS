import React,{useEffect,useRef,useState} from 'react';
import {photoLibrary} from './photoLibrary';
import {isRomanticMotion} from './homeRomance';
import type {HomeEditor} from './editor';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';
export function PhotoActions({editor,actors,refresh,compact=false,onPreview,onExpand}:{editor:HomeEditor;actors:Array<{id:string;label:string}>;refresh:()=>void;compact?:boolean;onPreview?:()=>void;onExpand?:()=>void}){
  const { t } = useLanguage();
 const [kind,setKind]=useState('motion'),[query,setQuery]=useState(''),[a,setA]=useState(actors[0]?.id||''),[b,setB]=useState(actors[1]?.id||''),[selected,setSelected]=useState(''),[time,setTime]=useState(1),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{if(!actors.some(e=>e.id===a))setA(actors[0]?.id||'');if(!actors.some(e=>e.id===b)||a===b)setB(actors.find(e=>e.id!==a)?.id||'');},[actors,a,b]);
 const request=useRef(0);useEffect(()=>()=>{request.current++;},[]);
 const entry=photoLibrary.find(e=>e.id===selected);
 const apply=async(id:string,t:number,preview=false,actor=a,partner=b)=>{const version=++request.current;setSelected(id);setTime(t);setBusy(true);setError('');try{const e=photoLibrary.find(e=>e.id===id);if(e?.participants===2)await editor.setPhotoInteraction(id,actor,partner,t);else await editor.setPhotoPose(actor,id,t);if(version===request.current){refresh();if(preview)onPreview?.();}}catch(e){if(version===request.current)setError(e instanceof Error?e.message:tx('动作加载失败'));}finally{if(version===request.current)setBusy(false);}};
 const permitted=photoLibrary.filter(e=>!isRomanticMotion(e.id)||(editor.canPlayPhoto??editor.canPlaySocial)?.(e.id,a,b)===true);
 const results=permitted.filter(e=>e.kind===kind&&e.label.toLowerCase().includes(query.trim().toLowerCase()));
 const step=(direction:number)=>{if(!results.length)return;const index=results.findIndex(e=>e.id===selected),next=results[(Math.max(0,index)+direction+results.length)%results.length];void apply(next.id,next.defaultTime??(next.kind==='pose'?0:Math.min(1,next.duration)),true);};
 return <div className="photo-action-library">
  {compact&&entry&&<div className="photo-action-preview" aria-label={t('auto_5d38c837')}><button aria-label={t('auto_4ced778f')} disabled={busy||results.length<2} onClick={()=>step(-1)}>‹</button><div><strong>{entry.label}</strong><span>{actors.find(e=>e.id===a)?.label}</span></div><button aria-label={t('auto_a1c92c09')} disabled={busy||results.length<2} onClick={()=>step(1)}>›</button><button onClick={onExpand}>{t('auto_f535ee60')}</button></div>}
  <div className="photo-action-browser" hidden={compact}>
  <div className="photo-actor-select"><label>{t('auto_146ac8a4')}<select aria-label={t('auto_146ac8a4')} value={a} onChange={e=>{const next=e.target.value;setA(next);if(next===b)setB(actors.find(x=>x.id!==next)?.id||'');}}>{actors.map(e=><option key={e.id} value={e.id}>{e.label}</option>)}</select></label>{kind==='pair'&&<label>{t('auto_173a9890')}<select aria-label={t('auto_173a9890')} value={b} onChange={e=>setB(e.target.value)}>{actors.filter(e=>e.id!==a).map(e=><option key={e.id} value={e.id}>{e.label}</option>)}</select></label>}</div>
  <div className="photo-options">{[['motion','单人动作'],['pair','双人互动']].map(([id,name])=><button key={id} aria-pressed={kind===id} onClick={()=>setKind(id)}>{name} · {permitted.filter(e=>e.kind===id).length}</button>)}</div>
  {kind==='pair'&&actors.length<2&&<p role="status">{t('auto_6037bf8e')}</p>}
  <input className="photo-search" aria-label={t('auto_a6fa55c7')} placeholder={t('auto_30b0565c')} value={query} onChange={e=>setQuery(e.target.value)}/>
  <div className="photo-action-grid">{results.map(e=><button key={e.id} aria-pressed={selected===e.id} disabled={!a||(e.participants===2&&(!b||a===b))} onClick={()=>void apply(e.id,e.defaultTime??(e.kind==='pose'?0:Math.min(1,e.duration)),true)}>{e.thumbnail&&<img loading="lazy" src={`${import.meta.env.BASE_URL}room3d/motions/photo/${e.thumbnail}`} alt={t('auto_ad0ce42d')}/>}<span>{e.label}</span></button>)}</div>
  {!results.length&&<p>{t('auto_679e6399')}</p>}
  </div>
  {entry&&<label className="photo-slider">{entry.kind==='pose'?t('auto_2a9e8f8f'):t('auto_bd5a2ac1')}<input aria-label={t('auto_bd5a2ac1')} type="range" disabled={entry.kind==='pose'||busy} min={0} max={Math.max(.1,entry.duration)} step={.05} value={time} onChange={e=>void apply(entry.id,Number(e.target.value))}/><output>{time.toFixed(2)}</output></label>}
  {busy&&<p role="status">{t('auto_fd01a475')}</p>}{error&&<p role="alert">{error}</p>}
 </div>;
}
