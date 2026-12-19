import React, { useState } from 'react';
import { useOS } from '../../context/OSContext';
import { listUserSpaces, SESSION_SPACE_ID, saveUserSpaces, isUserSpaceDeleting, type UserSpace } from '../../utils/userSpaces';
import { createUserSpace, switchUserSpace, persistSpaceCatalog } from '../../utils/userSpaceData';
import UserSpaceDeleteDialog from './UserSpaceDeleteDialog';
import { useLanguage } from '../../context/LanguageContext';

export default function UserSpacePanel() {
  const { t } = useLanguage();
    const { userProfile, addToast } = useOS();
    const [spaces, setSpaces] = useState(listUserSpaces);
    const [name, setName] = useState('');
    const [busy, setBusy] = useState(false);
    const [managing, setManaging] = useState(false);
    const [deleting, setDeleting] = useState<UserSpace | null>(null);
    const run = async (action: () => Promise<void>) => {
        setBusy(true);
        try { await action(); } catch (e) { addToast(e instanceof Error ? e.message : t('auto_09e424b5'), 'error'); }
        finally { setBusy(false); }
    };
    return <section className="bg-white rounded-2xl p-5 border border-slate-100 space-y-3">
        <div className="flex items-center justify-between"><h2 className="font-bold text-sm text-slate-700">{t('auto_4ed43f5a')}</h2><button disabled={busy} onClick={() => setManaging(!managing)} className="text-xs text-slate-400 py-1">{managing ? t('auto_33246f6a') : t('auto_b0c8dfa0')}</button></div>
        <p className="text-xs text-slate-500 leading-relaxed">{t('auto_7a833a94')}</p>
        <div className="flex flex-wrap gap-2">{spaces.map(space => <button key={space.id} disabled={busy || space.id === SESSION_SPACE_ID || isUserSpaceDeleting(space.id)}
            onClick={() => void run(async () => {
                saveUserSpaces(listUserSpaces().map(s => s.id === SESSION_SPACE_ID ? { ...s, name: userProfile.name || s.name } : s));
                await switchUserSpace(space.id);
            })}
            className={`px-3 py-2 rounded-xl text-xs ${space.id === SESSION_SPACE_ID ? 'bg-primary text-white' : 'bg-slate-100 text-slate-700'}`}>
            {space.id === SESSION_SPACE_ID ? userProfile.name || space.name : space.name}{space.id === SESSION_SPACE_ID ? t('auto_97408d8b') : isUserSpaceDeleting(space.id) ? t('auto_dece5c6c') : ''}</button>)}</div>
        {managing && <div className="space-y-2 border-t border-slate-100 pt-3">
            <p className="text-xs text-slate-400">{t('auto_4e152909')}</p>
            {spaces.filter(s => s.id !== SESSION_SPACE_ID).map(space => <div key={space.id} className="flex items-center justify-between gap-3 text-sm"><span className="truncate">{space.name}</span><button disabled={busy || spaces.length < 2} onClick={() => setDeleting(space)} className="shrink-0 text-xs text-red-500 py-2">{isUserSpaceDeleting(space.id) ? t('auto_36deef9a') : t('auto_bcfca951')}</button></div>)}
        </div>}
        <div className="flex gap-2"><input aria-label={t('auto_ef0ca8ff')} value={name} onChange={e => setName(e.target.value)} maxLength={60} placeholder={t('auto_ef0ca8ff')} className="min-w-0 flex-1 bg-slate-50 rounded-xl px-3 py-2 text-sm" />
            <button disabled={busy || !name.trim()} className="px-3 py-2 rounded-xl bg-slate-800 text-white text-xs disabled:opacity-40" onClick={() => void run(async () => {
                saveUserSpaces(listUserSpaces().map(s => s.id === SESSION_SPACE_ID ? { ...s, name: userProfile.name || s.name } : s));
                const created = await createUserSpace(name);
                setSpaces(listUserSpaces()); setName(''); await persistSpaceCatalog(); await switchUserSpace(created.id);
            })}>{busy ? t('auto_1cac8ac7') : t('auto_761d5304')}</button></div>
        <p className="text-[11px] text-slate-400">{t('auto_9ca134c3')}</p>
        {deleting && <UserSpaceDeleteDialog key={deleting.id} space={deleting} onClose={() => { setDeleting(null); setSpaces(listUserSpaces()); }} onDeleted={result => {
            setDeleting(null); setSpaces(listUserSpaces());
            addToast(result.cloudPending ? t('auto_367a98fe') : t('auto_b8e81df0'), 'success');
            if (result.assetsRetained) addToast(t('auto_c6e378bd'), 'info');
        }} />}
    </section>;
}
