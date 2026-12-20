import { SULLY_SUPPORT_NOTICE_KEY } from '../../utils/novemberNotices';
import { SullySupportNotice } from '../os/NovemberUpdatePopups';
import SupportReport from './receipts/SupportReport';
import type { FigureOwners } from './receipts/ReceiptDialog';
import { trackEvent } from '../../utils/analytics';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocalBackHandler } from '../../hooks/useLocalBackHandler';
import { fetchBlobForShare, shareOrDownloadBlob } from '../../utils/shareExport';
import { SupportIcon } from './SullySupportEntry';
import standing from '../../assets/sully-support/sully-standing.webp';
import phone from '../../assets/sully-support/sully-phone.webp';
import wechatCode from '../../assets/sully-support/wechat-sully-code.png';
import wechatCard from '../../assets/sully-support/wechat-support-card.png';
import wechatOriginal from '../../assets/sully-support/wechat-original.png';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

const data = {
    label: tx('微信赞赏'), image: wechatCode, card: wechatCard, original: wechatOriginal, size: 550,
    alt: '微信赞赏码，中央为 Sully 头像', caption: tx('微信赞赏 · 单次上限 ¥200'), filename: 'Sully-微信投喂小票.png',
    help: '微信扫一扫 → 从相册选择 → 填写金额与署名', fallback: '识别不顺利？打开原始赞赏码',
} as const;
const menu = [
    ['🐟', '2.33', '一口小鱼干', '猫猫探头：这口归我了！'],
    ['🍪', '6.66', '工位加餐包', '给条和 TO 的灵感垫垫肚子。'],
    ['🥫', '18.80', '灵感猫罐头', '开罐声一响，新点子探出头。'],
    ['🎧', '18.88', '八号工位夜宵', 'Sully-08：陪聊小猫申请加餐。'],
    ['💭', '23.33', '咕噜咕噜快乐包', '猫猫笑出 233，Bug 先靠边站。'],
    ['🏰', '66.66', '豪华猫爬架', '站高一点，看看下一个新功能。'],
    ['🌌', '88.88', '银河猫粮储备', '猫粮常满，灵感常亮，大家常来。'],
] as const;
const petMessages = ['摸摸收到。今天也要好好照顾自己。', '嗯，再陪你待一会儿。', '你愿意来，我就已经很开心了。'];

export default function SullySupportPage({ onClose, initialReport = false, initialPayment = false, ...owners }: FigureOwners & { onClose: () => void; initialReport?: boolean; initialPayment?: boolean }) {
  const { t } = useLanguage();
    const [report, setReport] = useState(initialReport);
    const [notice, setNotice] = useState(() => {
        try { return !initialReport && !initialPayment && !localStorage.getItem(SULLY_SUPPORT_NOTICE_KEY); } catch { return false; }
    });
    const reportButton = useRef<HTMLButtonElement>(null);
    const counted = useRef(false);
    useEffect(() => {
        if (initialPayment) document.getElementById('sully-payment-panel')?.scrollIntoView({ block: 'start' });
        if (initialReport && !counted.current) trackEvent('查看打赏感谢名单');
        counted.current = true;
    }, []);
    function openReport() {
        setNotice(false); setReport(true); trackEvent('查看打赏感谢名单');
    }
    const [originalOpen, setOriginalOpen] = useState(false);
    const [saving, setSaving] = useState(false);
    const [status, setStatus] = useState('');
    const [pets, setPets] = useState(0);
    const [prepareAttempt, setPrepareAttempt] = useState(0);
    const [prepared, setPrepared] = useState<{ source: string; blob?: Blob } | null>(null);
    const imageCache = useRef(new Map<string, Blob>());
    const backRef = useRef<HTMLButtonElement>(null);
    const originalBackRef = useRef<HTMLButtonElement>(null);
    const originalTriggerRef = useRef<HTMLButtonElement>(null);
    const saveInFlight = useRef(false);
    const request = useRef(0);
    const wasOriginalOpen = useRef(false);
    const imageSource = originalOpen ? data.original : data.card;
    const preparedImage = prepared?.source === imageSource ? prepared : null;
    const preparing = !preparedImage;
    const prepareFailed = Boolean(preparedImage && !preparedImage.blob);

    // Prepare before the tap, just like Chibi's synchronous export bridge. Awaiting
    // a fetch in the click handler can lose the gesture required by mobile Web Share.
    useEffect(() => {
        let cancelled = false;
        const cached = imageCache.current.get(imageSource);
        if (cached) {
            setPrepared({ source: imageSource, blob: cached });
            return;
        }
        fetchBlobForShare(imageSource, 'image/png').then(blob => {
            if (cancelled) return;
            imageCache.current.set(imageSource, blob);
            setPrepared({ source: imageSource, blob });
        }).catch(() => {
            if (!cancelled) setPrepared({ source: imageSource });
        });
        return () => { cancelled = true; };
    }, [imageSource, prepareAttempt]);

    useLayoutEffect(() => { backRef.current?.focus({ preventScroll: true }); }, []);
    useLayoutEffect(() => {
        if (originalOpen) originalBackRef.current?.focus({ preventScroll: true });
        else if (wasOriginalOpen.current) originalTriggerRef.current?.focus({ preventScroll: true });
        wasOriginalOpen.current = originalOpen;
    }, [originalOpen]);
    useEffect(() => () => { request.current += 1; }, []);
    useLocalBackHandler(() => { setOriginalOpen(false); return true; }, 40, originalOpen);

    async function saveImage(original = false) {
        if (saveInFlight.current) return;
        if (!preparedImage?.blob) {
            setPrepared(null);
            setPrepareAttempt(value => value + 1);
            return;
        }
        saveInFlight.current = true;
        setSaving(true);
        setStatus('');
        const generation = ++request.current;
        try {
            const result = await shareOrDownloadBlob({ blob: preparedImage.blob,
                fileName: original ? `Sully-${data.label}-原始码.png` : data.filename,
                shareTitle: `打赏 Sully · ${data.label}` });
            if (result === 'downloaded' || result === 'shared') {
                trackEvent('保存赞赏图片', { 图片: original ? '原始码' : '投喂小票', 方式: result === 'shared' ? '系统分享' : '浏览器下载' });
            }
            if (generation === request.current) {
                setStatus(result === 'downloaded' ? t('auto_d19bbc1c')
                    : result === 'shared' ? t('auto_6038ef20') : '');
            }
        } catch {
            if (generation === request.current) setStatus(t('auto_a727a6a3'));
        } finally {
            saveInFlight.current = false;
            setSaving(false);
        }
    }

    return <section className="sully-support support-page" aria-label={t('auto_9bde8f50')} onKeyDown={event => {
        if (event.key !== 'Escape' || report || notice) return;
        event.preventDefault(); event.stopPropagation();
        if (originalOpen) setOriginalOpen(false); else onClose();
    }}>
        <div className="support-page-body" {...(originalOpen || report || notice ? { inert: '' } : {})} aria-hidden={originalOpen || report || notice || undefined}>
            <header className="support-header"><button ref={backRef} className="header-back" type="button" onClick={onClose} aria-label={t('auto_f3b15420')}><SupportIcon name="back" /></button><h1>{t('auto_9bde8f50')}</h1><span /></header>
            <div className="support-scroll"><div className="support-content">
                <section className="support-hero" aria-labelledby="sully-support-title">
                    <div className="hero-copy"><div className="sully-wordmark">Sully<span className="star" aria-hidden="true" /></div><h2 id="sully-support-title">{t('auto_d1535fb6')}<br /><span>{t('auto_0d5dc937')}</span></h2><p className="hero-quote">{t('auto_1ee556b4')}</p></div>
                    <div key={pets} className={`hero-art${pets ? ' is-petted' : ''}`}><span className="blue-disc" aria-hidden="true" /><span className="star hero-star-one" aria-hidden="true" /><span className="hero-star-two" aria-hidden="true">✦</span><span className="hero-heart" aria-hidden="true">♡</span><div className="charm"><span className="charm-loop" aria-hidden="true" /><img className="charm-character" src={standing} alt={t('auto_ccde919b')} width="512" height="765" /></div></div>
                </section>
                <button ref={reportButton} type="button" className="feeding-invite" onClick={openReport}><span><i>Feeding Archive</i><strong>{t('auto_d5cf8189')}</strong></span><SupportIcon name="arrow" /></button>
                <section className="team-note funding-note" aria-label={t('auto_cb13e395')}>
                    <p>{t('auto_19816004')}<strong>{t('auto_ee372377')}</strong>。</p>
                    <p>{t('auto_c9582aeb')}</p>
                    <p><strong>{t('auto_8307f1a0')}</strong>{t('auto_7bd8e893')}</p>
                    <p className="team-thanks">{t('auto_62791585')}</p>
                    <p className="team-signature">—— 条 &amp; TO 敬上 <SupportIcon name="heart" /></p>
                </section>
                <details className="snack-menu" onToggle={e => { if (e.currentTarget.open) trackEvent('展开投喂参考菜单'); }}>
                    <summary><span><strong>{t('auto_5546b48c')}</strong><small>{t('auto_4c4dc4d1')}</small></span><span className="menu-toggle" aria-hidden="true">＋</span></summary>
                    <ol className="menu-items">{menu.map(([emoji, price, title, description]) => <li key={price}><span className="menu-emoji" aria-hidden="true">{emoji}</span><div><strong>{title}</strong><p>{description}</p></div><span className="menu-price"><small>¥</small>{price}</span></li>)}</ol>
                    <p className="menu-footnote">{t('auto_6d6719b5')}<br />{t('auto_49d58e7e')}</p>
                </details>
                <aside className="signature-note"><span className="signature-pin" aria-hidden="true">✎</span><div><h3>{t('auto_9a57f8c8')}</h3><p>{t('auto_3eae011c')}<strong>{t('auto_419f7499')}</strong>{t('auto_d20386c2')}<strong>{t('auto_4b4ee01d')}</strong>。</p><p className="mystery-name">{t('auto_f4c72dbf')}</p></div></aside>
                <h3 className="payment-heading" id="sully-payment-title">{t('auto_48889d53')}</h3>
                <section id="sully-payment-panel" aria-labelledby="sully-payment-title">
                    <div className="ticket"><div className="ticket-top">A LITTLE LOVE, A BIG THANK YOU</div><div className="ticket-main"><div className="qr-crop"><img src={data.image} alt={data.alt} width={data.size} height={data.size} /></div><p className="code-caption">{data.caption}</p></div><div className="ticket-footer"><span>{t('auto_602a9930')}</span><span className="footer-scribble" aria-hidden="true" /></div><img className="ticket-sticker" src={phone} alt="" width="256" height="270" /></div>
                    <button className="save-button" type="button" onClick={() => void saveImage()} disabled={saving || preparing}><SupportIcon name="download" /><span>{saving ? t('auto_c8ec9b49') : preparing ? t('auto_e0d9d0ef') : prepareFailed ? t('auto_a4108ad4') : t('auto_5c8b4d47')}</span></button>
                    <p className="save-help">{data.help}</p>
                    <button ref={originalTriggerRef} className="original-link" type="button" onClick={() => { trackEvent('查看原始赞赏码'); setStatus(''); setOriginalOpen(true); }}>{data.fallback} <span aria-hidden="true">↗</span></button>
                    <p className="download-status" role="status">{status || (prepareFailed ? t('auto_e5973385') : '')}</p>
                </section>
                <div className="gentle-footer"><p>{t('auto_52e5c46c')}</p><button type="button" className="pet-button" onClick={() => { if (!pets) trackEvent('在打赏页摸摸 Sully'); setPets(value => value + 1); }}>{t('auto_d23b1de2')}{' '}<SupportIcon name="heart" /></button><p className="pet-response" aria-live="polite">{pets ? petMessages[(pets - 1) % petMessages.length] : ''}</p></div>
            </div></div>
        </div>
        {report && <SupportReport {...owners} onClose={() => { setReport(false); requestAnimationFrame(() => reportButton.current?.focus()); }} />}
        {notice && <SullySupportNotice onVisit={openReport} onDone={() => setNotice(false)} onDonate={() => {
            setNotice(false); requestAnimationFrame(() => document.getElementById('sully-payment-panel')?.scrollIntoView({ block: 'start' }));
        }} />}
        {originalOpen && <section className="original-page" aria-label={t('auto_97cf35d6').split('{label}').join(String(data.label))}>
            <header className="support-header"><button ref={originalBackRef} className="header-back" type="button" aria-label={t('auto_3e4754a8')} onClick={() => setOriginalOpen(false)}><SupportIcon name="back" /></button><h1>{tx('{label}原始码', { label: data.label })}</h1><span /></header>
            <div className="support-scroll original-content"><img src={data.original} alt={t('auto_e54624dd').split('{label}').join(String(data.label))} /><p>{t('auto_b97a9e70')}</p><button className="save-button" type="button" disabled={saving || preparing} onClick={() => void saveImage(true)}>{saving ? t('auto_c8ec9b49') : preparing ? t('auto_e0d9d0ef') : prepareFailed ? t('auto_a4108ad4') : t('auto_2aa313a8')}</button><p className="download-status" role="status">{status || (prepareFailed ? t('auto_912e6e63') : '')}</p></div>
        </section>}
    </section>;
}
