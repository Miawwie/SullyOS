import React, { useEffect, useId, useRef, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { useLocalBackHandler } from '../../hooks/useLocalBackHandler';
import { closeInstantChatSendHelp, getInstantChatSendHelp, subscribeInstantChatSendHelp } from '../../utils/instantChatSendHelp';
import './chatSendProgress.css';
import { useLanguage } from '../../context/LanguageContext';

/** One shared, on-demand help dialog; no chat content, credentials or request state are stored here. */
export default function InstantChatSendHelp() {
  const { t } = useLanguage();
    const reason = useSyncExternalStore(subscribeInstantChatSendHelp, getInstantChatSendHelp, () => null);
    const dialog = useRef<HTMLDialogElement>(null);
    const titleId = useId();
    useEffect(() => {
        if (!reason) return;
        const element = dialog.current;
        element?.showModal();
        return () => { element?.close(); };
    }, [reason]);
    useLocalBackHandler(() => { closeInstantChatSendHelp(); return true; }, 160, !!reason);
    if (!reason) return null;
    return createPortal(<dialog ref={dialog} className="instant-send-help" aria-labelledby={titleId}
        onCancel={event => { event.preventDefault(); closeInstantChatSendHelp(); }}>
        <h3 id={titleId}>{t('auto_32cb9b4e')}</h3>
        <div className="instant-send-demo" role="img" aria-label={t('auto_f13cab85')}>
            <div className="instant-send-demo-bubble">{t('auto_56e43b79')}</div>
            <div className="instant-send-demo-meta"><span className="instant-send-demo-working">{t('auto_d948e6a3')}<span>···</span></span><span>12:30</span></div>
            <div className="instant-send-demo-caption">{t('auto_f896ddaf')}</div>
        </div>
        {reason === 'local' && <p className="instant-send-help-notice">{t('auto_ab37a8ff')}</p>}
        {reason === 'failed' && <p className="instant-send-help-notice">{t('auto_3e41bd10')}</p>}
        <p>{t('auto_fc314a7d')}<strong>{t('auto_c9e4b463')}</strong>。</p>
        <p><strong>{t('auto_a582e9db')}</strong></p>
        <button type="button" className="instant-send-help-close" onClick={closeInstantChatSendHelp}>{t('auto_cb63c62e')}</button>
    </dialog>, document.body);
}
