import React,{useState} from 'react';
import {X} from '@phosphor-icons/react';
import {SARDialogueCast} from './SARNpcArt';
import {SARDialogueChoices} from './SARDialogueChoices';
import type {AivenExpression} from '../../utils/vrWorld/sarArt';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

const GUIDES:Record<string,{expression:AivenExpression;text:string}>={
    start:{expression:'normal',text:tx('这里的水很安静。你可以先钓一会儿。')},
    fishing:{expression:'interested',text:tx('鱼和漂来的东西都可以收起来。钓到橡皮泥恐龙的话，记得带给我看看。')},
    garden:{expression:'happy',text:tx('茶几上那块是恐龙箱庭。放好以后，还可以给它们换个颜色。')},
    rest:{expression:'sleeping',text:tx('……我坐一会儿。你随意。')},
};
export function SARAivenDialogue({onClose,onOpen}:{onClose:()=>void;onOpen:(entry:'water'|'garden')=>void}){
  const { t } = useLanguage();
    const [topic,setTopic]=useState('start'),guide=GUIDES[topic];
    return <div className="sar-npc-dialogue fixed inset-0 z-[370] overflow-hidden bg-[#090a12]/78 backdrop-blur-[2px]" role="dialog" aria-modal="true" aria-label={t('auto_c065dd5b')}>
        <button type="button" onClick={onClose} aria-label={t('auto_0dcdfba4')} className="absolute right-4 z-20 grid h-9 w-9 place-items-center rounded-full bg-black/35 text-white/65" style={{top:'calc(var(--chrome-top) + .5rem)'}}><X size={17}/></button>
        <div className="sar-dialogue-portraits"><SARDialogueCast speaker="aiven" expression={guide.expression}/></div>
        <div className="sar-dialogue-panel"><div>
            <div className="px-5 pt-4 pb-4"><b className="text-[12px] tracking-[.18em] text-indigo-100">{t('auto_dae12098')}</b><p className="mt-2 text-[15px] leading-7 text-white/90">{guide.text}</p></div>
        </div></div>
        <SARDialogueChoices key={topic}>
            {(topic==='fishing'||topic==='garden')&&<button type="button" onClick={()=>onOpen(topic==='fishing'?'water':'garden')}>{topic==='fishing'?t('auto_d98604f4'):t('auto_3ec521bd')}</button>}
            {topic==='start'?<>{[['fishing','聊聊钓鱼'],['garden','聊聊恐龙'],['rest','先坐一会儿']].map(([id,label])=><button key={id} type="button" onClick={()=>setTopic(id)}>{label}</button>)}</>:<button type="button" onClick={()=>setTopic('start')}>{t('auto_28d1927f')}</button>}
            <button type="button" onClick={onClose}>{t('auto_8a1b0633')}</button>
        </SARDialogueChoices>
    </div>;
}
