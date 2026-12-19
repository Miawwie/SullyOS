import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { CharacterProfile } from '../../types';
import { useOS } from '../../context/OSContext';
import DateExtraEditor from './DateExtraEditor';
import { useLanguage } from '../../context/LanguageContext';

/** Key by character ID so leaving an editor flushes to the role that owned the draft. */
export default function DateSupplementField({ char, className, expandable = false }: {
    char: CharacterProfile;
    className: string;
    expandable?: boolean;
}) {
  const { t } = useLanguage();
    const { updateCharacter } = useOS();
    const saved = char.dateStyleConfig?.extra || '';
    const [draft, setDraft] = useState(saved);
    const [expanded, setExpanded] = useState(false);
    const pending = useRef<string | null>(null);
    const timer = useRef<ReturnType<typeof setTimeout>>();
    const update = useRef(updateCharacter);
    update.current = updateCharacter;
    const flush = useCallback(() => {
        clearTimeout(timer.current);
        const extra = pending.current;
        if (extra === null) return;
        pending.current = null;
        update.current(char.id, previous => ({ dateStyleConfig: { ...previous.dateStyleConfig, extra } }));
    }, [char.id]);
    useEffect(() => { if (pending.current === null) setDraft(saved); }, [saved]);
    useEffect(() => {
        const onHide = () => { if (document.visibilityState === 'hidden') flush(); };
        document.addEventListener('visibilitychange', onHide);
        window.addEventListener('pagehide', flush);
        return () => {
            document.removeEventListener('visibilitychange', onHide);
            window.removeEventListener('pagehide', flush);
            flush();
        };
    }, [flush]);
    const change = (text: string) => {
        setDraft(text);
        pending.current = text;
        clearTimeout(timer.current);
        timer.current = setTimeout(flush, 500);
    };
    return <>
        <div className="relative">
            <textarea aria-label={t('auto_6614801d')} value={draft} onChange={e => change(e.target.value)} onBlur={flush}
                rows={3} className={className} placeholder={t('auto_45997648')} />
            {expandable && <button type="button" aria-label={t('auto_74a543ae')} onClick={() => setExpanded(true)}
                className="absolute bottom-2 right-2 px-3 py-1.5 rounded-lg bg-white text-xs font-semibold text-primary shadow-sm">{t('auto_343aa1f0')}</button>}
        </div>
        <p className="date-writing__hint">{t('auto_8038b7ea')}</p>
        {expanded && <DateExtraEditor value={draft} onChange={change} onClose={() => { flush(); setExpanded(false); }} />}
    </>;
}
