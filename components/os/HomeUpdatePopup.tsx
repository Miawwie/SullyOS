import React,{useEffect,useRef,useState} from 'react';
import {ArrowLeft,ArrowRight,MagnifyingGlassPlus,X} from '@phosphor-icons/react';
import {HOME_UPDATE_KEY,HOME_UPDATE_PAGES} from '../../utils/homeUpdate';
import './home-update.css';
import { useLanguage } from '../../context/LanguageContext';

function ScreenshotZoom({children,onClose}:{children:React.ReactNode;onClose:()=>void}){
  const { t } = useLanguage();
 const dialog=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const previous=document.activeElement as HTMLElement|null;dialog.current?.showModal();return()=>{dialog.current?.close();if(previous?.isConnected)previous.focus();};},[]);
 return <dialog ref={dialog} className="home-release-zoom" aria-label={t('auto_b6c77386')} onCancel={event=>{event.preventDefault();event.stopPropagation();onClose();}}><button autoFocus onClick={onClose}>{t('auto_6cb155a6')}{' '}<X size={19}/></button>{children}</dialog>;
}

export default function HomeUpdatePopup({onDone,onVisit,onGuide}:{onDone:()=>void;onVisit:()=>void;onGuide:()=>void}){
  const { t } = useLanguage();
 const dialog=useRef<HTMLDialogElement>(null),scroll=useRef<HTMLDivElement>(null);
 const [page,setPage]=useState(0),[zoom,setZoom]=useState(false),[failed,setFailed]=useState(false);
 const item=HOME_UPDATE_PAGES[page];
 useEffect(()=>{const previous=document.activeElement as HTMLElement|null;dialog.current?.showModal();return()=>{dialog.current?.close();if(previous?.isConnected)previous.focus();};},[]);
 useEffect(()=>{scroll.current?.scrollTo?.({top:0});setFailed(false);},[page]);
 const finish=(callback:()=>void)=>{try{localStorage.setItem(HOME_UPDATE_KEY,'1');}catch{/* Closing remains available when storage is full. */}callback();};
 const image=<img src={`${import.meta.env.BASE_URL}assets/updates/home3d-beta/${item.image}`} alt={item.alt} onError={()=>setFailed(true)} draggable={false}/>;
 return <dialog ref={dialog} className="home-release" aria-labelledby="home-release-title" onCancel={event=>{event.preventDefault();if(zoom)setZoom(false);else finish(onDone);}}>
  <header className="home-release-header"><span>{t('auto_5448250a')}</span><span>{t('auto_fad29854')}{' '}<b>{t('auto_6bb1fe4c')}</b></span><button aria-label={t('auto_9b6c848d')} onClick={()=>finish(onDone)}><X size={20}/></button></header>
  <div ref={scroll} className="home-release-scroll">
   <div key={page} className="home-release-page">
    <figure className={`home-release-figure ${page===0?'home-release-cover':''}`}><button className="home-release-shot" aria-label={t('auto_4676fda4').split('{label}').join(String(item.label))} onClick={()=>setZoom(true)} disabled={failed}>{failed?<span>{t('auto_ced7dd90')}</span>:image}<span className="home-release-enlarge"><MagnifyingGlassPlus size={16}/>{' '}{t('auto_4f729fc7')}</span></button><figcaption>{t('auto_793230b9')}</figcaption></figure>
    <div className="home-release-copy"><p className="home-release-kicker">0{page+1} / {item.label}</p><h2 id="home-release-title">{item.title}</h2><p className="home-release-text">{item.text}</p><p className="home-release-route">{item.route}</p><p className="home-release-note">{item.note}</p>{page===0&&<p className="home-release-beta">{t('auto_456f87b3')}</p>}</div>
   </div>
  </div>
  <footer className="home-release-footer"><nav aria-label={t('auto_79592a41')}>{HOME_UPDATE_PAGES.map((entry,i)=><button key={entry.label} aria-label={t('auto_ba442ab0').split('{p}').join(String(i+1)).split('{label}').join(String(entry.label))} aria-current={page===i?'step':undefined} onClick={()=>setPage(i)}><span/></button>)}</nav><div className="home-release-actions"><button className="home-release-back" disabled={page===0} onClick={()=>setPage(page-1)} aria-label={t('auto_b41561d8')}><ArrowLeft size={19}/></button>{page<HOME_UPDATE_PAGES.length-1?<button className="home-release-primary" onClick={()=>setPage(page+1)}>{t('auto_67a246a3')}{' '}<ArrowRight size={18}/></button>:<button className="home-release-primary" onClick={()=>finish(onVisit)}>{t('auto_80818686')}{' '}<ArrowRight size={18}/></button>}</div><button className="home-release-guide" onClick={()=>finish(onGuide)}>{t('auto_27533383')}</button></footer>
  {zoom&&<ScreenshotZoom onClose={()=>setZoom(false)}>{image}<p>{item.route}</p></ScreenshotZoom>}
 </dialog>;
}
