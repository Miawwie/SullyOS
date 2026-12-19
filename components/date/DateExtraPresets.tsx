import React, { useEffect, useState } from 'react';
import type { CharacterProfile, DateExperienceConfig } from '../../types';
import { trackEvent } from '../../utils/analytics';
import DatePresetPicker from './DatePresetPicker';
import { savedDatePresetExperience } from '../../utils/dateExperience';
import { useLanguage } from '../../context/LanguageContext';

interface Props {
    presets: NonNullable<CharacterProfile['dateExtraPresets']>;
    value: string;
    onApply: (content: string, experience?: DateExperienceConfig) => void;
    experience?: DateExperienceConfig;
    onChange: (presets: NonNullable<CharacterProfile['dateExtraPresets']>) => void;
}

export default function DateExtraPresets({ presets, value, onApply, onChange, experience }: Props) {
  const { t } = useLanguage();
    const [selected, setSelected] = useState('');
    const [name, setName] = useState('');
    const [confirmDelete, setConfirmDelete] = useState(false);
    const [confirmUpdate, setConfirmUpdate] = useState(false);
    useEffect(() => { setConfirmUpdate(false); }, [value, experience]);
    const current = presets.find(preset => preset.id === selected);
    return <div className="space-y-2 mb-3">
        <DatePresetPicker label={t('auto_fd16515e')} presets={presets} value={current?.id}
            placeholder={experience ? t('auto_dfe020f6') : t('auto_6b68255c')} onSelect={id => {
            const preset = presets.find(item => item.id === id);
            setSelected(preset?.id || ''); setName(preset?.name || ''); setConfirmDelete(false); setConfirmUpdate(false);
            if (preset) {
                onApply(preset.content, savedDatePresetExperience(preset));
                trackEvent('应用陪伴体验预设', { 来源: preset.experience ? '自定义体验' : '旧补充' });
            }
        }} />
        <div className="flex gap-2">
            <input aria-label={t('auto_2442a846')} placeholder={t('auto_653e34da')} value={name}
                onChange={event => { setName(event.target.value); setConfirmUpdate(false); }} className="min-w-0 flex-1 px-3 py-2 bg-slate-100 text-slate-800 placeholder:text-slate-400 rounded-xl text-sm" />
            <button type="button" disabled={!name.trim() || (!experience && !value.trim())} onClick={() => {
                const preset = { id: crypto.randomUUID(), name: name.trim(), content: value.trim(), ...(experience ? { experience: { ...experience, extra: value.trim() } } : {}) };
                onChange([...presets, preset]); setSelected(preset.id); setConfirmDelete(false); setConfirmUpdate(false);
            }} className="shrink-0 px-3 py-2 rounded-xl bg-slate-800 text-white text-xs disabled:opacity-40">{t('auto_80cb5812')}</button>
        </div>
        {current && <div className="flex flex-wrap gap-3 text-xs text-slate-500">
            <button type="button" disabled={!name.trim() || (!experience && !value.trim())} onClick={() => {
                if (!confirmUpdate) { setConfirmUpdate(true); setConfirmDelete(false); return; }
                onChange(presets.map(preset => preset.id === current.id ? { ...preset, name: name.trim(), content: value.trim(), ...(experience ? { experience: { ...experience, extra: value.trim() } } : {}) } : preset));
                setConfirmUpdate(false); setConfirmDelete(false);
            }} className="disabled:opacity-40">{confirmUpdate ? t('auto_aa6ac52b') : t('auto_5be2dea3')}</button>
            <button type="button" onClick={() => {
                if (!confirmDelete) { setConfirmDelete(true); setConfirmUpdate(false); return; }
                onChange(presets.filter(preset => preset.id !== current.id)); setSelected(''); setName(''); setConfirmDelete(false); setConfirmUpdate(false);
            }}>{confirmDelete ? t('auto_5f95af11') : t('auto_76bde91a')}</button>
        </div>}
        <p className="text-[10px] text-slate-400">{experience ? t('auto_dd343ba5') : t('auto_ca8fdc1c')}</p>
    </div>;
}
