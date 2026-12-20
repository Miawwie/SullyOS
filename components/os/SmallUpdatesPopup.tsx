import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, X, MagnifyingGlassPlus } from '@phosphor-icons/react';
import { trackEvent } from '../../utils/analytics';
import './SmallUpdatesPopup.css';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

export const SMALL_UPDATES_KEY = 'sullyos_update_2026_09_small_updates_seen';
const CHANGELOG = 'changelog-2026-09-small-updates';
const TITLES = ['TO 的近期更新', '把 TA 拍进生活里', '上下文，哪里变多了？'];
const PHOTOS = [
    { src: 'camera-snow.webp', label: tx('雪山 · 晴天') },
    { src: 'camera-neon.webp', label: tx('街景 · 霓虹') },
];

/** 独立已读标记；切页和看图不算读完，明确关闭后才推进更新队列。 */
export default function SmallUpdatesPopup({ onDone }: { onDone: () => void }) {
  const { t } = useLanguage();
    const dialog = useRef<HTMLDialogElement>(null);
    const content = useRef<HTMLDivElement>(null);
    const [page, setPage] = useState(0);
    const [photo, setPhoto] = useState<number | null>(null);
    useEffect(() => {
        dialog.current?.showModal();
        trackEvent('弹出版本更新提醒', { 版本: CHANGELOG });
        return () => dialog.current?.close();
    }, []);
    useEffect(() => { content.current?.scrollTo({ top: 0 }); }, [page, photo]);
    const close = () => {
        try { localStorage.setItem(SMALL_UPDATES_KEY, '1'); } catch { /* 不阻断关闭 */ }
        trackEvent('跳过本次更新说明', { 版本: CHANGELOG });
        onDone();
    };
    const imageUrl = (file: string) => `${import.meta.env.BASE_URL}assets/updates/2026-09/${file}`;

    return <dialog ref={dialog} className="small-updates" aria-labelledby="small-updates-title"
        onCancel={event => { event.preventDefault(); photo === null ? close() : setPhoto(null); }}>
        <header className="small-updates-header">
            <span>{t('auto_0381674a')}</span>
            <button type="button" aria-label={photo === null ? t('auto_e59be131') : t('auto_6139bb24')} onClick={() => photo === null ? close() : setPhoto(null)}><X size={20} /></button>
        </header>
        <div ref={content} className="small-updates-body">
            <p className="small-updates-eyebrow">{photo === null ? ['01 / 主动消息与修复', '02 / 聊天相机', '03 / 神经链接'][page] : t('auto_09ad9fdc')}</p>
            <h2 id="small-updates-title">{photo === null ? TITLES[page] : PHOTOS[photo].label}</h2>
            {photo !== null ? <>
                <p>{t('auto_5c4a33e1')}</p>
                <div className="small-updates-zoom" tabIndex={0} aria-label={t('auto_de836b1a')}><img src={imageUrl(PHOTOS[photo].src)} alt={t('auto_2bb27e90').split('{label}').join(String(PHOTOS[photo].label))} /></div>
            </> : page === 0 ? <>
                <p>{t('auto_32e42588')}{' '}<a href="https://github.com/Tosd0" target="_blank" rel="noopener noreferrer">TO（@Tosd0）</a>{' '}{t('auto_459e4d61')}</p>
                <section><h3>{t('auto_da1c4971')}</h3>
                    <p>{t('auto_f92d0fcb')}</p>
                    <div className="small-updates-note">{t('auto_db45c5e0')}</div>
                    <p>{t('auto_83262ba7')}</p>
                    <p className="small-updates-caption">{t('auto_9c57f6b1')}</p>
                </section>
                <section><h3>{t('auto_d10a9a5d')}</h3><ul>
                    <li>{t('auto_8f7fa1eb')}</li>
                    <li>{t('auto_000c3f3f')}</li>
                    <li>{t('auto_b83b68ff')}</li>
                    <li>{t('auto_a051bc73')}</li>
                </ul></section>
            </> : page === 1 ? <>
                <p>{t('auto_63e18648')}</p>
                <div className="small-updates-photos">{PHOTOS.map((item, index) => <button type="button" key={item.src} onClick={() => setPhoto(index)} aria-label={t('auto_64858662').split('{label}').join(String(item.label))}>
                    <img src={imageUrl(item.src)} alt={t('auto_aab8fc38').split('{label}').join(String(item.label))} loading="lazy" width={1480} height={700} />
                    <span>{item.label}<span><MagnifyingGlassPlus size={15} />{' '}{t('auto_11dabf26')}</span></span>
                </button>)}</div>
                <section><h3>{t('auto_bcf48cf4')}</h3>
                    <p>{t('auto_014393f2')}<strong>{t('auto_8736b305')}</strong>{t('auto_042815b6')}</p>
                </section>
                <p className="small-updates-caption">{t('auto_6cf133c9')}<a href={`${import.meta.env.BASE_URL}licenses/camera.html`} target="_blank" rel="noopener noreferrer">{t('auto_54a17305')}</a></p>
            </> : <>
                <p>{t('auto_fefc1b77')}</p>
                <div className="small-updates-note">{t('auto_b7df4f0e')}</div>
                <section><h3>{t('auto_f3bb12b4')}</h3>
                    <p>{t('auto_6e5d9145')}</p>
                    <p>{t('auto_b47d178d')}</p>
                </section>
                <section><h3>{t('auto_4f2d44f5')}</h3>
                    <p>{t('auto_c36673e5')}</p>
                    <p>{t('auto_ddd53203')}</p>
                </section>
            </>}
        </div>
        <footer className="small-updates-footer">
            {photo !== null ? <button type="button" className="small-updates-primary" onClick={() => setPhoto(null)}><ArrowLeft size={16} />{' '}{t('auto_22ff746d')}</button> : <>
                <div className="small-updates-pages" aria-label={t('auto_b591eaf7').split('{p}').join(String(page + 1))}>{TITLES.map((title, index) => <button key={title} type="button" aria-label={t('auto_384345f6').split('{title}').join(String(title))} aria-current={page === index ? 'step' : undefined} onClick={() => setPage(index)} />)}</div>
                <div className="small-updates-actions">
                    <button type="button" onClick={() => page === 0 ? close() : setPage(page - 1)}>{page === 0 ? t('auto_e6859551') : t('auto_b41561d8')}</button>
                    <button type="button" className="small-updates-primary" autoFocus onClick={() => page === 2 ? close() : setPage(page + 1)}>{page === 2 ? t('auto_42fb577b') : t('auto_67a246a3')}{page < 2 && <ArrowRight size={16} />}</button>
                </div>
            </>}
        </footer>
    </dialog>;
}
