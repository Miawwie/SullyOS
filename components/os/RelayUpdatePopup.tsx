import React, { useEffect, useId, useRef } from 'react';
import { PlugsConnected, X } from '@phosphor-icons/react';
import { useLocalBackHandler } from '../../hooks/useLocalBackHandler';
import { classifyWebDeployment } from '../../utils/deploymentSource';
import './NavigationBallNotice.css';
import { useLanguage } from '../../context/LanguageContext';

export const RELAY_UPDATE_KEY = 'sullyos_update_amsg2_relay_v1_seen';

/**
 * 二改网页用不了官方中转（见 docs/amsg2-relay.md「只给官方渠道用」），就别给它们推这条。
 * shortcut: 只按网址同步判断，APK 一律当官方；重签的二改 APK 也会看到，设置里的开关照样拦着
 */
export const shouldOfferRelayNotice = (href: string): boolean => classifyWebDeployment(href) !== 'unofficial';

export default function RelayUpdatePopup({ onDone, onVisit }: { onDone: () => void; onVisit: () => void }) {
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
        try { localStorage.setItem(RELAY_UPDATE_KEY, '1'); } catch { /* 存不进去也得能关掉 */ }
        action();
    };
    useLocalBackHandler(() => { finish(onDone); return true; }, 100);
    return <dialog ref={dialog} className="navigation-ball-notice" aria-labelledby={titleId}
        onCancel={event => { event.preventDefault(); finish(onDone); }}>
        <button type="button" className="navigation-ball-notice-close" aria-label={t('auto_1780b244')} onClick={() => finish(onDone)}><X size={20} /></button>
        <div className="navigation-ball-notice-symbol" aria-hidden="true"><PlugsConnected size={30} color="white" /></div>
        <p className="navigation-ball-notice-eyebrow">{t('auto_382062cc')}</p>
        <h2 id={titleId}>{t('auto_62bf2a72')}</h2>
        <p>{t('auto_4eb7dfc0')}<br />{t('auto_3331be4f')}</p>
        <ul>
            <li><strong>{t('auto_faacfcad')}</strong>{t('auto_9017accf')}</li>
            <li><strong>{t('auto_f0d72121')}</strong>{t('auto_51f0a777')}</li>
            <li><strong>{t('auto_6a0c9c20')}</strong>{t('auto_a57a2b0a')}</li>
            <li><strong>{t('auto_9ab965e3')}</strong>{t('auto_38539bdc')}</li>
        </ul>
        <footer><button type="button" onClick={() => finish(onDone)}>{t('auto_cb63c62e')}</button><button type="button" onClick={() => finish(onVisit)}>{t('auto_3610d9c5')}</button></footer>
    </dialog>;
}
