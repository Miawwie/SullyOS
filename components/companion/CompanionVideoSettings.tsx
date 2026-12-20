import { ApiInput, ApiSecretInput } from '../settings/ApiInput';
import { CallChoice } from '../call/CallChoice';
import React, { useRef, useState } from 'react';
import { ArrowUpRight } from '@phosphor-icons/react';
import type { APIConfig, CompanionVideoApiConfig } from '../../types';
import { normalizeApiBaseUrl, normalizeApiCredential, normalizeApiModel } from '../../utils/apiConfigNormalize';
import { COMPANION_VIDEO_PROVIDERS, DEFAULT_COMPANION_VIDEO, domesticMiniMaxVideoKey, isCompanionArkPlan, isOfficialCompanionMiniMax, resolveCompanionVideoApi, selectedVideoProvider, videoProfile, videoNeedsOwnEndpoint, type CompanionVideoProvider } from '../../utils/companion/videoProviders';
import { CompanionApiTest, type BeginCompanionTest } from './CompanionApiTest';
import { companionVideoRouteLabel, testCompanionVideoDirect } from '../../utils/companion/videoConnection';
import { testCompanionVideo, testMiniMaxReferenceVideo } from '../../utils/companion/apiTests';
import './CompanionVideoSettings.css';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

function VideoApiFields({ config, domesticMiniMaxKey, overseasKey, save, begin }: { config?: CompanionVideoApiConfig; domesticMiniMaxKey: string; overseasKey: string; save: (config: CompanionVideoApiConfig) => void; begin: BeginCompanionTest }) {
  const { t } = useLanguage();
  const initial = config ?? DEFAULT_COMPANION_VIDEO;
  const provider = initial.provider ?? 'custom';
  const [showEndpoint, setShowEndpoint] = useState(!initial.provider || initial.provider === 'custom' || videoNeedsOwnEndpoint(initial.baseUrl));
  const [baseUrl, setBaseUrl] = useState(initial.baseUrl);
  const [model, setModel] = useState(initial.model);
  const [key, setKey] = useState('');
  const [clearKey, setClearKey] = useState(false);
  const [message, setMessage] = useState('');
  const guide = COMPANION_VIDEO_PROVIDERS[provider];
  const blocked = videoNeedsOwnEndpoint(baseUrl);
  const sameEndpoint = normalizeApiBaseUrl(baseUrl) === config?.baseUrl && provider === (config?.provider ?? 'custom');
  const draft: CompanionVideoApiConfig = { provider, baseUrl: normalizeApiBaseUrl(baseUrl), model: normalizeApiModel(model),
    apiKey: normalizeApiCredential(key) || (!clearKey && sameEndpoint ? config?.apiKey ?? '' : '') };
  const officialMiniMax = isOfficialCompanionMiniMax(draft);
  const testConfig = resolveCompanionVideoApi(draft, domesticMiniMaxKey, overseasKey);
  const useSharedKey = officialMiniMax && !draft.apiKey && !!(provider === 'minimax-overseas' ? overseasKey : domesticMiniMaxKey);
  const [copyStatus, setCopyStatus] = useState('');
  return <form className="companion-video-fields" onSubmit={event => {
    event.preventDefault();
    const url = normalizeApiBaseUrl(baseUrl);
    try {
      const parsed = new URL(url);
      if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password || parsed.search || parsed.hash) throw new Error('请填写有效的 HTTP(S) Base URL');
      if (blocked) throw new Error('请先填写自己的跨域地址');
      if (!draft.model) throw new Error('请填写支持视频输入的模型 ID');
      save(draft);
      setKey(''); setClearKey(false); setMessage(t('auto_810a7a66'));
    } catch (error) { setMessage(error instanceof Error ? error.message : t('auto_40525a73')); }
  }}>
    {blocked && <p role="note">{t('auto_8b4abc7c')}</p>}
    {!blocked && provider === 'doubao' && <small>{t('auto_47f54c43')}</small>}
    {provider === 'custom' && <small>{t('auto_775de473')}</small>}
    <label>{t('auto_9127a574')}<ApiSecretInput aria-label={t('auto_9127a574')} value={key} onApply={next => { setKey(next); setMessage(''); }}
      placeholder={useSharedKey ? t('auto_8697b3b8') : config?.apiKey && sameEndpoint && !clearKey ? t('auto_9ab3bf28') : t('auto_7745109f')}/></label>
    {!blocked && provider !== 'custom' && !useSharedKey && <ExternalLink href={guide.keys}>{t('auto_42c0547e')}</ExternalLink>}
    {config?.apiKey && sameEndpoint && <label className="companion-image-choice"><input type="checkbox" checked={clearKey} onChange={event => setClearKey(event.target.checked)}/>{t('auto_dcd89af6')}</label>}
    <details open={showEndpoint} onToggle={event => setShowEndpoint(event.currentTarget.open)}><summary>{t('auto_4d6850bd')}</summary>
      <label>{t('auto_4303a8e6')}<ApiInput aria-label={t('auto_4303a8e6')} type="url" required value={baseUrl} onChange={event => { setBaseUrl(event.target.value); setKey(''); setClearKey(true); }} placeholder="https://…/v1"/></label>
      <label>{t('auto_c29b8c12')}<ApiInput aria-label={t('auto_c29b8c12')} required value={model} onChange={event => setModel(event.target.value)}/></label>
      <small>{companionVideoRouteLabel(draft)}</small>
    </details>
    <p>{t('auto_a85fd009')}</p>
    <div className="companion-setup-actions"><button type="submit" disabled={blocked}>{t('auto_d0e0dd8a')}</button></div>
    {message && <p role="status">{message}</p>}
    <CompanionApiTest label={t('auto_42f2d995')} successLabel={tx('已收到回复')} description={t('auto_5653e576')} config={testConfig ?? draft}
      disabled={blocked || !testConfig || !draft.baseUrl || !draft.model} begin={begin} run={(signal, progress) => officialMiniMax
        ? testMiniMaxReferenceVideo(testConfig ?? draft, signal, progress) : testCompanionVideo(testConfig ?? draft, signal, progress)}/>
    <details><summary>{t('auto_bd866af9')}</summary>
      <p>{t('auto_374c1999')}</p>
      <button type="button" onClick={async () => {
        try { await navigator.clipboard.writeText(CORS_HELP); setCopyStatus('已复制，可粘贴给 AI'); }
        catch { setCopyStatus(CORS_HELP); }
      }}>{t('auto_ebd19152')}</button>
      {copyStatus && <p role="status">{copyStatus}</p>}
      <CompanionApiTest label={t('auto_33c91bf3')} successLabel={tx('检查完成')} description={t('auto_a1a174d2')} config={testConfig ?? draft}
        disabled={!draft.baseUrl} begin={begin} run={signal => testCompanionVideoDirect(testConfig ?? draft, signal)}/>
    </details>
  </form>;
}

const CORS_HELP = '我想给 SullyOS 同行配置自己的视频转发地址。请先问我网页来源和视频服务商，再指导我在自己的 Cloudflare Worker 上部署。只转发到指定的官方 Chat Completions 端点，要求访问鉴权，限制来源、请求大小和频率。支持 OPTIONS 和 POST，允许 Authorization 和 Content-Type，拒绝重定向。保留请求中的 Base64 MP4 和模型参数，不存储或记录视频及 Key。不要让我把真实 Key 发到聊天里。最后告诉我在「视频理解 → 自配接口」填写哪个 Base URL 和模型 ID，并用内置样片验证。';

function ExternalLink({ href, children }: { href: string; children: React.ReactNode }) {
  return <a href={href} target="_blank" rel="noopener noreferrer">{children}<ArrowUpRight size={13} aria-hidden="true"/></a>;
}

export function CompanionVideoSettings({ api, initialProvider, saveVideoApi, onBeginTest }: {
  api: APIConfig; initialProvider?: CompanionVideoProvider; onBeginTest?: BeginCompanionTest; saveVideoApi(config: CompanionVideoApiConfig): void;
}) {
  const { t } = useLanguage();
  const [provider, setProvider] = useState<CompanionVideoProvider>(initialProvider ?? selectedVideoProvider(api));
  const active = useRef<() => void>();
  const begin: BeginCompanionTest = cancel => { active.current?.(); active.current = cancel; onBeginTest?.(cancel); };
  return <div className="companion-video-settings">
    <CallChoice<CompanionVideoProvider> label={t('auto_fc5fb467')} value={provider} onChange={setProvider} options={Object.entries(COMPANION_VIDEO_PROVIDERS).map(([value, guide]) => ({ value: value as CompanionVideoProvider, label: guide.name }))}/>
    {provider === 'doubao' && <p><strong>{t('auto_c63d6865')}</strong></p>}
    <VideoApiFields key={provider} config={videoProfile(api, provider)} domesticMiniMaxKey={domesticMiniMaxVideoKey(api)}
      overseasKey={api.minimaxRegion === 'overseas' ? api.minimaxApiKey || '' : ''} begin={begin} save={saveVideoApi}/>
  </div>;
}
