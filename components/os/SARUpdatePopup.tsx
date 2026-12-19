import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Lightning, PaperPlaneTilt, X } from '@phosphor-icons/react';
import roomArt from '../../assets/sar-club-room.png';
import { trackEvent } from '../../utils/analytics';
import { SAR_CHANGELOG, SAR_UPDATE_KEY } from '../../utils/sarUpdate';
import './sar-update.css';
import { useLanguage } from '../../context/LanguageContext';

const PAGES = ['在彼方相遇', '顺手地聊天', '一张图分享'] as const;

/** 独立展示层，公告和自动化预览共用。只在用户明确离开时记为已读。 */
export function SARUpdatePopup({ onDone, onVisit, onGuide }: {
    onDone: () => void; onVisit: () => void; onGuide: () => void;
}) {
  const { t } = useLanguage();
    const [page, setPage] = useState(0);
    const root = useRef<HTMLElement>(null);
    const dismiss = useRef(() => {});
    const seen = () => { try { localStorage.setItem(SAR_UPDATE_KEY, '1'); } catch { /* 本次仍可关闭 */ } };
    dismiss.current = () => { seen(); trackEvent('跳过本次更新说明', { 版本: SAR_CHANGELOG }); onDone(); };
    useEffect(() => {
        trackEvent('弹出版本更新提醒', { 版本: SAR_CHANGELOG });
        const previous = document.activeElement as HTMLElement | null;
        root.current?.focus();
        const keydown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); dismiss.current(); }
            if (event.key !== 'Tab') return;
            const nodes = Array.from(root.current?.querySelectorAll<HTMLElement>('button:not(:disabled)') || []);
            const first = nodes[0], last = nodes[nodes.length - 1];
            if (event.shiftKey && (document.activeElement === first || document.activeElement === root.current)) { event.preventDefault(); last?.focus(); }
            else if (!event.shiftKey && (document.activeElement === last || document.activeElement === root.current)) { event.preventDefault(); first?.focus(); }
        };
        document.addEventListener('keydown', keydown, true);
        return () => { document.removeEventListener('keydown', keydown, true); if (previous?.isConnected) previous.focus(); };
    }, []);
    const turn = (index: number) => { setPage(index); root.current?.querySelector('.sar-release-scroll')?.scrollTo(0, 0); };
    return <div className="sar-release-overlay">
        <section ref={root} className="sar-release" role="dialog" aria-modal="true" aria-labelledby="sar-release-title" tabIndex={-1}>
            <header className="sar-release-header"><span>{t('auto_9d2e99ca')}{' '}<i>✦</i> VOL. 3.10</span><span>{t('auto_74e537f1')}</span>
                <button aria-label={t('auto_6cdbf2ea')} onClick={() => dismiss.current()}><X size={19}/></button>
            </header>
            <div className="sar-release-scroll">
                <div key={page} className="sar-release-page">
                    {page === 0 ? <>
                        <div className="sar-release-art">
                            <img className="sar-release-room" src={roomArt} alt={t('auto_f1d69673')} draggable={false}/>
                            <div className="sar-release-orbit" aria-hidden="true"/>
                            <span className="sar-release-room-mark" aria-hidden="true">SAR</span>
                            <img className="sar-release-caian" src={`${import.meta.env.BASE_URL}sar-portraits/Caian/normal.webp`} alt={t('auto_21fd71db')} draggable={false}/>
                            <img className="sar-release-aiven" src={`${import.meta.env.BASE_URL}sar-portraits/Aiven/normal.webp`} alt={t('auto_dae12098')} draggable={false}/>
                            <span className="sar-release-seal">ACTIVITY<br/>ROOM<br/><b>✦</b></span>
                        </div>
                        <div className="sar-release-copy">
                            <p className="sar-release-kicker">{t('auto_6432ec2e')}</p>
                            <h2 id="sar-release-title">{t('auto_c7921f47')}<br/>{t('auto_588779a7')}</h2>
                            <p>{t('auto_703a9fb8')}<br/>{t('auto_b095b77c')}</p>
                            <div className="sar-release-features"><span>{t('auto_0ae95d1b')}</span><span>{t('auto_ce08f5a2')}</span><span>{t('auto_e3208d17')}</span></div>
                            <p className="sar-release-note">{t('auto_1b41a576')}</p>
                        </div>
                    </> : page === 1 ? <>
                        <div className="sar-release-copy sar-release-copy-top">
                            <p className="sar-release-kicker">{t('auto_cc2784cd')}</p>
                            <h2 id="sar-release-title">{t('auto_48e87c27')}<br/>{t('auto_a130e75b')}</h2>
                            <p>{t('auto_5d4b0da2')}<br/>{t('auto_bec61999')}<br/>{t('auto_09b75cbb')}</p>
                        </div>
                        <div className="sar-release-chat-art" aria-hidden="true">
                            <div className="sar-release-demo-bubble">{t('auto_1d5883a5')}</div>
                            <div className="sar-release-demo-input"><span>{t('auto_bd19ae9e')}</span><PaperPlaneTilt size={22}/></div>
                            <span className="sar-release-demo-arrow">{t('auto_21cb3ece')}{' '}<ArrowRight size={16}/></span>
                            <div className="sar-release-demo-input"><span>{t('auto_e4ee0e77')}</span><Lightning size={22} weight="fill"/></div>
                        </div>
                        <div className="sar-release-options">
                            <p><span>○</span><strong>{t('auto_bbae18c3')}</strong><small>{t('auto_d8f3fb71')}</small></p>
                            <p><span>✓</span><strong>{t('auto_6f140040')}</strong><small>{t('auto_767d5bd0')}</small></p>
                            <p><span>○</span><strong>{t('auto_f03147fe')}</strong><small>{t('auto_0e2c863a')}</small></p>
                        </div>
                    </> : <>
                        <div className="sar-release-copy sar-release-copy-top">
                            <p className="sar-release-kicker">{t('auto_3cecd36b')}</p>
                            <h2 id="sar-release-title">{t('auto_e64bb9d0')}<br/>{t('auto_0ce8117d')}</h2>
                            <p>{t('auto_027d3d37')}<br/>{t('auto_039adf01')}</p>
                        </div>
                        <div className="sar-release-share-art" aria-hidden="true">
                            <div className="sar-release-share-shadow"/>
                            <div className="sar-release-share-card"><span>{t('auto_31918cf9')}</span><img src={roomArt} alt=""/><strong>{t('auto_f24fa4b9')}<br/>{t('auto_e474b6e5')}</strong><small>{t('auto_41c1ba8e')}</small><b>PNG ↗</b></div>
                        </div>
                        <p className="sar-release-share-note">{t('auto_1214d633')}{' '}<strong>{t('auto_0d3f25f7')}</strong>{t('auto_4860b3f8')}<br/>{t('auto_6355519c')}<br/><span>{t('auto_d0461b73')}</span></p>
                    </>}
                </div>
            </div>
            <footer className="sar-release-footer">
                <nav aria-label={t('auto_e08e9b1a')}>{PAGES.map((name, index) => <button key={name} onClick={() => turn(index)} aria-label={name} aria-current={page === index ? 'step' : undefined}><span>0{index + 1}</span><i/></button>)}</nav>
                <div className="sar-release-actions">
                    {page > 0 ? <button className="sar-release-back" onClick={() => turn(page - 1)} aria-label={t('auto_b41561d8')}><ArrowLeft size={18}/></button> : null}
                    <button className="sar-release-guide" onClick={() => { seen(); trackEvent('查看更新说明', { 版本: SAR_CHANGELOG }); onGuide(); }}>{t('auto_b778140f')}</button>
                    <button className="sar-release-next" onClick={() => {
                        if (page < 2) turn(page + 1);
                        else { seen(); trackEvent('点立刻体验', { 版本: SAR_CHANGELOG }); onVisit(); }
                    }}>{page < 2 ? t('auto_67a246a3') : t('auto_d77bc2eb')}<ArrowRight size={18}/></button>
                </div>
            </footer>
        </section>
    </div>;
}
