import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, CaretRight, X } from '@phosphor-icons/react';
import { useOS } from '../../context/OSContext';
import type { CharacterProfile, VRRoomId, VRSARActivity, VRWorldCharState } from '../../types';
import { ORDINARY_ACTIVITIES, SAR_ACTIVITIES } from '../../utils/vrWorld/activityChoices';
import { vrRoomInPackage } from '../../utils/vrWorld/constants';
import './vr-activity-picker.css';
import { useLanguage } from '../../context/LanguageContext';

export function VRActivityPicker({char,libraryAvailable,gardenReason,onGo,onClose}:{
    char:CharacterProfile; libraryAvailable:boolean; gardenReason?:string;
    onGo:(room?:VRRoomId,activity?:VRSARActivity)=>void; onClose:()=>void;
}) {
  const { t } = useLanguage();
    const [group,setGroup]=useState<'ordinary'|'sar'|null>(null);
    const panel=useRef<HTMLElement>(null), {registerBackHandler}=useOS();
    const back=()=>group?setGroup(null):onClose();
    const latestBack=useRef(back);latestBack.current=back;
    useEffect(()=>registerBackHandler(()=>{latestBack.current();return true;}),[registerBackHandler]);
    useEffect(()=>{
        const escape=(event:KeyboardEvent)=>{if(event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();latestBack.current();}};
        window.addEventListener('keydown',escape,true);
        return ()=>window.removeEventListener('keydown',escape,true);
    },[]);
    useEffect(()=>{panel.current?.querySelector<HTMLButtonElement>('header button')?.focus();},[group]);
    useEffect(()=>{
        const previous=document.activeElement;
        panel.current?.querySelector<HTMLButtonElement>('header button')?.focus();
        return ()=>{if(previous instanceof HTMLElement&&previous.isConnected)previous.focus({preventScroll:true});};
    },[]);
    return <div className="vra-backdrop" onClick={onClose} onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();back();}}}>
        <section ref={panel} className="vra-picker" role="dialog" aria-modal="true" aria-label={t('auto_daf76758').split('{name}').join(String(char.name))} onClick={e=>e.stopPropagation()} onKeyDown={e=>{
            if(e.key!=='Tab')return;
            const elements=Array.from(panel.current?.querySelectorAll<HTMLElement>('button:not(:disabled)')||[]);
            if(document.activeElement===(e.shiftKey?elements[0]:elements.at(-1))){e.preventDefault();(e.shiftKey?elements.at(-1):elements[0])?.focus();}
        }}>
            <header><button aria-label={group?t('auto_f05fa9d1'):t('auto_4a50a48f')} onClick={back}>{group?<ArrowLeft size={20}/>:<X size={20}/>}</button><div><small>KANATA · INVITATION</small><h2>{group==='ordinary'?t('auto_cc54d9dd'):group==='sar'?t('auto_e0ae48e1'):t('auto_af45d680').split('{name}').join(String(char.name))}</h2></div></header>
            <main>{!group?<>
                <button className="vra-group" onClick={()=>setGroup('ordinary')}><span><b>{t('auto_cc54d9dd')}</b><small>{t('auto_450f9194')}</small></span><CaretRight size={18}/></button>
                <button className="vra-group" onClick={()=>setGroup('sar')}><span><b>{t('auto_e0ae48e1')}</b><small>{t('auto_b65bc58e')}</small></span><CaretRight size={18}/></button>
            </>:group==='ordinary'?ORDINARY_ACTIVITIES.map(a=><button className="vra-choice" key={a.id} disabled={a.id==='library'&&!libraryAvailable} onClick={()=>onGo(a.id)}><span><b>{a.name}</b><small>{a.id==='library'&&!libraryAvailable?t('auto_d796935e'):a.description}</small></span><CaretRight size={15}/></button>):SAR_ACTIVITIES.map(a=><button className="vra-choice" key={a.id} disabled={a.id==='garden'&&!!gardenReason} onClick={()=>onGo('sar',a.id)}><span><b>{a.name}</b><small>{a.id==='garden'&&gardenReason?gardenReason:a.description}</small></span><CaretRight size={15}/></button>)}</main>
            <footer><p>{t('auto_ea900316')}</p>{!group?<button onClick={()=>onGo()}>{t('auto_747d8c64')}</button>:group==='sar'?<button onClick={()=>onGo('sar')}>{t('auto_5f09a9fa')}</button>:null}</footer>
        </section>
    </div>;
}

export function VRActivityRestrictions({char,onChange}:{char:CharacterProfile;onChange:(update:(state:VRWorldCharState)=>VRWorldCharState)=>void}) {
  const { t } = useLanguage();
    const rooms=char.vrState?.excludedAutoRooms||[], sar=char.vrState?.excludedAutoSARActivities||[];
    const sarBlocked=rooms.includes('sar');
    const count=ORDINARY_ACTIVITIES.filter(a=>rooms.includes(a.id)).length+(sarBlocked?SAR_ACTIVITIES.length:SAR_ACTIVITIES.filter(a=>sar.includes(a.id)).length);
    return <details className="vra-restrictions"><summary>{t('auto_378a5408')}{' '}<span>{count?t('auto_652287c3').split('{count}').join(String(count)):t('auto_b2887e48')}</span></summary>
        <p>{t('auto_d52f3a12')}</p>
        <fieldset><legend>{t('auto_cc54d9dd')}</legend>{ORDINARY_ACTIVITIES.map(a=><label key={a.id}><input type="checkbox" aria-label={t('auto_b4b88c96').split('{name}').join(String(a.name))} checked={rooms.includes(a.id)} onChange={()=>onChange(s=>({...s,excludedAutoRooms:toggle(s.excludedAutoRooms,a.id)}))}/><span>{a.name}</span></label>)}</fieldset>
        <fieldset><legend>{t('auto_e0ae48e1')}</legend><label className="vra-whole"><input type="checkbox" aria-label={t('auto_d6eba987')} checked={sarBlocked} onChange={()=>onChange(s=>({...s,excludedAutoRooms:toggle(s.excludedAutoRooms,'sar')}))}/><span>{t('auto_67ed7b32')}</span></label>{SAR_ACTIVITIES.map(a=><label key={a.id} className={sarBlocked?'is-inherited':''}><input type="checkbox" aria-label={t('auto_39090dc5').split('{name}').join(String(a.name))} checked={sarBlocked||sar.includes(a.id)} disabled={sarBlocked} onChange={()=>onChange(s=>({...s,excludedAutoSARActivities:toggle(s.excludedAutoSARActivities,a.id)}))}/><span>{a.name}</span></label>)}</fieldset>
        {count===ORDINARY_ACTIVITIES.length+SAR_ACTIVITIES.length&&<p role="status">{t('auto_d0ba9d5e')}</p>}
        {/* 这份构建里没有的房间（iOS 包的邮局）界面上看不到，它的排除项不跟着清掉（docs/ios-package.md「数据往返无损」） */}
        <button type="button" disabled={!count} onClick={()=>onChange(s=>({...s,excludedAutoRooms:(s.excludedAutoRooms||[]).filter(id=>!vrRoomInPackage(id)),excludedAutoSARActivities:[]}))}>{t('auto_f760d168')}</button>
    </details>;
}

function toggle<T extends string>(values:T[]|undefined,id:T):T[]{return values?.includes(id)?values.filter(x=>x!==id):[...(values||[]),id];}
