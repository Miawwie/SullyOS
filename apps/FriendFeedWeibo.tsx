import React,{useEffect,useId,useRef,useState} from 'react';
import Checkbox from '../components/os/Checkbox';
import {ArrowRight,CaretDown,CheckCircle,QrCode,LinkSimple,ArrowClockwise} from '@phosphor-icons/react';
import {getProxyWorkerUrl,PROXY_WORKER_CHANGED_EVENT} from '../utils/proxyWorker';
import {disconnectWeibo,readWeiboConnection,startWeiboLogin,pollWeiboLogin,WEIBO_CONNECTION_CHANGED,
    saveWeiboBinding,setWeiboStream,syncWeibo,syncWeiboHome,syncWeiboOwnPosts,weiboSyncMessage,saveWeiboHomeMode,saveWeiboSyncLimit,type WeiboSyncResult} from '../utils/friendFeedWeibo';
import {resolveFriendFeedSettings} from '../utils/friendFeedSettings';
import {saveFriendFollows,type FriendFeedState} from '../utils/friendFeed';
import {followedAuthors} from '../utils/friendFeedActivity';
import type {CharacterGroup,CharacterProfile} from '../types';
import {FriendFeedGroupedList} from './FriendFeedGroupedList';
import { useLanguage } from '../context/LanguageContext';
import { tx } from '../context/LanguageContext';

export function FriendFeedWeiboConnection({circleId,onTimeline}:{circleId?:string;onTimeline?:()=>void}={}) {
  const { t } = useLanguage();
    const [connection,setConnection]=useState(readWeiboConnection),[proxy,setProxy]=useState(getProxyWorkerUrl);
    const [accepted,setAccepted]=useState(false),[image,setImage]=useState(''),[status,setStatus]=useState(''),[busy,setBusy]=useState(false);
    const [confirmingDisconnect,setConfirmingDisconnect]=useState(false);
    const controller=useRef<AbortController>(), timer=useRef<ReturnType<typeof setTimeout>>();
    useEffect(()=>{
        const clear=()=>{controller.current?.abort();clearTimeout(timer.current);setImage('');setBusy(false);setConfirmingDisconnect(false);};
        const changed=()=>{clear();setProxy(getProxyWorkerUrl());setConnection(readWeiboConnection());setAccepted(false);};
        const connected=()=>{setConnection(readWeiboConnection());setConfirmingDisconnect(false);};
        window.addEventListener(PROXY_WORKER_CHANGED_EVENT,changed);window.addEventListener(WEIBO_CONNECTION_CHANGED,connected);
        return ()=>{controller.current?.abort();clearTimeout(timer.current);window.removeEventListener(PROXY_WORKER_CHANGED_EVENT,changed);window.removeEventListener(WEIBO_CONNECTION_CHANGED,connected);};
    },[]);
    const readMine=async(abort:AbortController)=>{
        if(!circleId){setStatus(t('auto_33d7a9d3'));setBusy(false);return;}
        setBusy(true);setStatus(t('auto_c33a0b09'));
        try{const results=await Promise.allSettled([syncWeiboHome(circleId,abort.signal),syncWeiboOwnPosts(circleId,false,abort.signal)]);
            if(!abort.signal.aborted)setStatus(results.map((result,index)=>result.status==='rejected'
                ?`${index?'我的微博':'首页关注'}：${result.reason instanceof Error?result.reason.message:'读取失败'}`
                :(index?'我的微博：':('profileError' in result.value&&result.value.profileError?'账号资料读取失败：'+result.value.profileError+'；':'账号资料已更新；')+'首页关注：')+weiboSyncMessage(result.value)).join('；'));}
        catch(e){if(!abort.signal.aborted)setStatus(e instanceof Error?e.message:t('auto_80cc93f6'));}
        finally{if(!abort.signal.aborted)setBusy(false);}
    };
    const connect=async()=>{
        controller.current?.abort();clearTimeout(timer.current);const abort=new AbortController();controller.current=abort;
        setBusy(true);setStatus(t('auto_8416453b'));
        try {
            let ticket=await startWeiboLogin(abort.signal);if(abort.signal.aborted)return;setImage(ticket.image!);setStatus(t('auto_4b28ac2e'));
            const poll=async()=>{try{const next=await pollWeiboLogin(ticket,abort.signal);if(abort.signal.aborted)return;ticket={...ticket,...next};
                if(next.phase==='connected'){setImage('');setConnection(readWeiboConnection());await readMine(abort);return;}
                setStatus(next.phase==='scanned'?t('auto_029b61ed'):t('auto_defaadd7'));timer.current=setTimeout(poll,2500);
            }catch(e){if(!abort.signal.aborted){setStatus(e instanceof Error?e.message:t('auto_2c056f18'));setBusy(false);setImage('');}}};
            timer.current=setTimeout(poll,2500);
        }catch(e){if(!abort.signal.aborted){setStatus(e instanceof Error?e.message:t('auto_2c056f18'));setBusy(false);}}
    };
    return <section className="friend-feed-weibo-connection">
        <header className="ff-settings-intro"><span className="ff-settings-kicker">{t('auto_faea069f')}</span><h2>{t('auto_85277c00')}</h2><p>{t('auto_4ef7c478')}</p></header>
        <div className="ff-connection-route"><LinkSimple size={20} aria-hidden="true"/><div><span>{t('auto_6940f0d0')}</span><code className="friend-feed-proxy">{proxy}</code><small>{t('auto_dd570f57')}</small></div><span className="ff-connection-state" data-connected={!!connection}>{connection?t('auto_65fe35c4'):t('auto_f2f3e980')}</span></div>
        <details className="friend-feed-privacy ff-disclosure"><summary><span>{t('auto_3108d713')}</span><CaretDown size={16} aria-hidden="true"/></summary>
            <p>{t('auto_aa15e1f6')}</p>
            <p>{t('auto_608ded11')}</p>
            <p>{t('auto_1813b032')}</p>
            <p>{t('auto_9f1adf00')}</p>
            <p>{t('auto_8a4a5cc8')}</p>
        </details>
        <div className="ff-scan-stage" aria-live="polite">
            {image?<img className="friend-feed-qr" src={image} alt={t('auto_d51bb0f4')} referrerPolicy="no-referrer"/>:connection?<CheckCircle size={52} weight="light" aria-hidden="true"/>:<QrCode size={68} weight="light" aria-hidden="true"/>}
            <strong>{connection?t('auto_9482bf90'):image?t('auto_34269c76'):busy?t('auto_4658f380'):t('auto_2260c9a9')}</strong>
            <p>{connection?`UID ${connection.uid}`:image?t('auto_3859ee23'):t('auto_8dffee9c')}</p>
        </div>
        {connection?<>
            <button type="button" className="ff-setting-button ff-setting-primary ff-full-width" disabled={busy||!circleId} onClick={()=>{controller.current?.abort();const abort=new AbortController();controller.current=abort;void readMine(abort);}}>{busy?t('auto_85247e50'):t('auto_5974deb2')}</button>
            {onTimeline&&<button type="button" className="ff-setting-link ff-full-width" onClick={onTimeline}>{t('auto_0b82c96f')}<ArrowRight size={17} aria-hidden="true"/></button>}
            {confirmingDisconnect?(
                <div className="ff-setting-actions">
                    <button type="button" className="ff-setting-button ff-setting-secondary" onClick={()=>{controller.current?.abort();clearTimeout(timer.current);setBusy(false);setConfirmingDisconnect(false);disconnectWeibo();setStatus(t('auto_11938a72'));}}>{t('auto_9d33d9b4')}</button>
                    <button type="button" className="ff-setting-link" onClick={()=>setConfirmingDisconnect(false)}>{t('cancel')}</button>
                </div>
            ):(
                <button type="button" className="ff-setting-button ff-setting-secondary ff-full-width" onClick={()=>setConfirmingDisconnect(true)}>{t('auto_eb724612')}</button>
            )}
        </>:<>
            <label className="friend-feed-cover-option ff-consent"><Checkbox checked={accepted} onChange={setAccepted} disabled={busy}/>
                <span>{t('auto_b79674bf')}</span></label>
            {!busy&&<button type="button" className="ff-setting-button ff-setting-primary ff-full-width" disabled={!accepted} onClick={()=>void connect()}>{t('auto_a69142e6')}<ArrowRight size={17} aria-hidden="true"/></button>}
            {busy&&<button type="button" className="ff-setting-button ff-setting-secondary ff-full-width" onClick={()=>{controller.current?.abort();clearTimeout(timer.current);setBusy(false);setImage('');setStatus(t('auto_2e277772'));}}>{t('auto_48333634')}</button>}
        </>}
        {status&&<p className="ff-setting-status" role="status">{status}</p>}
    </section>;
}

export function FriendFeedProfileControls({feed,ownerId,circleId,characters,groups=[],onConnect}:{feed:FriendFeedState;ownerId:string;circleId:string;characters:CharacterProfile[];groups?:CharacterGroup[];onConnect:()=>void}) {
  const { t } = useLanguage();
    const binding=feed.weiboBindings?.find(b=>b.ownerId===ownerId);
    const [uid,setUid]=useState(binding?.uid||''),[busy,setBusy]=useState(false),[status,setStatus]=useState('');
    useEffect(()=>{setUid(binding?.uid||'');setStatus('');},[ownerId,binding?.uid]);
    const run=async(action:()=>Promise<void|WeiboSyncResult>)=>{if(busy)return;setBusy(true);setStatus('');try{const result=await action();setStatus(result?weiboSyncMessage(result):t('auto_cb84a961'));}catch(e){setStatus(e instanceof Error?e.message:t('auto_09e424b5'));}finally{setBusy(false);}};
    const authors=[{id:'user',name:'我',groupId:'__bibi_user__'},...characters.filter(c=>feed.circles.find(c=>c.id===circleId)?.memberIds.includes(c.id)).map(c=>({id:c.id,name:c.name,groupId:c.groupId})),
        ...feed.posts.filter(p=>p.circleId===circleId&&p.authorId.startsWith('weibo:')).map(p=>({id:p.authorId,name:p.authorName,groupId:'__bibi_weibo__'}))]
        .filter((a,i,all)=>a.id!==ownerId&&all.findIndex(b=>b.id===a.id)===i);
    return <details open className="friend-feed-profile-controls ff-disclosure"><summary><span>{t('auto_9540eda1')}</span><small>{binding?.enabled?t('auto_b3addb5e'):t('auto_3bf179d8')}</small><CaretDown size={16} aria-hidden="true"/></summary>
        <div className="ff-disclosure-body"><div className="ff-settings-section">
        <label className="ff-setting-field">{t('auto_43eafbd5')}<input value={uid} onChange={e=>setUid(e.target.value)} placeholder={t('auto_3552dfaf')} disabled={busy}/></label>
        <p>{ownerId==='user'?t('auto_716f0b16'):t('auto_b7d79e18')}</p>
        {ownerId==='user'&&<button className="ff-setting-link" type="button" disabled={busy} onClick={()=>{const c=readWeiboConnection();if(c)setUid(c.uid);else onConnect();}}>{t('auto_0c1856aa')}<ArrowRight size={14} aria-hidden="true"/></button>}
        <div className="ff-setting-actions"><button className="ff-setting-button ff-setting-primary" type="button" disabled={busy||!uid.trim()} onClick={()=>void run(()=>saveWeiboBinding(ownerId,uid))}>{t('auto_c91c01b2')}</button>
            {binding?.enabled&&<button className="ff-setting-link" type="button" disabled={busy} onClick={()=>void run(()=>saveWeiboBinding(ownerId,binding.uid,false))}>{t('auto_27827c4d')}</button>}
        </div>
        {binding?.enabled&&<div className="ff-setting-actions"><button className="ff-setting-button ff-setting-secondary" type="button" disabled={busy} onClick={()=>void run(()=>ownerId==='user'?syncWeiboOwnPosts(circleId):syncWeibo(circleId,ownerId))}><ArrowClockwise size={16} aria-hidden="true"/>{t('auto_f4e64bbe')}</button>
            <button className="ff-setting-link" type="button" disabled={busy||binding.page===null} onClick={()=>void run(()=>syncWeibo(circleId,ownerId,true))}>{t('auto_4b780538')}</button></div>}
        </div>
        <button className="ff-settings-navigation" type="button" onClick={onConnect}><LinkSimple size={18} aria-hidden="true"/><span>{t('auto_e46d1d8f')}<small>{t('auto_29c39091')}</small></span><ArrowRight size={17} aria-hidden="true"/></button>
        {ownerId!=='user'&&<fieldset className="ff-follow-options" disabled={busy}><legend>{t('auto_9a08f8f2')}</legend><p>{t('auto_687528c7')}</p>
            <FriendFeedGroupedList items={authors.map(a=>({...a,searchText:a.name}))} groups={[{id:'__bibi_user__',name:'我',order:-1},...groups,{id:'__bibi_weibo__',name:'微博账号',order:Number.MAX_SAFE_INTEGER}]} label={t('auto_5c393f7e')} disabled={busy} renderItem={a=><label className="ff-toggle-row" key={a.id}>
            <span>{a.name}</span><input type="checkbox" checked={followedAuthors(feed,ownerId).includes(a.id)} onChange={e=>void run(()=>saveFriendFollows(ownerId,e.target.checked?[...followedAuthors(feed,ownerId),a.id]:followedAuthors(feed,ownerId).filter(id=>id!==a.id)))}/></label>}/></fieldset>}
        {status&&<p className="ff-setting-status" role="status">{status}</p>}</div>
    </details>;
}

export function FriendFeedWeiboTimeline({feed,circleId,onConnect,showConnectionLink=true}:{feed:FriendFeedState;circleId:string;onConnect:()=>void;showConnectionLink?:boolean}) {
  const { t } = useLanguage();
    const syncGroup=useId();
    const stream=feed.weiboStreams?.find(s=>s.circleId===circleId);
    const [busy,setBusy]=useState(false),[status,setStatus]=useState('');
    const run=async(action:()=>Promise<void|WeiboSyncResult>)=>{if(busy)return;setBusy(true);setStatus('');try{const result=await action();setStatus(result?weiboSyncMessage(result):t('auto_cb84a961'));}catch(e){setStatus(e instanceof Error?e.message:t('auto_a8f14c99'));}finally{setBusy(false);}};
    return <details open className="friend-feed-profile-controls ff-disclosure"><summary><span>{t('auto_baae0421')}</span><small>{feed.syncLimit||50}{' '}{tx('条')}</small><CaretDown size={16} aria-hidden="true"/></summary>
        <div className="ff-disclosure-body">
        <label className="ff-setting-field">{t('auto_d8d0bb39')}<select aria-label={t('auto_d8d0bb39')} value={resolveFriendFeedSettings(feed.settings).weiboHomeMode} disabled={busy} onChange={e=>void run(()=>saveWeiboHomeMode(e.target.value==='latest'?'latest':'default'))}>
            <option value="default">{t('auto_337dae4c')}</option><option value="latest">{t('auto_c3c1adc8')}</option></select></label>
        <p>{t('auto_4d6b1f87')}</p>
        <p>{t('auto_ad66fda2')}</p>
        {showConnectionLink&&<button className="ff-settings-navigation" type="button" onClick={onConnect}><LinkSimple size={18} aria-hidden="true"/><span>{t('auto_e46d1d8f')}<small>{t('auto_78adb12d')}</small></span><ArrowRight size={17} aria-hidden="true"/></button>}
        <fieldset className="ff-sync-limit" disabled={busy}><legend>{t('auto_2ef21757')}</legend><div>{[25,50,100,200].map(n=><label key={n}><input type="radio" name={syncGroup} checked={(feed.syncLimit||50)===n} onChange={()=>void run(()=>saveWeiboSyncLimit(n))}/><span>{n}<small>{' '}{t('auto_bce2ef61')}</small></span></label>)}</div></fieldset>
        <label className="ff-toggle-row"><span>{t('auto_8c5a10c3')}<small>{t('auto_6d2537df')}</small></span><input aria-label={t('auto_54e22179')} type="checkbox" checked={!!stream?.enabled} disabled={busy} onChange={e=>void run(()=>setWeiboStream(circleId,e.target.checked))}/></label>
        <div className="ff-setting-actions"><button className="ff-setting-button ff-setting-primary" type="button" disabled={busy} onClick={()=>void run(async()=>{
            const bindings=(feed.weiboBindings||[]).filter(binding=>binding.enabled&&(binding.ownerId==='user'||feed.circles.find(c=>c.id===circleId)?.memberIds.includes(binding.ownerId)));
            if(!bindings.length&&!stream?.enabled)throw Error('尚未开启微博来源，请在「管理微博连接」同步微博首页，或绑定一个主页');
            const total:WeiboSyncResult={received:0,added:0,existing:0,hidden:0};
            const failures:string[]=[];
            for(const ownerId of [...bindings.map(b=>b.ownerId),...(stream?.enabled?['following']:[])]){
                try{const result=await syncWeibo(circleId,ownerId);
                    for(const key of ['received','added','existing','hidden'] as const)total[key]+=result[key];}
                catch(e){failures.push(`${ownerId==='user'?'我的微博':ownerId==='following'?'关注首页':'绑定主页'}：${e instanceof Error?e.message:'读取失败'}`);}
            }
            if(failures.length)throw Error(weiboSyncMessage(total)+'；'+failures.join('；'));
            return total;
        })}><ArrowClockwise size={16} aria-hidden="true"/>{t('auto_a603ea3c')}</button>{stream?.enabled&&<button className="ff-setting-link" type="button" disabled={busy||stream.cursor===null} onClick={()=>void run(()=>syncWeibo(circleId,'following',true))}>{t('auto_e7989340')}</button>}</div>
        {status&&<p className="ff-setting-status" role="status">{status}</p>}</div>
    </details>;
}
