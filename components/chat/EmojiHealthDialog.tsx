import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Emoji } from '../../types';
import { scanEmojiLibrary, type EmojiScan } from '../../utils/emojiHealth';
import Modal from '../os/Modal';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

type Props = {
    emojis: Emoji[];
    onClose: () => void;
    onRemove: (items: Emoji[]) => Promise<number>;
    onRefreshed: () => void;
};

export default function EmojiHealthDialog({ emojis, onClose, onRemove, onRefreshed }: Props) {
  const { t } = useLanguage();
    const [progress, setProgress] = useState(0);
    const [report, setReport] = useState<EmojiScan>();
    const [confirming, setConfirming] = useState(false);
    const [removing, setRemoving] = useState(false);
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');
    useEffect(() => {
        const controller = new AbortController();
        scanEmojiLibrary(emojis, controller.signal, setProgress).then(result => {
            if (!controller.signal.aborted) {
                setReport(result);
                onRefreshed();
            }
        });
        return () => controller.abort();
    }, [emojis, onRefreshed]);
    const problemCount = report ? report.missing.length + report.unavailable.length : 0;
    const remove = async () => {
        if (!report || !problemCount || removing) return;
        setRemoving(true);
        setError('');
        try {
            const checked = await scanEmojiLibrary([...report.missing, ...report.unavailable], new AbortController().signal, () => {});
            const failed = [...checked.missing, ...checked.unavailable];
            const count = failed.length ? await onRemove(failed) : 0;
            setReport({ usable: report.usable.concat(checked.usable), unknown: report.unknown.concat(checked.unknown), missing: [], unavailable: [] });
            setMessage(`已从表情库清除 ${count} 张。` + (count < problemCount ? `其余 ${problemCount - count} 张已跳过。` : ''));
            setConfirming(false);
            onRefreshed();
        } catch { setError(t('auto_35e4c90e')); }
        finally { setRemoving(false); }
    };
    const close = () => { if (!removing) onClose(); };
    const secondary = 'flex-1 rounded-2xl bg-slate-100 py-3 text-sm font-medium text-slate-600';
    const footer = <>
        <button className={secondary} disabled={removing} onClick={confirming ? () => setConfirming(false) : close}>{confirming ? t('back') : report ? t('auto_33246f6a') : t('auto_3c16b653')}</button>
        {problemCount > 0 && <button className="flex-1 rounded-2xl bg-red-50 py-3 text-sm font-semibold text-red-600 disabled:opacity-50" disabled={removing}
            onClick={confirming ? remove : () => setConfirming(true)}>{removing ? t('auto_764e1383') : confirming ? t('auto_9d511c53').split('{problemCount}').join(String(problemCount)) : t('auto_5b4146ca').split('{problemCount}').join(String(problemCount))}</button>}
    </>;
    return createPortal(<Modal isOpen title={t('auto_9d41bae2')} onClose={close} footer={footer}>
        <div className="space-y-3 text-sm leading-relaxed text-slate-600">
            <p>{t('auto_315acc6d')}</p>
            {!report ? <div role="status">{tx('正在检查 {progress} / {length} 张…', { progress, length: emojis.length })}</div> : <>
                <p role="status">{message || t('auto_dd1e0762').split('{length}').join(String(report.usable.length)).split('{problemCount}').join(String(problemCount)).split('{length2}').join(String(report.unknown.length))}</p>
                {!!report.missing.length && <details open>
                    <summary className="font-medium text-slate-800">{tx('确认失效（{length}）', { length: report.missing.length })}</summary>
                    <p className="mt-1 break-words">{report.missing.map(e => e.name).join('、')}</p>
                </details>}
                {!!report.unavailable.length && <details open>
                    <summary className="font-medium text-slate-800">{tx('当前无法显示（{length}）', { length: report.unavailable.length })}</summary>
                    <p className="mt-1 break-words">{report.unavailable.map(e => e.name).join('、')}</p>
                    <p className="mt-1 text-xs">{t('auto_4ea1127c')}</p>
                </details>}
                {!!report.unknown.length && <details>
                    <summary className="font-medium text-slate-800">{tx('待重试（{length}）', { length: report.unknown.length })}</summary>
                    <p className="mt-1 break-words">{report.unknown.map(e => e.name).join('、')}</p>
                    <p className="mt-1 text-xs">{t('auto_41508b11')}</p>
                </details>}
                {!!report.usable.length && <details>
                    <summary className="font-medium text-slate-800">{tx('可用（{length}）', { length: report.usable.length })}</summary>
                    <p className="mt-1 break-words">{report.usable.map(e => e.name).join('、')}</p>
                </details>}
                {confirming && <p className="text-red-600">{tx('将复查这 {problemCount} 张表情，从当前用户的表情库移除仍然打不开的条目。', { problemCount })}</p>}
                {error && <p role="alert" className="text-red-600">{error}</p>}
            </>}
        </div>
    </Modal>, document.body);
}
