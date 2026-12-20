import React, {useState} from 'react';
import {CaretDown} from '@phosphor-icons/react';
import {readTikHubKey, saveTikHubKey} from '../utils/tikhub';
import {sourceLabel, type FriendFeedSource} from '../utils/friendFeedSource';
import { useLanguage } from '../context/LanguageContext';
import { tx } from '../context/LanguageContext';

export function FriendFeedTikHubSettings() {
  const { t } = useLanguage();
    const [hasKey, setHasKey] = useState(() => !!readTikHubKey()), [status, setStatus] = useState('');
    const [confirmingClear, setConfirmingClear] = useState(false);
    return <details className="friend-feed-advanced ff-disclosure">
        <summary><span>{t('auto_9f3f27ba')}</span><small>{t('auto_9074614e')}</small><CaretDown size={16} aria-hidden="true"/></summary>
        <div className="ff-disclosure-body">
        <p>{t('auto_3c979428')}</p>
        {hasKey && (confirmingClear ? (
            <div className="ff-setting-actions">
                <button type="button" className="ff-setting-button ff-setting-secondary" onClick={() => {
                    setConfirmingClear(false);
                    try {saveTikHubKey(''); setHasKey(false); setStatus(t('auto_acfba11e'));}
                    catch {setStatus(t('auto_37d5f433'));}
                }}>{t('auto_9f9b8adc')}</button>
                <button type="button" className="ff-setting-link" onClick={() => setConfirmingClear(false)}>{t('cancel')}</button>
            </div>
        ) : (
            <button type="button" className="ff-setting-link" onClick={() => setConfirmingClear(true)}>{t('auto_c7f55372')}</button>
        ))}
        {status && <p role="status">{status}</p>}
        </div>
    </details>;
}

export function FriendFeedSourceQuote({source}: {source: FriendFeedSource}) {
  const { t } = useLanguage();
    return <aside className="friend-feed-source">
        <div><strong>{source.author}</strong><span>{tx('{p} · 真实帖子', { p: sourceLabel(source) })}</span></div>
        <details><summary>{source.text.slice(0, 180)}{source.text.length > 180 ? t('auto_26f5526f') : t('auto_ff0ede34')}</summary><p>{source.text}</p></details>
        {source.truncated && <small>{t('auto_9bc26421')}</small>}
        <a href={source.url} target="_blank" rel="noopener noreferrer">{t('auto_319919b8')}</a>
    </aside>;
}

export function FriendFeedImport({onCancel}: {circleId: string; onDone: () => void; onCancel: () => void}) {
  const { t } = useLanguage();
    return <div className="friend-feed-import"><h2>{t('auto_692f58eb')}</h2>
        <p>{t('auto_a3c7a2cc')}</p><button type="button" onClick={onCancel}>{t('back')}</button></div>;
}
