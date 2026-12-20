import React, {useState} from 'react';
import {ChatCircle,ArrowUpRight} from '@phosphor-icons/react';
import type {FriendFeedShareSnapshot} from '../../utils/friendFeedShareContext';
import {isWeiboImageUrl} from '../../utils/friendFeedSource';
import {getProxyWorkerUrl} from '../../utils/proxyWorker';
import FriendFeedImages from '../../apps/FriendFeedImages';
import TokenImg from '../os/TokenImg';
import {isBlobRef} from '../../utils/blobRef';
import {friendPostImages,friendPostMediaCount} from '../../utils/friendFeedImages';
// iOS 包不带微博接入（docs/ios-package.md）：历史卡片的封面不走微博图片代理。
import { packageHas } from '../../utils/iosPackage';
import './friendFeedShareCard.css';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

/** No nested card chrome: the outer ChatCardSurface belongs to the user's theme. */
export default function FriendFeedShareCard({share}:{share:FriendFeedShareSnapshot}) {
  const { t } = useLanguage();
    const [failed,setFailed]=useState(0);
    const cover=share.source?.images?.[0]?.thumbnail;
    const safeCover=cover&&isWeiboImageUrl(cover)?cover:undefined;
    const local=share.images?.[0]?.thumbnail || share.imageRefs?.[0];
    const localCover=typeof local==='string'&&(isBlobRef(local)||local.startsWith('data:image/'))?local:undefined;
    const coverValue=failed===0&&localCover?localCover:failed===0?safeCover:failed===1&&safeCover&&packageHas('weibo')?getProxyWorkerUrl().replace(/\/+$/,'')+'/weibo-image?url='+encodeURIComponent(safeCover):undefined;
    const source=share.source?.platform==='weibo'?'微博':'哔哔';
    return <details className="sully-chat-card-face friend-feed-share-card">
        <summary><div className="ff-share-card-copy"><small>{source} · {share.authorName}</small><p>{share.text||share.imageCards?.[0]?.caption||t('auto_27848450')}</p>
            <span><ChatCircle size={13}/>{tx('{length} 条讨论', { length: share.comments.length })}{share.originalComments.length>0&&t('auto_cd8d4521').split('{length}').join(String(share.originalComments.length))}<ArrowUpRight size={14}/></span></div>
            {coverValue&&<TokenImg alt={t('auto_cc7e1d1b')} referrerPolicy="no-referrer" loading="lazy" value={coverValue} onError={()=>setFailed(n=>n+1)}/>}
        </summary>
        <div className="ff-share-card-expanded"><p>{share.text}</p>
            {share.source&&share.source.text!==share.text&&<p>{share.source.author}：{share.source.text}</p>}
            {share.source?.truncated&&<small>{t('auto_9808f461')}</small>}
            {!!friendPostMediaCount(share)&&<FriendFeedImages images={friendPostImages(share)} imageCards={share.imageCards}/>}
            {!!share.comments.length&&<section><h4>{t('auto_9520737e')}</h4>{share.comments.map(c=><p key={c.id}><strong>{c.authorName}</strong> {c.text}{c.localReply&&<small>{tx('回复 {authorName}：{text}', { authorName: c.localReply.authorName, text: c.localReply.text })}</small>}{c.sourceReply&&<small>{tx('回复 {authorName}：{text}', { authorName: c.sourceReply.authorName, text: c.sourceReply.text })}</small>}</p>)}</section>}
            {!!share.originalComments.length&&<section><h4>{tx('微博原评论 · 最近 {length} 条', { length: share.originalComments.length })}</h4>{share.originalComments.map(c=><p key={c.id}><strong>{c.authorName}</strong> {c.text}</p>)}</section>}
            {share.warning&&<small>{share.warning}</small>}
            <small>{t('auto_db72eab7')}</small>
        </div>
    </details>;
}
