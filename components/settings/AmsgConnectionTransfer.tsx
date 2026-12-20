import { ApiTextarea, ApiInput, ApiSecretInput } from './ApiInput';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { ActiveMsg2GlobalConfig } from '../../types';
import { createAmsgConnectionCode, parseAmsgConnectionCode, verifyAmsgConnection, type AmsgConnection } from '../../utils/amsgConnectionCode';
import { discoverAmsgBackends, type ExistingAmsgBackend } from '../../utils/cfProvision';
import { useLocalBackHandler } from '../../hooks/useLocalBackHandler';
import { focusSettingsBackIfNeeded } from './SettingsDetailPage';
import { AmsgIcon } from './AmsgArtwork';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

export interface AmsgDiscoveryRequest { token: string; scriptName: string; }

export default function AmsgConnectionTransfer({ config, onApply, receive = false, initialToken = '', initialScriptName = 'sullyos-amsg', active = true, discoveryRequest, onDiscoveryStarted, onRestoreBackup, onRedeploy, intent = 'connect' }: {
  config: ActiveMsg2GlobalConfig; onApply: (connection: AmsgConnection) => Promise<void>; receive?: boolean; initialToken?: string; active?: boolean;
  discoveryRequest?: AmsgDiscoveryRequest | null; onDiscoveryStarted?: () => void;
  onRestoreBackup?: () => void;
  onRedeploy?: (token: string, backend: ExistingAmsgBackend) => Promise<void>;
  intent?: 'connect' | 'redeploy';
  initialScriptName?: string;
}) {
  const { t } = useLanguage();
  const [mode, setMode] = useState<'send' | 'receive' | null>(receive ? 'receive' : null);
  const [code, setCode] = useState('');
  const [preview, setPreview] = useState<AmsgConnection | null>(null);
  const [exportCode, setExportCode] = useState('');
  const [token, setToken] = useState(initialToken);
  const [scriptName, setScriptName] = useState(initialScriptName);
  const [found, setFound] = useState<ExistingAmsgBackend[] | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [discoveryOpen, setDiscoveryOpen] = useState(intent === 'redeploy');
  const [discoveryError, setDiscoveryError] = useState('');
  const [automaticDiscovery, setAutomaticDiscovery] = useState(false);
  const [focusTarget, setFocusTarget] = useState<'discovery' | 'results' | 'code' | null>(null);
  const [recovering, setRecovering] = useState(false);
  const [selectedAccount, setSelectedAccount] = useState('');
  const [pendingRedeploy, setPendingRedeploy] = useState<ExistingAmsgBackend | null>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const codeForm = useRef<HTMLDivElement>(null);
  const discovery = useRef<HTMLDetailsElement>(null);
  const discoveryStarted = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const section = useRef<HTMLElement>(null);
  useEffect(() => { if (active) focusSettingsBackIfNeeded(section.current); }, [active, mode, preview, exportCode]);
  useLocalBackHandler(() => {
    if (busy) return true;
    if (pendingRedeploy) { setPendingRedeploy(null); return true; }
    if (mode === 'receive' && preview) { setPreview(null); setError(''); return true; }
    if (mode === 'send' && exportCode) { setExportCode(''); setNotice(''); return true; }
    if (recovering && found?.length) { setRecovering(false); setDiscoveryOpen(true); setFocusTarget('results'); return true; }
    if (!receive && mode) { setMode(null); setError(''); return true; }
    return false;
  }, 40, active);
  const find = useCallback(async (lookupToken: string, lookupScriptName: string) => {
    setBusy(true); setDiscoveryError(''); setFound(null); setWarnings([]);
    try {
      const result = await discoverAmsgBackends(
        lookupToken,
        lookupScriptName.trim(),
        ...(config.useRelay ? [{ useRelay: config.useRelay, relayToken: config.relayToken }] : []),
      );
      setFound(result.backends); setWarnings(result.warnings); setToken(lookupToken);
      setSelectedAccount(result.backends.length === 1 ? result.backends[0].account.id : '');
      setRecovering(false); setPendingRedeploy(null); setFocusTarget(result.backends.length ? 'results' : 'discovery');
    }
    catch (e) { setDiscoveryError(e instanceof Error ? e.message : '查找失败，请稍后重试。'); }
    finally { setBusy(false); }
  }, []);
  useEffect(() => {
    // A deployment collision hands off one lookup. Tab changes and StrictMode
    // effect replays must not send it again or retain a second copy of the token.
    if (!active || !discoveryRequest || discoveryStarted.current) return;
    discoveryStarted.current = true;
    setMode('receive'); setDiscoveryOpen(true); setAutomaticDiscovery(true); setFocusTarget('discovery');
    setToken(discoveryRequest.token); setScriptName(discoveryRequest.scriptName);
    void find(discoveryRequest.token, discoveryRequest.scriptName);
    onDiscoveryStarted?.();
  }, [active, discoveryRequest, find, onDiscoveryStarted]);
  useEffect(() => {
    if (!active || !focusTarget) return;
    // Run after the parent has reset the connection page's scroll position.
    const frame = requestAnimationFrame(() => {
      const target = focusTarget === 'results' ? resultsRef.current : focusTarget === 'code' ? codeForm.current : discovery.current;
      const control = focusTarget === 'code' ? target?.querySelector('textarea') : focusTarget === 'discovery' ? target?.querySelector('summary') : target;
      control?.focus({ preventScroll: true }); target?.scrollIntoView?.({ block: 'start' });
      setFocusTarget(null);
    });
    return () => cancelAnimationFrame(frame);
  }, [active, focusTarget]);
  const apply = async () => {
    if (!preview) return;
    setBusy(true); setError('');
    try {
      const checked = parseAmsgConnectionCode(createAmsgConnectionCode(preview));
      await verifyAmsgConnection(checked, { useRelay: config.useRelay, relayToken: config.relayToken });
      await onApply(checked);
      setCode(''); setToken(''); setPreview(null); setMode(null); setNotice(t('auto_a4515a2e'));
    } catch (e) { setError(e instanceof Error ? e.message : t('auto_82550c74')); }
    finally { setBusy(false); }
  };
  return <section ref={section} className="amsg-transfer">
    {!receive && <>
      <h3>{t('auto_beb87e6c')}</h3>
      <p className="amsg-caption">{t('auto_d0ced69f')}</p>
      <div className="amsg-action-list">
        <button type="button" disabled={busy || !config.initializedAt} onClick={() => { setMode('send'); setError(''); }}><span>{t('auto_041f3c03')}<small>{t('auto_c4248672')}</small></span><span aria-hidden>↗</span></button>
        <button type="button" disabled={busy} onClick={() => { setMode('receive'); setExportCode(''); setError(''); }}><span>{t('auto_da1ae2a1')}<small>{t('auto_c882b0fb')}</small></span><span aria-hidden>→</span></button>
      </div>
    </>}
    {mode === 'send' && <div className="amsg-transfer-form">
      <p>{t('auto_af5f5db7')}</p>
      <button type="button" className="amsg-button-primary" onClick={() => {
        try { setExportCode(createAmsgConnectionCode(config)); setError(''); } catch (e) { setError((e as Error).message); }
      }}>{t('auto_bb035ec4')}</button>
      {exportCode && <><textarea aria-label={t('auto_ffe337bd')} readOnly value={exportCode} rows={3} spellCheck={false} />
        <button type="button" className="amsg-button-secondary" onClick={async () => {
          try { await navigator.clipboard.writeText(exportCode); setNotice(t('auto_4a73c1c3')); }
          catch { setError(t('auto_bcf60250')); }
        }}>{t('auto_698b26e4')}</button><button type="button" className="amsg-text-button" onClick={() => setExportCode('')}>{t('auto_b3754b55')}</button></>}
    </div>}
    {mode === 'receive' && <div className="amsg-transfer-form">
      {((!found?.length && intent === 'connect') || recovering) && <div ref={codeForm} className="amsg-transfer-form">
      <h3>{t('auto_ec9a2c65')}</h3>
      <p>{t('auto_0d78f6ea')}</p>
      <ApiTextarea aria-label={t('auto_919c4473')} placeholder="SULLY-AMSG2:…" value={code} rows={3} disabled={busy} onChange={e => { setCode(e.target.value); setPreview(null); setError(''); }} />
      {!preview ? <button type="button" className="amsg-button-primary" disabled={busy || !code.trim()} onClick={() => {
        try { setPreview(parseAmsgConnectionCode(code)); setError(''); } catch (e) { setError((e as Error).message); }
      }}>{t('auto_bfc6666a')}</button> : <div className="amsg-connection-preview">
        <span className="amsg-eyebrow">{t('auto_99c9f740')}</span><strong className="break-all">{preview.workerUrl.replace(/^https:\/\//, '')}</strong>
        <label>{t('auto_bed5887a')}<ApiInput type="url" value={preview.workerUrl} disabled={busy} onChange={e => setPreview({ ...preview, workerUrl: e.target.value })} /></label>
        <p>{t('auto_24c9c3b9')}</p>
        <p>{t('auto_69efb300')}</p>
        <button type="button" className="amsg-button-primary" disabled={busy} onClick={() => {
          try { parseAmsgConnectionCode(createAmsgConnectionCode(preview)); void apply(); } catch (e) { setError((e as Error).message); }
        }}>{busy ? t('auto_703c7fdd') : t('auto_c63276f3')}</button>
      </div>}
      {recovering && <button type="button" className="amsg-text-button" disabled={busy} onClick={() => { setRecovering(false); setPreview(null); setDiscoveryOpen(true); setFocusTarget('results'); }}>{t('auto_7d25727e')}</button>}
      </div>}
      {!recovering && <details ref={discovery} className="amsg-disclosure amsg-details" open={discoveryOpen} onToggle={event => setDiscoveryOpen(event.currentTarget.open)}><summary>{intent === 'redeploy' ? t('auto_0125bb48') : automaticDiscovery ? t('auto_9f8f65db') : t('auto_98dccdf3')}<AmsgIcon name="chevron" className="amsg-details-chevron ml-auto" /></summary>
        {found?.length ? <div ref={resultsRef} tabIndex={-1} className="amsg-discovery-actions" aria-label={t('auto_1414691a')}>
          <h4>{tx('找到 {length} 个已有后台', { length: found.length })}</h4>
          {found.length > 1 && <label>{t('auto_1bd9be3d')}<select aria-label={t('auto_a53e9d19')} disabled={busy || !!pendingRedeploy} value={selectedAccount} onChange={event => setSelectedAccount(event.target.value)}><option value="">{t('auto_107c18a5')}</option>{found.map(item => <option key={item.account.id} value={item.account.id}>{item.account.name} · {item.scriptName}</option>)}</select></label>}
          {found.filter(item => item.account.id === selectedAccount).map(item => <div key={item.account.id} className="amsg-discovered-backend"><strong>{item.account.name} · {item.scriptName}</strong>{item.urls.map(url => <p key={url}>{url}</p>)}{item.redeploying && <p>{t('auto_cee0ae37')}</p>}</div>)}
          {pendingRedeploy ? <div className="amsg-redeploy-confirm" aria-label={t('auto_bde842b4')}>
            <h4>{tx('重新部署 {scriptName}？', { scriptName: pendingRedeploy.scriptName })}</h4>
            <p>{t('auto_eb7ef4a3')}</p>
            <p className="amsg-caption">{t('auto_79318c43')}</p>
            <p className="amsg-caption">{t('auto_8d5d4177')}</p>
            <button type="button" className="amsg-button-primary" disabled={busy} onClick={async () => {
              if (!onRedeploy || !token) return;
              setBusy(true); setDiscoveryError('');
              try { await onRedeploy(token, pendingRedeploy); }
              catch (error) { setDiscoveryError(error instanceof Error ? error.message : '未能开始重新部署，请重试。'); }
              finally { setBusy(false); }
            }}>{busy ? t('auto_572335f8') : t('auto_2696d553')}</button>
            <button type="button" className="amsg-button-secondary" disabled={busy} onClick={() => setPendingRedeploy(null)}>{t('auto_8c8cab74')}</button>
          </div> : <>
            <p className="amsg-caption">{intent === 'redeploy' ? t('auto_a241a18d') : t('auto_2d1cade4')}</p>
            {intent === 'connect' && !found.find(item => item.account.id === selectedAccount)?.redeploying && <><button type="button" className="amsg-button-primary" disabled={busy} onClick={() => { setRecovering(true); setFocusTarget('code'); }}>{t('auto_38b7146c')}</button>
            {onRestoreBackup && <button type="button" className="amsg-button-secondary" disabled={busy} onClick={onRestoreBackup}>{t('auto_89694108')}</button>}</>}
            {onRedeploy && <button type="button" className={intent === 'redeploy' || found.find(item => item.account.id === selectedAccount)?.redeploying ? 'amsg-button-primary' : 'amsg-button-secondary'} disabled={busy || !selectedAccount || !token} onClick={() => setPendingRedeploy(found.find(item => item.account.id === selectedAccount) || null)}>{found.find(item => item.account.id === selectedAccount)?.redeploying ? t('auto_7f48dd12') : t('auto_9d778fce')}</button>}
            {found.length > 1 && !selectedAccount && <p className="amsg-caption">{t('auto_b3e19c76')}</p>}
            <button type="button" className="amsg-text-button" disabled={busy} onClick={() => { setFound(null); setWarnings([]); setFocusTarget('discovery'); }}>{t('auto_16aa8c50')}</button>
          </>}
          <p className="amsg-caption">{t('auto_1d166d44')}</p>
        </div> : <>
        <div className="amsg-transfer-form">
          {automaticDiscovery && <p className="amsg-caption">{t('auto_0baa5f52')}</p>}
          <p>{t('auto_7c3e9785')}</p>
          <label>Cloudflare API Token<ApiSecretInput value={token} disabled={busy} onApply={next => { setToken(next); setFound(null); setWarnings([]); }} placeholder={t('auto_197f63d2')} /></label>
          <label>{t('auto_7ac319eb')}<ApiInput value={scriptName} disabled={busy} onChange={e => { setScriptName(e.target.value); setFound(null); setWarnings([]); }} /></label>
          <p className="amsg-caption">{t('auto_8b191e24')}</p>
          <button type="button" className="amsg-button-secondary" disabled={busy || !token.trim()} onClick={() => void find(token, scriptName)}>{busy ? t('auto_5e04ab71') : t('auto_62d385dc')}</button>
          {found && <div role="status" className="amsg-discovery-results">
            <h4>{found.length ? t('auto_b602ee79').split('{length}').join(String(found.length)) : t('auto_3ba1f3e1')}</h4>
            {found.map(item => <div key={item.account.id}><strong>{item.account.name} · {item.scriptName}</strong>{item.urls.length ? item.urls.map(url => <p key={url} className="break-all">{url}</p>) : <p>{t('auto_6e61036c')}</p>}</div>)}
            <p>{found.length ? t('auto_c32f0091') : t('auto_79b1affc')}</p>
          </div>}
        </div>
        </>}
        {discoveryError && <p role="alert" className="amsg-form-error">{discoveryError}</p>}
        {warnings.map(warning => <p key={warning} role="status">{warning}</p>)}
      </details>}
      {intent === 'connect' && (!found?.length || recovering) && <details className="amsg-disclosure amsg-details"><summary>{t('auto_7a87cfa2')}<AmsgIcon name="chevron" className="amsg-details-chevron ml-auto" /></summary><p>{t('auto_fdc650fd')}</p>{onRestoreBackup && <button type="button" className="amsg-button-secondary" disabled={busy} onClick={onRestoreBackup}>{t('auto_89694108')}</button>}<p>{t('auto_6a4edfe5')}</p></details>}
    </div>}
    {error && <p role="alert" className="amsg-form-error">{error}</p>}
    {notice && <p role="status" className="amsg-form-notice">{notice}</p>}
  </section>;
}
