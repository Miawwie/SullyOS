import {friendPostImages,friendPostMediaCount} from '../utils/friendFeedImages';
import React, {useState} from 'react';
import {ChatCircle, DotsThree, GearSix, PlusCircle, Trash, UserCircle} from '@phosphor-icons/react';
import type {CharacterProfile, UserProfile} from '../types';
import type {FriendPost} from '../utils/friendFeed';
import BackButton from '../components/os/BackButton';
import FriendFeedAvatar from './FriendFeedAvatar';
import FriendFeedImages from './FriendFeedImages';
import {FriendFeedCoverLayer} from './FriendFeedCover';
import {FriendFeedSourceQuote} from './FriendFeedTikHub';
import {IS_IOS_PACKAGE} from '../utils/iosPackage';
import { useLanguage } from '../context/LanguageContext';
import { tx } from '../context/LanguageContext';
type Theme = 'island' | 'moments' | 'insta' | 'journal';

export function ClassicHeader({theme, onBack, onSettings, onProfile, onHome, notifications, backLabel}: {notifications?: React.ReactNode; theme: Theme; onBack: () => void; onSettings: () => void; onProfile: () => void; onHome: () => void; backLabel?: string}) {
  const { t } = useLanguage();
    return <header className={`ff-classic-header ff-${theme}-header`}>
        <div className="ff-header-leading"><BackButton aria-label={backLabel || t('auto_82dca6b8')} onClick={onBack}/>{notifications}</div>
        <h1><button className="ff-feed-title" aria-label={t('auto_5a9da5ed')} title={t('auto_35590380')} onClick={onHome}>{theme === 'island' ? t('auto_e8cbeab6') : theme === 'moments' ? (IS_IOS_PACKAGE ? t('auto_c5752420') : t('auto_bb5809e1')) : theme === 'insta' ? 'Instants' : 'SIDE B'}</button></h1>
        <div className="ff-header-trailing"><button aria-label={t('auto_3413d80c')} onClick={onSettings}><GearSix size={21}/></button>
        <button aria-label={t('auto_461e34b2')} onClick={onProfile}><UserCircle size={24}/></button></div>
    </header>;
}
export function ClassicComposer({user,onCompose}:{user:UserProfile;onCompose:()=>void}) {
  const { t } = useLanguage();
    return <button type="button" className="ff-classic-compose" aria-label={t('auto_fb6295a0')} onClick={onCompose}>
        <FriendFeedAvatar name={user.name||'我'} avatar={user.avatar}/><span>{t('auto_16bb8527')}</span><PlusCircle size={24}/>
    </button>;
}
function Landscape() {
    return <svg viewBox="0 0 600 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <path fill="#a4bdc5" d="M0 0h600v240H0z"/><circle cx="455" cy="60" r="27" fill="#f1e7ce"/>
        <path fill="#718f8e" d="M0 145 88 68l92 75 105-104 111 98 94-32 110 43v92H0Z"/>
        <path fill="#405f65" d="m0 161 109-49 130 76 133-53 98 41 130-54v118H0Z"/>
        <path fill="#24474d" d="m0 204 141-35 136 52 144-23 179 17v25H0Z"/>
    </svg>;
}
export function ClassicCover({theme, user, count, onProfile,coverImage,onEditCover}: {theme: Theme; user: UserProfile; count: number; onProfile: () => void;coverImage?:string;onEditCover?:()=>void}) {
  const { t } = useLanguage();
    if (theme === 'moments') return <section className="ff-classic-cover ff-moments-cover"><Landscape/><FriendFeedCoverLayer value={coverImage} onEdit={onEditCover}/><button className="ff-cover-profile" onClick={onProfile}><strong>{user.name || t('auto_34f201bc')}</strong><FriendFeedAvatar name={user.name || '我'} avatar={user.avatar}/></button></section>;
    if (theme === 'insta') return <section className="ff-classic-cover ff-insta-cover"><span>YOUR DAILY EDIT</span><button onClick={onProfile}><FriendFeedAvatar name={user.name || '我'} avatar={user.avatar}/>{t('auto_54ee586e')}</button></section>;
    if (theme === 'journal') return <section className="ff-classic-cover ff-journal-cover"><div><span>{t('auto_24552c8f')}</span><span>{String(count).padStart(2, '0')} ENTRIES</span></div><h2>{t('auto_5e48b921')}<br/><em>{t('auto_a234974f')}</em></h2><footer><span>PERSONAL / PUBLIC</span><button onClick={onProfile}>{t('auto_044c4d85')}</button></footer></section>;
    return <section className="ff-classic-cover ff-island-cover"><div><small>{t('auto_bfb63ff1')}</small><h2>{t('auto_647590ac')}<br/>{t('auto_8545447d')}</h2><p>{t('auto_79f5e53b')}</p></div><svg viewBox="0 0 140 120" aria-hidden="true"><ellipse cx="72" cy="106" rx="53" ry="8" fill="#52826922"/><g transform="rotate(-10 70 60)"><rect x="20" y="18" width="82" height="69" rx="7" fill="#fffbed"/><path d="M34 34h49m-49 12h34" stroke="#c6bda3" strokeWidth="4"/><rect x="32" y="53" width="91" height="52" rx="9" fill="#efc56d"/><path d="m36 58 40 28 43-28" fill="none" stroke="#bb9551" strokeWidth="2"/><circle cx="77" cy="79" r="11" fill="#fff9df"/><path d="m72 79 4 4 7-8" stroke="#45866c" strokeWidth="3" fill="none"/></g></svg></section>;
}
export function ClassicProfile({theme, name, avatar, posts, onSettings, onFollowing, followingCount,coverImage,onEditCover}: {theme: Theme; name: string; avatar?: string; posts: FriendPost[]; onSettings?: () => void;onFollowing?:()=>void;followingCount?:number;coverImage?:string;onEditCover?:()=>void}) {
  const { t } = useLanguage();
    return <section className={`ff-classic-profile ff-${theme}-profile`}>
        {(theme === 'moments'||coverImage||onEditCover) && <div className="ff-profile-landscape"><Landscape/><FriendFeedCoverLayer value={coverImage} onEdit={onEditCover}/></div>}
        <FriendFeedAvatar name={name} avatar={avatar}/><div><small>{theme === 'journal' ? 'CONTRIBUTOR' : t('auto_d04c1f47')}</small><h2>{name}</h2><p>{tx('{length} 条动态 ·', { length: posts.length })}{' '}{posts.filter(p=>friendPostMediaCount(p)).length}{' '}{tx('篇图文')}</p>
            {onFollowing&&<button className="ff-profile-following" aria-label={t('auto_5bc67bd0')} onClick={onFollowing}><b>{followingCount}</b>{' '}{t('auto_c72c68c5')}</button>}</div>
        {onSettings&&<button onClick={onSettings}>{t('auto_0c5d90e2')}</button>}
    </section>;
}
export function ClassicPost({theme, post, index, user, characters, onProfile, onComment, onDelete, children}: {
    theme: Theme; post: FriendPost; index: number; user: UserProfile; characters: CharacterProfile[];
    onProfile: (id: string,accountId?:string) => void; onComment: () => void; onDelete?: () => void; children?: React.ReactNode;
}) {
  const { t } = useLanguage();
    const [fullText, setFullText] = useState(false);
    const name = post.accountId && post.accountId !== 'main' ? post.authorName : post.authorId === 'user' ? user.name || '我' : characters.find(c => c.id === post.authorId)?.name || post.authorName;
    const avatar = post.accountId&&post.accountId!=='main'?undefined:post.authorId === 'user' ? user.avatar : characters.find(c => c.id === post.authorId)?.avatar || (post.authorId.startsWith('weibo:')||post.authorKind==='external'?post.source?.authorAvatar:undefined);
    const time = new Date(post.createdAt).toLocaleString('zh-CN', {month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit'});
    const media = friendPostMediaCount(post) ? <FriendFeedImages images={friendPostImages(post)} imageCards={post.imageCards} carousel={theme === 'insta'}/> : null;
    const limit = theme === 'insta' ? 140 : theme === 'moments' ? 240 : 360;
    const text = Array.from(post.text), truncated = text.length > limit;
    const body = post.authorKind !== 'external' ? <><p className="ff-classic-text">{fullText || !truncated ? post.text : text.slice(0, limit).join('') + '…'}</p>
        {truncated && <button className="ff-classic-expand" onClick={() => setFullText(v => !v)}>{fullText ? t('auto_aa8f095e') : t('auto_cabb83a7')}</button>}</> : null;
    return <article className={`ff-classic-post ff-${theme}-entry${post.synced ? ' is-real' : ''}${media ? ' has-media' : ''}`} tabIndex={0} aria-label={t('auto_fe06bd3d').split('{p}').join(String(post.text.slice(0,30)))}
        onClick={e=>{if(!(e.target as Element).closest('button,a,input,summary,details,dialog')&&!window.getSelection()?.toString())onComment();}}
        onKeyDown={e=>{if(e.target===e.currentTarget&&e.key==='Enter')onComment();}}>
        {theme === 'journal' && <div className="ff-editorial-index"><span>{String(index + 1).padStart(2, '0')}</span><small>{media ? 'PHOTO DIARY' : 'FIELD NOTES'}</small></div>}
        <header className="ff-classic-byline"><button onClick={() => onProfile(post.authorId,post.accountId)} aria-label={t('auto_af219a21').split('{name}').join(String(name))}><FriendFeedAvatar name={name} avatar={avatar}/></button>
            <div><button onClick={() => onProfile(post.authorId,post.accountId)}><strong>{name}</strong></button><time dateTime={new Date(post.createdAt).toISOString()}>{time}</time></div>
            {onDelete&&<details className="ff-post-menu"><summary aria-label={t('auto_64f2398a')}><DotsThree size={22}/></summary><button aria-label={t('auto_f1a60923').split('{p}').join(String(post.text.slice(0, 12)))} onClick={e=>{e.currentTarget.closest('details')?.removeAttribute('open');onDelete();}}><Trash size={15}/>{t('auto_82320525')}</button></details>}
        </header>
        <div className="ff-classic-content">
            {theme === 'insta' && media}
            {!!post.accountTags?.length && <small className="ff-account-tags">{post.accountTags.map(t => `#${t}`).join(' · ')}</small>}
            {body}
            {theme !== 'insta' && media}
            {post.source && !post.synced && <FriendFeedSourceQuote source={post.source}/>}
            {post.source && <a className="friend-feed-source-hint" href={post.source.url} target="_blank" rel="noopener noreferrer">{post.synced ? t('auto_a164355e') : post.authorKind === 'external' ? t('auto_4718589b') : t('auto_a3e1987c')} ↗{post.source.truncated ? t('auto_7017df40') : ''}</a>}
        </div>
        <footer className="ff-classic-actions"><span>{theme === 'island' ? t('auto_b17eb126') : theme === 'journal' ? 'CONVERSATION' : ''}</span><button className="friend-feed-comment-button" onClick={onComment}><ChatCircle size={theme === 'insta' ? 24 : 18}/>{post.comments.length ? t('auto_fba7b09f').split('{length}').join(String(post.comments.length)) : t('auto_cf510562')}</button></footer>
        {!!post.comments.length && <div className="ff-classic-replies">{post.comments.slice(0, theme === 'moments' ? 5 : 2).map(c => <p key={c.id}><strong>{c.authorName}</strong><span>：{c.text}</span></p>)}
            {post.comments.length > (theme === 'moments' ? 5 : 2) && <button onClick={onComment}>{t('auto_ddc154c0').split('{length}').join(String(post.comments.length))}</button>}
        </div>}
        {children}
    </article>;
}
