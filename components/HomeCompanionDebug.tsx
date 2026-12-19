import React,{useEffect,useState} from 'react';
import {readHomeCompanionDebug} from '../utils/homeCompanionDebug';
import { useLanguage } from '../context/LanguageContext';
const names:Record<string,string>={look:'看向用户',react:'互动回应',approach:'靠近',follow:'跟随',sit:'坐下',idle:'环顾',wander:'短途走动',phone:'看手机',furniture:'家具交互',stand:'起身',pet:'陪伴宠物'};
export default function HomeCompanionDebug(){
  const { t } = useLanguage();
 const [,update]=useState(0);
 useEffect(()=>{const timer=setInterval(()=>update(n=>n+1),1000);return()=>clearInterval(timer);},[]);
 const d=readHomeCompanionDebug(),now=Date.now(),s=d?.snapshot;
 return <details className="border-b border-white/10 py-3" open><summary className="cursor-pointer text-xs font-bold text-amber-200">{t('auto_f9d31d5a')}</summary>
 {!d?<p className="mt-2 text-xs text-white/50">{t('auto_3d98effb')}</p>:<div className="mt-2 space-y-2 text-xs leading-relaxed">
 <div className="font-bold">{d.name} · {d.active?t('auto_e82f8935'):t('auto_75dddf52')}</div>
 <div role="status">{d.status}</div>
 <div className="text-white/60">{Math.floor((now-d.updatedAt)/1000)} 秒前更新 · 下次决策冷却 {Math.max(0,Math.ceil((d.nextAt-now)/1000))} 秒</div>
 {s&&<><div>{s.posture||t('auto_22e10d86')} · {s.canMove?t('auto_d5ddee62'):t('auto_c290ca2c')} · {s.canIdle?t('auto_ec23525d'):t('auto_578e9dcc')}</div><div>距离：{Number.isFinite(s.distance)?s.distance.toFixed(1)+' 房间单位':t('auto_03b5c603')} · 附近空座：{s.canSit?t('auto_fbd5b750'):t('auto_5dbd0154')}</div>{!!s.blockers?.length&&<div className="text-amber-100">限制：{s.blockers.join('；')}</div>}{!!s.manualRemaining&&<div>手动让行约 {Math.max(0,Math.ceil((s.manualRemaining-(now-d.updatedAt))/1000))} 秒</div>}{s.userFurniture&&<div className="text-white/60">{t('auto_f20e1ea9')}</div>}</>}
 <div>判断 {d.checks} 次 · 尝试 {d.attempts} 次 · 启动 {d.started} 次 · 未启动 {d.failed} 次</div>
 <details><summary className="cursor-pointer text-white/60">{t('auto_0966528c')}</summary>{Object.entries(d.reasons).sort((a,b)=>b[1]-a[1]).map(([reason,count])=><div key={reason}>{reason}：{count}</div>)}</details>
 <details><summary className="cursor-pointer text-white/60">{t('auto_708672bf')}</summary>{d.recent.length?d.recent.map((r,i)=><div key={i}>{Math.floor((now-r.at)/1000)} 秒前 · {names[r.action]||r.action}：{r.result}</div>):<div>{t('auto_a45ac93a')}</div>}</details>
 <p className="text-[10px] text-white/40">{t('auto_2f779d6c')}</p>
 </div>}</details>;
}
