import React,{useEffect,useRef,useState} from 'react';
import {X} from '@phosphor-icons/react';
import {useOS} from '../../context/OSContext';
import {AppID} from '../../types';
import {readFriendFeed,subscribeFriendFeed} from '../../utils/friendFeed';
import {claimFriendInboxAnnouncements,friendUserInbox,requestFriendInbox} from '../../utils/friendFeedInbox';
import BibiIcon from './BibiIcon';
import './friendFeedNotification.css';
import { useLanguage } from '../../context/LanguageContext';

/** App-wide banner; no OS notification permission or additional API request. */
export default function FriendFeedNotification(){
  const { t } = useLanguage();
    const {openApp}=useOS();
    const [items,setItems]=useState<ReturnType<typeof friendUserInbox>>([]);
    const timer=useRef<ReturnType<typeof setTimeout>>();
    useEffect(()=>{
        let alive=true,running=false,again=false;
        const refresh=async()=>{
            if(document.visibilityState==='hidden')return;
            if(running){again=true;return;}running=true;
            try{do{
                again=false;
                const rows=friendUserInbox(await readFriendFeed());if(!alive)return;
                const unread=new Set(rows.filter(r=>!r.notice.read).map(r=>r.notice.id));
                setItems(previous=>previous.some(r=>!unread.has(r.notice.id))?previous.filter(r=>unread.has(r.notice.id)):previous);
                if(rows.some(r=>!r.notice.read&&!r.notice.announced)){
                    const fresh=await claimFriendInboxAnnouncements();if(!alive)return;
                    if(fresh.length){setItems(previous=>[...fresh,...previous.filter(r=>!fresh.some(n=>n.notice.id===r.notice.id))]);
                        clearTimeout(timer.current);timer.current=setTimeout(()=>setItems([]),8000);}
                }
            }while(again&&alive);
            }catch{ /* Durable inbox remains unread; retry on the next feed event/focus. */ }
            finally{running=false;}
        };
        void refresh();const stop=subscribeFriendFeed(()=>void refresh());
        const visible=()=>void refresh();document.addEventListener('visibilitychange',visible);
        return()=>{alive=false;stop();clearTimeout(timer.current);document.removeEventListener('visibilitychange',visible);};
    },[]);
    if(!items.length)return null;
    const first=items[0],samePost=items.every(r=>r.notice.postId===first.notice.postId);
    const message=items.length>1?`收到了 ${items.length} 条新互动`:`${first.comment.authorName}${first.notice.kind==='reply'?'回复了你的评论':'评论了你的动态'}`;
    return <aside className="bibi-global-notification" role="status" aria-label={t('auto_0d1bb050')}>
        <BibiIcon size={30}/><button className="bibi-notification-open" onClick={()=>{requestFriendInbox(samePost?{postId:first.notice.postId,commentId:first.notice.commentId}:{});openApp(AppID.FriendFeed);setItems([]);}}><strong>{t('auto_2890545c')}</strong><span>{message}</span><small>{t('auto_55c8e81d')}</small></button>
        <button className="bibi-notification-close" aria-label={t('auto_ce125637')} onClick={()=>setItems([])}><X size={17}/></button>
    </aside>;
}
