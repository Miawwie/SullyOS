import React,{useEffect,useRef,useState} from 'react';
import {readWeiboOriginalComments,readWeiboConnection,WEIBO_CONNECTION_CHANGED} from '../utils/friendFeedWeibo';
import type {FriendFeedSource} from '../utils/friendFeedSource';
import type {WeiboOriginalComment} from '../utils/friendFeedSourceComments';
import type {FriendFeedSettings} from '../utils/friendFeedSettings';
import type {UserProfile} from '../types';
import FriendFeedAvatar from './FriendFeedAvatar';
import {WeiboPostCard,openWeiboOriginalProfile} from './FriendFeedWeiboHome';
import { useLanguage } from '../context/LanguageContext';

/** Unsaved home-feed posts can still read original comments; author profiles open on Weibo. */
export default function FriendFeedWeiboBrowser({post,theme,user,onConnect}:{post:FriendFeedSource;theme:FriendFeedSettings['theme'];user:UserProfile;onConnect:()=>void}) {
  const { t } = useLanguage();
    const [comments,setComments]=useState<WeiboOriginalComment[]>([]),[cursor,setCursor]=useState<string|null>('0');
    const [busy,setBusy]=useState(false),[loaded,setLoaded]=useState(false),[error,setError]=useState('');
    const controller=useRef<AbortController>(),running=useRef(false),commentSection=useRef<HTMLElement>(null);
    const load=async(more=false)=>{
        if(running.current)return;
        running.current=true;const abort=new AbortController();controller.current=abort;setBusy(true);setError('');
        try{
            const result=await readWeiboOriginalComments(post.accountId!,post.externalId,more?cursor||'0':'0',abort.signal);
            if(abort.signal.aborted)return;
            setComments(current=>[...new Map([...(more?current:[]),...result.rows].map(c=>[c.id,c])).values()].slice(0,200));
            setCursor(result.cursor===cursor&&more?null:result.cursor);setLoaded(true);
        }catch(e){if(!abort.signal.aborted)setError(e instanceof Error?e.message:t('auto_d47e8655'));}
        finally{if(!abort.signal.aborted){running.current=false;setBusy(false);}}
    };
    useEffect(()=>{
        void load();
        const changed=()=>{controller.current?.abort();running.current=false;setBusy(false);setComments([]);setLoaded(false);setCursor('0');setError(t('auto_e2407705'));};
        window.addEventListener(WEIBO_CONNECTION_CHANGED,changed);
        return()=>{controller.current?.abort();running.current=false;window.removeEventListener(WEIBO_CONNECTION_CHANGED,changed);};
    },[post.externalId]);
    return <div className="ff-post-detail" aria-label={t('auto_0ba0bfd1')}>
        <WeiboPostCard source={post} theme={theme} user={user} onComment={()=>commentSection.current?.scrollIntoView?.({block:'start'})}/>
        <section ref={commentSection} className="ff-detail-discussion ff-original-comments" aria-label={t('auto_3b46a0bb')}><h2>{t('auto_3b46a0bb')}{' '}<small>{comments.length}</small></h2>
            {comments.map(c=><article key={c.id} className="ff-detail-comment"><FriendFeedAvatar name={c.authorName}/><div><button className="ff-setting-link" onClick={()=>openWeiboOriginalProfile(c.authorId)}>{c.authorName}</button>
                {c.parentId&&<small>{' '}{t('auto_84587fa3')}</small>}<p>{c.text}</p><time>{new Date(c.createdAt).toLocaleString('zh-CN')}</time></div></article>)}
        </section>
        {busy&&<p role="status">{t('auto_69772042')}</p>}{error&&<p role="alert">{error}</p>}
        {loaded&&!comments.length&&<p>{t('auto_1ea7492e')}</p>}
        <div className="ff-setting-actions"><button className="ff-setting-button ff-setting-secondary" disabled={busy} onClick={()=>void load()}>{error?t('auto_7b4939b6'):t('auto_fa9cf818')}</button>
            {loaded&&cursor&&comments.length<200&&<button className="ff-setting-link" disabled={busy} onClick={()=>void load(true)}>{t('auto_ee5b4721')}</button>}
            {!readWeiboConnection()&&<button className="ff-setting-link" onClick={onConnect}>{t('auto_85277c00')}</button>}</div>
    </div>;
}
