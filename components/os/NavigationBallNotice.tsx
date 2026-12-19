import React, { useEffect, useId, useRef } from 'react';
import { X } from '@phosphor-icons/react';
import './NavigationBallNotice.css';
import { useLanguage } from '../../context/LanguageContext';

export const NAVIGATION_BALL_NOTICE_KEY = 'sullyos_navigation_ball_intro_v1_seen';
/** Use the existing release queue; only an explicit dismissal acknowledges this notice. */
export default function NavigationBallNotice({ onDone, onConfigure }: { onDone: () => void; onConfigure: () => void }) {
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
    try { localStorage.setItem(NAVIGATION_BALL_NOTICE_KEY, '1'); } catch { /* Closing must remain usable. */ }
    action();
  };
  return <dialog ref={dialog} className="navigation-ball-notice" aria-labelledby={titleId}
    onCancel={event => { event.preventDefault(); finish(onDone); }}>
    <button type="button" className="navigation-ball-notice-close" aria-label={t('auto_d82cc223')} onClick={() => finish(onDone)}><X size={20} /></button>
    <div className="navigation-ball-notice-symbol" aria-hidden="true"><span /></div>
    <p className="navigation-ball-notice-eyebrow">{t('auto_da0d23f6')}</p>
    <h2 id={titleId}>{t('auto_22d2a0ef')}</h2>
    <p>{t('auto_09c61b92')}</p>
    <ul>
      <li>{t('auto_28577cf1')}</li>
      <li>{t('auto_09abf50f')}</li>
      <li>{t('auto_825984b4')}</li>
    </ul>
    <footer><button type="button" onClick={() => finish(onDone)}>{t('auto_cb63c62e')}</button><button type="button" onClick={() => finish(onConfigure)}>{t('auto_1f2998c9')}</button></footer>
  </dialog>;
}
