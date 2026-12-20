import React,{useEffect,useRef,useState,type RefObject} from 'react';
import type {FriendFeedState} from '../utils/friendFeed';
import {readWeiboConnection,syncWeiboOwnPosts,weiboSyncMessage,WEIBO_CONNECTION_CHANGED} from '../utils/friendFeedWeibo';
import {useFriendFeedPullRefresh} from './useFriendFeedPullRefresh';
import { useLanguage } from '../context/LanguageContext';
import { tx } from '../context/LanguageContext';

export default function FriendFeedMyWeibo({feed,circleId,scroller,onSettings}:{feed:FriendFeedState;circleId:string;scroller:RefObject<HTMLDivElement>;onSettings:()=>void}) {
  const { t } = useLanguage();
    const binding=feed.weiboBindings?.find(b=>b.ownerId==='user');
    const [connection,setConnection]=useState(readWeiboConnection),[busy,setBusy]=useState(false),[status,setStatus]=useState(''),[error,setError]=useState('');
    const controller=useRef<AbortController>(),running=useRef(false);
    const load=async(older=false)=>{
        if(running.current||!connection||binding?.enabled===false)return;
        running.current=true;const abort=new AbortController();controller.current=abort;setBusy(true);setError('');setStatus(t('auto_0c86d115'));
        try{const result=await syncWeiboOwnPosts(circleId,older,abort.signal);if(!abort.signal.aborted)setStatus(weiboSyncMessage(result));}
        catch(e){if(!abort.signal.aborted){setError(e instanceof Error?e.message:t('auto_932af68d'));setStatus('');}}
        finally{if(controller.current===abort){running.current=false;setBusy(false);}}
    };
    useEffect(()=>{void load();return()=>{controller.current?.abort();running.current=false;};},[circleId,connection?.id]);
    useEffect(()=>{const changed=()=>{controller.current?.abort();running.current=false;setBusy(false);setStatus('');setError('');setConnection(readWeiboConnection());};window.addEventListener(WEIBO_CONNECTION_CHANGED,changed);return()=>window.removeEventListener(WEIBO_CONNECTION_CHANGED,changed);},[]);
    const pull=useFriendFeedPullRefresh(scroller,!busy&&!!connection&&binding?.enabled!==false,()=>void load());
    return <section className="ff-my-weibo" aria-label={t('auto_58c20566')}>
        <div className="ff-setting-actions">{connection&&binding?.enabled!==false?<><button className="ff-setting-link" disabled={busy} onClick={()=>void load()}>{t('auto_5693f97b')}</button>
            {binding?.page!==null&&<button className="ff-setting-link" disabled={busy||!binding?.initialized} onClick={()=>void load(true)}>{t('auto_d9111918')}</button>}</>:<button className="ff-setting-link" onClick={onSettings}>{connection?t('auto_edbbee6e'):t('auto_e51a8090')}</button>}</div>
        {(pull>0||status)&&<p className="ff-setting-status" role="status">{pull?(pull>=42?t('auto_e3a2e281'):t('auto_e4552dec')):status}</p>}{error&&<p role="alert">{tx('{error}；可点「刷新我的微博」重试。', { error })}</p>}
    </section>;
}
