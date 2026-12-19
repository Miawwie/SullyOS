import React, { useRef, useState } from 'react';
import { useLocalBackHandler } from '../../hooks/useLocalBackHandler';
import { useLanguage } from '../../context/LanguageContext';

export default function WardrobeConfirmAction({ label, confirm, children, disabled, onConfirm }: {
    label: string;
    confirm: string;
    children: React.ReactNode;
    disabled?: boolean;
    onConfirm: () => Promise<void>;
}) {
  const { t } = useLanguage();
    const [open, setOpen] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const pending = useRef(false);
    const cancel = () => { if (!pending.current) setOpen(false); };
    useLocalBackHandler(() => { cancel(); return true; }, 65, open);

    const apply = async () => {
        if (pending.current) return;
        pending.current = true;
        setBusy(true);
        setError('');
        try {
            await onConfirm();
            setOpen(false);
        } catch (e) {
            setError(e instanceof Error ? e.message : t('auto_51d3cb57'));
        } finally {
            pending.current = false;
            setBusy(false);
        }
    };

    if (!open) return <button type="button" className="is-danger" disabled={disabled} onClick={() => { setError(''); setOpen(true); }}>{label}</button>;
    return <div className="wardrobe-inline-confirm" role="group" aria-label={confirm}>
        <p>{children}</p>
        {error && <p role="alert">{error}</p>}
        <button type="button" disabled={busy} onClick={cancel}>{t('cancel')}</button>
        <button type="button" className="is-danger" disabled={busy || disabled} onClick={apply}>{busy ? t('auto_1cac8ac7') : confirm}</button>
    </div>;
}
