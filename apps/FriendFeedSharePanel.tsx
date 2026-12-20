import React,{useRef,useState} from 'react';
import type {CharacterGroup,CharacterProfile} from '../types';
import type {FriendPost} from '../utils/friendFeed';
import {shareFriendPost} from '../utils/friendFeedShare';
import {createLocalId} from '../utils/localId.js';
import FriendFeedCharacterPicker from './FriendFeedGroupedList';
import {packageHas} from '../utils/iosPackage';
import { useLanguage } from '../context/LanguageContext';
import { tx } from '../context/LanguageContext';

export default function FriendFeedSharePanel({post,characters,groups=[],imagesEnabled,onBack,onBusy}:{post?:FriendPost;characters:CharacterProfile[];groups?:CharacterGroup[];imagesEnabled:boolean;onBack:()=>void;onBusy:(busy:boolean)=>void}) {
  const { t } = useLanguage();
    const [target,setTarget]=useState(''),[busy,setBusy]=useState(false),[sent,setSent]=useState(''),[error,setError]=useState(''),[warning,setWarning]=useState('');
    const delivery=useRef(createLocalId()),running=useRef(false);
    if(!post)return <p className="friend-feed-empty">{t('auto_42b5a19d')}</p>;
    async function send(){
        if(!post||!target||running.current)return;running.current=true;setBusy(true);onBusy(true);setError('');
        try{const result=await shareFriendPost(post.id,target,delivery.current);setWarning(result.warning||'');setSent(characters.find(c=>c.id===target)?.name||'角色');}
        catch(e){setError(e instanceof Error?e.message:t('auto_f218135e'));}
        finally{running.current=false;setBusy(false);onBusy(false);}
    }
    return <div className="friend-feed-form ff-share-panel"><h2>{t('auto_ac609bb9')}</h2>
        <p className="ff-share-preview-author">{post.authorName}</p><p className="ff-share-preview-text">{post.text}</p>
        {sent?<><p role="status">{tx('已分享到 {sent} 的私聊。', { sent })}</p>{warning&&<p className="ff-discussion-hint">{warning}</p>}<button className="friend-feed-primary" onClick={onBack}>{t('auto_33246f6a')}</button></>:<>
            <p className="ff-discussion-hint">{tx('发送帖子原文、')}{packageHas('weibo')?t('auto_d1821416'):''}{tx('全部本地评论。')}{imagesEnabled?t('auto_e515a834'):t('auto_4d0670da')}{tx('这是一次分享，不会开启自动浏览。')}</p>
            <FriendFeedCharacterPicker characters={characters} groups={groups} value={target} onChange={setTarget} label={t('auto_18be9586')} disabled={busy}/>
            {!characters.length&&<p>{t('auto_b78a0975')}</p>}{error&&<p role="alert">{error}</p>}
            <div className="friend-feed-form-actions"><button onClick={onBack} disabled={busy}>{t('cancel')}</button><button className="friend-feed-primary" disabled={!target||busy} onClick={()=>void send()}>{busy?t('auto_991a3b34'):t('auto_41034839')}</button></div>
        </>}
    </div>;
}
