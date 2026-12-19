import React, { useRef, useState } from 'react';
import type { APIConfig } from '../../types';
import { parseBandScreenshotWithAi, type ParsedBandSummary } from '../../utils/lifeAiParser';
import { isRecordableLifeDate } from '../../utils/localDate';
import { useLocalDateKey } from '../../hooks/useLocalDateKey';
import { processImage } from '../../utils/file';
import { FourPointStar, LifeIcons, OrnateFanCard } from './OrnatePrimitives';
import { useLanguage } from '../../context/LanguageContext';

export interface BandScreenshotImportSheetProps {
    defaultDate: string;
    apiConfig: APIConfig;
    onClose: () => void;
    onConfirmImport: (summary: ParsedBandSummary, countsAsWorkout: boolean) => Promise<void>;
    addToast: (msg: string, type: 'info' | 'success' | 'error') => void;
}

export const BandScreenshotImportSheet: React.FC<BandScreenshotImportSheetProps> = ({
    defaultDate,
    apiConfig,
    onClose,
    onConfirmImport,
    addToast,
}) => {
  const { t } = useLanguage();
    const today = useLocalDateKey();
    const saving = useRef(false);
    const fileRef = useRef<HTMLInputElement>(null);
    const [busy, setBusy] = useState(false);
    const [draft, setDraft] = useState<ParsedBandSummary | null>(null);

    const [countOverride, setCountOverride] = useState<boolean>();
    const count = countOverride ?? !!(draft?.activityName?.trim() || (draft?.activeKcal || 0) > 0 || (draft?.exerciseMinutes || 0) > 0);

    const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        setBusy(true);
        try {
            const base64 = await processImage(file);
            const parsed = await parseBandScreenshotWithAi({
                imageUrl: base64,
                today: defaultDate,
                apiConfig,
            });
            setCountOverride(undefined);
            setDraft(parsed);
        } catch (err: any) {
            addToast(err?.message || t('auto_31201d2d'), 'error');
        } finally {
            setBusy(false);
        }
    };

    const handleSave = async () => {
        if (!draft || saving.current || !isRecordableLifeDate(draft.date)) return;
        if (!draft.steps && !draft.activeKcal && !draft.exerciseMinutes && !draft.sleepDurationMin && !(draft.sleepAt && draft.wakeAt)) {
            addToast(t('auto_5fd91e3b'), 'error');
            return;
        }
        saving.current = true;
        setBusy(true);
        try {
            if ([draft.steps, draft.activeKcal, draft.exerciseMinutes, draft.sleepDurationMin].some(n => n != null && n < 0)) {
                throw new Error('步数、消耗和时长不能为负数');
            }
            await onConfirmImport(draft, count);
            onClose();
        } catch (error) {
            addToast(error instanceof Error ? error.message : t('auto_18b4e26f'), 'error');
        } finally {
            saving.current = false;
            setBusy(false);
        }
    };

    return (
        <div
            role="dialog"
            aria-label={t('auto_2a4ef816')}
            className="absolute inset-0 z-[110] flex items-center justify-center p-4 animate-fade-in"
            style={{ background: 'var(--lf-overlay)', backdropFilter: 'blur(3px)' }}
            onClick={onClose}
        >
            <div
                onClick={e => e.stopPropagation()}
                className="lf-ticket-plaque w-full max-w-[360px] rounded-2xl space-y-3"
            >
                <div className="flex items-center justify-between pb-2 border-b" style={{ borderColor: 'var(--lf-rule)' }}>
                    <h3 className="text-[14px] font-bold flex items-center gap-1.5" style={{ color: 'var(--lf-crimson)' }}>
                        {LifeIcons.watch('currentColor')}
                        <span>{t('auto_63136506')}</span>
                    </h3>
                    <button type="button" onClick={onClose} className="text-xs px-2 py-0.5" style={{ color: 'var(--lf-muted)' }}>{t('auto_78bf7613')}</button>
                </div>

                <p className="text-[11px] leading-relaxed" style={{ color: 'var(--lf-muted)' }}>{t('auto_f8f5cf22')}</p>

                <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />
                <button
                    type="button"
                    disabled={busy}
                    onClick={() => fileRef.current?.click()}
                    className="w-full py-2.5 rounded-xl text-xs font-bold lf-btn-primary disabled:opacity-60"
                >
                    {busy ? t('auto_7caca676') : (draft ? t('auto_86d505cf') : t('auto_fbc1f996'))}
                </button>

                {!draft && !busy && (
                    <button
                        type="button"
                        onClick={() => setDraft({ date: defaultDate, sourceApp: '手动录入' })}
                        className="w-full py-1 text-[11px] underline underline-offset-2"
                        style={{ color: 'var(--lf-muted)' }}
                    >{t('auto_ab548e4c')}</button>
                )}

                {draft && (
                    <OrnateFanCard alt className="space-y-2.5">
                        <div className="text-[11px] font-bold flex items-center gap-1" style={{ color: 'var(--lf-crimson)' }}>
                            <FourPointStar size={7} color="currentColor" />
                            <span>{t('auto_3cc98eb6')}</span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-xs">
                            <label className="col-span-2 flex items-center justify-between px-2.5 py-1.5 rounded-xl" style={{ background: 'var(--lf-card)', border: '1px solid var(--lf-rule)' }}>
                                <span style={{ color: 'var(--lf-muted)' }}>{t('auto_c6c8b759')}</span>
                                <input
                                    type="date" max={today}
                                    value={draft.date}
                                    onChange={e => setDraft({ ...draft, date: e.target.value })}
                                    className="bg-transparent font-bold outline-none tabular-nums"
                                    style={{ color: 'var(--lf-ink)' }}
                                />
                            </label>
                            <label className="flex flex-col px-2.5 py-1.5 rounded-xl" style={{ background: 'var(--lf-card)', border: '1px solid var(--lf-rule)' }}>
                                <span className="text-[10px]" style={{ color: 'var(--lf-muted)' }}>{t('auto_bc0d9c65')}</span>
                                <input
                                    inputMode="numeric"
                                    value={draft.steps ?? ''}
                                    onChange={e => setDraft({ ...draft, steps: parseInt(e.target.value, 10) || undefined })}
                                    placeholder={t('auto_9fe3acde')}
                                    className="bg-transparent font-bold text-sm outline-none tabular-nums mt-0.5"
                                    style={{ color: 'var(--lf-ink)' }}
                                />
                            </label>
                            <label className="flex flex-col px-2.5 py-1.5 rounded-xl" style={{ background: 'var(--lf-card)', border: '1px solid var(--lf-rule)' }}>
                                <span className="text-[10px]" style={{ color: 'var(--lf-muted)' }}>{t('auto_c7dc35d2')}</span>
                                <input
                                    inputMode="numeric"
                                    value={draft.activeKcal ?? ''}
                                    onChange={e => setDraft({ ...draft, activeKcal: parseInt(e.target.value, 10) || undefined })}
                                    placeholder={t('auto_ef69d10e')}
                                    className="bg-transparent font-bold text-sm outline-none tabular-nums mt-0.5"
                                    style={{ color: 'var(--lf-ink)' }}
                                />
                            </label>
                            <label className="flex flex-col px-2.5 py-1.5 rounded-xl" style={{ background: 'var(--lf-card)', border: '1px solid var(--lf-rule)' }}>
                                <span className="text-[10px]" style={{ color: 'var(--lf-muted)' }}>{t('auto_f2c925c5')}</span>
                                <input
                                    inputMode="numeric"
                                    value={draft.exerciseMinutes ?? ''}
                                    onChange={e => setDraft({ ...draft, exerciseMinutes: parseInt(e.target.value, 10) || undefined })}
                                    placeholder={t('auto_53e32830')}
                                    className="bg-transparent font-bold text-sm outline-none tabular-nums mt-0.5"
                                    style={{ color: 'var(--lf-ink)' }}
                                />
                            </label>
                            <label className="flex flex-col px-2.5 py-1.5 rounded-xl" style={{ background: 'var(--lf-card)', border: '1px solid var(--lf-rule)' }}>
                                <span className="text-[10px]" style={{ color: 'var(--lf-muted)' }}>{t('auto_5122710e')}</span>
                                <input
                                    inputMode="numeric"
                                    value={draft.sleepDurationMin ?? ''}
                                    onChange={e => setDraft({ ...draft, sleepDurationMin: parseInt(e.target.value, 10) || undefined })}
                                    placeholder={t('auto_f1504ac4')}
                                    className="bg-transparent font-bold text-sm outline-none tabular-nums mt-0.5"
                                    style={{ color: 'var(--lf-ink)' }}
                                />
                            </label>
                        </div>
                        {!!(draft.steps || draft.activeKcal || draft.exerciseMinutes) && (
                            <label className="flex items-center gap-2 text-xs py-2" style={{ color: 'var(--lf-ink)' }}>
                                <input type="checkbox" checked={count} onChange={e => setCountOverride(e.target.checked)} />{t('auto_714e6c50')}</label>
                        )}
                        <button
                            type="button"
                            disabled={busy || !isRecordableLifeDate(draft.date, today)}
                            onClick={() => void handleSave()}
                            className="w-full py-2 rounded-xl text-xs font-bold lf-btn-primary"
                        >
                            {!isRecordableLifeDate(draft.date, today) ? t('auto_628d750c') : t('auto_66ff383a')}
                        </button>
                    </OrnateFanCard>
                )}
            </div>
        </div>
    );
};

export default BandScreenshotImportSheet;
