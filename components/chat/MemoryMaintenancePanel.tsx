import React, { useState } from 'react';
import type { APIConfig, CharacterProfile } from '../../types';
import Switch from '../os/Switch';
import type { MemoryPalaceGlobalConfig } from '../../context/OSContext';
import { processNewMessagesWithAutoArchive } from '../../utils/memoryPalace/autoArchive';
import { EventBoxDB } from '../../utils/memoryPalace/db';
import { hasRunnableMemoryPalaceLlm, resolveMemoryPalaceLlm } from '../../utils/memoryPalace/pipeline';
import { EVENT_BOX_COMPRESSION_THRESHOLD } from '../../utils/memoryPalace/types';
import { maybeCompressEventBoxes } from '../../utils/memoryPalace/eventBoxCompression';
import { consolidateAllPlates } from '../../utils/memoryPalace/roomPlates';
import { useLanguage } from '../../context/LanguageContext';

const running = new Set<string>();
const labels = ['提取记忆', '压缩事件盒', '整理门牌', '本轮完成'];
function readStep(id: string): number {
    try { return Math.max(0, Math.min(3, Number(localStorage.getItem('mp_manualStep_' + id)) || 0)); } catch { return 0; }
}
export default function MemoryMaintenancePanel({ config, update, char, userName, apiConfig }: {
    config: MemoryPalaceGlobalConfig; update: (patch: Partial<MemoryPalaceGlobalConfig>) => void;
    char?: CharacterProfile | null; userName: string; apiConfig?: Partial<APIConfig> | null;
}) {
  const { t } = useLanguage();
    const [open, setOpen] = useState(false);
    const [step, setStep] = useState(() => readStep(char?.id || ''));
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');
    const advance = (next: number) => { localStorage.setItem('mp_manualStep_' + char!.id, String(next)); setStep(next); };
    const run = async () => {
        if (!char || running.has(char.id) || !config.manualMaintenance) return;
        if (!char.memoryPalaceEnabled) { setMessage(t('auto_1b86afe2')); return; }
        const resolvedLlm = resolveMemoryPalaceLlm(config.lightLLM, apiConfig);
        const llm = { ...resolvedLlm, deferPlateMaintenance: true };
        const emb = config.embedding;
        if (!hasRunnableMemoryPalaceLlm(resolvedLlm)) { setMessage(t('auto_a6e74ccb')); return; }
        if (!emb?.baseUrl || !emb?.apiKey) { setMessage(t('auto_65f218a8')); return; }
        running.add(char.id); setBusy(true); setMessage(t('auto_855ec8eb'));
        try {
            if (step === 0) {
                const result = await processNewMessagesWithAutoArchive([], char.id, char.name, emb, llm, userName, false, setMessage, { manualMaintenanceStep: true, requireAllBatches: true });
                if (!result || result.batches.some(batch => !batch.ok)) throw new Error('提取未完成，请稍后重试；原文仍保留。');
                if (result.skipReason === 'lock') throw new Error('已有提取任务运行，请稍后再试。');
                setMessage(result.skipReason ? t('auto_e0df7c24') : result.stored ? t('auto_0c79bbcf') : t('auto_034cfeb4'));
                advance(1);
            } else if (step === 1) {
                const boxes = await EventBoxDB.getByCharId(char.id);
                const eligible = boxes.filter(box => box.liveMemoryIds.length >= EVENT_BOX_COMPRESSION_THRESHOLD);
                if (!eligible.length) { advance(2); setMessage(t('auto_d1466a4e')); }
                else {
                    const result = await maybeCompressEventBoxes([eligible[0].id], llm, emb, char.name, userName);
                    if (!result.compressed) throw new Error('该事件盒未完成压缩，请稍后重试；不会自动跳到门牌。');
                    const remaining = (await EventBoxDB.getByCharId(char.id)).filter(box => box.liveMemoryIds.length >= EVENT_BOX_COMPRESSION_THRESHOLD).length;
                    if (!remaining) advance(2);
                    setMessage('已压缩 1 个事件盒。' + (remaining ? '还有 ' + remaining + ' 个，点击下一步继续压缩。' : '下一步整理门牌。'));
                }
            } else if (step === 2) {
                const result = await consolidateAllPlates(char.id, char.name, userName, llm);
                advance(3); setMessage('本轮完成，更新了 ' + result.updated.length + ' 块门牌。');
            }
        } catch (error: any) { setMessage(error?.message || t('auto_c5054c7f')); }
        finally { running.delete(char.id); setBusy(false); }
    };
    return <details style={{ marginTop: 24, fontSize: 12, color: '#64748b' }}>
        <summary style={{ cursor: 'pointer' }}>{t('auto_6155a75b')}</summary>
        <div style={{ padding: 12, background: '#f8fafc', borderRadius: 12, marginTop: 8 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Switch size="sm" checked={config.manualMaintenance === true} disabled={busy}
                onChange={next => update({ manualMaintenance: next })} />{t('auto_2e77f68b')}</label>
            <p>{t('auto_02098145')}</p>
            <label>{t('auto_c88731d2')}{' '}<input type="number" min={1} max={3600} value={config.maintenanceIntervalSeconds || 60} disabled={busy}
                onChange={event => update({ maintenanceIntervalSeconds: Math.max(1, Math.min(3600, Number(event.target.value) || 60)) })}
                style={{ width: 70, color: '#1e293b', background: 'white', border: '1px solid #cbd5e1' }} /></label>
            <p>{t('auto_dbd38acb')}</p>
            {char && config.manualMaintenance && <button onClick={() => { setStep(readStep(char.id)); setOpen(true); }} style={{ padding: '8px 14px', color: '#fff', background: '#64748b', borderRadius: 8 }}>{t('auto_470db44f')}</button>}
        </div>
        {open && char && <div role="dialog" aria-modal="true" aria-label={t('auto_7af2c169')} style={{ position: 'fixed', inset: 0, zIndex: 200, background: '#0008', display: 'grid', placeItems: 'center', padding: 24 }}>
            <div style={{ background: 'white', color: '#334155', padding: 24, borderRadius: 20, maxWidth: 360, width: '100%' }}>
                <h3>{char.name} · {labels[step]}</h3>
                <p>{t('auto_9cdc62b1')}</p>
                <p role="status" style={{ whiteSpace: 'pre-wrap' }}>{message || t('auto_9c71cdd8')}</p>
                <div style={{ display: 'flex', gap: 12 }}>
                    <button disabled={busy} onClick={() => setOpen(false)}>{t('auto_8802177c')}</button>
                    {step === 3 ? <button disabled={busy} onClick={() => { advance(0); setMessage(t('auto_5ea9bb5f')); }}>{t('auto_5351664a')}</button> : <button disabled={busy} onClick={run}>{busy ? t('auto_15724dd6') : t('auto_ea0ef2ae')}</button>}
                </div>
            </div>
        </div>}
    </details>;
}
