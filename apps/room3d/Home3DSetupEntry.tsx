import React, {useEffect, useRef, useState} from 'react';
import {useOS} from '../../context/OSContext';
import Home3DEntry from './Home3DEntry';
import HomeFigureStudio from '../../components/character/HomeFigureStudio';
import {isHomeDefinition} from './homeDefinition';
import {isScheduleFeatureOn, generateDailyScheduleForChar, isScheduleGeneratingFor} from '../../utils/scheduleGenerator';
import {getDailyScheduleForChar} from '../../utils/dailySchedule';
import {hasHomeSchedulePositions} from '../../utils/homeSchedule';
import {createStarterHome} from './starterHome.js';
import {HomePalettePicker} from './HomePalettePicker';
import {markAmsgStateDirty} from '../../utils/amsgStateSync';
import TokenImg from '../../components/os/TokenImg';
import BackButton from '../../components/os/BackButton';
import {UserCircle,CheckCircle} from '@phosphor-icons/react';
import {homelyPaletteStyle} from '../../components/os/homelyPalette';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

export default function Home3DSetupEntry(props: React.ComponentProps<typeof Home3DEntry>) {
  const { t } = useLanguage();
    const {userProfile, apiConfig, groups, realtimeConfig, theme} = useOS();
    // 入住引导、双方手办柜和捏人器共用居家配色，整个流程底色一致
    const homelyStyle = homelyPaletteStyle(theme?.homelyPalette);
    const char = props.character;
    const homely = props.presentation === 'homely';
    const [figureOwner, setFigureOwner] = useState<'user' | 'char' | 'choose' | null>(null);
    const [needsSchedule, setNeedsSchedule] = useState<boolean | null>(null);
    const [skipSchedule, setSkipSchedule] = useState(false);
    const [busy, setBusy] = useState(false), [error, setError] = useState('');
    const [retry, setRetry] = useState(0);
    const alive = useRef(true);
    useEffect(() => {alive.current = true; return () => {alive.current = false;};}, []);
    const defined = isHomeDefinition(char?.homeDefinition);
    const hasRooms = !!char?.home3D?.rooms.length;
    const onChange = useRef(props.onChange); onChange.current = props.onChange;
    const choosePalette = async (palette:string) => {
        if(busy)return;setBusy(true);setError('');
        try {
            const response=await fetch(`${import.meta.env.BASE_URL}room3d/catalog.json`);
            if(!response.ok)throw Error('房间素材加载失败');
            const catalog=await response.json();
            if(alive.current)onChange.current(createStarterHome(catalog,palette));
        }catch(e){if(alive.current)setError(String(e));}
        finally{if(alive.current)setBusy(false);}
    };
    const roomKey = char?.home3D?.rooms.map(room => room.id).join('|');
    useEffect(() => {
        let cancelled = false; setNeedsSchedule(null);
        if (!char || !defined || !hasRooms) return;
        if (!isScheduleFeatureOn(char)) {setNeedsSchedule(false); return;}
        getDailyScheduleForChar(char).then(schedule => {if (!cancelled) setNeedsSchedule(!hasHomeSchedulePositions(schedule, char));})
            .catch(() => {if (!cancelled) {setError(t('auto_b1d1703e')); setNeedsSchedule(null);}});
        return () => {cancelled = true;};
    }, [char?.id, char?.scheduleFeatureEnabled, char?.scheduleStyle, defined, roomKey, retry]);
    const regenerate = async () => {
        if (!char || busy) return;
        // 聊天那边（含云端）正在生成这个角色的日程时不另起一份：晚到的那份会把这里刚生成的盖掉。
        if (isScheduleGeneratingFor(char.id)) {setError(t('auto_dcdc0a0f')); return;}
        if (!apiConfig.apiKey || !apiConfig.baseUrl || !apiConfig.model) {setError(t('auto_34ecf6fc')); return;}
        setBusy(true); setError('');
        try {
            const result = await generateDailyScheduleForChar(char, userProfile, apiConfig, true);
            if (!result) throw Error('生成未完成或部分日程缺少房间，原日程已保留。请重试。');
            markAmsgStateDirty({char, userProfile, groups, realtimeConfig});
            if (alive.current) setNeedsSchedule(false);
        } catch (e) {if (alive.current) setError(e instanceof Error ? e.message : String(e));}
        finally {if (alive.current) setBusy(false);}
    };
    if (!char) return <Home3DEntry {...props} />;
    const charReady = !!char.chibiStudio?.home3D?.state, userReady = homely || !!userProfile.chibiStudio?.home3D?.state;
    const residents = homely ? [] : [
        ...(userReady ? [{id: 'user', label: userProfile.name || '你', state: userProfile.chibiStudio!.home3D!.state, hair: userProfile.chibiStudio!.home3D!.hair}] : []),
        ...(props.residents ?? []).filter(resident => resident.id !== 'user'),
    ];
    let gate: React.ReactNode;
    const button = 'min-h-[48px] w-full rounded-xl border border-[#b0b0b0] px-4 py-3 mt-3 disabled:opacity-40';
    if (!charReady || !userReady || !hasRooms || needsSchedule === null || needsSchedule && !skipSchedule) {
        gate = <section className="home-definition" style={homelyStyle}><div className="home-definition-content">
            <BackButton onClick={() => {if (!busy) props.onBack();}} />
            <p className="home-definition-eyebrow">{tx('入住 ·')}{' '}{!charReady || !userReady?t('auto_3c946155'):t('auto_56f90f19')}</p>
            <h1>{!charReady || !userReady ? t('auto_cb0ce4ba') : t('auto_eb657151')}</h1>
            {!charReady || !userReady ? <><p className="home-definition-intro">{homely?t('auto_537d34a6'):t('auto_40e60779')}</p>
                <div className="home-resident-choices">{[{id:'char' as const,name:char.name,ready:charReady,img:char.chibiStudio?.home3D?.img??char.sprites?.chibi},{id:'user' as const,name:userProfile.name||'你',ready:userReady,img:userProfile.chibiStudio?.home3D?.img??userProfile.vrState?.chibi?.img}].filter(owner=>!homely||owner.id==='char').map(owner=><button key={owner.id} onClick={()=>setFigureOwner(owner.id)} aria-label={`${owner.id==='char'?char.name:'你'}的形象 · ${owner.ready?'已准备好，可修改':'去捏人'}`}><span className="home-resident-preview">{owner.img?<TokenImg value={owner.img}/>:<UserCircle size={76} weight="thin"/>}</span><strong>{owner.name}</strong><span>{owner.ready?<><CheckCircle/>{t('auto_d42e79d5')}</>:t('auto_61ea92e1')}</span></button>)}</div><p className="home-onboarding-footnote">{homely?t('auto_95ed40ae'):t('auto_6ffbe355')}</p></> : !hasRooms || needsSchedule === null ? <p>{t('auto_49bc26e5')}</p> : <>
                <p className="home-definition-intro">{tx('{name}的旧日程还没标房间。补全后，在家和外出都会同步到这里。', { name: char.name })}</p>
                <p className="home-onboarding-footnote">{t('auto_6a1c7657')}</p>
                <button className="home-definition-submit" disabled={busy} onClick={() => void regenerate()}>{busy ? t('auto_e6225aea') : t('auto_9c82a73d')}</button>
                <button className={button} disabled={busy} onClick={() => setSkipSchedule(true)}>{t('auto_d0d583f9')}</button></>}
            {error && <div role="alert" className="mt-4 text-sm text-red-700">{error}<button className={button} disabled={busy} onClick={() => {setError(''); setRetry(n => n + 1);}}>{t('auto_4fab9865')}</button></div>}
        </div></section>;
    }
    if(!hasRooms&&charReady&&userReady)gate=<section className="home-definition" style={homelyStyle}><div className="home-definition-content"><BackButton onClick={props.onBack} /><HomePalettePicker busy={busy} onChoose={id=>void choosePalette(id)}/>{error&&<p role="alert">{error}</p>}</div></section>;
    return <><Home3DEntry {...props} suspended={props.suspended||figureOwner!==null} user={userProfile} api={apiConfig} conversationContext={{groups,realtimeConfig}} residents={residents} formStyle={homelyStyle} beforeEnter={gate} onFigures={() => setFigureOwner(homely?'char':'choose')} />
        {figureOwner==='choose'?<div className="home-cabinet-choose" style={homelyStyle} role="dialog" aria-label={t('auto_a672ecfb')}><BackButton onClick={()=>setFigureOwner(null)} aria-label={t('auto_d218177a')} /><h2>{t('auto_14222abd')}</h2><div className="home-resident-choices"><button onClick={()=>setFigureOwner('char')}><UserCircle size={52}/><strong>{char.name}</strong></button><button onClick={()=>setFigureOwner('user')}><UserCircle size={52}/><strong>{userProfile.name||t('auto_5630b886')}</strong></button></div></div>:figureOwner&&<HomeFigureStudio key={figureOwner} charId={figureOwner === 'char' ? char.id : undefined} onClose={() => setFigureOwner(null)} startEditing={figureOwner === 'char' ? !charReady : !userReady} />}
    </>;
}
