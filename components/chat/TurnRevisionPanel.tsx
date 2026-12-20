import HtmlCard from './HtmlCard';
import { customAppCardImageUrls } from '../../utils/htmlCardDocument';
import { renderContent } from './renderChatText';
import type { Message } from '../../types';
import React, { useEffect, useRef, useState } from 'react';
import type { DraftBubble, RevisionMode, TurnPreview } from '../../utils/chatTurnRevision';
import { trackEvent } from '../../utils/analytics';
import { useBlobRefUrl } from '../../utils/blobRef';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

export interface TurnRevisionControls {
    roundRows?: Message[];
    canRevise: boolean;
    onPreview: (mode: RevisionMode, guidance: string, signal: AbortSignal, targetIds?: number[]) => Promise<TurnPreview>;
    onAccept: (preview: TurnPreview) => Promise<void>;
}

function BubbleContent({ row }: { row: DraftBubble }) {
  const { t } = useLanguage();
    const url = useBlobRefUrl(row.type === 'emoji' ? row.content : undefined);
    if (row.type === 'emoji') return <img src={url || undefined} alt={row.metadata?.stickerName || t('auto_54c08d6f')} className="h-16 w-16 object-contain" />;
    if (row.type === 'html_card' && row.metadata?.htmlSource) return <HtmlCard html={row.metadata.htmlSource} cspImageUrls={customAppCardImageUrls(row.metadata)}/>;
    const displayText = row.metadata?.sarModuleSurface?.surface || row.content;
    const [original, translation] = displayText.split(/\s*%%BILINGUAL%%\s*/);
    return <div className="whitespace-pre-wrap break-words rounded-xl bg-white/10 px-3 py-2">
        {row.replyTo && <small className="block opacity-65">{tx('回复 {name} · {content}', { name: row.replyTo.name, content: row.replyTo.content })}</small>}
        {renderContent(original.replace(/<语音[^>]*>([\s\S]*?)<\/语音>/g, '♫ $1').replace(/<字幕>([\s\S]*?)<\/字幕>/g, '\n$1'))}{translation && <span className="block mt-1 pt-1 border-t border-white/20 text-violet-200">{renderContent(translation)}</span>}
    </div>;
}

export function Bubble({ row }: { row: DraftBubble }) {
    return <li><BubbleContent row={row}/></li>;
}

export default function TurnRevisionPanel({ mode, roundRows = [], canRevise, onPreview, onAccept, onDone, setSaving }: TurnRevisionControls & {
    mode: RevisionMode; onDone: () => void; setSaving: (saving: boolean) => void;
}) {
  const { t } = useLanguage();
    const [targetIds, setTargetIds] = useState<number[]>([]);
    const [guidance, setGuidance] = useState('');
    const [preview, setPreview] = useState<TurnPreview>();
    const [busy, setBusy] = useState(false);
    const [notice, setNotice] = useState('');
    const running = useRef<AbortController | null>(null);
    const saving = useRef(false);
    useEffect(() => () => running.current?.abort(), []);
    const generate = async () => {
        if (running.current || !canRevise) return;
        const controller = new AbortController();
        running.current = controller;
        setBusy(true);
        setNotice('');
        try {
            const result = await onPreview(mode, guidance, controller.signal, targetIds.length ? targetIds : undefined);
            if (controller.signal.aborted) return;
            if (mode === 'format' && result.originals.every((row, i) => row === result.bubbles[i]) && result.originals.length === result.bubbles.length) {
                setNotice(t('auto_5b756775'));
            } else setPreview(result);
        } catch (error) {
            if (!controller.signal.aborted) {
                setNotice(error instanceof Error ? error.message : t('auto_13d7ce57'));
                trackEvent('对话校准预览失败');
            }
        } finally {
            if (!controller.signal.aborted) setBusy(false);
            running.current = null;
        }
    };
    const accept = async () => {
        if (!preview || saving.current) return;
        saving.current = true;
        setSaving(true);
        setBusy(true);
        try { await onAccept(preview); onDone(); }
        catch (error) { setNotice(error instanceof Error ? error.message : t('auto_a188333f')); trackEvent('对话校准采用失败'); }
        finally { saving.current = false; setSaving(false); setBusy(false); }
    };
    return <section className="mt-6 space-y-4 text-sm text-white/90">
        {preview ? <>
            <details className="rounded-xl border border-white/15 p-3"><summary>{tx('查看原版 · {length} 个气泡', { length: preview.originals.length })}</summary>
                <ul className="mt-2 space-y-2">{preview.originals.map(row => <Bubble key={row.id} row={row}/>)}</ul>
            </details>
            <h2 className="font-semibold">{t('auto_4fc1d10d')}</h2>
            {!preview.bubbles.length && <p>{t('auto_ba32882b')}</p>}
            <ul className="space-y-2">{preview.bubbles.map((row, i) => <Bubble key={i} row={row}/>)}</ul>
            <div className="flex gap-2">
                <button className="memory-action-quiet flex-1" disabled={busy} onClick={onDone}>{t('auto_1746fc06')}</button>
                <button className="memory-action-primary flex-1" disabled={busy || !canRevise} onClick={accept}>{busy ? t('auto_9ca32f98') : t('auto_15259ee9')}</button>
            </div>
            <button className="underline" disabled={busy} onClick={() => { setPreview(undefined); setNotice(''); }}>{t('auto_94700d70')}</button>
        </> : <>
            <div className="flex items-center justify-between gap-3">
                <h2 className="font-semibold">{t('auto_49515bd0')}</h2>
                {mode === 'reroll' && <button type="button" disabled={busy} aria-pressed={targetIds.length === 0}
                    className="rounded-full border border-white/20 px-3 py-1.5 text-xs aria-pressed:border-violet-200 aria-pressed:bg-violet-200/15"
                    onClick={() => setTargetIds([])}>{t('auto_633d0db1')}</button>}
            </div>
            {mode === 'reroll' && <p className="text-xs text-white/70">{t('auto_e41131bd')}</p>}
            <ul className="space-y-2">{roundRows.map((row, i) => {
                if (mode !== 'reroll' || !['text', 'html_card', 'emoji'].includes(row.type)) return <Bubble key={row.id} row={row}/>;
                const selected = targetIds.includes(row.id);
                return <li key={row.id} className={`relative rounded-xl border pr-9 transition-colors ${selected ? 'border-violet-200 bg-violet-300/20' : 'border-white/15 bg-white/5'}`}>
                    <div {...{ inert: '' }} className="pointer-events-none"><BubbleContent row={row}/></div>
                    <button type="button" aria-label={`选择第 ${i + 1} 个气泡：${row.metadata?.stickerName || row.content.slice(0, 60)}`} aria-pressed={selected} disabled={busy}
                        onClick={() => setTargetIds(ids => ids.includes(row.id) ? ids.filter(id => id !== row.id) : [...ids, row.id])} className="absolute inset-0 flex w-full items-center justify-end rounded-xl px-3 focus-visible:outline-violet-200">
                        <span aria-hidden="true" className={`grid h-5 w-5 place-items-center rounded-full border text-xs ${selected ? 'border-violet-200 bg-violet-200 text-violet-950' : 'border-white/40'}`}>{selected && '✓'}</span>
                    </button>
                </li>;
            })}</ul>
            <label className="block space-y-2"><span>{mode === 'format' ? t('auto_7c83e8d6') : targetIds.length === 0 ? t('auto_feaeda3c') : t('auto_95a951ca')}</span>
                <textarea className="w-full min-h-24 rounded-xl border border-white/20 bg-black/25 px-3 py-2 text-white placeholder:text-white/45" value={guidance} disabled={busy}
                    onChange={e => setGuidance(e.target.value)} placeholder={mode === 'format' ? t('auto_f6e034ea') : t('auto_6905b1d8')}/>
            </label>
            <p className="text-xs leading-relaxed text-white/65">{mode === 'format' ? t('auto_c718713b') : t('auto_bc5074e3')}</p>
            <button className="memory-action-primary disabled:opacity-50" disabled={busy || !canRevise} onClick={generate}>{busy ? t('auto_de01b360') : mode === 'format' ? t('auto_f03e311f') : targetIds.length === 0 ? t('auto_a73c38f8') : t('auto_2fbdd20f').split('{length}').join(String(targetIds.length))}</button>
        </>}
        {!canRevise && <p className="text-sm text-violet-200">{t('auto_08751e9e')}</p>}
        {notice && <p role="status" className="text-sm text-violet-200">{notice}</p>}
    </section>;
}
