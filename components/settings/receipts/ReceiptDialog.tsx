import React, { useEffect, useRef, useState } from 'react';
import { useLocalBackHandler } from '../../../hooks/useLocalBackHandler';
import { trackEvent } from '../../../utils/analytics';
import { shareOrDownloadBlob } from '../../../utils/shareExport';
import TokenImg from '../../os/TokenImg';
import '../../os/SupportSafeDialog.css';
import { ReceiptPaper, paperLabels, type PaperTone } from './ReceiptPaper';
import { ReceiptCastEditor, type FigureOwners, type CastMember, type CastStep } from './ReceiptCastEditor';
import { useLanguage } from '../../../context/LanguageContext';
import { tx } from '../../../context/LanguageContext';
export type { FigureOwners } from './ReceiptCastEditor';

export function ReceiptDialog({ name, memo, onClose, ...owners }: FigureOwners & {
    name: string; memo: string; onClose: () => void;
}) {
  const { t } = useLanguage();
    const dialog = useRef<HTMLDialogElement>(null);
    const print = useRef<HTMLDivElement>(null);
    const title = useRef<HTMLHeadingElement>(null);
    const [cast, setCast] = useState<CastMember[]>([]);
    const [step, setStep] = useState<'view' | 'text' | CastStep>('view');
    const [tone, setTone] = useState<PaperTone>('dark');
    const [sponsor, setSponsor] = useState(name);
    const [note, setNote] = useState(memo);
    const [draftName, setDraftName] = useState(name);
    const [draftMemo, setDraftMemo] = useState(memo);
    const [image, setImage] = useState<Blob | null>(null);
    const [busy, setBusy] = useState(false);
    const [status, setStatus] = useState('');
    const live = useRef(false);
    const working = useRef(false);
    useEffect(() => {
        live.current = true;
        const node = dialog.current;
        node?.showModal();
        return () => { live.current = false; node?.close(); };
    }, []);
    useEffect(() => {
        title.current?.focus({ preventScroll: true });
    }, [step]);
    function back() {
        if (step === 'view') onClose();
        else if (step === 'creator') setStep('looks');
        else if (step === 'looks') setStep('members');
        else setStep('view');
        return true;
    }
    useLocalBackHandler(back, 80);

    function invalidateImage() { setImage(null); setStatus(''); }
    async function makeImage() {
        if (!print.current || working.current) return;
        working.current = true; setBusy(true); setStatus('');
        try {
            const target = print.current;
            const { default: capture } = await import('html2canvas');
            await Promise.all(Array.from(target.querySelectorAll('img'), img => img.decode()));
            if (!live.current) return;
            const canvas = await capture(target, { backgroundColor: null, scale: 3, logging: false, useCORS: true,
                onclone: doc => { doc.querySelectorAll<HTMLDialogElement>('dialog[open]').forEach(el => { el.style.overflow = 'visible'; }); } });
            const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
            if (!blob) throw new Error();
            if (live.current) { setImage(blob); trackEvent('制作投喂小票', { 结果: '生成成功' }); }
        } catch {
            if (live.current) { setStatus(t('auto_dd46237c')); trackEvent('制作投喂小票', { 结果: '失败', 原因: '图片生成' }); }
        } finally {
            working.current = false;
            if (live.current) setBusy(false);
        }
    }
    async function save() {
        if (!image || working.current) return;
        working.current = true; setBusy(true); setStatus('');
        try {
            const result = await shareOrDownloadBlob({ blob: image, fileName: 'SullyOS-11月投喂纪念小票.png', shareTitle: '我的 SullyOS 投喂小票' });
            trackEvent('制作投喂小票', { 结果: result === 'shared' ? '系统分享' : result === 'downloaded' ? '浏览器下载' : '取消分享' });
            if (live.current) setStatus(result === 'downloaded' ? t('auto_c5605c9f') : result === 'shared' ? t('auto_4bd2129b') : '');
        } catch {
            if (live.current) setStatus(t('auto_b4bdcb3f'));
            trackEvent('制作投喂小票', { 结果: '失败', 原因: '保存图片' });
        } finally {
            working.current = false; if (live.current) setBusy(false);
        }
    }
    return <dialog ref={dialog} className="feeding-dialog support-safe-dialog" aria-labelledby="feeding-dialog-title"
        onCancel={e => { e.preventDefault(); back(); }} onKeyDown={e => e.stopPropagation()}>
        <header><h2 ref={title} tabIndex={-1} id="feeding-dialog-title">{{ view:'你的投喂小票', text:tx('编辑小票文字'), members:'选择合影成员', looks:'选择合影形象', creator:'捏个合影形象' }[step]}</h2>
            <button type="button" onClick={back}>{step === 'view' ? t('auto_6c14bd7f') : t('back')}</button></header>
        {step === 'view' ? <>
            <div className="feeding-dialog-scroll">
                <div className="receipt-tones" role="group" aria-label={t('auto_adf963be')}>{(Object.keys(paperLabels) as PaperTone[]).map(t =>
                    <button key={t} type="button" aria-label={paperLabels[t]} aria-pressed={tone === t} disabled={busy} onClick={() => { setTone(t); invalidateImage(); }}>
                        <span data-swatch={t} aria-hidden="true" />{paperLabels[t].replace('热敏纸','')}</button>)}</div>
                <div className="feeding-stage"><div className="receipt-print" ref={print}>
                    <ReceiptPaper name={sponsor} memo={note} tone={tone} edited={sponsor !== name || note !== memo} caption={cast.map(p => p.name).join(' × ')}>
                        {cast.length ? <div className="feeding-figures" data-count={cast.length}>{cast.map(p =>
                            <span key={p.id}><TokenImg value={p.look.src} alt={p.name} /></span>)}</div>
                            : <button type="button" className="receipt-photo-add" onClick={() => setStep('members')}>{t('auto_bd68b5f1')}</button>}
                    </ReceiptPaper>
                </div></div>
            </div>
            <footer>{status && <p role="status">{status}</p>}
                <button disabled={busy} onClick={() => { setDraftName(sponsor); setDraftMemo(note); setStep('text'); }}>{t('auto_6528fc46')}</button>
                <button disabled={busy} onClick={() => setStep('members')}>{cast.length ? '合影成员 · '+cast.length : t('auto_a02d1c92')}</button>
                <button className="feeding-primary" disabled={busy || !cast.length} onClick={image ? save : makeImage}>
                    {busy ? t('auto_1cac8ac7') : image ? t('auto_90de3b45') : t('auto_cdf34e47')}</button>
            </footer>
        </> : step === 'text' ? <>
            <div className="feeding-dialog-scroll receipt-editor"><p>{t('auto_33fa2d4a')}</p>
                <label>{t('auto_1d82570a')}<input value={draftName} onChange={e => setDraftName(e.target.value)} /></label>
                <label>{t('auto_f1e0da26')}<textarea aria-label={t('auto_f1e0da26')} rows={4} value={draftMemo} onChange={e => setDraftMemo(e.target.value)} placeholder={t('auto_3bb2bbb8')} /></label>
            </div><footer><button className="feeding-primary" disabled={!draftName.trim()} onClick={() => {
                setSponsor(draftName.trim()); setNote(draftMemo); invalidateImage(); setStep('view');
            }}>{t('auto_e97fe949')}</button></footer>
        </> : <ReceiptCastEditor owners={owners} cast={cast} step={step} setStep={setStep} onApply={next => {
            setCast(next); invalidateImage(); setStep('view');
        }} />}
    </dialog>;
}
