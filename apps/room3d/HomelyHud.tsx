import React, {useEffect, useState} from 'react';
import {BookOpen, ChatCircle, HandWaving, TShirt} from '@phosphor-icons/react';
import type {HomeEditor} from './editor';
import type {ScheduleSlot} from '../../types';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

export default function HomelyHud({editor,name,schedule,panel,onPanel,onFigures,ready,music}:{editor:HomeEditor;name:string;schedule:Pick<ScheduleSlot,'startTime'|'activity'>|null;panel:string|null;onPanel:(panel:string|null)=>void;onFigures?:()=>void;ready:boolean;music?:React.ReactNode}) {
  const { t } = useLanguage();
  const [scene,setScene]=useState(()=>editor.getHomeScene());
  const [notice,setNotice]=useState('');
  useEffect(()=>{const timer=setInterval(()=>{if(!document.hidden)setScene(editor.getHomeScene());},1000);return()=>clearInterval(timer);},[editor]);
  useEffect(()=>{if(!notice)return;const timer=setTimeout(()=>setNotice(''),3500);return()=>clearTimeout(timer);},[notice]);
  return <>
    <header className="homely-heading"><span>{t('auto_c4e1aa11')}{' '}<i/> {scene.roomName}</span><h1>{name}</h1><p role="status">{!ready?t('auto_7418cf71'):scene.present?scene.activity:t('auto_7bb33672')}</p><div className="homely-schedule" aria-label={t('auto_1262dd41')}><small>{tx('当前日程')}{schedule&&<> · <time>{schedule.startTime}</time>{' '}{t('auto_29195326')}</>}</small><p>{schedule?.activity||t('auto_c97b343f')}</p></div>{music}</header>
    <nav className="homely-moments" aria-label={t('auto_a5580fcb')}>
      <button aria-label={t('auto_8277da4a')} disabled={!ready||!scene.present||scene.busy} onClick={()=>{setNotice(editor.playHomeResponse?.('local',undefined,.6,'vrma-8bd33d84e90c0243')?t('auto_b06675ba'):t('auto_8fce32ba'));}}><HandWaving size={22}/><span>{t('auto_85ed00f9')}</span></button>
      {onFigures&&<button onClick={onFigures}><TShirt size={22}/><span>{t('auto_bda13280')}</span></button>}
      <button onClick={()=>onPanel(panel==='journal'?null:'journal')}><BookOpen size={22}/><span>{t('auto_8d0e83fc')}</span></button>
    </nav>
    {panel!=='chat'&&<button className="homely-chat-open" aria-label={t('auto_47ad4593')} onClick={()=>onPanel('chat')}><ChatCircle size={22}/><span>{t('auto_458889e5')}</span></button>}
    {notice&&<p className="homely-feedback" role="status">{notice}</p>}
  </>;
}
