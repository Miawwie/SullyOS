import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { APIConfig, DietMetricKey, LifeRecord, LifeRecordSettings, MealPreset } from '../../types';
import {
    DIET_METRIC_DEFS,
    normalizeVisibleDietMetrics,
    parseMealWithAi,
    sanitizeDietMetrics,
} from '../../utils/lifeAiParser';
import { processImageToBlob } from '../../utils/file';
import { putImageBlob, blobToDataUrl, deleteBlobRefIfUnreferenced } from '../../utils/blobRef';
import { useHorizontalDragScroll } from '../../hooks/useHorizontalDragScroll';
import TokenImg from '../os/TokenImg';
import FoodQuickLookupModal from './FoodQuickLookupModal';
import {
    FourPointStar,
    LifeIcons,
    OrnateFanCard,
    OrnateSectionTitle,
    OrnateTicketPlaque,
} from './OrnatePrimitives';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

const compressMealPhoto = (file: File) => processImageToBlob(file, {
    maxWidth: 960, quality: 0.7, forceJpeg: true, flattenGif: true,
});

export const MEAL_SLOTS = [
    { key: 'breakfast', label: tx('晨食 · 早') },
    { key: 'lunch', label: tx('午膳 · 午') },
    { key: 'dinner', label: tx('暮食 · 晚') },
    { key: 'snack', label: tx('茶点 · 加餐') },
] as const;

type MealSlotKey = typeof MEAL_SLOTS[number]['key'];

export interface DietModuleCardProps {
    dateLabel: string;
    records: LifeRecord[];
    settings: LifeRecordSettings | null;
    apiConfig: APIConfig;
    onSaveSettings: (patch: Partial<LifeRecordSettings>) => Promise<void>;
    onAddMeal: (payload: Record<string, any>, photoRef?: string) => Promise<void>;
    onEditRecord: (rec: LifeRecord) => void;
    onDeleteRecord: (rec: LifeRecord) => Promise<void>;
    addToast: (msg: string, type: 'info' | 'success' | 'error') => void;
}

export const DietModuleCard: React.FC<DietModuleCardProps> = ({
    dateLabel,
    records,
    settings,
    apiConfig,
    onSaveSettings,
    onAddMeal,
    onEditRecord,
    onDeleteRecord,
    addToast,
}) => {
  const { t } = useLanguage();
    const visibleMetrics = useMemo(
        () => normalizeVisibleDietMetrics(settings?.dietVisibleMetrics),
        [settings?.dietVisibleMetrics],
    );
    const presets = useMemo(() => settings?.mealPresets || [], [settings?.mealPresets]);

    const [showMetricConfig, setShowMetricConfig] = useState(false);
    const [mealSlot, setMealSlot] = useState<MealSlotKey>('lunch');
    const [mealText, setMealText] = useState('');
    const [photo, setPhoto] = useState<Blob>();
    const [previewUrl, setPreviewUrl] = useState<string>();
    useEffect(() => {
        const url = photo && URL.createObjectURL(photo);
        setPreviewUrl(url);
        return () => { if (url) URL.revokeObjectURL(url); };
    }, [photo]);
    const [manualMetrics, setManualMetrics] = useState<Record<string, string>>({});
    const [showManualInputs, setShowManualInputs] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [aiBusy, setAiBusy] = useState(false);
    const [lookupTab, setLookupTab] = useState<'barcode' | 'quickdb' | null>(null);

    const fileRef = useRef<HTMLInputElement>(null);
    const instantAiPhotoRef = useRef<HTMLInputElement>(null);

    const { dragScrollProps: presetDragProps } = useHorizontalDragScroll<HTMLDivElement>();
    const { dragScrollProps: slotDragProps } = useHorizontalDragScroll<HTMLDivElement>();

    const toggleMetric = async (key: DietMetricKey) => {
        const exists = visibleMetrics.includes(key);
        const next = exists
            ? visibleMetrics.filter(k => k !== key)
            : [...visibleMetrics, key];
        await onSaveSettings({ dietVisibleMetrics: next });
    };

    const clearAllMetrics = async () => {
        await onSaveSettings({ dietVisibleMetrics: [] });
    };

    const saveMeal = async (payload: Record<string, any>, attachment?: Blob) => {
        const ref = attachment && await putImageBlob(attachment);
        try {
            await onAddMeal(payload, ref);
        } catch (error) {
            if (ref) await deleteBlobRefIfUnreferenced(ref).catch(() => {});
            throw error;
        }
    };

    const handlePickAttachPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        try {
            setPhoto(await compressMealPhoto(file));
        } catch (err: any) {
            addToast(err?.message || t('auto_7ed1686d'), 'error');
        }
    };

    /**
     * 懒人一键拍餐食直记：选完照片立刻调 AI 识别菜品与营养并直接入库，完全不用先敲字！
     */
    const handleInstantPhotoAiLog = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        setAiBusy(true);
        let attachment: Blob | undefined;
        try {
            attachment = await compressMealPhoto(file);
            const parsed = await parseMealWithAi({
                text: mealText.trim() || undefined,
                imageUrl: await blobToDataUrl(attachment),
                apiConfig,
            });
            await saveMeal(
                {
                    text: parsed.summaryText,
                    mealSlot: parsed.mealSlot || mealSlot,
                    metrics: parsed.metrics,
                    source: 'ai_photo',
                },
                attachment,
            );
            setMealText('');
            addToast(t('auto_90c7b433').split('{summaryText}').join(String(parsed.summaryText)), 'success');
        } catch (err: any) {
            // 即使识图未配置或报错，也把照片留在输入框方便点「直接记下」不白拍
            if (attachment) setPhoto(attachment);
            addToast(err?.message || t('auto_818e9ff4'), 'error');
        } finally {
            setAiBusy(false);
        }
    };

    const readTypedMetrics = (): Partial<Record<DietMetricKey, number>> => {
        const raw: Record<string, number> = {};
        for (const key of visibleMetrics) {
            const v = parseFloat(manualMetrics[key] || '');
            if (Number.isFinite(v) && v >= 0) raw[key] = v;
        }
        return sanitizeDietMetrics(raw);
    };

    const resetForm = () => {
        setMealText('');
        setPhoto(undefined);
        setManualMetrics({});
        setShowManualInputs(false);
    };

    const handleDirectSave = async () => {
        if (!mealText.trim() && !photo) {
            addToast(t('auto_59602a7a'), 'error');
            return;
        }
        setIsSaving(true);
        try {
            const metrics = readTypedMetrics();
            await saveMeal(
                {
                    text: mealText.trim() || tx('餐食留影记录'),
                    mealSlot,
                    ...(Object.keys(metrics).length > 0 ? { metrics } : {}),
                    source: 'manual',
                },
                photo,
            );
            resetForm();
            addToast(t('auto_4a28c0f6'), 'success');
        } catch (err: any) {
            addToast(err?.message || t('auto_e8e8cd9a'), 'error');
        } finally {
            setIsSaving(false);
        }
    };

    const handleAiSave = async () => {
        if (!mealText.trim() && !photo) {
            addToast(t('auto_464f3a14'), 'error');
            return;
        }
        setAiBusy(true);
        try {
            const parsed = await parseMealWithAi({
                text: mealText.trim(),
                imageUrl: photo ? await blobToDataUrl(photo) : undefined,
                apiConfig,
            });
            await saveMeal(
                {
                    text: parsed.summaryText,
                    mealSlot: parsed.mealSlot || mealSlot,
                    metrics: parsed.metrics,
                    source: 'ai',
                },
                photo,
            );
            resetForm();
            addToast(t('auto_83bf3afc'), 'success');
        } catch (err: any) {
            addToast(err?.message || t('auto_4f6aa637'), 'error');
        } finally {
            setAiBusy(false);
        }
    };

    const handleAddFromPreset = async (preset: MealPreset) => {
        await onAddMeal({
            text: preset.name,
            mealSlot: preset.mealSlot || mealSlot,
            ...(preset.metrics ? { metrics: preset.metrics } : {}),
            source: 'preset',
        });
        addToast(t('auto_8edfed1f').split('{name}').join(String(preset.name)), 'success');
    };

    const handleSaveAsPreset = async (rec: LifeRecord) => {
        const name = (rec.payload?.text || '').trim();
        if (!name) return;
        if (presets.some(p => p.name === name)) {
            addToast(t('auto_897c7a1e'), 'info');
            return;
        }
        const next: MealPreset[] = [
            ...presets,
            {
                id: `mp-${Date.now()}`,
                name,
                mealSlot: rec.payload?.mealSlot,
                metrics: rec.payload?.metrics,
            },
        ];
        await onSaveSettings({ mealPresets: next });
        addToast(t('auto_f4e0dd76').split('{name}').join(String(name)), 'success');
    };

    const handleRemovePreset = async (id: string) => {
        await onSaveSettings({ mealPresets: presets.filter(p => p.id !== id) });
    };

    const totals = useMemo(() => {
        return visibleMetrics.map(key => {
            const def = DIET_METRIC_DEFS.find(d => d.key === key)!;
            const sum = records.reduce((acc, r) => acc + (Number(r.payload?.metrics?.[key]) || 0), 0);
            return { ...def, sum: Math.round(sum * 10) / 10 };
        });
    }, [records, visibleMetrics]);

    const slotLabel = (s?: string) => MEAL_SLOTS.find(x => x.key === s)?.label.split(' · ')[0] || '餐食';

    return (
        <div className="space-y-3">
            {/* 01 — 关注指标与当日汇总 */}
            <OrnateTicketPlaque>
                <OrnateSectionTitle
                    numeral="01"
                    title={t('auto_f88988e3').split('{dateLabel}').join(String(dateLabel))}
                    rightSlot={
                        <button
                            type="button"
                            onClick={() => setShowMetricConfig(v => !v)}
                            className="px-2.5 py-1 rounded-xl text-[10.5px] font-bold lf-btn-brass"
                        >
                            {visibleMetrics.length === 0 ? t('auto_4e36282d') : t('auto_f93f5a8e').split('{length}').join(String(visibleMetrics.length))}
                        </button>
                    }
                />

                <div className="flex flex-wrap items-center gap-1.5">
                    {visibleMetrics.length === 0 ? (
                        <span className="text-[11px] italic" style={{ color: 'var(--lf-muted)' }}>{t('auto_5639738c')}</span>
                    ) : (
                        totals.map(t => (
                            <span
                                key={t.key}
                                className="px-2.5 py-1 rounded-xl text-[11px] font-bold tabular-nums"
                                style={{
                                    background: 'var(--lf-chip-bg)',
                                    color: 'var(--lf-crimson)',
                                    border: '1px solid var(--lf-rule)',
                                }}
                            >
                                {t.shortLabel} {t.sum}{t.unit}
                            </span>
                        ))
                    )}
                </div>

                {showMetricConfig && (
                    <div className="mt-3 pt-2.5 space-y-2 border-t border-dashed" style={{ borderColor: 'var(--lf-rule)' }}>
                        <p className="text-[10.5px] leading-relaxed" style={{ color: 'var(--lf-muted)' }}>{t('auto_e9abcb35')}</p>
                        <div className="flex flex-wrap gap-1.5">
                            <button
                                type="button"
                                onClick={clearAllMetrics}
                                className={`px-2.5 py-1 rounded-xl text-[10.5px] font-bold ${visibleMetrics.length === 0 ? 'lf-btn-primary' : 'lf-btn-brass'}`}
                            >{t('auto_001b9331')}</button>
                            {DIET_METRIC_DEFS.map(def => {
                                const on = visibleMetrics.includes(def.key);
                                return (
                                    <button
                                        key={def.key}
                                        type="button"
                                        onClick={() => toggleMetric(def.key)}
                                        className={`px-2.5 py-1 rounded-xl text-[10.5px] font-bold ${on ? 'lf-btn-primary' : 'lf-btn-brass'}`}
                                    >
                                        {def.shortLabel} ({def.unit})
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}
            </OrnateTicketPlaque>

            {/* 常吃横向复刻条（鼠标左键可拖拽滑动） */}
            {presets.length > 0 && (
                <div className="lf-luggage-tag">
                    <span className="lf-luggage-grommet" />
                    <div className="text-[9.5px] font-bold tracking-[0.16em] mb-1" style={{ color: 'var(--lf-rose)' }}>{t('auto_c79e01a0')}</div>
                    <div {...presetDragProps} className="lf-drag-strip flex items-center gap-1.5 py-0.5">
                        {presets.map(p => (
                            <span
                                key={p.id}
                                className="shrink-0 inline-flex items-center gap-1 rounded-xl pl-2.5 pr-1.5 py-1 text-[11px]"
                                style={{ background: 'var(--lf-card)', border: '1px solid var(--lf-rule)' }}
                            >
                                <button type="button" onClick={() => handleAddFromPreset(p)} className="font-semibold" style={{ color: 'var(--lf-ink)' }}>
                                    + {p.name}
                                </button>
                                <button
                                    type="button"
                                    aria-label={t('auto_12523a64').split('{name}').join(String(p.name))}
                                    onClick={() => handleRemovePreset(p.id)}
                                    className="text-[10px] px-1 opacity-60 hover:opacity-100"
                                    style={{ color: 'var(--lf-muted)' }}
                                >
                                    ✕
                                </button>
                            </span>
                        ))}
                    </div>
                </div>
            )}

            {/* 02 — 免打字快捷入口 + 手写录入 */}
            <OrnateFanCard className="space-y-3">
                <OrnateSectionTitle numeral="02" title={t('auto_58c95b36')} />

                {/* 餐次选择（支持横滑） */}
                <div {...slotDragProps} className="lf-drag-strip flex items-center gap-1.5">
                    {MEAL_SLOTS.map(s => {
                        const active = mealSlot === s.key;
                        return (
                            <button
                                key={s.key}
                                type="button"
                                onClick={() => setMealSlot(s.key)}
                                className={`shrink-0 px-2.5 py-1 rounded-xl text-[10.5px] font-bold ${active ? 'lf-btn-primary' : 'lf-btn-brass'}`}
                            >
                                {s.label}
                            </button>
                        );
                    })}
                </div>

                {/* 三大零输入懒人入口 */}
                <div className="lf-meal-tools">
                    <button
                        type="button"
                        disabled={aiBusy || isSaving}
                        onClick={() => instantAiPhotoRef.current?.click()}
                        className="rounded-xl text-[11px] font-bold lf-btn-primary disabled:opacity-60"
                    >
                        {LifeIcons.camera('currentColor')}
                        <span>{aiBusy ? t('auto_f4020a2b') : t('auto_d50ce8a7')}</span>
                    </button>
                    <button
                        type="button"
                        disabled={aiBusy || isSaving}
                        onClick={() => setLookupTab('barcode')}
                        className="rounded-xl text-[11px] font-bold lf-btn-brass"
                    >
                        {LifeIcons.barcode('currentColor')}
                        <span>{t('auto_ea45fc45')}</span>
                    </button>
                    <button
                        type="button"
                        disabled={aiBusy || isSaving}
                        onClick={() => setLookupTab('quickdb')}
                        className="rounded-xl text-[11px] font-bold lf-btn-brass"
                    >
                        {LifeIcons.diet('currentColor')}
                        <span>{t('auto_275f048b')}</span>
                    </button>
                </div>
                <input ref={instantAiPhotoRef} type="file" accept="image/*" className="hidden" onChange={handleInstantPhotoAiLog} />
                <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handlePickAttachPhoto} />

                {/* 手写横线输入区 */}
                <div className="pt-1 space-y-2">
                    <div className="flex items-end gap-2">
                        <span className="text-xs font-bold pb-1 select-none" style={{ color: 'var(--lf-rose)' }}>1.</span>
                        <input
                            value={mealText}
                            onChange={e => setMealText(e.target.value)}
                            aria-label={t('auto_aeab2e64')}
                            placeholder={t('auto_a97b26ec')}
                            className="lf-ruled-input flex-1 min-w-0"
                        />
                        <button
                            type="button"
                            onClick={() => fileRef.current?.click()}
                            className="shrink-0 px-2 py-1 rounded-xl text-[10px] font-bold lf-btn-brass"
                        >
                            {photo ? t('auto_90dcbc9c') : t('auto_2c775e9c')}
                        </button>
                    </div>

                    {previewUrl && (
                        <div className="relative inline-block mt-1">
                            <img src={previewUrl} alt={t('auto_40f023ad')} className="w-20 h-20 object-cover rounded-xl border" />
                            <button
                                type="button"
                                onClick={() => setPhoto(undefined)}
                                className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-black/70 text-white text-[10px] flex items-center justify-center"
                            >
                                ✕
                            </button>
                        </div>
                    )}

                    {visibleMetrics.length > 0 && (
                        <div>
                            <button
                                type="button"
                                onClick={() => setShowManualInputs(v => !v)}
                                className="text-[10px] underline underline-offset-2"
                                style={{ color: 'var(--lf-muted)' }}
                            >
                                {showManualInputs ? t('auto_851e02eb') : t('auto_22e4424b')}
                            </button>
                            {showManualInputs && (
                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mt-2">
                                    {visibleMetrics.map(k => {
                                        const def = DIET_METRIC_DEFS.find(d => d.key === k)!;
                                        return (
                                            <label key={k} className="flex items-baseline gap-1.5 px-2 py-1 rounded-xl" style={{ background: 'var(--lf-card-alt)', border: '1px solid var(--lf-rule)' }}>
                                                <span className="text-[10px] shrink-0" style={{ color: 'var(--lf-muted)' }}>{def.shortLabel}</span>
                                                <input
                                                    inputMode="decimal"
                                                    value={manualMetrics[k] || ''}
                                                    onChange={e => setManualMetrics(prev => ({ ...prev, [k]: e.target.value }))}
                                                    placeholder={def.unit}
                                                    className="w-full min-w-0 bg-transparent text-xs font-bold text-right outline-none tabular-nums"
                                                    style={{ color: 'var(--lf-ink)' }}
                                                />
                                            </label>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    )}

                    <div className="flex gap-2 pt-1">
                        <button
                            type="button"
                            disabled={aiBusy || isSaving}
                            onClick={handleDirectSave}
                            className="flex-1 py-2 rounded-xl text-xs font-bold lf-btn-brass disabled:opacity-50"
                        >{t('auto_4210d83e')}</button>
                        <button
                            type="button"
                            disabled={aiBusy || isSaving}
                            onClick={handleAiSave}
                            className="flex-1 py-2 rounded-xl text-xs font-bold lf-btn-primary disabled:opacity-60"
                        >
                            {aiBusy ? t('auto_c558a68f') : t('auto_0c183fb2')}
                        </button>
                    </div>
                </div>
            </OrnateFanCard>

            {/* 03 — 当日餐食手札 */}
            <OrnateFanCard alt>
                <OrnateSectionTitle numeral="03" title={t('auto_3442b3f1').split('{dateLabel}').join(String(dateLabel)).split('{length}').join(String(records.length))} />
                {records.length === 0 ? (
                    <p className="text-[11px] text-center py-4 italic" style={{ color: 'var(--lf-muted)' }}>{t('auto_b8556336')}</p>
                ) : (
                    <div className="space-y-2">
                        {records.map(rec => {
                            const m = rec.payload?.metrics || {};
                            const shownBadges = visibleMetrics
                                .map(k => {
                                    const def = DIET_METRIC_DEFS.find(d => d.key === k);
                                    const val = Number(m[k]);
                                    return def && Number.isFinite(val) && val > 0
                                        ? `${def.shortLabel} ${val}${def.unit}`
                                        : null;
                                })
                                .filter(Boolean);
                            const srcTag = rec.recordedBy !== 'user'
                                ? `${rec.recordedByName || '角色'}代记`
                                : rec.payload?.source === 'barcode'
                                    ? '条码同步'
                                    : rec.payload?.source === 'ai_label'
                                        ? '营养表识读'
                                        : rec.payload?.source === 'quick_db'
                                            ? '常见食物库'
                                            : (rec.payload?.source === 'ai' || rec.payload?.source === 'ai_photo')
                                                ? 'AI 估算'
                                                : '';

                            return (
                                <div
                                    key={rec.id}
                                    className="rounded-xl p-2.5 flex items-start gap-2.5"
                                    style={{ background: 'var(--lf-card)', border: '1px solid var(--lf-rule)' }}
                                >
                                    {rec.photoRef && (
                                        <TokenImg
                                            value={rec.photoRef}
                                            alt=""
                                            className="w-14 h-14 rounded-xl object-cover shrink-0 border"
                                        />
                                    )}
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-center justify-between gap-2">
                                            <span
                                                className="text-[10px] font-bold px-2 py-0.5 rounded-lg"
                                                style={{ background: 'var(--lf-chip-bg)', color: 'var(--lf-crimson)', border: '1px solid var(--lf-rule)' }}
                                            >
                                                <FourPointStar size={6} color="currentColor" className="inline mr-1 -mt-0.5" />
                                                {slotLabel(rec.payload?.mealSlot)}
                                                {srcTag ? ` · ${srcTag}` : ''}
                                            </span>
                                            <div className="flex items-center gap-1.5 shrink-0">
                                                <button
                                                    type="button"
                                                    onClick={() => handleSaveAsPreset(rec)}
                                                    className="text-[10px] px-1.5 py-0.5 font-semibold"
                                                    style={{ color: 'var(--lf-brass)' }}
                                                >{t('auto_1ad1622f')}</button>
                                                <button type="button" onClick={() => onEditRecord(rec)} className="text-[11px] py-1.5 px-1 shrink-0" style={{ color: 'var(--lf-crimson)' }}>{t('auto_a7f814c0')}</button>
                                                <button
                                                    type="button"
                                                    onClick={() => onDeleteRecord(rec)}
                                                    className="text-[11px] px-1 opacity-60 hover:opacity-100"
                                                    style={{ color: 'var(--lf-muted)' }}
                                                >
                                                    ✕
                                                </button>
                                            </div>
                                        </div>
                                        <div className="text-xs font-semibold mt-1 leading-snug" style={{ color: 'var(--lf-ink)' }}>
                                            {rec.payload?.text || t('auto_cdfe0539')}
                                        </div>
                                        {shownBadges.length > 0 && (
                                            <div className="flex flex-wrap gap-1 mt-1.5">
                                                {shownBadges.map((b, i) => (
                                                    <span
                                                        key={i}
                                                        className="text-[10px] px-1.5 py-0.5 rounded-lg tabular-nums"
                                                        style={{ background: 'var(--lf-card-alt)', color: 'var(--lf-sage)', border: '1px solid var(--lf-rule-soft)' }}
                                                    >
                                                        {b}
                                                    </span>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </OrnateFanCard>

            {lookupTab && (
                <FoodQuickLookupModal
                    initialTab={lookupTab}
                    mealSlot={mealSlot}
                    visibleMetrics={visibleMetrics}
                    settings={settings}
                    apiConfig={apiConfig}
                    onSaveSettings={onSaveSettings}
                    onClose={() => setLookupTab(null)}
                    onLogFood={async payload => {
                        await onAddMeal(payload);
                    }}
                    addToast={addToast}
                />
            )}
        </div>
    );
};

export default DietModuleCard;
