import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useOS } from '../../context/OSContext';
import { beautyRequest } from '../../utils/beautyShareClient';
import { BEAUTY_USAGE_EVENT, beautyRepoDeviceId, dueBeautyRepo, markBeautyRepoPrompt, readBeautyUsage, setBeautyRepoDisabled } from '../../utils/beautyUsage';
import type { BeautyShare } from '../../utils/beautyShareContract';
import { BEAUTY_REPO_STATUS_EVENT, readBeautyRepoStatus, setBeautyRepoStatus } from '../../utils/beautyRepoStatus';
import Switch from '../os/Switch';
import Checkbox from '../os/Checkbox';
import { BEAUTY_CHECKBOX_CLASS } from './BeautyShareContents';
import './BeautySharePanel.css';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

const OPEN = 'sully-open-beauty-repo';
function useRepoStatus(code: string) {
  const [status, setStatus] = useState(() => readBeautyRepoStatus(code));
  useEffect(() => {
    const sync = () => setStatus(readBeautyRepoStatus(code)); sync();
    window.addEventListener(BEAUTY_REPO_STATUS_EVENT, sync); window.addEventListener('storage', sync);
    return () => { window.removeEventListener(BEAUTY_REPO_STATUS_EVENT, sync); window.removeEventListener('storage', sync); };
  }, [code]);
  return status;
}
export function BeautyRepoBadge({ share }: { share: BeautyShare }) {
  const { t } = useLanguage();
  const status = useRepoStatus(share.code);
  const [open, setOpen] = useState(false);
  return <><button type="button" className="wardrobe-repo-badge" onClick={() => setOpen(true)} aria-label={`${share.metadata.name}：${status ? '查看 Repo' : '待 Repo'}`}>
    {status === 'submitted' ? t('auto_b2b8941b') : status === 'manual' ? t('auto_67aa29e5') : t('auto_2b7d4958')}
  </button>{open && <BeautyRepoDialog share={share} onClose={() => setOpen(false)}/>}</>;
}
export function BeautyRepoLibrary() {
  const { t } = useLanguage();
  const [state, setState] = useState(readBeautyUsage);
  useEffect(() => { const sync = () => setState(readBeautyUsage()); window.addEventListener(BEAUTY_USAGE_EVENT, sync); return () => window.removeEventListener(BEAUTY_USAGE_EVENT, sync); }, []);
  // 只有一个开关，直接平铺，不再收进折叠区
  return <div className="beauty-repo-library">
    <label className="items-center justify-between !mt-0"><span className="text-sm font-medium text-[#344a3c]">{t('auto_e763bed6')}</span><Switch size="sm" aria-label={t('auto_e763bed6')} checked={!state.disabled} onChange={next => setBeautyRepoDisabled(!next)}/></label>
    <p>{t('auto_3c8a908e')}</p>
  </div>;
}
export default function BeautyRepoInvitation({ ready, blocked }: { ready: boolean; blocked: boolean }) {
  const { characters } = useOS();
  const [share, setShare] = useState<BeautyShare | null>(null);
  useEffect(() => {
    if (!ready) return;
    const open = (event: Event) => { const value = (event as CustomEvent<BeautyShare>).detail; if (value?.metadata && /^S-[A-F0-9]{12}$/.test(value.code)) setShare(value); };
    window.addEventListener(OPEN, open); return () => window.removeEventListener(OPEN, open);
  }, [ready]);
  useEffect(() => {
    if (!ready || blocked || share) return;
    let cancelled = false;
    const check = async () => {
      const claim = () => {
        if (cancelled || document.visibilityState !== 'visible' || document.querySelector('dialog[open], [role="dialog"], .sully-repo-overlay')) return;
        const item = dueBeautyRepo(readBeautyUsage(), Date.now(), ['collaboration', 'appearance', 'appearance:schedule', 'appearance:journal', 'chat:global', ...characters.map(c => 'chat:' + c.id)]);
        if (!item) return;
        try { markBeautyRepoPrompt(item.share.code); setShare(item.share); } catch { /* Without persistence, don't repeatedly prompt. */ }
      };
      if (navigator.locks) await navigator.locks.request('sully-beauty-repo-prompt', claim); else claim();
    };
    const run = () => { void check().catch(() => {}); };
    const timer = window.setTimeout(run, 2500); const interval = window.setInterval(run, 60_000);
    document.addEventListener('visibilitychange', run);
    return () => { cancelled = true; clearTimeout(timer); clearInterval(interval); document.removeEventListener('visibilitychange', run); };
  }, [ready, blocked, share, characters]);
  return share && ready ? <BeautyRepoDialog key={share.code} share={share} onClose={() => setShare(null)}/> : null;
}
export function BeautyRepoDialog({ share, onClose }: { share: BeautyShare; onClose: () => void }) {
  const { t } = useLanguage();
  const repoStatus = useRepoStatus(share.code);
  const dialog = useRef<HTMLDialogElement>(null);
  const requestId = useRef(crypto.randomUUID());
  const pendingBody = useRef<unknown>(null);
  const [signature, setSignature] = useState(''); const [message, setMessage] = useState('');
  const [mode, setMode] = useState<'invitation' | 'write' | 'platform' | 'done'>('invitation');
  const [consent, setConsent] = useState(false); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  useEffect(() => { dialog.current?.showModal(); return () => dialog.current?.close(); }, []);
  const submit = async () => {
    if (busy) return; setError('');
    if (!consent || !signature.trim() || !message.trim()) { setError(t('auto_8887490b')); return; }
    setBusy(true);
    try {
      // Keep the same payload and idempotency key after an uncertain network result.
      pendingBody.current ||= { code: share.code, revision: share.revision, requestId: requestId.current, deviceId: beautyRepoDeviceId(), signature: signature.trim(), message: message.trim(), consent: true };
      await beautyRequest('/repos', { method: 'POST', body: pendingBody.current });
      try { setBeautyRepoStatus(share.code, 'submitted'); markBeautyRepoPrompt(share.code); } catch { /* Server receipt already succeeded. */ }
      setMode('done');
    } catch (e) { setError(e instanceof Error ? e.message : t('auto_d31e41d3')); }
    finally { setBusy(false); }
  };
  return createPortal(<dialog ref={dialog} className="beauty-repo-dialog" onCancel={e => { e.preventDefault(); if (!busy) onClose(); }} aria-labelledby="beauty-repo-title">
    <div className="beauty-repo-paper"><header><span>{t('auto_79e04d8e')}</span><button disabled={busy} onClick={onClose} aria-label={t('auto_b7f5ab06')}>×</button></header>
      <p className="beauty-repo-eyebrow">{tx('{credit} 的作品', { credit: share.metadata.credit })}</p><h2 id="beauty-repo-title">{mode === 'done' ? t('auto_52ee49a9') : mode === 'write' ? t('auto_8468f792') : t('auto_bd5311a9')}</h2>
      <p className="beauty-repo-work">{share.metadata.name}</p>
      {mode === 'invitation' && <><p>{repoStatus === 'submitted' ? t('auto_05931743') : t('auto_196d8ac3')}</p><div className="beauty-repo-choices"><button className="primary" onClick={() => setMode('write')}>{repoStatus ? t('auto_c6fa359f') : t('auto_b11ae22c')}</button><button onClick={() => setMode('platform')}>{t('auto_29660bc2')}</button></div><button className="quiet" onClick={onClose}>{t('auto_f2a9a700')}</button></>}
      {mode === 'platform' && <><p>{t('auto_f483f315')}</p><strong>{share.metadata.platforms.join(' / ')}</strong><p className="beauty-share-message">{share.metadata.contact || t('auto_59e27e75')}</p><p>{tx('署名：{credit}', { credit: share.metadata.credit })}<br/>{tx('美化码：{code}', { code: share.code })}</p><button onClick={() => setMode('write')}>{t('auto_62653bb9')}</button></>}
      {(mode === 'invitation' || mode === 'platform') && repoStatus !== 'submitted' && <div className="beauty-repo-personal"><label className="beauty-share-check"><Checkbox className={BEAUTY_CHECKBOX_CLASS} checked={repoStatus === 'manual'} onChange={next => { try { setBeautyRepoStatus(share.code, next ? 'manual' : null); setError(''); } catch { setError(t('auto_07bec4fa')); } }}/>{t('auto_ac09f3b1')}</label><p className="beauty-repo-footnote">{t('auto_fa8105f6')}</p>{repoStatus === 'manual' && <p>{t('auto_ca010ab5')}</p>}{error && <p role="alert">{error}</p>}</div>}
      {mode === 'write' && <><p>{t('auto_a490451f')}</p><fieldset disabled={busy || !!pendingBody.current}><label>{t('auto_92df1f45')}<input autoComplete="off" value={signature} maxLength={60} placeholder={t('auto_8d3d074a')} onChange={e => setSignature(e.target.value)}/></label><label>{t('auto_f0f69f76')}<textarea rows={5} maxLength={1200} value={message} placeholder={t('auto_acf6b706')} onChange={e => setMessage(e.target.value)}/></label><small>{message.length} / 1200</small><label className="beauty-share-check"><Checkbox className={BEAUTY_CHECKBOX_CLASS} checked={consent} onChange={setConsent}/>{t('auto_5a583293')}</label></fieldset><p className="beauty-repo-footnote">{t('auto_27ff8e95')}</p>{error && <p role="alert" className="beauty-share-error">{error}</p>}{pendingBody.current && error && <p>{t('auto_b9640b72')}</p>}<button className="primary" disabled={busy || !consent || !signature.trim() || !message.trim()} onClick={submit}>{busy ? t('auto_10b2dbd5') : t('auto_311f0d42')}</button></>}
      {mode === 'done' && <><p>{t('auto_9b367a15')}</p><button className="primary" onClick={onClose}>{t('auto_fb723f57')}</button></>}
    </div>
  </dialog>, document.body);
}
