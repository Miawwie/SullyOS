import React,{useEffect,useRef,useState} from 'react';
import { useLocalBackHandler } from '../../hooks/useLocalBackHandler';
import {createPortal} from 'react-dom';
import {BEAUTY_CATEGORIES,belongsInBeautyLibrary,type BeautyCategory} from '../../utils/beautyCategories';
import {shuffleCatalog,type BeautyCatalogEntry} from '../../utils/beautyCatalogContract';
import {BEAUTY_CATALOG_URL,loadBeautyCatalog,loadCatalogPreview,sameCatalogTerms} from '../../utils/beautyCatalogClient';
import {beautyRequest,downloadBeauty} from '../../utils/beautyShareClient';
import type {BeautyShare} from '../../utils/beautyShareContract';
import {useWardrobeDetailDialog} from '../chat/ChatDecorationTrial';
import {useModalOpenMarker} from '../../utils/modalOpenMarker';
import {validateDecoration} from '../../utils/chatDecoration';
import BeautyPresetPreview from '../share/BeautyPresetPreview';
import Checkbox from '../os/Checkbox';
import {BEAUTY_CHECKBOX_CLASS} from '../share/BeautyShareContents';
import './BeautyWardrobe.css';
import './BeautyCatalog.css';
import OverflowRow from '../os/OverflowRow';
import {BEAUTY_REPORT_EMAIL,beautyReportMailto} from '../../utils/beautyReport';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

// 举报入口只展示联系方式和作品标识，由用户自己发邮件；不发请求，也没有后端。
function CatalogReport({code}:{code:string}){
  const { t } = useLanguage();
  const [notice,setNotice]=useState('');
  const copy=async(label:string,text:string)=>{try{await navigator.clipboard.writeText(text);setNotice('已复制'+label);}catch{setNotice(t('auto_3068635e'));}};
  return <details className="catalog-report"><summary>{t('auto_abe8dbac')}</summary>
    <p>{t('auto_b6ab10d2')}</p>
    <p>{t('auto_84a1da27')}<span className="catalog-report-value">{BEAUTY_REPORT_EMAIL}</span><button type="button" onClick={()=>void copy('邮箱',BEAUTY_REPORT_EMAIL)}>{t('auto_4edd1d00')}</button></p>
    <p>{t('auto_25c01ebd')}<span className="catalog-report-value">{code}</span><button type="button" onClick={()=>void copy('作品标识',code)}>{t('auto_4edd1d00')}</button></p>
    <p><a href={beautyReportMailto(code)}>{t('auto_18dfd6b5')}</a></p>
    {notice&&<p role="status">{notice}</p>}
  </details>;
}

function CatalogDetail({entry,onClose,onReceive}:{entry:BeautyCatalogEntry;onClose:()=>void;onReceive:(pack:unknown,share:BeautyShare)=>Promise<void>}){
  const { t } = useLanguage();
  const {dialog,trial}=useWardrobeDetailDialog();
  useModalOpenMarker(!trial?.active);
  const [pack,setPack]=useState<unknown>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const [terms,setTerms]=useState<BeautyShare>(entry),[accepted,setAccepted]=useState(false);
  useLocalBackHandler(()=>{if(!busy)onClose();return true;}, 40);
  const readCurrent = async () => {
    const latest = await beautyRequest<BeautyShare>(`/shares/${entry.code}`);
    if (!sameCatalogTerms(terms,latest)) {
      setTerms(latest); setAccepted(false);
      throw Error('作者已更新作品或使用规范，请重新阅读并确认。封面与预览仍为目录版本。');
    }
    return {latest,data:await downloadBeauty(latest,latest.kind)};
  };
  const canTry = trial && entry.kind==='chat-decoration' && !entry.categories.some(category=>['date','story','collaboration','journal','schedule'].includes(category));
  const run=async(work:()=>Promise<void>)=>{setBusy(true);setError('');try{await work();}catch(e){setError(e instanceof Error?e.message:t('auto_51d3cb57'));}finally{setBusy(false);}};
  return createPortal(<dialog ref={dialog} className="wardrobe-detail" aria-label={entry.metadata.name+'装扮详情'} onCancel={e=>{e.preventDefault();if(!busy)onClose();}}>
    <header><button disabled={busy} aria-label={t('auto_a0ad537e')} onClick={onClose}>‹</button><span>{t('auto_551ec269')}</span><span className="wardrobe-detail-label">{t('auto_cd74ed1a')}</span></header>
    <div className="wardrobe-detail-scroll">
      <div className="wardrobe-detail-stage">{pack?<BeautyPresetPreview data={pack}/>:<><img className="catalog-detail-cover" src={BEAUTY_CATALOG_URL+'/'+entry.cover} alt={entry.metadata.name+'封面'}/><button className="catalog-preview-button" disabled={busy} onClick={()=>void run(async()=>setPack(await loadCatalogPreview(entry)))}>{t('auto_07a76764')}</button></>}</div>
      <div className="wardrobe-detail-info"><h2>{terms.metadata.name}</h2><p>{tx('作者 · {credit}', { credit: terms.metadata.credit })}</p>
        <p>{terms.metadata.allowRemix?t('auto_3e01c2ea'):t('auto_29cb321c')} · {terms.metadata.allowRedistribute?t('auto_c8851d2a'):t('auto_83d9d7c7')}</p>
        <p className="wardrobe-message">{terms.metadata.message}</p><p>Repo：{terms.metadata.platforms.join('、')}{terms.metadata.contact&&' · '+terms.metadata.contact}</p>
        <p>{tx('导出版本：{exportVersion}', { exportVersion: terms.metadata.exportVersion })}</p><p>{terms.metadata.bugFeedback==='welcome'?t('auto_31e46e75'):t('auto_e18a2392')}</p>
        <label className="catalog-accept"><Checkbox className={BEAUTY_CHECKBOX_CLASS} disabled={busy} checked={accepted} onChange={next=>setAccepted(next)}/>{t('auto_7c2836db')}</label>
        {error&&<p role="alert">{error}</p>}
        <CatalogReport code={entry.code}/>
      </div>
    </div>
    <footer>{canTry?<button className="is-secondary" disabled={busy||!accepted} onClick={()=>void run(async()=>{
      const {data,latest}=await readCurrent();
      await trial.start(validateDecoration(data),{kind:'imported',share:latest,credit:latest.metadata.credit,allowRemix:latest.metadata.allowRemix,allowRedistribute:latest.metadata.allowRedistribute},async()=>{await readCurrent();});
    })}>{t('auto_42257d18')}</button>:<span>{t('auto_0225b4ec')}</span>}<button disabled={busy||!accepted} onClick={()=>void run(async()=>{
      const {data,latest}=await readCurrent();await onReceive(data,latest);onClose();
    })}>{busy?t('auto_1d08846f'):t('auto_05809ae4')}</button></footer>
  </dialog>,document.body);
}

export default function BeautyCatalog({onBack,onReceive,initialCategory='all'}:{initialCategory?:BeautyCategory;onBack:()=>void;onReceive:(pack:unknown,share:BeautyShare)=>Promise<void>}){
  const { t } = useLanguage();
  const [entries,setEntries]=useState<BeautyCatalogEntry[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[attempt,setAttempt]=useState(0);
  const [category,setCategory]=useState<BeautyCategory>(initialCategory==='chat'?'all':initialCategory),[query,setQuery]=useState(''),[search,setSearch]=useState(false),[page,setPage]=useState(0);
  const [selected,setSelected]=useState<BeautyCatalogEntry>();
  const [lastClaim,setLastClaim]=useState<{name:string}>();
  useEffect(()=>{
    if(!lastClaim)return;
    const timer=window.setTimeout(()=>setLastClaim(undefined),3000);
    return ()=>window.clearTimeout(timer);
  },[lastClaim]);
  // Paging scrolls the whole page back to its top; aligning the list itself would tuck it under the sticky header.
  const pageTop=useRef<HTMLDivElement>(null);
  useEffect(()=>{pageTop.current?.querySelector('.wardrobe-categories [aria-pressed="true"]')?.scrollIntoView?.({block:'nearest',inline:'center'});},[category]);
  useLocalBackHandler(()=>{if(search){setSearch(false);setQuery('');}else onBack();return true;}, 30);
  useEffect(()=>{let alive=true;setLoading(true);setError('');loadBeautyCatalog().then(c=>{if(alive)setEntries(shuffleCatalog(c.entries.filter(e=>belongsInBeautyLibrary(e.categories as BeautyCategory[],'chat'))));}).catch(e=>{if(alive)setError(e instanceof Error?e.message:t('auto_4ba24221'));}).finally(()=>{if(alive)setLoading(false);});return()=>{alive=false;};},[attempt]);
  const needle=query.trim().toLocaleLowerCase();
  const filtered=entries.filter(e=>(category==='all'||e.categories.includes(category))&&`${e.metadata.name}\n${e.metadata.credit}`.toLocaleLowerCase().includes(needle));
  const pages=Math.max(1,Math.ceil(filtered.length/12)),current=Math.min(page,pages-1);
  return <div className="beauty-wardrobe beauty-catalog" ref={pageTop}>
    <div className="wardrobe-navigation"><header className="wardrobe-topline"><button className="wardrobe-back" aria-label={t('auto_cee3105b')} onClick={onBack}>‹</button><h2>{t('auto_144747b4')}{' '}<small>{t('auto_6bb1fe4c')}</small></h2><div className="wardrobe-header-actions"><button aria-label={t('auto_d817a83f')} onClick={()=>setSearch(v=>!v)}><svg viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/></svg></button></div></header>
      <OverflowRow role="navigation" className="wardrobe-categories" aria-label={t('auto_87a24d41')}>{BEAUTY_CATEGORIES.filter(([id])=>id==='all'||(id!=='chat'&&belongsInBeautyLibrary([id],'chat'))).map(([id,label])=><button key={id} aria-pressed={category===id} onClick={()=>{setCategory(id);setPage(0);}}>{label}</button>)}</OverflowRow>
    </div>
    <div className="wardrobe-content">
      {search&&<input autoFocus className="wardrobe-search" aria-label={t('auto_b38dbe86')} placeholder={t('auto_50b0d0e1')} value={query} onChange={e=>{setQuery(e.target.value);setPage(0);}}/>}
      <div className="wardrobe-list-caption"><h3>{t('auto_614be792')}</h3><span>{tx('{length} 款', { length: filtered.length })}{' '}<button disabled={loading} onClick={()=>{setPage(0);setAttempt(v=>v+1);}}>{t('auto_5ce653f3')}</button> <button onClick={()=>{setEntries(v=>shuffleCatalog(v));setPage(0);}}>{t('auto_b0d66234')}</button></span></div>
      {loading?<p role="status">{t('auto_cefe40f5')}</p>:error?<div role="alert"><p>{error}</p><button onClick={()=>setAttempt(v=>v+1)}>{t('auto_e2d53a6d')}</button></div>:<>
        <div className="wardrobe-grid">{filtered.slice(current*12,current*12+12).map(entry=><article className="wardrobe-item" key={entry.code}><button className="wardrobe-tile" aria-label={'预览 '+entry.metadata.name} onClick={()=>setSelected(entry)}><div className="wardrobe-cover"><img loading="lazy" decoding="async" src={BEAUTY_CATALOG_URL+'/'+entry.cover} alt={entry.metadata.name} onError={e=>{e.currentTarget.style.visibility='hidden';}}/></div><strong>{entry.metadata.name}</strong><span className="wardrobe-credit">{entry.metadata.credit}</span></button></article>)}</div>
        {!filtered.length&&<div className="wardrobe-empty"><span>✧</span><h3>{needle?t('auto_0be9012d'):t('auto_47c05d3f')}</h3><p>{needle?t('auto_951131eb'):t('auto_272282b9')}</p></div>}
        {pages>1&&<nav className="wardrobe-pagination" aria-label={t('auto_946a6209')}><button disabled={current===0} onClick={()=>{setPage(current-1);pageTop.current?.scrollIntoView({block:'start'});}}>{t('auto_b41561d8')}</button><span>{current+1} / {pages}</span><button disabled={current+1===pages} onClick={()=>{setPage(current+1);pageTop.current?.scrollIntoView({block:'start'});}}>{t('auto_67a246a3')}</button></nav>}
      </>}
    </div>
    <div className="catalog-claim-status" role="status">{lastClaim && t('auto_6d52c470').split('{name}').join(String(lastClaim.name))}</div>
    {selected&&<CatalogDetail key={selected.revision} entry={selected} onClose={()=>setSelected(undefined)} onReceive={async(data,share)=>{
      await onReceive(data,share);
      setLastClaim({name:share.metadata.name});
    }}/>}
  </div>;
}
