import React, { useState } from 'react';
import type { CustomLifeTracker, LifeRecord } from '../../types';
import {
    FourPointStar,
    OrnateFanCard,
    OrnateSectionTitle,
    OrnateTicketPlaque,
    WaxSealStamp,
} from './OrnatePrimitives';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

const QUICK_TAB_PRESETS: ReadonlyArray<{
    name: string;
    kind: 'check' | 'choice' | 'number';
    unit?: string;
    choices?: string[];
}> = [
    { name: '心情', kind: 'choice', choices: ['晴朗元气', '平静柔和', '微困放空', '想充充电'] },
    { name: '体重', kind: 'number', unit: 'kg' },
    { name: '护肤', kind: 'choice', choices: ['晨间防晒', '晚间修护', '敷面膜'] },
    { name: '控糖', kind: 'check' },
    { name: '阅读', kind: 'number', unit: '页' },
    { name: '早起', kind: 'check' },
];

export interface AddCustomTabModalProps {
    existingTrackers: CustomLifeTracker[];
    onClose: () => void;
    onCreateTracker: (tracker: CustomLifeTracker) => Promise<void>;
    addToast: (msg: string, type: 'info' | 'success' | 'error') => void;
}

/**
 * 点击便签栏末尾「＋」弹出的新建自定义便签面板。
 * 创建后直接作为独立页签挂在便签栏上，随时可切换或长按移除。
 */
export const AddCustomTabModal: React.FC<AddCustomTabModalProps> = ({
    existingTrackers,
    onClose,
    onCreateTracker,
    addToast,
}) => {
  const { t } = useLanguage();
    const [name, setName] = useState('');
    const [kind, setKind] = useState<'check' | 'choice' | 'number'>('check');
    const [unit, setUnit] = useState('kg');
    const [choicesRaw, setChoicesRaw] = useState('已完成, 一般, 休息');
    const [injectToChar, setInjectToChar] = useState(false);

    const applyPreset = (p: typeof QUICK_TAB_PRESETS[number]) => {
        setName(p.name);
        setKind(p.kind);
        if (p.unit) setUnit(p.unit);
        if (p.choices) setChoicesRaw(p.choices.join(', '));
    };

    const handleSubmit = async () => {
        const trimmed = name.trim();
        if (!trimmed) {
            addToast(t('auto_32532b61'), 'error');
            return;
        }
        if (existingTrackers.some(t => t.name === trimmed)) {
            addToast(t('auto_d054b114').split('{trimmed}').join(String(trimmed)), 'info');
            return;
        }
        const parsedChoices = choicesRaw
            .split(/[,，/、\s]+/)
            .map(s => s.trim())
            .filter(Boolean)
            .slice(0, 8);

        const tracker: CustomLifeTracker = {
            id: `ct-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            name: trimmed.slice(0, 10),
            kind,
            ...(kind === 'number' ? { unit: unit.trim() || '' } : {}),
            ...(kind === 'choice' ? { choices: parsedChoices.length > 0 ? parsedChoices : ['棒棒的', '一般'] } : {}),
            showInOverview: true,
            injectToChar,
        };
        await onCreateTracker(tracker);
        onClose();
    };

    return (
        <div
            role="dialog"
            aria-label={t('auto_31cf4610')}
            className="absolute inset-0 z-[115] flex items-center justify-center p-4 animate-fade-in"
            style={{ background: 'var(--lf-overlay)', backdropFilter: 'blur(4px)' }}
            onClick={onClose}
        >
            <div
                onClick={e => e.stopPropagation()}
                className="lf-hero-note w-full max-w-[355px] space-y-3.5"
            >
                <span aria-hidden className="lf-washi-tape" />

                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                        <FourPointStar size={9} color="var(--lf-chip-active-bg)" />
                        <h3 className="text-[15px] font-bold" style={{ color: 'var(--lf-ink)' }}>{t('auto_f8c0b1dd')}</h3>
                    </div>
                    <button type="button" onClick={onClose} className="text-xs px-2 py-0.5" style={{ color: 'var(--lf-muted)' }}>{t('auto_78bf7613')}</button>
                </div>

                {/* 常用灵感小标签（点一下自动填入，也可任意手写） */}
                <div className="space-y-1.5">
                    <div className="text-[11px]" style={{ color: 'var(--lf-muted)' }}>{t('auto_4fbb72f6')}</div>
                    <div className="flex flex-wrap gap-1.5">
                        {QUICK_TAB_PRESETS.map(p => (
                            <button
                                key={p.name}
                                type="button"
                                onClick={() => applyPreset(p)}
                                className={`px-2.5 py-1 text-[11px] ${name === p.name ? 'lf-btn-primary' : 'lf-btn-brass'}`}
                            >
                                {p.name}
                            </button>
                        ))}
                    </div>
                </div>

                <input
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder={t('auto_0ca05912')}
                    className="lf-ruled-input w-full font-bold"
                />

                <div className="space-y-1.5">
                    <div className="text-[11px]" style={{ color: 'var(--lf-muted)' }}>{t('auto_8d329c66')}</div>
                    <div className="grid grid-cols-3 gap-1.5">
                        {([
                            ['check', '轻点打卡'],
                            ['choice', '状态标签'],
                            ['number', '数字记录'],
                        ] as const).map(([k, lbl]) => (
                            <button
                                key={k}
                                type="button"
                                onClick={() => setKind(k)}
                                className={`py-1.5 text-[11px] ${kind === k ? 'lf-btn-primary' : 'lf-btn-brass'}`}
                            >
                                {lbl}
                            </button>
                        ))}
                    </div>
                </div>

                {kind === 'number' && (
                    <div className="flex items-baseline gap-2 text-xs">
                        <span style={{ color: 'var(--lf-muted)' }}>{t('auto_fe237d3c')}</span>
                        <input
                            value={unit}
                            onChange={e => setUnit(e.target.value)}
                            placeholder={t('auto_11d7804b')}
                            className="lf-ruled-input w-28 font-bold"
                        />
                    </div>
                )}

                {kind === 'choice' && (
                    <div className="space-y-1">
                        <span className="text-[11px]" style={{ color: 'var(--lf-muted)' }}>{t('auto_bdef6dc4')}</span>
                        <input
                            value={choicesRaw}
                            onChange={e => setChoicesRaw(e.target.value)}
                            placeholder={t('auto_f5c06700')}
                            className="lf-ruled-input w-full"
                        />
                    </div>
                )}

                <label
                    className="flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs cursor-pointer"
                    style={{ background: 'var(--lf-card-alt)', border: '1px solid var(--lf-rule)' }}
                >
                    <span style={{ color: 'var(--lf-ink)' }}>{t('auto_89393a7c')}</span>
                    <input
                        type="checkbox"
                        checked={injectToChar}
                        onChange={e => setInjectToChar(e.target.checked)}
                    />
                </label>

                <button
                    type="button"
                    onClick={() => void handleSubmit()}
                    className="w-full py-2.5 text-xs font-bold lf-btn-primary"
                >{t('auto_78b2164d')}</button>
            </div>
        </div>
    );
};

export interface CustomTrackerSheetProps {
    tracker: CustomLifeTracker;
    dateLabel: string;
    dayRecords: LifeRecord[];
    allTrackerRecords: LifeRecord[];
    onLogValue: (value: string | number | boolean) => Promise<void>;
    onEditRecord: (rec: LifeRecord) => void;
    onDeleteRecord: (rec: LifeRecord) => Promise<void>;
    onToggleShareWithChar: () => Promise<void>;
    onDeleteTracker: () => Promise<void>;
    addToast: (msg: string, type: 'info' | 'success' | 'error') => void;
}

/**
 * 单个自定义便签页签的专属手账页。
 */
export const CustomTrackerSheet: React.FC<CustomTrackerSheetProps> = ({
    tracker,
    dateLabel,
    dayRecords,
    allTrackerRecords,
    onLogValue,
    onEditRecord,
    onDeleteRecord,
    onToggleShareWithChar,
    onDeleteTracker,
    addToast,
}) => {
  const { t } = useLanguage();
    const [numInput, setNumInput] = useState('');
    const latestToday = dayRecords[0];
    const recentIds = new Set(allTrackerRecords.slice(0, 12).map(r => r.id));
    const visibleRecords = [...dayRecords.filter(r => !recentIds.has(r.id)), ...allTrackerRecords.slice(0, 12)];

    const fmtCN = (s: string): string => {
        const p = (s || '').split('-');
        return p.length === 3 ? `${parseInt(p[1], 10)}月${parseInt(p[2], 10)}日` : s;
    };

    return (
        <div className="space-y-3.5">
            <OrnateTicketPlaque withTape className="space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                        <FourPointStar size={9} color="var(--lf-chip-active-bg)" />
                        <h3 className="text-[15px] font-bold truncate" style={{ color: 'var(--lf-ink)' }}>
                            {dateLabel} · {tracker.name}
                        </h3>
                        {latestToday && <WaxSealStamp text={tx('已记')} active />}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                        <button
                            type="button"
                            onClick={() => void onToggleShareWithChar()}
                            className="px-2.5 py-1 rounded-full text-[10.5px] font-semibold"
                            style={tracker.injectToChar ? {
                                background: 'var(--lf-chip-bg)',
                                color: 'var(--lf-crimson)',
                                border: '1px solid var(--lf-rule-strong)',
                            } : {
                                background: 'var(--lf-card-alt)',
                                color: 'var(--lf-muted)',
                                border: '1px dashed var(--lf-rule-strong)',
                            }}
                        >
                            {tracker.injectToChar ? t('auto_da7d2be8') : t('auto_e91c925f')}
                        </button>
                        <button
                            type="button"
                            onClick={() => void onDeleteTracker()}
                            className="text-[11px] px-1.5 py-0.5"
                            style={{ color: 'var(--lf-faint)' }}
                            title={t('auto_72866b9b')}
                        >{t('auto_d89bf4bb')}</button>
                    </div>
                </div>

                {tracker.kind === 'check' && (
                    <button
                        type="button"
                        onClick={() => (latestToday ? void onDeleteRecord(latestToday) : void onLogValue('已完成'))}
                        className={`w-full py-3 text-xs font-bold ${latestToday ? 'lf-btn-brass' : 'lf-btn-primary'}`}
                    >
                        {latestToday ? t('auto_31b601d0').split('{dateLabel}').join(String(dateLabel)) : t('auto_7fa07a80').split('{name}').join(String(tracker.name))}
                    </button>
                )}

                {tracker.kind === 'choice' && (
                    <div className="flex flex-wrap gap-2">
                        {(tracker.choices || ['已完成']).map(ch => {
                            const active = latestToday?.payload?.value === ch;
                            return (
                                <button
                                    key={ch}
                                    type="button"
                                    onClick={() => void onLogValue(ch)}
                                    className={`px-4 py-2 text-xs ${active ? 'lf-btn-primary' : 'lf-btn-brass'}`}
                                >
                                    {active ? `✦ ${ch}` : ch}
                                </button>
                            );
                        })}
                    </div>
                )}

                {tracker.kind === 'number' && (
                    <div className="flex items-end gap-2.5 pt-1">
                        <input
                            inputMode="decimal"
                            value={numInput}
                            onChange={e => setNumInput(e.target.value)}
                            placeholder={latestToday ? `当前已记：${latestToday.payload?.value}${tracker.unit || ''}` : t('auto_b893cb32').split('{name}').join(String(tracker.name))}
                            className="lf-ruled-input flex-1 min-w-0 text-base font-bold tabular-nums"
                        />
                        {tracker.unit && (
                            <span className="text-xs font-semibold pb-1.5" style={{ color: 'var(--lf-muted)' }}>
                                {tracker.unit}
                            </span>
                        )}
                        <button
                            type="button"
                            onClick={async () => {
                                const n = parseFloat(numInput);
                                if (!Number.isFinite(n)) {
                                    addToast(t('auto_ed8dc085'), 'error');
                                    return;
                                }
                                await onLogValue(n);
                                setNumInput('');
                            }}
                            className="px-5 py-2 text-xs font-bold lf-btn-primary shrink-0"
                        >{t('auto_1f62e3f5')}</button>
                    </div>
                )}
            </OrnateTicketPlaque>

            {allTrackerRecords.length > 0 && (
                <OrnateFanCard className="space-y-2">
                    <OrnateSectionTitle title={t('auto_6101e54f').split('{name}').join(String(tracker.name))} />
                    <div className="space-y-1">
                        {visibleRecords.map(rec => (
                            <div
                                key={rec.id}
                                className="flex items-center justify-between text-xs py-2 border-b border-dashed last:border-0"
                                style={{ borderColor: 'var(--lf-rule)' }}
                            >
                                <span style={{ color: 'var(--lf-muted)' }}>{fmtCN(rec.date)}</span>
                                <div className="flex items-center gap-2.5">
                                    <span className="font-bold tabular-nums" style={{ color: 'var(--lf-ink)' }}>
                                        {String(rec.payload?.value ?? '已打卡')}{rec.payload?.unit || ''}
                                    </span>
                                    <button type="button" onClick={() => onEditRecord(rec)} className="text-[11px] py-1.5 px-1 shrink-0" style={{ color: 'var(--lf-crimson)' }}>{t('auto_a7f814c0')}</button>
                                    <button
                                        type="button"
                                        onClick={() => void onDeleteRecord(rec)}
                                        className="text-xs px-1 opacity-60 hover:opacity-100"
                                        style={{ color: 'var(--lf-muted)' }}
                                    >
                                        ✕
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                </OrnateFanCard>
            )}
        </div>
    );
};
