import React, { useEffect, useId, useRef, useState } from 'react';
import { ArrowRight, X } from '@phosphor-icons/react';
import { useLocalBackHandler } from '../../hooks/useLocalBackHandler';
import { AMSG_RECENT_UPDATE_KEY, HELP_STICKERS_UPDATE_KEY, SULLY_SUPPORT_NOTICE_KEY } from '../../utils/novemberNotices';
import { SULLY_HELP_DESK_AVATAR } from '../../utils/sullyIdentity';
import { trackEvent } from '../../utils/analytics';
import { shouldOfferRelayNotice } from './RelayUpdatePopup';
import receiptCat from '../../assets/sully-support/receipts/cat.webp';
import silverHaloPreview from '../../assets/presets/silver-halo-preview.webp';
import './NovemberUpdatePopups.css';
import NovemberJournal from '../settings/receipts/NovemberJournal';
import { NovemberWorkStats } from './NovemberWorkStats';
import './SupportSafeDialog.css';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

type NoticeActions = { onDone: () => void; onVisit: () => void };

export function NovemberNotice({ noticeKey, title, eyebrow, visitLabel, children, additionalPages = [], onDone, onVisit, onRead = onDone, secondary, support = false }: NoticeActions & {
    noticeKey: string; title: string; eyebrow: string; visitLabel: string; children: React.ReactNode; support?: boolean;
    additionalPages?: { title: string; body: React.ReactNode }[];
    onRead?: () => void;
    secondary?: { label: string; action: () => void };
}) {
  const { t } = useLanguage();
    const dialog = useRef<HTMLDialogElement>(null);
    const finished = useRef(false);
    const titleId = useId();
    const [page, setPage] = useState(1);
    const pageCount = 1 + additionalPages.length;
    const currentPage = additionalPages[page - 2];
    const pageTitle = currentPage?.title ?? title;
    useEffect(() => {
        const node = dialog.current;
        node?.showModal();
        return () => node?.close();
    }, []);
    const finish = (action: () => void) => {
        if (finished.current) return;
        finished.current = true;
        try { localStorage.setItem(noticeKey, '1'); } catch { /* Storage failure must not trap the user. */ }
        action();
    };
    const back = () => {
        if (page > 1) setPage(page - 1);
        else finish(onDone);
        return true;
    };
    useLocalBackHandler(back, 100);
    return <dialog ref={dialog} className={`november-notice${support ? ' november-notice--support support-safe-dialog' : ''}`}
        aria-labelledby={titleId} onCancel={event => { event.preventDefault(); back(); }}>
        <div className="november-notice-layout">
            <header className="november-notice-heading">
                <p className="november-notice-eyebrow">{eyebrow}{pageCount > 1 && ` · ${page} / ${pageCount}`}</p>
                <h2 id={titleId} aria-live={pageCount > 1 ? 'polite' : undefined}>{pageTitle}</h2>
                <button type="button" className="november-notice-close" aria-label={t('auto_e68cf6d5').split('{pageTitle}').join(String(pageTitle))} onClick={() => finish(onDone)}><X size={20} /></button>
            </header>
            <div key={page} className="november-notice-body" tabIndex={0} aria-label={t('auto_9d55d5a7').split('{pageTitle}').join(String(pageTitle))}>{currentPage?.body ?? children}</div>
            <footer className="november-notice-actions">
                {pageCount > 1 ? <>
                    {page === 1
                        ? <button type="button" onClick={() => finish(onVisit)}>{visitLabel}</button>
                        : <button type="button" onClick={() => setPage(page - 1)}>{t('auto_b41561d8')}</button>}
                    {page < pageCount
                        ? <button type="button" className="november-notice-primary" onClick={() => setPage(page + 1)}>{t('auto_67a246a3')}<ArrowRight size={16} aria-hidden="true" /></button>
                        : <button type="button" className="november-notice-primary" onClick={() => finish(onRead)}>{t('auto_cb63c62e')}</button>}
                </> : <>
                    <button type="button" onClick={() => finish(secondary?.action ?? onDone)}>{secondary?.label ?? t('auto_cb63c62e')}</button>
                    <button type="button" className="november-notice-primary" onClick={() => finish(onVisit)}>{visitLabel}<ArrowRight size={16} aria-hidden="true" /></button>
                </>}
            </footer>
        </div>
    </dialog>;
}

export function HelpStickersUpdatePopup({ onDone, onVisit }: NoticeActions) {
  const { t } = useLanguage();
    const version = { 版本: 'changelog-2026-11-19-help-stickers' };
    const shown = useRef(false);
    useEffect(() => {
        if (shown.current) return;
        shown.current = true;
        trackEvent('弹出版本更新提醒', { 版本: 'changelog-2026-11-19-help-stickers' });
    }, []);
    return <NovemberNotice noticeKey={HELP_STICKERS_UPDATE_KEY} eyebrow={tx('11 月 19 日 · 小更新')}
        title={t('auto_6b8f90ac')} visitLabel={tx('问 Sully-11')}
        additionalPages={[{ title: tx('新内置白框「银晕」'), body: <section>
            <img className="november-silver-halo-preview" src={silverHaloPreview} width="585" height="1266" alt={t('auto_6afff3b1')} />
            <p>{t('auto_21009df1')}</p>
            <p>{t('auto_a9ffcc61')}</p>
        </section> }, { title: tx('点头像，看角色心声'), body: <section>
            <p>{t('auto_acc99d56')}<strong>{t('auto_f9ae880a')}</strong>{t('auto_00e7a014')}<strong>{t('auto_c9ec39e8')}</strong>。</p>
            <p>{t('auto_01369023')}</p>
            <p>{t('auto_75bbb9ae')}</p>
        </section> }]}
        onRead={() => { trackEvent('查看更新说明', version); onDone(); }}
        onDone={() => { trackEvent('跳过本次更新说明', version); onDone(); }}
        onVisit={() => { trackEvent('点立刻体验', version); onVisit(); }}>
        <section>
            <img className="november-help-avatar" src={SULLY_HELP_DESK_AVATAR} width="60" height="60" alt="" />
            <h3>{t('auto_7610b517')}</h3>
            <p>{t('auto_242cfdf6')}</p>
        </section>
        <section>
            <h3>{t('auto_e1f2c0d7')}</h3>
            <p>{t('auto_69948be4')}</p>
            <p>{t('auto_afd3c864')}</p>
        </section>
    </NovemberNotice>;
}

export function AmsgRecentUpdatePopup(props: NoticeActions) {
  const { t } = useLanguage();
    const showRelay = typeof location === 'undefined' || shouldOfferRelayNotice(location.href);
    return <NovemberNotice {...props} noticeKey={AMSG_RECENT_UPDATE_KEY} eyebrow={tx('SULLYOS · 近期更新')} title={t('auto_dc179065')} visitLabel={tx('去主动消息设置')}>
        <section>
            <h3>{t('auto_42d57e26')}</h3>
            <p>{t('auto_0303c337')}</p>
            <div className="november-notice-date-bar" aria-label={t('auto_5daf8546')}><span aria-hidden="true">♡</span>{' '}{t('auto_6c7e474a')}{' '}<ArrowRight size={14} aria-hidden="true" /></div>
            <p className="november-notice-hint">{t('auto_d6731671')}</p>
        </section>
        <section>
            <h3>{t('auto_665f45c3')}</h3>
            <p>{t('auto_b25fbbc0')}</p>
            <ul>
                <li>{t('auto_a9dc02cf')}<strong>{t('auto_50b6402e')}</strong>{t('auto_fffda48b')}{' '}<strong>{t('auto_78b96c46')}</strong>{t('auto_7f8ad408')}</li>
                <li>{t('auto_f8ee4d00')}</li>
                <li>{t('auto_a9e26146')}</li>
            </ul>
            <aside className="november-notice-worker"><strong>{t('auto_6a93a337')}</strong><p>{t('auto_cc4c78c2')}</p></aside>
        </section>
        <section>
            <h3>{t('auto_0030423b')}</h3>
            <p>{t('auto_0a2bb46b')}</p>
        </section>
        {showRelay && <section>
            <h3>{t('auto_576453dd')}</h3>
            <p>{t('auto_529d36b8')}</p>
            <p className="november-notice-hint">{t('auto_f7eedbba')}</p>
        </section>}
    </NovemberNotice>;
}

export function SullySupportNotice({ onDone, onVisit, onDonate }: NoticeActions & { onDonate: () => void }) {
  const { t } = useLanguage();
    const shown = useRef(false);
    useEffect(() => {
        if (!shown.current) trackEvent('打赏报告提醒', { 操作: '展示' });
        shown.current = true;
    }, []);
    return <NovemberNotice support noticeKey={SULLY_SUPPORT_NOTICE_KEY} eyebrow="SULLYOS / NOV. 2026"
        title={t('auto_0a15531d')} visitLabel={tx('查看感谢名单')}
        onDone={() => { trackEvent('打赏报告提醒', { 操作: '关闭' }); onDone(); }}
        onVisit={() => { trackEvent('打赏报告提醒', { 操作: '查看名单' }); onVisit(); }}
        secondary={{ label: tx('我要打赏'), action: () => { trackEvent('打赏报告提醒', { 操作: '我要打赏' }); onDonate(); } }}>
        <div className="november-receipt-art"><div><i>Feeding Receipt</i><p>{t('auto_5fd4d4c2')}</p></div><img src={receiptCat} alt={t('auto_d69e6cf4')} /></div>
        <NovemberWorkStats />
        <NovemberJournal />
        <p>{t('auto_582eee2f')}</p>
    </NovemberNotice>;
}
