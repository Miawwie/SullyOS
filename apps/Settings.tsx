import BackupProgressDialog from '../components/settings/BackupProgressDialog';
import LanguageSettings from '../components/settings/LanguageSettings';
import { useLanguage } from '../context/LanguageContext';
import DatabaseRescue from '../components/DatabaseRescue';
import { isLargeValueReadError } from '../utils/indexedDbRead';
import type { RescueExportOptions } from '../utils/userSpaceBackup';
import AutoBackupSettings from '../components/settings/AutoBackupSettings';
import { isAutoBackupSupported } from '../utils/autoBackup';
import { ApiInput, ApiTextarea, ApiSecretInput } from '../components/settings/ApiInput';
import AwarenessSwitch from '../components/settings/AwarenessSwitch';
import { listUserSpaces } from '../utils/userSpaces';
import { errorDetails } from '../utils/errorSelfCheck';
import { BackupMissingAssetsNotice } from '../components/BackupMissingAssetsNotice';
import type { BackupMissingAsset } from '../utils/backupMissingAssets';
import { isBackupImportCancelled } from '../utils/backupImportPolicy';
import { readBackupPreferences, updateBackupPreferences } from '../utils/backupPreferences';
import {CharacterWeatherCities} from '../components/settings/CharacterAwarenessSettings';
import {cleanCharacterWeatherCities} from '../utils/characterWeather';
import NavigationBallSettings from '../components/settings/NavigationBallSettings';
import AmsgTabBar from '../components/settings/AmsgTabBar';
import '../components/settings/amsgSettings.css';
import { settingsShortcutSection } from '../utils/floatingSettings';
import { FloatingSettingsContext, requestSettingsFocus, useSettingsFocus } from '../utils/settingsNavigation';
import ApiPresetGroups from '../components/settings/ApiPresetGroups';
import ApiSlotEditor from '../components/settings/ApiSlotEditor';
import VoiceProviderCards from '../components/settings/VoiceProviderCards';
import VoicePromptEditor from '../components/settings/VoicePromptEditor';
import DialogueApiFields from '../components/settings/DialogueApiFields';
import DemoModelRow from '../components/settings/DemoModelRow';
import { pickDialogueApi } from '../utils/characterApi';
import { isVisionApiReady } from '../utils/visionApi';
import { llmApiType, normalizeLlmBaseUrl, type LlmApiType } from '../utils/llmEndpoint';
import { fetchLlm } from '../utils/anthropicApi';
import ModelPicker from '../components/settings/ModelPicker';
import { buildModelPickerView } from '../utils/modelPickerView';

import { useFirstUseGuideStep } from '../utils/firstUseGuide';
import React, { useState, useRef, useEffect, useMemo, useCallback, useSyncExternalStore } from 'react';
import { useOS } from '../context/OSContext';
import { Capacitor } from '@capacitor/core';
import { extractContent, safeResponseJson } from '../utils/safeApi';
import { extractModelIds, normalizeModelIds } from '../utils/modelList';
import { shareOrDownloadBlob } from '../utils/shareExport';
import { releaseBackupBlob, retainBrowserBackupDownload } from '../utils/backupArchive';
import { isAnalyticsConfigured, isAnalyticsEnabled, setAnalyticsEnabled, trackEvent } from '../utils/analytics';
import { isUsageReminderEnabled, setUsageReminderEnabled } from '../utils/usageReminder';
import '../components/settings/realtimeSettings.css';
import SettingsDetailPage from '../components/settings/SettingsDetailPage';
import Modal from '../components/os/Modal';
import BackButton from '../components/os/BackButton';
import Switch from '../components/os/Switch';
import Checkbox from '../components/os/Checkbox';
import { useConfirmDialog } from '../hooks/useConfirmDialog';
import UserHolidaySettings from '../components/settings/UserHolidaySettings';
import UserLocationSettings, { awarenessSections, USER_LOCATION_PAGE_TITLES, getUserLocationParentPage, type UserLocationSettingsPage } from '../components/settings/UserLocationSettings';
import { useLocalBackHandler } from '../hooks/useLocalBackHandler';
import { ActiveMsgSettingsEntry, ActiveMsgSettingsPages, type AmsgSettingsPage } from '../components/settings/ActiveMsgSettings';
import { loadUserLocationConfig, type UserLocationConfig } from '../utils/userLocationPrivacy';
import { saveUserLocationConfig } from '../utils/userLocation';
import { consumeHolidaySettings, hasHolidaySettingsRequest, type UserHolidayConfig } from '../utils/userHolidays';
import { NotionManager, FeishuManager, RealtimeContextManager } from '../utils/realtimeContext';
import { normalizeFreeWeatherSource } from '../utils/realtimeWorldCore';
import WeatherSourceSettings from '../components/settings/WeatherSourceSettings';
import { XhsMcpClient } from '../utils/xhsMcpClient';
import { resolveXhsDeploymentMode } from '../utils/xhsMcpConfig';
import { IS_IOS_PACKAGE, packageHas } from '../utils/iosPackage';
import { getMcdToken, setMcdToken as saveMcdToken, isMcdEnabled, setMcdEnabled as saveMcdEnabled, testMcdConnection, resetMcdSession } from '../utils/mcdMcpClient';
import { getLuckinToken, setLuckinToken as saveLuckinToken, isLuckinEnabled, setLuckinEnabled as saveLuckinEnabled, testLuckinConnection, resetLuckinSession } from '../utils/luckinMcpClient';
import { consumeProxyWorkerSettingsFocus, getProxyWorkerUrl, setProxyWorkerUrl, DEFAULT_PROXY_WORKER } from '../utils/proxyWorker';
import { VOICE_ACTING_GUIDE } from '../utils/minimaxTts';
import { DEFAULT_FISH_MODEL, FISH_S3_VOICE_ACTING_GUIDE, FISH_VOICE_ACTING_GUIDE, fishS3DirectionsActive, isFishS3Model } from '../utils/fishAudioTts';
import { DoubaoSpeechSettings, useDoubaoSpeechDraft } from '../components/settings/DoubaoSpeechSettings';
import { COMPANION_VIDEO_PROVIDERS, videoProfilePatch, type CompanionVideoProvider } from '../utils/companion/videoProviders';
import { CompanionVideoSettings } from '../components/companion/CompanionVideoSettings';
import DecisionModelSettings from '../components/settings/DecisionModelSettings';
import { FishVoiceTest } from '../components/companion/FishVoiceTest';
import {
    DEFAULT_ELEVENLABS_MODEL,
    ELEVENLABS_MODEL_OPTIONS,
    getElevenLabsVoiceActingGuide,
    isElevenLabsV4Model,
} from '../utils/elevenLabsTts';
import { getDateVoiceGuide } from '../utils/datePrompts';
import { Sun, Newspaper, NotePencil, Notebook, Book, ForkKnife, Coffee, PlugsConnected } from '@phosphor-icons/react';
import { loadMcpServers, saveMcpServers, createMcpServer, testMcpConnection, resetMcpSession, getMcpUseNativeTools, setMcpUseNativeTools, type McpServerConfig } from '../utils/mcpClient';
import { syncAmsgToolConfig, syncAmsgToolConfigAndPrompts } from '../utils/amsgStateSync';
import { useCommitApiConfig } from '../hooks/useCommitApiConfig';
import { ActiveMsgClient } from '../utils/activeMsgClient';
import { ActiveMsgStore } from '../utils/activeMsgStore';
import {
    AMSG_CRON_TRIGGER_EVENT,
    AMSG_GLOBAL_CONFIG_EVENT,
    isAmsg2GloballyEnabled,
    isAmsg2WorkerActive,
    isCloudCronPaused,
} from '../utils/amsgGlobalGate';
import { flushAmsg2AfterReenable, setAmsg2GlobalEnabled } from '../utils/amsgGlobalSwitch';
import VersionInfo from '../components/settings/VersionInfo';
import LegalAboutLinks from '../components/legal/LegalAboutLinks';
import Amsg2RescueGuidePage from '../components/Amsg2RescueGuidePage';
import { createPortal } from 'react-dom';
import DevDebugAboutRow from '../components/settings/DevDebugAboutRow';
import SullySupportEntry, { SupportIcon } from '../components/settings/SullySupportEntry';
import ApiCallLogModal from '../components/settings/ApiCallLogModal';
import AppLockSettingsSection from '../components/settings/AppLockSettingsSection';
import WebCacheControl from '../components/settings/WebCacheControl';
import McpConnectionConsole from '../components/settings/McpConnectionConsole';
import { DB } from '../utils/db';
import { getBackupReminderState, markBackupDone, setBackupReminderIntervalDays, subscribeToBackupDone, daysSinceLastBackup, BACKUP_REMINDER_MIN_DAYS, BACKUP_REMINDER_MAX_DAYS } from '../utils/backupReminder';
import {
    createAvatarModelBackup,
    getAvatarModelBackupInventory,
    restoreAvatarModelBackup,
    type AvatarModelBackupInventory,
    type AvatarModelBackupProgress,
} from '../utils/avatarModelBackup';
import { normalizeApiBaseUrl, normalizeApiCredential, normalizeApiModel } from '../utils/apiConfigNormalize';
import { configFromPreset, findActivePresetId, presetDiffersFromConfig, type PresetSwitchPatch } from '../utils/apiPresetSwitch';
import type { APIConfig, CharacterProfile, TtsProvider, SttProvider } from '../types';
import { AppID } from '../types';
import { appShortcutLaunch } from '../utils/appShortcutLaunch';
import {
    STT_PROVIDER_OPTIONS,
      isSttProviderConfigured,
    resolveSttProvider,
    getSttProviderLabel,
} from '../utils/speechToText';
import { describeImageWithVisionApi, VISION_API_TEST_IMAGE_DATA_URL, visionApiConfigFromPreset } from '../utils/visionApi';
import {
    FIRECRAWL_API_KEYS_URL,
    getFirecrawlApiKey,
    getFirecrawlCreditUsage,
    setFirecrawlApiKey,
    type FirecrawlCreditUsage,
} from '../utils/firecrawl';

const SullySupportPage = React.lazy(() => import('../components/settings/SullySupportPage'));
const UsageStatsPage = React.lazy(() => import('../components/settings/UsageStatsPage'));
import UsageLoading from '../components/settings/UsageLoading';
import { tx } from '../context/LanguageContext';

// hot_news（news.orz.ai）可选热榜平台。key 必须与 API 的 ?platform= 完全一致。
const HOTNEWS_PLATFORM_OPTIONS: { key: string; label: string }[] = [
    { key: 'weibo', label: '微博' },
    { key: 'zhihu', label: '知乎' },
    { key: 'baidu', label: '百度' },
    { key: 'bilibili', label: 'B站' },
    { key: 'douyin', label: '抖音' },
    { key: 'jinritoutiao', label: tx('今日头条') },
    { key: 'tieba', label: tx('贴吧') },
    { key: 'hupu', label: tx('虎扑') },
    { key: 'douban', label: tx('豆瓣') },
    { key: 'tskr', label: tx('36氪') },
    { key: 'juejin', label: tx('掘金') },
    { key: 'sspai', label: tx('少数派') },
    { key: 'vtex', label: 'V2EX' },
    { key: 'github', label: 'GitHub' },
    { key: 'hackernews', label: 'Hacker News' },
    { key: 'sina_finance', label: tx('新浪财经') },
    { key: 'eastmoney', label: tx('东方财富') },
    { key: 'xueqiu', label: tx('雪球') },
    { key: 'cls', label: tx('财联社') },
    { key: 'tenxunwang', label: tx('腾讯网') },
];

// Firecrawl「方舟计划」：实现、额度检测和抓取降级链全部保留，默认不向用户展示配置入口。
// 需要重新启用时只改为 true。
const SHOW_FIRECRAWL_ARK_UI = false;
const VISION_MODEL_LIST_STORAGE_KEY = 'os_vision_available_models';

const readStoredVisionModels = (): string[] => {
    try {
        return normalizeModelIds(JSON.parse(localStorage.getItem(VISION_MODEL_LIST_STORAGE_KEY) || '[]'));
    } catch {
        return [];
    }
};

// 用户版 MCP 教程（自包含，写给用户和他们的 AI 助手看的）。静态部署的站点
// 看不到仓库内文档，所以帮助弹窗只能跳 GitHub 的 blob 页。
const MCP_USER_GUIDE_URL = 'https://github.com/qegj567-cloud/SullyOS/blob/master/docs/mcp-user-guide.md';
const PROXY_WORKER_SOURCE_URL = 'https://github.com/qegj567-cloud/SullyOS/blob/master/worker/index.js';

const formatBackupBytes = (bytes: number): string => {
    if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB';
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    return `${(bytes / 1024 / 1024).toFixed(bytes >= 100 * 1024 * 1024 ? 0 : 1)} MB`;
};

/**
 * 设置大板块的折叠外壳：默认收起，标题行常显、点击开合；
 * actions 放右侧动作（配置按钮 / 状态 chip / 问号），点击不触发开合。
 */
const SettingsSection: React.FC<{
    icon: React.ReactNode;
    title: string;
    displayTitle?: string;
    badge?: React.ReactNode;
    actions?: React.ReactNode;
    sectionProps?: Record<string, any>;
    /** 被外部定位时先调用，用来切到目标所在的页签；detail 是定位请求带的子目标（比如 API 配置的 'logs'） */
    onFocusRequest?: (detail?: string) => void;
    onServiceFocus?: (target: string, provider?: string) => void;
    children: React.ReactNode;
}> = ({ icon, title, displayTitle, badge, actions, sectionProps, onFocusRequest, onServiceFocus, children }) => {
    const floating = React.useContext(FloatingSettingsContext);
    const guideStep = useFirstUseGuideStep();
    const [open, setOpen] = useState(() => title === 'API 配置' && guideStep === 0);
    const sectionRef = useRef<HTMLElement>(null);
    const [focusRequest, setFocusRequest] = useState(0);
    useSettingsFocus(title === 'API 配置' ? 'api' : title === '备份与恢复' ? 'backup' : undefined, detail => {
        onFocusRequest?.(detail); setOpen(true); setFocusRequest(value => value + 1);
    });
    const detailSelector = useRef('');
    const focusDetail = (selector: string) => {
        detailSelector.current = selector;
        setOpen(true); setFocusRequest(value => value + 1);
    };
    useSettingsFocus(title === 'API 配置' ? 'video' : undefined, provider => { onServiceFocus?.('video', provider); focusDetail('[data-companion-video]'); });
    useSettingsFocus(title === 'API 配置' ? 'vision' : undefined, () => { onServiceFocus?.('vision'); focusDetail('[data-vision-settings]'); });
    const focusVoice = (target: 'stt' | 'voice', provider?: string) => {
        onServiceFocus?.(target, provider);
        const platform = provider === 'minimax' || provider === 'fishaudio' || provider === 'elevenlabs';
        focusDetail(platform ? `[data-voice-provider="${provider}"]` : target === 'voice' ? '[data-role-voice]' : provider === 'doubao' ? '[data-doubao-stt]' : '[data-stt-settings]');
    };
    useSettingsFocus(title === '语音与写歌' ? 'voice' : undefined, provider => focusVoice('voice', provider));
    useSettingsFocus(title === '语音与写歌' ? 'stt' : undefined, provider => focusVoice('stt', provider));
    useEffect(() => {
        if (!focusRequest) return;
        if (detailSelector.current) {
            const detail = sectionRef.current?.querySelector<HTMLElement>(detailSelector.current);
            detailSelector.current = '';
            if (detail instanceof HTMLDetailsElement) detail.open = true;
            detail?.scrollIntoView({ block: 'start' });
            return;
        }
        const restore = sectionRef.current?.querySelector<HTMLButtonElement>('[data-amsg-backup-restore]');
        if (restore) { restore.scrollIntoView({ block: 'center' }); restore.focus({ preventScroll: true }); }
        else sectionRef.current?.scrollIntoView({ block: 'start' });
    }, [focusRequest]);
    useEffect(() => {
        const reveal = () => { if (title === 'API 配置' && guideStep === 0) setOpen(true); };
        reveal();
        window.addEventListener('sully:guide-navigate', reveal);
        return () => window.removeEventListener('sully:guide-navigate', reveal);
    }, [guideStep, title]);
    useEffect(() => {
        if (floating?.entry === 'stt') sectionRef.current?.querySelector('[data-stt-settings]')?.scrollIntoView({ block: 'start' });
    }, [floating?.entry]);
    if (floating) return <section ref={sectionRef} className="rounded-2xl bg-white p-4" {...sectionProps}>
        {(badge || actions) && <div className="mb-3 flex items-center justify-end gap-2">{badge}{actions}</div>}
        {children}
    </section>;
    return (
        <section {...sectionProps} ref={sectionRef} className="bg-[#fffefe] rounded-3xl p-5 shadow-[0_8px_24px_rgba(15,23,42,0.05)] border border-slate-200/80">
            <div className={`flex items-center justify-between gap-2 ${open ? 'mb-4' : ''}`}>
                <button type="button" onClick={() => setOpen(v => !v)} className="flex items-center gap-2 flex-1 min-w-0 text-left">
                    {icon}
                    <h2 className="text-sm font-semibold text-slate-600 tracking-wider">{displayTitle ?? title}</h2>
                    {badge}
                    {/* 展开箭头和「主动消息 2.0」的跳转箭头都靠行尾，位置一致，形状区分原地展开和进入新页 */}
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className={`ml-auto w-3 h-3 text-slate-300 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
                    </svg>
                </button>
                {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
            </div>
            {open && children}
        </section>
    );
};

/** 卡片内的页签：同类设置合进一张卡片，用页签切换，避免设置页平铺过长 */
function SettingsTabs<T extends string>({ prefix, label, tabs, selected, onSelect, children }: {
    prefix: string; label: string; tabs: { id: T; label: string }[]; selected: T; onSelect: (id: T) => void; children: React.ReactNode;
}) {
    const floating = React.useContext(FloatingSettingsContext);
    if (floating) prefix = `floating-${prefix}`;
    return <>
        <div className="mb-4"><AmsgTabBar tabs={tabs} selected={selected} onSelect={id => onSelect(id as T)} label={label} prefix={prefix} /></div>
        <div role="tabpanel" id={`${prefix}-panel-${selected}`} aria-labelledby={`${prefix}-tab-${selected}`}>{children}</div>
    </>;
}

let mcpToolConfigSyncTimer: ReturnType<typeof setTimeout> | null = null;
let pendingMcpToolConfigSync: (() => void) | null = null;

const runMcpToolConfigSync = () => {
    const sync = pendingMcpToolConfigSync;
    mcpToolConfigSyncTimer = null;
    pendingMcpToolConfigSync = null;
    // 上传本身的失败重试与底账在 syncAmsgToolConfig 里（见 amsgStateSync），这儿只管节流。
    sync?.();
};

/**
 * MCP 卡片没有「保存」按钮，改一个字就落盘一次；直接每次都上云就变成一次按键一个请求。
 * 攒到停手 800ms 再传一次，中途继续改就顺延。
 */
const scheduleMcpToolConfigSync = (sync: () => void) => {
    pendingMcpToolConfigSync = sync;
    if (mcpToolConfigSyncTimer) clearTimeout(mcpToolConfigSyncTimer);
    mcpToolConfigSyncTimer = setTimeout(runMcpToolConfigSync, 800);
};

/** 关掉 MCP 设置就别让那 800ms 继续吊着了，攒着的改动当场传上去。 */
const flushMcpToolConfigSync = () => {
    if (!mcpToolConfigSyncTimer) return;
    clearTimeout(mcpToolConfigSyncTimer);
    runMcpToolConfigSync();
};

const cancelMcpToolConfigSync = () => {
    if (mcpToolConfigSyncTimer) {
        clearTimeout(mcpToolConfigSyncTimer);
        mcpToolConfigSyncTimer = null;
    }
    pendingMcpToolConfigSync = null;
};

/**
 * 旧版通用 MCP 管理卡片。保留一小段迁移期，实际入口已切到新版 MCP 管理面板。
 * 配置存 localStorage（utils/mcpClient），启用且发现过工具的服务器会在聊天里
 * 以 function-calling 注入，详见 docs/mcp-client.md。
 */
const McpServersCard: React.FC<{
    addToast: (msg: string, type?: any) => void;
    /** 服务器清单或「原生 tools」开关变了 → 让主动消息那边把新配置重传上云 */
    onMcpConfigChanged?: () => void;
}> = ({ addToast, onMcpConfigChanged }) => {
  const { t } = useLanguage();
    const { characters, groups } = useOS();
    const [servers, setServers] = useState<McpServerConfig[]>(() => loadMcpServers());
    const [expandedId, setExpandedId] = useState<string | null>(null);
    const [testingId, setTestingId] = useState<string | null>(null);
    const [testStatus, setTestStatus] = useState<Record<string, string>>({});
    const [useNativeTools, setUseNativeToolsState] = useState<boolean>(() => getMcpUseNativeTools());

    const persist = (next: McpServerConfig[]) => {
        setServers(next);
        saveMcpServers(next);
        onMcpConfigChanged?.();
    };

    const update = (id: string, patch: Partial<McpServerConfig>) => {
        persist(servers.map(s => s.id === id ? { ...s, ...patch, updatedAt: Date.now() } : s));
        // URL / 鉴权头 / 代理变了，旧 session 不能再用
        if (patch.url !== undefined || patch.token !== undefined || patch.customHeaders !== undefined || patch.proxyUrl !== undefined || patch.proxyKey !== undefined) {
            resetMcpSession(id);
        }
    };

    const addServer = () => {
        const s = createMcpServer(`MCP 服务器 ${servers.length + 1}`, '');
        persist([...servers, s]);
        setExpandedId(s.id);
    };

    const removeServer = (id: string) => {
        resetMcpSession(id);
        persist(servers.filter(s => s.id !== id));
    };

    const discover = async (server: McpServerConfig) => {
        if (!server.url.trim()) { addToast(t('auto_523b5c5c'), 'error'); return; }
        setTestingId(server.id);
        setTestStatus(prev => ({ ...prev, [server.id]: '' }));
        try {
            const r = await testMcpConnection(server);
            setTestStatus(prev => ({ ...prev, [server.id]: r.ok ? `✅ ${r.message}` : `❌ ${r.message}` }));
            // 失败原因只上报归类后的固定枚举：原始报错里可能带服务器地址和返回内容，不能外发
            if (r.ok) {
                trackEvent('测试 MCP 服务器连接', { result: r.tools?.length ? 'connected' : 'connected-no-tools' });
            } else {
                const msg = r.message || '';
                const failureKind =
                    /超时/.test(msg) ? 'timeout'
                    : /鉴权失败/.test(msg) ? 'auth-failed'
                    : /请求失败/.test(msg) ? 'fetch-failed'
                    : /MCP HTTP/.test(msg) ? 'http-error'
                    : 'other';
                trackEvent('测试 MCP 服务器连接', { result: 'failed', failureKind });
            }
            if (r.ok && r.tools) {
                update(server.id, { tools: r.tools });
            }
        } finally {
            setTestingId(null);
        }
    };

    return (
        <div className="bg-violet-50/60 p-4 rounded-2xl space-y-3">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <PlugsConnected size={20} weight="fill" className="text-violet-600" />
                    <span className="text-sm font-bold text-violet-700">{t('auto_0a46435d')}</span>
                    <span className="text-[9px] bg-violet-100 text-violet-700 px-1.5 py-0.5 rounded-full">{t('auto_1a0fdce8')}</span>
                </div>
                <button onClick={addServer} className="text-[11px] font-bold text-violet-600 bg-violet-100 px-2.5 py-1 rounded-lg active:scale-95 transition-transform">{t('auto_d86d3eff')}</button>
            </div>
            <p className="text-[10px] text-violet-700/70 leading-relaxed">{t('auto_0f204d05')}{' '}<code className="bg-violet-100/80 px-1 rounded">node scripts/mcp-proxy.mjs</code>{t('auto_f432bf0c')}{' '}<code className="bg-violet-100/80 px-1 rounded">worker/mcp-proxy</code>{' '}{t('auto_7f0238c3')}</p>
            <div className="flex items-center justify-between gap-3 bg-white/70 border border-violet-100 rounded-xl px-3 py-2.5">
                <div className="min-w-0">
                    <div className="flex items-center gap-2">
                        <div className="text-xs font-bold text-slate-700">{t('auto_4c8ece77')}</div>
                        <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[8px] font-bold text-emerald-700">{t('auto_62b46f24')}</span>
                    </div>
                    <p className="text-[10px] text-slate-400 mt-0.5 leading-relaxed">{t('auto_44ff007b')}</p>
                </div>
                <Switch aria-label={t('auto_4c8ece77')} checked={useNativeTools} onChange={next => {
                        setUseNativeToolsState(next);
                        setMcpUseNativeTools(next);
                        onMcpConfigChanged?.();
                        trackEvent('切换原生工具调用', { state: next ? 'on' : 'off' });
                    }} />
            </div>
            <div className="border-l-2 border-violet-300 pl-3 text-[10px] leading-relaxed text-violet-700/80">
                <p>
                    <b>{t('auto_f9e122a4')}</b>{t('auto_742ddac2')}</p>
                <p className="mt-1.5 text-violet-600/75">{t('auto_d27f60bf')}{' '}<b>{t('auto_3404cbee')}</b>{t('auto_f2501874')}</p>
            </div>
            {servers.map(server => (
                <div key={server.id} className="bg-white/70 border border-violet-100 rounded-xl p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                        <button className="flex-1 text-left min-w-0" onClick={() => setExpandedId(expandedId === server.id ? null : server.id)}>
                            <div className="text-xs font-bold text-slate-700 truncate">{server.name || t('auto_77a91443')}</div>
                            <div className="text-[10px] text-slate-400 truncate">
                                {server.url || t('auto_d99de86b')}{server.tools?.length ? t('auto_ff15adab').split('{length}').join(String(server.tools.length)) : t('auto_0604c7fc')}{server.charIds?.length ? (server.charIds.filter(id => id !== '__space_unselected__').length ? ` · 绑定 ${server.charIds.filter(id => id !== '__space_unselected__').length} 个聊天` : t('auto_3a3f5a82')) : ''}
                            </div>
                        </button>
                        <Switch aria-label={`启用 ${server.name || 'MCP 服务器'}`} checked={server.enabled} onChange={next => {
                                if (next && !(server.tools?.length)) {
                                    addToast(t('auto_ff410e16'), 'error');
                                    trackEvent('启用未测通的 MCP 服务器被拦下');
                                    return;
                                }
                                update(server.id, { enabled: next });
                            }} />
                    </div>
                    {expandedId === server.id && (
                        <div className="space-y-2 pt-1">
                            <div>
                                <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">{t('auto_1be7ae4f')}</label>
                                <ApiInput type="text" value={server.name} onChange={e => update(server.id, { name: e.target.value })} className="w-full bg-white/80 border border-violet-200 rounded-xl px-3 py-2 text-sm" placeholder={t('auto_a3ec93a0')} />
                            </div>
                            <div>
                                <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">{t('auto_0a088157')}</label>
                                <ApiInput type="text" value={server.url} onChange={e => update(server.id, { url: e.target.value.trim() })} className="w-full bg-white/80 border border-violet-200 rounded-xl px-3 py-2 text-sm font-mono" placeholder="https://mcp.example.com/mcp" />
                            </div>
                            <div>
                                <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">{t('auto_32831e23')}</label>
                                <ApiSecretInput value={server.token || ''} onApply={next => update(server.id, { token: next.trim() })} className="w-full bg-white/80 border border-violet-200 rounded-xl px-3 py-2 text-sm font-mono" placeholder={t('auto_25990aac')} />
                            </div>
                            <div>
                                <div className="flex items-center justify-between gap-2 mb-1">
                                    <label className="text-[10px] font-bold text-slate-400 uppercase">{t('auto_598f1eda')}</label>
                                    <button
                                        type="button"
                                        onClick={() => update(server.id, { customHeaders: [...(server.customHeaders || []), { name: '', value: '' }] })}
                                        className="text-[10px] font-bold text-violet-600"
                                    >{t('auto_db817c16')}</button>
                                </div>
                                {(server.customHeaders || []).map((header, index) => (
                                    <div key={index} className="flex gap-1.5 mb-1.5">
                                        <ApiInput
                                            type="text"
                                            value={header.name}
                                            onChange={e => update(server.id, { customHeaders: (server.customHeaders || []).map((item, i) => i === index ? { ...item, name: e.target.value } : item) })}
                                            className="min-w-0 flex-[0.9] bg-white/80 border border-violet-200 rounded-xl px-2.5 py-2 text-xs font-mono"
                                            placeholder="XBY-APIKEY"
                                            aria-label={t('auto_7eafb925').split('{p}').join(String(index + 1))}
                                        />
                                        <ApiSecretInput
                                            value={header.value}
                                            onApply={next => update(server.id, { customHeaders: (server.customHeaders || []).map((item, i) => i === index ? { ...item, value: next } : item) })}
                                            className="min-w-0 flex-1 bg-white/80 border border-violet-200 rounded-xl px-2.5 py-2 text-xs font-mono"
                                            placeholder={t('auto_1b8a9387')}
                                            aria-label={t('auto_de817899').split('{p}').join(String(index + 1))}
                                        />
                                        <button
                                            type="button"
                                            onClick={() => update(server.id, { customHeaders: (server.customHeaders || []).filter((_, i) => i !== index) })}
                                            className="w-9 shrink-0 rounded-xl bg-red-50 text-red-500 text-base"
                                            aria-label={t('auto_162d2726').split('{p}').join(String(index + 1))}
                                        >×</button>
                                    </div>
                                ))}
                                <p className="text-[10px] text-slate-400 leading-relaxed">{t('auto_bec29252')}</p>
                            </div>
                            <div>
                                <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">{t('auto_0a03f587')}</label>
                                <ApiInput type="text" value={server.proxyUrl || ''} onChange={e => update(server.id, { proxyUrl: e.target.value.trim() })} className="w-full bg-white/80 border border-violet-200 rounded-xl px-3 py-2 text-sm font-mono" placeholder={t('auto_89bbc9d3')} />
                            </div>
                            {(server.proxyUrl || '').trim() && (
                                <div>
                                    <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">{t('auto_fff8b9d5')}</label>
                                    <ApiSecretInput value={server.proxyKey || ''} onApply={next => update(server.id, { proxyKey: next.trim() })} className="w-full bg-white/80 border border-violet-200 rounded-xl px-3 py-2 text-sm font-mono" placeholder={t('auto_08f53aac')} />
                                </div>
                            )}
                            <div>
                                <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">{t('auto_34752617')}</label>
                                <div className="flex flex-wrap gap-1.5">
                                    <button
                                        type="button"
                                        onClick={() => update(server.id, { charIds: [] })}
                                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${!server.charIds?.length ? 'bg-primary text-white' : 'bg-white/80 border border-violet-200 text-slate-500'}`}
                                    >{t('auto_6be8856e')}</button>
                                    <button type="button" onClick={() => update(server.id, { charIds: ['__space_unselected__'] })} className="px-2.5 py-1 rounded-lg text-[11px] border border-violet-200">{t('auto_833e2328')}</button>
                                </div>
                                {characters.length > 0 && <div className="text-[10px] text-slate-400 mt-2 mb-1">{t('auto_6b26695e')}</div>}
                                <div className="flex flex-wrap gap-1.5">
                                    {characters.map(c => {
                                        const bound = !!server.charIds?.includes(c.id);
                                        return (
                                            <button
                                                key={c.id}
                                                type="button"
                                                onClick={() => {
                                                    const cur = (server.charIds || []).filter(id => id !== '__space_unselected__');
                                                    const next = bound ? cur.filter(id => id !== c.id) : [...cur, c.id];
                                                    update(server.id, { charIds: next.length ? next : ['__space_unselected__'] });
                                                }}
                                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${bound ? 'bg-primary text-white' : 'bg-white/80 border border-violet-200 text-slate-500'}`}
                                            >{c.name}</button>
                                        );
                                    })}
                                </div>
                                {groups.length > 0 && <div className="text-[10px] text-slate-400 mt-2 mb-1">{t('auto_89ed6783')}</div>}
                                <div className="flex flex-wrap gap-1.5">
                                    {groups.map(group => {
                                        const bound = !!server.charIds?.includes(group.id);
                                        return (
                                            <button
                                                key={group.id}
                                                type="button"
                                                onClick={() => {
                                                    const cur = (server.charIds || []).filter(id => id !== '__space_unselected__');
                                                    const next = bound ? cur.filter(id => id !== group.id) : [...cur, group.id];
                                                    update(server.id, { charIds: next.length ? next : ['__space_unselected__'] });
                                                }}
                                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${bound ? 'bg-primary text-white' : 'bg-white/80 border border-violet-200 text-slate-500'}`}
                                            >{group.name}</button>
                                        );
                                    })}
                                </div>
                                <p className="text-[10px] text-slate-400 mt-1 leading-relaxed">{t('auto_91f7a86c')}</p>
                                {!!server.charIds?.length && server.charIds.some(id => id !== '__space_unselected__' && !characters.some(c => c.id === id) && !groups.some(g => g.id === id)) && (
                                    <p className="text-[10px] text-amber-600 mt-1">{t('auto_de3dc876')}</p>
                                )}
                            </div>
                            <div className="flex gap-2">
                                <button onClick={() => discover(server)} disabled={testingId === server.id} className="flex-1 py-2 bg-violet-100 text-violet-700 text-xs font-bold rounded-xl active:scale-95 transition-transform disabled:opacity-60">
                                    {testingId === server.id ? t('auto_49562bf1') : t('auto_10b7d8ec')}
                                </button>
                                <button onClick={() => removeServer(server.id)} className="px-4 py-2 bg-red-50 text-red-500 text-xs font-bold rounded-xl active:scale-95 transition-transform">{t('auto_3755f56f')}</button>
                            </div>
                            {testStatus[server.id] && (
                                <div className={`p-2 rounded-lg text-[11px] whitespace-pre-line leading-relaxed ${testStatus[server.id].startsWith('✅') ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'}`}>
                                    {testStatus[server.id]}
                                </div>
                            )}
                            {!!server.tools?.length && (
                                <p className="text-[10px] text-slate-400 leading-relaxed">{tx('工具：')}{server.tools.map(t => t.name).join('、')}
                                </p>
                            )}
                        </div>
                    )}
                </div>
            ))}
            <p className="text-[10px] text-violet-700/60 leading-relaxed bg-violet-100/40 rounded-lg px-2 py-1.5">{t('auto_0d87f620')}</p>
        </div>
    );
};

const awarenessGroups = [
  { label: tx('环境感知'), pages: ['location', 'weather', 'holidays'] },
  // iOS 包不带小红书（docs/ios-package.md）
  { label: tx('资讯动态'), pages: packageHas('xiaohongshu') ? ['news', 'xhs'] as const : ['news'] as const },
  { label: tx('外部服务'), pages: ['notion', 'feishu', 'orders'] },
] as const;

function PresetNameButton({ onHold, onClick, ...props }: React.ComponentProps<'button'> & { onHold: () => void }) {
    const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const held = useRef(false);
    const start = useRef({ x: 0, y: 0 });
    const cancel = () => clearTimeout(timer.current);
    useEffect(() => cancel, []);
    return <button {...props} type="button"
        onPointerDown={event => {
            if (event.button !== 0) return;
            cancel();
            held.current = false;
            start.current = { x: event.clientX, y: event.clientY };
            timer.current = setTimeout(() => { held.current = true; onHold(); }, 550);
        }}
        onPointerMove={event => {
            if (Math.hypot(event.clientX - start.current.x, event.clientY - start.current.y) > 10) cancel();
        }}
        onPointerUp={cancel} onPointerCancel={cancel} onPointerLeave={cancel}
        onContextMenu={event => event.preventDefault()}
        onClick={event => {
            if (!held.current || event.detail === 0) onClick?.(event);
            held.current = false;
        }} />;
}


const Settings: React.FC = () => {
  const { t } = useLanguage();
  const backupClockStart = useRef(0);
  const floating = React.useContext(FloatingSettingsContext);
  const entry = floating?.entry;
  const section = entry && settingsShortcutSection(entry);
  const {
      apiConfig, updateApiConfig, closeApp, availableModels, setAvailableModels,
      theme, updateTheme, resetAppearance,
      exportSystem, importSystem, addToast, showError, resetSystem, updateCharacter,
      apiPresets, addApiPreset, updateApiPreset, removeApiPreset,
      sysOperation, // Get progress state
      realtimeConfig, updateRealtimeConfig, // 实时感知配置
      // 改工具凭据时要连云端提示词一起刷（见 syncAmsgToolConfigAndPrompts）
      characters, characterGroups, groups, userProfile,
      cloudBackupConfig, updateCloudBackupConfig,
      cloudBackupToWebDAV, cloudRestoreFromWebDAV, listCloudBackups,
      openApp,
  } = useOS();
  const { requestConfirm, confirmDialog } = useConfirmDialog();
  
  const [localKey, setLocalKey] = useState(apiConfig.apiKey);
  const [localUrl, setLocalUrl] = useState(apiConfig.baseUrl);
  const [localApiType, setLocalApiType] = useState<LlmApiType>(llmApiType(apiConfig));
  const [localModel, setLocalModel] = useState(String(apiConfig.model || ''));
  const [localStream, setLocalStream] = useState<boolean>(apiConfig.stream === true);
  const [localMaxTokens, setLocalMaxTokens] = useState(apiConfig.maxTokens ?? 8000);
  const [localTemperature, setLocalTemperature] = useState<number>(
    typeof apiConfig.temperature === 'number' ? apiConfig.temperature : 0.85
  );
  const [localVisionEnabled, setLocalVisionEnabled] = useState(apiConfig.visionApi?.enabled === true);
  const [localVisionUrl, setLocalVisionUrl] = useState(apiConfig.visionApi?.baseUrl || '');
  const [localVisionKey, setLocalVisionKey] = useState(apiConfig.visionApi?.apiKey || '');
  const [localVisionModel, setLocalVisionModel] = useState(apiConfig.visionApi?.model || '');
  const [availableVisionModels, setAvailableVisionModels] = useState<string[]>(readStoredVisionModels);
  const [selectedVisionPresetId, setSelectedVisionPresetId] = useState<string | null>(null);
  const [visionStatusMsg, setVisionStatusMsg] = useState('');
  const [testingVisionApi, setTestingVisionApi] = useState(false);
  const [visionTestResult, setVisionTestResult] = useState<string | null>(null);
  const [localMiniMaxKey, setLocalMiniMaxKey] = useState(apiConfig.minimaxApiKey || '');
  const [localMiniMaxGroupId, setLocalMiniMaxGroupId] = useState(apiConfig.minimaxGroupId || '');
  const [localMiniMaxRegion, setLocalMiniMaxRegion] = useState<'domestic' | 'overseas'>(
    apiConfig.minimaxRegion === 'overseas' ? 'overseas' : 'domestic'
  );
  const [localAceStepKey, setLocalAceStepKey] = useState(apiConfig.aceStepApiKey || '');
  const [localTtsProvider, setLocalTtsProvider] = useState<TtsProvider>(
    apiConfig.ttsProvider === 'fishaudio' || apiConfig.ttsProvider === 'elevenlabs'
      ? apiConfig.ttsProvider
      : 'minimax'
  );
  const doubaoSpeech = useDoubaoSpeechDraft(apiConfig.companionStt);
  const [localSttProvider, setLocalSttProvider] = useState<APIConfig['sttProvider']>(apiConfig.sttProvider);
  const [localFishKey, setLocalFishKey] = useState(apiConfig.fishAudioApiKey || '');
  const [localFishModel, setLocalFishModel] = useState(apiConfig.fishAudioModel || DEFAULT_FISH_MODEL);
  const [localElevenLabsKey, setLocalElevenLabsKey] = useState(apiConfig.elevenLabsApiKey || '');
  const [localElevenLabsModel, setLocalElevenLabsModel] = useState(apiConfig.elevenLabsModel || DEFAULT_ELEVENLABS_MODEL);
  const [localElevenLabsStability, setLocalElevenLabsStability] = useState(apiConfig.elevenLabsStability ?? 0.5);
  const [localElevenLabsSimilarityBoost, setLocalElevenLabsSimilarityBoost] = useState(apiConfig.elevenLabsSimilarityBoost ?? 0.8);
  const [localElevenLabsStyle, setLocalElevenLabsStyle] = useState(apiConfig.elevenLabsStyle ?? 0);
  const [localElevenLabsUseSpeakerBoost, setLocalElevenLabsUseSpeakerBoost] = useState(apiConfig.elevenLabsUseSpeakerBoost === true);
  // 自定义语音表演指南（留空 → 用内置默认）。按服务商分别保存。
  const [localVoicePromptMinimax, setLocalVoicePromptMinimax] = useState(apiConfig.voicePrompts?.minimax || '');
  const [localVoicePromptFish, setLocalVoicePromptFish] = useState(apiConfig.voicePrompts?.fishaudio || '');
  const [localVoicePromptElevenLabs, setLocalVoicePromptElevenLabs] = useState(apiConfig.voicePrompts?.elevenlabs || '');
  const [localVoicePromptDate, setLocalVoicePromptDate] = useState(apiConfig.voicePrompts?.dateVoice || '');
  const [showAceStepGuide, setShowAceStepGuide] = useState(false);
  const [otherStatusMsg, setOtherStatusMsg] = useState('');
  // 高级设置（流式/温度）默认折叠 — 大多数用户不需要碰
  const [isLoadingModels, setIsLoadingModels] = useState(false);
  const [isLoadingVisionModels, setIsLoadingVisionModels] = useState(false);
  const [newPresetName, setNewPresetName] = useState('');
  const [newPresetGroup, setNewPresetGroup] = useState('');
  const [editPresetGroup, setEditPresetGroup] = useState('');
  // 就地编辑某条预设：只改预设本身；改的正好是当前生效那条时，生效配置一并跟着走
  const [editingPresetId, setEditingPresetId] = useState<string | null>(null);
  // 保存前在用某条预设、保存后跟它对不上了：记下是哪条和刚存的配置，弹窗问要不要存回去
  const [presetWriteback, setPresetWriteback] = useState<{ presetId: string; config: PresetSwitchPatch } | null>(null);
  const [editPresetName, setEditPresetName] = useState('');
  const [editPresetUrl, setEditPresetUrl] = useState('');
  const [editPresetApiType, setEditPresetApiType] = useState<LlmApiType>('openai');
  const [editPresetKey, setEditPresetKey] = useState('');
  const [editPresetModel, setEditPresetModel] = useState('');
  const [editPresetStream, setEditPresetStream] = useState(false);
  const [editPresetTemperature, setEditPresetTemperature] = useState(0.85);
  const [editPresetMaxTokens, setEditPresetMaxTokens] = useState(8000);
  const [copyingPreset, setCopyingPreset] = useState(false);
  
  // UI States
  const [showSupport, setShowSupport] = useState(false);
  const [supportLanding, setSupportLanding] = useState<'report' | 'payment' | undefined>();
  const supportEntryRef = useRef<HTMLButtonElement>(null);
  const supportWasOpen = useRef(false);
  useSettingsFocus('support', detail => {
      // iOS 包不带打赏入口：打赏须走应用内购买（docs/ios-package.md）。
      if (!packageHas('tipping')) return;
      supportEntryRef.current?.scrollIntoView({ block: 'center' });
      trackEvent('打开打赏 Sully', { 入口: '更新提醒' });
      setSupportLanding(detail === 'report' || detail === 'payment' ? detail : undefined);
      setShowSupport(true);
  });
  useLocalBackHandler(() => { setShowSupport(false); return true; }, 30, showSupport);
  useEffect(() => {
      if (!showSupport && supportWasOpen.current) supportEntryRef.current?.focus({ preventScroll: true });
      supportWasOpen.current = showSupport;
  }, [showSupport]);
  const [showUsage, setShowUsage] = useState(false);
  // 从找存储的两个入口进来，直接落在「存储用量」页签
  const [usageTab, setUsageTab] = useState<'stats' | 'storage'>('stats');
  const openUsage = (entrance: '设置' | '备份与恢复' | '存储空间组件') => {
      trackEvent('打开使用情况', { 入口: entrance });
      setUsageTab(entrance === '设置' ? 'stats' : 'storage');
      setShowUsage(true);
  };
  useSettingsFocus('usage', () => openUsage('存储空间组件'));
  // 存储用量面板「导入的字体」一行的「管理」：打开外观并滚到全局字体
  const manageFonts = () => {
      appShortcutLaunch.request({ appId: AppID.Appearance, entryId: 'fonts' });
      openApp(AppID.Appearance);
  };
  const [showModelModal, setShowModelModal] = useState(false);
  // 打开模型弹窗那一刻的模型名：点 × 关掉时退回它，只有「确定」/点选列表才算数。
  const modelBeforePickerRef = useRef('');
  const [showVisionModelModal, setShowVisionModelModal] = useState(false);
  const [visionModelFilter, setVisionModelFilter] = useState('');
  const [showExportModal, setShowExportModal] = useState(false); // Used for completion now
  const [rescueOptions, setRescueOptions] = useState<RescueExportOptions | null>(null);
  const [exportController, setExportController] = useState<AbortController | null>(null);
  const [exportMissingAssets, setExportMissingAssets] = useState<BackupMissingAsset[]>([]);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [resetting, setResetting] = useState(false);
  /** 云端没清干净时停在这里：本地还一个字节都没动，等用户决定重试还是照样重置。 */
  const [resetCloudFailure, setResetCloudFailure] = useState<{ workerUrl: string; detail: string } | null>(null);
  const [showPresetModal, setShowPresetModal] = useState(false);
  const [holidaySettingsFocus] = useState(() => !floating && hasHolidaySettingsRequest());
  useEffect(() => { if (holidaySettingsFocus) consumeHolidaySettings(); }, [holidaySettingsFocus]);
  const [showRealtimeModal, setShowRealtimeModal] = useState(holidaySettingsFocus || entry === 'location');
  const [showMcpModal, setShowMcpModal] = useState(false);
  const [showMcpHelp, setShowMcpHelp] = useState(false);
  const [showCloudModal, setShowCloudModal] = useState(false);
  const [showGithubModal, setShowGithubModal] = useState(false);
  const [showCloudRestoreModal, setShowCloudRestoreModal] = useState(false);
  const [cloudBackupFiles, setCloudBackupFiles] = useState<import('../types').CloudBackupFile[]>([]);
  const [cloudBackupListState, setCloudBackupListState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [cloudBackupListError, setCloudBackupListError] = useState('');
  const [cloudTestResult, setCloudTestResult] = useState<string>('');
  const [cloudTesting, setCloudTesting] = useState(false);
  const [avatarModelInventory, setAvatarModelInventory] = useState<AvatarModelBackupInventory | null>(null);
  const [avatarModelBackupBusy, setAvatarModelBackupBusy] = useState(false);
  const [avatarModelBackupProgress, setAvatarModelBackupProgress] = useState<AvatarModelBackupProgress | null>(null);

  // 「该备份啦」提醒频率（1~30 天）。改动即落 localStorage（backupReminder 模块自管持久化）。
  const [backupReminderDays, setBackupReminderDays] = useState<number>(() => getBackupReminderState().intervalDays);
  const backupDaysAgo = useSyncExternalStore(subscribeToBackupDone, daysSinceLastBackup, daysSinceLastBackup);
  const hasJournalAppearanceOverride = Boolean(
    theme.journalAppearance
    && ((theme.journalAppearance.preset || 'original') !== 'original'
      || theme.journalAppearance.customCss?.trim())
  );

  const [resettingAppearance, setResettingAppearance] = useState(false);
  // 还原初始外观会清掉主题、壁纸、图标等整套外观，不属于「界面被挡住时脱困」的急救按钮，
  // 和同卡片另外两项一样先弹确认框（docs/destructive-confirmations.md 第三节）。
  const handleAppearanceEmergencyReset = async () => {
    const ok = await requestConfirm({
      title: tx('还原为初始外观？'),
      message: tx('主题色、壁纸、字体、应用图标、桌面小组件和装饰贴纸会全部还原成最初始状态。已保存的外观预设不会被删除，随时还能切回去。'),
      confirmText: '还原',
    });
    if (!ok) return;
    setResettingAppearance(true);
    trackEvent('使用外观急救', { 操作: '还原初始外观' });
    try { await resetAppearance(); }
    finally { setResettingAppearance(false); }
  };
  // 一键还原全部「聊天白框自定义 CSS」：清掉全局 + 每个角色自带的。
  // 兼作救援：单角色的坏 CSS 把聊天界面整崩、进不去该角色设置时，从这里一键全清即可恢复。
  const resetAllChromeCss = async () => {
    const ok = await requestConfirm({
      title: tx('还原全部聊天白框美化？'),
      message: tx('将清除全局与所有角色的聊天白框 CSS，聊天记录、角色设定与预设收藏均会保留。'),
      confirmText: '还原',
    });
    if (!ok) return;
    trackEvent('使用外观急救', { 操作: '还原全部聊天白框' });
    let n = 0;
    if (theme.chatChromeCustomCss) { updateTheme({ chatChromeCustomCss: '' }); n++; }
    (characters || []).forEach((c: any) => {
      if (c?.chromeCustomCss) { updateCharacter(c.id, { chromeCustomCss: '' } as any); n++; }
    });
    addToast(n ? t('auto_c1402c2a').split('{n}').join(String(n)) : t('auto_9be8e3e8'), n ? 'success' : 'info');
  };

  const handleJournalAppearanceEmergencyReset = async () => {
    const ok = await requestConfirm({
      title: tx('重置交换日记美化？'),
      message: tx('将清除交换日记的自定义样式与 CSS，恢复原版样式。'),
      confirmText: tx('重置'),
    });
    if (!ok) return;
    trackEvent('使用外观急救', { 操作: '重置交换日记美化' });
    await updateTheme({ journalAppearance: undefined });
    addToast(t('auto_be795357'), 'success');
  };

  // Cloud backup local config state (WebDAV)
  const [cbUrl, setCbUrl] = useState(cloudBackupConfig.webdavUrl);
  const [cbUsername, setCbUsername] = useState(cloudBackupConfig.username);
  const [cbPassword, setCbPassword] = useState(cloudBackupConfig.password);
  const [cbPath, setCbPath] = useState(cloudBackupConfig.remotePath || '/SullyBackup/');

  useEffect(() => {
      if (!showCloudModal) return;
      setCbUrl(cloudBackupConfig.webdavUrl);
      setCbUsername(cloudBackupConfig.username);
      setCbPassword(cloudBackupConfig.password);
      setCbPath(cloudBackupConfig.remotePath || '/SullyBackup/');
  }, [showCloudModal, cloudBackupConfig.webdavUrl, cloudBackupConfig.username, cloudBackupConfig.password, cloudBackupConfig.remotePath]);

  // GitHub local state
  const [ghToken, setGhToken] = useState(cloudBackupConfig.githubToken || '');
  const [ghRepo, setGhRepo] = useState(cloudBackupConfig.githubRepo || 'sully-backup');
  // 安全默认：旧版曾把代理默认打开。现在旧配置一律视为未重新确认，只有在
  // 新版说明下手动开启过（consentVersion=1）才保持勾选。
  const [ghUseProxy, setGhUseProxy] = useState(
      cloudBackupConfig.githubUseProxy === true && cloudBackupConfig.githubProxyConsentVersion === 1
  );
  const [ghShowAdvanced, setGhShowAdvanced] = useState(false);
  const [ghTesting, setGhTesting] = useState(false);
  const [ghRelayAsk, setGhRelayAsk] = useState(false);
  const [ghTestResult, setGhTestResult] = useState<string>('');

  // 主代理 Worker 地址（联网搜索 / 备份代理 / Notion / 飞书 / MCD·瑞幸 MCP / 网页抓取 / 小红书 Lite / 音乐都走它）。
  // 入口刻意低调：默认折叠，普通用户不需要碰，开箱即用。
  const [focusProxyConfigOnMount] = useState(() => !floating && consumeProxyWorkerSettingsFocus());
  const [proxyWorkerInput, setProxyWorkerInput] = useState(getProxyWorkerUrl());
  const [showProxyConfig, setShowProxyConfig] = useState(focusProxyConfigOnMount);
  const proxyConfigSectionRef = useRef<HTMLElement | null>(null);
  const [analyticsEnabled, setAnalyticsEnabledState] = useState(() => isAnalyticsEnabled());
  const [usageReminderOn, setUsageReminderOn] = useState(isUsageReminderEnabled);
  const [firecrawlKeyInput, setFirecrawlKeyInput] = useState(getFirecrawlApiKey);
  const [firecrawlUsage, setFirecrawlUsage] = useState<FirecrawlCreditUsage | null>(null);
  const [firecrawlChecking, setFirecrawlChecking] = useState(false);
  const [firecrawlCheckResult, setFirecrawlCheckResult] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
      if (!focusProxyConfigOnMount || !showProxyConfig) return;
      const frame = window.requestAnimationFrame(() => {
          proxyConfigSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      return () => window.cancelAnimationFrame(frame);
  }, [focusProxyConfigOnMount, showProxyConfig]);

  // 每次打开实时感知面板时查余额，不消耗抓取 credit。失败不影响其他配置。
  useEffect(() => {
      if (!showRealtimeModal) return;
      const key = getFirecrawlApiKey();
      if (!key) return;
      let active = true;
      setFirecrawlChecking(true);
      getFirecrawlCreditUsage(key)
          .then(usage => {
              if (!active) return;
              setFirecrawlUsage(usage);
              setFirecrawlCheckResult({ ok: true, text: tx('Firecrawl 已连接') });
          })
          .catch((error: any) => {
              if (!active) return;
              setFirecrawlUsage(null);
              setFirecrawlCheckResult({ ok: false, text: error?.message || tx('Firecrawl 连接失败') });
          })
          .finally(() => { if (active) setFirecrawlChecking(false); });
      return () => { active = false; };
  }, [showRealtimeModal]);

  // 实时感知配置的本地状态
  const [rtWeatherEnabled, setRtWeatherEnabled] = useState(realtimeConfig.weatherEnabled);
  const [rtUserLocation, setRtUserLocation] = useState<UserLocationConfig>(() => { try { return loadUserLocationConfig(); } catch { return { enabled: false, regions: [] }; } });
  const [rtUserLocationPage, setRtUserLocationPage] = useState<UserLocationSettingsPage>(holidaySettingsFocus ? 'holidays' : 'location');
  const [rtUserLocationBusy, setRtUserLocationBusy] = useState(false);
  useSettingsFocus('location', () => {
      setRtUserLocationPage('location');
      setShowRealtimeModal(true);
  });
  const primaryAwarenessPage = rtUserLocationPage === 'location' || rtUserLocationPage in awarenessSections;
  const awarenessGroup = awarenessGroups.find(group => group.pages.some(id => id === rtUserLocationPage)) ?? awarenessGroups[0];
  const resetRealtimeDraftFromSaved = () => {
      setRtWeatherEnabled(realtimeConfig.weatherEnabled);
      setRtUserLocation(() => { try { return loadUserLocationConfig(); } catch { return { enabled: false, regions: [] }; } });
      setRtUserHolidays({ ...(realtimeConfig.userHolidays || { enabled: false, countryCode: '' }) });
      setRtWeatherKey(realtimeConfig.weatherApiKey);
      setRtWeatherFreeSource(normalizeFreeWeatherSource(realtimeConfig.weatherFreeSource));
      setRtWeatherCities(cleanCharacterWeatherCities(realtimeConfig.weatherCities));
      setRtWeatherCity(realtimeConfig.weatherCity);
      setRtNewsEnabled(realtimeConfig.newsEnabled);
      setRtNewsApiKey(realtimeConfig.newsApiKey || '');
      setRtNewsPlatforms(realtimeConfig.newsPlatforms || ['weibo', 'zhihu', 'baidu', 'bilibili', 'douyin']);
      setRtNotionEnabled(realtimeConfig.notionEnabled);
      setRtNotionKey(realtimeConfig.notionApiKey);
      setRtNotionDbId(realtimeConfig.notionDatabaseId);
      setRtNotionNotesDbId(realtimeConfig.notionNotesDatabaseId || '');
      setRtFeishuEnabled(realtimeConfig.feishuEnabled);
      setRtFeishuAppId(realtimeConfig.feishuAppId);
      setRtFeishuAppSecret(realtimeConfig.feishuAppSecret);
      setRtFeishuBaseId(realtimeConfig.feishuBaseId);
      setRtFeishuTableId(realtimeConfig.feishuTableId);
      setRtXhsEnabled(realtimeConfig.xhsEnabled);
      const storedUrl = realtimeConfig.xhsMcpConfig?.serverUrl || '';
      const storedMode = resolveXhsDeploymentMode(realtimeConfig.xhsMcpConfig, `${getProxyWorkerUrl()}/api`);
      const isLoc = storedMode === 'local';
      setRtXhsMcpEnabled(realtimeConfig.xhsMcpConfig?.enabled || false);
      setRtXhsMode(isLoc ? 'local' : 'lite');
      setRtXhsLocalUrl(isLoc ? storedUrl : 'http://localhost:18060/mcp');
      setRtXhsNickname(realtimeConfig.xhsMcpConfig?.loggedInNickname || '');
      setRtXhsUserId(realtimeConfig.xhsMcpConfig?.loggedInUserId || '');
      setRtXhsCookie(realtimeConfig.xhsMcpConfig?.cookie || '');
      setRtXhsPlatform(realtimeConfig.xhsMcpConfig?.platform);
  };
  const closeRealtimePage = () => {
      if (rtUserLocationBusy) return;
      if (!primaryAwarenessPage) setRtUserLocationPage(getUserLocationParentPage(rtUserLocationPage));
      else {
          resetRealtimeDraftFromSaved();
          setShowRealtimeModal(false);
          if (entry === 'location') floating?.close();
      }
  };
  const [rtUserHolidays, setRtUserHolidays] = useState<UserHolidayConfig>(() => ({ ...(realtimeConfig.userHolidays || { enabled: false, countryCode: '' }), ...(holidaySettingsFocus ? { enabled: true } : {}) }));
  const [rtWeatherKey, setRtWeatherKey] = useState(realtimeConfig.weatherApiKey);
  const [rtWeatherFreeSource, setRtWeatherFreeSource] = useState(() => normalizeFreeWeatherSource(realtimeConfig.weatherFreeSource));
  const [rtWeatherCities, setRtWeatherCities] = useState(()=>cleanCharacterWeatherCities(realtimeConfig.weatherCities));
  const [rtWeatherCity, setRtWeatherCity] = useState(realtimeConfig.weatherCity);
  const [rtNewsEnabled, setRtNewsEnabled] = useState(realtimeConfig.newsEnabled);
  const [rtNewsApiKey, setRtNewsApiKey] = useState(realtimeConfig.newsApiKey || '');
  const [rtBraveOpen, setRtBraveOpen] = useState(false);
  const [elevenAdvancedOpen, setElevenAdvancedOpen] = useState(false);
  const [rtNewsPlatforms, setRtNewsPlatforms] = useState<string[]>(realtimeConfig.newsPlatforms || ['weibo', 'zhihu', 'baidu', 'bilibili', 'douyin']);
  const [rtNotionEnabled, setRtNotionEnabled] = useState(realtimeConfig.notionEnabled);
  const [rtNotionKey, setRtNotionKey] = useState(realtimeConfig.notionApiKey);
  const [rtNotionDbId, setRtNotionDbId] = useState(realtimeConfig.notionDatabaseId);
  const [rtNotionNotesDbId, setRtNotionNotesDbId] = useState(realtimeConfig.notionNotesDatabaseId || '');
  const [rtFeishuEnabled, setRtFeishuEnabled] = useState(realtimeConfig.feishuEnabled);
  const [rtFeishuAppId, setRtFeishuAppId] = useState(realtimeConfig.feishuAppId);
  const [rtFeishuAppSecret, setRtFeishuAppSecret] = useState(realtimeConfig.feishuAppSecret);
  const [rtFeishuBaseId, setRtFeishuBaseId] = useState(realtimeConfig.feishuBaseId);
  const [rtFeishuTableId, setRtFeishuTableId] = useState(realtimeConfig.feishuTableId);
  const [rtXhsEnabled, setRtXhsEnabled] = useState(realtimeConfig.xhsEnabled);
  // lite 模式走中心配置的主代理 worker（/api 是 worker/index.js 里的 XHSLite 桥）。
  // 用户改了「自定义网络代理」，lite 模式自动跟着切到新 worker。
  const XHS_LITE_URL = `${getProxyWorkerUrl()}/api`;
  const XHS_RISK_TEXT = '使用提示：Lite 通过网页接口连接小红书，平台规则变化时可能出现登录失效或功能暂时不可用。建议先用小号体验，并在发布或互动前确认内容。';
  const XHS_COOKIE_GUIDE = [
    '【获取小红书 cookie 教程】',
    '1. 用电脑浏览器(Chrome/Edge)登录实际分配给你的站点：www.xiaohongshu.com 或 www.rednote.com',
    '2. 按 F12 打开开发者工具，切到「Network/网络」标签',
    '3. 刷新页面，点列表最上面那条「explore」(document 类型，发给当前网站的主请求)',
    '4. 右侧切到「Headers/标头」，往下滚到「Request Headers/请求标头」',
    '5. 找到 cookie: 开头那一行(很长一串)',
    '6. 复制它后面整段的值：可把 Request Headers 右边的「Raw」开关打开看纯文本更好选，或在值上右键 Copy value，或选中后 Ctrl+C',
    '7. 确认这串里有 a1= 和 web_session= 两个字段(最关键)，粘到「小红书 Lite」的 cookie 框',
    'Lite 会自动判断这串 Cookie 属于国内小红书还是全球 RedNote；不用自己补 gid、bRequestId 等会随站点变化的字段。',
    '注意：别用 Console 的 document.cookie，拿不到 web_session(httpOnly)。cookie 数天~数周会过期，失效重复制即可。',
  ].join('\n');
  const _xhsCfgUrl = realtimeConfig.xhsMcpConfig?.serverUrl || '';
  // 部署模式与协议分开保存：本地 Skills 和云端 Lite 都是 /api，不能再凭路径判断。
  const _xhsStoredMode = resolveXhsDeploymentMode(realtimeConfig.xhsMcpConfig, XHS_LITE_URL);
  const _xhsIsLocal = _xhsStoredMode === 'local';
  const [rtXhsMcpEnabled, setRtXhsMcpEnabled] = useState(realtimeConfig.xhsMcpConfig?.enabled || false);
  const [rtXhsMode, setRtXhsMode] = useState<'lite' | 'local'>(_xhsIsLocal ? 'local' : 'lite');
  const [rtXhsLocalUrl, setRtXhsLocalUrl] = useState(_xhsIsLocal ? _xhsCfgUrl : 'http://localhost:18060/mcp');
  const [rtXhsNickname, setRtXhsNickname] = useState(realtimeConfig.xhsMcpConfig?.loggedInNickname || '');
  const [rtXhsUserId, setRtXhsUserId] = useState(realtimeConfig.xhsMcpConfig?.loggedInUserId || '');
  const [rtXhsCookie, setRtXhsCookie] = useState(realtimeConfig.xhsMcpConfig?.cookie || '');
  const [showRtXhsCookie, setShowRtXhsCookie] = useState(false);
  const [rtXhsPlatform, setRtXhsPlatform] = useState<'xhs' | 'rednote' | undefined>(realtimeConfig.xhsMcpConfig?.platform);
  const [rtXhsGuideOpen, setRtXhsGuideOpen] = useState(false);
  const [rtTestStatuses, setRtTestStatuses] = useState<Record<string, string>>({});
  const renderRtTestStatus = (key: string) => {
      const status = rtTestStatuses[key];
      return status ? <div role="status" aria-live="polite" className={`p-3 rounded-xl text-xs font-medium whitespace-pre-wrap break-words [overflow-wrap:anywhere] ${status.includes('成功') ? 'bg-emerald-100 text-emerald-700' : status.includes('失败') || status.includes('错误') ? 'bg-red-100 text-red-600' : 'bg-slate-100 text-slate-600'}`}>{status}</div> : null;
  };

  // 麦当劳 MCP (token / 启用态都直接存 localStorage, 不进 realtimeConfig)
  const [mcdToken, setMcdTokenState] = useState(() => getMcdToken());
  const [mcdEnabled, setMcdEnabledState] = useState(() => isMcdEnabled());
  const [mcdTestStatus, setMcdTestStatus] = useState('');
  const [mcdTesting, setMcdTesting] = useState(false);

  // 瑞幸 MCP (与麦当劳同构)
  const [luckinToken, setLuckinTokenState] = useState(() => getLuckinToken());
  const [luckinEnabled, setLuckinEnabledState] = useState(() => isLuckinEnabled());
  const [luckinTestStatus, setLuckinTestStatus] = useState('');
  const [luckinTesting, setLuckinTesting] = useState(false);

  const [amsgPage, setAmsgPage] = useState<AmsgSettingsPage | null>(entry === 'amsg2' ? 'config' : null);
  const amsgEntryFocus = useRef<HTMLElement | null>(null);
  const amsgWasOpen = useRef(false);
  useEffect(() => {
      if (!amsgPage && amsgWasOpen.current) amsgEntryFocus.current?.focus({ preventScroll: true });
      amsgWasOpen.current = Boolean(amsgPage);
  }, [amsgPage]);
  const openAmsgPage = (page: AmsgSettingsPage) => {
      amsgEntryFocus.current = document.activeElement as HTMLElement | null;
      if (page === 'config' || page === 'overview') trackEvent('打开主动消息2.0配置');
      setAmsgPage(page);
  };
  useSettingsFocus('amsg2', () => openAmsgPage('config'));
  const [amsgGlobalConfig, setAmsgGlobalConfig] = useState<{ workerUrl: string; enabled?: boolean; initializedAt?: number } | null>(null);
  const [amsgGlobalToggling, setAmsgGlobalToggling] = useState(false);
  const [amsgCloudCronPaused, setAmsgCloudCronPaused] = useState(false);

  useEffect(() => {
      if (entry && entry !== 'amsg2') return;
      let alive = true;
      void ActiveMsgStore.getGlobalConfig()
          .then((cfg) => { if (alive) setAmsgGlobalConfig(cfg); })
          .catch(() => {});
      const onGlobalCfg = (ev: Event) => {
          const detail = (ev as CustomEvent).detail;
          if (detail) {
              setAmsgGlobalConfig(detail);
              // 总开关已落盘为暂停时，立即冲刷 800ms 防抖内的 MCP 改动——syncAmsgToolConfig 在暂停态下
              // 仅写 localStorage 底账、零网络请求，这样重新开启后不会漏同步。
              if (!isAmsg2GloballyEnabled(detail)) flushMcpToolConfigSync();
          }
      };
      const onCronChanged = (ev: Event) => {
          const detail = (ev as CustomEvent<{ enabled?: boolean }>).detail;
          if (detail && typeof detail.enabled === 'boolean') {
              setAmsgCloudCronPaused(!detail.enabled);
          }
      };
      window.addEventListener(AMSG_GLOBAL_CONFIG_EVENT, onGlobalCfg);
      window.addEventListener(AMSG_CRON_TRIGGER_EVENT, onCronChanged);
      return () => {
          alive = false;
          window.removeEventListener(AMSG_GLOBAL_CONFIG_EVENT, onGlobalCfg);
          window.removeEventListener(AMSG_CRON_TRIGGER_EVENT, onCronChanged);
      };
  }, [entry]);

  useEffect(() => {
      if (!amsgGlobalConfig?.initializedAt || !isAmsg2WorkerActive(amsgGlobalConfig)) {
          setAmsgCloudCronPaused(false);
          return;
      }
      let alive = true;
      void ActiveMsgClient.getCronTriggerState().then((state) => {
          if (alive) setAmsgCloudCronPaused(isCloudCronPaused(state));
      });
      return () => { alive = false; };
  }, [amsgGlobalConfig?.workerUrl, amsgGlobalConfig?.initializedAt, amsgGlobalConfig?.enabled, amsgPage]);

  const handleToggleAmsg2Global = async (next: boolean) => {
      if (amsgGlobalToggling) return;
      setAmsgGlobalToggling(true);
      try {
          const result = await setAmsg2GlobalEnabled(next, {
              characters,
              userProfile,
              groups,
              realtimeConfig,
              apiConfig,
          });
          if (!result.ok) {
              addToast(
                  result.errorMessage || t('auto_39201398'),
                  'error',
              );
              return;
          }
          if (!next) {
              addToast(
                  result.cronNotice || t('auto_48dec826'),
                  result.cronNotice ? 'info' : 'success',
              );
          } else {
              addToast(
                  result.cronNotice || t('auto_853773e5'),
                  result.cronNotice ? 'info' : 'success',
              );
          }
      } finally {
          setAmsgGlobalToggling(false);
      }
  };
  const [exportUserScope, setExportUserScope] = useState<'current' | 'all'>('current');
  // 卡片内页签：备份默认打开已在用的那一侧
  const [backupTab, setBackupTab] = useState<'local' | 'cloud'>(() => cloudBackupConfig.enabled ? 'cloud' : 'local');
  const [apiTab, setApiTab] = useState<'chat' | 'vision' | 'video' | 'decision' | 'logs'>(entry === 'vision' || entry === 'video' ? entry : 'chat');
  const [videoFocus, setVideoFocus] = useState<CompanionVideoProvider>();
  const [voiceFocus, setVoiceFocus] = useState<{ provider?: TtsProvider }>();
  const [voiceTab, setVoiceTab] = useState<'voice' | 'song'>('voice');
  const [extensionTab, setExtensionTab] = useState<'realtime' | 'mcp'>('realtime');
  /**
   * 文件导出带不带主动消息 2.0 的后端连接；个人云备份始终携带完整连接。
   *
   * 默认不带。备份是会被分享出去的，带上就等于把自己那台 Worker 的钥匙一起发了：
   * 对方的 App 会静默连上来，把 ta 的 API 凭据和聊天上下文写进你的 D1，而 ta 手里的
   * 主密钥能解开你那台机器上所有的密文。换设备恢复自己的备份才需要它。
   */
  const [exportBackendConnection, setExportBackendConnection] = useState(() => readBackupPreferences().includeBackendConnection);
  /** 文件导出带不带 API 密钥；默认带，个人云备份始终带。登记的字段见 utils/backupSecrets.ts。 */
  const [exportApiKeys, setExportApiKeys] = useState(() => readBackupPreferences().includeApiKeys);

  // 模型选择 Modal 的过滤 + 公共前缀（memo 掉，避免每次 Settings 重渲染都重算）
  const visionModelPickerView = useMemo(
      () => buildModelPickerView(availableVisionModels, visionModelFilter),
      [visionModelFilter, availableVisionModels],
  );

  // For web download link
  const [downloadUrl, setDownloadUrl] = useState<string>('');
  const [downloadFileName, setDownloadFileName] = useState('Sully_Backup.zip');
  // 用 ref 跟住当前的 object URL，关弹窗 / 重新导出 / 卸载时都能 revoke 到最新那个，
  // 不受 state 闭包过期影响。
  const downloadUrlRef = useRef<string>('');
  const recordManualBackupRef = useRef<(() => void) | null>(null);
  const revokeDownloadUrl = useCallback(() => {
      if (downloadUrlRef.current) {
          URL.revokeObjectURL(downloadUrlRef.current);
          downloadUrlRef.current = '';
      }
      setDownloadUrl('');
  }, []);
  useEffect(() => () => {
      if (downloadUrlRef.current) URL.revokeObjectURL(downloadUrlRef.current);
  }, []);

  const [statusMsg, setStatusMsg] = useState('');
  const [testingApi, setTestingApi] = useState(false);
  const [testApiResult, setTestApiResult] = useState<string | null>(null);
  const importInputRef = useRef<HTMLInputElement>(null);
  const independentImportInputRef = useRef<HTMLInputElement>(null);
  const [rescueGuideOpen, setRescueGuideOpen] = useState(false);
  useLocalBackHandler(() => { setRescueGuideOpen(false); return true; }, 30, rescueGuideOpen);
  const avatarModelBackupInputRef = useRef<HTMLInputElement>(null);
  const refreshAvatarModelInventory = useCallback(async () => {
      try {
          setAvatarModelInventory(await getAvatarModelBackupInventory());
      } catch (error) {
          console.warn('[Settings] 读取模型备份清单失败', error);
      }
  }, []);
  useEffect(() => { if (!entry || entry === 'backup') void refreshAvatarModelInventory(); }, [entry, refreshAvatarModelInventory]);

  // 把已保存的配置同步进上面这些输入框。
  //
  // 三个区块（主 API / 识图 / 其他）各同步各的，依赖写到具体字段值上——**不能**整个
  // apiConfig 当依赖：updateApiConfig 每次都返回新对象，那样在识图区点一下保存，
  // 主 API 这边还没保存的输入就被悄悄冲回旧值了，而且界面上完全看不出来。
  useEffect(() => {
      setLocalUrl(apiConfig.baseUrl);
      setLocalApiType(llmApiType(apiConfig));
      setLocalKey(apiConfig.apiKey);
      setLocalModel(String(apiConfig.model || ''));
      setLocalStream(apiConfig.stream === true);
      setLocalMaxTokens(apiConfig.maxTokens ?? 8000);
      setLocalTemperature(typeof apiConfig.temperature === 'number' ? apiConfig.temperature : 0.85);
  }, [apiConfig.baseUrl, apiConfig.apiKey, apiConfig.model, apiConfig.stream, apiConfig.temperature, apiConfig.maxTokens, apiConfig.apiType]);

  useEffect(() => {
      setLocalVisionEnabled(apiConfig.visionApi?.enabled === true);
  }, [apiConfig.visionApi?.enabled]);
  useEffect(() => {
      setLocalVisionUrl(apiConfig.visionApi?.baseUrl || '');
      setLocalVisionKey(apiConfig.visionApi?.apiKey || '');
      setLocalVisionModel(apiConfig.visionApi?.model || '');
  }, [apiConfig.visionApi?.baseUrl || '', apiConfig.visionApi?.apiKey || '', apiConfig.visionApi?.model || '']);

  useEffect(() => {
      setLocalMiniMaxKey(apiConfig.minimaxApiKey || '');
      setLocalMiniMaxGroupId(apiConfig.minimaxGroupId || '');
      setLocalMiniMaxRegion(apiConfig.minimaxRegion === 'overseas' ? 'overseas' : 'domestic');
      setLocalAceStepKey(apiConfig.aceStepApiKey || '');
      setLocalTtsProvider(
          apiConfig.ttsProvider === 'fishaudio' || apiConfig.ttsProvider === 'elevenlabs'
              ? apiConfig.ttsProvider
              : 'minimax'
      );
      setLocalSttProvider(apiConfig.sttProvider);
      setLocalFishKey(apiConfig.fishAudioApiKey || '');
      setLocalFishModel(apiConfig.fishAudioModel || DEFAULT_FISH_MODEL);
      setLocalElevenLabsKey(apiConfig.elevenLabsApiKey || '');
      setLocalElevenLabsModel(apiConfig.elevenLabsModel || DEFAULT_ELEVENLABS_MODEL);
      setLocalElevenLabsStability(apiConfig.elevenLabsStability ?? 0.5);
      setLocalElevenLabsSimilarityBoost(apiConfig.elevenLabsSimilarityBoost ?? 0.8);
      setLocalElevenLabsStyle(apiConfig.elevenLabsStyle ?? 0);
      setLocalElevenLabsUseSpeakerBoost(apiConfig.elevenLabsUseSpeakerBoost === true);
      setLocalVoicePromptMinimax(apiConfig.voicePrompts?.minimax || '');
      setLocalVoicePromptFish(apiConfig.voicePrompts?.fishaudio || '');
      setLocalVoicePromptElevenLabs(apiConfig.voicePrompts?.elevenlabs || '');
      setLocalVoicePromptDate(apiConfig.voicePrompts?.dateVoice || '');
  }, [
      apiConfig.minimaxApiKey, apiConfig.minimaxGroupId, apiConfig.minimaxRegion, apiConfig.aceStepApiKey,
      apiConfig.ttsProvider, apiConfig.sttProvider, apiConfig.fishAudioApiKey, apiConfig.fishAudioModel,
      apiConfig.elevenLabsApiKey, apiConfig.elevenLabsModel, apiConfig.elevenLabsStability,
      apiConfig.elevenLabsSimilarityBoost, apiConfig.elevenLabsStyle, apiConfig.elevenLabsUseSpeakerBoost,
      apiConfig.voicePrompts?.minimax, apiConfig.voicePrompts?.fishaudio,
      apiConfig.voicePrompts?.elevenlabs, apiConfig.voicePrompts?.dateVoice,
  ]);

  // 当前生效的是哪条预设 —— 按已保存的配置反查，不额外记状态。
  // 这样刷新、手改 URL、导入备份之后，界面上的「使用中」永远等于请求真的会发去哪。
  const activePresetId = useMemo(
      () => findActivePresetId(apiPresets, apiConfig),
      [apiPresets, apiConfig.baseUrl, apiConfig.apiKey, apiConfig.model],
  );

  /**
   * 把一份配置真正切过去。保存按钮和点预设走的是同一条路——除了写进全局配置，
   * 还要把已排程的主动消息凭据一起换掉，否则聊天换了、后台任务还拿旧 Key 打请求。
   */
  const commitApiConfig = useCommitApiConfig();

  /**
   * 点预设 = 直接切过去并生效，没有「载入了但还没保存」的中间状态。
   * 上面的输入框由 apiConfig 同步 effect 自己跟上，不在这里手动塞。
   * MiniMax / AceStep 那些不归预设管：一个人通常只有一个语音账号，换 LLM 不该动它。
   */
  const applyPreset = (preset: typeof apiPresets[0]) => {
      // 已经在用这条也照切：「使用中」只看 URL/Key/Model 三件套，温度、流式可能被手调过，
      // 再点一下的语义就是「整套回到这条预设存的样子」。
      commitApiConfig(configFromPreset(preset));
      addToast(t('auto_454634f0').split('{name}').join(String(preset.name)), 'success');
  };

  const openEditPreset = (preset: typeof apiPresets[0]) => {
      setCopyingPreset(false);
      const isActive = activePresetId === preset.id;
      setEditingPresetId(preset.id);
      setEditPresetName(preset.name);
      setEditPresetGroup(preset.group || '');
      setEditPresetUrl(preset.config.baseUrl || '');
      setEditPresetApiType(llmApiType(preset.config));
      setEditPresetKey(preset.config.apiKey || '');
      setEditPresetModel(preset.config.model || '');
      setEditPresetMaxTokens(isActive ? localMaxTokens : (preset.config.maxTokens ?? localMaxTokens));
      // 当前正在使用的预设要接住主表单里刚改的高级设置：用户点铅笔再点保存即可写回，
      // 不必猜还要额外按一次「用当前配置填入」。非当前/老预设则读取自身，缺字段才回退。
      setEditPresetStream(
          isActive ? localStream : (typeof preset.config.stream === 'boolean' ? preset.config.stream : localStream),
      );
      setEditPresetTemperature(
          isActive
              ? localTemperature
              : (typeof preset.config.temperature === 'number' ? preset.config.temperature : localTemperature),
      );
  };

  const handleUpdatePreset = () => {
      const preset = apiPresets.find(item => item.id === editingPresetId);
      if (!preset) return;
      const name = editPresetName.trim();
      if (!name) {
          addToast(t('auto_f4a1dd70'), 'error');
          return;
      }
      const nextConfig = {
          ...preset.config,
          baseUrl: normalizeLlmBaseUrl(normalizeApiBaseUrl(editPresetUrl), editPresetApiType),
          apiType: editPresetApiType,
          apiKey: normalizeApiCredential(editPresetKey),
          model: normalizeApiModel(editPresetModel),
          stream: editPresetStream,
          temperature: editPresetTemperature,
          maxTokens: editPresetMaxTokens,
      };
      if (copyingPreset) {
          addApiPreset(name, nextConfig, editPresetGroup);
          trackEvent('保存 API 预设副本');
          setEditingPresetId(null);
          addToast(t('auto_1317fd7d').split('{name}').join(String(name)), 'success');
          return;
      }
      // 「正在用的就是这条」要在改之前问，改完值就对不上了
      const wasActive = activePresetId === preset.id;
      updateApiPreset(preset.id, name, nextConfig, editPresetGroup);
      // 改的正好是当前生效那条 → 生效配置跟着走，否则界面写着新 Key、请求还在用旧的
      if (wasActive) commitApiConfig(configFromPreset({ ...preset, name, config: nextConfig }));
      setEditingPresetId(null);
      addToast(wasActive ? t('auto_fc4e3706').split('{name}').join(String(name)) : t('auto_d0290f4e').split('{name}').join(String(name)), 'success');
  };

  const copyEditedPreset = () => {
      const base = (editPresetName.trim() || 'API 预设') + ' 副本';
      const names = new Set(apiPresets.map(preset => preset.name));
      let name = base;
      for (let n = 2; names.has(name); n++) name = `${base} ${n}`;
      setEditPresetName(name);
      setCopyingPreset(true);
  };

  const deleteEditedPreset = async () => {
      const preset = apiPresets.find(item => item.id === editingPresetId);
      if (!preset) return;
      const ok = await requestConfirm({
          title: tx('确定删除预设「{name}」？', { name: preset.name }),
          message: tx('删除后需要重新填写配置才能加回。'),
          confirmText: tx('确认删除'),
      });
      if (!ok) return;
      removeApiPreset(preset.id);
      trackEvent('删除 API 预设');
      setEditingPresetId(null);
      addToast(t('auto_35fe3a6d').split('{name}').join(String(preset.name)), 'success');
  };

  const handleSavePreset = () => {
      if (!newPresetName.trim()) {
          addToast(t('auto_35e56b5a'), 'error');
          return;
      }
      addApiPreset(newPresetName, {
        baseUrl: normalizeLlmBaseUrl(normalizeApiBaseUrl(localUrl), localApiType),
        apiType: localApiType,
        apiKey: normalizeApiCredential(localKey),
        model: normalizeApiModel(localModel),
        stream: localStream,
        temperature: localTemperature,
        maxTokens: localMaxTokens,
      }, newPresetGroup);
      setNewPresetName('');
      setNewPresetGroup('');
      setShowPresetModal(false);
      addToast(t('auto_98332776'), 'success');
  };

  /**
   * 保存下面这份表单 = 改「当前生效的配置」，**不会**顺手覆盖任何一条预设。
   * 想把改动存回预设，走预设那排的铅笔（弹窗里可一键填入当前配置）。
   *
   * modelOverride：模型弹窗里刚选定的模型。setLocalModel 要到下一次渲染才生效，
   * 选完立刻保存时得把它直接递进来，不然存进去的还是选之前那个。
   */
  const handleSaveApi = (modelOverride?: string) => {
    const nextConfig = {
      apiKey: normalizeApiCredential(localKey),
      baseUrl: normalizeLlmBaseUrl(normalizeApiBaseUrl(localUrl), localApiType),
      apiType: localApiType,
      model: normalizeApiModel(modelOverride ?? localModel),
      stream: localStream,
      temperature: localTemperature,
      maxTokens: localMaxTokens,
    };
    // 「是不是来自某条预设」要在保存之前问，存完值就对不上了
    const sourcePreset = apiPresets.find(preset => preset.id === activePresetId);
    setLocalKey(nextConfig.apiKey);
    setLocalUrl(nextConfig.baseUrl);
    setLocalModel(nextConfig.model);
    commitApiConfig(nextConfig);
    setStatusMsg('配置已保存');
    setTimeout(() => setStatusMsg(''), 2000);
    if (sourcePreset && presetDiffersFromConfig(sourcePreset, nextConfig)) {
      setPresetWriteback({ presetId: sourcePreset.id, config: nextConfig });
    }
  };

  // 把刚保存的当前配置写回它原来那条预设。当前配置已经生效了，这里只动预设。
  const confirmPresetWriteback = () => {
    setPresetWriteback(null);
    if (!presetWriteback) return;
    const preset = apiPresets.find(item => item.id === presetWriteback.presetId);
    if (!preset) return;  // 弹窗开着的时候这条被删了
    updateApiPreset(preset.id, preset.name, { ...preset.config, ...presetWriteback.config });
    addToast(t('auto_eae98fbd').split('{name}').join(String(preset.name)), 'success');
  };

  // 模型弹窗：选定即保存生效（连同表单里的 URL / Key 一起，跟「保存配置」同一条路），
  // 不留「弹窗里点了确定、其实还没保存」的中间状态。× 关掉 = 放弃这次挑选。
  const openModelPicker = () => {
    modelBeforePickerRef.current = localModel;
    setShowModelModal(true);
  };

  const cancelModelPicker = () => {
    setLocalModel(modelBeforePickerRef.current);
    setShowModelModal(false);
  };

  const confirmModelPicker = (model: string) => {
    setLocalModel(model);
    setShowModelModal(false);
    handleSaveApi(model);
  };

  const handleSaveVisionApi = (enabled = localVisionEnabled) => {
    const nextVisionApi = {
      enabled,
      baseUrl: normalizeApiBaseUrl(localVisionUrl),
      apiKey: normalizeApiCredential(localVisionKey),
      model: normalizeApiModel(localVisionModel),
    };
    if (nextVisionApi.enabled && (!nextVisionApi.baseUrl || !nextVisionApi.apiKey || !nextVisionApi.model)) {
      addToast(t('auto_44dde487'), 'error');
      return;
    }
    setLocalVisionUrl(nextVisionApi.baseUrl);
    setLocalVisionKey(nextVisionApi.apiKey);
    setLocalVisionModel(nextVisionApi.model);
    updateApiConfig({ visionApi: nextVisionApi });
    setVisionStatusMsg(nextVisionApi.enabled ? '识图 API 已接入' : '已关闭，沿用原有识图方式');
    setTimeout(() => setVisionStatusMsg(''), 2200);
  };

  const handleToggleVisionApi = () => {
    const enabled = !localVisionEnabled;
    setLocalVisionEnabled(enabled);
    if (!enabled) {
      updateApiConfig({ visionApi: {
        baseUrl: '', apiKey: '', model: '', ...apiConfig.visionApi, enabled: false,
      } });
      setVisionStatusMsg('已关闭，沿用原有识图方式');
      setTimeout(() => setVisionStatusMsg(''), 2200);
    } else if (apiConfig.visionApi?.baseUrl && apiConfig.visionApi?.model) {
      updateApiConfig({ visionApi: { ...apiConfig.visionApi, enabled: true } });
      setVisionStatusMsg('识图 API 已接入');
      setTimeout(() => setVisionStatusMsg(''), 2200);
    } else {
      setVisionStatusMsg('请选择预设或填写完整的识图 API，自动保存后接入');
      setTimeout(() => setVisionStatusMsg(''), 2600);
    }
  };

  const loadVisionApiPreset = (preset: typeof apiPresets[0]) => {
    const next = visionApiConfigFromPreset(preset);
    setSelectedVisionPresetId(preset.id);
    setLocalVisionEnabled(true);
    setLocalVisionUrl(next.baseUrl);
    setLocalVisionKey(next.apiKey);
    setLocalVisionModel(next.model);
    setVisionTestResult(null);
    setVisionStatusMsg(`已载入预设：${preset.name}`);
    setTimeout(() => setVisionStatusMsg(''), 2200);
    addToast(t('auto_cda65051').split('{name}').join(String(preset.name)), 'info');
  };

  const fetchVisionModels = async () => {
    const baseUrl = normalizeApiBaseUrl(localVisionUrl);
    const apiKey = normalizeApiCredential(localVisionKey);
    if (!baseUrl) { setVisionStatusMsg('请先填写识图 URL'); return; }
    setIsLoadingVisionModels(true);
    setVisionStatusMsg('正在拉取识图模型...');
    setVisionTestResult(null);
    try {
      const response = await fetch(`${baseUrl}/models`, {
        method: 'GET',
        headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const models = extractModelIds(await safeResponseJson(response));
      if (models.length === 0) {
        setVisionStatusMsg('模型列表为空或格式不兼容');
        return;
      }
      setAvailableVisionModels(models);
      try { localStorage.setItem(VISION_MODEL_LIST_STORAGE_KEY, JSON.stringify(models)); } catch { /* ignore */ }
      if (!models.includes(normalizeApiModel(localVisionModel))) {
        setLocalVisionModel(models[0]);
        setSelectedVisionPresetId(null);
      }
      setVisionStatusMsg(`获取到 ${models.length} 个识图模型`);
      setVisionModelFilter('');
      setShowVisionModelModal(true);
    } catch (error: any) {
      console.error('Fetch Vision Models Error', error);
      setVisionStatusMsg(`拉取失败${error?.message ? `：${error.message}` : ''}`);
    } finally {
      setIsLoadingVisionModels(false);
    }
  };

  const handleTestVisionApi = async () => {
    const config = {
      enabled: true,
      baseUrl: normalizeApiBaseUrl(localVisionUrl),
      apiKey: normalizeApiCredential(localVisionKey),
      model: normalizeApiModel(localVisionModel),
    };
    if (!config.baseUrl || !config.apiKey || !config.model) {
      setVisionTestResult('❌ 请先填写完整的 URL、Key 和 Model');
      return;
    }
    setTestingVisionApi(true);
    setVisionTestResult(null);
    try {
      const description = await describeImageWithVisionApi(VISION_API_TEST_IMAGE_DATA_URL, config, {
        appId: 'settings',
        appName: '设置',
        purpose: '测试连接',
      });
      setVisionTestResult(`✅ 识图成功 — ${description.slice(0, 80)}`);
      trackEvent('测试识图 API', { result: '成功' });
    } catch (error: any) {
      console.error('Test Vision API Error', error);
      setVisionTestResult(`❌ 识图失败：${error?.message || '未知错误'}`);
      trackEvent('测试识图 API', { result: '失败' });
    } finally {
      setTestingVisionApi(false);
    }
  };

  const buildOtherApiConfig = (overrides: Partial<APIConfig> = {}): Partial<APIConfig> => ({
      minimaxApiKey: localMiniMaxKey,
      minimaxGroupId: localMiniMaxGroupId,
      minimaxRegion: localMiniMaxRegion,
      aceStepApiKey: localAceStepKey,
      ttsProvider: localTtsProvider,
      sttProvider: localSttProvider,
      fishAudioApiKey: localFishKey,
      fishAudioModel: localFishModel,
      elevenLabsApiKey: localElevenLabsKey,
      elevenLabsModel: localElevenLabsModel,
      elevenLabsStability: localElevenLabsStability,
      elevenLabsSimilarityBoost: localElevenLabsSimilarityBoost,
      elevenLabsStyle: localElevenLabsStyle,
      elevenLabsUseSpeakerBoost: localElevenLabsUseSpeakerBoost,
      voicePrompts: {
        minimax: localVoicePromptMinimax.trim() ? localVoicePromptMinimax : undefined,
        fishaudio: localVoicePromptFish.trim() ? localVoicePromptFish : undefined,
        elevenlabs: localVoicePromptElevenLabs.trim() ? localVoicePromptElevenLabs : undefined,
        dateVoice: localVoicePromptDate.trim() ? localVoicePromptDate : undefined,
      },
      ...overrides,
  });

  const draftSttLookupConfig: Partial<APIConfig> = {
      ...apiConfig,
      minimaxApiKey: localMiniMaxKey,
      fishAudioApiKey: localFishKey,
      elevenLabsApiKey: localElevenLabsKey,
      ttsProvider: localTtsProvider,
      sttProvider: localSttProvider,
  };

  const voiceAutoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const voiceDirtyRef = useRef(false);
  const latestOtherBuilderRef = useRef(buildOtherApiConfig);
  latestOtherBuilderRef.current = buildOtherApiConfig;

  const commitOtherApisNow = (overrides: Partial<APIConfig> = {}) => {
    if (voiceAutoSaveTimerRef.current) {
      clearTimeout(voiceAutoSaveTimerRef.current);
      voiceAutoSaveTimerRef.current = null;
    }
    voiceDirtyRef.current = false;
    updateApiConfig(buildOtherApiConfig(overrides));
    setOtherStatusMsg('已自动保存');
    setTimeout(() => setOtherStatusMsg(''), 1800);
  };

  const scheduleOtherApisAutoSave = (overrides: Partial<APIConfig> = {}) => {
    voiceDirtyRef.current = true;
    if (voiceAutoSaveTimerRef.current) clearTimeout(voiceAutoSaveTimerRef.current);
    voiceAutoSaveTimerRef.current = setTimeout(() => {
      voiceAutoSaveTimerRef.current = null;
      voiceDirtyRef.current = false;
      updateApiConfig(latestOtherBuilderRef.current(overrides));
      setOtherStatusMsg('已自动保存');
      setTimeout(() => setOtherStatusMsg(''), 1800);
    }, 600);
  };

  useEffect(() => {
    return () => {
      if (voiceAutoSaveTimerRef.current) {
        clearTimeout(voiceAutoSaveTimerRef.current);
        voiceAutoSaveTimerRef.current = null;
      }
      if (voiceDirtyRef.current) {
        voiceDirtyRef.current = false;
        updateApiConfig(latestOtherBuilderRef.current());
      }
    };
  }, []);

  const renderVoicePrompt = (
    key: keyof NonNullable<APIConfig['voicePrompts']>, title: string, hint: string,
    value: string, setValue: (text: string) => void, template: string,
  ) => (
    <VoicePromptEditor title={title} hint={hint} value={value} template={template}
      onChange={text => { setValue(text); scheduleOtherApisAutoSave(); }}
      onBlur={() => commitOtherApisNow()}
      onApply={text => {
        setValue(text);
        commitOtherApisNow({ voicePrompts: { ...buildOtherApiConfig().voicePrompts, [key]: text || undefined } });
      }} />
  );

  const handleSaveOtherApis = () => commitOtherApisNow();

  // 选「谁来做语音生成」立即落库——不需要再点下面的保存。
  // 连同当前「语音与写歌」草稿一起提交（与保存按钮同一份 payload）：一是即时生效，
  // 二是避免 [apiConfig] 同步 effect 把刚填、还没保存的 Key 草稿冲掉。
  const selectTtsProvider = (provider: TtsProvider) => {
    setLocalTtsProvider(provider);
    updateApiConfig(buildOtherApiConfig({ ttsProvider: provider }));
    const providerLabel = provider === 'fishaudio' ? '鱼声 Fish' : provider === 'elevenlabs' ? 'ElevenLabs' : 'MiniMax';
    addToast(t('auto_ce4ed9b9').split('{providerLabel}').join(String(providerLabel)), 'success');
  };

  const selectSttProvider = (provider: SttProvider) => {
    if (!isSttProviderConfigured(provider, draftSttLookupConfig)) {
      const opt = STT_PROVIDER_OPTIONS.find(o => o.id === provider);
      addToast(opt?.keyHint || t('auto_96d187ea'), 'error');
      return;
    }
    setLocalSttProvider(provider);
    updateApiConfig(buildOtherApiConfig({ sttProvider: provider }));
    addToast(t('auto_66744e4e').split('{p}').join(String(getSttProviderLabel(provider))), 'success');
  };

  // 选鱼声模型：立即落库（同上，连带草稿一起提交，避免被同步 effect 冲掉）。
  const selectFishModel = (model: string) => {
    setLocalFishModel(model);
    updateApiConfig(buildOtherApiConfig({ fishAudioModel: model }));
  };

  // ElevenLabs 模型会改变可用的语音标签，因此和鱼声模型一样立即落库。
  const selectElevenLabsModel = (model: string) => {
    setLocalElevenLabsModel(model);
    updateApiConfig(buildOtherApiConfig({ elevenLabsModel: model }));
  };

  const fetchModels = async () => {
    const baseUrl = normalizeLlmBaseUrl(normalizeApiBaseUrl(localUrl), localApiType);
    const apiKey = normalizeApiCredential(localKey);
    if (!baseUrl) { setStatusMsg('请先填写 URL'); return; }
    setIsLoadingModels(true);
    setStatusMsg('正在连接...');
    try {
        const response = await fetchLlm(`${baseUrl}/models`, {
            __sullySettingsModelBase: baseUrl,
            method: 'GET',
            headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' }
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await safeResponseJson(response);
        // Support common OpenAI-compatible and nested gateway response formats.
        const models = extractModelIds(data);
        if (models.length > 0) {
            setAvailableModels(models);
            openModelPicker();
            // 还没填过模型才顺手预选第一个；手填的名字不在列表里也照样保留
            //（不少中转的 /models 列不全），换不换由用户在弹窗里定。
            if (!localModel.trim()) setLocalModel(models[0]);
            setStatusMsg(`获取到 ${models.length} 个模型`);
        } else { setStatusMsg('模型列表为空或格式不兼容'); }
    } catch (error: any) {
        console.error(error);
        setStatusMsg(`连接失败${error?.message ? `：${error.message}` : ''}`);
    } finally {
        setIsLoadingModels(false);
    }
  };

  // 一键清理「幽灵表情包」残留：先 dryRun 扫描，弹确认后才真正删。
  // 残留的来历：旧版本删角色不会级联清理表情分类，只对已删角色可见的专属分类
  // 会卡在数据库里——单聊面板看不到（也删不掉），群聊面板却能看到。
  const [isCleaningResidue, setIsCleaningResidue] = useState(false);
  const handleCleanupResidue = async () => {
      if (isCleaningResidue) return;
      setIsCleaningResidue(true);
      try {
          const validIds = (await DB.getAllCharacters()).map(c => c.id);
          const scan = await DB.cleanupEmojiResidue(validIds, { dryRun: true });
          if (scan.removedCategories.length === 0 && scan.fixedCategories.length === 0 && scan.removedEmojiCount === 0) {
              addToast(t('auto_d7c6cc40'), 'success');
              return;
          }
          const lines = [
              scan.removedCategories.length > 0 ? `• 删除 ${scan.removedCategories.length} 个失效专属分类：${scan.removedCategories.map(c => `「${c.name}」`).join('、')}` : '',
              scan.removedEmojiCount > 0 ? `• 删除 ${scan.removedEmojiCount} 个随分类失效/无主的表情` : '',
              scan.fixedCategories.length > 0 ? `• 修复 ${scan.fixedCategories.length} 个分类里指向已删角色的绑定：${scan.fixedCategories.map(c => `「${c.name}」`).join('、')}` : '',
          ].filter(Boolean).join('\n');
          const ok = await requestConfirm({
              title: tx('清理无主表情分类？'),
              message: (
                  <div className="space-y-2">
                      <p>{t('auto_7ff8976b')}</p>
                      <div className="whitespace-pre-line text-xs text-slate-600 bg-slate-50 rounded-xl p-2.5">{lines}</div>
                      <p className="text-xs text-rose-500">{t('auto_3812abb8')}</p>
                  </div>
              ),
              confirmText: tx('确认清理'),
          });
          if (!ok) return;
          const report = await DB.cleanupEmojiResidue(validIds);
          addToast(`清理完成：删除 ${report.removedCategories.length} 个分类、${report.removedEmojiCount} 个表情${report.fixedCategories.length > 0 ? `，修复 ${report.fixedCategories.length} 处绑定` : ''}`, 'success');
      } catch (err) {
          console.error('[Settings] 表情包残留清理失败', err);
          addToast(t('auto_3bb86ed8'), 'error');
      } finally {
          setIsCleaningResidue(false);
      }
  };

  const handleExport = async (mode: 'text_only' | 'media_only' | 'full') => {
      const includesSettings = mode !== 'media_only';
      // 媒体包不含设置，带不带密钥无从谈起，不报这一项。
      trackEvent('导出本地备份', { scope: mode, ...(includesSettings ? { API密钥: exportApiKeys ? '带' : '不带' } : {}) });
      try {
          // 二次确认：整包备份（full / text_only）默认包含 API 密钥等设置——这是预期行为，
          // 但绝不能发给别人。media_only 只有媒体、不含密钥，视为可分享。
          const includesKeys = includesSettings && exportApiKeys;
          const includesBackend = includesSettings && exportBackendConnection;
          const msg = includesKeys && includesBackend
              ? '该导出数据包含了明文密钥，以及主动消息 2.0 的后端连接（Worker 地址与主密钥）。拿到这个文件的人可以连上你那台 Worker，请不要发送给任何人'
              : includesKeys
              ? '该导出数据包含了明文密钥，请不要发送给任何人'
              : includesBackend
              ? '该导出数据包含主动消息 2.0 的后端连接（Worker 地址与主密钥）。拿到这个文件的人可以连上你那台 Worker，请不要发送给任何人'
              : includesSettings
              ? '该导出数据不含 API 密钥，但包含聊天记录等个人数据'
              : '该导出内容安全，可以用于分享';
          const warn = includesKeys || includesBackend;
          const ok = await requestConfirm({
              title: warn ? tx('导出前安全提醒') : includesSettings ? tx('确认导出') : tx('确认导出媒体包'),
              message: msg,
              confirmText: tx('继续导出'),
              cancelText: '取消',
              variant: warn ? 'warning' : 'info',
          });
          if (!ok) {
              trackEvent('取消导出前的密钥确认', { mode });
              return;
          }

          // Trigger export (Context handles loading state UI)
          setExportMissingAssets([]);
          const controller = new AbortController();
          backupClockStart.current = performance.now();
          setExportController(controller);
          let blob: Blob;
          try {
              blob = await exportSystem(mode, { userScope: exportUserScope, onMissingAssets: setExportMissingAssets, signal: controller.signal });
          } catch (error) {
              // 只在打包读取失败后提供自救入口。取消、保存失败和云端任务不进入抢救流程。
              if (controller.signal.aborted || !isLargeValueReadError(error)) throw error;
              trackEvent('导出备份失败', { mode });
              setRescueOptions({ scope: exportUserScope, includeApiKeys: includesKeys });
              return;
          } finally {
              backupClockStart.current = 0;
              setExportController(null);
          }
          // Bind completion to this particular ZIP, including its manual download link.
          let recorded = false;
          const recordBackupOnce = () => {
              if (recorded) return;
              recorded = true;
              markBackupDone();
          };
          
          const fileName = `Sully_Backup_${mode}_${new Date().toISOString().slice(0, 10)}.zip`;
          if (!Capacitor.isNativePlatform()) {
              // 网页额外保留一条手动下载链接，作为浏览器禁用文件分享/自动下载时的最终救援。
              if (downloadUrlRef.current) URL.revokeObjectURL(downloadUrlRef.current);
              const url = URL.createObjectURL(blob);
              retainBrowserBackupDownload(blob);
              downloadUrlRef.current = url;
              recordManualBackupRef.current = recordBackupOnce;
              setDownloadUrl(url);
              setDownloadFileName(fileName);
              setShowExportModal(true);
          }
          try {
              const result = await shareOrDownloadBlob({
                  blob, fileName, shareTitle: 'Sully Backup', nativeChunked: true, systemBackup: true,
              });
              if (result !== 'cancelled') recordBackupOnce();
          } finally {
              if (Capacitor.isNativePlatform()) await releaseBackupBlob(blob).catch(error => console.warn('[backup] 临时文件清理失败', error));
          }
      } catch (e: any) {
          if (e?.name === 'AbortError') { addToast(t('auto_c8feb7b4'), 'info'); return; }
          // 只报导出档位，错误文案是动态串不能进属性
          trackEvent('导出备份失败', { mode });
          addToast(e.message, 'error');
      }
  };

  // 本地导入和云端恢复共用。备份里带着 Worker 后端连接时问一句：程序分不清这份文件是自己的
  // 还是别人的（换新设备时用户 id 本来就对不上），只有拿着文件的人知道，所以把话问出去。
  const confirmBackendRestore = (workerUrl: string) => requestConfirm({
      title: tx('连上备份里的主动消息后端？'),
      message: (
          <div className="space-y-2">
              <p>{t('auto_eefe1142')}</p>
              <p className="font-mono text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 break-all text-slate-700">{workerUrl}</p>
              <p>{t('auto_d71fbacc')}</p>
              <p>{t('auto_05f350da')}</p>
              <p className="text-xs text-slate-400">{t('auto_1ba86835')}</p>
          </div>
      ),
      confirmText: tx('连上后端'),
      cancelText: tx('不连，仅导数据'),
      variant: 'warning',
  });

  const confirmCanaryRestore = () => requestConfirm({
      title: tx('恢复来自 canary 的备份？'),
      message: (
          <div className="space-y-2">
              <p>{t('auto_8e884c1b')}{' '}<b>{t('auto_7adb3e54')}</b>{t('auto_60190b89')}</p>
              <p>{t('auto_7cd6f1b2')}</p>
              <p className="text-xs text-slate-400">{t('auto_83d2b842')}</p>
          </div>
      ),
      confirmText: tx('继续恢复'),
      cancelText: '取消',
      variant: 'warning',
  });

  const confirmLegacyEmotionApi = () => requestConfirm({
      title: tx('情绪 API 需要重新配置'),
      message: (
          <div className="space-y-2">
              <p>{t('auto_ffe6561d')}</p>
              <p>{t('auto_323868a3')}</p>
          </div>
      ),
      confirmText: tx('继续恢复'),
      cancelText: '取消',
      variant: 'warning',
  });

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>, asNewUsers = false) => {
      const file = e.target.files?.[0];
      if (importInputRef.current) importInputRef.current.value = '';
      if (independentImportInputRef.current) independentImportInputRef.current.value = '';
      if (!file) return;

      if (!asNewUsers) {
          const ok = await requestConfirm({
              title: tx('用备份文件覆盖当前数据？'),
              message: tx('将导入「{name}」并覆盖当前用户空间数据（主动消息 2.0 救援文件会自动迁入独立用户；如需保留现有数据，请取消并改用「从其他网址 / App 迁入独立用户」）。', { name: file.name }),
              confirmText: tx('确认覆盖'),
              variant: 'danger',
          });
          if (!ok) return;
      }

      // Pass the File object directly to importSystem
      try {
          backupClockStart.current = performance.now();
          try { await importSystem(file, { asNewUsers, confirmBackendRestore, confirmCanaryRestore, confirmLegacyEmotionApi }); }
          finally { backupClockStart.current = 0; }
      } catch (err: any) {
          if (isBackupImportCancelled(err)) return;
          console.error(err);
          // 只上报归类后的固定枚举：报错原文（可能含文件路径/内容片段）只留在 console
          const rawMessage = String(err?.message || '');
          trackEvent('导入备份失败', {
              source: file.name.toLowerCase().endsWith('.zip') ? 'zip' : 'json',
              reason:
                  /无效的文件格式/.test(rawMessage) ? 'invalid_file_format'
                  : /缺少 data\.json/.test(rawMessage) ? 'missing_data_json'
                  : /manifest\.json 解析失败/.test(rawMessage) ? 'bad_manifest'
                  : /JSON 格式错误/.test(rawMessage) ? 'json_syntax'
                  : 'other',
          });
          const details = errorDetails(err);
          showError('导入失败', details);
          addToast(t('auto_a062a125'), 'error');
      }
  };

  const deliverStandaloneBackup = async (blob: Blob, fileName: string, shareTitle: string) => {
      setExportMissingAssets([]);
      recordManualBackupRef.current = null; // 模型备份不算系统备份
      if (!Capacitor.isNativePlatform()) {
          if (downloadUrlRef.current) URL.revokeObjectURL(downloadUrlRef.current);
          const url = URL.createObjectURL(blob);
          downloadUrlRef.current = url;
          setDownloadUrl(url);
          setDownloadFileName(fileName);
          setShowExportModal(true);
      }
      await shareOrDownloadBlob({ blob, fileName, shareTitle, nativeChunked: true });
  };

  const handleAvatarModelExport = async () => {
      if (avatarModelBackupBusy) return;
      setAvatarModelBackupBusy(true);
      setAvatarModelBackupProgress({ phase: 'scan', done: 0, total: 1, label: tx('正在读取本地模型…') });
      try {
          const blob = await createAvatarModelBackup(setAvatarModelBackupProgress);
          const fileName = `Sully_Models_${new Date().toISOString().slice(0, 10)}_${Date.now()}.zip`;
          await deliverStandaloneBackup(blob, fileName, 'Sully 模型备份');
          addToast(t('auto_9b5cd2a6').split('{p}').join(String(formatBackupBytes(blob.size))), 'success');
      } catch (error: any) {
          const details = errorDetails(error);
          showError('模型备份导出失败', details);
          addToast(error?.message || t('auto_1a2d2c5a'), 'error');
      } finally {
          setAvatarModelBackupBusy(false);
          setAvatarModelBackupProgress(null);
          void refreshAvatarModelInventory();
      }
  };

  const handleAvatarModelImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(event.target.files || []);
      if (!files.length || avatarModelBackupBusy) return;
      setAvatarModelBackupBusy(true);
      let restored = 0;
      let skipped = 0;
      let restoredBytes = 0;
      const restoredModels = new Map<string, Pick<CharacterProfile, 'videoAvatar' | 'videoAvatarWardrobe'>>();
      try {
          for (let fileIndex = 0; fileIndex < files.length; fileIndex++) {
              const file = files[fileIndex];
              const result = await restoreAvatarModelBackup(file, progress => {
                  setAvatarModelBackupProgress({
                      ...progress,
                      label: files.length > 1 ? `[${fileIndex + 1}/${files.length}] ${progress.label}` : progress.label,
                  });
              }, (character, model) => {
                  restored++;
                  restoredBytes += model.byteLength;
                  restoredModels.set(character.id, { videoAvatar: character.videoAvatar, videoAvatarWardrobe: character.videoAvatarWardrobe });
              });
              skipped += result.skipped;
          }
          await refreshAvatarModelInventory();
          addToast(
              skipped > 0
                  ? t('auto_eebced09').split('{restored}').join(String(restored)).split('{skipped}').join(String(skipped))
                  : t('auto_b3a385e3').split('{restored}').join(String(restored)).split('{p}').join(String(formatBackupBytes(restoredBytes))),
              skipped > 0 ? 'info' : 'success',
          );
      } catch (error: any) {
          const details = errorDetails(error);
          showError('模型备份导入失败', details);
          addToast(restored > 0 ? t('auto_f42838a4').split('{restored}').join(String(restored)) : t('auto_399d9bb1'), 'error');
      } finally {
          for (const [id, models] of restoredModels) updateCharacter(id, models);
          setAvatarModelBackupBusy(false);
          setAvatarModelBackupProgress(null);
          if (avatarModelBackupInputRef.current) avatarModelBackupInputRef.current.value = '';
      }
  };
  // Cloud Backup Handlers
  const handleTestCloudConnection = async () => {
      setCloudTesting(true);
      setCloudTestResult('');
      try {
          const { testConnection } = await import('../utils/webdavClient');
          const tempConfig = { ...cloudBackupConfig, webdavUrl: cbUrl, username: cbUsername, password: cbPassword, remotePath: cbPath };
          const result = await testConnection(tempConfig);
          setCloudTestResult(result.ok ? `✓ ${result.message}` : `✗ ${result.message}`);
          // 失败原因收敛成固定几类，地址/账号/密码与原始报错都不上报
          if (result.ok) {
              trackEvent('测试 WebDAV 连接', { result: '成功' });
          } else {
              const m = result.message || '';
              trackEvent('测试 WebDAV 连接', {
                  result: '失败',
                  failure_kind:
                      /认证失败|权限不足/.test(m) ? 'auth_401'
                      : /无法(?:自动)?创建/.test(m) ? 'dir_missing_uncreatable'
                      : /服务器返回|网关异常|HTTP \d{3}/.test(m) ? 'http_status'
                      : 'network_error',
              });
          }
      } catch (e: any) {
          trackEvent('测试 WebDAV 连接', { result: '失败', failure_kind: 'network_error' });
          setCloudTestResult(`✗ ${e.message}`);
      }
      setCloudTesting(false);
  };

  const handleSaveCloudConfig = () => {
      updateCloudBackupConfig({
          enabled: true,
          provider: 'webdav',
          webdavUrl: cbUrl, username: cbUsername, password: cbPassword,
          remotePath: cbPath,
      });
      addToast(t('auto_edbc5b1c'), 'success');
      setShowCloudModal(false);
  };

  // 保存 / 恢复主代理 Worker 地址
  // 主动消息那边的搜索、Notion、飞书全经这个地址转发（tool_config.proxyWorkerUrl），
  // 所以改完必须把 tool_config 重传一次——不然云端还指着旧地址，角色到点的工具全静默失灵。
  const handleSaveProxyWorker = () => {
      const raw = proxyWorkerInput.trim();
      if (raw && !/^https?:\/\//i.test(raw)) {
          addToast(t('auto_6f7b037c'), 'error');
          trackEvent('代理地址格式被拒');
          return;
      }
      setProxyWorkerUrl(raw);                 // 传空 / 默认地址 → 自动回落默认
      const applied = getProxyWorkerUrl();
      setProxyWorkerInput(applied);
      // 上云那份的 proxyWorkerUrl 是现算的（读 getProxyWorkerUrl），所以要在生效之后再传。
      syncAmsgToolConfig(realtimeConfig);
      if (applied === DEFAULT_PROXY_WORKER) trackEvent('恢复默认代理 Worker', { via: 'save-empty' });
      addToast(applied === DEFAULT_PROXY_WORKER ? t('auto_561fa927') : t('auto_8bf699c1'), 'success');
  };

  const handleResetProxyWorker = () => {
      setProxyWorkerUrl('');
      setProxyWorkerInput(getProxyWorkerUrl());
      syncAmsgToolConfig(realtimeConfig);
      trackEvent('恢复默认代理 Worker', { via: 'reset-button' });
      addToast(t('auto_561fa927'), 'info');
  };

  const handleCheckFirecrawl = async () => {
      const key = firecrawlKeyInput.trim();
      if (!key) {
          setFirecrawlApiKey('');
          setFirecrawlUsage(null);
          setFirecrawlCheckResult({ ok: false, text: tx('请先填写 Firecrawl API Key') });
          return;
      }
      setFirecrawlChecking(true);
      setFirecrawlCheckResult(null);
      try {
          const usage = await getFirecrawlCreditUsage(key);
          setFirecrawlApiKey(key);
          setFirecrawlKeyInput(key);
          setFirecrawlUsage(usage);
          setFirecrawlCheckResult({ ok: true, text: tx('Key 有效，网页读取已启用') });
          addToast(t('auto_6430b6e2'), 'success');
      } catch (error: any) {
          setFirecrawlUsage(null);
          setFirecrawlCheckResult({ ok: false, text: error?.message || tx('Firecrawl 连接失败') });
      } finally {
          setFirecrawlChecking(false);
      }
  };

  const handleClearFirecrawl = () => {
      setFirecrawlApiKey('');
      setFirecrawlKeyInput('');
      setFirecrawlUsage(null);
      setFirecrawlCheckResult(null);
      addToast(t('auto_10ba3c94'), 'info');
  };

  const handleCloudBackup = async (mode: 'text_only' | 'full') => {
      try { await cloudBackupToWebDAV(mode); } catch { /* toast handled in context */ }
  };

  const handleOpenCloudRestore = async () => {
      setShowCloudRestoreModal(true);
      setCloudBackupFiles([]);
      setCloudBackupListState('loading');
      setCloudBackupListError('');
      try {
          const files = await listCloudBackups();
          setCloudBackupFiles(files);
          setCloudBackupListState('ready');
          trackEvent('加载云端备份列表', { provider: cloudBackupConfig.provider === 'github' ? 'github' : 'webdav', result: '成功' });
      } catch (error: any) {
          const message = error?.message || '获取云端备份列表失败';
          setCloudBackupListError(message);
          setCloudBackupListState('error');
          trackEvent('加载云端备份列表', { provider: cloudBackupConfig.provider === 'github' ? 'github' : 'webdav', result: '失败' });
          addToast(message, 'error');
      }
  };

  const handleCloudRestore = async (file: import('../types').CloudBackupFile) => {
      if (file.status === 'incomplete') {
          addToast(file.statusMessage || t('auto_a45ba66c'), 'error');
          return;
      }
      const ok = await requestConfirm({
          title: tx('用云端备份覆盖当前数据？'),
          message: tx('将下载并导入「{name}」，覆盖当前用户空间的聊天、角色与设置数据，完成后页面会自动刷新。', { name: file.name }),
          confirmText: tx('确认恢复'),
          variant: 'danger',
      });
      if (!ok) return;
      setShowCloudRestoreModal(false);
      try {
          await cloudRestoreFromWebDAV(file, { confirmBackendRestore, confirmCanaryRestore, confirmLegacyEmotionApi });
      } catch (err: any) {
          if (isBackupImportCancelled(err)) return;
          // 只区分「下载阶段」还是「导入阶段」，报错原文只进 showError / console
          trackEvent('从云端恢复失败', {
              provider: cloudBackupConfig.provider === 'github' ? 'github' : 'webdav',
              stage: /^恢复失败/.test(String(err?.message || '')) ? 'import' : 'download',
          });
          const details = errorDetails(err);
          showError('云端恢复失败', details);
      }
  };

  // GitHub backup handlers — single "测试并连接" button does verify-token +
  // ensure-repo, persists owner/login on success so users never type 'owner'.
  const handleTestGithub = async () => {
      if (!ghToken.trim()) {
          trackEvent('测试并连接 GitHub', { result: '失败', failure_stage: 'no_token' });
          setGhTestResult('✗ 请先粘贴 Token');
          return;
      }
      // 网页里直连 GitHub 传不了附件（GitHub 的附件服务器不回应网页的跨域请求，见 docs/backup-pipeline.md
      // 「平台事实」），令牌测试却能通过。所以连接前先把中转问清楚：中转要用户点头才开，不点头就不连，连上也用不了。
      if (!ghUseProxy && !Capacitor.isNativePlatform()) {
          setGhRelayAsk(true);
          return;
      }
      await connectGithub(ghUseProxy);
  };

  const acceptGithubRelay = () => {
      setGhRelayAsk(false);
      handleGithubProxyToggle(true);
      void connectGithub(true);
  };

  const declineGithubRelay = () => {
      setGhRelayAsk(false);
      trackEvent('测试并连接 GitHub', { result: '失败', failure_stage: 'relay_declined' });
      setGhTestResult('✗ 没有开启中转，网页里的 GitHub 备份无法运行，保持关闭');
  };

  const connectGithub = async (useProxy: boolean) => {
      setGhTesting(true);
      setGhTestResult('');
      try {
          const { testConnection } = await import('../utils/githubClient');
          const result = await testConnection({
              ...cloudBackupConfig,
              githubToken: ghToken.trim(),
              githubRepo: ghRepo.trim() || 'sully-backup',
              githubUseProxy: useProxy,
              githubProxyConsentVersion: useProxy ? 1 : undefined,
          });
          setGhTestResult(result.ok ? `✓ ${result.message}` : `✗ ${result.message}`);
          // 失败时只报卡在哪一步：token 校验没过 → 没有 login，仓库准备没过 → 有 login
          trackEvent('测试并连接 GitHub', result.ok
              ? { result: '成功' }
              : { result: '失败', failure_stage: result.login ? 'ensure_repo' : 'verify_token' });
          if (result.ok && result.login) {
              updateCloudBackupConfig({
                  enabled: true,
                  provider: 'github',
                  githubToken: ghToken.trim(),
                  githubOwner: result.login,
                  githubRepo: ghRepo.trim() || 'sully-backup',
                  githubUseProxy: useProxy,
                  githubProxyConsentVersion: useProxy ? 1 : undefined,
              });
          }
      } catch (e: any) {
          trackEvent('测试并连接 GitHub', { result: '失败', failure_stage: 'exception' });
          setGhTestResult(`✗ ${e?.message || '连接失败'}`);
      }
      setGhTesting(false);
  };

  const handleGithubProxyToggle = (enabled: boolean) => {
      setGhUseProxy(enabled);
      // 勾选本身就是用户对中转的明确同意，立即持久化。旧行为只有再次完成
      // “测试并连接”才保存，用户可能勾完直接关闭，实际上传仍在走直连。
      updateCloudBackupConfig({
          githubUseProxy: enabled,
          githubProxyConsentVersion: enabled ? 1 : undefined,
      });
      trackEvent('切换 GitHub 备份线路', { route: enabled ? 'cloudflare_worker' : 'direct' });
      addToast(
          enabled ? t('auto_97fd23b3')
              : Capacitor.isNativePlatform() ? t('auto_5c397200')
              : t('auto_f11de92d'),
          'info',
      );
  };

  const handleDisableCloud = () => {
      trackEvent('关闭云端备份', { provider: cloudBackupConfig.provider === 'github' ? 'github' : 'webdav' });
      updateCloudBackupConfig({ enabled: false });
      setShowCloudModal(false);
      setShowGithubModal(false);
      addToast(t('auto_1128329d'), 'info');
  };

  // One-click provider switch — if the target provider was already configured
  // before, just flip the 'provider' field and show a toast. Otherwise open
  // the setup modal. Critically: switching does NOT touch the other side's
  // saved credentials, so old WebDAV users keep their old backups visible
  // when they switch back.
  const switchToGithub = () => {
      trackEvent('切换云端备份服务商', { to: 'github' });
      if (cloudBackupConfig.githubToken && cloudBackupConfig.githubOwner) {
          updateCloudBackupConfig({ provider: 'github' });
          addToast(t('auto_c2f40658').split('{githubOwner}').join(String(cloudBackupConfig.githubOwner)), 'success');
      } else {
          setShowGithubModal(true);
      }
  };
  const switchToWebDAV = () => {
      trackEvent('切换云端备份服务商', { to: 'webdav' });
      if (cloudBackupConfig.webdavUrl && cloudBackupConfig.username) {
          updateCloudBackupConfig({ provider: 'webdav' });
          addToast(t('auto_26a5261a'), 'success');
      } else {
          setShowCloudModal(true);
      }
  };

  // 重置会先清云端再删本地，清云端要发几个请求，所以按钮得自己顶着「进行中」。
  // 顺利的话页面直接刷新，下面这些 setState 都执行不到。
  const confirmReset = async () => {
      setResetting(true);
      try {
          const result = await resetSystem();
          if (result.status === 'cloud-cleanup-failed') {
              setShowResetConfirm(false);
              setResetCloudFailure({ workerUrl: result.workerUrl, detail: result.detail });
          } else if (result.status === 'failed') {
              setShowResetConfirm(false);
          }
      } finally {
          setResetting(false);
      }
  };

  /** 云端没清干净，用户仍然要重置：这一次不再拦，能清多少算多少。 */
  const confirmResetAnyway = async () => {
      setResetting(true);
      try {
          setResetCloudFailure(null);
          await resetSystem({ force: true });
      } finally {
          setResetting(false);
      }
  };

  // 保存实时感知配置
  const handleSaveUserLocation = () => {
      try { saveUserLocationConfig(rtUserLocation); return true; }
      catch (error: any) { addToast(error?.message || t('auto_dab5fe42'), 'error'); return false; }
  };
  const handleSaveRealtimeConfig = () => {
      if (rtUserHolidays.enabled && !rtUserHolidays.countryCode) { addToast(t('auto_e2970426'), 'error'); return; }
      if (!handleSaveUserLocation()) return;
      const updates = {
          weatherEnabled: rtWeatherEnabled,
          userHolidays: { ...rtUserHolidays, introChoice: rtUserHolidays.enabled ? 'configured' as const : 'declined' as const },
          weatherApiKey: rtWeatherKey,
          weatherFreeSource: rtWeatherFreeSource,
          weatherCity: rtWeatherCity.trim(),
          weatherCities: cleanCharacterWeatherCities(rtWeatherCities),
          newsEnabled: rtNewsEnabled,
          newsApiKey: rtNewsApiKey,
          newsPlatforms: rtNewsPlatforms,
          notionEnabled: rtNotionEnabled,
          notionApiKey: rtNotionKey,
          notionDatabaseId: rtNotionDbId,
          notionNotesDatabaseId: rtNotionNotesDbId || undefined,
          feishuEnabled: rtFeishuEnabled,
          feishuAppId: rtFeishuAppId,
          feishuAppSecret: rtFeishuAppSecret,
          feishuBaseId: rtFeishuBaseId,
          feishuTableId: rtFeishuTableId,
          // iOS 包不带小红书：不写这两项，导入的小红书配置原样留在存储里（docs/ios-package.md）。
          ...(packageHas('xiaohongshu') ? {
          xhsEnabled: rtXhsEnabled,
          xhsMcpConfig: {
              enabled: rtXhsMcpEnabled,
              mode: rtXhsMode,
              serverUrl: rtXhsMode === 'lite' ? XHS_LITE_URL : rtXhsLocalUrl,
              cookie: rtXhsMode === 'lite' ? (rtXhsCookie.trim() || undefined) : undefined,
              platform: rtXhsMode === 'lite' ? rtXhsPlatform : undefined,
              loggedInNickname: rtXhsNickname || undefined,
              loggedInUserId: rtXhsUserId || undefined,
              userXsecToken: realtimeConfig.xhsMcpConfig?.userXsecToken,
          }
          } : {}),
      };
      updateRealtimeConfig(updates);
      RealtimeContextManager.clearCache();
      const nextRealtimeConfig = { ...realtimeConfig, ...updates };
      // 云端凭据 + 按配置裁剪过的提示词一起刷，否则角色到点会照着旧提示词调已关掉的工具。
      syncAmsgToolConfigAndPrompts(nextRealtimeConfig, { characters, userProfile, groups });
      addToast(t('auto_a3c0aea9'), 'success');
      setShowRealtimeModal(false);
      if (entry === 'location') floating?.close();
  };

  // 测试Notion连接
  const testNotionApi = async () => {
      const setRtTestStatus = (value: string) => setRtTestStatuses(previous => ({ ...previous, notion: value }));
      if (!rtNotionKey || !rtNotionDbId) {
          setRtTestStatus('请填写 Notion API Key 和 Database ID');
          return;
      }
      setRtTestStatus('正在测试 Notion 连接...');
      try {
          const result = await NotionManager.testConnection(rtNotionKey, rtNotionDbId);
          trackEvent('测试 Notion 连接', { result: result.success ? 'ok' : 'failed' });
          setRtTestStatus(result.message);
      } catch (e: any) {
          trackEvent('测试 Notion 连接', { result: 'network-error' });
          setRtTestStatus(`网络错误: ${e.message}`);
      }
  };

  // 测试飞书连接
  const testFeishuApi = async () => {
      const setRtTestStatus = (value: string) => setRtTestStatuses(previous => ({ ...previous, feishu: value }));
      if (!rtFeishuAppId || !rtFeishuAppSecret || !rtFeishuBaseId || !rtFeishuTableId) {
          setRtTestStatus('请填写飞书 App ID、App Secret、多维表格 ID 和数据表 ID');
          return;
      }
      setRtTestStatus('正在测试飞书连接...');
      try {
          const result = await FeishuManager.testConnection(rtFeishuAppId, rtFeishuAppSecret, rtFeishuBaseId, rtFeishuTableId);
          trackEvent('测试飞书连接', { result: result.success ? 'ok' : 'failed' });
          setRtTestStatus(result.message);
      } catch (e: any) {
          trackEvent('测试飞书连接', { result: 'network-error' });
          setRtTestStatus(`网络错误: ${e.message}`);
      }
  };

  // 测试小红书 Bridge 连接
  const testXhsMcp = async () => {
      const statusKey = rtXhsMode === 'lite' ? 'xhs-lite' : 'xhs-local';
      const setRtTestStatus = (value: string) => setRtTestStatuses(previous => ({ ...previous, [statusKey]: value }));
      const urlToUse = rtXhsMode === 'lite' ? XHS_LITE_URL : rtXhsLocalUrl;
      const cookieToUse = rtXhsMode === 'lite' ? (rtXhsCookie.trim() || undefined) : undefined;
      if (!urlToUse) {
          setRtTestStatus('请填写服务器 URL');
          return;
      }
      if (rtXhsMode === 'lite' && !cookieToUse) {
          setRtTestStatus('请先粘贴小红书 cookie');
          return;
      }
      setRtTestStatus('正在连接...');
      try {
          const result = await XhsMcpClient.testConnection(
              urlToUse,
              cookieToUse,
          );
          if (result.connected) {
              // 昵称 / 用户 ID / xsecToken 一律不带
              trackEvent('测试小红书桥接连接', { mode: rtXhsMode === 'lite' ? 'lite' : 'local', result: 'connected' });
              const toolCount = result.tools?.length || 0;
              const tokenInfo = result.xsecToken ? ' | xsecToken 已获取' : '';
              const platformInfo = result.platform ? ` | 平台: ${result.platform === 'rednote' ? 'RedNote' : '小红书'}` : '';
              const loginInfo = result.loggedIn
                  ? `${platformInfo} | ${result.nickname ? `账号: ${result.nickname}` : '已登录'}${result.userId ? ` (ID: ${result.userId})` : ''}${tokenInfo}`
                  : ' | 未登录，请检查 cookie 或登录小红书';
              setRtTestStatus(`连接成功! ${toolCount} 个功能可用${loginInfo}`);
              // 自动填充：只在用户未手动填写时覆盖
              if (result.nickname && !rtXhsNickname) setRtXhsNickname(result.nickname);
              if (result.userId && !rtXhsUserId) setRtXhsUserId(result.userId);
              setRtXhsPlatform(result.platform);
              const xhsUpdates = {
                  xhsMcpConfig: {
                      enabled: rtXhsMcpEnabled,
                      mode: rtXhsMode,
                      serverUrl: urlToUse,
                      cookie: cookieToUse,
                      platform: result.platform,
                      loggedInNickname: rtXhsNickname || result.nickname,
                      loggedInUserId: rtXhsUserId || result.userId,
                      userXsecToken: result.xsecToken,
                  }
              };
              updateRealtimeConfig(xhsUpdates);
              const nextConfig = { ...realtimeConfig, ...xhsUpdates };
              syncAmsgToolConfigAndPrompts(nextConfig, { characters, userProfile, groups });
          } else {
              trackEvent('测试小红书桥接连接', { mode: rtXhsMode === 'lite' ? 'lite' : 'local', result: 'failed' });
              setRtTestStatus(`连接失败: ${result.error}`);
          }
      } catch (e: any) {
          trackEvent('测试小红书桥接连接', { mode: rtXhsMode === 'lite' ? 'lite' : 'local', result: 'network-error' });
          setRtTestStatus(`网络错误: ${e.message}`);
      }
  };

  // 麦当劳 MCP: 改 token / 启用态即时落 localStorage 并同步主动消息 2.0 云端工具配置
  const handleMcdTokenChange = (v: string) => {
      setMcdTokenState(v);
      saveMcdToken(v);
      resetMcdSession();
      setMcdTestStatus('');
      scheduleMcpToolConfigSync(() => syncAmsgToolConfig(realtimeConfig));
  };
  const handleMcdEnabledChange = (v: boolean) => {
      setMcdEnabledState(v);
      saveMcdEnabled(v);
      if (!v) resetMcdSession();
      syncAmsgToolConfig(realtimeConfig);
  };
  const testMcdApi = async () => {
      if (!mcdToken.trim()) { setMcdTestStatus('请先填写 MCP Token'); return; }
      setMcdTesting(true);
      setMcdTestStatus('正在连接麦当劳 MCP...');
      try {
          const r = await testMcdConnection();
          if (r.ok) {
              trackEvent('测试点单 MCP 连接', { provider: 'mcdonalds', result: 'ok' });
              const names = (r.tools || []).map(t => t.name).slice(0, 6).join(', ');
              setMcdTestStatus(`✅ ${r.message}${names ? `\n工具: ${names}${(r.tools || []).length > 6 ? ' ...' : ''}` : ''}`);
          } else {
              trackEvent('测试点单 MCP 连接', { provider: 'mcdonalds', result: 'failed' });
              setMcdTestStatus(`❌ ${r.message}`);
          }
      } catch (e: any) {
          trackEvent('测试点单 MCP 连接', { provider: 'mcdonalds', result: 'exception' });
          setMcdTestStatus(`❌ ${e?.message || String(e)}`);
      } finally {
          setMcdTesting(false);
      }
  };

  // 瑞幸 MCP (与麦当劳同构)
  const handleLuckinTokenChange = (v: string) => {
      setLuckinTokenState(v);
      saveLuckinToken(v);
      resetLuckinSession();
      setLuckinTestStatus('');
      scheduleMcpToolConfigSync(() => syncAmsgToolConfig(realtimeConfig));
  };
  const handleLuckinEnabledChange = (v: boolean) => {
      setLuckinEnabledState(v);
      saveLuckinEnabled(v);
      if (!v) resetLuckinSession();
      syncAmsgToolConfig(realtimeConfig);
  };
  const testLuckinApi = async () => {
      if (!luckinToken.trim()) { setLuckinTestStatus('请先填写 MCP Token'); return; }
      setLuckinTesting(true);
      setLuckinTestStatus('正在连接瑞幸 MCP...');
      try {
          const r = await testLuckinConnection();
          if (r.ok) {
              trackEvent('测试点单 MCP 连接', { provider: 'luckin', result: 'ok' });
              const names = (r.tools || []).map(t => t.name).slice(0, 6).join(', ');
              setLuckinTestStatus(`✅ ${r.message}${names ? `\n工具: ${names}${(r.tools || []).length > 6 ? ' ...' : ''}` : ''}`);
          } else {
              trackEvent('测试点单 MCP 连接', { provider: 'luckin', result: 'failed' });
              setLuckinTestStatus(`❌ ${r.message}`);
          }
      } catch (e: any) {
          trackEvent('测试点单 MCP 连接', { provider: 'luckin', result: 'exception' });
          setLuckinTestStatus(`❌ ${e?.message || String(e)}`);
      } finally {
          setLuckinTesting(false);
      }
  };

  return (
    <div className="sully-system-ui h-full w-full bg-[#f3f4f8] flex flex-col font-light relative isolate">

      {/* GLOBAL PROGRESS OVERLAY */}
      {sysOperation.status === 'processing' && (
          <div className="absolute inset-0 z-50 bg-black/60 flex items-center justify-center animate-fade-in" data-statusbar-tone="light">
              {backupClockStart.current > 0 ? <BackupProgressDialog
                  startedAt={backupClockStart.current} message={sysOperation.message} progress={sysOperation.progress}
                  onCancel={exportController ? () => {
                      trackEvent('取消正在打包的本地备份');
                      exportController.abort();
                      setExportController(null);
                      addToast(t('auto_90f1cd6d'), 'info');
                  } : undefined}
              /> : <div className="relative bg-white px-6 pt-10 pb-6 rounded-3xl shadow-2xl flex flex-col items-center gap-4 w-64">
                  <div className="w-12 h-12 border-4 border-slate-200 border-t-primary rounded-full animate-spin"></div>
                  <div className="text-sm font-bold text-slate-700 text-center leading-relaxed whitespace-pre-wrap break-words max-w-full">{sysOperation.message}</div>
                  {sysOperation.progress > 0 && (
                      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div className="h-full bg-primary transition-all duration-300" style={{ width: `${sysOperation.progress}%` }}></div>
                      </div>
                  )}
                  {/* 手机系统会挂起离开太久的页面并中止写库，恢复和导出都会因此失败 */}
                  <div className="text-[10px] text-slate-400 text-center leading-relaxed">{t('auto_3e35d592')}</div>
              </div>}
          </div>
      )}

      {/* Header */}
      {!floating && <div className="bg-[#fffefe] border-b border-slate-200 shrink-0 z-10 sticky top-0" style={{ paddingTop: 'var(--chrome-top)' }} {...(showSupport || amsgPage || showRealtimeModal || showUsage ? { inert: '' } : {})} aria-hidden={Boolean(showSupport || amsgPage || showRealtimeModal || showUsage) || undefined}>
        <div className="flex items-center px-4 py-3">
        <div className="flex items-center gap-2 w-full">
            <BackButton onClick={closeApp} className="text-slate-600" />
            <h1 className="text-xl font-medium text-slate-700 tracking-wide">{t('systemSettings')}</h1>
        </div>
        </div>
      </div>}

      <div className={floating ? 'flex-1 overflow-y-auto overscroll-contain p-2' : 'flex-1 overflow-y-auto p-5 space-y-6 no-scrollbar pb-20'} {...(showSupport || amsgPage || showRealtimeModal || showUsage ? { inert: '' } : {})} aria-hidden={Boolean(showSupport || amsgPage || showRealtimeModal || showUsage) || undefined}>
          {!floating && (
    <div className="mb-5">
        <LanguageSettings />
    </div>
  )}

        {!floating && <NavigationBallSettings characters={characters} loadWorlds={() => DB.getWorlds()} />}
        {/* 外观救急入口统一放在设置顶部，无需进入已被错误 CSS 遮住的聊天或日记。 */}
        {(!entry || section === 'appearance') && <SettingsSection
            title={tx('外观急救')}
            displayTitle={t('appearanceSettings')}
            badge={hasJournalAppearanceOverride
                ? <span className="text-[9px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-full font-bold shrink-0">{t('auto_1e685137')}</span>
                : undefined}
            icon={
                <div className="p-2 bg-amber-100/70 rounded-xl text-amber-700">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.7} stroke="currentColor" className="w-4 h-4"><path strokeLinecap="round" strokeLinejoin="round" d="M11.42 15.17 17.25 21a2.12 2.12 0 0 0 3-3l-5.84-5.84M11.42 15.17l2.83-2.83M11.42 15.17l-4.68 4.68a2.121 2.121 0 0 1-3-3l6.59-6.59m4.08 1.9 2.83-2.83m0 0 1.5-1.5a2.121 2.121 0 0 0-3-3l-1.5 1.5m3 3-3-3m-3.91 3.91-4.95-4.95a2.121 2.121 0 0 0-3 3l4.95 4.95" /></svg>
                </div>
            }
        >
            <p className="text-xs text-slate-500 leading-relaxed">{t('auto_fead5ea5')}</p>
            <button
                type="button"
                disabled={!hasJournalAppearanceOverride}
                onClick={handleJournalAppearanceEmergencyReset}
                className="mt-3 w-full rounded-xl bg-amber-600 px-4 py-3 text-xs font-bold text-white shadow-sm transition active:scale-[.98] disabled:bg-slate-100 disabled:text-slate-400 disabled:shadow-none"
            >
                {hasJournalAppearanceOverride ? t('auto_b555732b') : t('auto_742df113')}
            </button>
            <div className="mt-4 border-t border-slate-100 pt-4">
                <p className="text-xs text-slate-500 leading-relaxed">{t('auto_bce0bbce')}</p>
                <button type="button"
                    onClick={() => void resetAllChromeCss()}
                    className="mt-3 w-full rounded-xl bg-amber-600 px-4 py-3 text-xs font-bold text-white shadow-sm transition active:scale-[.98]">{t('auto_9375438a')}</button>
            </div>
            <div className="mt-4 border-t border-slate-100 pt-4">
                <p className="text-xs text-slate-500 leading-relaxed">{t('auto_4b4a758d')}</p>
                <button type="button" onClick={() => void handleAppearanceEmergencyReset()} disabled={resettingAppearance}
                    className="mt-3 w-full rounded-xl bg-amber-600 px-4 py-3 text-xs font-bold text-white shadow-sm transition active:scale-[.98] disabled:opacity-50">
                    {resettingAppearance ? t('auto_98c0ba04') : t('auto_26f86759')}
                </button>
            </div>

        </SettingsSection>}
        
        {/* 数据备份区域 */}
        {(!entry || section === 'backup') && <SettingsSection
            // 名字保持「备份与恢复」：提醒弹窗、文档和救援页（Worker 内）都写着「设置 → 备份与恢复」
            title="备份与恢复" displayTitle={t('auto_dddaeefb')}
            onFocusRequest={() => setBackupTab('local')}
            icon={
                <div className="p-2 bg-blue-100 rounded-xl text-blue-600">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4"><path strokeLinecap="round" strokeLinejoin="round" d="M20.25 6.375c0 2.278-3.694 4.125-8.25 4.125S3.75 8.653 3.75 6.375m16.5 0c0-2.278-3.694-4.125-8.25-4.125S3.75 4.097 3.75 6.375m16.5 0v11.25c0 2.278-3.694 4.125-8.25 4.125s-8.25-1.847-8.25-4.125V6.375m16.5 0v3.75m-16.5-3.75v3.75m16.5 0v3.75C20.25 16.153 16.556 18 12 18s-8.25-1.847-8.25-4.125v-3.75m16.5 0c0 2.278-3.694 4.125-8.25 4.125s-8.25-1.847-8.25-4.125" /></svg>
                </div>
            }
        >
            <SettingsTabs prefix="settings-backup" label={t('auto_6d549226')} selected={backupTab} onSelect={setBackupTab}
                tabs={[{ id: 'local', label: tx('本地文件') }, { id: 'cloud', label: tx('云端') }]}>
            {backupTab === 'local' ? <>
            {/* 自动备份目前只有 iOS 安装包有，见 docs/auto-backup.md */}
            {isAutoBackupSupported() && <AutoBackupSettings />}
            {listUserSpaces().length > 1 && <fieldset className="mb-4 p-3 bg-white border border-slate-200 rounded-xl"><legend className="text-xs font-bold">{t('auto_cb38d63e')}</legend><div role="radiogroup" aria-label={t('auto_202e5ec3')} className="mt-2 flex bg-slate-50 border border-slate-200 rounded-xl p-1 gap-1">{(['current', 'all'] as const).map(scope => <button key={scope} type="button" role="radio" aria-checked={exportUserScope === scope} onClick={() => setExportUserScope(scope)} className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition-all ${exportUserScope === scope ? 'bg-primary text-white shadow-sm' : 'text-slate-600 active:bg-white/60'}`}>{scope === 'current' ? t('auto_16ce12de') : t('auto_bdc43e3e')}</button>)}</div><p className="text-xs text-slate-400 mt-2">{t('auto_66e4f70b')}</p></fieldset>}
            <BackupMissingAssetsNotice items={exportMissingAssets} />

            <div className="mb-3 flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3">
                <span className="min-w-0 flex-1 text-[11px] font-bold leading-relaxed text-slate-600">{t('auto_e0a85fed')}</span>
                <Switch size="sm" aria-label={t('auto_e0a85fed')} checked={exportApiKeys}
                    onChange={next => setExportApiKeys(updateBackupPreferences({ includeApiKeys: next }).includeApiKeys)} />
            </div>
            <div className="mb-3 flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3">
                <span className="min-w-0 flex-1 text-[11px] leading-relaxed text-slate-600">
                    <span className="font-bold">{t('auto_a2748c86')}</span>
                    <span className="block text-slate-400">{t('auto_f716226a')}<span className="font-bold text-rose-500">{t('auto_01df7bd6')}</span>{t('auto_da2cb9a2')}</span>
                </span>
                <Switch size="sm" className="mt-0.5" aria-label={t('auto_a2748c86')} checked={exportBackendConnection}
                    onChange={next => setExportBackendConnection(updateBackupPreferences({ includeBackendConnection: next }).includeBackendConnection)} />
            </div>

            <p className="mb-3 text-[11px] leading-relaxed text-slate-400">{t('auto_bea2c4b0')}</p>
            <div className="mb-3">
                <button onClick={() => handleExport('full')} className="w-full py-4 bg-primary rounded-xl text-xs font-bold text-white shadow-sm active:scale-95 transition-all flex flex-col items-center gap-2 relative overflow-hidden mb-3">
                    <div className="absolute top-0 right-0 px-1.5 py-0.5 bg-white/20 text-[9px] text-white rounded-bl-lg font-bold">{t('auto_6e6e5811')}</div>
                    <div className="p-2 bg-white/20 rounded-full"><svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M20.25 7.5l-.625 10.632a2.25 2.25 0 0 1-2.247 2.118H6.622a2.25 2.25 0 0 1-2.247-2.118L3.75 7.5m8.25 3v6.75m0 0-3-3m3 3 3-3M3.375 7.5h17.25c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125Z" /></svg></div>
                    <span>{t('auto_460d7bd4')}</span>
                </button>
            </div>

            <p className="text-[10px] text-slate-400 px-1 mb-3 text-center">{t('auto_dac25025')}</p>

            <div className="grid grid-cols-2 gap-3 mb-3">
                <button onClick={() => handleExport('text_only')} className="py-4 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-600 shadow-sm active:scale-95 transition-all flex flex-col items-center gap-2 relative overflow-hidden">
                    <div className="p-2 bg-slate-100 rounded-full text-slate-500"><svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z" /></svg></div>
                    <span>{t('auto_271ffcd2')}</span>
                </button>
                 <button onClick={() => handleExport('media_only')} className="py-4 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-600 shadow-sm active:scale-95 transition-all flex flex-col items-center gap-2">
                    <div className="p-2 bg-slate-100 rounded-full text-slate-500"><svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="m2.25 15.75 5.159-5.159a2.25 2.25 0 0 1 3.182 0l5.159 5.159m-1.5-1.5 1.409-1.409a2.25 2.25 0 0 1 3.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 0 0 1.5-1.5V6a1.5 1.5 0 0 0-1.5-1.5H3.75A1.5 1.5 0 0 0 2.25 6v12a1.5 1.5 0 0 0 1.5 1.5Zm10.5-11.25h.008v.008h-.008V8.25Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Z" /></svg></div>
                    <span>{t('auto_dea6e55a')}</span>
                </button>
            </div>

            <div className="grid grid-cols-1 gap-3 mb-4">
                 <button type="button" data-amsg-backup-restore onClick={() => importInputRef.current?.click()} className="py-4 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-600 shadow-sm active:scale-95 transition-all flex flex-col items-center gap-2 cursor-pointer">
                    <div className="p-2 bg-slate-100 rounded-full text-slate-500"><svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3" /></svg></div>
                    <span>{t('auto_09128198')}</span>
                </button>
                <input type="file" ref={importInputRef} className="hidden" accept=".json,.zip" onChange={handleImport} />
                <button onClick={() => independentImportInputRef.current?.click()} className="py-4 px-3 bg-slate-100 rounded-xl text-xs font-bold text-slate-600 active:scale-95 transition-all">{t('auto_195862f5')}<span className="block mt-2 text-[11px] font-normal leading-relaxed">{t('auto_0b1654f1')}</span>
                </button>
                <input type="file" ref={independentImportInputRef} aria-label={t('auto_5d831376')} className="hidden" accept=".json,.zip" onChange={event => handleImport(event, true)} />
                <button type="button" onClick={() => { trackEvent('打开救援模式指引', { 位置: '设置' }); setRescueGuideOpen(true); }} className="py-3 text-xs font-bold text-slate-500 active:opacity-60">{t('auto_cb362608')}</button>
                {rescueGuideOpen && createPortal(<Amsg2RescueGuidePage onBack={() => setRescueGuideOpen(false)} />, document.body)}
            </div>

            <p className="text-[10px] text-slate-400 px-1 mb-4 leading-relaxed">
                • <b>{t('auto_921ce1e5')}</b>: {listUserSpaces().length > 1 ? t('auto_7dea0a4e') : t('auto_1732f4c9')}<br/>
                • <b>{t('auto_271ffcd2')}</b>{t('auto_79b17b51')}<br/>
                • <b>{t('auto_dea6e55a')}</b>{t('auto_ffe05525')}<br/>
                • <b>{t('auto_6321c888')}</b>{t('auto_5c8d5749')}<br/>
                • <b>{t('auto_78250d60')}</b>{tx(': 整合/媒体备份包含桌面主题、聊天装扮、搭配收藏、旧气泡及实际素材，并保留来源权限')}{IS_IOS_PACKAGE ? t('auto_38694bf0') : t('auto_0183e735')}{tx('。纯文字备份不能完整恢复美化。')}<br/>
                {!IS_IOS_PACKAGE && <>• <b>{t('auto_9b8f2219')}</b>{t('auto_f2a5f14d')}<br/></>}
                • <b>{t('auto_6ad215a5')}</b>{t('auto_dadbfa41')}<br/>{t('auto_8b34a10c')}</p>

            <div data-testid="avatar-model-backup-section" className="mb-5 border-y border-slate-100 py-4">
                <div className="mb-2 flex items-center justify-between gap-3">
                    <div>
                        <h3 className="text-xs font-bold text-slate-700">{t('auto_dd99dd5c')}</h3>
                        <p className="mt-0.5 text-[10px] text-slate-400">{listUserSpaces().length > 1 ? t('auto_42308359') : t('auto_2f3934ad')}</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-500">
                        {avatarModelInventory
                            ? t('auto_3ee29ad5').split('{availableCount}').join(String(avatarModelInventory.availableCount)).split('{p}').join(String(formatBackupBytes(avatarModelInventory.totalBytes)))
                            : t('auto_4a5e035e')}
                    </span>
                </div>

                {avatarModelInventory && avatarModelInventory.models.length > 0 && (
                    <div className="mb-3 divide-y divide-slate-100 border-y border-slate-100">
                        {avatarModelInventory.models.map(model => (
                            <div key={model.characterId} className="flex items-center justify-between gap-3 py-2">
                                <div className="min-w-0">
                                    <p className="truncate text-[11px] font-semibold text-slate-600">{model.characterName}</p>
                                    <p className="truncate text-[9px] uppercase tracking-wide text-slate-400">{model.format} · {model.fileName}</p>
                                </div>
                                <span className={`shrink-0 text-[10px] font-medium ${model.available ? 'text-emerald-500' : 'text-rose-500'}`}>
                                    {model.available ? formatBackupBytes(model.byteLength) : t('auto_c3b3e10c')}
                                </span>
                            </div>
                        ))}
                    </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                    <button
                        type="button"
                        onClick={handleAvatarModelExport}
                        disabled={avatarModelBackupBusy || !avatarModelInventory?.availableCount}
                        className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-3 text-xs font-bold text-white transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="h-4 w-4"><path strokeLinecap="round" strokeLinejoin="round" d="M12 16.5V3.75m0 0 4.5 4.5M12 3.75l-4.5 4.5M3.75 15v4.125c0 .621.504 1.125 1.125 1.125h14.25c.621 0 1.125-.504 1.125-1.125V15" /></svg>{t('auto_e6f54e94')}</button>
                    <button
                        type="button"
                        onClick={() => avatarModelBackupInputRef.current?.click()}
                        disabled={avatarModelBackupBusy}
                        className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-slate-100 px-3 text-xs font-bold text-slate-600 transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="h-4 w-4"><path strokeLinecap="round" strokeLinejoin="round" d="M12 7.5v12m0 0 4.5-4.5M12 19.5 7.5 15M3.75 9V4.875c0-.621.504-1.125 1.125-1.125h14.25c.621 0 1.125.504 1.125 1.125V9" /></svg>{t('auto_6f88b4df')}</button>
                    <input
                        ref={avatarModelBackupInputRef}
                        type="file"
                        accept=".zip,application/zip"
                        multiple
                        className="hidden"
                        onChange={handleAvatarModelImport}
                    />
                </div>

                {avatarModelBackupProgress && (
                    <div className="mt-3" aria-live="polite">
                        <div className="mb-1.5 flex items-center justify-between gap-3 text-[10px] text-primary">
                            <span className="truncate">{avatarModelBackupProgress.label}</span>
                            <span className="shrink-0 font-bold">
                                {Math.min(100, Math.round((avatarModelBackupProgress.done / Math.max(1, avatarModelBackupProgress.total)) * 100))}%
                            </span>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                            <div
                                className="h-full rounded-full bg-primary transition-[width] duration-200"
                                style={{ width: `${Math.min(100, Math.round((avatarModelBackupProgress.done / Math.max(1, avatarModelBackupProgress.total)) * 100))}%` }}
                            />
                        </div>
                    </div>
                )}

                <p className="mt-3 text-[10px] leading-relaxed text-slate-400">{t('auto_0aeca085')}</p>
                {avatarModelInventory && avatarModelInventory.missingCount > 0 && (
                    <p className="mt-2 text-[10px] leading-relaxed text-rose-500">{tx('有 {missingCount} 个角色的模型文件已丢失，需重新导入模型后才能导出。', { missingCount: avatarModelInventory.missingCount })}</p>
                )}
            </div>
            </> : <>
            {!cloudBackupConfig.enabled ? (
                <div className="space-y-3 py-2">
                    <p className="text-[11px] text-slate-400 leading-relaxed text-center">{t('auto_f530436b')}<br/>{t('auto_194b7e9d')}{' '}<b>GitHub</b>{t('auto_c27d6af3')}</p>
                    <div className="grid grid-cols-2 gap-2">
                        <button
                            onClick={() => { trackEvent('连接云端备份服务商', { provider: 'github' }); setShowGithubModal(true); }}
                            className="py-3 px-2 bg-primary text-white rounded-xl text-xs font-bold shadow-sm active:scale-95 transition-all flex flex-col items-center gap-1.5 relative"
                        >
                            <span className="absolute top-1 right-1.5 text-[8px] bg-white/25 text-white px-1.5 py-0.5 rounded-full font-bold">{t('auto_62b46f24')}</span>
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5"><path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.203 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0022 12.017C22 6.484 17.522 2 12 2z" /></svg>
                            <span>GitHub</span>
                            <span className="text-[9px] text-white/75 font-normal">{t('auto_a788fd6a')}</span>
                        </button>
                        <button
                            onClick={() => { trackEvent('连接云端备份服务商', { provider: 'webdav' }); setShowCloudModal(true); }}
                            className="py-3 px-2 bg-slate-100 text-slate-600 rounded-xl text-xs font-bold active:scale-95 transition-all flex flex-col items-center gap-1.5"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M2.25 15a4.5 4.5 0 004.5 4.5H18a3.75 3.75 0 001.332-7.257 3 3 0 00-3.758-3.848 5.25 5.25 0 00-10.233 2.33A4.502 4.502 0 002.25 15z" /></svg>
                            <span>WebDAV</span>
                            <span className="text-[9px] text-slate-400 font-normal">{t('auto_2fc19d5b')}</span>
                        </button>
                    </div>
                </div>
            ) : (
                <div className="space-y-3">
                    <div className={`flex items-center justify-between rounded-xl px-3 py-2 bg-slate-100`}>
                        <div className="flex items-center gap-2">
                            <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
                            <span className="text-[11px] text-slate-600 font-medium">{tx('已连接 ·')}{' '}{cloudBackupConfig.provider === 'github'
                                    ? `GitHub${cloudBackupConfig.githubOwner ? ` (@${cloudBackupConfig.githubOwner})` : ''}`
                                    : 'WebDAV'}
                            </span>
                        </div>
                        <button
                            onClick={() => cloudBackupConfig.provider === 'github' ? setShowGithubModal(true) : setShowCloudModal(true)}
                            className="text-[10px] font-medium text-primary"
                        >{t('auto_00b08ac1')}</button>
                    </div>

                    {/* Quick link to the GitHub releases page so the user knows
                        where their backups physically live and can browse /
                        delete them on github.com directly if they want. */}
                    {cloudBackupConfig.provider === 'github' && cloudBackupConfig.githubOwner && (
                        <a
                            href={`https://github.com/${cloudBackupConfig.githubOwner}/${cloudBackupConfig.githubRepo || 'sully-backup'}/releases`}
                            target="_blank" rel="noopener noreferrer"
                            className="block text-center text-[10px] text-slate-500 hover:text-slate-800 underline-offset-2 hover:underline transition-colors"
                        >{tx('🔗 在 GitHub 上查看备份 (github.com/{githubOwner}/', { githubOwner: cloudBackupConfig.githubOwner })}{cloudBackupConfig.githubRepo || 'sully-backup'}/releases) ↗
                        </a>
                    )}

                    {/* Switch-provider hint — shown to existing users so the
                        new GitHub option is discoverable from the connected
                        state, not only on the first-time setup screen. If the
                        other provider was previously configured, the click is
                        a one-shot flip; old credentials and backups stay put. */}
                    {cloudBackupConfig.provider !== 'github' ? (
                        <>
                            <button
                                onClick={switchToGithub}
                                className="w-full py-2 bg-slate-100 text-slate-600 rounded-xl text-[11px] font-bold active:scale-95 transition-all flex items-center justify-center gap-2"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-3.5 h-3.5"><path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.203 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0022 12.017C22 6.484 17.522 2 12 2z" /></svg>
                                <span>{cloudBackupConfig.githubToken ? t('auto_506dc6a6') : t('auto_8299fc20')}</span>
                            </button>
                            <p className="text-[10px] text-slate-400 text-center">{t('auto_6b406093')}</p>
                        </>
                    ) : (
                        <button
                            onClick={switchToWebDAV}
                            className="w-full py-1.5 text-[10px] text-slate-400 hover:text-primary transition-colors"
                        >
                            {cloudBackupConfig.webdavUrl ? t('auto_075fb5a7') : t('auto_c6081f72')}
                        </button>
                    )}
                    {cloudBackupConfig.lastBackupTime && (
                        <p className="text-[10px] text-slate-400 text-center">{tx('上次备份:')}{' '}{new Date(cloudBackupConfig.lastBackupTime).toLocaleString('zh-CN')}
                            {cloudBackupConfig.lastBackupSize && ` (${(cloudBackupConfig.lastBackupSize / 1024 / 1024).toFixed(1)} MB)`}
                        </p>
                    )}

                    <p className="text-[11px] leading-relaxed text-slate-500" data-cloud-backup-amsg-note>{t('auto_adb9dfcc')}</p>
                    <div className="grid grid-cols-2 gap-2">
                        <button
                            onClick={() => handleCloudBackup('text_only')}
                            className="py-3 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-600 shadow-sm active:scale-95 transition-all flex flex-col items-center gap-1"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4 text-slate-500"><path strokeLinecap="round" strokeLinejoin="round" d="M12 16.5V9.75m0 0l3 3m-3-3l-3 3M6.75 19.5a4.5 4.5 0 01-1.41-8.775 5.25 5.25 0 0110.233-2.33 3 3 0 013.758 3.848A3.752 3.752 0 0118 19.5H6.75z" /></svg>
                            <span>{t('auto_8afc902a')}</span>
                            <span className="text-[9px] text-slate-400">{t('auto_0cfe2afd')}</span>
                        </button>
                        <button
                            onClick={() => handleCloudBackup('full')}
                            className="py-3 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-600 shadow-sm active:scale-95 transition-all flex flex-col items-center gap-1"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4 text-slate-500"><path strokeLinecap="round" strokeLinejoin="round" d="M12 16.5V9.75m0 0l3 3m-3-3l-3 3M6.75 19.5a4.5 4.5 0 01-1.41-8.775 5.25 5.25 0 0110.233-2.33 3 3 0 013.758 3.848A3.752 3.752 0 0118 19.5H6.75z" /></svg>
                            <span>{t('auto_8afc902a')}</span>
                            <span className="text-[9px] text-slate-400">{t('auto_d1eb09a2')}</span>
                        </button>
                    </div>

                    <button
                        onClick={handleOpenCloudRestore}
                        className="w-full py-3 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-600 shadow-sm active:scale-95 transition-all flex items-center justify-center gap-2"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4 text-slate-500"><path strokeLinecap="round" strokeLinejoin="round" d="M12 9.75v6.75m0 0l-3-3m3 3l3-3m-8.25 6a4.5 4.5 0 01-1.41-8.775 5.25 5.25 0 0110.233-2.33 3 3 0 013.758 3.848A3.752 3.752 0 0118 19.5H6.75z" /></svg>{t('auto_b75af5b1')}</button>
                </div>
            )}

            <p className="text-[10px] text-slate-400 px-1 mt-3 mb-4 leading-relaxed">{t('auto_f499dcc2')}</p>
            </>}
            </SettingsTabs>
            {/* 以下本地、云端共用：存储用量入口、网页缓存、提醒与维护。存储用量面板在「使用情况」页，悬浮球浮窗里也从这一行打开 */}
            <button type="button" onClick={() => openUsage('备份与恢复')} className="mb-4 w-full p-3.5 bg-white border border-slate-200 rounded-xl flex items-center justify-between gap-2 text-left">
                <span className="text-xs font-bold text-slate-600">{t('auto_adfa1e39')}</span>
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="m9 6 6 6-6 6" /></svg>
            </button>
            <WebCacheControl />
            {/* 备份提醒频率：糯米机数据只在本机，隔 N 天没导出会弹一次提醒 */}
            <div className="mb-4 p-3.5 bg-white border border-slate-200 rounded-xl">
                <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold text-slate-600">{t('auto_c8b8525e')}</span>
                    <span className="text-xs font-bold text-primary">{tx('每 {backupReminderDays} 天', { backupReminderDays })}</span>
                </div>
                <input
                    type="range"
                    min={BACKUP_REMINDER_MIN_DAYS}
                    max={BACKUP_REMINDER_MAX_DAYS}
                    step={1}
                    value={backupReminderDays}
                    onChange={e => {
                        const v = parseInt(e.target.value, 10);
                        setBackupReminderDays(v);
                        setBackupReminderIntervalDays(v);
                    }}
                    className="w-full accent-primary"
                />
                <div className="flex justify-between text-[9px] text-slate-400 mt-1 px-0.5">
                    <span>{tx('{BACKUP_REMINDER_MIN_DAYS} 天', { BACKUP_REMINDER_MIN_DAYS })}</span>
                    <span>{tx('{BACKUP_REMINDER_MAX_DAYS} 天', { BACKUP_REMINDER_MAX_DAYS })}</span>
                </div>
                <p className="text-[10px] text-slate-400 mt-2 leading-relaxed">{t('auto_61947a8e')}{backupDaysAgo == null
                        ? t('auto_dda1072e')
                        : t('auto_9cdeee5f').split('{backupDaysAgo}').join(String(backupDaysAgo))}
                </p>
            </div>

            <button onClick={handleCleanupResidue} disabled={isCleaningResidue} className="w-full py-3 mb-2 bg-slate-100 text-slate-600 rounded-xl text-xs font-bold flex items-center justify-center gap-2 active:scale-95 transition-all disabled:opacity-50">
                {isCleaningResidue ? t('auto_4a5e035e') : t('auto_81d2d8d4')}
            </button>
            <p className="text-[10px] text-slate-400 px-1 mb-4 leading-relaxed">{t('auto_6b3263e7')}</p>

            <button onClick={() => setShowResetConfirm(true)} className="w-full py-3 bg-red-50 border border-red-100 text-red-500 rounded-xl text-xs font-bold flex items-center justify-center gap-2">{t('auto_c56ea1e4')}</button>
        </SettingsSection>}


        {/* AI 连接设置区域 */}
        {(!entry || section === 'api') && <SettingsSection
            title="API 配置" displayTitle={t('auto_64f968b0')}
            onServiceFocus={(target, provider) => {
                setApiTab(target === 'video' ? 'video' : 'vision');
                if (provider && Object.hasOwn(COMPANION_VIDEO_PROVIDERS, provider)) setVideoFocus(provider as CompanionVideoProvider);
            }}
            sectionProps={{ 'data-guide': 'api' }}
            icon={
                <div className="p-2 bg-emerald-100/50 rounded-xl text-emerald-600">
                   <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M13.19 8.688a4.5 4.5 0 0 1 1.242 7.244l-4.5 4.5a4.5 4.5 0 0 1-6.364-6.364l1.757-1.757m13.35-.622 1.757-1.757a4.5 4.5 0 0 0-6.364-6.364l-4.5 4.5a4.5 4.5 0 0 0 1.242 7.244" />
                    </svg>
                </div>
            }
            onFocusRequest={detail => setApiTab(detail === 'logs' ? 'logs' : 'chat')}
        >
            <SettingsTabs prefix="settings-api" label={t('auto_4b49e048')} selected={apiTab} onSelect={setApiTab}
                tabs={[{ id: 'chat', label: '对话' }, { id: 'vision', label: tx('识图') }, { id: 'video', label: tx('视频理解') }, { id: 'decision', label: '决策模型' }, { id: 'logs', label: tx('API 调用记录') }]}>
            {apiTab === 'chat' ? (
              <div className="api-connection-compact">
                <ApiSlotEditor
                  slotName="主对话"
                  allowFollow={false}
                  showCreatePresetHeaderButton
                  source="设置页"
                  value={pickDialogueApi(apiConfig)}
                  onCommit={(next) => {
                    if (!next) return;
                    commitApiConfig({
                      ...next,
                      presetId: next.presetId,
                      presetFp: next.presetFp,
                    });
                  }}
                  helperText={t('auto_90d1c461')}
                  meta={{ appId: 'settings', appName: '设置' }}
                />
                <DemoModelRow />
                <p className="text-xs text-slate-500 leading-relaxed break-words pl-1">{tx('当前使用独立模型的角色为：')}{characters.filter(c => c.dialogueApi).map(c => c.name).join('、') || t('auto_5dbd0154')}
                </p>
              </div>
            ) : apiTab === 'video' ? <div data-companion-video><CompanionVideoSettings key={videoFocus} initialProvider={videoFocus} api={apiConfig}
              saveVideoApi={config => updateApiConfig(videoProfilePatch(apiConfig, config))}/></div> : apiTab === 'decision' ? <DecisionModelSettings /> : apiTab === 'logs' ? <ApiCallLogModal embedded isOpen onClose={() => setApiTab('chat')} /> : (
              <div data-vision-settings className="api-connection-compact">
                <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-bold text-slate-600">{t('auto_c6d5b540')}{/* 接入状态放面板里，不进页签名：页签栏一行放不下会把右边的页签挤出屏幕 */}
                        <span className={`ml-2 text-[10px] font-normal ${isVisionApiReady(apiConfig.visionApi) ? 'text-emerald-600' : 'text-slate-400'}`}>{isVisionApiReady(apiConfig.visionApi) ? t('auto_da72245d') : t('auto_38093d86')}</span>
                      </div>
                      <p className="text-[10px] text-slate-400 mt-1 leading-relaxed">{t('auto_24acdfe3')}</p>
                    </div>
                    <Switch aria-label={t('auto_c6d5b540')} checked={localVisionEnabled} onChange={() => handleToggleVisionApi()} />
                  </div>
                </div>

                <p className="text-[10px] text-slate-400 leading-relaxed px-1">{t('auto_afd75e0a')}<span className="font-semibold text-slate-600">{' '}{t('auto_715954ab')}{' '}</span>{t('auto_cdbfeef0')}</p>

                <div className={localVisionEnabled ? 'opacity-100' : 'opacity-60'}>
                  <ApiSlotEditor
                    slotName="独立识图"
                    allowFollow={false}
                    source="设置页"
                    value={apiConfig.visionApi ? pickDialogueApi(apiConfig.visionApi) : { baseUrl: '', apiKey: '', model: '' }}
                    onCommit={(next) => {
                      if (!next) return;
                      setLocalVisionEnabled(true);
                      updateApiConfig({
                        visionApi: {
                          enabled: true,
                          apiType: next.apiType,
                          baseUrl: next.baseUrl,
                          apiKey: next.apiKey,
                          model: next.model,
                          stream: next.stream,
                          presetId: next.presetId,
                          presetFp: next.presetFp,
                        },
                      });
                      setVisionStatusMsg('识图 API 已自动保存并接入');
                      setTimeout(() => setVisionStatusMsg(''), 2200);
                    }}
                    customTestRunner={async (slot) => {
                      const description = await describeImageWithVisionApi(
                        VISION_API_TEST_IMAGE_DATA_URL,
                        {
                          enabled: true,
                          apiType: slot.apiType,
                          baseUrl: slot.baseUrl,
                          apiKey: slot.apiKey,
                          model: slot.model,
                          stream: slot.stream,
                        },
                        { appId: 'settings', appName: '设置', purpose: '测试连接' },
                      );
                      trackEvent('测试识图 API', { result: '成功' });
                      return `识图成功 — ${description.slice(0, 80)}`;
                    }}
                    helperText={t('auto_2ec5b9ee')}
                    meta={{ appId: 'settings', appName: '设置' }}
                  />
                </div>
                {visionStatusMsg && (
                  <div className="text-[11px] text-center text-primary bg-primary/10 px-3 py-2 rounded-xl">{visionStatusMsg}</div>
                )}
              </div>
            )}
            </SettingsTabs>
        </SettingsSection>}

        {/* 语音与写歌 — 非 LLM 类 API，不会跟随预设切换 */}
        {(!entry || section === 'audio') && <SettingsSection
            title="语音与写歌" displayTitle={t('auto_50f8cf1c')}
            onServiceFocus={(_, provider) => {
                setVoiceTab('voice');
                setVoiceFocus({ provider: provider === 'minimax' || provider === 'fishaudio' || provider === 'elevenlabs' ? provider : undefined });
            }}
            icon={
                <div className="p-2 bg-amber-100/50 rounded-xl text-amber-600">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 9V4.5M9 9H4.5M9 9 3.75 3.75M9 15v4.5M9 15H4.5M9 15l-5.25 5.25M15 9h4.5M15 9V4.5M15 9l5.25-5.25M15 15h4.5M15 15v4.5m0-4.5 5.25 5.25" />
                    </svg>
                </div>
            }
        >
            <p className="text-[11px] text-slate-400 mb-4 leading-relaxed pl-1">{t('auto_8975f843')}{' '}<span className="font-semibold text-slate-500">{t('auto_d670d453')}</span>{t('auto_fbbc23ca')}</p>

            <SettingsTabs prefix="settings-voice" label={t('auto_50f8cf1c')} selected={voiceTab} onSelect={setVoiceTab}
                tabs={[{ id: 'voice', label: tx('语音') }, { id: 'song', label: tx('写歌') }]}>
            <div className="space-y-4">
                {voiceTab === 'voice' ? <>
                <div data-role-voice/><VoiceProviderCards requested={voiceFocus} selected={localTtsProvider} onSelect={selectTtsProvider} panels={{
                    fishaudio: (
                        <div className="group">
                            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 block pl-1">{t('auto_a462ff50')}</label>
                            <ApiSecretInput name="fish-api-key" value={localFishKey} onApply={next => { setLocalFishKey(next); commitOtherApisNow({ fishAudioApiKey: next }); }} placeholder={t('auto_0fba6b45')} className="w-full bg-white/50 border border-slate-200/60 rounded-xl px-4 py-2.5 text-sm font-mono focus:bg-white transition-all" />
                            <p className="text-[11px] text-slate-400 mt-1 pl-1">{t('auto_686b703f')}{' '}<a href="https://fish.audio/zh-CN/developers/" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline font-semibold">{t('auto_cfb7f88c')}</a>{' '}{t('auto_57b5f172')}<span className="text-amber-600 font-medium">{t('auto_51160d37')}</span>{t('auto_7599825c')}</p>

                            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-3 mb-1.5 block pl-1">{t('auto_09116b48')}</label>
                            <select
                                value={localFishModel}
                                onChange={(e) => selectFishModel(e.target.value)}
                                className="w-full bg-white/50 border border-slate-200/60 rounded-xl px-3 py-2.5 text-sm focus:bg-white transition-all"
                            >
                                <option value="s3-pro-free">{t('auto_dec52772')}</option>
                                <option value="s3-pro">{t('auto_286b22ae')}</option>
                                <option value="s2.1-pro">{t('auto_2482b6d7')}</option>
                                <option value="s2-pro">{t('auto_2a6ce71b')}</option>
                                <option value="s1">{t('auto_3322df52')}</option>
                            </select>
                            <p className="text-[11px] text-slate-400 mt-1 pl-1">
                                {localFishModel.endsWith('-free')
                                    ? t('auto_9569be18')
                                    : t('auto_04e70dc5')}
                            </p>
                            {isFishS3Model(localFishModel) && (
                                <div className="mt-3 flex items-center justify-between gap-3 pl-1">
                                    <div>
                                        <div className="text-sm font-medium text-slate-700">{t('auto_2a686fd5')}</div>
                                        <p className="text-[11px] text-slate-400 mt-0.5">{t('auto_12ab71fe')}</p>
                                    </div>
                                    <Switch aria-label={t('auto_2a686fd5')} checked={apiConfig.fishS3Directions !== false} onChange={next => {
                                        updateApiConfig(buildOtherApiConfig({ fishS3Directions: next }));
                                        trackEvent('切换鱼声S3表演指引', { 状态: next ? '开' : '关' });
                                    }} />
                                </div>
                            )}
                            <div className="mt-3">{renderVoicePrompt('fishaudio', '鱼声语音提示词', '聊天和电话使用鱼声时的语音表演指南。',
                                localVoicePromptFish, setLocalVoicePromptFish,
                                fishS3DirectionsActive({ ...apiConfig, fishAudioModel: localFishModel }) ? FISH_S3_VOICE_ACTING_GUIDE : FISH_VOICE_ACTING_GUIDE)}</div>
                        </div>
                    ),
                    minimax: (
                        <>
                            <div className="group">
                                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 block pl-1">{t('auto_0b36d5e2')}</label>
                                <div className="flex bg-white/50 border border-slate-200/60 rounded-xl p-1 gap-1">
                                    <button
                                        type="button"
                                        onClick={() => { setLocalMiniMaxRegion('domestic'); commitOtherApisNow({ minimaxRegion: 'domestic' }); }}
                                        className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-all ${localMiniMaxRegion === 'domestic' ? 'bg-primary text-white shadow-sm' : 'text-slate-600 active:bg-white/60'}`}
                                    >{t('auto_ca2c0218')}</button>
                                    <button
                                        type="button"
                                        onClick={() => { setLocalMiniMaxRegion('overseas'); commitOtherApisNow({ minimaxRegion: 'overseas' }); }}
                                        className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-all ${localMiniMaxRegion === 'overseas' ? 'bg-primary text-white shadow-sm' : 'text-slate-600 active:bg-white/60'}`}
                                    >{t('auto_a00bc761')}</button>
                                </div>
                                <p className="text-[11px] text-slate-400 mt-1 pl-1">
                                    {localMiniMaxRegion === 'overseas'
                                        ? t('auto_2c27a031')
                                        : t('auto_96565510')}
                                </p>
                            </div>

                            <div className="group">
                                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 block pl-1">{t('auto_d92d9ad1')}</label>
                                <ApiSecretInput name="minimax-api-secret" value={localMiniMaxKey} onApply={next => { setLocalMiniMaxKey(next); commitOtherApisNow({ minimaxApiKey: next }); }} placeholder={t('auto_97b68962')} className="w-full bg-white/50 border border-slate-200/60 rounded-xl px-4 py-2.5 text-sm font-mono font-normal focus:bg-white transition-all" />
                                <p className="text-[11px] text-slate-400 mt-1 pl-1">{t('auto_2e742348')}</p>
                            </div>

                            <div className="group">
                                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 block pl-1">{t('auto_6ccdcbae')}</label>
                                <ApiInput type="text" value={localMiniMaxGroupId} onChange={(e) => { setLocalMiniMaxGroupId(e.target.value); scheduleOtherApisAutoSave({ minimaxGroupId: e.target.value }); }} onBlur={() => commitOtherApisNow()} placeholder={t('auto_8763f229')} className="w-full bg-white/50 border border-slate-200/60 rounded-xl px-4 py-2.5 text-sm font-mono font-normal focus:bg-white transition-all" />
                                <p className="text-[11px] text-slate-400 mt-1 pl-1">{t('auto_cea0b841')}</p>
                            </div>
                            {renderVoicePrompt('minimax', 'MiniMax 语音提示词', '聊天和电话使用 MiniMax 时的语音表演指南。',
                                localVoicePromptMinimax, setLocalVoicePromptMinimax, VOICE_ACTING_GUIDE)}
                        </>
                    ),
                    elevenlabs: (
                        <div className="group">
                            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 block pl-1">ElevenLabs API Key</label>
                            <ApiSecretInput
                                name="elevenlabs-api-key"
                                value={localElevenLabsKey}
                                onApply={next => { setLocalElevenLabsKey(next); commitOtherApisNow({ elevenLabsApiKey: next }); }}
                                placeholder="ElevenLabs API Key"
                                className="w-full bg-white/50 border border-slate-200/60 rounded-xl px-4 py-2.5 text-sm font-mono focus:bg-white transition-all"
                            />
                            <p className="text-[11px] text-slate-400 mt-1 pl-1">{t('auto_686b703f')}{' '}<a href="https://elevenlabs.io/app/settings/api-keys" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline font-semibold">ElevenLabs API Keys</a>{' '}{t('auto_fdae4f75')}</p>

                            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-3 mb-1.5 block pl-1">{t('auto_2671d237')}</label>
                            <select
                                value={localElevenLabsModel}
                                onChange={(e) => selectElevenLabsModel(e.target.value)}
                                className="w-full bg-white/50 border border-slate-200/60 rounded-xl px-3 py-2.5 text-sm focus:bg-white transition-all"
                            >
                                {ELEVENLABS_MODEL_OPTIONS.map((option) => (
                                    <option key={option.value} value={option.value}>{option.label}</option>
                                ))}
                            </select>
                            <p className="text-[11px] text-slate-400 mt-1 pl-1">{t('auto_e24160c2')}</p>
                            {isElevenLabsV4Model(localElevenLabsModel) && (
                                <p className="text-[11px] text-slate-500 mt-2 pl-1">{t('auto_7bcebd11')}</p>
                            )}

                            <div className="mt-3 rounded-xl border border-slate-200/60 bg-white/35 px-3 py-2">
                                <button type="button" aria-expanded={elevenAdvancedOpen} onClick={() => setElevenAdvancedOpen(open => !open)} className="w-full flex items-center gap-1.5 text-left text-[11px] font-semibold text-slate-500 select-none">{t('auto_f461fbd3')}<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" aria-hidden="true" className={`w-3 h-3 text-slate-300 shrink-0 transition-transform ${elevenAdvancedOpen ? 'rotate-180' : ''}`}><path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" /></svg>
                                </button>
                                {elevenAdvancedOpen && <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    {([
                                        ['稳定度', localElevenLabsStability, setLocalElevenLabsStability],
                                        ['相似度', localElevenLabsSimilarityBoost, setLocalElevenLabsSimilarityBoost],
                                        ['风格强度', localElevenLabsStyle, setLocalElevenLabsStyle],
                                    ] as const).filter(([label]) => !isElevenLabsV4Model(localElevenLabsModel) || label !== '风格强度').map(([label, value, setter]) => (
                                        <label key={label} className="text-[11px] text-slate-500">
                                            <span className="flex justify-between mb-1"><span>{label}</span><span className="font-mono">{value.toFixed(2)}</span></span>
                                            <input
                                                type="range"
                                                min="0"
                                                max="1"
                                                step="0.05"
                                                value={value}
                                                onChange={(e) => { setter(Number(e.target.value)); scheduleOtherApisAutoSave(); }}
                                                onMouseUp={() => commitOtherApisNow()}
                                                onTouchEnd={() => commitOtherApisNow()}
                                                className="w-full accent-primary"
                                            />
                                        </label>
                                    ))}
                                    {!isElevenLabsV4Model(localElevenLabsModel) && <div className="flex items-center justify-between gap-3 text-[11px] text-slate-500 sm:col-span-2">
                                        <span>{t('auto_71df03a7')}</span>
                                        <Switch size="sm" aria-label="Speaker Boost" checked={localElevenLabsUseSpeakerBoost}
                                            onChange={next => { setLocalElevenLabsUseSpeakerBoost(next); commitOtherApisNow({ elevenLabsUseSpeakerBoost: next }); }} />
                                    </div>}
                                </div>}
                            </div>
                            <div className="mt-3">{renderVoicePrompt('elevenlabs', 'ElevenLabs 语音提示词', '聊天和电话使用 ElevenLabs 时的语音表演指南。内置模板随模型切换。',
                                localVoicePromptElevenLabs, setLocalVoicePromptElevenLabs, getElevenLabsVoiceActingGuide(localElevenLabsModel))}</div>
                        </div>
                    ),
                }} />

                {/* 通话语音转文字（你开口说话 → 转文字）三选一 —— 可与角色发声平台自由搭配，填了 Key 才能选对应平台 */}
                <div className="group rounded-2xl border border-slate-200/70 bg-slate-50/60 p-3">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-0.5 block">{t('auto_7a62178f')}</label>
                    <p className="text-[11px] text-slate-400 mb-2.5">{t('auto_dcafcad2')}</p>
                    <div data-stt-settings/><div data-doubao-stt className="mb-3">
                        <DoubaoSpeechSettings form={doubaoSpeech} save={config => {
                            const provider = config.apiKey ? 'doubao' : localSttProvider === 'doubao' ? 'browser' : localSttProvider;
                            setLocalSttProvider(provider);
                            commitOtherApisNow({ companionStt: config, sttProvider: provider });
                            doubaoSpeech.reset();
                            addToast(config.apiKey ? t('auto_862fc7f4') : t('auto_913163be'), 'success');
                        }}/>
                    </div>
                    <div className="space-y-2">
                        {STT_PROVIDER_OPTIONS.map((opt) => {
                            const configured = isSttProviderConfigured(opt.id, draftSttLookupConfig);
                            const resolvedCurrent = resolveSttProvider(draftSttLookupConfig);
                            const active = resolvedCurrent === opt.id;
                            return (
                                <button
                                    key={opt.id}
                                    type="button"
                                    aria-pressed={active}
                                    onClick={() => selectSttProvider(opt.id)}
                                    className={`w-full flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-all ${
                                        active
                                            ? 'border-primary bg-primary/5 shadow-sm'
                                            : configured
                                                ? 'border-slate-200 bg-white/70 active:bg-white'
                                                : 'border-slate-200/60 bg-slate-100/60 opacity-65'
                                    }`}
                                >
                                    <span className={`shrink-0 w-4 h-4 rounded-full border-2 flex items-center justify-center ${active ? 'border-primary' : 'border-slate-300'}`}>
                                        {active && <span className="w-2 h-2 rounded-full bg-primary" />}
                                    </span>
                                    <span className="flex-1 min-w-0">
                                        <span className={`text-sm font-semibold ${active ? 'text-primary' : configured ? 'text-slate-700' : 'text-slate-500'}`}>
                                            {opt.label}
                                        </span>
                                        <span className="block text-[11px] text-slate-400 mt-0.5">
                                            {configured ? opt.desc : `${opt.desc}（${opt.keyHint}）`}
                                        </span>
                                    </span>
                                    {active ? (
                                        <span className="text-[10px] font-bold text-primary shrink-0">{t('auto_e6aa2cbd')}</span>
                                    ) : !configured ? (
                                        <span className="text-[10px] font-medium text-slate-400 shrink-0">{t('auto_92cbda74')}</span>
                                    ) : null}
                                </button>
                            );
                        })}
                    </div>
                </div>

                {renderVoicePrompt('dateVoice', '见面（约会）语音提示词', '所有引擎共用这份见面指南。留空时按当前引擎和模型使用内置模板。',
                    localVoicePromptDate, setLocalVoicePromptDate, getDateVoiceGuide(localTtsProvider, localElevenLabsModel))}

                </> : <>
                <div className="group">
                    <div className="flex items-center justify-between mb-1.5 pl-1">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{t('auto_83ddb0f8')}</label>
                        <button
                            type="button"
                            onClick={() => setShowAceStepGuide(v => !v)}
                            className="text-[10px] font-semibold text-rose-500 hover:text-rose-600 active:scale-95 transition-all flex items-center gap-1"
                        >
                            {showAceStepGuide ? t('auto_5d581564') : t('auto_bdb53b17')}
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className={`w-3 h-3 transition-transform ${showAceStepGuide ? 'rotate-180' : ''}`}>
                                <path fillRule="evenodd" d="M5.22 8.22a.75.75 0 0 1 1.06 0L10 11.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 9.28a.75.75 0 0 1 0-1.06Z" clipRule="evenodd" />
                            </svg>
                        </button>
                    </div>
                    <ApiSecretInput name="ace-step-api-token" value={localAceStepKey} onApply={next => { setLocalAceStepKey(next); commitOtherApisNow({ aceStepApiKey: next }); }} placeholder={t('auto_ebc80bce')} className="w-full bg-white/50 border border-slate-200/60 rounded-xl px-4 py-2.5 text-sm font-mono focus:bg-white transition-all" />
                    <p className="text-[11px] text-slate-400 mt-1 pl-1">{t('auto_b38ab7cb')}</p>

                    {showAceStepGuide && (
                        <div className="mt-3 rounded-2xl overflow-hidden border border-rose-200/60 bg-gradient-to-br from-rose-50 via-orange-50 to-amber-50 shadow-sm animate-slide-down">
                            <div className="px-4 pt-3.5 pb-2 flex items-center gap-2 border-b border-rose-200/40">
                                <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-rose-500 to-orange-500 text-white flex items-center justify-center text-base shadow-sm shadow-rose-500/30">🎤</div>
                                <div className="flex-1">
                                    <div className="text-[12px] font-bold text-stone-700">{t('auto_79a7a42c')}</div>
                                    <div className="text-[10px] text-stone-500">{t('auto_e37478b3')}</div>
                                </div>
                            </div>
                            <div className="px-4 py-3 space-y-2.5">
                                <div className="flex gap-2.5">
                                    <span className="shrink-0 w-5 h-5 rounded-full bg-rose-500 text-white text-[11px] font-bold flex items-center justify-center mt-0.5">1</span>
                                    <div className="flex-1 min-w-0">
                                        <div className="text-[12px] text-stone-700 font-medium">{t('auto_29e155d1')}</div>
                                        <p className="text-[11px] text-stone-500 leading-relaxed mt-0.5">{t('auto_1583e64e')}</p>
                                        <a
                                            href="https://replicate.com/signin"
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-1 mt-1.5 text-[11px] font-semibold text-rose-600 hover:text-rose-700 active:scale-95 transition-all px-2 py-1 rounded-lg bg-white/70 border border-rose-200/50"
                                        >{t('auto_e87c961b')}</a>
                                    </div>
                                </div>
                                <div className="flex gap-2.5">
                                    <span className="shrink-0 w-5 h-5 rounded-full bg-orange-500 text-white text-[11px] font-bold flex items-center justify-center mt-0.5">2</span>
                                    <div className="flex-1 min-w-0">
                                        <div className="text-[12px] text-stone-700 font-medium">{t('auto_76f38f39')}</div>
                                        <p className="text-[11px] text-stone-500 leading-relaxed mt-0.5">{t('auto_a7c18ef9')}{' '}<span className="font-mono text-rose-600">r8_</span>{' '}{t('auto_399551a3')}</p>
                                        <a
                                            href="https://replicate.com/account/api-tokens"
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-1 mt-1.5 text-[11px] font-semibold text-orange-600 hover:text-orange-700 active:scale-95 transition-all px-2 py-1 rounded-lg bg-white/70 border border-orange-200/50"
                                        >{t('auto_7ca49371')}</a>
                                    </div>
                                </div>
                                <div className="mt-2 pt-2.5 border-t border-rose-200/40 flex gap-2 items-start">
                                    <span className="text-rose-500 text-sm leading-none mt-0.5">💡</span>
                                    <p className="text-[11px] text-stone-500 leading-relaxed">{t('auto_b199f274')}</p>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
                </>}
            </div>
            </SettingsTabs>

            <div className="mt-4 text-[11px] text-slate-400 pl-1 flex items-center justify-between">
                <span>{t('auto_875337f4')}</span>
                {otherStatusMsg && <span className="text-emerald-600 font-semibold">{otherStatusMsg}</span>}
            </div>
        </SettingsSection>}

        {/* 扩展连接：实时感知（天气、热点等真实世界信息）和 MCP（外部工具服务器）都是把外部信息接进对话，合在一张卡片里用页签切换 */}
        {(!entry || section === 'extensions') && <SettingsSection
            title={tx('扩展连接')} displayTitle={t('auto_fdc77aa5')}
            icon={
                <div className="p-2 bg-violet-100/50 rounded-xl text-violet-600">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 21a9.004 9.004 0 0 0 8.716-6.747M12 21a9.004 9.004 0 0 1-8.716-6.747M12 21c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3m0 18c-2.485 0-4.5-4.03-4.5-9S9.515 3 12 3m0 0a8.997 8.997 0 0 1 7.843 4.582M12 3a8.997 8.997 0 0 0-7.843 4.582m15.686 0A11.953 11.953 0 0 1 12 10.5c-2.998 0-5.74-1.1-7.843-2.918m15.686 0A8.959 8.959 0 0 1 21 12c0 .778-.099 1.533-.284 2.253m0 0A17.919 17.919 0 0 1 12 16.5c-3.162 0-6.133-.815-8.716-2.247m0 0A9.015 9.015 0 0 1 3 12c0-1.605.42-3.113 1.157-4.418" />
                    </svg>
                </div>
            }
        >
            <SettingsTabs prefix="settings-extension" label={t('auto_fdc77aa5')} selected={extensionTab} onSelect={setExtensionTab}
                tabs={[{ id: 'realtime', label: tx('实时感知') }, { id: 'mcp', label: 'MCP' }]}>
            {extensionTab === 'realtime' ? <>
            <p className="text-xs text-slate-500 mb-3 leading-relaxed">{t('auto_03fc544c')}</p>

            {/* 图标和实时感知页里各项的线性图标保持一致；开启态统一用主题色 */}
            <div className={`grid ${packageHas('xiaohongshu') ? 'grid-cols-5' : 'grid-cols-4'} gap-2 text-center`}>
                {([
                    { label: '天气', on: realtimeConfig.weatherEnabled, Icon: Sun },
                    { label: tx('新闻'), on: realtimeConfig.newsEnabled, Icon: Newspaper },
                    { label: 'Notion', on: realtimeConfig.notionEnabled, Icon: NotePencil },
                    { label: tx('飞书'), on: realtimeConfig.feishuEnabled, Icon: Notebook },
                    ...(packageHas('xiaohongshu') ? [{ label: '小红书', on: realtimeConfig.xhsEnabled, Icon: Book }] : []),
                ]).map(({ label, on, Icon }) => (
                    <div key={label} className={`py-3 rounded-xl text-xs font-bold ${on ? 'bg-primary/10 text-primary' : 'bg-slate-50 text-slate-400'}`}>
                        <Icon size={20} weight={on ? 'fill' : 'regular'} className="mx-auto mb-1" />
                        {label}
                    </div>
                ))}
            </div>
            <button onClick={() => { trackEvent('打开实时感知配置'); setRtUserLocationPage('location'); setShowRealtimeModal(true); }} className="mt-4 w-full py-3 bg-primary text-white rounded-xl text-xs font-bold active:scale-95 transition-transform">{t('auto_a7effcf0')}</button>
            </> : <>
            <p className="text-xs text-slate-500 leading-relaxed">{t('auto_b22df0d8')}</p>
            <p className="text-[10px] text-slate-400 mt-2 leading-relaxed border-l-2 border-slate-200 pl-2">{t('auto_cdd82e7a')}</p>
            {(() => {
                const list = loadMcpServers();
                if (!list.length) return null;
                const on = list.filter(s => s.enabled && s.tools?.length);
                const toolCount = on.reduce((n, s) => n + (s.tools?.length || 0), 0);
                return (
                    <p className="text-[10px] text-slate-400 mt-2">{tx('已配置 {length} 个服务器 · {length2} 个启用中', { length: list.length, length2: on.length })}{toolCount ? t('auto_386b6c7a').split('{toolCount}').join(String(toolCount)) : ''}
                    </p>
                );
            })()}
            <div className="mt-4 flex gap-2">
                <button
                    onClick={() => { trackEvent('打开「MCP 是什么」说明弹窗'); setShowMcpHelp(true); }}
                    className="flex-1 py-3 rounded-xl bg-slate-100 text-xs font-bold text-slate-600 active:scale-95 transition-transform"
                >{t('auto_746fa507')}</button>
                <button onClick={() => { trackEvent('打开MCP工具服务器配置'); setShowMcpModal(true); }} className="flex-1 py-3 bg-primary text-white rounded-xl text-xs font-bold active:scale-95 transition-transform">{t('auto_21556c07')}</button>
            </div>
            </>}
            </SettingsTabs>
        </SettingsSection>}

        {!floating && <>
        <button type="button" className="amsg-settings-entry" onClick={() => openUsage('设置')}>
            <span className="amsg-entry-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M10.5 6a7.5 7.5 0 1 0 7.5 7.5h-7.5V6Z" /><path strokeLinecap="round" strokeLinejoin="round" d="M13.5 10.5H21A7.5 7.5 0 0 0 13.5 3v7.5Z" /></svg></span>
            <span className="min-w-0 flex-1 text-left text-sm font-semibold text-slate-600 tracking-wider">{t('auto_1521ee3a')}</span>
            <svg className="amsg-entry-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="m9 6 6 6-6 6" /></svg>
        </button>

        <ActiveMsgSettingsEntry onOpen={openAmsgPage} connected={Boolean(amsgGlobalConfig?.initializedAt && amsgGlobalConfig.workerUrl?.trim())} enabled={amsgGlobalConfig?.workerUrl?.trim() ? isAmsg2GloballyEnabled(amsgGlobalConfig) : undefined} cronPaused={amsgCloudCronPaused} toggling={amsgGlobalToggling} onToggle={next => void handleToggleAmsg2Global(next)} />

        {/* 自定义网络代理 — 刻意低调的高级入口。默认折叠，不主动指引基本发现不了。
            普通用户无需配置：默认走作者部署的公共 Worker，所有功能开箱即用。 */}
        {!showProxyConfig ? (
            <button
                onClick={() => setShowProxyConfig(true)}
                className="w-full text-center text-[10px] text-slate-300 hover:text-slate-400 py-1 transition-colors"
            >{t('auto_05126bb2')}</button>
        ) : (
            <section ref={proxyConfigSectionRef} className="scroll-mt-4 bg-white/60 rounded-2xl p-4 border border-slate-100">
                <div className="flex items-center justify-between mb-2">
                    <h2 className="text-xs font-semibold text-slate-500">{t('auto_2ed21beb')}</h2>
                    <button onClick={() => { setShowProxyConfig(false); setProxyWorkerInput(getProxyWorkerUrl()); }} className="text-[10px] text-slate-400">{t('auto_5d581564')}</button>
                </div>

                <div className="text-[10px] text-slate-500 bg-slate-50 border border-slate-100 rounded-lg px-2.5 py-2 mb-3 leading-relaxed">
                    <b>{t('auto_e261ce2f')}</b>{t('auto_9c163e1d')}{' '}<b>worker/index.js</b>{t('auto_44e66068')}</div>

                <div className="mb-3 rounded-xl border border-sky-100 bg-sky-50/80 px-3 py-2.5 text-[10px] leading-relaxed text-sky-900">
                    <p className="mb-1.5 font-bold">{t('auto_5f2b08a1')}</p>
                    <ol className="space-y-1">
                        <li><b>1.</b> 在 Cloudflare 控制台进入 Workers &amp; Pages，新建一个 Worker。</li>
                        <li><b>2.</b>{' '}{t('auto_fd30c426')}{' '}<a href={PROXY_WORKER_SOURCE_URL} target="_blank" rel="noreferrer" className="font-bold underline underline-offset-2">{t('auto_50472e05')}</a>{t('auto_bb1a809d')}</li>
                        <li><b>3.</b>{' '}{t('auto_4f8e7ee1')}{' '}<b>https://xxx.workers.dev</b>{' '}{t('auto_3c91aa3e')}</li>
                    </ol>
                </div>

                <ApiInput
                    type="text"
                    value={proxyWorkerInput}
                    onChange={(e) => setProxyWorkerInput(e.target.value)}
                    placeholder={DEFAULT_PROXY_WORKER}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-200 mb-2"
                />

                <div className="grid grid-cols-2 gap-2">
                    <button onClick={handleResetProxyWorker} className="py-2 bg-slate-100 rounded-xl text-[11px] font-bold text-slate-500 active:scale-95 transition-transform">{t('auto_a191935b')}</button>
                    <button onClick={handleSaveProxyWorker} className="py-2 bg-primary rounded-xl text-[11px] font-bold text-white active:scale-95 transition-transform">{t('save')}</button>
                </div>

                <p className="text-[10px] text-slate-400 px-1 mt-2 leading-relaxed">{t('auto_8cc66f2e')}{' '}<b>{DEFAULT_PROXY_WORKER}</b>{tx('），不要带 /search、/webdav、/api 等路径。 联网搜索 / 备份代理 / Notion / 飞书 / 点单 / 网页抓取')}{packageHas('xiaohongshu') ? t('auto_b8cc551b') : ''}{' '}{tx('/ 音乐 都会切到这里填的 Worker。 （音乐播放器里还留了一个独立地址框，单独填了就以那个为准。）')}</p>
            </section>
        )}

        <SettingsSection
            title={tx('应用锁')} displayTitle={t('auto_cf421e9b')}
            icon={
                <div className="p-2 bg-slate-100/60 rounded-xl text-slate-500">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4"><path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 1 0-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 0 0 2.25-2.25v-6.75a2.25 2.25 0 0 0-2.25-2.25H6.75a2.25 2.25 0 0 0-2.25 2.25v6.75a2.25 2.25 0 0 0 2.25 2.25Z" /></svg>
                </div>
            }
        >
            <AppLockSettingsSection />
        </SettingsSection>

        {/* 连续使用提醒只在 iOS 安装包里有，见 docs/in-use-notices.md */}
        {IS_IOS_PACKAGE && <SettingsSection
            title={tx('使用提醒')} displayTitle={t('auto_e52c26f5')}
            icon={
                <div className="p-2 bg-slate-100/60 rounded-xl text-slate-500">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4"><path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" /></svg>
                </div>
            }
        >
            <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                    <span className="text-sm font-bold text-slate-600">{t('auto_93107a7d')}</span>
                    <p className="text-xs text-slate-500 leading-relaxed mt-1">{t('auto_535e5d76')}</p>
                </div>
                <Switch aria-label={t('auto_93107a7d')} checked={usageReminderOn} onChange={next => {
                    setUsageReminderOn(next);
                    setUsageReminderEnabled(next);
                }} />
            </div>
        </SettingsSection>}

        {/* ───────── 使用统计 ─────────
            只在配了统计环境变量的构建里显示。自部署实例本来就一个统计请求都不发，
            给个关不掉也没东西可关的开关只会更让人犯嘀咕。 */}
        {isAnalyticsConfigured() && (
        <SettingsSection
            title={tx('使用统计')} displayTitle={t('auto_65a834ad')}
            icon={
                <div className="p-2 bg-slate-100/60 rounded-xl text-slate-500">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 0 1 3 19.875v-6.75ZM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 0 1-1.125-1.125V8.625ZM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 0 1-1.125-1.125V4.125Z" />
                    </svg>
                </div>
            }
        >
            <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-bold text-slate-600">{t('auto_a6a6d86b')}</span>
                    <Switch aria-label={t('auto_a6a6d86b')} checked={analyticsEnabled} onChange={next => {
                        setAnalyticsEnabledState(next);
                        setAnalyticsEnabled(next);
                    }} />
                </div>
                <p className="text-xs text-slate-500 leading-relaxed">{t('auto_090e719b')}</p>
                <p className="text-xs text-slate-500 leading-relaxed">{t('auto_2c8f5d92')}</p>
                <p className="text-[10px] text-slate-400 leading-relaxed">{tx('开了 Do Not Track 的话，不用动这个开关也会自动跳过。 关掉之后当场就不再发，下次启动起也不会再连统计服务器。想自己核实的话，用网页版按 F12 打开 Network 面板， 每一个请求装了什么都在')}{IS_IOS_PACKAGE ? t('auto_9292824e') : t('auto_d891a8d6')}{tx('；安装包发的是同一套事件。')}</p>
            </div>
        </SettingsSection>
        )}

        <SettingsSection
            title={tx('关于')} displayTitle={t('auto_bed172ef')}
            icon={
                <div className="p-2 bg-slate-100/60 rounded-xl text-slate-500">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4"><path strokeLinecap="round" strokeLinejoin="round" d="m11.25 11.25.041-.02a.75.75 0 0 1 1.063.852l-.708 2.836a.75.75 0 0 0 1.063.853l.041-.021M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-3.75h.008v.008H12V8.25Z" /></svg>
                </div>
            }
        >
            <LegalAboutLinks />
            {IS_IOS_PACKAGE && <DevDebugAboutRow />}
        </SettingsSection>

        {/* 打赏入口放在设置卡片之后，免得把应用锁、关于这些设置项隔开 */}
        {packageHas('tipping') && <SullySupportEntry ref={supportEntryRef} onOpen={() => { trackEvent('打开打赏 Sully', { 入口: '设置' }); setSupportLanding(undefined); setShowSupport(true); }} />}

        <VersionInfo />
        </>}

      </div>

      {showSupport && packageHas('tipping') && <React.Suspense fallback={
          <section className="sully-support support-page" aria-label={t('auto_9bde8f50')} onKeyDown={event => {
              if (event.key === 'Escape') { event.stopPropagation(); setShowSupport(false); }
          }}><div className="support-loading"><header className="support-header"><button autoFocus className="header-back" type="button" onClick={() => setShowSupport(false)} aria-label={t('auto_f3b15420')}><SupportIcon name="back" /></button><h1>{t('auto_9bde8f50')}</h1><span /></header><p role="status">{t('auto_649d1f3a')}</p></div></section>
      }><SullySupportPage key={supportLanding} initialReport={supportLanding === 'report'} initialPayment={supportLanding === 'payment'} characterGroups={characterGroups} characters={characters} userProfile={userProfile} onClose={() => setShowSupport(false)} /></React.Suspense>}

      {/* Cloud Config Modal */}
      {/* 取消和保存放进弹窗底栏，替掉通用弹窗自带的「关闭」，避免两个退出入口叠在一起 */}
      <Modal isOpen={showCloudModal} title={t('auto_0db3636c')} onClose={() => setShowCloudModal(false)} footer={<>
          <button onClick={() => setShowCloudModal(false)} className="flex-1 py-3 bg-slate-100 rounded-2xl text-xs font-bold text-slate-600 active:scale-95 transition-transform">{t('cancel')}</button>
          <button onClick={handleSaveCloudConfig} disabled={!cbUrl || !cbUsername || !cbPassword} className="flex-1 py-3 bg-primary rounded-2xl text-xs font-bold text-white disabled:opacity-40 active:scale-95 transition-transform">{t('auto_817af187')}</button>
      </>}>
          <div className="space-y-4 p-1">
              <div className="bg-rose-50 border border-rose-200 rounded-xl p-3">
                  <p className="text-[10px] text-rose-700 leading-relaxed">
                      <b>{t('auto_f885a0b5')}</b><br/>{t('auto_13e2a11b')}<b>{t('auto_356884ae')}</b>{t('auto_8a6d1b89')}</p>
              </div>
              <div className="bg-sky-50 rounded-xl p-3">
                  <p className="text-[10px] text-sky-700 leading-relaxed">
                      <b>{t('auto_57dda545')}</b><br/>{t('auto_9e30025b')}{' '}<a href="https://infini-cloud.net/" target="_blank" rel="noopener noreferrer" className="text-primary underline font-bold">infini-cloud.net ↗</a>{t('auto_41c409db')}<br/>{t('auto_a2abcd71')}{' '}<b>My Page</b>{' '}{t('auto_01afcc45')}{' '}<b>Turn on Apps Connection</b><br/>{t('auto_ad7e3d0c')}{' '}<b>Apps</b>{' '}{t('auto_f99c9ebf')}{' '}<b>WebDAV URL</b> / <b>Connection ID</b> / <b>Apps Password</b><br/>{t('auto_8e3bb518')}{' '}<b>Connection ID</b>{t('auto_968fadee')}{' '}<b>Apps Password</b>
                  </p>
              </div>
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3">
                  <p className="text-[10px] text-amber-800 leading-relaxed">
                      <b>{t('auto_63f69664')}</b><br/>
                      <b>Apps Password</b>{' '}{t('auto_30160a21')}{' '}<b>Apps</b>{' '}{t('auto_7ae9f797')}{' '}<b>WebDAV URL</b>、<b>Connection ID</b> <b>{t('auto_e1dea690')}</b>{t('auto_ab2b4976')}<b>{t('auto_3f26eeab')}</b>{t('auto_cb1224b2')}</p>
              </div>
              <div>
                  <label className="text-[11px] text-slate-500 font-medium mb-1 block">{t('auto_f4b3d36f')}</label>
                  <ApiInput type="url" value={cbUrl} onChange={(e) => setCbUrl(e.target.value)} placeholder="https://xxx.infini-cloud.net/dav/" className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-xs text-slate-700 focus:border-primary focus:ring-1 focus:ring-primary/30 outline-none" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                  <div>
                      <label className="text-[11px] text-slate-500 font-medium mb-1 block">{t('auto_a1aaf352')}</label>
                      <ApiInput type="text" value={cbUsername} onChange={(e) => setCbUsername(e.target.value)} placeholder={t('auto_46e2e150')} className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-xs text-slate-700 focus:border-primary focus:ring-1 focus:ring-primary/30 outline-none" />
                  </div>
                  <div>
                      <label className="text-[11px] text-slate-500 font-medium mb-1 block">{t('auto_c839a8ff')}</label>
                      <ApiSecretInput value={cbPassword} onApply={next => setCbPassword(next)} placeholder={t('auto_acd17eba')} className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-xs text-slate-700 focus:border-primary focus:ring-1 focus:ring-primary/30 outline-none" />
                  </div>
              </div>
              <div>
                  <label className="text-[11px] text-slate-500 font-medium mb-1 block">{t('auto_fab30e86')}</label>
                  <ApiInput type="text" value={cbPath} onChange={(e) => setCbPath(e.target.value)} placeholder="/SullyBackup/" className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-xs text-slate-700 focus:border-primary focus:ring-1 focus:ring-primary/30 outline-none" />
              </div>
              <button onClick={handleTestCloudConnection} disabled={cloudTesting || !cbUrl || !cbUsername || !cbPassword} className="w-full py-2.5 bg-slate-100 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 disabled:opacity-40">
                  {cloudTesting ? t('auto_f43705cb') : t('auto_10b7d8ec')}
              </button>
              {cloudTestResult && (
                  <p className={`text-[11px] text-center font-medium ${cloudTestResult.startsWith('✓') ? 'text-green-600' : 'text-red-500'}`}>{cloudTestResult}</p>
              )}
              {cloudBackupConfig.enabled && (
                  <button onClick={() => { trackEvent('关闭云端备份', { provider: cloudBackupConfig.provider === 'github' ? 'github' : 'webdav' }); updateCloudBackupConfig({ enabled: false }); setShowCloudModal(false); addToast(t('auto_1128329d'), 'info'); }} className="w-full py-2 text-[11px] text-red-400 font-medium">{t('auto_e1dc2dc8')}</button>
              )}
          </div>
      </Modal>

      {/* GitHub Backup Modal — minimum-input flow: paste a token, we figure
          out owner via /user and auto-create a private 'sully-backup' repo. */}
      {/* 底栏只留一个「关闭」出口；已连接时旁边放断开 */}
      <Modal isOpen={showGithubModal} title={t('auto_6b9e0c3d')} onClose={() => setShowGithubModal(false)} footer={<>
          {cloudBackupConfig.enabled && cloudBackupConfig.provider === 'github' && (
              <button onClick={handleDisableCloud} className="flex-1 py-3 bg-red-50 text-red-500 rounded-2xl text-xs font-bold active:scale-95 transition-transform">{t('auto_f40fd05f')}</button>
          )}
          <button onClick={() => setShowGithubModal(false)} className="flex-1 py-3 bg-slate-100 rounded-2xl text-xs font-bold text-slate-600 active:scale-95 transition-transform">{t('auto_6c14bd7f')}</button>
      </>}>
          <div className="space-y-4 p-1">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
                  <p className="text-[11px] text-slate-700 leading-relaxed">
                      <b>{t('auto_17a2727d')}</b><br/>{t('auto_b1aa2701')}<br/>{t('auto_9352b200')}<br/>{t('auto_f3c6370c')}{' '}<b>{t('auto_424215d3')}</b>{' '}{t('auto_1e0521da')}{' '}<code className="bg-white px-1 rounded">{ghRepo || 'sully-backup'}</code>
                  </p>
                  <p className="text-[10px] text-slate-500 leading-relaxed border-t border-slate-200 pt-2">
                      <b>{t('auto_dfb76d93')}</b>{' '}{t('auto_ee12fca8')}<code className="mx-0.5 bg-white px-1 rounded">github.com</code>、
                      <code className="mx-0.5 bg-white px-1 rounded">api.github.com</code>、
                      <code className="mx-0.5 bg-white px-1 rounded">uploads.github.com</code>。
                      {IS_IOS_PACKAGE ? t('auto_9035ea4c') : t('auto_8833e7e1')}
                  </p>
              </div>

              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3">
                  <p className="text-[10px] text-amber-800 leading-relaxed">
                      <b>{t('auto_49ba9fbe')}</b><br/>{t('auto_b3ba7814')}{' '}<b>Expiration</b>{t('auto_faccf44a')}{' '}<b>{t('auto_c474a9c9')}</b>{t('auto_51000605')}<br/>{t('auto_d14820db')}<b>repo</b>{' '}{t('auto_3db1e004')}{' '}<b>Generate token</b>{' '}{t('auto_b3c80366')}</p>
              </div>

              <a
                  href="https://github.com/settings/tokens/new?scopes=repo&description=Sully%20%E5%A4%87%E4%BB%BD"
                  target="_blank" rel="noopener noreferrer"
                  onClick={() => trackEvent('跳去 GitHub 创建 Token')}
                  className="block w-full py-3 bg-slate-100 text-slate-600 rounded-xl text-xs font-bold text-center active:scale-95 transition-all"
              >{t('auto_897da5d0')}</a>

              <div>
                  <label className="text-[11px] text-slate-500 font-medium mb-1 block">② Personal Access Token</label>
                  <ApiSecretInput
                      value={ghToken}
                      onApply={next => setGhToken(next)}
                      placeholder="ghp_xxxxxxxxxxxxxxxxxxxx"
                      className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-xs text-slate-700 font-mono focus:border-slate-500 focus:ring-1 focus:ring-slate-300 outline-none"
                  />
                  <p className="text-[10px] text-slate-400 mt-1 leading-relaxed">{t('auto_7d981210')}</p>
              </div>

              <button
                  onClick={handleTestGithub}
                  disabled={ghTesting || !ghToken.trim()}
                  className="w-full py-3 bg-primary text-white rounded-xl text-xs font-bold shadow-sm active:scale-95 transition-all disabled:opacity-40"
              >
                  {ghTesting ? t('auto_498556ab') : t('auto_d6ab7cb6')}
              </button>
              {ghTestResult && (
                  <p className={`text-[11px] text-center font-medium ${ghTestResult.startsWith('✓') ? 'text-green-600' : 'text-red-500'}`}>
                      {ghTestResult}
                  </p>
              )}
              {ghTestResult.startsWith('✓') && cloudBackupConfig.githubOwner && (
                  <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 space-y-1.5">
                      <p className="text-[11px] text-emerald-800 font-medium">{t('auto_5aa1bbe9')}</p>
                      <a
                          href={`https://github.com/${cloudBackupConfig.githubOwner}/${cloudBackupConfig.githubRepo || 'sully-backup'}/releases`}
                          target="_blank" rel="noopener noreferrer"
                          className="block text-[10px] text-emerald-700 font-mono break-all underline hover:text-emerald-900"
                      >
                          github.com/{cloudBackupConfig.githubOwner}/{cloudBackupConfig.githubRepo || 'sully-backup'}/releases ↗
                      </a>
                      <p className="text-[10px] text-emerald-700 leading-relaxed">{t('auto_114af445')}</p>
                  </div>
              )}

              <button
                  onClick={() => { if (!ghShowAdvanced) trackEvent('展开 GitHub 高级选项'); setGhShowAdvanced(v => !v); }}
                  className="w-full text-[10px] text-slate-400 underline-offset-2 hover:underline"
              >
                  {ghShowAdvanced ? t('auto_31f3e692') : t('auto_376300be')}
              </button>
              {ghShowAdvanced && (
                  <div className="space-y-3 bg-slate-50 rounded-xl p-3">
                      <div>
                          <label className="text-[11px] text-slate-500 font-medium mb-1 block">{t('auto_2de0247b')}</label>
                          <ApiInput
                              type="text"
                              value={ghRepo}
                              onChange={(e) => setGhRepo(e.target.value)}
                              placeholder="sully-backup"
                              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-700 font-mono focus:border-slate-500 outline-none"
                          />
                          <p className="text-[10px] text-slate-400 mt-1">{t('auto_12f98ebd')}</p>
                      </div>
                      <div className="flex items-center justify-between gap-3 text-[11px] text-slate-600">
                          <span>{t('auto_7a1489ba')}</span>
                          <Switch size="sm" aria-label={t('auto_ef01316f')} checked={ghUseProxy} onChange={next => handleGithubProxyToggle(next)} />
                      </div>
                      <p className="text-[10px] text-slate-500 leading-relaxed">
                          <b>{`当前线路：${IS_IOS_PACKAGE ? 'App' : '浏览器'} → ${ghUseProxy ? 'Cloudflare Worker → GitHub。' : 'GitHub 直连。'}`}</b>{tx('开关状态会立即保存，不必重新连接。系统梯子可能因')}{IS_IOS_PACKAGE ? t('auto_d6932885') : t('auto_b082fb0d')}{tx('而漏掉')}<code className="mx-0.5 bg-white px-1 rounded">uploads.github.com</code>{t('auto_17e8e616')}</p>
                      <p className="text-[10px] text-slate-400 leading-relaxed">{t('auto_0cc61780')}</p>
                  </div>
              )}

          </div>
      </Modal>

      {/* Cloud Restore Modal */}
      <Modal
          isOpen={ghRelayAsk}
          title={t('auto_a9d41fe0')}
          onClose={declineGithubRelay}
          footer={
              <div className="flex gap-2 w-full">
                  <button onClick={declineGithubRelay} className="flex-1 py-3 bg-slate-100 text-slate-600 font-bold rounded-2xl">{t('cancel')}</button>
                  <button onClick={acceptGithubRelay} className="flex-1 py-3 bg-primary text-white font-bold rounded-2xl">{t('auto_a94d5926')}</button>
              </div>
          }
      >
          <div className="space-y-3 text-sm text-slate-600 leading-relaxed">
              <p>{t('auto_0f887437')}</p>
              <p>{t('auto_b648e9ef')}</p>
              <p>{t('auto_b8d7d4c5')}</p>
              <p className="text-xs text-slate-400">{t('auto_54ecae10')}</p>
          </div>
      </Modal>

      <Modal isOpen={showCloudRestoreModal} title={t('auto_b75af5b1')} onClose={() => setShowCloudRestoreModal(false)}>
          <div className="space-y-2 p-1">
              {cloudBackupListState === 'loading' ? (
                  <div className="text-center py-8"><p className="text-[11px] text-slate-400">{t('auto_39d42832')}</p></div>
              ) : cloudBackupListState === 'error' ? (
                  <div className="text-center py-7 px-3 space-y-3">
                      <p className="text-[11px] text-red-500 leading-relaxed">{cloudBackupListError || t('auto_ab7f62d1')}</p>
                      <button onClick={handleOpenCloudRestore} className="px-4 py-2 rounded-xl bg-slate-800 text-white text-[11px] font-bold">{t('auto_5982c44c')}</button>
                  </div>
              ) : cloudBackupListState === 'ready' && cloudBackupFiles.length === 0 ? (
                  <div className="text-center py-8"><p className="text-[11px] text-slate-400">{t('auto_1059872b')}</p></div>
              ) : (
                  <>
                      <p className="text-[10px] text-slate-400 mb-2">{t('auto_3fcab6ca')}</p>
                      <div className="max-h-[50vh] overflow-y-auto space-y-2">
                          {cloudBackupFiles.map((file, i) => file.status === 'incomplete' ? (
                              <div key={file.href || i} className="w-full p-3 bg-amber-50/70 border border-amber-200 rounded-xl text-left">
                                  <div className="flex items-start justify-between gap-2">
                                      <p className="text-[11px] text-slate-700 font-medium truncate">{file.name}</p>
                                      <span className="shrink-0 px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 text-[9px] font-bold">{t('auto_4f692946')}</span>
                                  </div>
                                  <p className="text-[10px] text-amber-700 mt-1 leading-relaxed">{file.statusMessage || t('auto_ac822f56')}</p>
                                  <div className="flex items-center justify-between gap-3 mt-2">
                                      <span className="text-[10px] text-slate-400">{file.lastModified ? new Date(file.lastModified).toLocaleString('zh-CN') : t('auto_53695a85')}</span>
                                      {cloudBackupConfig.provider === 'github' && cloudBackupConfig.githubOwner && (
                                          <a
                                              href={`https://github.com/${cloudBackupConfig.githubOwner}/${cloudBackupConfig.githubRepo || 'sully-backup'}/releases`}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              className="text-[10px] text-amber-700 font-semibold hover:underline"
                                          >{t('auto_59f92c8c')}</a>
                                      )}
                                  </div>
                              </div>
                          ) : (
                              <button key={file.href || i} onClick={() => handleCloudRestore(file)} className="w-full p-3 bg-white border border-slate-200 rounded-xl text-left hover:bg-slate-50 transition-colors active:scale-[0.98]">
                                  <p className="text-[11px] text-slate-700 font-medium truncate">{file.name}</p>
                                  <div className="flex items-center gap-3 mt-1">
                                      <span className="text-[10px] text-slate-400">{file.lastModified ? new Date(file.lastModified).toLocaleString('zh-CN') : t('auto_53695a85')}</span>
                                      <span className="text-[10px] text-slate-400">{file.size > 0 ? `${(file.size / 1024 / 1024).toFixed(1)} MB` : ''}</span>
                                  </div>
                              </button>
                          ))}
                      </div>
                  </>
              )}
          </div>
      </Modal>

      {/* API 调用记录页面 */}

      {rescueOptions && <DatabaseRescue settings={{ options: rescueOptions, onClose: () => setRescueOptions(null) }} />}

      {/* 强制导出 Modal */}
      <Modal isOpen={showExportModal} title={t('auto_64d76af2')} onClose={() => { revokeDownloadUrl(); setShowExportModal(false); }} footer={
          <div className="flex gap-2 w-full">
               <button onClick={() => { revokeDownloadUrl(); setShowExportModal(false); }} className="flex-1 py-3 bg-slate-100 text-slate-600 font-bold rounded-2xl">{t('auto_6c14bd7f')}</button>
          </div>
      }>
          <div className="space-y-4 text-center py-4">
              <div className="w-16 h-16 bg-green-100 text-green-500 rounded-full flex items-center justify-center mx-auto mb-2">
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-8 h-8"><path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" /></svg>
              </div>
              <p className="text-sm font-bold text-slate-700">{t('auto_e0f6538c')}</p>
              <div className="text-left"><BackupMissingAssetsNotice items={exportMissingAssets} /></div>
              <p className="text-xs text-slate-500">{IS_IOS_PACKAGE ? t('auto_9e0370fa') : t('auto_bd8c7f61')}</p>
              {downloadUrl && <a href={downloadUrl} download={downloadFileName} onClick={() => recordManualBackupRef.current?.()} className="text-primary text-sm underline block py-2">{t('auto_0ca971a7')}</a>}
          </div>
      </Modal>

      {/* 使用情况：浮窗模式下也挂在这里，从「备份与恢复」的存储用量一行打开时盖住浮窗内容 */}
      <SettingsDetailPage isOpen={showUsage} title={t('auto_1521ee3a')} onClose={() => setShowUsage(false)}>
          <React.Suspense fallback={<UsageLoading text={tx('正在打开')} />}>
              <UsageStatsPage initialTab={usageTab} onManageFonts={manageFonts} />
          </React.Suspense>
      </SettingsDetailPage>

      {/* 实时感知全屏设置 */}
      <SettingsDetailPage className="realtime-design" sectionLabel={tx('实时感知')}
          isOpen={showRealtimeModal}
          title={primaryAwarenessPage ? t('auto_d90d34ce') : USER_LOCATION_PAGE_TITLES[rtUserLocationPage]}
          navigation={primaryAwarenessPage && <nav aria-label={t('auto_440559ae')} className="realtime-groups">
              {awarenessGroups.map(group => <button type="button" key={group.label} disabled={rtUserLocationBusy}
                  aria-current={group === awarenessGroup ? 'page' : undefined}
                  onClick={() => { if (group !== awarenessGroup) setRtUserLocationPage(group.pages[0]); }}>
                  {group.label}
              </button>)}
          </nav>}
          onClose={closeRealtimePage}
          footer={primaryAwarenessPage
              ? <button disabled={rtUserLocationBusy} onClick={handleSaveRealtimeConfig} className="w-full py-3 bg-primary text-white font-bold rounded-2xl disabled:opacity-40">{t('auto_817af187')}</button>
              : <button disabled={rtUserLocationBusy} onClick={() => { if (rtUserLocationPage === 'about' || handleSaveUserLocation()) setRtUserLocationPage(getUserLocationParentPage(rtUserLocationPage)); }} className="w-full py-3 bg-primary text-white font-bold rounded-2xl disabled:opacity-40">{rtUserLocationPage === 'about' ? t('auto_ae45c269') : t('auto_78b733b9')}</button>}
      >
          <div key={rtUserLocationPage} className={primaryAwarenessPage ? "h-full overflow-y-auto overscroll-contain" : ""}><div className={primaryAwarenessPage ? "amsg-detail-content space-y-5" : "space-y-5"}>
              {primaryAwarenessPage && <nav aria-label={awarenessGroup.label + '功能'} className="realtime-items">
                  {awarenessGroup.pages.map(id => <button key={id} type="button" disabled={rtUserLocationBusy}
                      aria-current={id === rtUserLocationPage ? 'page' : undefined}
                      onClick={() => setRtUserLocationPage(id)}>{id === 'location' ? t('auto_84476c81') : awarenessSections[id]}</button>)}
              </nav>}
              <div className="realtime-card space-y-3">
              {rtUserLocationPage === 'holidays' && <UserHolidaySettings value={rtUserHolidays} onChange={setRtUserHolidays} />}
              {!(rtUserLocationPage in awarenessSections) && <UserLocationSettings hideBack characters={characters} value={rtUserLocation} onChange={setRtUserLocation} onSave={handleSaveUserLocation} page={rtUserLocationPage} onNavigate={setRtUserLocationPage} onBusyChange={setRtUserLocationBusy} userName={userProfile.name} />}
              {rtUserLocationPage === 'weather' && <>
              {/* 天气配置 */}
              <div className="space-y-3">
                  <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                          <Sun size={20} weight="fill" />
                          <span className="text-sm font-bold text-slate-700">{t('auto_eefc1493')}</span>
                      </div>
                      <AwarenessSwitch aria-label={t('auto_0c02a7cf')} checked={rtWeatherEnabled} onChange={e => setRtWeatherEnabled(e.target.checked)} />
                  </div>
                  {rtWeatherEnabled && (
                      <div className="space-y-2">
                          <div>
                              <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">{t('auto_452cfc67')}</label>
                              <ApiSecretInput value={rtWeatherKey} onApply={next => setRtWeatherKey(next)} className="w-full bg-white/80 border border-slate-200 rounded-xl px-3 py-2 text-sm font-mono" placeholder={t('auto_ec3bb54b')} />
                          </div>
                          <div>
                              <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">{t('auto_1fbfcb3d')}</label>
                              <ApiInput type="text" value={rtWeatherCity} onChange={e => setRtWeatherCity(e.target.value)} className="w-full bg-white/80 border border-slate-200 rounded-xl px-3 py-2 text-sm" placeholder={t('auto_38fe2e6b')} />
                          </div>
                          <WeatherSourceSettings city={rtWeatherCity} apiKey={rtWeatherKey} value={rtWeatherFreeSource} onChange={setRtWeatherFreeSource}
                              onTestResult={ok => trackEvent('测试天气数据源连接', { result: ok ? 'ok' : 'failed' })} />
                          <CharacterWeatherCities characters={characters} value={rtWeatherCities} defaultCity={rtWeatherCity} onChange={setRtWeatherCities}/>
                      </div>
                  )}
              </div>

              </>}
              {rtUserLocationPage === 'news' && <>
              {/* 新闻配置 */}
              <div className="space-y-3">
                  <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                          <Newspaper size={20} weight="fill" />
                          <span className="text-sm font-bold text-slate-700">{t('auto_2ca78998')}</span>
                      </div>
                      <AwarenessSwitch aria-label={t('auto_ee6eeec2')} checked={rtNewsEnabled} onChange={e => setRtNewsEnabled(e.target.checked)} />
                  </div>
                  {rtNewsEnabled && (
                      <div className="space-y-2">
                          <p className="text-xs text-slate-400">{t('auto_0d895cc3')}</p>
                          <div className="flex flex-wrap gap-1.5">
                              {HOTNEWS_PLATFORM_OPTIONS.map(p => {
                                  const active = rtNewsPlatforms.includes(p.key);
                                  return (
                                      <button
                                          key={p.key}
                                          type="button"
                                          onClick={() => setRtNewsPlatforms(prev => prev.includes(p.key) ? prev.filter(k => k !== p.key) : [...prev, p.key])}
                                          className={`text-[11px] px-2.5 py-1 rounded-full font-bold transition-colors active:scale-95 ${active ? 'bg-primary text-white shadow-sm' : 'bg-white/80 text-slate-500 border border-slate-200'}`}
                                      >
                                          {p.label}
                                      </button>
                                  );
                              })}
                          </div>
                          {rtNewsPlatforms.length === 0 && (
                              <p className="text-[10px] text-rose-500/80">{t('auto_d41dfbbf')}</p>
                          )}
                          <div className="border-t border-slate-200/50 pt-2 mt-1">
                              <button type="button" aria-expanded={rtBraveOpen} onClick={() => setRtBraveOpen(open => !open)} className="w-full text-left text-[10px] font-bold text-slate-400 select-none flex items-center gap-1.5">
                                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" aria-hidden="true" className={`w-3 h-3 text-slate-300 shrink-0 transition-transform ${rtBraveOpen ? 'rotate-180' : ''}`}><path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" /></svg>{t('auto_79bc4f71')}{' '}<span className="text-rose-400">{t('auto_e9724569')}</span>）
                              </button>
                              {rtBraveOpen && <div className="mt-2 space-y-1.5">
                                  <p className="text-[10px] text-slate-400/90 leading-relaxed">{t('auto_7e53476d')}<b className="text-slate-500">{t('auto_2725d2f7')}</b>{t('auto_6fb29d69')}</p>
                                  <ApiSecretInput value={rtNewsApiKey} onApply={next => setRtNewsApiKey(next)} className="w-full bg-white/60 border border-slate-200 rounded-xl px-3 py-2 text-sm font-mono text-slate-500" placeholder={t('auto_08c4d088')} />
                                  <p className="text-[10px] text-slate-400/70">{t('auto_e2c44b2e')}</p>
                              </div>}
                          </div>
                      </div>
                  )}
              </div>

              {/* Firecrawl 网页读取：方舟计划默认隐藏，代码与降级能力保留。 */}
              {SHOW_FIRECRAWL_ARK_UI && (
              <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 min-w-0">
                          <PlugsConnected size={20} weight="fill" className="text-amber-600 shrink-0" />
                          <div className="min-w-0">
                              <span className="text-sm font-bold text-amber-800">{t('auto_8e40ec63')}</span>
                              <p className="text-[10px] text-amber-700/60">{t('auto_9740bc3a')}</p>
                          </div>
                      </div>
                      <a
                          href={FIRECRAWL_API_KEYS_URL}
                          target="_blank"
                          rel="noreferrer"
                          className="shrink-0 text-[10px] bg-white border border-amber-200 text-amber-700 px-2.5 py-1.5 rounded-full font-bold"
                      >{t('auto_1bbbf4d4')}</a>
                  </div>

                  <p className="text-[10px] text-amber-800/70 leading-relaxed">{t('auto_a66f0b27')}</p>

                  {!firecrawlKeyInput.trim() && (
                      <ol className="rounded-xl border border-amber-200/80 bg-white/70 px-3 py-2 text-[10px] text-amber-900/75 leading-relaxed space-y-1">
                          <li><b>1.</b>{' '}{t('auto_d133d600')}</li>
                          <li><b>2.</b>{' '}{t('auto_0e4f813c')}{' '}<b>fc-</b>{' '}{t('auto_72b07ff5')}</li>
                          <li><b>3.</b>{' '}{t('auto_482b5b0e')}</li>
                      </ol>
                  )}

                  <ApiSecretInput
                      value={firecrawlKeyInput}
                      onApply={next => {
                          setFirecrawlKeyInput(next);
                          setFirecrawlCheckResult(null);
                          setFirecrawlUsage(null);
                      }}
                      className="w-full bg-white/90 border border-amber-200 rounded-xl px-3 py-2 text-sm font-mono"
                      placeholder="fc-..."
                  />

                  <div className="grid grid-cols-2 gap-2">
                      <button
                          type="button"
                          onClick={handleClearFirecrawl}
                          disabled={firecrawlChecking || !firecrawlKeyInput}
                          className="py-2 bg-white/80 border border-amber-200 text-amber-700 text-xs font-bold rounded-xl disabled:opacity-40 active:scale-95 transition-transform"
                      >{t('auto_7b15e5e8')}</button>
                      <button
                          type="button"
                          onClick={() => void handleCheckFirecrawl()}
                          disabled={firecrawlChecking}
                          className="py-2 bg-amber-500 text-white text-xs font-bold rounded-xl disabled:opacity-50 active:scale-95 transition-transform"
                      >
                          {firecrawlChecking ? t('auto_5fc65af5') : t('auto_de052d1c')}
                      </button>
                  </div>

                  {firecrawlUsage && (
                      <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[10px] text-emerald-800 leading-relaxed">
                          <b>{tx('剩余 {p} / {p2} credits', { p: firecrawlUsage.remainingCredits.toLocaleString(), p2: firecrawlUsage.planCredits.toLocaleString() })}</b>
                          {firecrawlUsage.billingPeriodEnd && (
                              <span> · {new Date(firecrawlUsage.billingPeriodEnd).toLocaleDateString('zh-CN')}{' '}{tx('刷新')}</span>
                          )}
                      </div>
                  )}
                  {firecrawlCheckResult && !firecrawlUsage && (
                      <p className={`text-[10px] leading-relaxed ${firecrawlCheckResult.ok ? 'text-emerald-600' : 'text-rose-600'}`}>
                          {firecrawlCheckResult.ok ? '✓ ' : '✗ '}{firecrawlCheckResult.text}
                      </p>
                  )}

                  <p className="text-[9px] text-slate-400 leading-relaxed">{t('auto_8820338f')}</p>
              </div>
              )}

              </>}
              {rtUserLocationPage === 'notion' && <>
              {/* Notion 配置 */}
              <div className="space-y-3">
                  <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                          <NotePencil size={20} weight="fill" />
                          <span className="text-sm font-bold text-slate-700">{t('auto_ed52bdd6')}</span>
                      </div>
                      <AwarenessSwitch aria-label={t('auto_e1b08c0c')} checked={rtNotionEnabled} onChange={e => setRtNotionEnabled(e.target.checked)} />
                  </div>
                  {rtNotionEnabled && (
                      <div className="space-y-2">
                          <div>
                              <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Notion Integration Token</label>
                              <ApiSecretInput value={rtNotionKey} onApply={next => setRtNotionKey(next)} className="w-full bg-white/80 border border-slate-200 rounded-xl px-3 py-2 text-sm font-mono" placeholder={t('auto_6bad1d36')} />
                          </div>
                          <div>
                              <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Database ID</label>
                              <ApiInput type="text" value={rtNotionDbId} onChange={e => setRtNotionDbId(e.target.value)} className="w-full bg-white/80 border border-slate-200 rounded-xl px-3 py-2 text-sm font-mono" placeholder={t('auto_bcb2134e')} />
                          </div>
                          <button onClick={testNotionApi} className="w-full py-2 bg-slate-100 text-slate-600 text-xs font-bold rounded-xl active:scale-95 transition-transform">{t('auto_1e0825d1')}</button>
                          {renderRtTestStatus('notion')}
                          <div className="border-t border-slate-200/50 pt-2 mt-2">
                              <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">{t('auto_99438b21')}</label>
                              <ApiInput type="text" value={rtNotionNotesDbId} onChange={e => setRtNotionNotesDbId(e.target.value)} className="w-full bg-white/80 border border-slate-200 rounded-xl px-3 py-2 text-sm font-mono" placeholder={t('auto_297e5030')} />
                              <p className="text-[10px] text-slate-400 leading-relaxed mt-1">{t('auto_de6c875b')}</p>
                          </div>
                          <p className="text-[10px] text-slate-400 leading-relaxed">{t('auto_da4df8b6')}{' '}<a href="https://www.notion.so/my-integrations" target="_blank" className="underline">{t('auto_99e8205c')}</a>{' '}{t('auto_466045e8')}<br/>{t('auto_3580bb2d')}<br/>{t('auto_202049e8')}<br/>{t('auto_f986304c')}</p>
                      </div>
                  )}
              </div>

              </>}
              {rtUserLocationPage === 'feishu' && <>
              {/* 飞书配置 (中国区替代) */}
              <div className="space-y-3">
                  <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                          <Notebook size={20} weight="fill" />
                          <span className="text-sm font-bold text-slate-700">{t('auto_0b928e02')}</span>
                          <span className="text-[9px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded-full">{t('auto_5f40afd3')}</span>
                      </div>
                      <AwarenessSwitch aria-label={t('auto_917d5ba2')} checked={rtFeishuEnabled} onChange={e => setRtFeishuEnabled(e.target.checked)} />
                  </div>
                  {rtFeishuEnabled && (
                      <div className="space-y-2">
                          <p className="text-[10px] text-slate-400 leading-relaxed">{t('auto_9d6e6b4b')}</p>
                          <div>
                              <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">{t('auto_64977d3e')}</label>
                              <ApiInput type="text" value={rtFeishuAppId} onChange={e => setRtFeishuAppId(e.target.value)} className="w-full bg-white/80 border border-slate-200 rounded-xl px-3 py-2 text-sm font-mono" placeholder="cli_xxxxxxxx" />
                          </div>
                          <div>
                              <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">{t('auto_dac9ede3')}</label>
                              <ApiSecretInput value={rtFeishuAppSecret} onApply={next => setRtFeishuAppSecret(next)} className="w-full bg-white/80 border border-slate-200 rounded-xl px-3 py-2 text-sm font-mono" placeholder="xxxxxxxxxxxxxxxx" />
                          </div>
                          <div>
                              <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">{t('auto_846bfb35')}</label>
                              <ApiInput type="text" value={rtFeishuBaseId} onChange={e => setRtFeishuBaseId(e.target.value)} className="w-full bg-white/80 border border-slate-200 rounded-xl px-3 py-2 text-sm font-mono" placeholder={t('auto_f31dca97')} />
                          </div>
                          <div>
                              <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">{t('auto_623a1521')}</label>
                              <ApiInput type="text" value={rtFeishuTableId} onChange={e => setRtFeishuTableId(e.target.value)} className="w-full bg-white/80 border border-slate-200 rounded-xl px-3 py-2 text-sm font-mono" placeholder="tblxxxxxxxx" />
                          </div>
                           <button onClick={testFeishuApi} className="w-full py-2 bg-slate-100 text-slate-600 text-xs font-bold rounded-xl active:scale-95 transition-transform">{t('auto_3a719036')}</button>
                          {renderRtTestStatus('feishu')}
                           <p className="rounded-xl bg-amber-50 px-3 py-2 text-[10px] leading-relaxed text-amber-700">{t('auto_6c8a2148')}</p>
                           <p className="text-[10px] text-slate-400 leading-relaxed">{t('auto_da4df8b6')}{' '}<a href="https://open.feishu.cn/app" target="_blank" className="underline">{t('auto_a3094037')}</a>{' '}{t('auto_07a068bb')}<br/>{t('auto_5b4647d6')}<br/>{t('auto_11775bf6')}<br/>{t('auto_4c62c160')}<br/>{t('auto_609cd622')}<br/>{t('auto_667c7d3d')}</p>
                      </div>
                  )}
              </div>

              </>}
              {rtUserLocationPage === 'xhs' && <>
              {/* 小红书 Lite (云端) */}
              <div className="space-y-3">
                  <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                          <Book size={20} weight="fill" />
                          <span className="text-sm font-bold text-slate-700">{t('auto_e089e954')}</span>
                          <span className="text-[9px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded-full">{t('auto_62b46f24')}</span>
                      </div>
                      <AwarenessSwitch aria-label={t('auto_6b6092aa')} checked={rtXhsMcpEnabled && rtXhsMode === 'lite'} onChange={async e => {
                          if (e.target.checked) {
                              const ok = await requestConfirm({
                                  title: tx('启用小红书 Lite 风险提示'),
                                  message: XHS_RISK_TEXT,
                                  confirmText: tx('确认开启'),
                                  variant: 'warning',
                              });
                              if (!ok) return;
                              setRtXhsMcpEnabled(true); setRtXhsEnabled(true); setRtXhsMode('lite');
                          } else {
                              setRtXhsMcpEnabled(false); setRtXhsEnabled(false);
                          }
                      }} />
                  </div>
                  {rtXhsMcpEnabled && rtXhsMode === 'lite' && (
                      <div className="space-y-2">
                          <p className="text-[10px] text-slate-400 leading-relaxed">{t('auto_ca7a9bfa')}</p>
                          <p className="text-[10px] text-amber-700 leading-relaxed bg-amber-50 border border-amber-200 rounded-lg px-2 py-1.5">{XHS_RISK_TEXT}</p>
                          <div>
                              <div className="flex items-center justify-between mb-1">
                                  <label className="text-[10px] font-bold text-slate-400 uppercase block">{t('auto_3ffac144')}</label>
                                  {rtXhsCookie.trim() && showRtXhsCookie ? (
                                      <button type="button" onClick={() => setShowRtXhsCookie(false)} className="text-[10px] font-medium text-primary">{t('auto_bb0e7e01')}</button>
                                  ) : null}
                              </div>
                              {rtXhsCookie.trim() && !showRtXhsCookie ? (
                                  <div className="w-full bg-white/80 border border-slate-200 rounded-xl px-3 py-2 text-[11px] text-slate-500 flex items-center justify-between">
                                      <span>{tx('已填写（{length} 字符，已隐藏防截屏泄露）', { length: rtXhsCookie.trim().length })}</span>
                                      <button type="button" onClick={() => setShowRtXhsCookie(true)} className="text-[10px] font-bold text-primary shrink-0 ml-2">{t('auto_f3fe98bb')}</button>
                                  </div>
                              ) : (
                                  <ApiTextarea
                                      value={rtXhsCookie}
                                      onFocus={() => setShowRtXhsCookie(true)}
                                      onChange={e => {
                                          const next = e.target.value;
                                          setRtXhsCookie(next);
                                          setRtXhsPlatform(undefined);
                                          setShowRtXhsCookie(Boolean(next.trim()));
                                      }}
                                      rows={2}
                                      className="w-full bg-white/80 border border-slate-200 rounded-xl px-3 py-2 text-[10px] font-mono resize-y"
                                      placeholder={t('auto_c2b8a049')}
                                  />
                              )}
                          </div>
                          <button onClick={testXhsMcp} className="w-full py-2 bg-slate-100 text-slate-600 text-xs font-bold rounded-xl active:scale-95 transition-transform">{t('auto_10b7d8ec')}</button>
                          {renderRtTestStatus('xhs-lite')}
                          <div className="grid grid-cols-2 gap-2">
                              <div>
                                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">{t('auto_d7c08699')}</label>
                                  <ApiInput value={rtXhsNickname} onChange={e => setRtXhsNickname(e.target.value)} className="w-full bg-white/80 border border-slate-200 rounded-xl px-3 py-2 text-[11px]" placeholder={t('auto_3ac138fb')} />
                              </div>
                              <div>
                                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">{t('auto_ee772093')}</label>
                                  <ApiInput value={rtXhsUserId} onChange={e => setRtXhsUserId(e.target.value)} className="w-full bg-white/80 border border-slate-200 rounded-xl px-3 py-2 text-[11px] font-mono" placeholder={t('auto_837bcf12')} />
                              </div>
                          </div>
                          <div>
                              <button type="button" onClick={() => { if (!rtXhsGuideOpen) trackEvent('展开获取 cookie 教程'); setRtXhsGuideOpen(v => !v); }} className="text-[11px] font-bold text-primary underline">{tx('📖 点击获取 cookie 教程')}{' '}{rtXhsGuideOpen ? '▲' : '▼'}</button>
                              {rtXhsGuideOpen && (
                                  <div className="mt-1 bg-white/70 rounded-lg p-2 space-y-1.5">
                                      <pre className="text-[10px] text-slate-600 whitespace-pre-wrap font-sans leading-relaxed">{XHS_COOKIE_GUIDE}</pre>
                                      <button type="button" onClick={async () => { try { await navigator.clipboard.writeText(XHS_COOKIE_GUIDE); trackEvent('复制 cookie 教程文本', { result: 'copied' }); addToast(t('auto_5899cb99'), 'success'); } catch { trackEvent('复制 cookie 教程文本', { result: 'clipboard-failed' }); addToast(t('auto_b2fdb9d4'), 'error'); } }} className="w-full py-1.5 bg-slate-100 text-slate-600 text-[11px] font-bold rounded-lg active:scale-95 transition-transform">{t('auto_5b53f55b')}</button>
                                  </div>
                              )}
                          </div>
                          <p className="text-[10px] text-slate-400 leading-relaxed bg-slate-100/60 rounded-lg px-2 py-1.5">{t('auto_68821190')}</p>
                      </div>
                  )}
              </div>
              <div className="space-y-3 border-t border-slate-200 pt-3 text-slate-600">
                  <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                          <Book size={20} weight="fill" />
                          <span className="text-sm font-bold text-slate-700">{t('auto_77e15d4b')}</span>
                      </div>
                      <AwarenessSwitch aria-label={t('auto_ea8d64a3')} checked={rtXhsMcpEnabled && rtXhsMode === 'local'} onChange={e => { if (e.target.checked) { setRtXhsMcpEnabled(true); setRtXhsEnabled(true); setRtXhsMode('local'); } else { setRtXhsMcpEnabled(false); setRtXhsEnabled(false); } }} />
                  </div>
                  {rtXhsMcpEnabled && rtXhsMode === 'local' && (
                      <div className="space-y-2">
                          <p className="text-[10px] text-slate-500 leading-relaxed">{t('auto_8563787b')}</p>
                          <div>
                              <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">{t('auto_0a088157')}</label>
                              <ApiInput value={rtXhsLocalUrl} onChange={e => setRtXhsLocalUrl(e.target.value)} className="w-full bg-white/80 border border-slate-200 rounded-xl px-3 py-2 text-[11px] font-mono" placeholder="http://localhost:18060/mcp" />
                          </div>
                          <button onClick={testXhsMcp} className="w-full py-2 bg-slate-100 text-slate-600 text-xs font-bold rounded-xl active:scale-95 transition-transform">{t('auto_10b7d8ec')}</button>
                          {renderRtTestStatus('xhs-local')}
                          <div className="grid grid-cols-2 gap-2">
                              <div>
                                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">{t('auto_d7c08699')}</label>
                                  <ApiInput value={rtXhsNickname} onChange={e => setRtXhsNickname(e.target.value)} className="w-full bg-white/80 border border-slate-200 rounded-xl px-3 py-2 text-[11px]" placeholder={t('auto_85f1f8df')} />
                              </div>
                              <div>
                                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">{t('auto_ee772093')}</label>
                                  <ApiInput value={rtXhsUserId} onChange={e => setRtXhsUserId(e.target.value)} className="w-full bg-white/80 border border-slate-200 rounded-xl px-3 py-2 text-[11px] font-mono" placeholder={t('auto_011200d1')} />
                              </div>
                          </div>
                          <p className="text-[10px] text-slate-500 leading-relaxed">
                              <b>{t('auto_be04367a')}</b>{' '}{t('auto_0f81b2e1')}<br/>
                              <b>{t('auto_0b40c718')}</b>{' '}{t('auto_976650f7')}<br/>{t('auto_3f908751')}</p>
                      </div>
                  )}
              </div>
              </>}
              {rtUserLocationPage === 'orders' && <>
              {/* 麦当劳 MCP */}
              <div className="space-y-3">
                  <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                          <ForkKnife size={20} weight="fill" />
                          <span className="text-sm font-bold text-slate-700">{t('auto_60f121a8')}</span>
                          <span className="text-[9px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded-full">{t('auto_71e19931')}</span>
                      </div>
                      <AwarenessSwitch aria-label={t('auto_3af08a25')} checked={mcdEnabled} onChange={e => handleMcdEnabledChange(e.target.checked)} />
                  </div>
                  {mcdEnabled && (
                      <div className="space-y-2">
                          <p className="text-[10px] text-slate-400 leading-relaxed">{t('auto_258831d2')}</p>
                          <div>
                              <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">{t('auto_c7bf56d2')}</label>
                              <ApiSecretInput value={mcdToken} onApply={next => handleMcdTokenChange(next)} className="w-full bg-white/80 border border-slate-200 rounded-xl px-3 py-2 text-sm font-mono" placeholder={t('auto_f5640368')} />
                          </div>
                          <button onClick={testMcdApi} disabled={mcdTesting} className="w-full py-2 bg-slate-100 text-slate-600 text-xs font-bold rounded-xl active:scale-95 transition-transform disabled:opacity-60">
                              {mcdTesting ? t('auto_49562bf1') : t('auto_10b7d8ec')}
                          </button>
                          {mcdTestStatus && (
                              <div className={`p-2 rounded-lg text-[11px] whitespace-pre-line leading-relaxed ${mcdTestStatus.startsWith('✅') ? 'bg-emerald-50 text-emerald-700' : mcdTestStatus.startsWith('❌') ? 'bg-red-50 text-red-600' : 'bg-slate-50 text-slate-600'}`}>
                                  {mcdTestStatus}
                              </div>
                          )}
                          <p className="text-[10px] text-slate-400 leading-relaxed">{t('auto_7be8ab4b')}{' '}<a href="https://open.mcd.cn/mcp" target="_blank" className="underline">open.mcd.cn/mcp</a>{' '}{t('auto_5500fbe1')}<br/>{t('auto_1fcf7724')}<br/>{t('auto_c61befc2')}<br/>{t('auto_8e98300b')}</p>
                      </div>
                  )}
              </div>

              <hr className="border-slate-200" />
              {/* 瑞幸 MCP */}
              <div className="space-y-3">
                  <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                          <Coffee size={20} weight="fill" />
                          <span className="text-sm font-bold text-slate-700">{t('auto_2fd6224f')}</span>
                          <span className="text-[9px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded-full">{t('auto_71e19931')}</span>
                      </div>
                      <AwarenessSwitch aria-label={t('auto_87f4d3c6')} checked={luckinEnabled} onChange={e => handleLuckinEnabledChange(e.target.checked)} />
                  </div>
                  {luckinEnabled && (
                      <div className="space-y-2">
                          <p className="text-[10px] text-slate-400 leading-relaxed">{t('auto_c48036bb')}</p>
                          <div>
                              <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">{t('auto_c7bf56d2')}</label>
                              <ApiSecretInput value={luckinToken} onApply={next => handleLuckinTokenChange(next)} className="w-full bg-white/80 border border-slate-200 rounded-xl px-3 py-2 text-sm font-mono" placeholder={t('auto_fe8cf64a')} />
                          </div>
                          <button onClick={testLuckinApi} disabled={luckinTesting} className="w-full py-2 bg-slate-100 text-slate-600 text-xs font-bold rounded-xl active:scale-95 transition-transform disabled:opacity-60">
                              {luckinTesting ? t('auto_49562bf1') : t('auto_10b7d8ec')}
                          </button>
                          {luckinTestStatus && (
                              <div className={`p-2 rounded-lg text-[11px] whitespace-pre-line leading-relaxed ${luckinTestStatus.startsWith('✅') ? 'bg-emerald-50 text-emerald-700' : luckinTestStatus.startsWith('❌') ? 'bg-red-50 text-red-600' : 'bg-slate-50 text-slate-600'}`}>
                                  {luckinTestStatus}
                              </div>
                          )}
                          <p className="text-[10px] text-slate-400 leading-relaxed">{t('auto_7be8ab4b')}{' '}<a href="https://open.lkcoffee.com" target="_blank" className="underline">open.lkcoffee.com</a>{' '}{t('auto_53493825')}<br/>{t('auto_1fcf7724')}<br/>{t('auto_c61befc2')}<br/>{t('auto_cbdee36f')}</p>
                      </div>
                  )}
              </div>
              </>}
              </div>
          </div></div>
      </SettingsDetailPage>

      {/* 通用 MCP 管理（从实时感知里独立出来） */}
      <Modal isOpen={showMcpModal} title="MCP" onClose={() => { setShowMcpModal(false); flushMcpToolConfigSync(); }}>
          <div className="space-y-4">
              <McpConnectionConsole addToast={addToast} onMcpConfigChanged={() => {
                  // MCP 配置变更只需重传 tool_config：提示词块与 tools 数组由 worker 在 fire 时
                  // 从 tool_config 现场生成（见 mcpFireCore），不经过 fire_pack，没有陈旧问题，
                  // 所以不用像实时感知那样连提示词一起刷（syncAmsgToolConfigAndPrompts）。
                  // 这一份尤其不能传丢：删掉的服务器要是没同步上去，worker 半夜还会带着
                  // 旧 token 去直连它。重试和底账由 syncAmsgToolConfig 负责。
                  scheduleMcpToolConfigSync(() => syncAmsgToolConfig(realtimeConfig));
              }} />
          </div>
      </Modal>

      {/* MCP 帮助 Modal —— 面向完全不懂 MCP 的用户，讲清用途与部署方式 */}
      <Modal isOpen={showMcpHelp} title={t('auto_746fa507')} onClose={() => setShowMcpHelp(false)}>
          <div className="space-y-3 text-xs text-slate-600 leading-relaxed">
              <div className="bg-violet-50/60 rounded-xl p-3 space-y-1.5">
                  <p className="font-bold text-violet-700">{t('auto_0a46435d')}</p>
                  <p>{t('auto_d4771f1c')}</p>
              </div>
              <div className="bg-sky-50/60 rounded-xl p-3 space-y-1.5">
                  <p className="font-bold text-sky-700">{t('auto_8c17bb39')}</p>
                  <p>{t('auto_0f933bd1')}</p>
                  <p>
                      ☁️ <b>{t('auto_75d94e10')}</b>{t('auto_55996c4c')}<br/>
                      🖥️ <b>{t('auto_9849de71')}</b>{t('auto_0da0ffd7')}{' '}<code className="bg-white/80 px-1 rounded">{t('auto_23cdcc80')}</code>{t('auto_2baf3daa')}<br/>
                      🚀 <b>{t('auto_898cc8ba')}</b>{t('auto_60cdb16d')}</p>
              </div>
              <div className="bg-amber-50/60 rounded-xl p-3 space-y-1.5">
                  <p className="font-bold text-amber-700">{t('auto_2c7a5e13')}</p>
                  <p>{t('auto_e2e180ff')}</p>
              </div>
              <div className="space-y-2">
                  <a
                      href={MCP_USER_GUIDE_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => trackEvent('跳转 MCP 完整教程')}
                      className="block w-full py-2.5 bg-primary text-white text-center text-xs font-bold rounded-xl active:scale-95 transition-transform"
                  >{t('auto_43dd4cd0')}</a>
                  <button
                      type="button"
                      onClick={async () => {
                          const text = `请阅读这份教程，然后一步一步教我把 MCP 工具服务器接入 SullyOS·糯米机。先问清楚我想接什么工具、准备部署在哪（云端/本地电脑/本地+内网穿透），再给对应路线的步骤：\n${MCP_USER_GUIDE_URL}`;
                          try { await navigator.clipboard.writeText(text); trackEvent('复制 MCP 部署指引给 AI', { result: 'copied' }); addToast(t('auto_9e8c7283'), 'success'); }
                          catch { trackEvent('复制 MCP 部署指引给 AI', { result: 'clipboard-failed' }); addToast(t('auto_ddb0441a'), 'error'); }
                      }}
                      className="w-full py-2.5 bg-slate-100 text-slate-600 text-xs font-bold rounded-xl active:scale-95 transition-transform"
                  >{t('auto_d9bff42c')}</button>
                  <p className="text-[10px] text-slate-400 text-center">{t('auto_8b730968')}</p>
              </div>
          </div>
      </Modal>

      {/* 确认重置 Modal */}
      <Modal
          isOpen={showResetConfirm}
          title={t('auto_2c5487aa')}
          onClose={() => setShowResetConfirm(false)}
          footer={
              <div className="flex gap-2 w-full">
                  <button onClick={() => setShowResetConfirm(false)} disabled={resetting} className="flex-1 py-3 bg-slate-100 text-slate-600 font-bold rounded-2xl disabled:opacity-50">{t('cancel')}</button>
                  <button onClick={confirmReset} disabled={resetting} className="flex-1 py-3 bg-red-500 text-white font-bold rounded-2xl shadow-lg shadow-red-200 disabled:opacity-60">{resetting ? t('auto_2dfd473d') : t('auto_1509e9b5')}</button>
              </div>
          }
      >
          <div className="flex flex-col items-center gap-3 py-2">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-12 h-12 text-red-500"><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z" /></svg>
              <p className="text-center text-sm text-slate-600 font-medium">{t('auto_ce90ea98')}<span className="text-red-500 font-bold">{t('auto_e7de9ad3')}</span>{t('auto_fb493d6f')}</p>
              <p className="text-center text-xs text-slate-400">{t('auto_1330b840')}</p>
          </div>
      </Modal>

      {/* 云端没清干净：本地还一个字节都没动，让用户决定 */}
      <Modal
          isOpen={!!resetCloudFailure}
          title={t('auto_5b930f4c')}
          onClose={() => setResetCloudFailure(null)}
          footer={
              <div className="flex gap-2 w-full">
                  <button onClick={() => setResetCloudFailure(null)} disabled={resetting} className="flex-1 py-3 bg-slate-100 text-slate-600 font-bold rounded-2xl disabled:opacity-50">{t('auto_c124bd75')}</button>
                  <button onClick={confirmResetAnyway} disabled={resetting} className="flex-1 py-3 bg-red-500 text-white font-bold rounded-2xl shadow-lg shadow-red-200 disabled:opacity-60">{resetting ? t('auto_2dfd473d') : t('auto_4b3ceea2')}</button>
              </div>
          }
      >
          <div className="flex flex-col gap-3 py-2 text-sm text-slate-600">
              <p>{tx('{detail}。本地数据一个字节都还没动，你可以检查一下网络和 Worker 连接再试一次。', { detail: resetCloudFailure?.detail })}</p>
              <p className="text-xs text-slate-400 break-all">{tx('Worker 地址：{workerUrl}', { workerUrl: resetCloudFailure?.workerUrl })}</p>
              <p className="text-xs text-rose-500">{t('auto_3ec3e72e')}</p>
          </div>
      </Modal>

      {amsgPage && <ActiveMsgSettingsPages
        initialPage={amsgPage}
        onClose={() => { setAmsgPage(null); if (entry === 'amsg2') floating?.close(); }}
        onRestoreBackup={() => {
            // This is explicit navigation to restore, not a return to the AMSG entry.
            amsgEntryFocus.current = null;
            setAmsgPage(null);
            if (floating) floating.open('backup');
            else requestSettingsFocus('backup');
        }}
        addToast={addToast}
        realtimeConfig={realtimeConfig}
        characters={characters}
        characterGroups={characterGroups}
        characterSettings={{ apiConfig, userProfile, groups, onSave: (id, updater) => updateCharacter(id, previous => ({ activeMsg2Config: updater(previous.activeMsg2Config) })) }}
        onToggleGlobalEnabled={handleToggleAmsg2Global}
        onReenabledAfterConnect={() => void flushAmsg2AfterReenable({ characters, userProfile, groups, realtimeConfig, apiConfig })}
      />}

      {confirmDialog}
    </div>
  );
};

// Initialise editable drafts only after persisted settings have been restored.
export default function SettingsEntry() {
  const { t } = useLanguage();
    const { isDataLoaded } = useOS();
    return isDataLoaded ? <Settings /> : <div role="status">{t('auto_6303ccb4')}</div>;
}
