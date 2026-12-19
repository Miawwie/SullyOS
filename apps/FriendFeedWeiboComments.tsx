import React, {useEffect, useRef, useState} from 'react';
import {ArrowClockwise} from '@phosphor-icons/react';
import type {FriendPost} from '../utils/friendFeed';
import {readWeiboConnection, syncWeiboComments} from '../utils/friendFeedWeibo';
import FriendFeedAvatar from './FriendFeedAvatar';
import { useLanguage } from '../context/LanguageContext';

export default function FriendFeedWeiboComments({post,onReply,onProfile}:{post:FriendPost;onReply?:(id:string)=>void;onProfile?:(uid:string)=>void}) {
  const { t } = useLanguage();
    const [busy,setBusy]=useState(false), [error,setError]=useState('');
    const active=useRef(true), running=useRef(false);
    async function load(older=false) {
        if(running.current)return;running.current=true;setBusy(true);setError('');
        try{await syncWeiboComments(post.id,older);}
        catch(e){if(active.current)setError(e instanceof Error?e.message:t('auto_d11ff5b8'));}
        finally{running.current=false;if(active.current)setBusy(false);}
    }
    useEffect(()=>{active.current=true;
        if(!post.weiboComments && readWeiboConnection())void load();
        return()=>{active.current=false;};
    },[post.id]);
    const page=post.weiboComments;
    return <section className="ff-detail-discussion ff-original-comments" aria-label={t('auto_3b46a0bb')}>
        <header><h2>{t('auto_3b46a0bb')}{' '}<small>{page?.rows.length||0}</small></h2>
            <button aria-label={t('auto_fa9cf818')} disabled={busy} onClick={()=>void load()}><ArrowClockwise size={18} className={busy?'friend-feed-spinner':''}/></button></header>
        <p className="ff-discussion-hint">{t('auto_00e3329f')}</p>
        {busy&&<p role="status" className="ff-discussion-hint">{t('auto_69772042')}</p>}
        {error&&<p role="alert" className="ff-discussion-hint">{error}</p>}
        {!page&&!busy&&!error&&<button className="ff-following-load" onClick={()=>void load()}>{t('auto_f7750e20')}</button>}
        {page&&!page.rows.length&&<p className="ff-comments-empty">{t('auto_c927573b')}</p>}
        {page?.rows.map(c=><article className="ff-detail-comment" key={c.id}>
            <FriendFeedAvatar name={c.authorName}/><div>{onProfile?<button className="ff-setting-link" onClick={()=>onProfile(c.authorId)}>{c.authorName}</button>:<strong>{c.authorName}</strong>}
                {c.parentId&&<small className="ff-discussion-hint">{' '}{t('auto_84587fa3')}</small>}
                <p>{c.text}</p><time>{new Date(c.createdAt).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})}</time>
                {onReply&&<button type="button" className="ff-comment-reply" aria-label={t('auto_4fd5e723').split('{authorName}').join(String(c.authorName))} onClick={()=>onReply(c.id)}>{t('auto_b0900e96')}</button>}
            </div></article>)}
        {page?.cursor&&page.rows.length<200&&<button className="ff-following-load" disabled={busy} onClick={()=>void load(true)}>{t('auto_ee5b4721')}</button>}
    </section>;
}
