import React, { useEffect, useState } from 'react';
import { FileText, X } from '@phosphor-icons/react';
import { DB } from '../utils/db';
import type { Emoji } from '../types';
import { SULLY_HELP_DESK_ID } from '../utils/sullyIdentity';
import type { HelpAttachment } from '../utils/sullyHelpAttachments';
import EmojiImage from './chat/EmojiImage';
import TokenImg from './os/TokenImg';
import { useLanguage } from '../context/LanguageContext';

export function HelpAttachmentView({ item }: { item: HelpAttachment }) {
  const { t } = useLanguage();
    if (item.kind === 'file') return <details className="s11-file">
        <summary><FileText /> {item.name}{item.clipped && t('auto_94bda373')}</summary>
        <pre>{item.text}</pre>
    </details>;
    return <figure className={'s11-media ' + item.kind}>
        {!item.url ? <span>{t('auto_73ee894a')}</span> : item.kind === 'sticker' ? <EmojiImage value={item.url} alt={item.name} loading="lazy" />
            : <TokenImg value={item.url} alt={item.name} loading="lazy" />}
        <figcaption>{item.name}</figcaption>
    </figure>;
}

export function HelpStickerPicker({ onPick, onClose }: { onPick: (item: HelpAttachment) => void; onClose: () => void }) {
  const { t } = useLanguage();
    const [items, setItems] = useState<Emoji[] | null>(null);
    const [error, setError] = useState(false);
    const [filter, setFilter] = useState('');
    const [limit, setLimit] = useState(48);
    useEffect(() => {
        let active = true;
        Promise.all([DB.getEmojis(), DB.getEmojiCategories()]).then(([library, categories]) => {
            const restricted = new Set(categories.filter(c => c.personalOnly || (c.allowedCharacterIds?.length && !c.allowedCharacterIds.includes(SULLY_HELP_DESK_ID))).map(c => c.id));
            if (active) setItems(library.filter(e => !restricted.has(e.categoryId || 'default')));
        }).catch(() => { if (active) setError(true); });
        return () => { active = false; };
    }, []);
    const matches = (items ?? []).filter(item => item.name.toLowerCase().includes(filter.trim().toLowerCase()));
    return <section className="s11-stickers" aria-label={t('auto_0d0af591')}>
        <header><strong>{t('auto_54c08d6f')}</strong><button type="button" aria-label={t('auto_b8856955')} onClick={onClose}><X /></button></header>
        {items?.length ? <input type="search" aria-label={t('auto_85ea43bb')} placeholder={t('auto_85ea43bb')} value={filter} onChange={e => { setFilter(e.target.value); setLimit(48); }} /> : null}
        <div className="s11-sticker-list">
            {matches.slice(0, limit).map(item => <button type="button" key={item.name} onClick={() => onPick({ kind: 'sticker', name: item.name, url: item.url })}>
                <EmojiImage value={item.url} loading="lazy" alt="" /><span>{item.name}</span>
            </button>)}
        </div>
        {matches.length > limit && <button type="button" onClick={() => setLimit(n => n + 48)}>{t('auto_a2205b38')}</button>}
        {!matches.length && <p>{error ? t('auto_bfc0784d') : !items ? t('auto_4362d631') : !items.length ? t('auto_bf824dc0') : t('auto_ec5f7c93')}</p>}
    </section>;
}
