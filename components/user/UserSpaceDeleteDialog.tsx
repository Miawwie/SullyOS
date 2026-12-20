import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import type { UserSpace } from '../../utils/userSpaces';
import { deleteUserSpace } from '../../utils/userSpaceDeletion';
import { setVisibleTimeout } from '../../utils/visibleTimeout';
import { useLocalBackHandler } from '../../hooks/useLocalBackHandler';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

export default function UserSpaceDeleteDialog({ space, onClose, onDeleted }: {
    space: UserSpace;
    onClose: () => void;
    onDeleted: (result: Awaited<ReturnType<typeof deleteUserSpace>>) => void;
}) {
  const { t } = useLanguage();
    const [stage, setStage] = useState(1);
    const [remaining, setRemaining] = useState(10);
    const [busy, setBusy] = useState(false);
    const [progress, setProgress] = useState('');
    const [error, setError] = useState('');
    useEffect(() => {
        if (remaining > 0 && !busy) return setVisibleTimeout(() => setRemaining(n => n - 1), 1000);
    }, [remaining, stage, busy]);
    useLocalBackHandler(() => { if (!busy) onClose(); return true; }, 80, true);
    return createPortal(<div className="fixed inset-0 z-[260] bg-black/45 flex items-center justify-center p-5">
        <div role="alertdialog" aria-modal="true" aria-labelledby="delete-user-title" aria-describedby="delete-user-description" className="bg-white text-slate-800 w-full max-w-sm rounded-2xl p-5 space-y-4">
            <p className="text-xs font-medium text-red-500">{tx('删除用户 · {stage} / 2', { stage })}</p>
            <h2 id="delete-user-title" className="text-lg font-bold break-words">{stage === 1 ? t('auto_3755f56f') : t('auto_106ee3fc')}「{space.name}」？</h2>
            <div id="delete-user-description" className="text-sm text-slate-600 leading-relaxed space-y-2">
                {stage === 1 ? <><p>{t('auto_19df90d9')}</p><p>{t('auto_a899f7d7')}</p></>
                    : <><p className="text-red-600 font-medium">{t('auto_42da57dd')}</p><p>{t('auto_42c4e270')}</p><p>{t('auto_4987369a')}</p></>}
            </div>
            {error && <p role="alert" className="text-xs text-red-600">{error}</p>}
            {busy && <p role="status" className="text-xs text-slate-500">{progress || t('auto_07ade69f')}</p>}
            <div className="flex gap-3">
                <button autoFocus disabled={busy} onClick={onClose} className="flex-1 rounded-xl py-3 text-sm bg-slate-100 disabled:opacity-40">{t('cancel')}</button>
                <button disabled={busy || remaining > 0} className="flex-1 rounded-xl py-3 text-sm bg-red-600 text-white disabled:opacity-40" onClick={async () => {
                    if (remaining > 0 || busy) return;
                    if (stage === 1) { setStage(2); setRemaining(10); return; }
                    setBusy(true); setError('');
                    try { onDeleted(await deleteUserSpace(space.id, setProgress)); }
                    catch (failure) { setError(failure instanceof Error ? failure.message : t('auto_a5eae00e')); setStage(1); setRemaining(10); setBusy(false); }
                }}>{busy ? t('auto_91647936') : `${stage === 1 ? '继续' : '永久删除'}${remaining > 0 ? `（${remaining}s）` : ''}`}</button>
            </div>
        </div>
    </div>, document.body);
}
