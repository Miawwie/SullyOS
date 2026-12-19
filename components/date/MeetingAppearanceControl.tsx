import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useOS } from '../../context/OSContext';
import { MEETING_APPEARANCES, meetingAppearance, type MeetingAppearance } from '../../utils/meetingAppearance';
import BeautyShareChannel from '../appearance/BeautyShareChannel';
import { useLanguage } from '../../context/LanguageContext';

export default function MeetingAppearanceControl({ surface, characterId }: { surface: 'date' | 'story'; characterId?: string }) {
  const { t } = useLanguage();
    const { characters, theme, updateTheme, updateCharacter, appearancePresets, exportAppearancePreset, importAppearancePreset, addToast, registerBackHandler } = useOS();
    const [open, setOpen] = useState(false);
    const [busy, setBusy] = useState(false);
    useEffect(() => {
        if (!open) return;
        return registerBackHandler(() => { if (!busy) setOpen(false); return true; });
    }, [open, busy, registerBackHandler]);
    const char = characters.find(c => c.id === characterId);
    const current = meetingAppearance(surface === 'date' ? char?.dateAppearance : theme.storyAppearance);
    const apply = async (preset: MeetingAppearance['preset']) => {
        try {
            if (surface === 'date' && char) await updateCharacter(char.id, { dateAppearance: { preset } });
            else if (surface === 'story') await updateTheme({ storyAppearance: { preset } });
        } catch { addToast(t('auto_bd92f28b'), 'error'); }
    };
    return <div className="p-4 border-b border-slate-200">
        <div className="flex items-center justify-between gap-3">
            <label className="text-sm text-slate-600">{t('auto_48f4857c')}<select aria-label={t('auto_4a09934a')} value={current.id} onChange={e => void apply(e.target.value as MeetingAppearance['preset'])} className="ml-1 bg-transparent font-semibold py-2">
                    {MEETING_APPEARANCES.map(item => <option key={item.id} value={item.id}>{item.id === current.id ? current.name : item.name}</option>)}
                </select>
            </label>
            <button onClick={() => setOpen(true)} className="text-xs text-violet-600 py-2">{t('auto_58353529')}</button>
        </div>
        <p className="text-xs text-slate-400">{current.description}</p>
        {open && createPortal(<div className="fixed inset-0 z-[250] h-[var(--visual-viewport-height,100dvh)] overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom,0px)] bg-white text-slate-800"
            role="dialog" aria-modal="true" aria-label={t('auto_39522f76')} onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); if (!busy) setOpen(false); } }}>
            <BeautyShareChannel presets={appearancePresets} onExport={exportAppearancePreset} onImport={importAppearancePreset}
                initialCategory={surface} targetCharacterId={characterId} onBusyChange={setBusy} onBack={() => { if (!busy) setOpen(false); }} />
        </div>, document.body)}
    </div>;
}
