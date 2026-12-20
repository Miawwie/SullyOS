import React,{useState} from 'react';
import {AppID,type CharacterProfile} from '../../types';
import {Check,Clock,Shuffle} from '@phosphor-icons/react';
import {useBlobRefUrl} from '../../utils/blobRef';
import {TideChoice} from './TideChoice';
import {useOS} from '../../context/OSContext';
import {autoApp,observerIds,parseObservation,observationModes,observationMinutes,type Observation} from '../../utils/desktopPet/observation';
import {petImage,type PetState} from '../../utils/desktopPet/state';
import {isSelfPet} from '../../utils/desktopPet/self';
import {isPetReleased} from '../../utils/desktopPet/petRecord';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

function ObserverOption({char,on,select}:{char:CharacterProfile;on:boolean;select:()=>void}){
    const vector=char.chibiStudio?.vectorPet?.img;
    const photo=useBlobRefUrl(vector||petImage(char));
    const [broken,setBroken]=useState('');
    return <label className="tide-observer" title={char.name}>
        <input type="checkbox" checked={on} onChange={select} aria-label={char.name}/>
        <span className="tide-observer-face" aria-hidden="true">
            {photo&&photo!==broken?<span><img src={photo} alt="" className={vector?'is-vector':''}
                onError={()=>setBroken(photo)}/></span>:char.name.slice(0,1)}
            <i>{on&&<Check weight="bold" size={11}/>}</i>
        </span>
        <span className="tide-observer-name">{char.name}</span>
    </label>;
}

export function PetObservationSettings({state,change,apps}:{state:PetState;change:(fn:(s:PetState)=>void)=>void;apps:{id:AppID;name:string}[]}){
  const { t } = useLanguage();
    const {characters}=useOS();
    const helpId=React.useId();
    const [showHelp,setShowHelp]=useState(false);
    const observation=state.observation;
    const hasSelf=state.active.some(isSelfPet);
    const [mode,setMode]=useState<keyof typeof observationModes>(observation?.mode??'manual');
    const [ids,setIds]=useState(()=>observation?observerIds(observation):[state.primaryId||state.active[0]].filter(id=>id&&!isSelfPet(id)));
    const [minutes,setMinutes]=useState<Observation['minutes']>(observation?.minutes??3);
    const [scope,setScope]=useState<AppID[]>(observation?.apps??[AppID.Launcher]);
    const active=state.active.filter(id=>!isSelfPet(id)).map(id=>characters.find(c=>c.id===id)).filter((c):c is CharacterProfile=>!!c);
    const selfOnly=hasSelf&&!active.length;
    const allowed=apps.filter(a=>autoApp(a.id)&&!state.muted.includes(a.id));
    const selected=scope.filter(id=>allowed.some(a=>a.id===id));
    const participants=ids.filter(id=>active.some(char=>char.id===id));
    const watching=observerIds(observation).filter(id=>isPetReleased(state,id)).map(id=>active.find(char=>char.id===id)?.name).filter(Boolean);
    const next=mode!=='manual'&&participants.length ? parseObservation({
        mode,minutes,charId:participants[0],charIds:participants,apps:selected,
    }):undefined;
    const changed=JSON.stringify(observation)!==JSON.stringify(next);
    const IntervalIcon=mode==='random'?Shuffle:Clock;
    function manual(){
        setMode('manual');
        if(observation)change(s=>{delete s.observation;});
    }
    function save(){
        if(!next)return;
        change(s=>{
            if(!observerIds(next).every(id=>s.active.includes(id))||next.apps.some(id=>s.muted.includes(id)))
                throw Error('出勤或回避范围已变化，请重新选择');
            s.observation=next;
        });
    }
    return <div className="pet-card pet-vision" data-pet-private>
        <div className="tide-vision-heading">
            <h2 className="pet-card-title tide-setting-title">
                <svg aria-hidden="true" viewBox="0 0 28 28">
                    <path d="M1 14Q14-3 27 14 14 31 1 14Z" opacity=".26"/>
                    <circle cx="14" cy="14" r="6"/>
                    <path fill="var(--tide-on-accent)" d="M15 9q0 4 4 4-4 0-4 4-1-4-4-4 3 0 4-4Z"/>
                </svg>{t('auto_9b3fe6ee')}</h2>
            {!selfOnly&&<button type="button" className="tide-vision-help" aria-label={t('auto_ce17b933')}
                aria-expanded={showHelp} aria-controls={helpId} onClick={()=>setShowHelp(open=>!open)}>
                <span aria-hidden="true">?</span>
            </button>}
        </div>
        {hasSelf&&<p className="pet-hint">{tx('自己的桌宠不能借眼看屏幕。')}{selfOnly?t('auto_7a891d9e'):''}</p>}
        {!selfOnly&&<>
        <div className="pet-hint tide-privacy tide-vision-notes" id={helpId} hidden={!showHelp}>
            <p>{t('auto_ab31cfd8')}</p>
            <p><strong>{t('auto_50a3a87e')}</strong>{t('auto_191a749f')}</p>
            <p><strong>{t('auto_4f509ae8')}</strong>{t('auto_c2827db1')}</p>
            <p><strong>{t('auto_f6d0bf42')}</strong>{t('auto_6f3aac69')}</p>
        </div>
        <p className="pet-hint" role="status">{observation?
            (!state.enabled?t('auto_9ba664f7'):!watching.length?t('auto_16f20872'):!observation.apps.some(id=>allowed.some(a=>a.id===id))?t('auto_de4f5f24'):watching.join('、')+' · '+observationModes[observation.mode]+'观察中'):
            mode==='manual'?t('auto_88ce0bd9'):t('auto_2d70a552')}</p>
        <div className="pet-pills" role="group" aria-label={t('auto_d3bd4667')}>{(['manual','interval','random'] as const).map(k=>
            <button key={k} type="button" aria-pressed={mode===k} onClick={()=>k==='manual'?manual():setMode(k)}>{observationModes[k]}</button>)}</div>
        {mode!=='manual'&&<>
            <div className="tide-observer-group" role="group" aria-label={t('auto_d6fc30ac')}>
                <div>{t('auto_d6fc30ac')}{' '}<small>{active.length?t('auto_abd54509'):t('auto_d5592797')}</small></div>
                {!!active.length&&<div className="tide-observers">
                    {active.map(c=><ObserverOption key={c.id} char={c} on={participants.includes(c.id)}
                        select={()=>setIds(participants.includes(c.id)?participants.filter(id=>id!==c.id):[...participants,c.id])}/>)}
                </div>}
            </div>
            <TideChoice label={t('auto_61064eb0')} value={String(minutes)}
                pick={n=>setMinutes(Number(n) as Observation['minutes'])}
                hint={mode==='random'?t('auto_c5e3c2a1'):t('auto_c0bb1db9')}
                options={observationMinutes.map(n=>({value:String(n),icon:<IntervalIcon weight="duotone"/>,
                    name:(mode==='random'?n+'～'+n*2:'每 '+n)+' 分钟'}))}/>
            <details><summary>{t('auto_0106dd3d')}{' '}<span>{tx('{length} 个', { length: selected.length })}</span></summary>
                <div className="pet-mute-grid">
                    {!allowed.length&&<p className="pet-hint">{t('auto_c552b9b4')}</p>}
                    {allowed.map(a=><label className="pet-mute-item" key={a.id}>{a.name}
                    <input type="checkbox" checked={selected.includes(a.id)} onChange={()=>setScope(prev=>prev.includes(a.id)?prev.filter(x=>x!==a.id):[...prev,a.id])}/>
                </label>)}</div>
            </details>
            <p className="pet-hint tide-privacy" id="tide-observation-privacy">{t('auto_8a5ec75c')}<strong>{t('auto_ff85bd41')}</strong>{t('auto_91cbd8a7')}</p>
            <button className="pet-primary" type="button" aria-describedby="tide-observation-privacy" disabled={!next||!changed} onClick={save}>
                {!participants.length?t('auto_9477d3d5'):!selected.length?t('auto_cf404173'):changed?(observation?t('auto_0450aa38'):t('auto_9d5b488d')):t('auto_55f12739')}
            </button>
        </>}
        </>}
        {selfOnly&&observation&&<p className="pet-hint" role="status">{t('auto_c3084e3a')}</p>}
        {observation&&<button type="button" className="pet-vision-stop" onClick={manual}>{t('auto_3a19657f')}</button>}
    </div>;
}
