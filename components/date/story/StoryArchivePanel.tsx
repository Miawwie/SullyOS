import React,{useMemo,useRef,useState} from 'react';
import {Archive,ArrowClockwise,ArrowLeft,DownloadSimple,SpinnerGap} from '@phosphor-icons/react';
import type {StoryTheaterEntry,StoryTheaterMask} from '../../../types';
import {useOS} from '../../../context/OSContext';
import {resolveStoryTheaterMask} from '../../../utils/storyTheater';
import {convertStoryArchiveToMemory,storyMemoryDate} from '../../../utils/storyTheaterMemoryConversion';
import {resolveMemoryPalaceLlm} from '../../../utils/memoryPalace/pipeline';
import {shareOrDownloadFile} from '../../../utils/shareExport';
import {StoryAppearanceButton} from './StoryTheaterTheme';
import {buildUnpackStoryArchiveConfirmMessage,getLatestUnpackableStoryArchive,regenerateStoryArchiveSummary,unpackLatestStoryArchive} from '../../../utils/storyTheaterArchive';
import {trackEvent} from '../../../utils/analytics';
import {useConfirmDialog} from '../../../hooks/useConfirmDialog';
import { useLanguage } from '../../../context/LanguageContext';
import { tx } from '../../../context/LanguageContext';

export default function StoryArchivePanel({entry,masks,onBack,onUpdated}:{entry:StoryTheaterEntry;masks:StoryTheaterMask[];onBack:()=>void;onUpdated:(entry:StoryTheaterEntry)=>void}){
  const { t } = useLanguage();
 const {characters,userProfile,apiConfig,memoryPalaceConfig,remoteVectorConfig,addToast}=useOS();
 const {requestConfirm,confirmDialog}=useConfirmDialog({portal:true});
 const actors=characters.filter(char=>entry.characterIds.includes(char.id));
 const [charId,setCharId]=useState(actors[0]?.id??'');
 const [selected,setSelected]=useState<string[]>([]),[dates,setDates]=useState<Record<string,string>>({});
 const [busy,setBusy]=useState(false),[status,setStatus]=useState(''),[error,setError]=useState('');
 const [regeneratingId,setRegeneratingId]=useState<string|null>(null);
 const [unpackingId,setUnpackingId]=useState<string|null>(null);
 const running=useRef(false);
 const boxes=useMemo(()=>entry.archives.filter(a=>a.strategy==='summary'),[entry.archives]);
 const latestUnpackable=useMemo(()=>getLatestUnpackableStoryArchive(entry),[entry]);
 const char=actors.find(c=>c.id===charId);
 const available=boxes.filter(box=>!box.memoryConversions?.[charId]);
 const chosen=boxes.filter(box=>selected.includes(box.id)&&!box.memoryConversions?.[charId]);
 const dateValid=(date?:string)=>{try{storyMemoryDate(date??'');return true;}catch{return false;}};
 const toggle=(id:string)=>setSelected(current=>current.includes(id)?current.filter(x=>x!==id):[...current,id]);
 const unpack=async(id:string)=>{
  if(running.current)return;
  const target=boxes.find(b=>b.id===id);
  if(!target)return;
  const boxNumber=boxes.indexOf(target)+1;
  const ok=await requestConfirm({
   title:tx('拆开事件盒 {boxNumber}？', { boxNumber }),
   message:buildUnpackStoryArchiveConfirmMessage(entry,target,actors),
   confirmText:tx('拆开还原'),
   variant:'warning',
  });
  if(!ok||running.current)return;
  running.current=true;setBusy(true);setUnpackingId(id);setError('');setStatus(t('auto_aaa6251a'));
  try{
   const result=await unpackLatestStoryArchive(entry.id,id);
   onUpdated(result.entry);
   setSelected(current=>current.filter(x=>x!==id));
   setStatus(t('auto_58792397').split('{boxNumber}').join(String(boxNumber)).split('{restoredCount}').join(String(result.restoredCount)));
   trackEvent('拆开剧情事件盒',{入口:'事件盒页',结果:'成功'});
   addToast(t('auto_9997c1f8'),'success');
  }catch(e:any){
   trackEvent('拆开剧情事件盒',{入口:'事件盒页',结果:'失败'});
   setError(e?.message||t('auto_630e8301'));
   setStatus('');
  }finally{running.current=false;setBusy(false);setUnpackingId(null);}
 };
 const regenerate=async(id:string)=>{
  if(running.current)return;
  const target=boxes.find(b=>b.id===id);
  if(target?.summary?.trim()){
   const ok=await requestConfirm({
    title:tx('重新总结事件盒 {p}？', { p: boxes.indexOf(target)+1 }),
    message:tx('将从该事件盒的原文重新提炼摘要，成功后会替换当前摘要并消耗一次 API 调用（失败时保留原内容）。'),
    confirmText:tx('重新总结'),
    variant:'warning',
   });
   if(!ok||running.current)return;
  }
  running.current=true;setBusy(true);setRegeneratingId(id);setError('');setStatus(t('auto_6c086169'));
  try{
   const updated=await regenerateStoryArchiveSummary(entry.id,id,apiConfig);
   onUpdated(updated);setStatus(t('auto_93b9b0ca'));addToast(t('auto_9d1fa224'),'success');
  }catch(e:any){setError(e?.message||t('auto_5719782c'));setStatus('');}
  finally{running.current=false;setBusy(false);setRegeneratingId(null);}
 };
 const convert=async()=>{
  if(running.current||!char||!chosen.length)return;
  if(chosen.some(box=>!dateValid(dates[box.id]))){setError(t('auto_247c4db6'));return;}
  running.current=true;setBusy(true);setError('');
  let completed=0;
  try{
   const llm=resolveMemoryPalaceLlm(memoryPalaceConfig?.lightLLM,apiConfig);
   const identity=resolveStoryTheaterMask(entry.mask,userProfile,characters,masks);
   for(const box of chosen){
    const result=await convertStoryArchiveToMemory({entryId:entry.id,archiveId:box.id,charId:char.id,date:dates[box.id],userName:userProfile.name||'用户',identityName:identity.name,llm,embedding:memoryPalaceConfig.embedding,remote:remoteVectorConfig,onProgress:text=>setStatus(`${completed+1}/${chosen.length} · ${text}`)});
    onUpdated(result.entry);completed++;
    setSelected(current=>current.filter(id=>id!==box.id));
   }
   setStatus(`已完成 ${completed} 个事件盒；可以在${char.memoryPalaceEnabled?'记忆宫殿和神经链接':'神经链接'}查看。`);
   addToast(t('auto_bf030bbb'),'success');
  }catch(e:any){setError(`${completed?`已完成 ${completed} 个，未完成的仍保留选中。`:''}${e?.message||'转化失败，请重试'}`);setStatus('');}
  finally{running.current=false;setBusy(false);}
 };
 const exportSelected=async()=>{
  const rows=boxes.filter(b=>selected.includes(b.id));if(!rows.length)return;
  try{
   const content=[`剧情事件盒 · ${entry.title}`,...rows.map(box=>`\n===== 事件盒 ${boxes.indexOf(box)+1} · ${box.messageCount} 条原文 =====\n${box.summary}`)].join('\n');
   await shareOrDownloadFile({content,fileName:`${entry.title.replace(/[\\/:*?"<>|]/g,'_').slice(0,80)||'剧情'}-事件盒.txt`,mimeType:'text/plain;charset=utf-8',shareTitle:'剧情事件盒'});
  }catch(e:any){setError(e?.message||t('auto_a425c33e'));}
 };
 return <div className='h-full w-full flex flex-col bg-stone-100 text-slate-800'>
  <header className='story-safe-header shrink-0 border-b border-slate-200'><div className='h-16 px-4 flex items-center gap-3'>
   <button disabled={busy} onClick={onBack} aria-label={t('auto_6541c9b3')} className='w-9 h-9 grid place-items-center disabled:opacity-30'><ArrowLeft size={20}/></button>
   <div className='min-w-0 flex-1'><div className='text-[9px] tracking-[.2em] text-violet-500'>{t('auto_2799481a')}</div><h1 className='font-semibold truncate'>{entry.title}</h1></div><StoryAppearanceButton/>
  </div></header>
  <main className='story-page-scroll flex-1 overflow-y-auto px-5 py-6'><div className='max-w-2xl mx-auto space-y-5'>
   <section className='pb-5 border-b border-slate-200'><Archive size={30} className='text-violet-500'/><h2 className='mt-3 font-semibold'>{t('auto_e795184e')}</h2>
    <p className='mt-2 text-xs leading-6 text-slate-500'>{t('auto_7da2016f')}</p>
   </section>
   {!boxes.length?<p className='text-sm leading-7 text-slate-500'>{t('auto_10163813')}</p>:<>
    <label className='block text-xs font-semibold'>{t('auto_562adf71')}<select aria-label={t('auto_562adf71')} disabled={busy} value={charId} onChange={e=>{setCharId(e.target.value);setSelected([]);setError('');setStatus('');}} className='mt-2 w-full p-3 rounded-xl bg-white border border-slate-200'>{actors.map(actor=><option key={actor.id} value={actor.id}>{actor.name}</option>)}</select></label>
    <p className='text-xs leading-6 text-slate-500'>{char?.memoryPalaceEnabled?t('auto_6d7ac566'):t('auto_d6d4d823')}{tx('记忆会保留「剧情经历」的说明。请填写希望这段记忆归属的日期；跨多日的盒子暂统一归到所填日期。')}</p>
    <p className='text-[11px] leading-5 text-slate-500'>{t('auto_9c618908')}</p>
    <div className='flex items-center justify-between gap-2'><span className='text-xs text-slate-500'>{tx('共 {length} 个 · 选中 {length2} 个', { length: boxes.length, length2: selected.length })}</span><button disabled={busy} onClick={()=>setSelected(selected.length?[]:boxes.map(b=>b.id))} className='text-xs text-violet-700 disabled:opacity-30'>{selected.length?t('auto_78fe5b03'):t('auto_3e44b2a9')}</button><button disabled={busy||!available.length} onClick={()=>setSelected(available.map(b=>b.id))} className='text-xs text-violet-700 disabled:opacity-30'>{t('auto_64319d9e')}</button></div>
    <div className='divide-y divide-slate-200'>{boxes.map((box,index)=>{
     const receipt=box.memoryConversions?.[charId],checked=selected.includes(box.id);
     const isLastSummary=index===boxes.length-1;
     const canUnpack=latestUnpackable?.archive.id===box.id;
     const blockedByVector=isLastSummary&&!canUnpack&&entry.archives[entry.archives.length-1]?.strategy==='vector';
     return <section key={box.id} className='py-4 space-y-3'>
      <label className='flex gap-3 items-start cursor-pointer'><input type='checkbox' aria-label={t('auto_f804198f').split('{p}').join(String(index+1))} checked={checked} disabled={busy} onChange={()=>toggle(box.id)} className='mt-1 accent-violet-600'/><span><strong className='text-sm'>{tx('事件盒 {p}', { p: index+1 })}</strong><span className='block mt-1 text-[11px] text-slate-500'>{tx('{messageCount} 条原文', { messageCount: box.messageCount })}{receipt?` · 已转化给 ${char?.name} · ${receipt.date} · ${receipt.memoryIds.length} 条记忆${receipt.skipped?`，去重跳过 ${receipt.skipped} 条`:''}`:''}</span></span></label>
      <details className='ml-6'><summary className='cursor-pointer text-xs text-violet-700 py-2'>{t('auto_cea76c31')}</summary><p className='whitespace-pre-wrap text-sm leading-7'>{box.summary||t('auto_02dde22a')}</p></details>
      <div className='ml-6'>
       <div className='flex flex-wrap items-center gap-2'>
        <button disabled={busy} onClick={()=>void regenerate(box.id)} aria-label={t('auto_9f5c742b').split('{p}').join(String(index+1))} className='min-h-[44px] px-3 rounded-xl border border-violet-200 text-violet-700 inline-flex items-center gap-2 text-xs disabled:opacity-30'>{regeneratingId===box.id?<SpinnerGap size={15} className='animate-spin'/>:<ArrowClockwise size={15}/>} {regeneratingId===box.id?t('auto_80814ef9'):t('auto_3d0c4b09')}</button>
        {canUnpack&&<button disabled={busy} onClick={()=>void unpack(box.id)} aria-label={t('auto_f11467ad').split('{p}').join(String(index+1))} className='min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-slate-700 inline-flex items-center gap-2 text-xs disabled:opacity-30'>{unpackingId===box.id?<SpinnerGap size={15} className='animate-spin'/>:<Archive size={15}/>} {unpackingId===box.id?t('auto_52b6acb5'):t('auto_62ee7fd5')}</button>}
       </div>
       {blockedByVector&&<p className='mt-2 text-[11px] leading-5 text-slate-500'>{t('auto_2caf543b')}</p>}
       {!!Object.keys(box.memoryConversions||{}).length&&<p className='mt-2 text-[11px] leading-5 text-slate-500'>{t('auto_62935980')}</p>}
      </div>
      {checked&&!receipt&&<label className='block ml-6 text-xs text-slate-600'>{t('auto_d02a0ac7')}<input type='date' aria-label={t('auto_e6a2956a').split('{p}').join(String(index+1))} required disabled={busy} value={dates[box.id]??''} onChange={e=>setDates(current=>({...current,[box.id]:e.target.value}))} className='block mt-2 p-3 max-w-full rounded-xl border border-slate-200 bg-white'/></label>}
     </section>;
    })}</div>
   </>}
   {error&&<p role='alert' className='text-xs leading-6 text-rose-600'>{error}</p>}
   {status&&<p role='status' className='flex gap-2 text-xs leading-6 text-violet-700'>{busy&&<SpinnerGap size={16} className='shrink-0 animate-spin mt-1'/>}{status}</p>}
  </div></main>
  {!!boxes.length&&<footer className='shrink-0 px-5 pt-3 pb-[max(16px,env(safe-area-inset-bottom))] border-t border-slate-200 flex gap-3'>
   <button disabled={busy||!selected.length} onClick={()=>void exportSelected()} className='min-h-[44px] px-4 rounded-xl border border-slate-300 flex items-center gap-2 text-xs disabled:opacity-30'><DownloadSimple size={17}/>{t('auto_4c95a693')}</button>
   <button disabled={busy||!char||!chosen.length||chosen.some(box=>!dateValid(dates[box.id]))} onClick={()=>void convert()} className='min-h-[44px] flex-1 px-4 rounded-xl bg-violet-700 text-white text-xs font-semibold disabled:opacity-30'>{busy?(regeneratingId?t('auto_80814ef9'):unpackingId?t('auto_52b6acb5'):t('auto_95d85031')):`一键转为记忆${chosen.length?`（${chosen.length} 个）`:''}`}</button>
  </footer>}
  {confirmDialog}
 </div>;
}
