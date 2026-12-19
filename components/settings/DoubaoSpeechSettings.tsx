import { ApiSecretInput } from './ApiInput';
import React, { useState } from 'react';
import type { CompanionSttConfig } from '../../types';
import { normalizeApiCredential } from '../../utils/apiConfigNormalize';
import { testCompanionStt } from '../../utils/companion/apiTests';
import { CompanionApiTest } from '../companion/CompanionApiTest';
import { useLanguage } from '../../context/LanguageContext';

/** Keep credential drafts in the parent settings form so every save path sees the same values. */
export function useDoubaoSpeechDraft(config?: CompanionSttConfig) {
  const [key, setKey] = useState('');
  const [clear, setClear] = useState(false);
  const [spec, setSpec] = useState<CompanionSttConfig['resourceId']>();
  const reset = () => { setKey(''); setClear(false); setSpec(undefined); };
  React.useEffect(reset, [config?.apiKey, config?.resourceId]);
  const resourceId = spec ?? config?.resourceId ?? 'volc.seedasr.sauc.duration';
  const apiKey = normalizeApiCredential(key) || (clear ? '' : config?.apiKey ?? '');
  const savedMode = apiKey ? config?.provider ?? 'browser' : 'browser';
  const configDraft: CompanionSttConfig = { provider: savedMode, resourceId, apiKey };
  return { key, setKey, clear, setClear, resourceId, setSpec, reset, configDraft,
    edited: Boolean(key || clear || spec), hasSavedKey: Boolean(config?.apiKey) };
}

export function DoubaoSpeechSettings({ form, save, beforeTest }: {
  form: ReturnType<typeof useDoubaoSpeechDraft>;
  save(config: CompanionSttConfig): void;
  beforeTest?(): void;
}) {
  const { t } = useLanguage();
  const { key, setKey, clear, setClear, resourceId, setSpec, configDraft } = form;
  const draft: CompanionSttConfig = { ...configDraft, provider: 'doubao' };
  const apiKey = draft.apiKey;
  const [message, setMessage] = useState('');
  return <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-700">
    <strong>{t('auto_73c99557')}</strong>
    <label className="block">{t('auto_3b37d4c4')}<ApiSecretInput aria-label={t('auto_3b37d4c4')}
      className="mt-1 block w-full rounded border p-2" value={key} onApply={next => setKey(next)}
      placeholder={form.hasSavedKey ? t('auto_e26354c0') : t('auto_36e15f92')}/></label>
    {form.hasSavedKey && <label className="flex gap-2"><input type="checkbox" checked={clear} onChange={e => setClear(e.target.checked)}/>{t('auto_e11e3527')}</label>}
    <label className="block">{t('auto_67eeb329')}<select aria-label={t('auto_683a9b0a')} className="ml-2 rounded border p-1" value={resourceId} onChange={e => setSpec(e.target.value as typeof resourceId)}>
      <option value="volc.seedasr.sauc.duration">{t('auto_8be9442f')}</option><option value="volc.seedasr.sauc.concurrent">{t('auto_ddc4ddac')}</option>
    </select></label>
    <div className="flex flex-wrap gap-3 text-primary underline">
      <a href="https://console.volcengine.com/speech/new/overview" target="_blank" rel="noreferrer">{t('auto_9d8321b1')}</a>
      <a href="https://console.volcengine.com/speech/new/setting/apikeys?projectName=default" target="_blank" rel="noreferrer">{t('auto_87c85192')}</a>
    </div>
    <p>{t('auto_e1724ec6')}</p>
    <CompanionApiTest label={t('auto_9c98f16c')} description={t('auto_2132877b')} config={draft}
      disabled={!apiKey} begin={() => beforeTest?.()} run={(signal, progress) => testCompanionStt(draft, signal, progress)}/>
    <button type="button" className="rounded-lg bg-primary px-3 py-2 font-semibold text-white disabled:opacity-40" disabled={!apiKey && !clear}
      onClick={() => { save({ ...draft, provider: apiKey ? 'doubao' : 'browser' }); form.reset(); setMessage(apiKey ? t('auto_ce2bb20a') : t('auto_f45b341b')); }}>
      {clear && !apiKey ? t('auto_675b7456') : t('auto_dcd9481f')}</button>
    {message && <p role="status">{message}</p>}
  </div>;
}
