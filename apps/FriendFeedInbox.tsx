import React from 'react';
import {Bell} from '@phosphor-icons/react';
import type {FriendFeedState} from '../utils/friendFeed';
import {friendUserInbox} from '../utils/friendFeedInbox';
import { useLanguage } from '../context/LanguageContext';

export function FriendFeedInboxButton({unread,onClick}:{unread:number;onClick:()=>void}){
    return <button type="button" className="ff-inbox-button" aria-label={`互动提醒${unread?`，${unread} 条未读`:''}`} onClick={onClick}><Bell size={21}/>{unread>0&&<span>{unread>99?'99+':unread}</span>}</button>;
}
export default function FriendFeedInbox({feed,onOpen,onReadAll}:{feed:FriendFeedState;onOpen:(postId:string,commentId:string)=>void;onReadAll:(ids:string[])=>void}){
  const { t } = useLanguage();
    const rows=friendUserInbox(feed),unread=rows.filter(r=>!r.notice.read);
    return <section className="ff-inbox" aria-label={t('auto_83934751')}><header><h2>{t('auto_6b16b0c1')}</h2><button type="button" disabled={!unread.length} onClick={()=>onReadAll(unread.map(r=>r.notice.id))}>{t('auto_ac210d6e')}</button></header>
        <p>{t('auto_ce3e9bf7')}</p>
        {!rows.length&&<p className="friend-feed-empty">{t('auto_20b37980')}</p>}
        {rows.map(({notice,post,comment})=><button key={notice.id} type="button" className="ff-inbox-item" data-unread={!notice.read} onClick={()=>onOpen(post.id,comment.id)}>
            <strong>{comment.authorName}<span>{notice.kind==='reply'?t('auto_424ca9eb'):t('auto_55f1a4db')}</span>{!notice.read&&<i aria-label={t('auto_1e230aa2')}/>}</strong>
            <p>{comment.text}</p><blockquote>{notice.kind==='reply'?comment.localReply?.text:post.text||t('auto_f54d7f5b')}</blockquote>
            <time>{new Date(notice.createdAt).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})}</time>
        </button>)}
    </section>;
}
