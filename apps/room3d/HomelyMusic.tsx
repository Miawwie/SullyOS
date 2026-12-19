import React,{useEffect,useState} from 'react';
import {Minus,MusicNotes,Pause,Play,SkipForward} from '@phosphor-icons/react';
import {useMusic} from '../../context/MusicContext';
import {useOS} from '../../context/OSContext';
import {AppID} from '../../types';
import TokenImg from '../../components/os/TokenImg';
import type {HomeEditor} from './editor';
import { useLanguage } from '../../context/LanguageContext';

export default function HomelyMusic({editor,visible=true,active=true}:{editor:HomeEditor;visible?:boolean;active?:boolean}) {
  const { t } = useLanguage();
  const {current,playing,progress,duration,loadingSong,togglePlay,nextSong,queue}=useMusic();
  const {openApp}=useOS();
  const [expanded,setExpanded]=useState(false);
  useEffect(()=>{editor.setHomelyMusic?.({playing:active&&playing&&!loadingSong,position:progress});},[editor,active,playing,loadingSong,progress,current?.id]);
  useEffect(()=>()=>editor.setHomelyMusic?.({playing:false,position:0}),[editor]);
  if(!visible||!current)return null;
  if(!expanded)return <section className="homely-music homely-music-compact" aria-label={t('auto_ae2c6908')}><button className="homely-music-summary" aria-label={t('auto_5f99f565').split('{name}').join(String(current.name))} aria-expanded={false} onClick={()=>setExpanded(true)}><MusicNotes size={14}/><span>{current.name}</span></button><button className="homely-music-toggle" onClick={togglePlay} disabled={loadingSong} aria-label={playing?t('auto_4f1cfe2f'):t('auto_d4d3a63d')}>{playing?<Pause size={15} weight="fill"/>:<Play size={15} weight="fill"/>}</button></section>;
  return <section className="homely-music" aria-label={t('auto_ae2c6908')}>
    <button className="homely-music-collapse" aria-label={t('auto_cde6a409')} aria-expanded={true} onClick={()=>setExpanded(false)}><Minus size={18}/></button>
    <button className="homely-music-track" onClick={()=>openApp(AppID.Music)} aria-label={t('auto_ce761d2f').split('{name}').join(String(current.name))}>
      <span className="homely-music-cover">{current.albumPic?<TokenImg value={current.albumPic}/>:<MusicNotes size={20}/>}</span>
      <span><strong>{current.name}</strong><small>{current.artists||t('auto_afb3c40c')}</small></span>
    </button>
    <div className="homely-music-controls"><span>{loadingSong?t('auto_ce56f617'):playing?t('auto_9fbe33b9'):t('auto_fcbae46b')}</span><button onClick={togglePlay} disabled={loadingSong} aria-label={playing?t('auto_4f1cfe2f'):t('auto_d4d3a63d')}>{playing?<Pause size={19} weight="fill"/>:<Play size={19} weight="fill"/>}</button><button onClick={nextSong} disabled={loadingSong||queue.length<2} aria-label={t('auto_bacea782')}><SkipForward size={19} weight="fill"/></button></div>
    <progress aria-label={t('auto_806df92f')} max={Math.max(1,duration)} value={Math.min(progress,Math.max(1,duration))}/>
  </section>;
}
