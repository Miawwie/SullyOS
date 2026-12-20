import {friendPostImages,friendPostMediaCount} from '../utils/friendFeedImages';
import React, {useEffect,useRef} from 'react';
import {ArrowClockwise, PencilSimple,ShareNetwork} from '@phosphor-icons/react';
import type {CharacterProfile, UserProfile} from '../types';
import type {FriendPost,FriendComment,FriendReplyTarget} from '../utils/friendFeed';
import {friendCommentThreads} from '../utils/friendFeedThreads';
import FriendFeedAvatar from './FriendFeedAvatar';
import FriendFeedImages from './FriendFeedImages';
import FriendFeedWeiboComments from './FriendFeedWeiboComments';
import {sourceLabel} from '../utils/friendFeedSource';
import { useLanguage } from '../context/LanguageContext';
import { tx } from '../context/LanguageContext';

export default function FriendFeedPostDetail({post,characters,user,onComment,onProfile,onRefresh,busy,status,replying,onShare,onReply,focusComment,onReadVisible,onEdit,onDelete,expanded,onExpand}: {
    expanded: ReadonlySet<string>; onExpand: (rootId: string, open: boolean) => void;
    onEdit?:(comment:FriendComment)=>void;onDelete?:(comment:FriendComment)=>void;
    post?:FriendPost;characters:CharacterProfile[];user:UserProfile;onComment:()=>void;onProfile:(id:string,accountId?:string)=>void;onRefresh:()=>void;busy:boolean;status:string;replying:boolean;onShare?:()=>void;onReply?:(target:FriendReplyTarget)=>void;focusComment?:{id:string};onReadVisible?:(ids:string[])=>void;
}) {
  const { t } = useLanguage();
    const container=useRef<HTMLDivElement>(null),located=useRef<typeof focusComment>();
    const threads=friendCommentThreads(post?.comments||[]);
    useEffect(()=>{
        if(!focusComment||located.current===focusComment)return;
        const thread=threads.find(t=>t.replies.some(c=>c.id===focusComment.id));
        if(thread && !expanded.has(thread.root.id))onExpand(thread.root.id,true);
    },[focusComment,post?.comments,expanded,onExpand]);
    useEffect(()=>{
        if(!focusComment||located.current===focusComment)return;
        const target=Array.from(container.current?.querySelectorAll<HTMLElement>('[data-comment-id]')||[]).find(el=>el.dataset.commentId===focusComment.id);
        if(!target)return;
        const frame=requestAnimationFrame(()=>{
            target.scrollIntoView?.({block:'center',behavior:'auto'});target.focus({preventScroll:true});located.current=focusComment;
        });
        return()=>cancelAnimationFrame(frame);
    },[focusComment,expanded,post?.comments]);
    useEffect(()=>{
        const read=()=>{if(document.visibilityState==='hidden')return;
            onReadVisible?.(threads.flatMap(t=>[t.root,...(expanded.has(t.root.id)?t.replies:t.replies.slice(0,3))]).map(c=>c.id));
        };
        read();document.addEventListener('visibilitychange',read);return()=>document.removeEventListener('visibilitychange',read);
    },[post?.comments,expanded,onReadVisible]);
    if(!post)return <p className="friend-feed-empty">{t('auto_4c7426b8')}</p>;
    const author=characters.find(c=>c.id===post.authorId);
    const name=post.accountId&&post.accountId!=='main'?post.authorName:post.authorId==='user'?user.name||'我':author?.name||post.authorName;
    const renderComment=(c:FriendComment,level:1|2|3=1)=><article className="ff-detail-comment" key={c.id} data-comment-id={c.id} data-level={level} tabIndex={-1} data-highlighted={focusComment?.id===c.id||undefined}>
        <FriendFeedAvatar name={c.authorName} avatar={c.accountId&&c.accountId!=='main'?undefined:c.authorId==='user'?user.avatar:characters.find(char=>char.id===c.authorId)?.avatar}/>
        <div><button type="button" className="ff-setting-link" onClick={()=>onProfile(c.authorId,c.accountId)}>{c.authorName}</button>{c.localReply&&(level>1?<small className="ff-comment-to">{' '}{tx('回复 @{authorName}', { authorName: c.localReply.authorName })}</small>:<blockquote className="ff-source-reply"><small>{tx('回复 {authorName}', { authorName: c.localReply.authorName })}</small><p>{c.localReply.text}</p></blockquote>)}
            {c.sourceReply&&<blockquote className="ff-source-reply"><small>{tx('回复微博原评论 · {authorName}', { authorName: c.sourceReply.authorName })}</small><p>{c.sourceReply.text}</p></blockquote>}<p>{c.text}</p>
            <footer><span className="ff-comment-meta"><time>{new Date(c.createdAt).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})}</time>
                {c.editedAt&&<small>{t('auto_c367766f')}</small>}</span><span className="ff-comment-actions">
                {onReply&&<button type="button" className="ff-comment-reply" aria-label={t('auto_7bb4a8ce').split('{authorName}').join(String(c.authorName))} onClick={()=>onReply({kind:'local',id:c.id})}>{t('auto_ffc78509')}</button>}
                {onEdit&&<button type="button" className="ff-comment-reply" aria-label={t('auto_fa379194').split('{authorName}').join(String(c.authorName))} onClick={()=>onEdit(c)}>{t('auto_a7f814c0')}</button>}
                {onDelete&&<button type="button" className="ff-comment-reply" aria-label={t('auto_440d2d3f').split('{authorName}').join(String(c.authorName))} onClick={()=>onDelete(c)}>{t('auto_3755f56f')}</button>}</span></footer>
        </div>
    </article>;
    return <div className="ff-post-detail" ref={container}>
        <article className="ff-detail-original"><header><button onClick={()=>onProfile(post.authorId,post.accountId)} aria-label={t('auto_af219a21').split('{name}').join(String(name))}>
            <FriendFeedAvatar name={name} avatar={post.accountId&&post.accountId!=='main'?undefined:post.authorId==='user'?user.avatar:author?.avatar||(post.authorId.startsWith('weibo:')||post.authorKind==='external'?post.source?.authorAvatar:undefined)}/><strong>{name}</strong></button>
            <time>{new Date(post.createdAt).toLocaleString('zh-CN')}</time></header>
            {!!post.accountTags?.length&&<small className="ff-account-tags">{post.accountTags.map(t=>'#'+t).join(' · ')}</small>}
            <p data-pet-public-excerpt={post.authorKind==='external' ? '' : undefined}>{post.text}</p>
            {post.source&&!post.synced&&post.source.text!==post.text&&<blockquote><strong>{post.source.author}</strong><p>{post.source.text}</p></blockquote>}
            {!!friendPostMediaCount(post)&&<FriendFeedImages images={friendPostImages(post)} imageCards={post.imageCards}/>}
            {post.source&&<a href={post.source.url} target="_blank" rel="noopener noreferrer">{tx('来自真实{p} · 查看原帖 ↗', { p: sourceLabel(post.source) })}</a>}
            {onShare&&<button className="ff-share-post" onClick={onShare}><ShareNetwork size={17}/>{t('auto_ac609bb9')}</button>}
        </article>
        <section className="ff-detail-discussion" aria-label={t('auto_4e6ce830')}><header><h2>{post.source?t('auto_7ae80f24'):t('auto_cf510562')} <small>{post.comments.length}</small></h2>
            <button aria-label={t('auto_09bde7e0')} title={t('auto_8f49632a')} disabled={busy} onClick={onRefresh}><ArrowClockwise size={19} className={busy?'friend-feed-spinner':''}/></button></header>
            {post.source&&<p className="ff-discussion-hint">{t('auto_a8b75168')}</p>}
            {status&&<p role="status" className="ff-discussion-hint">{status}</p>}
            {replying&&<p role="status">{t('auto_c3b0cac2')}</p>}
            {!post.comments.length&&<p className="ff-comments-empty">{t('auto_f10761e9')}</p>}
            {threads.map(({root,replies})=><div className="ff-comment-thread" key={root.id}>
                {renderComment(root)}{!!replies.length&&<div className="ff-thread-replies" aria-label={t('auto_77020639').split('{authorName}').join(String(root.authorName))}>
                    {(expanded.has(root.id)?replies:replies.slice(0,3)).map(c=>renderComment(c,c.localReply?.id===root.id?2:3))}
                    {replies.length>3&&<button type="button" className="ff-thread-toggle" aria-expanded={expanded.has(root.id)} onClick={()=>onExpand(root.id,!expanded.has(root.id))}>{expanded.has(root.id)?t('auto_405dd1b7'):t('auto_7a5dbc56').split('{length}').join(String(replies.length))}</button>}
                </div>}
            </div>)}
        </section>
        <button className="ff-detail-compose" onClick={onComment}><PencilSimple size={18}/>{t('auto_cf650e49')}</button>
        {post.source?.platform==='weibo'&&<FriendFeedWeiboComments key={post.id} post={post} onProfile={uid=>onProfile('weibo:'+uid)} onReply={onReply?id=>onReply({kind:'source',id}):undefined}/>}
    </div>;
}
