import React, { useEffect, useId, useRef } from 'react';
import { Users, X } from '@phosphor-icons/react';
import { useLocalBackHandler } from '../../hooks/useLocalBackHandler';
import './NavigationBallNotice.css';
import { useLanguage } from '../../context/LanguageContext';

export const USER_SPACES_UPDATE_KEY = 'sullyos_update_user_spaces_v1_seen';

/** A shared, explicit acknowledgement; opening the notice never creates or switches a user. */
export default function UserSpacesUpdatePopup({ onDone, onVisit }: { onDone: () => void; onVisit: () => void }) {
  const { t } = useLanguage();
    const dialog = useRef<HTMLDialogElement>(null), finished = useRef(false);
    const titleId = useId();
    useEffect(() => {
        const node = dialog.current; node?.showModal();
        return () => node?.close();
    }, []);
    const finish = (action: () => void) => {
        if (finished.current) return;
        finished.current = true;
        try { localStorage.setItem(USER_SPACES_UPDATE_KEY, '1'); } catch { /* Storage failure must not trap the user. */ }
        action();
    };
    useLocalBackHandler(() => { finish(onDone); return true; }, 100);
    return <dialog ref={dialog} className="navigation-ball-notice" aria-labelledby={titleId}
        onCancel={event => { event.preventDefault(); finish(onDone); }}>
        <button type="button" className="navigation-ball-notice-close" aria-label={t('auto_67e4c38c')} onClick={() => finish(onDone)}><X size={20} /></button>
        <div className="navigation-ball-notice-symbol" aria-hidden="true"><Users size={30} color="white" /></div>
        <p className="navigation-ball-notice-eyebrow">{t('auto_382062cc')}</p>
        <h2 id={titleId}>{t('auto_76246ca9')}</h2>
        <p>{t('auto_b48568c0')}<br />{t('auto_d9fda830')}</p>
        <ul>
            <li><strong>{t('auto_9b220028')}</strong>{t('auto_5f77e2a3')}</li>
            <li><strong>{t('auto_23cc23ae')}</strong>{t('auto_da416a1c')}</li>
            <li><strong>{t('auto_85d63a7c')}</strong>{t('auto_0bc4ab7f')}</li>
            <li><strong>{t('auto_d4d75bb5')}</strong>{t('auto_7bc5fa7a')}</li>
            <li><strong>{t('auto_6c235e3a')}</strong>{t('auto_4d74c1dc')}</li>
        </ul>
        <footer><button type="button" onClick={() => finish(onDone)}>{t('auto_cb63c62e')}</button><button type="button" onClick={() => finish(onVisit)}>{t('auto_af29d0e6')}</button></footer>
    </dialog>;
}
