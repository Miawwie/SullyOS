import { MarketResponseDetails } from './MarketResponseDetails';
import { MarketNPCReplyError } from '../../utils/vrWorld/marketNPCSession';
import { sarNpcContentEnabled } from '../../utils/vrWorld/sarNpcPreference';
import { acknowledgeSARUpdateNotice, hasReadSARUpdateNotice } from '../../utils/vrWorld/sarUpdateNotices';
import { SARUpdateDialogue } from './SARUpdateDialogue';
import { runMarketNPCSession } from '../../utils/vrWorld/marketNPCSession';
import { rollMarketVisitor } from '../../utils/vrWorld/marketRefresh';
import { SARFacilityGuide } from './SARFacilityGuide';
import { AivenFishSaleReceipt } from './AivenFishSaleReceipt';
import type { AivenFishSale } from '../../utils/vrWorld/fishingSale';
import { remainingSARBuyback, SAR_DAILY_BUYBACK } from '../../utils/vrWorld/sarEconomy';
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, X, Fish, BookOpen, DotsThree, PencilSimple, CaretRight, ArrowsClockwise } from '@phosphor-icons/react';
import type { APIConfig, CharacterProfile, RealtimeConfig, UserProfile } from '../../types';
import {
    personalFishingCollection, pendingFishingTrip, FISH_CATALOG, WEATHER_LABELS, FISHING_MARKET_STORAGE_KEY, addCatchToState, availableCatches, buyListing, catchValue,
    commentOnPost, createFishingMarketState, createListing, createRequest, ensureActorAccounts, ensureMarketDay,
    fulfillRequest, handleCollection, hatchEgg, listMarketActors, marketActorName, marketCatchSnapshot, mutateFishingMarket, readFishingMarketState,
    removeMarketPost, resolveFishingWeather, rollFishingCatch, sellFishToAiven, speciesById,
    type FishingCatch, type FishingMarketState, type FishingWeather, type MarketCatchSnapshot, type MarketListing, type MarketRequest,
} from '../../utils/vrWorld/fishingMarket';
import { flushMarketReceipts } from '../../utils/vrWorld/fishingCharacter';
import { flushFishingDeliveries } from '../../utils/vrWorld/fishingDelivery';
import { FishingGame } from './FishingGame';
import { FishArt } from './FishArt';
import { useConfirmDialog } from '../../hooks/useConfirmDialog';
import './fishing.css';
import './fishingBoard.css';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

type Tab = 'water' | 'catalog' | 'board' | 'more' | 'prices' | 'archive' | 'visit';
type Compose = 'listing' | 'item' | 'favor' | 'tip';
type BoardPost = MarketListing | MarketRequest;
const rarityLabel: Record<string,string> = {common:'常见',uncommon:'少见',rare:'稀有',epic:'奇珍',relic:'橡皮泥藏品'};
const statusLabel: Record<string,string> = {open:'展板中',sold:'已售出',fulfilled:'已完成',removed:'主动撤下',expired:'已到期'};
const ownerId = (p:BoardPost) => 'sellerId' in p ? p.sellerId : p.authorId;
const ownerName = (p:BoardPost) => p.alias || ('sellerName' in p ? p.sellerName : p.authorName);
const isFreeNote = (p:BoardPost) => !p.encounter && 'kind' in p && p.kind==='favor' && p.offer===0;
const postKind = (p:BoardPost) => p.encounter ? ('price' in p ? (p.price?'路人交易':'路人邀约') : '临时招募') : 'price' in p ? '转让' : p.kind==='item' ? '求物' : p.kind==='favor' ? (isFreeNote(p)?'便笺':'求回应') : '收心意';
const postAmount = (p:BoardPost) => 'price' in p ? p.price : p.offer;
const amountLabel = (p:BoardPost) => 'price' in p ? '售价' : p.kind==='tip' ? '心意' : '酬谢';
const specimenLabel = (c:MarketCatchSnapshot) => `${c.nickname?c.nickname+' · ':''}${speciesById(c.speciesId)?.name||'藏品'} · ${c.sizeCm} cm · ${c.quality} 星`;
const countdown = (deadline:number,now:number) => {
    const s=Math.max(0,Math.ceil((deadline-now)/1000)); return Math.floor(s/3600)+'h '+String(Math.floor(s/60)%60).padStart(2,'0')+'m';
};

interface Props {
    initialEntry?:'water'|'board'|'sell'; apiConfig?:APIConfig;
    characters:CharacterProfile[]; userProfile:UserProfile; realtimeConfig?:RealtimeConfig;
    addToast?:(message:string,type?:any)=>void; onClose:()=>void;
    onOpenGarden?:()=>void;
    onCharacterTrip:(char:CharacterProfile,mode:'fishing'|'market')=>Promise<{ok:boolean;reason?:string;activity?:string;detail?:string}>;
}
function tripError(result:{reason?:string;detail?:string}) {
    switch (result.reason) {
        case 'busy': return '角色正在进行另一项活动。';
        case 'no-api': return '请先配置角色或彼方 API。';
        case 'empty': return '模型没有返回可用的正文。';
        case 'truncated': return '模型回复被截断，请检查 API 输出上限。';
        case 'fishing-format': return '回复缺少有效的鱼获去向或反应。';
        case 'market-format': return '回复没有给出完整的布告板动作。';
        case 'fishing-settlement': return result.detail || '鱼获结算未完成。';
        default: return '这次活动未完成，请查看彼方调用记录。';
    }
}
export const FishingMarketOverlay:React.FC<Props> = ({initialEntry='water',apiConfig,characters,userProfile,realtimeConfig,addToast,onClose,onOpenGarden,onCharacterTrip}) => {
  const { t } = useLanguage();
    const { requestConfirm, confirmDialog } = useConfirmDialog({ portal: true });
    const actors=useMemo(()=>listMarketActors(userProfile,characters),[userProfile.name,characters]);
    const user=actors[0];
    const [state,setState]=useState<FishingMarketState>(()=>{try{return ensureMarketDay(readFishingMarketState());}catch{return createFishingMarketState();}});
    const [error,setError]=useState('');
    const [failedResponse,setFailedResponse]=useState<string|undefined>();
    const [weather,setWeather]=useState<FishingWeather|null>(null);
    const [tab,setTab]=useState<Tab>(initialEntry==='sell'?'catalog':initialEntry);
    const [boardNoticeRead,setBoardNoticeRead]=useState(()=>hasReadSARUpdateNotice('board'));
    const selling=initialEntry==='sell'&&tab==='catalog';
    const atWater=tab==='water'||tab==='catalog';
    const mainRef=useRef<HTMLElement>(null);
    const scrollPositions=useRef<Partial<Record<Tab,number>>>({});
    const visitReturn=useRef<'board'|'more'>('more');
    const goTo=(next:Tab)=>{if(next==='visit')visitReturn.current=tab==='board'?'board':'more';scrollPositions.current[tab]=mainRef.current?.scrollTop||0;setTab(next);setError('');};
    useLayoutEffect(()=>{if(mainRef.current)mainRef.current.scrollTop=scrollPositions.current[tab]||0;},[tab]);
    const [viewer,setViewer]=useState('user');
    const [busy,setBusy]=useState(false);
    const refreshInFlight = useRef(false);
    const [refreshNotice, setRefreshNotice] = useState('');
    const [trip,setTrip]=useState<string|null>(null);
    const tripResultRef=useRef<HTMLDivElement>(null);
    const [tripChar,setTripChar]=useState('');
    const [selectedCatch,setSelectedCatch]=useState<FishingCatch|null>(null);
    const [saleReceipt,setSaleReceipt]=useState<AivenFishSale|null>(null);
    const saleInFlight=useRef(false);
    const [compose,setCompose]=useState<Compose|null>(null);
    const [selectedPost,setSelectedPost]=useState<BoardPost|null>(null);
    const [postText,setPostText]=useState('');
    const [fulfillmentCatchId,setFulfillmentCatchId]=useState('');
    const [now,setNow]=useState(Date.now());
    const [archivePage,setArchivePage]=useState(0);
    const [inventoryPage,setInventoryPage]=useState(0);
    const [draft,setDraft]=useState({catchId:'',speciesId:'dinosaur-egg',label:'',price:'0',body:'',alias:''});
    const actor=actors.find(a=>a.id===viewer)||user;
    const report=(e:unknown)=>{const message=e instanceof Error?e.message:String(e);setError(message);addToast?.(message,'error');};
    const refresh=useCallback(()=>{try{setState(ensureMarketDay(readFishingMarketState()));}catch(e){setError(e instanceof Error?e.message:String(e));}},[]);
    useEffect(()=>{
        let alive=true;
        void mutateFishingMarket(s=>ensureActorAccounts(s,actors)).then(async s=>{
            if(alive)setState(s);
            if(initialEntry==='water'||initialEntry==='sell'){
                const value=await resolveFishingWeather(realtimeConfig,s.seed);if(alive)setWeather(value);
            }
            await flushFishingDeliveries(characters);
            await flushMarketReceipts(characters);
        }).catch(e=>{if(alive)setError(e instanceof Error?e.message:String(e));});
        const onStorage=(e:StorageEvent)=>{if(e.key===FISHING_MARKET_STORAGE_KEY)refresh();};
        window.addEventListener('vr-fishing-market-updated',refresh);window.addEventListener('storage',onStorage);
        const timer=setInterval(()=>{setNow(Date.now());refresh();},30_000);
        return()=>{alive=false;clearInterval(timer);window.removeEventListener('vr-fishing-market-updated',refresh);window.removeEventListener('storage',onStorage);};
    },[actors,realtimeConfig,refresh,characters,initialEntry]);
    const commit=async(change:(s:FishingMarketState)=>FishingMarketState)=>{
        const next=await mutateFishingMarket(change);setState(next);
        try{await flushFishingDeliveries(characters);await flushMarketReceipts(characters);}catch{setError(t('auto_522352ce'));}
        return next;
    };
    const actionInFlight=useRef(false);
    const act=async(change:(s:FishingMarketState)=>FishingMarketState,after?:()=>void)=>{
        if(busy||actionInFlight.current)return;actionInFlight.current=true;setBusy(true);setError('');
        try{await commit(change);after?.();}catch(e){report(e);}finally{actionInFlight.current=false;setBusy(false);}
    };
    const sellToAiven=async(catchId:string)=>{
        if(busy||saleInFlight.current)return;
        saleInFlight.current=true;setBusy(true);setError('');
        try{
            let receipt:AivenFishSale|undefined;
            await commit(s=>{const sold=sellFishToAiven(s,user,catchId);receipt=sold.sale;return sold.state;});
            setSelectedCatch(null);setSaleReceipt(receipt!);
        }catch(e){report(e);}finally{saleInFlight.current=false;setBusy(false);}
    };
    const npcAbort=useRef<AbortController|null>(null);
    useEffect(()=>()=>npcAbort.current?.abort(),[]);
    const refreshVisitors = async () => {
        if (refreshInFlight.current || busy || trip) return;
        refreshInFlight.current = true; setBusy(true); setError(''); setFailedResponse(undefined); setRefreshNotice('');
        try {
            const visitor = rollMarketVisitor(characters,Math.random,sarNpcContentEnabled());
            if (visitor) {
                setRefreshNotice(visitor.name + '正在看看布告板…');
                const result = await onCharacterTrip(visitor, 'market');
                if (!result.ok) throw new Error(tripError(result));
                refresh();
                setRefreshNotice(result.activity || (visitor.name + '来过了。'));
            } else {
                setRefreshNotice('路人正在看看最近的便笺…');
                const controller=new AbortController();npcAbort.current=controller;
                const result=await runMarketNPCSession(apiConfig,controller.signal);
                setState(result.state);
                await flushMarketReceipts(characters);
                setRefreshNotice(result.visitors.map(v=>v.name).join('、')+'来过了。'+(result.skipped.length?'有 '+result.skipped.length+' 项行动因便笺或余额变化未执行。':''));
            }
            setNow(Date.now());
        } catch (cause) { setRefreshNotice(''); setFailedResponse(cause instanceof MarketNPCReplyError ? cause.responseText : undefined); report(cause); }
        finally { npcAbort.current=null;refreshInFlight.current = false; setBusy(false); }
    };
    const onCaught=async(c:FishingCatch)=>{await commit(s=>addCatchToState(s,c));};
    const beginPost=(mode:Compose,catchId='')=>{
        const c=state.inventory.find(c=>c.id===catchId);
        setDraft({catchId,speciesId:'dinosaur-egg',label:'',price:c?String(catchValue(state,c)):mode==='tip'?'10':'0',body:'',alias:''});setCompose(mode);setError('');
    };
    const publish=()=>void act(s=>{
        const price=Number(draft.price);if(!draft.price.trim())throw new Error('请填写金额');
        if(compose==='listing'){
            const caught=draft.catchId?s.inventory.find(c=>c.id===draft.catchId):null;
            if(draft.catchId&&!caught)throw new Error('选中的藏品已经不在手中');
            return createListing(s,user,caught||null,price,draft.body,Date.now(),draft.label,draft.alias);
        }
        const species=speciesById(draft.speciesId);
        return createRequest(s,user,compose==='item'?species?.id:undefined,compose==='item'?species!.name:draft.label,
            price,draft.body,Date.now(),compose==='tip'?'tip':compose==='item'?'item':'favor',draft.alias);
    },()=>{setCompose(null);scrollPositions.current.board=0;setTab('board');if(mainRef.current)mainRef.current.scrollTop=0;});
    const runTrip=async(mode:'fishing'|'market')=>{
        const char=characters.find(c=>c.id===tripChar);if(!char||trip||busy||refreshInFlight.current)return;
        refreshInFlight.current=true;
        setTrip(char.id);setError('');setRefreshNotice('');
        try {
            const result = await onCharacterTrip(char,mode);
            if (!result.ok) {
                const pending = mode === 'fishing' && pendingFishingTrip(readFishingMarketState(),char.id);
                throw new Error(tripError(result) + (pending ? ' 鱼获已暂存，可以继续处理这一竿。' : ''));
            }
            refresh();
            if (mode === 'market') setRefreshNotice(result.activity || (char.name + '来过了。'));
        }
        catch(e){report(e);}finally{refreshInFlight.current=false;setTrip(null);if(mode==='fishing')requestAnimationFrame(()=>tripResultRef.current?.scrollIntoView({block:'nearest',behavior:'smooth'}));}
    };
    useEffect(()=>{
        if(tab==='water'&&weather)return;
        const target=window as Window & {render_game_to_text?:()=>string;advanceTime?:(ms:number)=>void};
        const render=()=>JSON.stringify({mode:'fishing-market',tab,page:compose?'compose':selectedPost?'detail':tab,selectedPost:selectedPost?.id,viewer,balance:state.accounts[viewer],inventory:state.inventory.filter(c=>c.ownerId===viewer).map(c=>({id:c.id,speciesId:c.speciesId})),openListings:state.listings.filter(p=>p.status==='open').length,openRequests:state.requests.filter(p=>p.status==='open').length,compose});
        const advance=()=>{};target.render_game_to_text=render;target.advanceTime=advance;
        return()=>{if(target.render_game_to_text===render)delete target.render_game_to_text;if(target.advanceTime===advance)delete target.advanceTime;};
    },[tab,viewer,state,compose,weather,selectedPost]);
    const owned=state.inventory.filter(c=>c.ownerId===actor.id&&(!selling||speciesById(c.speciesId)?.category==='fish'));
    const discoveries=personalFishingCollection(state,actor.id);
    const pendingTrip=pendingFishingTrip(state,tripChar);
    const latestTrip=(state.fishingTrips||[]).filter(t=>t.catch.ownerId===tripChar).at(-1);
    const deliveryPending=(state.fishingTrips||[]).some(t=>t.catch.ownerId===tripChar&&t.status==='settled'&&(!t.cardSent||(t.result?.shareToUser&&!t.shareSent)));
    const retryDelivery=()=>void (async()=>{if(busy)return;setBusy(true);setError('');try{await flushFishingDeliveries(characters);await flushMarketReceipts(characters);refresh();}catch(e){report(e);}finally{setBusy(false);}})();
    const archive=[...state.listings,...state.requests].filter(p=>p.status!=='open'&&(ownerId(p)===actor.id||p.encounterResult?.participantId===actor.id)).sort((a,b)=>(b.closedAt||b.createdAt)-(a.closedAt||a.createdAt));
    const activePost=selectedPost?[...state.listings,...state.requests].find(p=>p.id===selectedPost.id):null;
    const draftCatch=state.inventory.find(c=>c.id===draft.catchId);
    const needsSpecimen=activePost&&'kind' in activePost&&activePost.kind==='item'&&activePost.authorId!==user.id&&activePost.status==='open';
    const fulfillmentCatches=needsSpecimen?availableCatches(state,user.id).filter(c=>c.speciesId===activePost.speciesId):[];
    const postSpecimen=(p:BoardPost)=>{
        if(!('price' in p))return p.fulfilledCatch;
        const c=state.inventory.find(c=>c.id===p.catchId);
        return p.catchSnapshot||(c?marketCatchSnapshot(state,c):undefined);
    };
    const posts=[...state.listings,...state.requests].filter(p=>p.status==='open').sort((a,b)=>b.createdAt-a.createdAt);
    const viewPicker=<select aria-label={t('auto_6c8823c0')} className="fish-input" value={viewer} onChange={e=>{setViewer(e.target.value);setInventoryPage(0);setArchivePage(0);}}>{actors.map(a=><option key={a.id} value={a.id}>{a.name} · {state.accounts[a.id]||0}{' '}{tx('鳞币')}</option>)}</select>;
    const characterTripControls=(mode:'fishing'|'market')=><section className={mode==='fishing'?'fish-divider mt-5 pt-4':'board-visit'}>
        <div className="mb-2 text-[13px]">{mode==='fishing'?t('auto_36641754'):t('auto_597c039c')}</div>
        <p className="fish-note mb-3">{mode==='fishing'?`由 TA 决定保留、放生或交给${sarNpcContentEnabled()?'艾文':'回收站'}，使用一次模型调用。`:t('auto_2f573230')}</p>
        <select className="fish-input" aria-label={mode==='fishing'?t('auto_1d9ff2ce'):t('auto_f4adf3b6')} value={tripChar} onChange={e=>setTripChar(e.target.value)}><option value="">{t('auto_272c522d')}</option>{characters.filter(c=>c.vrState?.enabled).map(c=><option value={c.id} key={c.id}>{c.name}</option>)}</select>
        <button disabled={!tripChar||!!trip||busy} className="fish-action mt-2 w-full" onClick={()=>void runTrip(mode)}>{trip?t('auto_ba109fa6'):mode==='fishing'?(pendingTrip?t('auto_131dd0a7'):t('auto_c8902119')):t('auto_bfc04761')}</button>
        {mode==='market'&&refreshNotice&&<p role="status" className="board-refresh-notice">{refreshNotice}</p>}
        {mode==='fishing'&&latestTrip&&<div ref={tripResultRef} className="mt-3 rounded-xl bg-white/5 p-3" aria-live="polite">
            <div className="text-[13px]">{speciesById(latestTrip.catch.speciesId)?.name} · {latestTrip.catch.sizeCm} cm · {'✦'.repeat(latestTrip.catch.quality)}</div>
            <p className="fish-note mt-1">{latestTrip.status==='pending'?t('auto_b329add0'):latestTrip.result?.disposition==='release'?t('auto_b564f81d'):latestTrip.sale?`已交给${sarNpcContentEnabled()?'艾文':'回收站'}，获得 ${latestTrip.sale.amount} 鳞币，个人图鉴记录保留。`:t('auto_b75328bf')}</p>
            {latestTrip.sale&&<AivenFishSaleReceipt sale={latestTrip.sale} sellerName={marketActorName(actors,latestTrip.catch.ownerId,latestTrip.catch.ownerName)} sellerWords={latestTrip.result?.saleWords}/>}
            {latestTrip.result&&<p className="mt-2 text-[12px] leading-6">{latestTrip.result.reaction}</p>}
            {latestTrip.result?.shareToUser&&<p className="fish-note mt-1">{latestTrip.shareSent?t('auto_011be0ea'):t('auto_6f5aa4ac')}</p>}
            <button className="fish-action mt-2" onClick={()=>{setViewer(tripChar);setTab('catalog');}}>{t('auto_ce382f69')}</button>
        </div>}
        {mode==='fishing'&&deliveryPending&&<button disabled={busy} className="fish-action mt-2 w-full" onClick={retryDelivery}>{t('auto_48b16069')}</button>}
    </section>;
    const postRow=(p:BoardPost)=><button key={p.id} type="button" onClick={()=>{setSelectedPost(p);setPostText('');setFulfillmentCatchId('');setError('');}} className="board-note">
        <div className="board-note-meta"><span>{ownerName(p)} · {postKind(p)}</span><span>{p.status==='open'?(p.comments.length?t('auto_469f6469').split('{length}').join(String(p.comments.length)):''):statusLabel[p.status]}</span></div>
        <div className="board-note-title">{p.itemLabel}</div>
        <p className="board-note-excerpt">{('note' in p?p.note:(p as MarketRequest).body)||t('auto_f8d02ae7')}</p>
        <div className="board-note-foot"><span>{isFreeNote(p)?t('auto_682fdd06'):t('auto_1f37db0d').split('{p}').join(String(amountLabel(p))).split('{p2}').join(String(postAmount(p)))}</span><CaretRight size={15} aria-hidden/></div>
    </button>;
    const boardTitle=tab==='more'?'更多':tab==='prices'?'当日行情':tab==='archive'?'往期便笺':tab==='visit'?'邀请角色':'布告板';
    return <div className={`fishing-shell ${tab==='water'?'fishing-water-shell':''} ${!atWater||compose?'fishing-board-shell':''} fixed inset-0 z-[380] flex flex-col overflow-hidden`} role="dialog" aria-modal="true" aria-label={atWater?t('auto_becd5265'):t('auto_d81b95f3')}>
        <div className="fish-page-underlay flex min-h-0 flex-1 flex-col" hidden={!!compose||!!activePost}>
        {atWater?<header className="flex shrink-0 items-center gap-3 px-4 pb-3" data-statusbar-tone={compose||activePost?undefined:'light'} style={{paddingTop:'calc(var(--chrome-top) + .5rem)'}}>
            <button className="fish-action !border-0 !p-2" onClick={onClose} aria-label={atWater?t('auto_ab0877ae'):t('auto_e5805b22')}><ArrowLeft size={20}/></button>
            <div className="flex-1"><div className="text-[19px] tracking-[.16em]" style={{fontFamily:"'Noto Serif SC',serif"}}>{selling?(sarNpcContentEnabled()?t('auto_5b9ca086'):t('auto_877c6373')):atWater?t('auto_becd5265'):t('auto_d81b95f3')}</div><div className="text-[8px] tracking-[.25em] text-[#8eaaa9]">{atWater?'WATERSIDE':'MARKET'} / SAR</div></div>
            <span className="text-[15px] tabular-nums text-[#d4c4a4]">{state.accounts.user||0}<small className="ml-1 text-[10px]">{t('auto_90b358fe')}</small></span>
            <SARFacilityGuide facility="water"/>
        </header>:<header className="board-header">
            <button className="board-icon" onClick={()=>tab==='board'?onClose():goTo(tab==='more'?'board':tab==='visit'?visitReturn.current:'more')} aria-label={tab==='board'?t('auto_e5805b22'):tab==='more'||(tab==='visit'&&visitReturn.current==='board')?t('auto_97e3b175'):t('auto_3df078ca')}><ArrowLeft size={21}/></button>
            <h1>{boardTitle}</h1>
            {tab==='board'&&<button className="board-icon" aria-label={t('auto_cccb82f4')} onClick={()=>goTo('more')}><DotsThree size={25} weight="bold"/></button>}
            <SARFacilityGuide facility="board"/>
        </header>}
        {atWater&&<nav className="fish-divider grid shrink-0 grid-cols-2 border-b border-[#c8e0ea21] px-3">
            {([['water','钓鱼',Fish],['catalog',initialEntry==='sell'?'卖鱼':'图鉴',BookOpen]] as const).map(([id,label,Icon])=><button key={id} aria-current={tab===id?'page':undefined} className={`flex items-center justify-center gap-1.5 border-b-2 py-3 ${tab===id?'border-[#a7cebd] text-[#dfeee4]':'border-transparent text-[#8a9eab]'}`} onClick={()=>goTo(id)}><Icon size={15}/>{label}</button>)}
        </nav>}
        {tab==='board'&&!boardNoticeRead&&sarNpcContentEnabled()&&<SARUpdateDialogue notice="board" onComplete={()=>{acknowledgeSARUpdateNotice('board');setBoardNoticeRead(true);}}/>}
        <main ref={mainRef} className={`min-h-0 flex-1 overflow-y-auto vr-reader-scroll ${tab==='water'?'fishing-water-main':atWater?'px-4 pt-4':'board-content'}`} style={tab==='water'?undefined:{paddingBottom:'calc(var(--safe-bottom) + 1.5rem)'}}>
            <div className={tab==='water'?'fishing-water-content':'mx-auto w-full max-w-[560px]'}>
                {error&&<p role="alert" className="mb-3 rounded-lg bg-amber-200/10 px-3 py-2 text-[12px] leading-6 text-amber-100">{error}</p>}
            {tab==='board' && failedResponse && <MarketResponseDetails text={failedResponse} />}
                {tab==='water'&&<>
                    {weather?<FishingGame weather={weather} onCast={()=>rollFishingCatch(user,weather)} onCaught={onCaught} onOpenCollection={()=>{goTo('catalog');setViewer('user');}}/>:<div className="grid flex-1 place-items-center fish-note">{t('auto_a8018d38')}</div>}
                    <details className="fishing-companions"><summary>{t('auto_b4d041d8')}<CaretRight size={14}/></summary>{characterTripControls('fishing')}</details>
                </>}
                {tab==='catalog'&&<>
                    {!selling&&onOpenGarden&&<button className="fish-action primary w-full mb-4" onClick={onOpenGarden}>{t('auto_8c356b01')}</button>}
                    {!selling&&viewPicker}
                    <div className="mt-4 flex items-center justify-between"><h2 className="text-[14px]">{tx('{name} 的收藏', { name: actor.name })}</h2><span className="fish-note">{tx('{length} 件 · 研究', { length: owned.length })}{' '}{state.research[actor.id]||0}</span></div>
                    {actor.id!=='user'&&<p className="fish-note mt-1">{t('auto_8b6ae655')}</p>}
                    {actor.id==='user'&&<p className="fish-note mt-1">{tx('点一条鱼，可以按今天的行情交给')}{sarNpcContentEnabled()?t('auto_dae12098'):t('auto_64ea8751')}。</p>}
                    <div className="mt-3 grid grid-cols-2 gap-2">{owned.slice().reverse().slice(inventoryPage*12,inventoryPage*12+12).map(c=><button className="rounded-xl bg-[#c8e0ea08] p-3 text-left" key={c.id} onClick={()=>{setSelectedCatch(c);setError('');}}><div className="flex justify-center"><FishArt speciesId={c.speciesId} halloweenHat={c.halloweenHat} size={118}/></div><div className="mt-1 text-[12px]">{speciesById(c.speciesId)?.name}</div><div className="fish-note">{'✦'.repeat(c.quality)} · {c.sizeCm} cm{c.displayed?t('auto_df87fda1'):''}{c.incubatingUntil?t('auto_8ae36882'):''}</div></button>)}</div>
                    {!owned.length&&<p className="fish-note py-7 text-center">{selling?t('auto_72920944'):t('auto_162cf559')}</p>}
                    {owned.length>12&&<div className="mt-3 flex justify-between"><button className="fish-action" disabled={inventoryPage===0} onClick={()=>setInventoryPage(p=>p-1)}>{t('auto_b41561d8')}</button><span className="fish-note">{inventoryPage+1} / {Math.ceil(owned.length/12)}</span><button className="fish-action" disabled={(inventoryPage+1)*12>=owned.length} onClick={()=>setInventoryPage(p=>p+1)}>{t('auto_67a246a3')}</button></div>}
                    <div className="fish-divider mt-5 flex items-center justify-between pt-4"><h2 className="text-[14px]">{tx('{name} 的水域图鉴', { name: actor.name })}</h2><span className="fish-note">{discoveries.length} / {FISH_CATALOG.length}</span></div>
                    <p className="fish-note mt-1">{t('auto_8ead7353')}</p>
                    <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-5">{FISH_CATALOG.map(f=>{const entry=discoveries.find(e=>e.speciesId===f.id);const seen=!!entry;return <div key={f.id}><div className="flex h-24 items-center justify-center rounded-xl bg-[#c8e0ea04]"><FishArt speciesId={f.id} size={130} silhouette={!seen}/></div><div className="mt-2 text-[12px]">{seen?f.name:'未发现 · '+rarityLabel[f.rarity]}</div><div className="mt-1 flex flex-wrap gap-x-2 text-[10px]">{f.weathers.map(w=><span className={weather?.kind===w?'text-[#bcdfbc]':'text-[#8096a1]'} key={w}>{WEATHER_LABELS[w]}{weather?.kind===w?t('auto_ff36f0c6'):''}</span>)}</div>{seen&&<><p className="fish-note mt-1">{f.blurb}</p><p className="fish-note mt-1">{entry!.historicalIncomplete?t('auto_32c07bd4'):t('auto_a4c9e69b')}{tx('{length} 件 · 现有', { length: entry!.acquisitionIds.length })}{' '}{owned.filter(c=>c.speciesId===f.id).length}{' '}{tx('件')}</p><p className="fish-note">{entry!.firstObtainedAt ? (entry!.historicalIncomplete?'最早已知：':'首次获得：')+new Date(entry!.firstObtainedAt).toLocaleDateString('zh-CN') : t('auto_35994259')}</p></>}</div>;})}</div>
                </>}
                {tab==='board'&&<>
                    <div className="board-refresh-row"><p className="board-dateline">{new Date(now).toLocaleDateString('zh-CN',{month:'long',day:'numeric'})}{' '}{tx('· 最近的便笺')}</p><div className="board-refresh-actions"><button type="button" disabled={busy || !!trip} onClick={()=>goTo('visit')}>{t('auto_f0b09386')}</button><button type="button" disabled={busy || !!trip} onClick={() => void refreshVisitors()} aria-label={t('auto_94bf2df6')}><ArrowsClockwise size={16}/>{refreshInFlight.current ? t('auto_a20a7982') : t('auto_38108eaa')}</button></div></div>
                    {refreshNotice && <p className="board-refresh-notice" role="status">{refreshNotice}</p>}
                    <div className="board-notes">{posts.map(postRow)}</div>
                    {!posts.length&&<div className="board-empty"><PencilSimple size={28} weight="light" aria-hidden/><p>{t('auto_c1602109')}</p><span>{t('auto_16928757')}</span></div>}
                </>}
                {tab==='more'&&<>
                    <div className="board-wallet"><span>{t('auto_efd23ab7')}</span><strong>{state.accounts.user||0}</strong></div>
                    <div className="board-links">{([['prices','当日行情','看看今天的鱼获收购价'],['archive','往期便笺','回看原文、回复与成交记录'],['visit','邀请角色','请一位朋友来逛逛']] as const).map(([id,title,description])=><button key={id} onClick={()=>goTo(id)}><span><strong>{title}</strong><small>{description}</small></span><CaretRight size={17}/></button>)}</div>
                    <details className="board-about"><summary>{t('auto_54b56d99')}</summary><p>{t('auto_30c4c62e')}</p><p>{t('auto_21a7a341')}</p></details>
                </>}
                {tab==='prices'&&<>
                    <div className="board-dateline">{new Date(now).toLocaleDateString('zh-CN',{month:'long',day:'numeric'})}{' '}{tx('· 参考收购价 / 鳞币')}</div>
                    <div className="board-prices">{FISH_CATALOG.filter(f=>f.category==='fish').map(f=>{const price=state.prices[f.id]||f.basePrice;const before=state.previousPrices[f.id]||price;const delta=Math.round((price/before-1)*100);return <div className="board-price-row" key={f.id}><FishArt speciesId={f.id} size={66}/><div className="board-price-name">{f.name}<small>{rarityLabel[f.rarity]}</small></div><div className="board-price-value">{price}<small>{delta>0?'↑':delta<0?'↓':'—'}{' '}{tx('{p}% 较昨日', { p: Math.abs(delta) })}</small></div></div>;})}</div>
                    <p className="fish-note mt-4">{t('auto_5ace23ee')}</p>
                </>}
                {tab==='visit'&&<>
                    {characterTripControls('market')}
                    <section className="board-passersby"><h2>{t('auto_1e211ab4')}</h2><p className="fish-note">{t('auto_e2ac665f')}</p><button type="button" className="fish-action mt-3" onClick={()=>goTo('board')}>{t('auto_50d0c82d')}</button></section>
                </>}
                {tab==='archive'&&<>
                    {viewPicker}
                    <h2 className="mt-4 text-[14px]">{tx('{name} 的往期便笺', { name: actor.name })}</h2>
                    <p className="fish-note mt-1">{t('auto_068f933f')}</p>
                    <div className="board-notes mt-4">{archive.slice(archivePage*12,archivePage*12+12).map(postRow)}</div>
                    {!archive.length&&<p className="fish-note py-7 text-center">{t('auto_ede984d9')}</p>}
                    {archive.length>12&&<div className="mt-3 flex justify-between"><button className="fish-action" disabled={archivePage===0} onClick={()=>setArchivePage(p=>p-1)}>{t('auto_b41561d8')}</button><button className="fish-action" disabled={(archivePage+1)*12>=archive.length} onClick={()=>setArchivePage(p=>p+1)}>{t('auto_67a246a3')}</button></div>}
                    <details className="board-about"><summary>{t('auto_58daac42')}</summary><div className="board-ledger">{state.ledger.filter(e=>e.participants.includes(actor.id)).slice(-30).reverse().map(e=><div className="py-3" key={e.id}><p className="text-[12px] leading-6">{e.text}</p><div className="fish-note">{new Date(e.at).toLocaleString()}</div></div>)}</div></details>
                </>}
            </div>
        </main>
        {tab==='board'&&<footer className="board-footer"><button className="fish-action primary" onClick={()=>beginPost('favor')}><PencilSimple size={17}/>{t('auto_97a5127a')}</button></footer>}
        </div>
        {saleReceipt&&<Sheet title={sarNpcContentEnabled()?t('auto_5b9ca086'):t('auto_877c6373')} onClose={()=>setSaleReceipt(null)}><AivenFishSaleReceipt sale={saleReceipt} sellerName={user.name}/></Sheet>}
        {selectedCatch&&(()=>{const c=state.inventory.find(item=>item.id===selectedCatch.id);if(!c)return null;const f=speciesById(c.speciesId)!;const mine=c.ownerId==='user';const free=availableCatches(state,'user').some(item=>item.id===c.id);
            const collectionAct=(action:'sell'|'release'|'display'|'study'|'incubate')=>void act(s=>handleCollection(s,user,c.id,action),()=>setSelectedCatch(null));
            // 1–2★ 无节日帽的普通/罕见鱼在单次钓鱼后会频繁清仓，保留单击直卖避免打断节奏；高星、稀有以上、带帽或时空遗物以及 0 金币放生需二次确认防误触
            const needsSaleConfirm = c.quality >= 3 || f.rarity === 'rare' || f.rarity === 'epic' || f.rarity === 'relic' || Boolean(c.halloweenHat) || f.category === 'time-relic';
            const onSellClick = async () => {
                if (busy || saleInFlight.current || actionInFlight.current) return;
                if (needsSaleConfirm) {
                    const ok = await requestConfirm({
                        title: tx('卖出「{name}」？', { name: f.name }),
                        message: tx('这是高星或珍稀藏品，卖出后无法赎回。'),
                        confirmText: tx('确认卖出'),
                        variant: 'warning',
                    });
                    if (!ok) return;
                }
                if (f.category === 'fish') void sellToAiven(c.id);
                else collectionAct('sell');
            };
            const onReleaseClick = async () => {
                if (busy || actionInFlight.current) return;
                const ok = await requestConfirm({
                    title: tx('放生「{name}」？', { name: f.name }),
                    message: tx('放生没有鳞币收益，且这尾鱼获不会再回来。'),
                    confirmText: tx('确认放生'),
                });
                if (!ok) return;
                collectionAct('release');
            };
            return <Sheet title={f.name} onClose={()=>setSelectedCatch(null)}>
                <div className="flex justify-center py-2"><FishArt speciesId={c.speciesId} halloweenHat={c.halloweenHat} size={240} animated/></div>
                <div className="text-center text-[13px]">{rarityLabel[f.rarity]} · {c.sizeCm} cm · {'✦'.repeat(c.quality)}</div><p className="fish-note mt-2 text-center">{f.blurb}</p>
                <p className="fish-note mt-3">{tx('{p} 的收藏 · {weatherLabel} ·', { p: marketActorName(actors,c.ownerId,c.ownerName), weatherLabel: c.weatherLabel })}{' '}{c.weatherSource==='real'?t('auto_e54fa4b0'):t('auto_3beed6ee')}</p>
                {error&&<p role="alert" className="mt-2 text-[12px] text-amber-100">{error}</p>}
                {mine&&<p className="fish-note mt-3">{tx('今日回收额度 {p} / {SAR_DAILY_BUYBACK} 鳞币 · 次日恢复', { p: remainingSARBuyback(state.buybackBudgets, 'user', now), SAR_DAILY_BUYBACK })}</p>}
                {mine&&<div className="mt-4 flex flex-wrap gap-2">
                    <button disabled={busy||!free||catchValue(state,c)>remainingSARBuyback(state.buybackBudgets,'user',now)} className="fish-action primary" onClick={()=>void onSellClick()}>{f.category==='fish'&&sarNpcContentEnabled()?t('auto_627bac61'):t('auto_4945750a')}{' '}{tx('· {p} 鳞币', { p: catchValue(state,c) })}</button>
                    <button disabled={busy||!free} className="fish-action" onClick={()=>{setSelectedCatch(null);beginPost('listing',c.id);}}>{t('auto_0110e013')}</button>
                    <button disabled={busy||!free} className="fish-action" onClick={()=>collectionAct('display')}>{c.displayed?t('auto_4bffcbb1'):t('auto_e7bdac05')}</button>
                    {f.category==='time-relic'&&<button disabled={busy||!free||c.studied} className="fish-action" onClick={()=>collectionAct('study')}>{c.studied?t('auto_30a30242'):t('auto_63bc11ab')}</button>}
                    {c.speciesId==='dinosaur-egg'&&(c.incubatingUntil?<button disabled={busy||c.incubatingUntil>now} className="fish-action" onClick={()=>void act(s=>hatchEgg(s,user,c.id),()=>setSelectedCatch(null))}>{c.incubatingUntil>now?'孵化剩余 '+countdown(c.incubatingUntil,now):t('auto_0ee3064f')}</button>:<button disabled={busy||!free} className="fish-action" onClick={()=>collectionAct('incubate')}>{t('auto_087fda0e')}</button>)}
                    {f.category==='fish'&&<button disabled={busy||!free} className="fish-action" onClick={()=>void onReleaseClick()}>{t('auto_18b3b555')}</button>}
                </div>}
                {c.displayed&&<p className="fish-note mt-3">{t('auto_b9dc32af')}</p>}
            </Sheet>;
        })()}
        {compose&&<BoardPage title={t('auto_97a5127a')} onClose={()=>setCompose(null)}>
            <div className="board-compose">
                <label className="block fish-note">{t('auto_3967b8b8')}<select aria-label={t('auto_12a447c9')} className="fish-input mt-1" value={compose} onChange={e=>{const next=e.target.value as Compose;setCompose(next);setError('');setDraft(d=>({...d,price:next==='listing'&&draftCatch?String(catchValue(state,draftCatch)):next==='tip'?'10':'0'}));}}><option value="favor">{t('auto_0fbc6ac1')}</option><option value="item">{t('auto_d51c54a9')}</option><option value="listing">{t('auto_06e9315c')}</option><option value="tip">{t('auto_196ee7c8')}</option></select></label>
                {compose==='listing'?<label className="block fish-note">{t('auto_00492206')}<select className="fish-input mt-1" value={draft.catchId} onChange={e=>{const c=state.inventory.find(c=>c.id===e.target.value);setDraft(d=>({...d,catchId:e.target.value,price:c?String(catchValue(state,c)):'0'}));}}><option value="">{t('auto_41dc7f2d')}</option>{availableCatches(state,'user').map((c,i)=><option key={c.id} value={c.id}>{tx('{p} · 第 {p2} 件', { p: specimenLabel(marketCatchSnapshot(state,c)), p2: i+1 })}</option>)}</select></label>:compose==='item'?<label className="block fish-note">{t('auto_daa86886')}<select className="fish-input mt-1" value={draft.speciesId} onChange={e=>setDraft(d=>({...d,speciesId:e.target.value}))}>{FISH_CATALOG.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}</select></label>:null}
                {(compose==='listing'&&!draft.catchId||compose==='favor'||compose==='tip')&&<label className="block fish-note">{t('auto_68f0739b')}<input className="fish-input mt-1" maxLength={40} value={draft.label} placeholder={compose==='tip'?t('auto_ad12d324'):t('auto_5a37430d')} onChange={e=>setDraft(d=>({...d,label:e.target.value}))}/></label>}
                <label className="block fish-note">{t('auto_7a08c957')}<textarea aria-label={t('auto_e03edec2')} className="fish-input mt-1" rows={4} maxLength={240} value={draft.body} placeholder={t('auto_d8216715')} onChange={e=>setDraft(d=>({...d,body:e.target.value}))}/></label>
                <label className="block fish-note">{compose==='tip'?t('auto_a1cb43e0'):compose==='listing'?t('auto_8243dc14'):t('auto_669f19e9')}<input aria-label={t('auto_34943c40')} className="fish-input mt-1" type="number" min={0} max={1000000} step={1} value={draft.price} onChange={e=>setDraft(d=>({...d,price:e.target.value}))}/></label>
                {compose==='listing'&&draftCatch&&<p className="fish-note">{tx('今日参考价 {p} 鳞币 · 你可以自己定价。', { p: catchValue(state,draftCatch) })}</p>}
                <details className="board-signature"><summary>{tx('署名 ·')}{' '}{draft.alias||user.name}</summary><input aria-label={t('auto_d14f00e4')} className="fish-input mt-2" maxLength={24} value={draft.alias} placeholder={t('auto_266782ce')} onChange={e=>setDraft(d=>({...d,alias:e.target.value}))}/></details>
                <p className="fish-note">{compose==='tip'?t('auto_a4c5c9cf'):compose==='favor'?t('auto_4132de33'):compose==='item'?t('auto_90d583f4'):draft.catchId?t('auto_c2b95943'):t('auto_8e0ad82b')}{' '}{tx('金额可以为 0，便笺保留 24 小时。')}</p>
                {error&&<p role="alert" className="text-[12px] text-amber-100">{error}</p>}
                <button className="fish-action primary w-full" disabled={busy} onClick={publish}>{t('auto_472c74ae')}</button>
            </div>
        </BoardPage>}
        {activePost&&<BoardPage title={t('auto_7e4831a8')} label={activePost.itemLabel} onClose={()=>setSelectedPost(null)}>
            <div className="fish-note">{ownerName(activePost)} · {activePost.status==='open'?countdown(activePost.expiresAt,now)+' 后封存':statusLabel[activePost.status]}</div>
            <h2 className="board-detail-title">{activePost.itemLabel}</h2>
            {activePost.npcPersona&&<p className="fish-note mt-2">{activePost.npcPersona.identity}</p>}
            {activePost.encounter&&activePost.status==='open'&&<p className="fish-note mt-2">{t('auto_f66008c7')}</p>}
            {'price' in activePost&&!activePost.catchId&&!activePost.encounter&&<p className="fish-note mt-2">{t('auto_e1920336')}</p>}
            {postSpecimen(activePost)&&<p className="fish-note mt-2 break-words">{activePost.status==='fulfilled'?t('auto_093c1fe9'):t('auto_d9fca72e')}：{specimenLabel(postSpecimen(activePost)!)}</p>}
            {'buyerName' in activePost&&activePost.buyerName&&<p className="fish-note mt-2">{tx('成交买家：{buyerName}', { buyerName: activePost.buyerName })}</p>}
            {'fulfillerName' in activePost&&activePost.fulfillerName&&<p className="fish-note mt-2">{activePost.kind==='tip'?t('auto_c83ee465'):t('auto_4d740da9')}：{activePost.fulfillerName}</p>}
            <p className="mt-3 whitespace-pre-wrap break-words text-[13px] leading-7">{'price' in activePost?activePost.note:activePost.body}</p>
            <div className="board-detail-price">{isFreeNote(activePost)?<span>{t('auto_0b60795e')}</span>:<><span>{amountLabel(activePost)}</span><strong>{postAmount(activePost)} <small>{t('auto_90b358fe')}</small></strong></>}</div>
            {'submission' in activePost&&activePost.submission&&<p className="fish-note mt-2">{tx('交付内容：{submission}', { submission: activePost.submission })}</p>}
            {activePost.encounterResult&&<section className="fish-divider mt-4 pt-4" aria-label={t('auto_d83f12a0')} aria-live="polite">
                <h3 className="text-sm font-bold">{t('auto_08aa3522')}</h3>
                <p className="fish-note mt-1">{tx('{participantName}的这次偶遇', { participantName: activePost.encounterResult.participantName })}</p>
                <p className="mt-3 whitespace-pre-wrap break-words text-[13px] leading-7">{activePost.encounterResult.story}</p>
                {activePost.encounterResult.reaction&&<p className="mt-3 whitespace-pre-wrap break-words text-[13px] leading-7">{activePost.encounterResult.participantName}：{activePost.encounterResult.reaction}</p>}
            </section>}
            {activePost.comments.length>0&&<div className="fish-divider mt-4 space-y-3 pt-3">{activePost.comments.map(c=><div key={c.id} className="text-[12px] leading-6"><span className="board-comment-author">{c.alias||c.authorName}</span>：<span className="whitespace-pre-wrap break-words">{c.content}</span></div>)}</div>}
            {activePost.status==='open'&&<><label className="block fish-note mt-5">{'kind' in activePost&&activePost.kind==='favor'?t('auto_6623c308'):t('auto_682fdd06')}<textarea aria-label={t('auto_920021e8')} className="fish-input mt-1" rows={3} value={postText} maxLength={240} placeholder={t('auto_a15c442f')} onChange={e=>setPostText(e.target.value)}/></label>
                {needsSpecimen&&<div className="mt-3">
                    <label className="block fish-note">{t('auto_1ff47aa0')}<select aria-label={t('auto_1ff47aa0')} className="fish-input mt-1" value={fulfillmentCatchId} onChange={e=>setFulfillmentCatchId(e.target.value)}>
                        <option value="">{t('auto_1683fd28')}</option>
                        {fulfillmentCatches.map((c,i)=><option key={c.id} value={c.id}>{tx('{p} · 第 {p2} 件', { p: specimenLabel(marketCatchSnapshot(state,c)), p2: i+1 })}</option>)}
                    </select></label>
                    <p className="fish-note mt-1">{fulfillmentCatches.length?t('auto_eb5b1f54'):t('auto_189c224a')}</p>
                </div>}
                <div className="board-detail-actions">
                {ownerId(activePost)!=='user'&&<button disabled={busy||!!needsSpecimen&&!fulfillmentCatches.some(c=>c.id===fulfillmentCatchId)} className="fish-action primary" onClick={()=>void act(s=>'price' in activePost?buyListing(s,activePost.id,user):fulfillRequest(s,activePost.id,user,postText,Date.now(),fulfillmentCatchId))}>{activePost.encounter?('price' in activePost?(activePost.price?t('auto_782467aa').split('{price}').join(String(activePost.price)):t('auto_c91bcf90')):activePost.offer?t('auto_324d3bbb').split('{offer}').join(String(activePost.offer)):t('auto_f3703115')):'price' in activePost?t('auto_7bcb1fdc').split('{price}').join(String(activePost.price)):activePost.kind==='tip'?t('auto_0313e2ab').split('{offer}').join(String(activePost.offer)):activePost.kind==='favor'?(isFreeNote(activePost)?t('auto_da8b6b75'):t('auto_18635d50').split('{offer}').join(String(activePost.offer))):t('auto_2f004008').split('{offer}').join(String(activePost.offer))}</button>}
                {/* 撤下并存档仅将便笺收入往期便笺、不删除内容，保留单击完成 */}
                <div className="flex justify-between gap-3"><button disabled={busy||!postText.trim()} className="board-text-button" onClick={()=>void act(s=>commentOnPost(s,activePost.id,user,postText),()=>setPostText(''))}>{isFreeNote(activePost)?t('auto_ffc78509'):t('auto_edde6ff1')}</button>{ownerId(activePost)==='user'&&<button disabled={busy} className="board-text-button" onClick={()=>void act(s=>removeMarketPost(s,activePost.id,'user'))}>{t('auto_766d2ccc')}</button>}</div></div></>}
            {error&&<p role="alert" className="mt-3 text-[12px] text-amber-100">{error}</p>}
            {activePost.alias&&ownerId(activePost)==='user'&&<p className="fish-note mt-3">{tx('你的匿名发帖；在这张便笺下回复会沿用「{alias}」。', { alias: activePost.alias })}</p>}
        </BoardPage>}
        {confirmDialog}
    </div>;
};
const BoardPage:React.FC<{title:string;label?:string;onClose:()=>void;children:React.ReactNode}> = ({title,label,onClose,children})=>{
  const { t } = useLanguage();
    const heading=useRef<HTMLHeadingElement>(null);
    const closeRef=useRef(onClose);closeRef.current=onClose;
    useEffect(()=>{
        const previous=document.activeElement as HTMLElement|null;
        heading.current?.focus();
        const escape=(event:KeyboardEvent)=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();closeRef.current();}};
        document.addEventListener('keydown',escape,true);
        return()=>{document.removeEventListener('keydown',escape,true);requestAnimationFrame(()=>previous?.isConnected&&previous.focus({preventScroll:true}));};
    },[]);
    return <section className="board-page flex min-h-0 flex-1 flex-col" role="dialog" aria-modal="true" aria-label={label||title}>
        <header className="board-header"><button className="board-icon" aria-label={t('auto_b14f0fab')} onClick={onClose}><ArrowLeft size={21}/></button><h1 ref={heading} tabIndex={-1}>{title}</h1></header>
        <div className="board-content min-h-0 flex-1 overflow-y-auto vr-reader-scroll"><div className="mx-auto w-full max-w-[560px]">{children}</div></div>
    </section>;
};
const Sheet:React.FC<{title:string;onClose:()=>void;children:React.ReactNode}> = ({title,onClose,children})=>{
  const { t } = useLanguage();
  return <div className="absolute inset-0 z-30 flex items-end justify-center bg-[#02080cb3] px-2 pt-16" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
    <section className="fish-reveal max-h-full w-full max-w-[540px] overflow-y-auto rounded-t-2xl bg-[#1b303d] px-5 pt-4" style={{paddingBottom:'calc(var(--safe-bottom) + 1.5rem)'}} onClick={e=>e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between"><h2 className="text-[16px]">{title}</h2><button className="fish-action !border-0 !p-2" aria-label={t('auto_6a308272')} onClick={onClose}><X size={18}/></button></div>{children}
    </section>
</div>;
};
export default FishingMarketOverlay;
