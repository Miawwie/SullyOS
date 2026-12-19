import React, { useEffect, useId, useRef } from 'react';
import { MapPin, X } from '@phosphor-icons/react';
import { useLocalBackHandler } from '../../hooks/useLocalBackHandler';
import './NavigationBallNotice.css';
import { useLanguage } from '../../context/LanguageContext';

export const USER_LOCATION_NOTICE_KEY = 'sullyos_real_location_intro_v1_seen';

/** Opening this announcement never enables the feature or requests a location. */
export default function UserLocationNotice({ onDone, onConfigure }: { onDone: () => void; onConfigure: () => void }) {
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
    try { localStorage.setItem(USER_LOCATION_NOTICE_KEY, '1'); } catch { /* Closing must remain usable. */ }
    action();
  };
  useLocalBackHandler(() => { finish(onDone); return true; }, 100);
  return <dialog ref={dialog} className="navigation-ball-notice" aria-labelledby={titleId}
    onCancel={event => { event.preventDefault(); finish(onDone); }}>
    <button type="button" className="navigation-ball-notice-close" aria-label={t('auto_b424098c')} onClick={() => finish(onDone)}><X size={20} /></button>
    <div className="navigation-ball-notice-symbol" aria-hidden="true"><MapPin size={30} color="white" /></div>
    <p className="navigation-ball-notice-eyebrow">{t('auto_932cc373')}</p>
    <h2 id={titleId}>{t('auto_54d80515')}</h2>
    <p>{t('auto_da6e5aea')}</p>
    <ul>
      <li>{t('auto_373ae734')}{' '}<strong>{t('auto_5fdba5bb')}</strong>。</li>
      <li>{t('auto_dc40fbc0')}<br /><b>{t('auto_7df16cf1')}</b>。</li>
    </ul>
    <footer><button type="button" onClick={() => finish(onDone)}>{t('auto_cb63c62e')}</button><button type="button" onClick={() => finish(onConfigure)}>{t('auto_1f2998c9')}</button></footer>
  </dialog>;
}
