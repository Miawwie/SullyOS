import { sarNpcContentEnabled } from '../../utils/vrWorld/sarNpcPreference';
import React, { useEffect, useRef, useState } from 'react';
import { PencilSimple } from '@phosphor-icons/react';
import { useOS } from '../../context/OSContext';
import { KANATA_TITLE_LIMIT, kanataTitleRevision, normalizeKanataTitle } from '../../utils/vrWorld/kanataTitle';
import { useLanguage } from '../../context/LanguageContext';

export function KanataTitleEditor({ ownerId, unlocked = true, earnedTitles = [] }: { ownerId: string; unlocked?:boolean; earnedTitles?:string[] }) {
  const { t } = useLanguage();
    const { userProfile, characters, updateCharacter, updateUserProfile } = useOS();
    const profile = ownerId === 'user' ? userProfile : characters.find(char => char.id === ownerId);
    const title = normalizeKanataTitle(profile?.vrState?.title);
    const [editing, setEditing] = useState(false), [draft, setDraft] = useState(''), [saving, setSaving] = useState(false), [error, setError] = useState('');
    const root = useRef<HTMLDivElement>(null), wasEditing = useRef(false);
    useEffect(() => { if (wasEditing.current && !editing) root.current?.querySelector('button')?.focus(); wasEditing.current = editing; }, [editing]);
    const length = Array.from(draft.trim()).length;
    const save = async (event: React.FormEvent) => {
        event.preventDefault(); if (!sarNpcContentEnabled() || saving || length > KANATA_TITLE_LIMIT) return;
        setSaving(true); setError('');
        const change = { title: normalizeKanataTitle(draft), titleRevision: kanataTitleRevision() };
        try {
            if (ownerId === 'user') await updateUserProfile(current => ({ vrState: { ...(current.vrState || { enabled: false }), ...change } }));
            else await updateCharacter(ownerId, current => ({ vrState: { ...(current.vrState || { enabled: false, intervalMinutes: 120 }), ...change } }));
            setEditing(false);
        } catch { setError(t('auto_da39f183')); }
        finally { setSaving(false); }
    };
    if (!sarNpcContentEnabled()) return null;
    if (!unlocked) return <div className="sar-title-editor"><p>{t('auto_d7191b3a')}</p></div>;
    return <div ref={root} className="sar-title-editor">
        {!editing ? <button type="button" aria-label={t('auto_797b17c5')} onClick={() => { setDraft(title); setError(''); setEditing(true); }}><span>{t('auto_c177aa33')}<strong>{title || t('auto_1781d3cf')}</strong></span><PencilSimple size={16}/></button>
            : <form onSubmit={save} onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); setEditing(false); } }}>
                <label htmlFor="kanata-title">{t('auto_c177aa33')}<small>{length} / {KANATA_TITLE_LIMIT}</small></label>
                <input id="kanata-title" aria-label={t('auto_c177aa33')} autoFocus value={draft} onChange={event => setDraft(event.target.value)} placeholder={t('auto_d9422add')} aria-invalid={length > KANATA_TITLE_LIMIT} disabled={saving}/>
                {earnedTitles.length > 0 && <label>{t('auto_cf3ca1f1')}<select aria-label={t('auto_463de9e3')} value="" onChange={event=>setDraft(event.target.value)}><option value="">{t('auto_8b1d0f73')}</option>{earnedTitles.map(t=><option key={t} value={t}>{t}</option>)}</select></label>}
                <p>{ownerId === 'user' ? t('auto_f95deaeb') : t('auto_4e30cb82')}</p>
                {error && <p role="alert">{error}</p>}
                <div><button type="button" disabled={saving} onClick={() => setEditing(false)}>{t('cancel')}</button><button type="submit" disabled={saving || length > KANATA_TITLE_LIMIT}>{saving ? t('auto_6644f061') : t('auto_c08e6794')}</button></div>
            </form>}
    </div>;
}
