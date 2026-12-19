import {friendPostImages,friendPostMediaCount} from '../utils/friendFeedImages';
import React, {useState} from 'react';
import {ArrowSquareOut, ChatCircle, DotsThree, GearSix, House, PencilSimple, Plus, Trash, UserCircle, UsersThree} from '@phosphor-icons/react';
import type {CharacterProfile, UserProfile} from '../types';
import type {FriendCircle, FriendPost} from '../utils/friendFeed';
import BackButton from '../components/os/BackButton';
import FriendFeedAvatar from './FriendFeedAvatar';
import FriendFeedImages from './FriendFeedImages';
import {FriendFeedCoverLayer} from './FriendFeedCover';
import {FriendFeedSourceQuote} from './FriendFeedTikHub';
import { useLanguage } from '../context/LanguageContext';

export type SocialTheme = 'weibo' | 'twitter';
export function SocialHeader({theme, profileId, profileName, count, onBack, onProfile, onSettings, notifications}: {
    notifications?:React.ReactNode;
    theme:SocialTheme;profileId:string;profileName:string;count:number;onBack:()=>void;onProfile:(id:string)=>void;onSettings:()=>void;
}) {
  const { t } = useLanguage();
    return <header className={`ff-social-header ff-${theme}-header`}>
        <BackButton onClick={onBack} aria-label={profileId?t('auto_51e3f253'):t('auto_ad79e5c2')}/>
        {theme==='weibo'&&!profileId ? <div className="ff-weibo-top-tabs"><button className="is-active" onClick={()=>onProfile('')}>{t('auto_7ac0d5c9')}</button>
            <button onClick={()=>onProfile('user')}>{t('auto_a82c993d')}</button><small>{t('auto_6330e792')}</small></div>
            : <div className="ff-social-title"><h1>{profileId?profileName:t('auto_25c408b3')}</h1><small>{profileId?t('auto_381f20af').split('{count}').join(String(count)):t('auto_6330e792')}</small></div>}
        {notifications}<button onClick={onSettings} aria-label={t('auto_3413d80c')}><GearSix size={22}/></button>
    </header>;
}

export function SocialBottomNav({theme, profileId, canPost, onProfile, onCircle, onSources, onCompose}: {
    theme:SocialTheme;profileId:string;canPost:boolean;onProfile:(id:string)=>void;onCircle:()=>void;onSources?:()=>void;onCompose:()=>void;
}) {
  const { t } = useLanguage();
    return <>
        {theme==='twitter' && canPost && <button className="ff-twitter-fab" aria-label={t('auto_fb6295a0')} onClick={onCompose}><PencilSimple size={25}/><Plus size={12}/></button>}
        <nav className={`ff-social-bottom ff-${theme}-bottom`} aria-label={t('auto_85db0e60')}>
            <button aria-label={t('auto_5a9da5ed')} title={t('auto_0370d489')} aria-current={!profileId?'page':undefined} onClick={()=>onProfile('')}><House size={24} weight={!profileId?'fill':'regular'}/><span>{t('auto_ff93ad0e')}</span></button>
            <button aria-label={t('auto_7038a2b7')} onClick={onCircle}><UsersThree size={24}/><span>{t('auto_dfdf11c5')}</span></button>
            {theme==='weibo'&&<button className="ff-weibo-write" aria-label={t('auto_fb6295a0')} disabled={!canPost} onClick={onCompose}><Plus size={28}/></button>}
            {theme==='twitter'&&onSources&&<button onClick={onSources} aria-label={t('auto_fe1efa3d')}><ArrowSquareOut size={23}/><span>{t('auto_c63f79e6')}</span></button>}
            <button aria-label={t('auto_461e34b2')} aria-current={profileId==='user'?'page':undefined} onClick={()=>onProfile('user')}><UserCircle size={25} weight={profileId==='user'?'fill':'regular'}/><span>{t('auto_a82c993d')}</span></button>
            {theme==='weibo'&&onSources&&<button onClick={onSources} aria-label={t('auto_fe1efa3d')}><ArrowSquareOut size={23}/><span>{t('auto_c63f79e6')}</span></button>}
        </nav>
    </>;
}

export function SocialProfile({theme,name,avatar,posts,circle,onSettings,canManage,onFollowing,followingCount,coverImage,onEditCover}: {
    theme:SocialTheme;name:string;avatar?:string;posts:FriendPost[];circle:FriendCircle;onSettings?:()=>void;canManage:boolean;onFollowing?:()=>void;followingCount?:number;coverImage?:string;onEditCover?:()=>void;
}) {
  const { t } = useLanguage();
    const pictures=posts.filter(p=>friendPostMediaCount(p)).length, replies=posts.reduce((n,p)=>n+p.comments.length,0);
    return <section className={`ff-social-profile ff-${theme}-profile`} aria-label={t('auto_b8dff258').split('{name}').join(String(name))}>
        <div className="ff-profile-cover"><FriendFeedCoverLayer value={coverImage} onEdit={canManage?onEditCover:undefined}/></div>
        <div className="ff-profile-identity"><FriendFeedAvatar name={name} avatar={avatar}/>
            {canManage&&onSettings&&<button className="ff-profile-edit" onClick={onSettings}>{t('auto_0c5d90e2')}</button>}
            <h2>{name}</h2><p>{circle.name}</p></div>
        <div className="ff-profile-stats"><span><b>{posts.length}</b>{' '}{t('auto_753ccc8e')}</span>{onFollowing?<button aria-label={t('auto_5bc67bd0')} onClick={onFollowing}><b>{followingCount}</b>{' '}{t('auto_c72c68c5')}</button>:<span><b>{pictures}</b>{' '}{t('auto_ad150c43')}</span>}<span><b>{replies}</b>{' '}{t('auto_c3718a4d')}</span></div>
    </section>;
}

/** 微博/推特主题只有这一排筛选：内容（图片）和来源（真实微博/本地）合成一组单选，避免上下两排都有「全部」。 */
export function SocialToolbar<T extends string>({theme,filter,options,onFilter}: {
    theme:SocialTheme;filter:T;options:readonly (readonly [T,string])[];onFilter:(filter:T)=>void;
}) {
  const { t } = useLanguage();
    return <div className={`ff-social-toolbar ff-${theme}-toolbar`}>
        <nav className="ff-social-filter" aria-label={t('auto_b7f6818d')}>{options.map(([value,label])=>
            <button key={value} aria-pressed={filter===value} onClick={()=>onFilter(value)}>{label}</button>)}</nav>
    </div>;
}

export function SocialComposer({theme,user,onCompose}: {theme:SocialTheme;user:UserProfile;onCompose:()=>void}) {
  const { t } = useLanguage();
    return <div className={`ff-social-composer ff-${theme}-composer`}>
        <FriendFeedAvatar name={user.name||'我'} avatar={user.avatar}/>
        <button className="ff-compose-placeholder" onClick={onCompose}>{theme==='weibo'?t('auto_29aba8f3'):t('auto_80c51406')}</button>
        {theme==='twitter'&&<div className="ff-compose-bottom"><small>{t('auto_85055f0e')}</small><button onClick={onCompose}>{t('auto_94f172d0')}</button></div>}
        {theme==='weibo'&&<button className="ff-compose-pencil" onClick={onCompose} aria-label={t('auto_4ec8b010')}><PencilSimple size={20}/></button>}
    </div>;
}

export function SocialPost({theme,post,user,characters,onProfile,onComment,onDelete,children}: {
    theme:SocialTheme;post:FriendPost;user:UserProfile;characters:CharacterProfile[];onProfile:(id:string,accountId?:string)=>void;onComment:()=>void;onDelete?:()=>void;children?:React.ReactNode;
}) {
  const { t } = useLanguage();
    const [fullText,setFullText]=useState(false);
    const textCharacters=Array.from(post.text), textLimit=theme==='weibo'?220:320;
    const name=post.accountId&&post.accountId!=='main'?post.authorName:post.authorId==='user'?user.name||'我':characters.find(c=>c.id===post.authorId)?.name||post.authorName;
    const avatar=post.accountId&&post.accountId!=='main'?undefined:post.authorId==='user'?user.avatar:characters.find(c=>c.id===post.authorId)?.avatar||(post.authorId.startsWith('weibo:')||post.authorKind==='external'?post.source?.authorAvatar:undefined);
    const visible=post.comments.slice(0,2);
    const time=new Date(post.createdAt).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
    return <article className={`ff-social-post ff-${theme}-post${post.synced?' is-real':''}`} tabIndex={0} aria-label={t('auto_fe06bd3d').split('{p}').join(String(post.text.slice(0,30)))}
        onClick={e=>{if(!(e.target as Element).closest('button,a,input,summary,details,dialog')&&!window.getSelection()?.toString())onComment();}}
        onKeyDown={e=>{if(e.target===e.currentTarget&&e.key==='Enter')onComment();}}>
        <header className="ff-post-byline"><button className="ff-byline-avatar" onClick={()=>onProfile(post.authorId,post.accountId)} aria-label={t('auto_af219a21').split('{name}').join(String(name))}><FriendFeedAvatar name={name} avatar={avatar}/></button>
            <div className="ff-byline-identity"><button onClick={()=>onProfile(post.authorId,post.accountId)}>{name}</button>
                <time dateTime={new Date(post.createdAt).toISOString()}>{time}</time>
                {theme==='weibo'&&post.synced&&<span>{t('auto_a164355e')}</span>}</div>
            {onDelete&&<details className="ff-post-menu"><summary aria-label={t('auto_64f2398a')}><DotsThree size={23}/></summary><button onClick={e=>{e.currentTarget.closest('details')?.removeAttribute('open');onDelete();}}><Trash size={15}/>{t('auto_82320525')}</button></details>}
        </header>
        <div className="ff-post-content">
            {!!post.accountTags?.length&&<small className="ff-account-tags">{post.accountTags.map(t=>`#${t}`).join(' · ')}</small>}
            {post.authorKind!=='external'&&<><p className="ff-post-text">{fullText||textCharacters.length<=textLimit?post.text:textCharacters.slice(0,textLimit).join('')+'…'}</p>
                {textCharacters.length>textLimit&&<button className="ff-read-more" onClick={()=>setFullText(v=>!v)}>{fullText?t('auto_5d581564'):theme==='weibo'?t('auto_cabb83a7'):t('auto_a2205b38')}</button>}</>}
            {post.source&&!post.synced&&<FriendFeedSourceQuote source={post.source}/>}
            {friendPostMediaCount(post) ? <FriendFeedImages images={friendPostImages(post)} imageCards={post.imageCards} previewLimit={theme==='twitter'?4:9}/> : null}
            {post.source?.truncated&&<small className="ff-post-excerpt">{t('auto_37c92fa1')}</small>}
            {theme==='twitter'&&post.synced&&<span className="ff-real-label">{t('auto_a164355e')}</span>}
        </div>
        <footer className="ff-post-actions">
            <button onClick={onComment}><ChatCircle size={19}/><span>{theme==='weibo'?t('auto_cf510562'):''}{post.comments.length ? ` ${post.comments.length}` : theme==='twitter'?t('auto_ffc78509'):''}</span></button>
            {post.source&&<a href={post.source.url} target="_blank" rel="noopener noreferrer"><ArrowSquareOut size={18}/><span>{t('auto_46145cd3')}</span></a>}
        </footer>
        {!!visible.length&&<div className="ff-post-replies">{visible.map(c=><div className="ff-post-reply" key={c.id}>
            {theme==='twitter'&&<FriendFeedAvatar name={c.authorName} avatar={c.accountId&&c.accountId!=='main'?undefined:c.authorId==='user'?user.avatar:characters.find(char=>char.id===c.authorId)?.avatar}/>}
            <p><strong>{c.authorName}</strong><span>{theme==='weibo'?'：':''}{c.text}</span></p></div>)}
            {post.comments.length>2&&<button className="ff-expand-replies" onClick={onComment}>{t('auto_7a5dbc56').split('{length}').join(String(post.comments.length))}</button>}
        </div>}
        {children}
    </article>;
}
