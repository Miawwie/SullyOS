import React from 'react';
import { useLanguage } from '../../context/LanguageContext';

/** Keep the destination visible while the disconnected page is non-interactive. */
export default function AmsgConnectionGate({ connected, onConnect, description = '连接后即可配置角色和通知。', children }: {
  connected: boolean;
  onConnect: () => void;
  description?: string;
  children: React.ReactNode;
}) {
  const { t } = useLanguage();
  return <>
    {!connected && <div className="amsg-connect-notice" role="note">
      <div><strong>{t('auto_5d2eec87')}</strong><p>{description}</p></div>
      <button type="button" onClick={onConnect}>{t('auto_ce71d948')}{' '}<span aria-hidden="true">›</span></button>
    </div>}
    <fieldset disabled={!connected} aria-disabled={!connected || undefined} {...(!connected ? { inert: '' } : {})} className="amsg-connection-gated">
      {children}
    </fieldset>
  </>;
}
