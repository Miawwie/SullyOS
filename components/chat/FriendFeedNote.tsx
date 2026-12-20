import React from 'react';
import {ChatCircle} from '@phosphor-icons/react';
import type {FriendFeedCommentNote} from '../../utils/friendFeedEmotion';
import './friendFeedNote.css';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

/** A quiet timeline annotation: one preview line, details only when requested. */
export function FriendFeedNote({note}: {note: FriendFeedCommentNote}) {
  const { t } = useLanguage();
    if(note.kind==='identity')return <details className="sully-chat-card-face friend-feed-note">
        <summary><ChatCircle size={13} aria-hidden="true"/><span>{t('auto_3094457d')}</span><small>{t('auto_b0e24833')}</small><span className="friend-feed-note-preview">{note.comment}</span></summary>
        <div className="friend-feed-note-detail"><p>{note.comment}</p><p><span>{t('auto_9f59129c')}</span>{note.postExcerpt}</p></div>
    </details>;
    return <details className="sully-chat-card-face friend-feed-note">
        <summary><ChatCircle size={13} aria-hidden="true"/><span>{tx('哔哔 ·')}{' '}{note.kind === 'repost' ? t('auto_eef654b2') : note.kind === 'post' ? t('auto_bbd8c7d4') : note.kind === 'replied' ? t('auto_e62d6043') : note.kind === 'received' ? t('auto_3149c30b') : t('auto_5489f77d')}</span><small>{t('auto_b0e24833')}</small>
            <span className="friend-feed-note-preview">{note.kind === 'post' || note.kind === 'repost' ? note.postExcerpt : note.comment}</span></summary>
        <div className="friend-feed-note-detail">
            {note.accountName && <p><span>{t('auto_dd5f43b2')}</span>{note.accountName}</p>}
            <p><span>{note.kind&&note.kind!=='replied' ? t('auto_519023ff') : t('auto_c558a854').split('{postAuthor}').join(String(note.postAuthor))}</span>{note.postExcerpt}</p>
            {note.replyTo && <p><span>{t('auto_e69dd2a2')}</span>{note.replyTo}</p>}
            {note.kind !== 'post' && note.kind !== 'repost' && <p><span>{note.kind === 'received'||note.kind==='replied' ? t('auto_c3718a4d') : t('auto_fcf81782')}</span>{note.comment}</p>}
            {note.source && <p><span>{tx('原帖 · {author}', { author: note.source.author })}</span>{note.source.text}</p>}
        </div>
    </details>;
}
