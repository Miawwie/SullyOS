import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { useOS } from '../context/OSContext';
import { UPDATE_READY_MESSAGE, webUpdateSession } from '../utils/webUpdateSession';
import { RELEASE_CHANNEL } from '../utils/releaseChannel';
import { CanaryBird } from './CanaryBird';
import './WebUpdateNotice.css';
import { useLanguage } from '../context/LanguageContext';

export default function WebUpdateNotice() {
  const { t } = useLanguage();
  const state = useSyncExternalStore(webUpdateSession.subscribe, webUpdateSession.getSnapshot, webUpdateSession.getSnapshot);
  const { sysOperation, suspendedCall, suspendedDate, activeApp } = useOS();
  const [confirming, setConfirming] = useState(false);
  useEffect(() => {
    webUpdateSession.setBlocked(sysOperation.status === 'processing' || Boolean(suspendedCall) || Boolean(suspendedDate) || activeApp === 'call');
    return () => webUpdateSession.setBlocked(false);
  }, [sysOperation.status, suspendedCall, suspendedDate, activeApp]);
  if (!state.available || state.dismissed) return null;
  return createPortal(
    <aside className="sully-web-update" data-channel={RELEASE_CHANNEL} role="region" aria-label={t('auto_570d2c0b')}>
      {RELEASE_CHANNEL === 'canary' && <CanaryBird size={34} mode={state.working ? 'fly' : 'idle'} className="sully-web-update-bird" />}
      <strong>{confirming ? t('auto_c32cd61d') : t('auto_b480b584')}</strong>
      <p>{confirming ? t('auto_4c329561') : t('auto_9d81c727')}</p>
      {state.message && state.message !== UPDATE_READY_MESSAGE && <p role="status">{state.message}</p>}
      <div>
        <button type="button" disabled={state.working} onClick={() => confirming ? void webUpdateSession.apply() : setConfirming(true)}>{state.working ? t('auto_30ea1651') : confirming ? t('auto_ab5c97a3') : t('auto_c0417a25')}</button>
        <button type="button" disabled={state.working} onClick={() => { setConfirming(false); webUpdateSession.dismiss(); }}>{t('auto_479fcc1c')}</button>
      </div>
    </aside>, document.body,
  );
}
