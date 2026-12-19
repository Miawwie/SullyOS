import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ChatCircle, Heart, X } from '@phosphor-icons/react';
import { trackEvent } from '../../utils/analytics';
import { OCTOBER_CHANGELOG, OCTOBER_UPDATE_KEY } from '../../utils/octoberUpdate';
import { useLocalBackHandler } from '../../hooks/useLocalBackHandler';
import BibiIcon from './BibiIcon';
import caian from '../../assets/sar/caian-chibi.png';
import aiven from '../../assets/sar/aiven-chibi.png';
import './october-update.css';
import { useLanguage } from '../../context/LanguageContext';

const costumes = [
    { file: 'black-cat', base: caian, clip: 'ellipse(29% 28% at 50% 53%)' },
    { file: 'little-devil', base: aiven },
    { file: 'ghost-cloak', base: caian, clip: 'ellipse(20% 20% at 50% 52%)' },
];
const pages = ['彼方万圣夜', '3D 家园万圣系列', '哔哔新 App'] as const;
const asset = (path: string) => import.meta.env.BASE_URL + path;

export default function OctoberUpdatePopup({ onDone, preview = false }: {
    onDone: () => void;
    /** Isolated design preview: no read receipt and no analytics. */
    preview?: boolean;
}) {
  const { t } = useLanguage();
    const [page, setPage] = useState(0);
    const dialog = useRef<HTMLDialogElement>(null), scroll = useRef<HTMLDivElement>(null);
    const shown = useRef(false), finished = useRef(false), changedPage = useRef(false);
    useEffect(() => {
        const previous = document.activeElement as HTMLElement | null;
        const element = dialog.current;
        element?.showModal();
        element?.querySelector<HTMLButtonElement>('.october-release-primary')?.focus({ preventScroll: true });
        if (!shown.current && !preview) { shown.current = true; trackEvent('弹出版本更新提醒', { 版本: OCTOBER_CHANGELOG }); }
        return () => { element?.close(); if (previous?.isConnected) previous.focus(); };
    }, [preview]);
    useEffect(() => {
        if (scroll.current) scroll.current.scrollTop = 0;
        if (changedPage.current) dialog.current?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
    }, [page]);
    const turnPage = (next: number) => { changedPage.current = true; setPage(Math.max(0, Math.min(2, next))); };
    const finish = (completed = false) => {
        if (finished.current) return;
        finished.current = true;
        if (!preview) {
            try { localStorage.setItem(OCTOBER_UPDATE_KEY, '1'); } catch { /* Closing still works when storage is unavailable. */ }
            trackEvent(completed ? '查看更新说明' : '跳过本次更新说明', { 版本: OCTOBER_CHANGELOG });
        }
        onDone();
    };
    useLocalBackHandler(() => { if (page > 0) turnPage(page - 1); else finish(); return true; }, 100);

    return <dialog ref={dialog} className={'october-release october-theme-' + page} aria-labelledby="october-release-title" onCancel={e => { e.preventDefault(); finish(); }}>
        <header className="october-release-top"><span>SullyOS <i>{t('auto_2bc8a82d')}</i></span><span>{t('auto_1c0fc910')}</span><button type="button" aria-label={t('auto_5d10a0ec')} onClick={() => finish()}><X size={19}/></button></header>
        <div ref={scroll} className="october-release-scroll">
            <div key={page} className="october-release-page">
                {page === 0 ? <>
                    <section className="october-release-hero">
                        <p className="october-release-date">10.29 — 10.31 <span>{t('auto_1d6e99c9')}</span></p>
                        <h2 id="october-release-title" tabIndex={-1}>{t('auto_2c188614')}<span>{t('auto_2b3049f2')}</span></h2>
                        <p className="october-release-intro">{t('auto_f50b7b28')}</p>
                        <div className="october-release-cast" role="img" aria-label={t('auto_4cff8cf6')}>
                            <span className="october-release-star star-one" aria-hidden="true">✦</span><span className="october-release-star star-two" aria-hidden="true">✧</span>
                            {costumes.map(c => <figure key={c.file}><img src={c.base} style={{clipPath:c.clip}} alt="" draggable={false}/><img src={asset('kanata-halloween/' + c.file + '.png')} alt="" draggable={false}/></figure>)}
                            <span className="october-release-bubble">{t('auto_2eb08e62')}</span>
                        </div>
                    </section>
                    <div className="october-release-copy">
                        <section className="october-release-feature"><h3>{t('auto_d1613384')}</h3><p>{t('auto_523b1b99')}</p></section>
                        <section className="october-release-feature"><h3>{t('auto_2392ed0e')}</h3><p>{t('auto_ccd46c06')}</p></section>
                        <p className="october-release-note">{t('auto_cd0c087d')}<br/>{t('auto_5df87962')}</p>
                    </div>
                </> : page === 1 ? <>
                    <section className="october-release-hero">
                        <p className="october-release-date">3D HOME <span>{t('auto_d135d8c8')}</span></p>
                        <h2 id="october-release-title" tabIndex={-1}>{t('auto_a0dbe099')}<span>{t('auto_241761d6')}</span></h2>
                        <p className="october-release-intro">{t('auto_ef7413bf')}</p>
                        <div className="october-release-wardrobe" role="img" aria-label={t('auto_777483ce')}>
                            <span className="october-wardrobe-rail"/>
                            <img className="october-outfit-left" src={asset('room3d/wardrobe/thumbnails/halloween-pumpkin-romper.png')} alt=""/>
                            <img className="october-outfit-main" src={asset('room3d/wardrobe/thumbnails/halloween-witch-dress.png')} alt=""/>
                            <img className="october-outfit-right" src={asset('room3d/wardrobe/thumbnails/halloween-ghost-hooded-top.png')} alt=""/>
                            <span className="october-wardrobe-label">{t('auto_98039ebc')}</span>
                        </div>
                    </section>
                    <div className="october-release-copy">
                        <section className="october-release-feature"><h3>{t('auto_36ef8aba')}</h3><p>{t('auto_0943a374')}</p></section>
                        <section className="october-release-feature"><h3>{t('auto_50515543')}</h3><p>{t('auto_24ceb29f')}</p></section>
                        <p className="october-release-note">{t('auto_a2247040')}</p>
                    </div>
                </> : <>
                    <section className="october-release-hero">
                        <p className="october-release-date">BIBI <span>{t('auto_7f2e824d')}</span></p>
                        <h2 id="october-release-title" tabIndex={-1}>{t('auto_fd90507d')}<span>{t('auto_9ef97c5d')}</span></h2>
                        <p className="october-release-intro">{t('auto_916ad73e')}</p>
                        <div className="october-release-bibi" role="img" aria-label={t('auto_5facfde6')}>
                            <div className="october-bibi-post"><span className="october-bibi-caption">{t('auto_5f76fe8b')}</span><p>{t('auto_e478d36b')}<br/>{t('auto_988762a6')}</p><span className="october-bibi-reactions"><Heart size={17}/><ChatCircle size={17}/><span>{t('auto_ff197e0f')}</span></span></div>
                            <BibiIcon className="october-bibi-mascot" size={106}/>
                            <span className="october-bibi-reply">{t('auto_32ffb60f')}</span>
                        </div>
                    </section>
                    <div className="october-release-copy">
                        <section className="october-release-feature"><h3>{t('auto_ed927cee')}</h3><p>{t('auto_27f552e3')}</p></section>
                        <section className="october-release-feature"><h3>{t('auto_901e5617')}</h3><p>{t('auto_04562c44')}</p></section>
                        <p className="october-release-note">{t('auto_752ae4c9')}</p>
                    </div>
                </>}
            </div>
        </div>
        <footer className="october-release-footer">
            <div className="october-release-progress"><span role="status">{page + 1} / 3 · {pages[page]}</span><span className="october-release-steps" aria-hidden="true">{pages.map((name, i) => <i key={name} className={page === i ? 'active' : ''}/>)}</span></div>
            <div className="october-release-actions"><button type="button" disabled={page === 0} onClick={() => turnPage(page - 1)}><ArrowLeft size={16}/>{' '}{t('auto_b41561d8')}</button><button type="button" className="october-release-primary" autoFocus onClick={() => page < 2 ? turnPage(page + 1) : finish(true)}>{page < 2 ? <>{t('auto_67a246a3')}{' '}<ArrowRight size={18}/></> : t('auto_42fb577b')}</button></div>
        </footer>
    </dialog>;
}
