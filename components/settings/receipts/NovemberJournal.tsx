import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocalBackHandler } from '../../../hooks/useLocalBackHandler';
import { trackEvent } from '../../../utils/analytics';
import type { chapters as journalChapters } from './novemberJournalPages';
import '../../os/SupportSafeDialog.css';
import './NovemberJournal.css';
import { useLanguage } from '../../../context/LanguageContext';

export default function NovemberJournal() {
  const { t } = useLanguage();
    const [open, setOpen] = useState(false);
    const [chapters, setChapters] = useState<typeof journalChapters>();
    const [failed, setFailed] = useState(false);
    const [attempt, setAttempt] = useState(0);
    const [index, setIndex] = useState(0);
    const dialog = useRef<HTMLDialogElement>(null);
    const body = useRef<HTMLElement>(null);
    const trigger = useRef<HTMLButtonElement>(null);
    const lastPageSeen = useRef(false);
    const titleId = useId();
    const pages = chapters?.flatMap(chapter => chapter.pages);
    const current = pages?.[index];
    const chapter = chapters?.find(part => current && part.pages.includes(current));

    useEffect(() => {
        if (!open || chapters) return;
        let active = true;
        import('./novemberJournalPages').then(module => {
            if (active) setChapters(module.chapters);
        }).catch(() => { if (active) setFailed(true); });
        return () => { active = false; };
    }, [open, chapters, attempt]);
    useEffect(() => {
        if (!open) return;
        const node = dialog.current;
        node?.showModal();
        return () => { node?.close(); trigger.current?.focus({ preventScroll:true }); };
    }, [open]);
    useEffect(() => { if (body.current) body.current.scrollTop = 0; }, [index]);
    function close() { setOpen(false); return true; }
    useLocalBackHandler(close, 110, open);
    function turn(next: number) {
        if (!pages || next < 0 || next >= pages.length) return;
        setIndex(next);
        if (next === pages.length - 1 && !lastPageSeen.current) {
            lastPageSeen.current = true;
            trackEvent('翻到投喂手记末页');
        }
    }
    return <>
        <button type="button" className="nov-journal-trigger" aria-haspopup="dialog" ref={trigger} onClick={() => {
            setIndex(0); setFailed(false); lastPageSeen.current = false; setOpen(true);
            trackEvent('打开投喂工作手记');
        }}>{t('auto_c72006c4')}{' '}<span aria-hidden="true">↗</span></button>
        {open && createPortal(<dialog className="nov-journal support-safe-dialog" ref={dialog} aria-labelledby={titleId}
            onCancel={e => { e.preventDefault(); e.stopPropagation(); close(); }}
            onKeyDown={e => {
                e.stopPropagation();
                if (e.target instanceof HTMLSelectElement || e.altKey || e.ctrlKey || e.metaKey) return;
                if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                    e.preventDefault(); turn(index + (e.key === 'ArrowLeft' ? -1 : 1));
                }
            }}>
            <header><h2 id={titleId}>{t('auto_1649b2eb')}</h2><button type="button" aria-label={t('auto_96435324')} onClick={close}>×</button></header>
            {pages && current && chapter ? <>
                <label className="nov-journal-contents">{t('auto_41e5243e')}<select value={index} onChange={e => turn(Number(e.target.value))} aria-label={t('auto_0c9a77bf')}>
                        {chapters?.map(part => <optgroup key={part.title} label={part.title}>
                            {part.pages.map(page => <option key={page[0]} value={pages.indexOf(page)}>{pages.indexOf(page) + 1} · {page[0]}</option>)}
                        </optgroup>)}
                    </select>
                </label>
                <article ref={body} tabIndex={0} aria-labelledby={titleId + '-page'}>
                    <div className="nov-journal-folio"><span>{chapter.title}</span><span aria-hidden="true">2026 / 11</span></div>
                    <h3 id={titleId + '-page'}>{current[0]}</h3>
                    {current.slice(1).map(paragraph => <p key={paragraph}>{paragraph}</p>)}
                </article>
                <footer>
                    <button type="button" disabled={!index} onClick={() => turn(index - 1)}>{t('auto_b41561d8')}</button>
                    <span aria-live="polite" aria-atomic="true" aria-label={t('auto_07f30e6c').split('{p}').join(String(index + 1)).split('{length}').join(String(pages.length)).split('{p2}').join(String(current[0]))}>{index + 1} / {pages.length}</span>
                    {index < pages.length - 1
                        ? <button type="button" onClick={() => turn(index + 1)}>{t('auto_67a246a3')}</button>
                        : <button type="button" onClick={close}>{t('auto_0d0cd7b1')}</button>}
                </footer>
            </> : <div className="nov-journal-loading" role="status">{failed ? <>{t('auto_6da04162')}{' '}<button onClick={() => {setFailed(false); setAttempt(n => n + 1);}}>{t('auto_ab6b7d8c')}</button></> : t('auto_d369b2a8')}</div>}
        </dialog>, document.body)}
    </>;
}
