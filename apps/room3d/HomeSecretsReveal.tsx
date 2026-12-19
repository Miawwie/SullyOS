import React, {useEffect, useRef, useState} from 'react';
import {Envelope, Heart, Sparkle} from '@phosphor-icons/react';
import {markHomeSecretsSeen, readHomeSecrets, type HomeSecret} from '../../utils/homeSecrets';
import './homeSecretsReveal.css';
import { useLanguage } from '../../context/LanguageContext';

/** Snapshot on entry only; each paper needs explicit acknowledgement. */
export default function HomeSecretsReveal({charId, active, ready = true}: {charId: string; active: boolean; ready?: boolean}) {
  const { t } = useLanguage();
    const [secrets, setSecrets] = useState<HomeSecret[]>([]);
    const [index, setIndex] = useState(0);
    const [opened, setOpened] = useState(false);
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);
    const dialog = useRef<HTMLDialogElement>(null);
    const action = useRef<HTMLButtonElement>(null);
    const entry = useRef(0);
    const writing = useRef(false);
    useEffect(() => {
        const visit = ++entry.current;
        setSecrets([]); setIndex(0); setOpened(false); setError(''); setSaving(false); writing.current = false;
        if (active) readHomeSecrets(charId).then(rows => {
            if (entry.current === visit) setSecrets(rows.filter(row => !row.seen).slice(0, 2));
        }).catch(() => {if (entry.current === visit) setError(t('auto_ff5e45eb'));});
        return () => {++entry.current;};
    }, [charId, active]);
    const visible = active && ready && (!!secrets.length || !!error);
    useEffect(() => {
        const element = dialog.current;
        if (visible && element && !element.open) element.showModal();
        return () => {if (element?.open) element.close();};
    }, [visible]);
    useEffect(() => {if (visible) action.current?.focus();}, [visible, opened, index]);
    const acknowledge = async () => {
        const secret = secrets[index];
        if (!secret || !opened || writing.current) return;
        const visit = entry.current;
        writing.current = true; setSaving(true);
        try {
            await markHomeSecretsSeen(charId, [secret.id]);
            if (entry.current !== visit) return;
            setError('');
            if (index + 1 < secrets.length) setIndex(index + 1);
            else setSecrets([]);
        } catch {
            if (entry.current === visit) setError(t('auto_52830f1d'));
        } finally {
            if (entry.current === visit) {writing.current = false; setSaving(false);}
        }
    };
    if (!visible) return null;
    const secret = secrets[index];
    return <dialog ref={dialog} className="home-secret-dialog" aria-labelledby="home-secret-title" aria-describedby="home-secret-hint" onCancel={event => event.preventDefault()}>
        <div className="home-secret-bundle">
            <header className="home-secret-heading">
                <span className="home-secret-tag"><Envelope size={14}/>{' '}{t('auto_ed88fbec')}</span>
                <h2 id="home-secret-title">{t('auto_7c4b00e5')}</h2>
                <p id="home-secret-hint">{secret ? opened ? t('auto_cbff9c97') : t('auto_fc369d12') : t('auto_86e318f3')}</p>
            </header>
            {secret && <div className="home-secret-reading" key={secret.id}>
                {opened ? <article className="home-secret-paper" aria-label={t('auto_57caf776')}>
                    <div className="home-secret-paper-heading"><Sparkle size={17} weight="fill"/><span>{t('auto_57caf776')}</span><small>{index + 1} / {secrets.length}</small></div>
                    <p>{secret.text}</p>
                    <span className="home-secret-paper-sign" aria-hidden="true"><Heart size={20}/></span>
                </article> : <div className="home-secret-envelope" aria-hidden="true"><Envelope size={110} weight="duotone"/><span><Heart size={22} weight="fill"/></span></div>}
            </div>}
            {error && <p role="alert" className="home-secret-error">{error}</p>}
            <footer className="home-secret-footer">
                {secret ? <>
                    <span className="home-secret-progress">{opened ? t('auto_1d661254').split('{p}').join(String(index + 1)).split('{length}').join(String(secrets.length)) : t('auto_a8375b9c').split('{length}').join(String(secrets.length))}</span>
                    <button ref={action} type="button" disabled={saving} onClick={() => opened ? void acknowledge() : setOpened(true)}>
                        {saving ? t('auto_c16ed287') : !opened ? t('auto_f802cdd7') : index + 1 < secrets.length ? t('auto_14c364cd') : t('auto_743007b3')}
                    </button>
                </> : <button ref={action} type="button" onClick={() => setError('')}>{t('auto_cb3567d2')}</button>}
            </footer>
        </div>
    </dialog>;
}
