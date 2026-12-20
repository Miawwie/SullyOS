import React,{useState} from 'react';
import {requestHomeVisit,decideHomeVisit,cancelHomeVisit,type HomeVisit} from '../../utils/homeVisits';
import './homeVisits.css';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';
const labels:Record<HomeVisit['status'],string>={pending:'待回复',accepted:'已同意 · 等待到场',arrived:'串门中',declined:'已婉拒',cancelled:'已取消',done:'已结束'};
export function HomeVisitsPanel({ownerId,options,rows,onError}:{ownerId:string;options:Array<{id:string;label:string}>;rows:HomeVisit[];onError:(s:string)=>void}){
  const { t } = useLanguage();
 const [target,setTarget]=useState(''),[when,setWhen]=useState(''),[duration,setDuration]=useState('30'),[purpose,setPurpose]=useState(''),[busy,setBusy]=useState(false);
 const run=async(fn:()=>Promise<unknown>)=>{setBusy(true);onError('');try{await fn();}catch(e){onError(e instanceof Error?e.message:'串门处理失败');}finally{setBusy(false);}};
 const relevant=rows.filter(v=>v.hostId===ownerId||v.guestId===ownerId).sort((a,b)=>b.startsAt-a.startsAt).slice(0,12);
 return <fieldset className="home-visits"><legend>{t('auto_40c5fb74')}</legend><p>{t('auto_5d111b9e')}</p>
 <label>{t('auto_4c542bbc')}<select aria-label={t('auto_e17bed07')} value={target} disabled={busy} onChange={e=>setTarget(e.target.value)}><option value="">{t('auto_5fe764f1')}</option>{options.filter(p=>p.id!=='user'&&p.id!==ownerId).map(p=><option key={p.id} value={p.id}>{p.label}</option>)}</select></label>
 <div className="home-visits-time"><label>{t('auto_1418b1c6')}<input type="datetime-local" aria-label={t('auto_2f9769a8')} value={when} onChange={e=>setWhen(e.target.value)}/></label><label>{t('auto_5e388a53')}<select value={duration} onChange={e=>setDuration(e.target.value)}><option value="5">{t('auto_8c3a079a')}</option><option value="30">{t('auto_a077a6f7')}</option><option value="60">{t('auto_c8fb1c7a')}</option><option value="120">{t('auto_2b2c1f36')}</option></select></label></div>
 <label>{t('auto_d7eb734b')}<input value={purpose} maxLength={160} placeholder={t('auto_ea5b2ee0')} onChange={e=>setPurpose(e.target.value)}/></label>
 <button disabled={busy||!target||!when} onClick={()=>void run(()=>requestHomeVisit({guestId:ownerId,hostId:target,startsAt:new Date(when).getTime(),endsAt:new Date(when).getTime()+Number(duration)*60000,purpose:purpose.trim()||'过来坐坐'}))}>{t('auto_b23c800d')}</button>
 <ul>{relevant.map(v=><li key={v.id}><div><strong>{v.hostId===ownerId?t('auto_c92dd435'):t('auto_5df6839a')}{options.find(p=>p.id===(v.hostId===ownerId?v.guestId:v.hostId))?.label||t('auto_a62bb0a3')}</strong><span>{labels[v.status]}{v.automatic?t('auto_766f03a5'):''}</span><time>{new Date(v.startsAt).toLocaleString([], {month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})}{' '}{tx('· {p} 分钟', { p: Math.round((v.endsAt-v.startsAt)/60000) })}</time>{v.purpose&&<p>{v.purpose}</p>}{v.reason&&<p role="status">{v.reason}</p>}</div><div className="home-visits-actions">{v.hostId===ownerId&&v.status==='pending'&&<><button disabled={busy} onClick={()=>void run(()=>decideHomeVisit(ownerId,v.id,true))}>{t('auto_d5f0847f')}</button><button disabled={busy} onClick={()=>void run(()=>decideHomeVisit(ownerId,v.id,false))}>{t('auto_5bb1fd90')}</button></>}{['pending','accepted','arrived'].includes(v.status)&&<button disabled={busy} onClick={()=>void run(()=>cancelHomeVisit(ownerId,v.id))}>{t('cancel')}</button>}</div></li>)}</ul>
 {!relevant.length&&<p>{t('auto_f179cc84')}</p>}</fieldset>;
}
