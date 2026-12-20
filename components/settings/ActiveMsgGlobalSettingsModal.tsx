import { ApiInput, ApiSecretInput } from './ApiInput';
import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import AmsgTabBar from './AmsgTabBar';
import SettingsDetailPage, { focusSettingsBackIfNeeded } from './SettingsDetailPage';
import AmsgConnectionTransfer, { type AmsgDiscoveryRequest } from './AmsgConnectionTransfer';
import PushSubscriptionPanel from './PushSubscriptionPanel';
import PushModeSelector, { thirdPartyPushProvidersForDisplay } from './PushModeSelector';
import { IS_IOS_PACKAGE } from '../../utils/iosPackage';
import AmsgOverview from './AmsgOverview';
import AmsgCloudGenSettings, { mergeCloudGenSwitch } from './AmsgCloudGenSettings';
import type { CloudGenPurpose } from '../../utils/cloudGen/types';
import type { CloudGenFeatureSwitches } from '../../utils/cloudGen/settings';
import { trackCloudGenSwitch } from '../../utils/cloudGen/analytics';
import AmsgConnectionGate from './AmsgConnectionGate';
import AmsgVisitedPanel from './AmsgVisitedPanel';
import type { AmsgConnection } from '../../utils/amsgConnectionCode';
import { detectCapacitorNative } from '../../utils/pushSubscribeShared';
import { AmsgIcon } from './AmsgArtwork';
import { useLocalBackHandler } from '../../hooks/useLocalBackHandler';
import { useConfirmDialog } from '../../hooks/useConfirmDialog';
import ConfirmDialog from '../os/ConfirmDialog';
import Switch from '../os/Switch';
import AmsgIntroDemo from './AmsgIntroDemo';
import { ActiveMsg2GlobalConfig, CharacterGroup, CharacterProfile, RealtimeConfig } from '../../types';
import {
  ActiveMsgClient, ActiveMsg2PushStatus, fetchWorkerDiagnostics, fetchWorkerTickReport, readAmsgFailKind,
  type AmsgCronTriggerState,
  type AmsgWorkerVersionProbe,
} from '../../utils/activeMsgClient';
import { describeAmsgSelfUpdate } from '../../utils/amsgSelfUpdateState';
import {
  AmsgDiagnosticLevel, AmsgDiagnosticsProbe, type AmsgTickReportResult,
  buildAmsgDiagnosticRows, summarizeAmsgDiagnostics,
  INSTANT_CHAT_BLOCKER_HINTS, resolveInstantChatBlocker,
  type InstantChatGateInput,
} from '../../utils/amsgDiagnostics';
import { ActiveMsgStore, isInstantChatSwitchedOn, maskActiveMsgUserId } from '../../utils/activeMsgStore';
import { showInstantChatSendHelp } from '../../utils/instantChatSendHelp';
import { AmsgRescueSettingsBanner } from '../AmsgRescueAlert';
import {
  AMSG_CRON_TRIGGER_EVENT,
  AMSG_GLOBAL_CONFIG_EVENT,
  isAmsg2GloballyEnabled,
  isAmsg2WorkerActive,
} from '../../utils/amsgGlobalGate';
import { setAmsg2GlobalEnabled } from '../../utils/amsgGlobalSwitch';
import { formatTaskTime } from '../../utils/amsg2Tasks';
import { isWorkerUrlCleared } from '../../utils/amsgStateSync';
import { rememberDetachedWorker } from '../../utils/amsgDetachedWorkers';
import { generateClientToken } from '../../utils/vapidGen';
import { loadPushVapid, savePushVapid } from '../../utils/pushVapid';
import {
  attachUpdateCapability,
  AMSG_SCRIPT_NAME,
  createAmsgReplacementPlan,
  type AmsgReplacementPlan,
  type ExistingAmsgBackend,
  provisionAmsgBackend,
  waitForWorkerReady,
  type CfAccount,
  type ProvisionProgress,
} from '../../utils/cfProvision';
import { isAmsgServerVersionAtLeast } from '../../utils/amsgWorkerVersion';
import { trackEvent } from '../../utils/analytics';
import {
  canRelayWorkerUrl, fetchRelayUsage, getRelayDeploymentSource, isRelayTokenWellFormed, resolveWorkerFetchBase, type RelayUsageResult,
} from '../../utils/amsgRelay';
import { formatBytes } from '../../utils/format';
import {
  getThirdPartyPushProviderMeta,
  validateThirdPartyPushConfig,
  type ThirdPartyPushProvider,
} from '../../utils/amsgThirdPartyPush';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

// 满血链路吃满这些 worker 特性（amsg-server 2.6.0-next.4+）。探测不到端点（老部署
// 404 → null）或缺任何一项，就亮「重新部署」提示——worker 跑在用户自己的账号里，
// 站点这边发新版不会自动同步过去。
const REQUIRED_WORKER_FEATURES = [
  'client-state',
  'client-state-chunking',
  'agentic-hooks',
  'agentic-scratch',
  // 后台 fire 每轮把 tools 参数带给 LLM（角色在主动消息里用得上用户自配的 MCP 工具）。
  'agentic-fire-tools',
  // hook 载荷自带 readState / writeState，配置级 hook 不用再自己攒一份写口。
  'hook-state-accessors',
  // onAfterSend 拿到本次 fire 的 scratch：自述回写按真正送出去的段数落账。
  'after-send-scratch',
  // 任务身份直接挂在 ctx 和 push 顶层，两条排程路径不用各抄一份 metadata。
  'fire-task-identity',
  'push-task-identity',
  // 库导出信封余量常量，push 体积按「库补完字段之后」的尺寸算。
  'push-envelope-reserved-bytes',
  // 角色自排撞车时回已存在那行的投影，重跑那轮也记得下账。
  'schedule-task-duplicate-row',
  // 循环任务的过期快进也回调，攒下的那几次跳过在面板上看得见。
  'recurring-stale-skip-hook',
  // 任务行带时区，daily / weekly 按角色所在时区的墙钟推进。
  'task-timezone',
  // 推送订阅按用户存一份，排程不再携带；换订阅后已排的任务自动跟上。
  'user-push-subscription',
  // 凭据存成表里的一行、任务只带引用（credRefs）。换 Key 只要覆盖那一行，已排的任务
  // ——包括角色在触发时给自己排的那些——下次触发就用新凭据。缺了它就退回「凭据冻结
  // 进每条任务」的老路：换 Key 要逐条补刷，漏一条到点就是 401。
  'llm-credentials',
  // 即时对话通过正式策略关闭生成重试，收尾读取上游的 willRetry 决定。
  'max-generation-retries',
  // 即时任务绑定独立输入；后台按 key 读取、核对实际任务并保存不可变附件。
  'task-input',
  'client-state-key',
  'agentic-list-tasks',
  'agentic-tool-allowlist',
  'attachments',
];
// features 之外还必须比版本：这波依赖的能力大多没发独立 flag，光查 features 分不出新旧。
//   next.5 — GET /messages 投影（charId/clientTaskId）、onBeforeFire 的 { skip } 出口
//   next.6 — 任务占位租约（带工具的 AI 任务常跑过一分钟，没有占位会被相邻 cron tick 重复推）
//   next.7 — hook 的 writeState（大内容旁路存 client_state）、Web Push payload 大小护栏
//   next.8 — fire 循环透传 tools 请求参数（后台调用户自配 MCP 的前置）
//   next.9 — 这一档还兼做「bundle 里有没有自述回写」的判据：角色发完把正文记回
//            client_state、下次到点接着说（fire_pack 的 self_log 槽位），是随本波
//            bundle 一起上去的。旧 bundle 收到带槽位的 fire_pack 只会把
//            `{{AMSG_SELF_LOG}}` 原样发给 LLM，而 SERVER_VERSION 是打包时那份
//            amsg-server 的版本号，正好能把这类旧粘贴认出来。
//   next.11 — 推送订阅改成按用户存一份：这一档起排程不再携带订阅，前端走
//            /push-subscription 端点登记，旧 worker 上这个端点不存在。
//   next.12 — 「角色说过什么」的落盘改挂在 onFireSettled 上（不论这次是发出去了、
//            跳过了还是抛错了都调一次）。旧 worker 认不得这个 hook，会把它当成
//            无关配置直接忽略——而 bundle 这边已经不再用 onAfterSend，表现就是
//            self_log 永远不写：角色到点不知道自己上次说过什么，天天重复同一句。
//            同一档还带 run-tick 的同角色任务串行（serializeBy）。
//   next.15 — 这一档能力密集，而且 bundle 里的 wrapper 已经按新上游行为改写：
//            即时对话 immediate 落库即到期 + supersedesUuid 原子顶替；llmExtraBody
//            （思考链三件套上云）；租约心跳续租（wrapper 不再配 claimLeaseMs，旧
//            上游没有心跳 → 退回 10 分钟死租约，isolate 死后任务干等）；fire ctx
//            的 cancelTask / renewTask（角色取消 / 改期自己的排程）；client_state
//            条件写（旧包不盖新包）；任务行 last_error（失败原因可查）。
//   next.16 — 即时对话改由 Durable Object 起跳，靠的就是这一档的 runTask（按 uuid
//            跑单条）；错误响应带 error.cause（真因不再只进 worker 日志）；
//            getSchemaVersion（表结构对不对得上，由上游按自己的建表语句比对）。
//   next.17 — 用户级 LLM 凭据表（PUT/GET/DELETE /llm-credentials）、任务的 credRefs、
//            fire hook 的 resolveLlmCredential。这一档有独立 flag（上面那条
//            'llm-credentials'），版本号列在这里只是备个案。
//   next.20 — 推送被推送服务判死（410 / 404）时当终态，不再空转重试——投递是先生成
//            后推送，每重试一跳就白跑一整轮 LLM；同时把状态码结构化写进 last_error
//            的 pushStatus，体检的「这台设备」靠它拆穿「登记全绿但一条都不来」。
//            另外 client_state 的前缀清理改走字典序范围：D1 把 LIKE pattern 压到
//            50 字节（官方文档没写），key 一长就整条语句报 pattern too complex，
//            同批的状态写入跟着一起回滚。
//   next.21 — 带 body 的端点认 `Content-Encoding: gzip`：即时对话那条路上的正文
//            （整轮聊天）在客户端压过再发，旧 worker 不认这个头，会把压缩字节当
//            明文读，报出来是一句「请求体不是合法的 JSON」——大消息一条都发不出去。
//            同一档还有失败记录里的 errorCode（`LLM_CALL_FAILED` 之类）和上游拒绝
//            请求时的原话：卡片上那句「生成失败」从此说得出到底是模型名写错了、
//            余额不够，还是订阅失效该去重新登记。
//   next.23 — 跟着 amsg-shared 0.4.0-next.8 一起升：shared 的通知字段校验放行了
//            `silent: 'when-visible'`（静音改由 Service Worker 按窗口可见性算）。
//            server 侧没有行为变化，单升这一档不解决任何问题；这批真正要用户去点
//            一次「更新 Worker」的是通知策略本身，见 utils/amsgBundleVersion.ts。
//   next.26 — client_state 的条件写不再被「来自未来」的时间戳锁死。设备时钟只要
//            领先过真实时间，那一刻同步上去的行就带着一个还没到的时刻，之后这台
//            设备发什么都被判成「旧的」，云端那行要等真实时间追上来才解得开；用户
//            侧的表现是某个角色的即时对话一直发不出去，删消息、重装、重填地址全都
//            不管用。这一档两件事：库里那种行不再有拦人的资格（存量能被覆盖回来），
//            以及新写入的护栏值钳到服务端当前时刻（不再产生新的脏行）。旧部署上前端
//            的水位（utils/amsgStateClock.ts）能兜住发不出去这一半，但云端那行会一直
//            停在未来，只有升上来才会第一次写入就回到现实。
//   next.27 — 两件事。一、cron 每跳顺手跑的几条清理 DELETE 有了索引：client_state 和
//            message_outbox 上原先没有对应的索引，每分钟整表扫一遍，扫过的行全算进
//            D1 的 rows read，两张表合计一千七百行就把免费额度（每天 500 万行）用完，
//            之后整个 worker 报「exceeded daily row read limit」、所有查询都拒。索引在
//            用户点「重新连接并验证」（POST /init-tenant）时补上，「更新 Worker」会自动
//            接一次。二、PUT /client-state 认 value: null 删行：客户端取回旁路存的大
//            内容后把那行真的删掉，不再留空壳（即时对话每轮的键都是新的，空壳只涨不
//            跌，worker 每次生成都要把整个角色命名空间读一遍）。前端接入见
//            utils/activeMsgClient.ts 的 clearClientStateValue 与存量空壳清理。
//   next.28 — 跟着 amsg-shared 0.4.0-next.10 一起升：中转站回 HTTP 200、响应体里却是
//            报错时，按模型调用失败处理，原话写进 last_error、任务照常重试。旧 worker
//            上这类响应被当成模型「这轮没说话」静默跳过，面板上只写「没写出要说的话」，
//            看不出是中转站在报错。同一批还带上 0.4.0-next.9 的脱敏补漏：形状像模型名
//            的自建网关 Key 不再明文进 last_error。
//   next.31 — 正式支持按任务配置生成重试次数。即时对话设为 0，失败立即结束；
//            已整批入箱的内容仍可补推。收尾通过 willRetry 读取上游决定，不修改错误对象。
//            旧部署缺少这项策略，会继续让用户等自动重试，需更新 Worker。
//   next.32 — 执行中的即时对话可取消，模型请求与工具循环共享取消信号。
//   next.33 — onBeforeFire 可以推迟一次触发（{ defer }）。到点时页面正在本地生成回复，
//            定时消息靠它等那一轮结束再生成。
// 不比版本的话，旧粘贴部署会被误判为最新，问题全在 worker 侧静默发生。
//
// 3.1.0 修复云端数据清单与清理在分块大值与海量收件箱下的内存/CPU 耗尽；投递或某项清理出错时，
// 其余库存清理照跑；D1 存储满与每日额度用完的报错带机读代码，界面能说清楚原因。
// 3.2.0-next 给任务占位加了租约令牌，并收紧了入参校验；3.2.0-next.2 把解不开的旧数据报成
// STORED_DATA_UNDECRYPTABLE。
//
// 4.0.0-next.3 起 `messageType: 'instant'` 落库即回 202，生成交给 Durable Object 起跳器在后台跑。
// 即时对话和后台任务都以 instant 任务交上去；旧部署会在请求里当场跑完它，所以前端只往
// 体检报了 instantBackground 的 Worker 发，旧部署上这两样退回本机，这里提示更新。
// 4.0.0-next.5 起推迟可以带 reschedule，离开后消息和见面离开提醒推迟时改期。旧部署上推迟超过
// 60 分钟会被当成过期作废，见面开一个多小时走开就收不到提醒。
const REQUIRED_WORKER_VERSION = '4.0.0-next.5';
// 4.0.0-next.6 把单次模型请求的默认超时从 300 秒放宽到 600 秒。前端不依赖这项变化，旧部署照常能用，
// 门槛保持 next.5；Worker 自动更新会带上新版。
// 4.0.0-next.7 加了「一批 key 在不在」的查询和一次读多个 key，即时对话的聊天图片靠它们按哈希只存一份
// （docs/amsg2-chat-blobs.md）。认不认这套由 bundle 版本单独把关，旧部署上图片照旧内联上传，门槛不抬。
// 4.0.0-next.8 只是把大值读写的字节编码换成更省 CPU 的写法，存储格式不变。
// 4.0.0-next.9 加了按命名空间限制存储总量（聊天图片池的上限）。只在 Worker 一侧生效，前端不依赖它。
// 4.0.0 是 next.9 的正式版，代码没有变化。
const WORKER_VERSION_LAG_ACK = '4.0.0';

/** 手动配置的图文教程，只在用户展开「我要手动配置」后出现。 */
const MANUAL_SETUP_TUTORIAL_URL = 'https://discord.com/channels/1487742660314923100/1533520151784460449';
/** workers.dev 在当前网络连不上时怎么直连的教程，挂在 Worker 地址输入框下面。 */
const DIRECT_CONNECT_TUTORIAL_URL = 'https://discord.com/channels/1487742660314923100/1536968535727677450';
/** 一键部署要的那枚 API Token 在这里建。 */
const CF_TOKEN_URL = 'https://dash.cloudflare.com/profile/api-tokens';
/** 建这枚 Token 的逐步截图（Discord 帖子），Cloudflare 改版时跟着帖子一起更新。 */
const CF_TOKEN_TUTORIAL_URL = 'https://discord.com/channels/1487742660314923100/1535999029090066512/1570821906456645696';

// 浏览器的 SW ready 和存储读取都可能一直不返回，不能让配置入口跟着消失。
const SETTINGS_CHECK_TIMEOUT_MS = 10_000;
const waitForSettingsCheck = async <T,>(check: Promise<T>): Promise<T> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      check,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          const error = new Error('设置检查超时');
          error.name = 'TimeoutError';
          reject(error);
        }, SETTINGS_CHECK_TIMEOUT_MS);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
};

// 探测结果每次会话只报一次。refresh() 在开面板、连接成功、订阅成功后都会跑一遍，
// 一个连不上、反复点「连接」的人否则能一个人刷出十几条同样的结果，把分布带歪。
let workerCapsReported = false;
// 「即时对话开不了卡在哪」同样每次会话只报一次，理由同上。
let instantChatGateReported = false;

/** 体检每一行的配色与那一列小字。unknown 用灰：查不出结论时别拿颜色暗示好坏。 */
const DIAGNOSTIC_STYLES: Record<AmsgDiagnosticLevel, { dot: string; text: string; word: string }> = {
  ok: { dot: 'bg-emerald-500', text: 'text-emerald-600', word: '正常' },
  warn: { dot: 'bg-amber-500', text: 'text-amber-600', word: '注意' },
  bad: { dot: 'bg-rose-500', text: 'text-rose-600', word: '有问题' },
  unknown: { dot: 'bg-slate-300', text: 'text-slate-400', word: '查不到' },
};

/** 刚生成的密钥明文：输入框是 password 型，只能在这一处让用户看见并复制。 */
const SecretReveal: React.FC<{ value: string; className?: string }> = ({ value, className = '' }) => {
  const { t } = useLanguage();
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');
  useEffect(() => setCopyState('idle'), [value]);
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopyState('copied');
    } catch {
      setCopyState('failed');
    }
  };
  return (
    <div className={`flex items-start gap-2 bg-white border border-slate-200 rounded-xl px-2 py-1.5 ${className}`}>
      {/* body 全局 user-select:none，这里得单独放开，否则连手动复制都做不到 */}
      <p
        className="flex-1 font-mono text-[10px] leading-relaxed text-slate-500 break-all"
        style={{ userSelect: 'all', WebkitUserSelect: 'all' }}
      >
        {value}
      </p>
      <button
        type="button"
        onClick={() => void handleCopy()}
        className="shrink-0 text-[10px] font-bold text-slate-500 active:scale-95 transition-transform"
      >
        {copyState === 'copied' ? t('auto_e381a576') : copyState === 'failed' ? t('auto_f2c6b516') : t('auto_4edd1d00')}
      </button>
    </div>
  );
};

/** 引导的四步（介绍页是第 0 屏，不算在里面）。 */
const GUIDE_STEPS = ['装后端', '开通知', '云端生成', '给角色开启'];

interface ActiveMsgGlobalSettingsModalProps {
  isOpen: boolean;
  covered?: boolean;
  workspaceSection?: 'overview' | 'config' | 'push' | 'features';
  connectionRequest?: number;
  onSelectWorkspace?: (page: 'overview' | 'config' | 'push' | 'features') => void;
  characters?: CharacterProfile[];
  characterGroups?: CharacterGroup[];
  onConfigureCharacter?: (id: string) => void;
  onClose: () => void;
  addToast: (message: string, type?: 'success' | 'error' | 'info') => void;
  /** 「清空云端数据」清完要立刻把工具凭据补传回去，所以这里需要当前这份配置。 */
  realtimeConfig: RealtimeConfig;
  /** 由 Settings 注入：点「去推送凭据面板」时打开顶层 PushVapidSettingsModal */
  onOpenVapid?: () => void;
  /** 打开「云端数据」清点页（跟 onOpenVapid 一样，由设置页负责渲染那个面板）。 */
  onOpenCloudData?: () => void;
  onRestoreBackup?: () => void;
  /** 由设置页传入的总开关处理器（带完整角色/API 上下文以便恢复时对齐快照）。 */
  onToggleGlobalEnabled?: (next: boolean) => Promise<void>;
  /** 暂停态下通过「重新连接 / 一键部署」直接恢复启用后，由设置页补刷角色与 API 快照。 */
  onReenabledAfterConnect?: () => void;
  onOpenPushStatus?: () => void;
}

const ActiveMsgGlobalSettingsModal: React.FC<ActiveMsgGlobalSettingsModalProps> = ({
  isOpen,
  covered = false,
  workspaceSection,
  connectionRequest = 0,
  onSelectWorkspace,
  characters = [],
  characterGroups = [],
  onConfigureCharacter,
  onClose,
  addToast,
  realtimeConfig,
  onOpenVapid,
  onOpenCloudData,
  onRestoreBackup,
  onToggleGlobalEnabled,
  onReenabledAfterConnect,
  onOpenPushStatus,
}) => {
  const { t } = useLanguage();
  const { requestConfirm, confirmDialog } = useConfirmDialog({ portal: true });
  const [config, setConfig] = useState<ActiveMsg2GlobalConfig | null>(null);
  const [configLoadError, setConfigLoadError] = useState('');
  const configRequestIdRef = useRef(0);
  const pushRequestIdRef = useRef(0);
  const [loading, setLoading] = useState(false);
  const [testPushResult, setTestPushResult] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle');
  const [showNtfyInfo, setShowNtfyInfo] = useState(false);
  useEffect(() => { setTestPushResult('idle'); }, [config?.workerUrl, config?.pushMode, config?.thirdPartyPush?.token]);
  // 这次打开看哪一面：没连上后端的人走引导（介绍 → 三步），连上的直接进面板。
  // 配置读回来时定一次、之后只由用户点按钮切换——引导走到一半连上了后端，不能把人直接甩进面板。
  const [view, setView] = useState<'guide' | 'panel' | null>(null);
  /** 引导走到第几屏：0 是介绍，1~4 对应 GUIDE_STEPS。 */
  const [guideStep, setGuideStep] = useState(0);
  const [panelTab, setPanelTab] = useState('worker');
  const [featureTab, setFeatureTab] = useState('connection');
  const connectionVisible = workspaceSection === 'config' || (workspaceSection === 'features' && featureTab === 'connection');
  const migrationVisible = workspaceSection === 'features' && featureTab === 'migration';
  useEffect(() => { setFeatureTab('connection'); }, [connectionRequest]);
  const initialDestinationChosen = useRef(false);
  useEffect(() => {
    if (!isOpen) { initialDestinationChosen.current = false; return; }
    if (!config || initialDestinationChosen.current || !workspaceSection) return;
    initialDestinationChosen.current = true;
    if (!(config.initializedAt && config.workerUrl?.trim())) onSelectWorkspace?.('config');
  }, [isOpen, config, workspaceSection, onSelectWorkspace]);
  const [existingSetup, setExistingSetup] = useState(false);
  /** 未连接时选了「直接填 Worker 地址」：就地展开地址表单，不进引导。 */
  const [manualConnect, setManualConnect] = useState(false);
  /** 正在进行的「连接并验证」；有值时显示「取消连接」。 */
  const connectAbortRef = useRef<AbortController | null>(null);
  const [reconfigure, setReconfigure] = useState<'choose' | 'review' | 'backend' | null>(null);
  const reconfigureOrigin = useRef<{ view: 'guide' | 'panel' | null; step: number } | null>(null);
  const [verifiedConnection, setVerifiedConnection] = useState<{ workerUrl: string; serverToken: string } | null>(null);
  const [discoveryRequest, setDiscoveryRequest] = useState<AmsgDiscoveryRequest | null>(null);
  const tabPrefix = useId();
  const topRef = useRef<HTMLDivElement>(null);
  // 只重置本页滚动：scrollIntoView 会在长页滚掉顶部 padding，短页却保留它，导致导航上下跳。
  useLayoutEffect(() => {
    if (!isOpen || covered) return;
    const scroll = topRef.current?.closest('.amsg-detail-scroll');
    if (scroll) scroll.scrollTop = 0;
    focusSettingsBackIfNeeded(topRef.current);
  }, [view, guideStep, panelTab, workspaceSection, featureTab, existingSetup, reconfigure, manualConnect]);
  // 手动配置：只给明确不想走一键部署的人看，默认收着。
  const [manualSetupOpen, setManualSetupOpen] = useState(false);
  const [pushStatus, setPushStatus] = useState<ActiveMsg2PushStatus | null>(null);
  const [checkingPush, setCheckingPush] = useState(false);
  const [pushCheckError, setPushCheckError] = useState('');
  // 生成的 Master Key 明文只在本次打开期间展示；本机另存一份进 config.masterKey，供连接码和一键重装沿用。
  const [generatedMasterKey, setGeneratedMasterKey] = useState('');
  const [generatedServerToken, setGeneratedServerToken] = useState('');
  const [serverTokenOpen, setServerTokenOpen] = useState(false);
  const [masterKeyOpen, setMasterKeyOpen] = useState(false);

  // 一键部署：填一枚 CF Token，剩下的（建库、传 worker、写密钥、加定时）都自动做完。
  // Token 只在这次部署期间留在内存里，成功与否都不落盘——它是能改整个账号 Workers 的
  // 权限，真正需要长期留着的那一份已经作为 secret 写进用户自己的 worker 了（自更新用）。
  const [cfToken, setCfToken] = useState('');
  const [provisioning, setProvisioning] = useState(false);
  const [provisionStep, setProvisionStep] = useState('');
  /** token 能用在多个账号上时让用户挑一个。 */
  const [provisionAccounts, setProvisionAccounts] = useState<CfAccount[] | null>(null);
  /** 全新的 CF 账号还没有 workers.dev 子域，得先起一个。 */
  const [needsSubdomain, setNeedsSubdomain] = useState(false);
  const [desiredSubdomain, setDesiredSubdomain] = useState('');
  const [provisionError, setProvisionError] = useState('');
  const [replacementNotice, setReplacementNotice] = useState('');
  const [replacementHint, setReplacementHint] = useState<{ accountId: string; scriptName: string } | null>(null);
  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    void ActiveMsgStore.getReplacementHint().then(hint => { if (active) setReplacementHint(hint); }).catch(() => {});
    return () => { active = false; };
  }, [isOpen]);
  const [replacementPlan, setReplacementPlan] = useState<AmsgReplacementPlan | null>(null);
  /** 账号里的同名库有旧数据、本机又没旧钥匙：记下是哪个账号，等用户确认清空后接着装。 */
  const [staleDatabase, setStaleDatabase] = useState<{ accountId?: string } | null>(null);

  // 补装更新能力：老办法装的后端里没有 CF_API_TOKEN，点更新会被顶回来。
  // 粘一枚 token 就能就地补上，不用去 Cloudflare 面板。只在真的缺钥匙时才露出来。
  const [attachOpen, setAttachOpen] = useState(false);
  const [attachToken, setAttachToken] = useState('');
  const [attachScriptName, setAttachScriptName] = useState('');
  const [attachNeedsScriptName, setAttachNeedsScriptName] = useState(false);
  const [attachAccounts, setAttachAccounts] = useState<CfAccount[] | null>(null);
  const [attaching, setAttaching] = useState(false);
  const [attachError, setAttachError] = useState('');

  // 体检：worker 的 GET /debug 结果。它早就把「缺哪个变量、缺哪张表、缺哪几列、cron
  // 有没有停」都算好了，但入口一直只有手拼 URL——而这几样恰恰是「界面上一切正常、
  // 就是一条都不发」的全部原因。存原始探测结果，红绿灯在渲染时算（推送状态一变就跟着走）。
  const [diagnosticsProbe, setDiagnosticsProbe] = useState<AmsgDiagnosticsProbe | null>(null);
  // 定时任务的逐条细账（GET /tick-report）。/debug 只知道「几条到点没发」，为什么没发要看这份。
  const [tickReportResult, setTickReportResult] = useState<AmsgTickReportResult | null>(null);
  const [diagnosing, setDiagnosing] = useState(false);
  // 体检结果放在独立分区；异步结果不切换当前标签。
  // 标题那一行已经把结论说了，要看是哪一项才需要点开。

  const [workerOutdated, setWorkerOutdated] = useState(false);
  /**
   * 用户那台 Worker 上的后端代码是不是最新的（见 ActiveMsgClient.probeWorkerVersion）。
   * null = 还没探到（没填地址 / 正在探）。界面拿它决定更新按钮是高亮催更新还是弱化。
   */
  const [workerVersion, setWorkerVersion] = useState<AmsgWorkerVersionProbe | null>(null);
  /** 自更新成功后 worker 报回来的代码指纹，显示出来好让人确认这次真换了。 */
  const [selfUpdateHash, setSelfUpdateHash] = useState('');
  /**
   * 后台任务的定时触发（Worker 的 cron trigger）现在开着没有，见 ActiveMsgClient.getCronTriggerState。
   * null = 这台 Worker 没有这个端点（旧版）或没读到，按钮整个不显示。
   * token-missing = 端点在、但 Worker 没配 CF_API_TOKEN，点按钮先引导补钥匙。
   */
  const [cronState, setCronState] = useState<
    { kind: 'known'; enabled: boolean } | { kind: 'token-missing'; message: string } | null
  >(null);
  /** 「暂停后台任务」的确认框开着没有。恢复不用确认。 */
  const [pauseConfirmOpen, setPauseConfirmOpen] = useState(false);
  const [relayConfirmOpen, setRelayConfirmOpen] = useState(false);
  const [showThirdPartyToken, setShowThirdPartyToken] = useState(false);
  /** 中转令牌近 30 天的用量；null = 还没查（或没开中转、令牌格式不对）。 */
  const [relayUsage, setRelayUsage] = useState<RelayUsageResult | null>(null);
  useLocalBackHandler(() => { setPauseConfirmOpen(false); return true; }, 60, isOpen && !covered && pauseConfirmOpen);
  useLocalBackHandler(() => { setRelayConfirmOpen(false); return true; }, 60, isOpen && !covered && relayConfirmOpen);
  const backWithinSettings = () => {
    if (provisioning || loading) return true;
    if (existingSetup) { setExistingSetup(false); return true; }
    if (manualConnect) { setManualConnect(false); return true; }
    if (reconfigure === 'choose') {
      setView(reconfigureOrigin.current?.view ?? view);
      setGuideStep(reconfigureOrigin.current?.step ?? 0);
      setReconfigure(null); reconfigureOrigin.current = null;
      return true;
    }
    if (reconfigure === 'backend' || (reconfigure === 'review' && guideStep === 1)) {
      setReconfigure('choose'); setReplacementPlan(null);
      return true;
    }
    if (view === 'guide' && guideStep > 0) {
      if (guideStep === 1) setReplacementPlan(null);
      setGuideStep(step => step - 1);
      if (guideStep === 1 && config?.initializedAt && config.workerUrl?.trim()) setView('panel');
      return true;
    }
    return false;
  };
  useLocalBackHandler(backWithinSettings, 35, isOpen && !covered && (!workspaceSection || connectionVisible));
  useLocalBackHandler(() => true, 55, isOpen && !covered && provisioning);
  // 这台 worker 认不认 /instant-chat。即时对话的**唯一**版本门槛就在这儿，
  // 别处不做逐调用预检——每发一条消息多探一次网络，探失败还分不清是旧版还是网抖。
  const [instantChatSupported, setInstantChatSupported] = useState(false);

  // 特性探测：确认「过老」（端点 404 → null，或缺关键特性）才亮牌；
  // 探测本身失败（断网 / 密钥不对 / 没填地址）不亮，避免误报。
  const probeWorkerCaps = async (workerConfigured: boolean) => {
    if (!workerConfigured) {
      setWorkerOutdated(false);
      return;
    }
    // 只有配了地址才报：没填地址时这次探测必然失败，那不是版本问题。
    const shouldReport = workerConfigured && !workerCapsReported;
    if (shouldReport) workerCapsReported = true;
    try {
      const caps = await ActiveMsgClient.getCapabilities();
      const missingFeature = !caps || REQUIRED_WORKER_FEATURES.some((f) => !caps.features.includes(f));
      const versionTooOld = !caps || !isAmsgServerVersionAtLeast(caps.serverVersion, REQUIRED_WORKER_VERSION);
      setWorkerOutdated(missingFeature || versionTooOld);
      // 跑着旧 worker 的表现是**静默错**（自述回写不落盘、任务重复推），用户不会来报，
      // 面板这一句提示是唯一的出口。这里数的就是「有多少人正跑着一个不该跑的版本」。
      if (shouldReport) {
        trackEvent('探测 2.0 Worker 能力', {
          result: !caps ? '端点不存在' : missingFeature ? '缺特性' : versionTooOld ? '版本过旧' : 'ok',
        });
      }
    } catch {
      setWorkerOutdated(false);
      // 探测本身炸了（断网 / 地址不通）不亮牌，免得误报；但它跟「版本旧」是两回事，
      // 单独占一格，看分布时能一眼把这批人排除掉。
      if (shouldReport) trackEvent('探测 2.0 Worker 能力', { result: '探测失败' });
    }
  };

  // 已经存过盘的那个 Worker 地址与共享密钥。清空确认要用地址；两个一起记下可避免打开弹窗时无改动空写库。
  const savedWorkerUrlRef = useRef('');
  const savedServerTokenRef = useRef('');

  /**
   * 拉一次体检。没填地址时不拉——那时候唯一该做的事是把地址填上，
   * 摆一排红灯只会让人以为哪儿坏了。
   */
  const runDiagnostics = async () => {
    setDiagnosing(true);
    try {
      // 两个端点互不依赖，并排拉；细账那边失败不抛，不会拖垮体检本身。
      const [probe, tickReport] = await Promise.all([fetchWorkerDiagnostics(), fetchWorkerTickReport()]);
      setDiagnosticsProbe(probe);
      setTickReportResult(tickReport);
    } finally {
      setDiagnosing(false);
    }
  };

  /** 把 worker 报回来的定时触发状态翻成界面上的三态（见 cronState 的说明）。 */
  const applyCronTriggerState = (state: AmsgCronTriggerState | null) => {
    if (!state) {
      setCronState(null);
      return;
    }
    if (state.supported && typeof state.enabled === 'boolean') {
      setCronState({ kind: 'known', enabled: state.enabled });
      return;
    }
    if (state.code === 'CF_TOKEN_MISSING') {
      setCronState({ kind: 'token-missing', message: state.message || '' });
      return;
    }
    // 别的原因（认不出 Worker 名、CF 那边读不到）：按钮不显示，原因留在 console 里备查。
    if (state.message) console.warn('[amsg2] 读不到后台任务的定时触发状态：', state.message);
    setCronState(null);
  };

  /**
   * 报一次「即时对话此刻能不能开、开不了卡在哪」。
   *
   * 这一格只能在这儿收：开关灰着的时候用户什么都点不动，也就不会产生任何别的事件——
   * 光看配置快照里那个开/关，被挡在门外的人和「不想要这功能的人」长得一模一样。
   * 判定跟界面上那行黄字共用 resolveInstantChatBlocker，两处不会各说各话。
   */
  const reportInstantChatGate = (gate: InstantChatGateInput, enabled: boolean) => {
    if (instantChatGateReported) return;
    instantChatGateReported = true;
    trackEvent('即时对话能不能开', {
      result: resolveInstantChatBlocker(gate) ?? '可以开',
      // 已经开着的人也报：他们卡住意味着「开的时候好好的，后来 Worker 退回旧版了」，
      // 那是一种发一条挂一条、但设置页还写着「已开启」的坏法。
      state: enabled ? '已开着' : '还没开',
    });
  };

  const refreshPushStatus = async (nextConfig: ActiveMsg2GlobalConfig) => {
    const requestId = ++pushRequestIdRef.current;
    setCheckingPush(true);
    setPushCheckError('');
    setPushStatus(null);
    try {
      const nextPushStatus = await waitForSettingsCheck(ActiveMsgClient.getPushStatus());
      if (requestId !== pushRequestIdRef.current) return;
      setPushStatus(nextPushStatus);
      if (isAmsg2WorkerActive(nextConfig)) {
        void ActiveMsgClient.probeInstantChatSupport().then((supported) => {
          if (requestId !== pushRequestIdRef.current) return;
          setInstantChatSupported(supported);
          reportInstantChatGate({
            connected: Boolean(nextConfig.initializedAt),
            pushSubscribed: Boolean(nextPushStatus.hasSubscription),
            workerSupportsInstantChat: supported,
          }, isInstantChatSwitchedOn(nextConfig));
        }).catch(() => {
          if (requestId === pushRequestIdRef.current) setInstantChatSupported(false);
        });
      }
    } catch (error) {
      if (requestId !== pushRequestIdRef.current) return;
      setPushCheckError(error instanceof Error && error.name === 'TimeoutError'
        ? '推送状态检查超时，可以重试；其他配置仍可正常修改。'
        : '推送状态读取失败，可以重试；其他配置仍可正常修改。');
    } finally {
      if (requestId === pushRequestIdRef.current) setCheckingPush(false);
    }
  };

  const refresh = async () => {
    const requestId = ++configRequestIdRef.current;
    ++pushRequestIdRef.current;
    setConfigLoadError('');
    let nextConfig: ActiveMsg2GlobalConfig;
    try {
      nextConfig = await waitForSettingsCheck(ActiveMsgClient.getGlobalConfig());
    } catch (error) {
      if (requestId !== configRequestIdRef.current) return;
      setConfigLoadError(error instanceof Error && error.name === 'TimeoutError'
        ? '本地配置读取超时，请重试。'
        : '本地配置读取失败，请重试。');
      throw error;
    }
    if (requestId !== configRequestIdRef.current) return;
    savedWorkerUrlRef.current = nextConfig.workerUrl || '';
    savedServerTokenRef.current = nextConfig.serverToken || '';
    // 先交出表单，推送就绪与否只影响推送区域，不挡住整个面板。
    setConfig(nextConfig);
    setView((prev) => prev ?? (nextConfig.initializedAt && nextConfig.workerUrl?.trim() ? 'panel' : 'guide'));
    void refreshPushStatus(nextConfig);
    const workerActive = isAmsg2WorkerActive(nextConfig);
    if (workerActive) {
      void probeWorkerCaps(true);
      void ActiveMsgClient.probeWorkerVersion().then(setWorkerVersion);
      void runDiagnostics();
      // 已连接才问定时触发开没开：没连上的时候这事还轮不到操心。
      if (nextConfig.initializedAt) void ActiveMsgClient.getCronTriggerState().then(applyCronTriggerState);
      else setCronState(null);
    } else {
      setWorkerOutdated(false);
      setInstantChatSupported(Boolean(nextConfig.instantChatSupported));
      setDiagnosticsProbe(null);
      setTickReportResult(null);
      setWorkerVersion(null);
      setCronState(null);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    setConfig(null);
    setPushStatus(null);
    setInstantChatSupported(false);
    setView(null);
    setGuideStep(0);
    setPanelTab('worker');
    setManualSetupOpen(false);
    // 两个明文密钥都要清：留到下次打开面板还挂在页面上，就是白白多摊一次。
    setGeneratedMasterKey('');
    setGeneratedServerToken('');
    // CF Token 更要清：它比上面两个都重，绝不留到下次打开。
    setCfToken('');
    setShowThirdPartyToken(false);
    setDiscoveryRequest(null);
    setExistingSetup(false);
    setReconfigure(null); reconfigureOrigin.current = null; setVerifiedConnection(null);
    setReplacementPlan(null);
    setReplacementNotice('');
    setProvisionAccounts(null);
    setNeedsSubdomain(false);
    setDesiredSubdomain('');
    setProvisionError('');
    setAttachOpen(false);
    setAttachToken('');
    setAttachScriptName('');
    setAttachNeedsScriptName(false);
    setAttachAccounts(null);
    setAttachError('');
    setPauseConfirmOpen(false);
    // refresh 已把读取错误放进面板；操作按钮仍可用它的 rejection 显示操作失败。
    void refresh().catch(() => {});
    return () => {
      ++configRequestIdRef.current;
      ++pushRequestIdRef.current;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onCronChanged = (ev: Event) => {
      const detail = (ev as CustomEvent<{ enabled?: boolean }>).detail;
      if (detail && typeof detail.enabled === 'boolean') {
        setCronState({ kind: 'known', enabled: detail.enabled });
      }
    };
    window.addEventListener(AMSG_CRON_TRIGGER_EVENT, onCronChanged);
    return () => window.removeEventListener(AMSG_CRON_TRIGGER_EVENT, onCronChanged);
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && !covered && workspaceSection === 'push' && config) void refreshPushStatus(config);
    if (isOpen && !covered && config && config.initializedAt && isAmsg2WorkerActive(config)) {
      void ActiveMsgClient.getCronTriggerState().then(applyCronTriggerState);
    }
    // Re-entering the device page rechecks permissions without saving or registering a subscription.
  }, [workspaceSection, covered]);

  /**
   * 地址被清空时的收尾：把「那边还留着东西」说清楚，把旧地址记一笔，**不动云端数据**。
   *
   * 早先这里会顺手把远端任务全取消掉，理由是「地址一清，回复推回来这边也接不住」。
   * 但清空地址本身没有毁灭的意味：用户可能只是要换个反代端点、换个自定义域名，背后
   * 还是同一台 worker、同一个 D1，照着「地址变了」就去销毁任务，等于把人家排好的东西
   * 删了。真想清有专门的入口——「清空云端数据」是用户亲手点的，那里才该动手。
   *
   * 代价得说在明处：光存空值的话，前端这边所有同步立刻停摆，D1 里的任务却一条没少，
   * cron 每分钟照常消费、照烧 LLM、照推送，只是内容永远停在最后一次同步的样子。所以
   * 这句提示必须把「任务不会被取消」写明白，并且把旧地址记进备忘——地址一清，本地就
   * 再没有别的地方记得它，用户想回去清都找不到门。
   */
  const confirmDetachWorker = async (previousUrl: string): Promise<boolean> => {
    const ok = await requestConfirm({
      title: tx('清空 Worker 地址？'),
      message: (
        <div className="space-y-2">
          <p>{t('auto_fb38d091')}</p>
          <p className="font-mono text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 break-all text-slate-700">{previousUrl}</p>
          <p>{t('auto_bef0a728')}</p>
        </div>
      ),
      confirmText: tx('仍然清空'),
      cancelText: tx('保留地址'),
      variant: 'warning',
    });
    if (!ok) return false;
    rememberDetachedWorker(previousUrl);
    addToast(t('auto_061e0070'), 'info');
    return true;
  };

  const persistGlobalConfig = async () => {
    if (!config) return;
    const previousUrl = savedWorkerUrlRef.current;
    const nextUrl = config.workerUrl || '';
    if (isWorkerUrlCleared(previousUrl, nextUrl)) {
      if (!await confirmDetachWorker(previousUrl)) {
        // 用户反悔：把地址填回输入框，别留一个「界面空着、库里还存着」的错位。
        patchConfig({ workerUrl: savedWorkerUrlRef.current });
        return;
      }
    } else if (previousUrl && nextUrl && previousUrl !== nextUrl) {
      // 换地址：多半只是换了个入口（反代端点、自定义域名），背后还是同一台 worker，
      // 所以一个字节都不动，只把旧地址记一笔——万一真是换了后端，用户还有地方找回去。
      rememberDetachedWorker(previousUrl);
    }
    await ActiveMsgStore.saveGlobalConfig({
      workerUrl: config.workerUrl,
      serverToken: config.serverToken,
      instantChatEnabled: config.instantChatEnabled,
      pushMode: config.pushMode,
      thirdPartyPush: config.thirdPartyPush,
      // 一键部署生成的 Master Key 也要跟着存：这是本地唯一的一份，Worker 那边读不回来。
      masterKey: config.masterKey,
    });
    savedWorkerUrlRef.current = config.workerUrl || '';
    savedServerTokenRef.current = config.serverToken || '';
  };

  useEffect(() => {
    if (!isOpen || !config) return;
    if (
      (config.workerUrl || '') === savedWorkerUrlRef.current
      && (config.serverToken || '') === savedServerTokenRef.current
    ) {
      return;
    }
    const timer = setTimeout(() => { void persistGlobalConfig(); }, 1000);
    return () => clearTimeout(timer);
  }, [config?.workerUrl, config?.serverToken, isOpen]);

  const patchConfig = (updates: Partial<ActiveMsg2GlobalConfig>) => {
    setConfig((prev) => ({
      ...(prev || { userId: '', workerUrl: '' }),
      ...updates,
    }));
  };

  // 立刻存盘，不等「连接」：一键部署后等 Worker 生效、连接建表，都按存盘的配置发请求
  const saveRelay = async (next: boolean) => {
    patchConfig({ useRelay: next });
    await ActiveMsgStore.saveGlobalConfig({ useRelay: next });
  };

  const saveRelayToken = async (value: string) => {
    const relayToken = value.trim();
    patchConfig({ relayToken });
    await ActiveMsgStore.saveGlobalConfig({ relayToken });
  };

  // 打开面板、令牌变了各查一次用量，不轮询；稍等一下再查，免得边粘贴边发请求
  // 非官方渠道不能用官方中转；判定前（checking）也先当不能用，免得开关闪一下可点
  const [relayDeployment, setRelayDeployment] = useState<'checking' | 'official' | 'other'>('checking');
  useEffect(() => {
    let cancelled = false;
    void getRelayDeploymentSource().then((source) => {
      if (!cancelled) setRelayDeployment(source === 'official' ? 'official' : 'other');
    });
    return () => { cancelled = true; };
  }, []);
  const relayAllowed = relayDeployment === 'official';
  const relayTokenReady = relayAllowed && !!config?.useRelay && isRelayTokenWellFormed(config?.relayToken);
  useEffect(() => {
    setRelayUsage(null);
    if (!isOpen || !relayTokenReady || !config?.relayToken || !isAmsg2GloballyEnabled(config)) return;
    let cancelled = false;
    const relayToken = config.relayToken;
    const timer = setTimeout(() => {
      void fetchRelayUsage(relayToken).then((result) => { if (!cancelled) setRelayUsage(result); });
    }, 600);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [isOpen, relayTokenReady, config?.relayToken, config?.enabled]);

  // 打开要先过数据边界的提醒；关掉直接生效
  const handleToggleRelay = (next: boolean) => {
    if (next) setRelayConfirmOpen(true);
    else void saveRelay(false);
  };

  const handleSwitchPushMode = async (nextMode: 'web-push' | 'third-party') => {
    if (!config) return;
    setShowNtfyInfo(false);
    setShowThirdPartyToken(false);
    // 没配过就预选列表第一项（iOS 包里是 Bark）；已有的配置原样保留。
    const nextThirdParty = config.thirdPartyPush || { provider: thirdPartyPushProvidersForDisplay()[0].id, token: '' };
    patchConfig({ pushMode: nextMode, thirdPartyPush: nextThirdParty });
    await ActiveMsgStore.saveGlobalConfig({
      instantChatEnabled: config.instantChatEnabled,
      pushMode: nextMode,
      thirdPartyPush: nextThirdParty,
    });
    if (nextMode === 'web-push' && config.initializedAt) {
      void ActiveMsgClient.reconcilePushSubscription().catch(() => {});
    }
    await refreshPushStatus({ ...config, pushMode: nextMode, thirdPartyPush: nextThirdParty });
  };

  const handleSelectThirdPartyProvider = async (nextProvider: ThirdPartyPushProvider) => {
    if (!config) return;
    setShowNtfyInfo(false);
    setShowThirdPartyToken(false);
    const prevTp = config.thirdPartyPush || { provider: 'wxpusher' as const, token: '' };
    const nextThirdParty = {
      ...prevTp,
      provider: nextProvider,
    };
    patchConfig({ pushMode: 'third-party', thirdPartyPush: nextThirdParty });
    await ActiveMsgStore.saveGlobalConfig({
      instantChatEnabled: config.instantChatEnabled,
      pushMode: 'third-party',
      thirdPartyPush: nextThirdParty,
    });
    await refreshPushStatus({ ...config, pushMode: 'third-party', thirdPartyPush: nextThirdParty });
  };

  const handleSaveThirdPartyPush = async () => {
    if (!config) return;
    const tp = config.thirdPartyPush || { provider: 'wxpusher' as const, token: '' };
    const validation = validateThirdPartyPushConfig(tp);
    if (!validation.ok) {
      addToast(validation.error || t('auto_80f368cd'), 'error');
      return;
    }

    setLoading(true);
    try {
      await ActiveMsgStore.saveGlobalConfig({
        instantChatEnabled: config.instantChatEnabled,
        pushMode: 'third-party',
        thirdPartyPush: tp,
      });
      if (isAmsg2WorkerActive(config)) {
        await ActiveMsgClient.registerPushSubscription();
        await refresh();
        addToast(t('auto_0ffa32cc'), 'success');
      } else {
        await refreshPushStatus({ ...config, pushMode: 'third-party', thirdPartyPush: tp });
        addToast(
          config.workerUrl?.trim()
            ? t('auto_f705a762')
            : t('auto_8c130423'),
          'success',
        );
      }
      trackEvent('开启通知与推送订阅', { result: 'ok' });
    } catch (error: any) {
      addToast(error?.message || t('auto_0816ef0d'), 'error');
      trackEvent('开启通知与推送订阅', { result: readAmsgFailKind(error) });
    } finally {
      setLoading(false);
    }
  };

  const handleSendTestPush = async () => {
    setLoading(true);
    setTestPushResult('sending');
    try {
      await ActiveMsgClient.sendTestPush();
      setTestPushResult('sent');
      addToast(t('auto_309984b6'), 'success');
    } catch (error: any) {
      setTestPushResult('failed');
      addToast(error?.message || t('auto_6d48d575'), 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateSubscription = async () => {
    setLoading(true);
    try {
      // 建完浏览器订阅还要登记到 worker 上那一份用户级订阅——worker 到点读的是它，
      // 只在浏览器建订阅的话云端仍是空的，到点会抛 PUSH_SUBSCRIPTION_MISSING，
      // 而这句 toast 已经报了「准备完成」。
      await ActiveMsgClient.registerPushSubscription();
      await refresh();
      addToast(t('auto_2987498e'), 'success');
      trackEvent('开启通知与推送订阅', { result: 'ok' });
    } catch (error: any) {
      addToast(error?.message || t('auto_f8656050'), 'error');
      // 只报抛错那一刻挂上的代号（源码里写死的枚举）。错误原文可能带 push endpoint，
      // 留在 toast 和 console 里，不进上报。
      trackEvent('开启通知与推送订阅', { result: readAmsgFailKind(error) });
    } finally {
      setLoading(false);
    }
  };

  /**
   * 一键部署：只要一枚 Cloudflare API Token，把后端从零装好，装完顺手连上。
   *
   * 密钥全部在本地生成，用户不用复制粘贴任何东西。已经有的一律沿用——Master Key 换了
   * 之前排的任务全解不开，VAPID 换了浏览器现有的推送订阅会全部 403。
   *
   * Token 只在这次操作期间留在内存里，成功与否都不落盘。需要长期留着的那一份已经作为
   * secret 写进用户自己的 Worker 了（以后「更新后端」用的就是它）。
   */
  const handleOneClickDeploy = async (accountId?: string, resetExistingDatabase = false, replacement = replacementPlan, tokenInput = cfToken) => {
    const token = tokenInput.trim();
    if (!token) {
      addToast(t('auto_9ee3494e'), 'error');
      return;
    }

    setProvisioning(true);
    setProvisionError('');
    if (!replacement) setReplacementNotice('');
    setProvisionStep('');
    setStaleDatabase(null);
    try {
      const vapid = loadPushVapid();
      const result = await provisionAmsgBackend({
        token,
        accountId: replacement?.accountId || accountId || undefined,
        scriptName: replacement?.scriptName,
        replacement: replacement || undefined,
        desiredSubdomain: desiredSubdomain.trim() || undefined,
        secrets: {
          AMSG_MASTER_KEY: config?.masterKey || undefined,
          VAPID_PUBLIC_KEY: vapid.vapidPublicKey || undefined,
          VAPID_PRIVATE_KEY: vapid.vapidPrivateKey || undefined,
          VAPID_EMAIL: vapid.vapidEmail || undefined,
          AMSG_SERVER_TOKEN: config?.serverToken || undefined,
        },
        resetExistingDatabase,
        ...(config?.useRelay ? { relay: { useRelay: config.useRelay, relayToken: config.relayToken } } : {}),
        onProgress: (p: ProvisionProgress) => setProvisionStep(p.message),
      });

      if (!result.ok) {
        setProvisionStep('');
        if (result.code === 'REPLACEMENT_COMPLETED_ELSEWHERE') {
          setReplacementPlan(null); setReconfigure(null);
          setDiscoveryRequest({ token, scriptName: replacement?.scriptName || AMSG_SCRIPT_NAME });
          setCfToken(''); setExistingSetup(true); setFeatureTab('connection');
          onSelectWorkspace?.('config'); addToast(result.message, 'info');
          return;
        }
        if (result.code === 'REPLACEMENT_DRAINING') {
          setReplacementNotice(result.message);
          await ActiveMsgStore.saveGlobalConfig({ initializedAt: undefined });
          patchConfig({ initializedAt: undefined });
          return;
        }
        // 这两种不是失败，是「还差一个信息」，界面上补个输入再点一次就能接着走。
        if (result.code === 'ACCOUNT_AMBIGUOUS') {
          setProvisionAccounts(result.accounts || []);
          trackEvent('一键部署 2.0 后端', { result: '要选账号' });
          return;
        }
        if (result.code === 'SUBDOMAIN_MISSING') {
          setNeedsSubdomain(true);
          setProvisionError(result.message);
          trackEvent('一键部署 2.0 后端', { result: '要起子域名' });
          return;
        }
        if (result.code === 'DATABASE_KEY_MISSING') {
          setStaleDatabase({ accountId });
          setProvisionError(result.message);
          trackEvent('一键部署 2.0 后端', { result: '旧库缺密钥' });
          return;
        }
        if (result.code === 'SCRIPT_EXISTS' && workspaceSection) {
          setDiscoveryRequest({ token, scriptName: AMSG_SCRIPT_NAME });
          setCfToken(''); setProvisionAccounts(null);
          setExistingSetup(true); setFeatureTab('connection');
          onSelectWorkspace?.('config');
        } else {
          setProvisionError(result.message);
        }
        trackEvent('一键部署 2.0 后端', { result: '失败' });
        return;
      }

      const wasDisabled = !isAmsg2GloballyEnabled(config);
      // 先把密钥落盘（保留当前总开关状态，等 connect 握手成功后再切为开启），防止等待超时或建表失败时提前误置为已开启。
      const { secrets } = result;
      savePushVapid({
        vapidPublicKey: secrets.VAPID_PUBLIC_KEY,
        vapidPrivateKey: secrets.VAPID_PRIVATE_KEY,
        vapidEmail: secrets.VAPID_EMAIL || undefined,
      });
      // instantChatEnabled 跟着一起写：面板渲染时 config 一定不是 null（文件末尾有空值
      // 早退），读到的就是界面上当前的值，不显式带上会被这次保存冲掉。
      await ActiveMsgStore.saveGlobalConfig({
        enabled: config?.enabled,
        workerUrl: result.workerUrl,
        serverToken: secrets.AMSG_SERVER_TOKEN,
        masterKey: secrets.AMSG_MASTER_KEY,
        ...(replacement ? { initializedAt: undefined } : {}),
        instantChatEnabled: config?.instantChatEnabled,
        pushMode: config?.pushMode,
        thirdPartyPush: config?.thirdPartyPush,
      });
      patchConfig({
        workerUrl: result.workerUrl,
        serverToken: secrets.AMSG_SERVER_TOKEN,
        masterKey: secrets.AMSG_MASTER_KEY,
        ...(replacement ? { initializedAt: undefined } : {}),
      });
      savedWorkerUrlRef.current = result.workerUrl;
      savedServerTokenRef.current = secrets.AMSG_SERVER_TOKEN || '';
      // The new credentials now live in the normal connection store. A separate
      // checkpoint is only needed while cloud replacement is still in progress.
      if (replacement) { await ActiveMsgStore.saveReplacementPlan(replacement.accountId, replacement.scriptName, null); setReplacementHint(null); }

      setProvisionAccounts(null);
      setNeedsSubdomain(false);
      setCfToken('');
      setReplacementPlan(null);
      setReplacementNotice('');
      result.warnings.forEach((warning) => addToast(warning, 'info'));
      // 别在这儿说「装好了」就完事：地址还要几十秒才在各个边缘节点上生效，而上面那句
      // patchConfig 一落地，一键部署那张卡片就因为「地址已填」收起来了——进度条跟着消失，
      // 看上去像是全部办妥。用户于是去点「连接并启用」，撞上还没生效的地址。
      addToast(t('auto_b8844f7b').split('{workerUrl}').join(String(result.workerUrl)), 'success');
      trackEvent('一键部署 2.0 后端', { result: '成功' });

      // 刚建好的 workers.dev 地址要等一会儿才解析得到，等它活过来再建表。
      setProvisionStep('等待 Worker 启动…');
      const ready = await waitForWorkerReady(resolveWorkerFetchBase(result.workerUrl, config?.useRelay, config?.relayToken));
      if (!ready) {
        addToast(t('auto_c7261d03'), 'info');
        return;
      }
      setProvisionStep('正在建表…');
      const { warnings } = await ActiveMsgClient.connect();
      if (wasDisabled) onReenabledAfterConnect?.();
      await refresh();
      setVerifiedConnection({ workerUrl: result.workerUrl, serverToken: secrets.AMSG_SERVER_TOKEN || '' });
      warnings.forEach((warning) => addToast(warning.message, 'info'));
      addToast(t('auto_da160a64'), 'success');
    } catch (error: any) {
      // 报错原文只进界面，不进上报（可能带地址、账号 id）。
      setProvisionError(error?.message || '部署过程中出错了。');
      trackEvent('一键部署 2.0 后端', { result: '失败' });
    } finally {
      setProvisioning(false);
      setProvisionStep('');
    }
  };

  const handleRedeploy = async (token: string, backend: ExistingAmsgBackend) => {
    setProvisioning(true);
    try {
      const plan = await createAmsgReplacementPlan(backend);
      setReplacementHint({ accountId: plan.accountId, scriptName: plan.scriptName });
      if (!reconfigureOrigin.current) reconfigureOrigin.current = { view, step: guideStep };
      setReconfigure('review'); setVerifiedConnection(null);
      setReplacementPlan(plan); setCfToken(token); setExistingSetup(false);
      setView('guide'); setGuideStep(1); setFeatureTab('connection');
      onSelectWorkspace?.('config');
      await handleOneClickDeploy(plan.accountId, false, plan, token);
    } finally { setProvisioning(false); }
  };

  const handleConnect = async () => {
    if (!config?.workerUrl.trim()) {
      addToast(t('auto_7b91a7bc'), 'error');
      return;
    }

    setLoading(true); setVerifiedConnection(null);
    const controller = new AbortController();
    connectAbortRef.current = controller;
    try {
      const wasDisabled = !isAmsg2GloballyEnabled(config);
      await ActiveMsgStore.saveGlobalConfig({
        workerUrl: config.workerUrl,
        serverToken: config.serverToken,
        instantChatEnabled: config.instantChatEnabled,
        pushMode: config.pushMode,
        thirdPartyPush: config.thirdPartyPush,
      });
      savedWorkerUrlRef.current = config.workerUrl || '';
      savedServerTokenRef.current = config.serverToken || '';
      const { warnings } = await ActiveMsgClient.connect({ signal: controller.signal });
      if (wasDisabled) onReenabledAfterConnect?.();
      await refresh();
      setVerifiedConnection({ workerUrl: config.workerUrl, serverToken: config.serverToken || '' });
      // 从「直接填 Worker 地址」连上的：引导停在第 0 步，不收起的话会掉进介绍页。
      if (manualConnect) { setManualConnect(false); setView('panel'); }
      addToast(t('auto_da160a64'), 'success');
      // 连上了但有一块是哑的（最典型是 VAPID 没配齐：任务建得成、到点一条都推不出去，
      // 而界面上没有任何异常）。这类问题用户自己发现不了，连接这一刻不说就没人说了。
      warnings.forEach((warning) => addToast(warning.message, 'info'));
      // 只报「这次连接成没成 / 卡在哪一类」。连接串 / tenantToken / 错误原文一概不带，
      // 也不报「之前配没配过 tenant」——那等于把两项凭据的配置状态压成一位发出去。
      // 失败代号是抛错时按 HTTP 状态挂上的字面量（见 activeMsgClient 的 AmsgFailKind），
      // 分开是因为「密钥对不上」和「D1 没绑」要用户去改的地方完全不同。
      trackEvent('连接并启用主动消息 2.0', { result: 'ok' });
    } catch (error: any) {
      // 用户自己点的取消不算失败，也不进统计：取消的人多半是网差，混进失败会冲淡真正的故障分布。
      if (controller.signal.aborted) addToast(t('auto_e0d339a0'), 'info');
      else {
        addToast(error?.message || t('auto_c4fae39f'), 'error');
        trackEvent('连接并启用主动消息 2.0', { result: readAmsgFailKind(error) });
      }
    } finally {
      if (connectAbortRef.current === controller) connectAbortRef.current = null;
      setLoading(false);
    }
  };

  const handleRestoreConnection = async (connection: AmsgConnection) => {
    const wasDisabled = !isAmsg2GloballyEnabled(config);
    if (savedWorkerUrlRef.current && savedWorkerUrlRef.current !== connection.workerUrl) rememberDetachedWorker(savedWorkerUrlRef.current);
    const restored = { ...config, ...connection, initializedAt: undefined, instantChatSupported: undefined, workerBundleVersion: undefined, anthropicMessagesSupported: undefined, anthropicMessagesWorkerUrl: undefined };
    await ActiveMsgStore.saveGlobalConfig(restored);
    savedWorkerUrlRef.current = connection.workerUrl;
    savedServerTokenRef.current = connection.serverToken || '';
    setConfig(restored);
    // Only this explicit action registers this device; preview/discovery never changes a subscription.
    const { warnings } = await ActiveMsgClient.connect();
    if (wasDisabled) onReenabledAfterConnect?.();
    warnings.forEach(warning => addToast(warning.message, 'info'));
    await refresh();
    setExistingSetup(false);
    if (reconfigure === 'review') {
      setVerifiedConnection({ workerUrl: connection.workerUrl, serverToken: connection.serverToken || '' });
      setGuideStep(2); setView('guide');
    } else setView('panel');
  };

  /**
   * 让后端自己更新到最新版本。
   *
   * 三种装法（fork 后连 Git / Deploy 按钮 / 找人代配）此前更新方式各不相同，最麻烦的一种
   * 要在两个网站之间倒腾一个几百 KB 的文件。有了这个按钮都变成点一下。
   *
   * 更新成功后接着跑一次「连接并验证」（POST /init-tenant，幂等）。
   *
   * 这一步不是可有可无的收尾：新版后端可能带了新的表结构，而 D1 的建表只在这个端点里做。
   * 少了它，Worker 代码是新的、库还是旧的，cron 每分钟静默失败，主动消息整个停摆——
   * 而界面上一切正常，用户完全看不出来（这个坑踩过）。让「更新」自己把它带上，
   * 就不必指望每个人都记得再手动点一次。
   *
   * 失败不改判这次更新：代码确实已经换上了，只是库没跟上。分开报，用户才知道该点哪个。
   */
  /** 自动更新近况那一行；没能力（没钥匙）时是 null。 */
  const autoUpdateText = describeAmsgSelfUpdate(workerVersion?.autoUpdate ?? null);

  const handleSelfUpdateWorker = async () => {
    setLoading(true);
    try {
      const result = await ActiveMsgClient.selfUpdateWorker();
      if (result.ok) {
        setSelfUpdateHash(result.bundleHash || '');
        setAttachOpen(false);
        addToast(result.message, 'success');
        try {
          await ActiveMsgClient.connect();
          await refresh();
        } catch (error: any) {
          addToast(
            `后端已更新，但紧接着的验证没过：${error?.message || '未知原因'}。手动点一下「重新连接并验证」。`,
            'error',
          );
        }
      } else {
        addToast(result.message, result.supported ? 'error' : 'info');
        // 「缺 CF_API_TOKEN」是这里唯一能就地解决的一种：露出补装那一块，
        // 用户粘一枚 token 就好，不用去 Cloudflare 面板加变量。
        if (result.code === 'CF_TOKEN_MISSING') setAttachOpen(true);
      }
      trackEvent('更新后端 Worker', {
        result: result.ok ? 'ok' : result.supported ? 'failed' : 'unsupported',
      });
    } catch (error: any) {
      addToast(error?.message || t('auto_2ea3157c'), 'error');
      trackEvent('更新后端 Worker', { result: 'failed' });
    } finally {
      setLoading(false);
    }
  };

  /**
   * 暂停 / 恢复后台任务：让 Worker 摘掉或加回自己的 cron trigger（见 worker/amsg/src/cronTrigger.ts）。
   *
   * 暂停期间到点的任务不发。恢复后晚到一小时以内的补发，超过的作废或跳到下一次，阈值是上游 amsg-server 的过期判定（STALE_AFTER_MS，60 分钟）。
   * 走 GitHub 的 Sync fork 重新部署会按 wrangler.toml 把 cron 加回来，所以这不是永久开关。
   */
  const applyCronTrigger = async (enabled: boolean) => {
    setPauseConfirmOpen(false);
    setLoading(true);
    const action = enabled ? 'resume' : 'pause';
    try {
      const result = await ActiveMsgClient.setCronTriggerEnabled(enabled);
      if (result.ok) {
        setCronState({ kind: 'known', enabled });
        addToast(result.message, 'success');
      } else {
        addToast(result.message, 'error');
        // 缺 CF_API_TOKEN 是这里唯一能就地解决的一种，跟自更新一样露出补钥匙那一块。
        if (result.code === 'CF_TOKEN_MISSING') setAttachOpen(true);
      }
      trackEvent('暂停后台任务', { action, result: result.ok ? 'ok' : 'failed' });
    } catch (error: any) {
      addToast(error?.message || (enabled ? t('auto_188d7fe5') : t('auto_f377ccce')), 'error');
      trackEvent('暂停后台任务', { action, result: 'failed' });
    } finally {
      setLoading(false);
    }
  };

  /** 暂停要先确认（点错一下角色就全哑了），恢复直接做。 */
  const handleCronTriggerClick = () => {
    if (!cronState) return;
    if (cronState.kind === 'token-missing') {
      // 钥匙还没装，先把补装那一块露出来；装好之后再点就能真的暂停了。
      addToast(cronState.message || t('auto_d0757f4b'), 'info');
      setAttachOpen(true);
      return;
    }
    if (cronState.enabled) setPauseConfirmOpen(true);
    else void applyCronTrigger(true);
  };

  /**
   * 给已经装好的后端补上「自己更新自己」的钥匙。
   *
   * 只写 CF_API_TOKEN / CF_SCRIPT_NAME 两条密钥，不碰脚本也不碰别的绑定——手动部署的
   * 用户，前端手里根本没有他们的 Master Key，走重传那条路会把密钥抹掉。
   */
  const handleAttachUpdateKey = async (accountId?: string) => {
    const token = attachToken.trim();
    if (!token) {
      addToast(t('auto_9ee3494e'), 'error');
      return;
    }
    if (!config?.workerUrl.trim()) {
      addToast(t('auto_a34c82a1'), 'error');
      return;
    }

    setAttaching(true);
    setAttachError('');
    try {
      const result = await attachUpdateCapability({
        token,
        workerUrl: config.workerUrl,
        scriptName: attachScriptName.trim() || undefined,
        accountId,
        ...(config.useRelay ? { relay: { useRelay: config.useRelay, relayToken: config.relayToken } } : {}),
      });

      if (!result.ok) {
        if (result.code === 'SCRIPT_NAME_UNKNOWN') {
          setAttachNeedsScriptName(true);
          setAttachError(result.message);
          trackEvent('补装后端更新能力', { result: '要填Worker名' });
          return;
        }
        if (result.code === 'ACCOUNT_AMBIGUOUS') {
          setAttachAccounts(result.accounts || []);
          trackEvent('补装后端更新能力', { result: '要选账号' });
          return;
        }
        setAttachError(result.message);
        trackEvent('补装后端更新能力', { result: '失败' });
        return;
      }

      setAttachToken('');
      setAttachAccounts(null);
      setAttachNeedsScriptName(false);
      addToast(t('auto_7d7540c6'), 'success');
      trackEvent('补装后端更新能力', { result: '成功' });
      // 钥匙一到位，暂停后台任务那个按钮也能用了，重新问一次它的状态。
      void ActiveMsgClient.getCronTriggerState().then(applyCronTriggerState);
    } catch (error: any) {
      setAttachError(error?.message || '装钥匙时出错了。');
      trackEvent('补装后端更新能力', { result: '失败' });
    } finally {
      setAttaching(false);
    }
  };

  // 手动配置用：把打包好的 Worker 代码复制出来，贴进 CF 后台的 Edit code。
  const handleCopyWorkerBundle = async () => {
    try {
      await ActiveMsgClient.copyWorkerBundleToClipboard();
      addToast(t('auto_5302ea6f'), 'success');
      trackEvent('复制 2.0 Worker 代码', { result: 'ok' });
    } catch (error: any) {
      addToast(`复制失败（${error?.message || error}）。也可以从仓库 worker/amsg/worker.bundle.js 获取。`, 'error');
      // 剪贴板 API 在非 HTTPS / 部分 WebView 里会直接抛，这条就是那批人的规模。
      trackEvent('复制 2.0 Worker 代码', { result: 'failed' });
    }
  };

  /**
   * 复制密钥时带不带 `变量名=` 前缀，看 Worker 地址填了没：
   * 空着 = 还没装后端，用户要去 Cloudflare 的 Variables and secrets 里新建变量，
   * 给整行最省事（粘一行进去会自动拆成名字和值两栏，不用对着抄名字）；
   * 填了 = 后端早装好了，这会儿是回来改某一项的值，光标就停在值那一栏，
   * 整行粘进去会把变量名一起写成值。
   */
  const copyWholeEnvLine = !config?.workerUrl?.trim();

  /**
   * 把刚生成的密钥交给用户：存进 state 供展示 + 尽量复制到剪贴板。
   * 输入框是 password 型看不见内容，所以生成时必须把值显示出来，
   * 否则「把同样的值填进 Worker 环境变量」这一步没法做。
   * 剪贴板不可用时用户是从下方手抄的，所以展示的那份要和复制的一模一样。
   */
  const revealAndCopy = async (value: string, reveal: (v: string) => void, envName: string) => {
    const text = copyWholeEnvLine ? `${envName}=${value}` : value;
    reveal(text);
    try {
      await navigator.clipboard.writeText(text);
      addToast(
        copyWholeEnvLine
          ? t('auto_e24320ee').split('{envName}').join(String(envName))
          : t('auto_c2215179').split('{envName}').join(String(envName)),
        'success',
      );
    } catch {
      addToast(copyWholeEnvLine ? t('auto_219656e2') : t('auto_55f1b0cf'), 'info');
    }
  };

  /**
   * 本机那份 Master Key 立刻落盘，不走地址/共享密钥的去抖自动保存。它只是副本（Worker 上的读不回来），
   * 用处是连接码带给新设备、一键部署重装时沿用；有了它，一键部署会直接沿用旧库，所以填错的代价是旧数据解不开。
   */
  const saveMasterKey = async (raw: string) => {
    // 手动教程默认复制「变量名=值」整行，粘回来时把变量名去掉。
    const masterKey = raw.trim().replace(/^AMSG_MASTER_KEY\s*=\s*/, '').trim() || undefined;
    patchConfig({ masterKey });
    await ActiveMsgStore.saveGlobalConfig({ masterKey });
    // Worker 对非 64 位 hex 也照跑（见 inspectWorkerEnv），所以这里只提醒不拦。
    if (masterKey && !/^[0-9a-f]{64}$/i.test(masterKey)) {
      addToast(t('auto_836288d7'), 'info');
    }
  };

  const handleGenerateMasterKey = async () => {
    if (config?.masterKey) {
      const ok = await requestConfirm({
        title: tx('重新生成主密钥？'),
        message: tx('会覆盖本机存的那份主密钥。新的那把要同步填到 Cloudflare Worker 的 AMSG_MASTER_KEY；Worker 换成新的之后，用旧主密钥加密的云端任务和数据都解不开。'),
        confirmText: tx('确认重新生成'),
        variant: 'warning',
      });
      if (!ok) return;
    }
    // 只报「生成了哪一个」，密钥本体不进上报。
    trackEvent('生成 2.0 Worker 密钥', { which: 'master_key' });
    const masterKey = ActiveMsgClient.generateMasterKey();
    await saveMasterKey(masterKey);
    return revealAndCopy(masterKey, setGeneratedMasterKey, 'AMSG_MASTER_KEY');
  };

  /**
   * 开关即时对话。直接落盘而不是走那条 1 秒去抖的自动保存：开关是一次明确的动作，
   * 点完立刻生效（下一条消息就按新路走），而不是「点完还得等一下」。
   */
  const handleToggleInstantChat = async () => {
    const next = !(config && isInstantChatSwitchedOn(config));
    // 开了又关是这条路上最值钱的信号：能开、开过、然后放弃了，跟「压根没开」不是一回事。
    trackEvent('切换即时对话', { action: next ? '开' : '关' });
    patchConfig({ instantChatEnabled: next });
    await ActiveMsgStore.saveGlobalConfig({ instantChatEnabled: next });
    if (next) showInstantChatSendHelp('cloud', true);
    addToast(next ? t('auto_fde05ca0') : t('auto_87a1b193'), 'success');
  };

  /**
   * 日程 / 人格模拟 / 梦境的「云端生成」「完成时通知」。和私聊开关一样点完立刻落盘；
   * saveGlobalConfig 只做浅合并，所以把整份 cloudGen 合好再写，别的功能的开关原样带上。
   */
  const handleCloudGenChange = async (purpose: CloudGenPurpose, patch: Partial<CloudGenFeatureSwitches>) => {
    trackCloudGenSwitch(purpose, patch);
    const next = mergeCloudGenSwitch(config?.cloudGen, purpose, patch);
    patchConfig({ cloudGen: next });
    await ActiveMsgStore.saveGlobalConfig({ cloudGen: next });
  };

  const handleGenerateServerToken = async () => {
    const hasExisting = Boolean(
      config?.serverToken?.trim()
      || savedServerTokenRef.current.trim()
      || (config?.initializedAt && config?.workerUrl?.trim()),
    );
    if (hasExisting) {
      const ok = await requestConfirm({
        title: tx('重新生成共享密钥？'),
        message: tx('生成新密钥会覆盖当前共享密钥。在把新密钥同步更新到 Cloudflare Worker 的 AMSG_SERVER_TOKEN 之前，现有 Worker 的请求都会返回 401。'),
        confirmText: tx('确认重新生成'),
        variant: 'warning',
      });
      if (!ok) return;
    }
    const token = generateClientToken();
    patchConfig({ serverToken: token });
    trackEvent('生成 2.0 Worker 密钥', { which: 'server_token' });
    return revealAndCopy(token, setGeneratedServerToken, 'AMSG_SERVER_TOKEN');
  };

  if (!config) {
    return (
      <SettingsDetailPage isOpen={isOpen} hidden={covered} title={t('auto_3e4b9f8d')} onClose={onClose}>
        <div className="space-y-3 text-sm text-slate-600">
          <p role={configLoadError ? 'alert' : 'status'}>
            {configLoadError || t('auto_ccf9f021')}
          </p>
          {configLoadError ? (
            <button
              type="button"
              onClick={() => void refresh().catch(() => {})}
              className="w-full py-2.5 bg-primary text-white font-bold rounded-xl active:scale-95 transition-transform"
            >{t('auto_990f20d4')}</button>
          ) : null}
        </div>
      </SettingsDetailPage>
    );
  }

  const isConnected = Boolean(config.initializedAt && config.workerUrl?.trim());
  const reconfigureVerified = verifiedConnection?.workerUrl === config.workerUrl
    && verifiedConnection?.serverToken === (config.serverToken || '');
  const canContinueConnection = isConnected && !replacementPlan && (reconfigure !== 'review' || reconfigureVerified);
  const globallyEnabled = isAmsg2GloballyEnabled(config);
  const globallyPaused = Boolean(config.workerUrl?.trim()) && !globallyEnabled;
  const instantChatOn = isInstantChatSwitchedOn(config);

  const handleToggleMasterSwitch = async () => {
    if (loading) return;
    const next = !globallyEnabled;
    setLoading(true);
    try {
      if (onToggleGlobalEnabled) {
        await onToggleGlobalEnabled(next);
      } else {
        const res = await setAmsg2GlobalEnabled(next, { realtimeConfig });
        if (!res.ok) {
          addToast(
            res.errorMessage || t('auto_39201398'),
            'error',
          );
        } else {
          addToast(
            res.cronNotice || (next ? t('auto_853773e5') : t('auto_2808d6c5')),
            res.cronNotice ? 'info' : 'success',
          );
        }
      }
      await refresh();
    } finally {
      setLoading(false);
    }
  };

  // 体检：探测结果 + 「这台设备订阅了没」这个只有前端知道的事实，红绿灯判定全在
  // amsgDiagnostics 那份纯函数里（那边有回归测试钉着）。
  const diagnosticRows = diagnosticsProbe && pushStatus
    ? buildAmsgDiagnosticRows({
      probe: diagnosticsProbe,
      localPushSubscribed: Boolean(pushStatus?.hasSubscription),
      pushMode: config.pushMode,
      // 跟任务卡片同一种写法：cron 一分钟一跳，秒位没有意义。
      formatTime: (atMs) => formatTaskTime(atMs),
      tickReport: tickReportResult,
      // 用户自己暂停了后台任务的话，任务攒着是意料之中，那一行不能报成触发器坏了。
      cronPaused: cronState?.kind === 'known' && !cronState.enabled,
    })
    : [];
  const diagnosticLevel = diagnosticRows.length ? summarizeAmsgDiagnostics(diagnosticRows) : 'unknown';

  const instantChatBlocker = globallyPaused
    ? null
    : resolveInstantChatBlocker({
      connected: isConnected,
      pushSubscribed: Boolean(pushStatus?.hasSubscription),
      workerSupportsInstantChat: instantChatSupported,
    });
  const instantChatBlockedReason = globallyPaused
    ? '总开关已暂停，当前聊天在本机生成；恢复总开关后回到云端生成。'
    : isConnected && checkingPush
      ? '正在检查推送状态…'
      : isConnected && pushCheckError
        ? '暂时无法确认推送状态，请先重试推送检查。'
        : instantChatBlocker ? INSTANT_CHAT_BLOCKER_HINTS[instantChatBlocker] : '';

  // ── 各块的内容 ──────────────────────────────────────────────────────────────
  // 引导和六个横向分区共用同一份内容；切换分区不保存、重载或重置表单。

  /* 体检。主动消息坏掉的那几种方式在界面上全是隐形的：D1 没绑、表结构是旧的、
     VAPID 没配、云端没登记收件设备——任务照建、面板照常，就是一条都不发。
     Worker 的 /debug 一直算得出这些，这里只是把它摆到看得见的地方。 */
  const diagnosticsCard = isAmsg2WorkerActive(config) ? (
          <div className="amsg-diagnostics space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex-1 flex items-center justify-between gap-2 text-left">
                <span className="flex items-center gap-2">
                  <span className="font-bold text-slate-700">{t('auto_6c9c228c')}</span>
                  {diagnosticRows.length ? (
                    <span className={`text-xs font-bold ${DIAGNOSTIC_STYLES[diagnosticLevel].text}`}>
                      {diagnosticLevel === 'ok' ? t('auto_731e868b') : diagnosticLevel === 'bad' ? t('auto_ec02351e') : diagnosticLevel === 'warn' ? t('auto_3646f4d9') : t('auto_3dc87c2b')}
                    </span>
                  ) : null}
                </span>
              </div>
                <button
                  type="button"
                  onClick={() => void runDiagnostics()}
                  disabled={diagnosing}
                  className="shrink-0 px-3 py-1.5 text-[11px] rounded-xl font-bold bg-white border border-slate-200 text-slate-600 active:scale-95 transition-transform disabled:opacity-50"
                >
                  {diagnosing ? t('auto_5fc65af5') : t('auto_4fab9865')}
                </button>
            </div>

            {diagnosticRows.length ? (
              <div className="space-y-2">
                {diagnosticRows.map((row) => {
                  const style = DIAGNOSTIC_STYLES[row.level];
                  return (
                    <div key={row.key}>
                      <div className="flex items-center gap-2">
                        <span className={`shrink-0 w-1.5 h-1.5 rounded-full ${style.dot}`} />
                        <span className="flex-1 text-xs font-bold text-slate-600">{row.label}</span>
                        <span className={`shrink-0 text-[11px] font-bold ${style.text}`}>{style.word}</span>
                      </div>
                      {/* 正常的行不展开说明：全绿时这一列要短到能一眼扫完。 */}
                      {row.level === 'ok' ? null : (
                        <p className="mt-1 pl-3.5 text-[11px] leading-relaxed text-slate-500 whitespace-pre-line">
                          {row.detail}
                        </p>
                      )}
                      {/* 逐条细目（比如每条到点没发的任务现在算哪种情况）。报错原文默认收着：
                          多半很长，摊开会把整块体检撑满，但排查时又必须看得到原话。 */}
                      {row.level === 'ok' || !row.items?.length ? null : (
                        <div className="mt-1.5 pl-3.5 space-y-1.5">
                          {row.items.map((item, index) => (
                            <div key={index} className="border-l-2 border-slate-100 pl-2 text-[11px] leading-relaxed text-slate-500">
                              <p className="whitespace-pre-line">{item.text}</p>
                              {item.raw ? (
                                <details className="amsg-details mt-0.5">
                                  <summary className="text-[10px] font-bold text-slate-400">{t('auto_4d69dbdf')}<AmsgIcon name="chevron" className="amsg-details-chevron" /></summary>
                                  <pre className="mt-1 whitespace-pre-wrap break-all font-mono text-[10px] leading-relaxed text-slate-500 bg-slate-50 rounded-lg p-2 select-text">
                                    {item.raw}
                                  </pre>
                                </details>
                              ) : null}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs leading-relaxed text-slate-400">
                {checkingPush ? t('auto_53536f91')
                  : pushCheckError ? t('auto_1bb6c227')
                  : diagnosing ? t('auto_acb996b5') : t('auto_ab6330c4')}
              </p>
            )}
          </div>
  ) : null;

  // Existing connections keep their maintenance view; explicit replacements
  // retain this card until the stopped backend has safely been activated.
  const deployCard = config.workerUrl?.trim() && !replacementPlan ? null : (
        <div className="amsg-deploy-form space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-slate-700">{replacementPlan ? t('auto_117a79ed').split('{scriptName}').join(String(replacementPlan.scriptName)) : t('auto_ee74f431')}</span>
            <span className="shrink-0 text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">{t('auto_85c0e2ad')}</span>
          </div>

          {replacementNotice && <p role="status" className="amsg-form-notice">{replacementNotice}</p>}
          {!replacementNotice && <><p className="text-xs leading-relaxed text-slate-500">{t('auto_fc918383')}</p>

          <div className="amsg-permissions space-y-1.5">
            <p className="text-[11px] leading-relaxed text-slate-500">
              <strong>Create Token</strong>{' '}{t('auto_463912ea')}{' '}<strong>Start from scratch</strong> → <strong>Start with an Account policy</strong>{t('auto_03ce1861')}</p>
            <ul className="text-[11px] leading-relaxed text-slate-500 space-y-0.5 list-disc list-outside pl-4">
              <li><code className="font-mono">Workers Scripts</code>{' '}{t('auto_94ad7096')}</li>
              <li><code className="font-mono">D1</code>{' '}{t('auto_94ad7096')}</li>
              <li><code className="font-mono">Account Settings</code>{' '}{t('auto_ca356ff4')}</li>
            </ul>
            <p className="text-[11px] leading-relaxed text-slate-500">{t('auto_f036295a')}{' '}<strong>Continue to summary</strong>{t('auto_b720030a')}{' '}<strong>Create Token</strong>{t('auto_6d104428')}</p>
            <div className="flex flex-wrap gap-x-4 mt-1">
              <a
                href={CF_TOKEN_URL}
                target="_blank"
                rel="noreferrer"
                onClick={() => trackEvent('打开 2.0 部署外链', { target: 'CF面板' })}
                className="inline-block text-[11px] font-bold text-primary"
              >{t('auto_b49e997f')}</a>
              <a
                href={CF_TOKEN_TUTORIAL_URL}
                target="_blank"
                rel="noreferrer"
                onClick={() => trackEvent('打开 2.0 部署外链', { target: 'Token图文教程' })}
                className="inline-block text-[11px] font-bold text-primary"
              >{t('auto_0d424436')}</a>
            </div>
          </div>

          </>}
          <ApiSecretInput
            value={cfToken}
            onApply={next => setCfToken(next)}
            placeholder={t('auto_197f63d2')}
            className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-primary"
          />

          {provisionAccounts?.length ? (
            <div className="space-y-1.5">
              <p className="text-[11px] font-bold text-slate-600">{t('auto_225aa9ba')}</p>
              {provisionAccounts.map((account) => (
                <button
                  key={account.id}
                  type="button"
                  disabled={provisioning}
                  onClick={() => void handleOneClickDeploy(account.id)}
                  className="w-full px-3 py-2.5 rounded-xl text-xs font-bold bg-white border border-slate-200 text-slate-600 text-left active:scale-95 transition-transform disabled:opacity-50"
                >
                  {account.name}
                </button>
              ))}
            </div>
          ) : null}

          {needsSubdomain ? (
            <div className="space-y-1.5">
              <p className="text-[11px] font-bold text-slate-600">{t('auto_0c764982')}</p>
              <ApiInput
                type="text"
                value={desiredSubdomain}
                onChange={(e) => setDesiredSubdomain(e.target.value)}
                placeholder={t('auto_df1404ca')}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-primary"
              />
              <p className="text-[11px] leading-relaxed text-slate-400">{t('auto_d30a0171')}<code className="font-mono">{t('auto_f16a6ce8')}</code>{t('auto_73d247fc')}</p>
            </div>
          ) : null}

          <button
            type="button"
            disabled={provisioning || !cfToken.trim()}
            onClick={() => void handleOneClickDeploy()}
            className="w-full py-3 rounded-xl text-sm font-bold bg-primary text-white active:scale-95 transition-transform disabled:opacity-50"
          >
            {provisioning ? provisionStep || t('auto_bc367236') : replacementNotice ? t('auto_acebc7ad') : t('auto_dfeb5a7d')}
          </button>

          {provisionError ? (
            <p className="text-[11px] leading-relaxed text-rose-600 whitespace-pre-line">{provisionError}</p>
          ) : null}

          {staleDatabase ? (
            <button
              type="button"
              disabled={provisioning || !cfToken.trim()}
              onClick={async () => {
                const ok = await requestConfirm({
                  title: tx('清空旧数据库并继续部署？'),
                  message: tx('旧数据库里的数据会全部清掉（已排的主动消息、云端保存的角色状态和凭据），清了找不回来。'),
                  confirmText: tx('清空并部署'),
                  variant: 'danger',
                });
                if (!ok) return;
                void handleOneClickDeploy(staleDatabase.accountId, true);
              }}
              className="w-full py-2.5 rounded-xl text-xs font-bold bg-white border border-rose-300 text-rose-600 active:scale-95 transition-transform disabled:opacity-50"
            >{t('auto_090bb9db')}</button>
          ) : null}

          <p className="text-[10px] leading-relaxed text-slate-400">{t('auto_17fab816')}<strong>{t('auto_2f881cc8')}</strong>{' '}{t('auto_8bcd88c1')}</p>

          {/* 手动配置只给明确选了这条路的人看：入口做成一行浅色小字，平时所有人都走上面的一键部署。 */}
          {!replacementPlan && <button
            type="button"
            onClick={() => setManualSetupOpen((prev) => {
              // 只在展开时记一笔：收起也记的话同一个人会被数两次。
              if (!prev) trackEvent('展开 2.0 部署指引', { mode: '手动配置' });
              return !prev;
            })}
            className="w-full flex items-center justify-between text-left text-[11px] font-bold text-slate-400"
          >
            <span>{t('auto_f3bdb144')}</span>
            <span>{manualSetupOpen ? t('auto_5d581564') : t('auto_b0e24833')}</span>
          </button>}

          {manualSetupOpen && !replacementPlan ? (
            <div className="space-y-2.5">
              <p className="text-[11px] leading-relaxed text-slate-500">{t('auto_576a2f4a')}</p>
              <a
                href={MANUAL_SETUP_TUTORIAL_URL}
                target="_blank"
                rel="noreferrer"
                onClick={() => trackEvent('打开 2.0 部署外链', { target: '手动配置教程' })}
                className="block w-full py-2.5 rounded-xl text-xs font-bold bg-white border border-slate-200 text-slate-600 text-center active:scale-95 transition-transform"
              >{t('auto_f039e49b')}</a>
              <button
                type="button"
                onClick={() => void handleCopyWorkerBundle()}
                className="w-full py-2.5 rounded-xl text-xs font-bold bg-white border border-slate-200 text-slate-600 active:scale-95 transition-transform"
              >{t('auto_80e4eb92')}</button>
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-2.5 text-xs">
                <p className="font-bold text-slate-700">{t('auto_bb672374')}</p>

                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <code className="font-mono text-[11px] text-slate-600">AMSG_MASTER_KEY</code>
                    <button
                      type="button"
                      onClick={() => void handleGenerateMasterKey()}
                      className="shrink-0 px-3 py-1.5 text-[11px] rounded-xl font-bold bg-white border border-slate-200 text-slate-600 active:scale-95 transition-transform"
                    >{t('auto_fc8575e0')}</button>
                  </div>
                  {generatedMasterKey ? (
                    <SecretReveal value={generatedMasterKey} />
                  ) : (
                    <p className="text-[11px] text-slate-400">{t('auto_5534a4d6')}{copyWholeEnvLine
                        ? <>{t('auto_9b13c75d')}{' '}<code className="font-mono">{t('auto_c7071fdd')}</code>{' '}{t('auto_0c2b876c')}</>
                        : <>{t('auto_2281a2c2')}</>}
                    </p>
                  )}
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <code className="font-mono text-[11px] text-slate-600">VAPID_EMAIL / PUBLIC_KEY / PRIVATE_KEY</code>
                    {onOpenVapid ? (
                      <button
                        type="button"
                        onClick={onOpenVapid}
                        className="shrink-0 px-3 py-1.5 text-[11px] rounded-xl font-bold bg-white border border-slate-200 text-slate-600 active:scale-95 transition-transform"
                      >{t('auto_4db2e0a4')}</button>
                    ) : null}
                  </div>
                  <p className="text-[11px] text-slate-400">{t('auto_17d80766')}<strong>{t('auto_9e4bf51d')}</strong>{t('auto_9b21ebc5')}</p>
                </div>

                <div className="space-y-1">
                  <code className="font-mono text-[11px] text-slate-600">{t('auto_f12ff956')}</code>
                  <p className="text-[11px] text-slate-400">{t('auto_6be6bcf9')}</p>
                </div>
              </div>
            </div>
          ) : null}
        </div>
  );

  // 数据边界放在打开时的确认弹窗里（relayConfirmDialog），这里只留一句用途
  const relayToggle = (
    <div className="bg-white/70 border border-slate-200 rounded-2xl px-4 py-3 space-y-3">
      <label className="flex items-start gap-3">
        <input
          type="checkbox"
          checked={relayAllowed && !!config.useRelay}
          disabled={!relayAllowed}
          onChange={(event) => handleToggleRelay(event.target.checked)}
          className="mt-0.5 shrink-0 accent-primary disabled:opacity-40"
        />
        <span className="space-y-1">
          <span className="block text-xs font-bold text-slate-700">{t('auto_62bf2a72')}</span>
          <span className="block text-[11px] leading-relaxed text-slate-400">{t('auto_4605a2b4')}</span>
          {relayDeployment === 'other' ? (
            <span className="block text-[11px] leading-relaxed text-amber-600">{t('auto_6c05a581')}</span>
          ) : null}
          {relayAllowed && config.useRelay && config.workerUrl?.trim() && !canRelayWorkerUrl(config.workerUrl) ? (
            <span className="block text-[11px] leading-relaxed text-amber-600">{t('auto_af0e47c8')}</span>
          ) : null}
        </span>
      </label>
      {relayAllowed && config.useRelay ? (
        <label className="block space-y-1.5">
          <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-1">{t('auto_832f314d')}</span>
          <ApiSecretInput
            value={config.relayToken || ''}
            onApply={next => void saveRelayToken(next)}
            placeholder={t('auto_23f1a4ee')}
            className="w-full bg-white border border-slate-200 rounded-2xl px-4 py-3 text-xs font-mono"
          />
          {!isRelayTokenWellFormed(config.relayToken) ? (
            <span className="block text-[11px] leading-relaxed text-amber-600 pl-1">{t('auto_0af8d90c')}</span>
          ) : relayUsage?.kind === 'ok' ? (
            <span className="block text-[11px] leading-relaxed text-slate-500 pl-1">{tx('近 30 天：上传')}{' '}{formatBytes(relayUsage.last30.up) || '0 B'}{' '}{tx('· 下载')}{' '}{formatBytes(relayUsage.last30.down) || '0 B'}{' '}{tx('· {requests} 次请求', { requests: relayUsage.last30.requests })}</span>
          ) : relayUsage?.kind === 'invalid-token' ? (
            <span className="block text-[11px] leading-relaxed text-amber-600 pl-1">{t('auto_dc3a7b3a')}</span>
          ) : relayUsage?.kind === 'error' ? (
            <span className="block text-[11px] leading-relaxed text-slate-400 pl-1">{t('auto_c1818a6d')}</span>
          ) : null}
        </label>
      ) : null}
    </div>
  );

  const workerBody = (
    <>
          {workerOutdated ? (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3 text-xs leading-relaxed text-amber-700">{t('auto_020fdf16')}<strong>{t('auto_c1389789')}</strong>{t('auto_91da5b50')}</div>
          ) : null}

          <div>
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 block pl-1">{t('auto_be67938f')}</label>
            <ApiInput
              type="text"
              value={config.workerUrl}
              onChange={(event) => patchConfig({ workerUrl: event.target.value })}
              placeholder={t('auto_1fb2f872')}
              className="w-full bg-white/70 border border-slate-200 rounded-2xl px-4 py-3 text-xs font-mono"
            />
            <a
              href={DIRECT_CONNECT_TUTORIAL_URL}
              target="_blank"
              rel="noreferrer"
              onClick={() => trackEvent('打开 2.0 部署外链', { target: '直连教程' })}
              className="mt-2 flex items-center justify-between text-[11px] font-bold text-slate-400"
            >
              <span>{t('auto_caba8e82')}</span>
              <span>↗</span>
            </a>
          </div>

          {relayToggle}

          {/*
            共享密钥默认收着：一键部署会自己生成并填好，跟 Worker 上的 AMSG_SERVER_TOKEN 是同一串。
            这里一改（尤其是误点「随机」）两边就对不上，之后每个请求都 401。只有手动配置或
            从别的设备搬过来的人才需要动它，所以入口做成一行浅色小字，点开才有输入框。
          */}
          <div className="space-y-2">
            <button
              type="button"
              aria-expanded={serverTokenOpen}
              onClick={() => setServerTokenOpen((prev) => !prev)}
              className="w-full flex items-center justify-between text-left text-[11px] font-bold text-slate-400 pl-1"
            >
              <span>{tx('共享密钥 ·')}{' '}{config.serverToken ? t('auto_34ade43b') : t('auto_e7149333')}</span>
              <span>{serverTokenOpen ? t('auto_5d581564') : t('auto_b0e24833')}</span>
            </button>
            {serverTokenOpen ? (
              <>
                <p className="text-[11px] leading-relaxed text-slate-400 pl-1">{t('auto_efec6a9d')}</p>
                <div className="flex gap-2">
                  <ApiSecretInput
                    value={config.serverToken || ''}
                    onApply={next => patchConfig({ serverToken: next })}
                    placeholder={t('auto_6b3e5269')}
                    className="flex-1 bg-white/70 border border-slate-200 rounded-2xl px-4 py-3 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => void handleGenerateServerToken()}
                    className="shrink-0 px-3 py-2.5 text-xs rounded-xl font-bold bg-white border border-slate-200 text-slate-600 active:scale-95 transition-transform"
                  >{t('auto_834fd63c')}</button>
                </div>
                {generatedServerToken ? (
                  <SecretReveal value={generatedServerToken} className="mt-1.5" />
                ) : null}
              </>
            ) : null}
          </div>

          {/*
            主密钥同样默认收着。一键部署自动存好；手动部署的人在这里补一份本机副本，
            连接码才带得过去，以后改走一键部署也会沿用这把而不是被拦下。「随机」给新装或
            要换主密钥的人用，本机已有一份时先确认，因为 Worker 换成新的之后旧数据解不开。
          */}
          <div className="space-y-2">
            <button
              type="button"
              aria-expanded={masterKeyOpen}
              onClick={() => setMasterKeyOpen((prev) => !prev)}
              className="w-full flex items-center justify-between text-left text-[11px] font-bold text-slate-400 pl-1"
            >
              <span>{tx('主密钥 ·')}{' '}{config.masterKey ? t('auto_34ade43b') : t('auto_e7149333')}</span>
              <span>{masterKeyOpen ? t('auto_5d581564') : t('auto_b0e24833')}</span>
            </button>
            {masterKeyOpen ? (
              <>
                <p className="text-[11px] leading-relaxed text-slate-400 pl-1">{t('auto_ee4f09e9')}</p>
                <div className="flex gap-2">
                  <ApiSecretInput
                    value={config.masterKey || ''}
                    onApply={next => void saveMasterKey(next)}
                    placeholder={t('auto_a9746798')}
                    aria-label={t('auto_561cffb4')}
                    className="flex-1 bg-white/70 border border-slate-200 rounded-2xl px-4 py-3 text-sm text-left"
                  />
                  <button
                    type="button"
                    onClick={() => void handleGenerateMasterKey()}
                    className="shrink-0 px-3 py-2.5 text-xs rounded-xl font-bold bg-white border border-slate-200 text-slate-600 active:scale-95 transition-transform"
                  >{t('auto_834fd63c')}</button>
                </div>
                {generatedMasterKey ? (
                  <SecretReveal value={generatedMasterKey} className="mt-1.5" />
                ) : null}
              </>
            ) : null}
          </div>

          {/*
            部署还没收尾时这个按钮必须是点不动的：刚建好的 workers.dev 地址要过几十秒才在
            各个边缘节点上都解析得到，这期间点连接必然报「连不上 Worker」。一键部署那条路
            自己会等（waitForWorkerReady），等到了还会顺手把表建好——用户抢在前面点，
            收获的只有一次莫名其妙的失败。
          */}
          <button
            onClick={handleConnect}
            disabled={loading || provisioning}
            className="w-full py-2.5 bg-primary text-white font-bold rounded-xl active:scale-95 transition-transform disabled:opacity-50"
          >
            {provisioning
              ? provisionStep || t('auto_bc367236')
              : loading ? (connectAbortRef.current ? t('auto_703c7fdd') : t('auto_dde1db57')) : isConnected ? t('auto_3f1c5be7') : t('auto_ed86144d')}
          </button>
          {loading && connectAbortRef.current ? (
            <button type="button" onClick={() => connectAbortRef.current?.abort()} className="w-full py-2.5 rounded-2xl text-xs font-bold bg-white border border-slate-200 text-slate-600">{t('auto_4523e5ec')}</button>
          ) : null}

          {isConnected ? (
            <div className="pt-1 space-y-2 border-t border-slate-200">
              {/*
                按钮常驻，但有更新时才抢眼：有新版就实心高亮并写明更新到哪一版，
                没新版时弱化成一行浅色的「重新检查并更新」——想手动重跑一次的人照样点得到，
                不用为了这个去别处找入口。
              */}
              <button
                onClick={handleSelfUpdateWorker}
                disabled={loading || globallyPaused}
                className={`w-full py-2.5 font-bold rounded-2xl active:scale-95 transition-transform disabled:opacity-50 ${
                  workerVersion?.state === 'outdated'
                    ? 'bg-primary text-white border border-primary'
                    : 'bg-white border border-slate-300 text-slate-700'
                }`}
              >
                {loading
                  ? t('auto_dde1db57')
                  : workerVersion?.state === 'outdated'
                    ? t('auto_2dcc487f').split('{expected}').join(String(workerVersion.expected))
                    : t('auto_89a7c0cb')}
              </button>
              {workerVersion?.state === 'outdated' ? (
                <p className="text-xs leading-relaxed text-emerald-700">{t('auto_2e6d5a98')}{workerVersion.deployed ? <code className="font-mono"> {workerVersion.deployed} </code> : t('auto_e23e6d53')}{t('auto_56391427')}</p>
              ) : workerVersion?.state === 'ahead' ? (
                <p className="text-xs leading-relaxed text-emerald-700">{t('auto_5cca7295')}<code className="font-mono"> {workerVersion.deployed} </code>
                  {IS_IOS_PACKAGE ? t('auto_a030eb3d') : t('auto_7f16c9de')}<code className="font-mono">{workerVersion.expected}</code>{IS_IOS_PACKAGE ? t('auto_1a20930a') : t('auto_06971ef1')}
                </p>
              ) : workerVersion?.state === 'current' ? (
                <p className="text-xs leading-relaxed text-slate-500">{t('auto_b05feb9d')}<code className="font-mono">{workerVersion.expected}</code>）。
                </p>
              ) : null}
              {/*
                装了钥匙的（一键部署、或补过钥匙）后端会自己定期查新代码，这里报它的近况；
                没钥匙的沿用原来那段说明。文案出自 describeAmsgSelfUpdate，跟 worker 记的状态同源。
              */}
              {autoUpdateText ? (
                <p className={`text-xs leading-relaxed ${workerVersion?.autoUpdate?.state?.lastOutcome === 'failed' ? 'text-amber-700' : 'text-slate-500'}`}>
                  {autoUpdateText}
                </p>
              ) : null}
              <p className="text-xs leading-relaxed text-slate-500">{t('auto_16fc9539')}{autoUpdateText
                  ? t('auto_76c6bab0')
                  : t('auto_67531d0b')}
              </p>
              {selfUpdateHash ? (
                <p className="text-xs leading-relaxed text-emerald-600">{t('auto_52936088')}<code className="font-mono">{selfUpdateHash}</code>
                </p>
              ) : null}

              {/* 暂停 / 恢复后台任务：摘掉或加回 Worker 的 cron trigger。旧版 Worker 没这个端点时整块不显示。 */}
              {cronState ? (
                <>
                  <button
                    onClick={handleCronTriggerClick}
                    disabled={loading}
                    className={`w-full py-2.5 font-bold rounded-2xl active:scale-95 transition-transform disabled:opacity-50 ${
                      cronState.kind === 'known' && !cronState.enabled
                        ? 'bg-amber-500 text-white border border-amber-500'
                        : 'bg-white border border-slate-300 text-slate-700'
                    }`}
                  >
                    {loading
                      ? t('auto_dde1db57')
                      : cronState.kind === 'known' && !cronState.enabled
                        ? t('auto_d0845201')
                        : t('auto_b540fb4d')}
                  </button>
                  <p className="text-xs leading-relaxed text-slate-500">{t('auto_414d57fe')}</p>
                </>
              ) : null}

              {attachOpen ? (
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-2.5">
                  <p className="text-[11px] font-bold text-slate-600">{t('auto_7b6341fc')}</p>
                  <p className="text-[11px] leading-relaxed text-slate-500">{t('auto_4e144596')}{' '}<strong>Workers Scripts</strong>{' '}{t('auto_8d352bce')}</p>
                  <a
                    href={CF_TOKEN_URL}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => trackEvent('打开 2.0 部署外链', { target: 'CF面板' })}
                    className="inline-block text-[11px] font-bold text-primary"
                  >{t('auto_b49e997f')}</a>
                  <ApiSecretInput
                    value={attachToken}
                    onApply={next => setAttachToken(next)}
                    placeholder={t('auto_197f63d2')}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-primary"
                  />

                  {attachNeedsScriptName ? (
                    <ApiInput
                      type="text"
                      value={attachScriptName}
                      onChange={(e) => setAttachScriptName(e.target.value)}
                      placeholder={t('auto_5cd9108c')}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-primary"
                    />
                  ) : null}

                  {attachAccounts?.length ? (
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-bold text-slate-600">{t('auto_362f30e0')}</p>
                      {attachAccounts.map((account) => (
                        <button
                          key={account.id}
                          type="button"
                          disabled={attaching}
                          onClick={() => void handleAttachUpdateKey(account.id)}
                          className="w-full px-3 py-2.5 rounded-xl text-xs font-bold bg-white border border-slate-200 text-slate-600 text-left active:scale-95 transition-transform disabled:opacity-50"
                        >
                          {account.name}
                        </button>
                      ))}
                    </div>
                  ) : null}

                  <button
                    type="button"
                    disabled={attaching || !attachToken.trim()}
                    onClick={() => void handleAttachUpdateKey()}
                    className="w-full py-2.5 rounded-xl text-xs font-bold bg-primary text-white active:scale-95 transition-transform disabled:opacity-50"
                  >
                    {attaching ? t('auto_862cbc77') : t('auto_4a4c4d3e')}
                  </button>

                  {attachError ? (
                    <p className="text-[11px] leading-relaxed text-rose-600 whitespace-pre-line">{attachError}</p>
                  ) : null}

                  <p className="text-[10px] leading-relaxed text-slate-400">{t('auto_50b0aac1')}</p>
                </div>
              ) : null}
            </div>
          ) : null}
    </>
  );

  // 安卓 App 只能走 ntfy 等第三方接收；iOS 包的系统推送走 APNs，和网页版一样是「系统推送 / 第三方推送 App」二选一。
  const nativeApp = !IS_IOS_PACKAGE && (detectCapacitorNative() || pushStatus?.transport === 'unified-push');
  const pushTitle = config.pushMode === 'third-party'
    ? '第三方推送 App'
    : nativeApp ? '第三方推送 · ntfy' : '通知与推送通道';
  const pushProviders = thirdPartyPushProvidersForDisplay();
  const nativePermissionMissing = (pushStatus?.transport === 'unified-push' || pushStatus?.transport === 'apns') && pushStatus.permission !== 'granted';
  const pushStatusText = globallyPaused ? '已暂停' : checkingPush ? '检查中…' : pushCheckError ? '暂时无法检查' : pushStatus?.hasSubscription ? nativePermissionMissing ? '已连接 · 待允许通知' : '已开启' : '未开启';
  const pushStatusClass = globallyPaused || checkingPush || pushCheckError ? 'text-slate-400' : pushStatus?.hasSubscription && !nativePermissionMissing ? 'text-emerald-600' : 'text-amber-600';
  const pushBody = (
    <>
          <PushModeSelector nativeApp={nativeApp} thirdParty={nativeApp || config.pushMode === 'third-party'} disabled={loading}
            onSelect={mode => { if (!nativeApp) void handleSwitchPushMode(mode); }} />

          {nativeApp && <>
            <p id={`${tabPrefix}-native-push-note`} className="amsg-native-push-note">{t('auto_9c08d320')}</p>
            <div className="amsg-native-provider">
              <label htmlFor={`${tabPrefix}-native-provider`}>{t('auto_b80edbfa')}</label>
              <select id={`${tabPrefix}-native-provider`} disabled={loading} value={config.pushMode === 'third-party' ? getThirdPartyPushProviderMeta(config.thirdPartyPush?.provider).id : 'ntfy'} onChange={event => {
                const provider = event.target.value;
                // ntfy remains on the existing UnifiedPush path. Presentation must not migrate stored pushMode.
                if (provider === 'ntfy') { if (config.pushMode === 'third-party') void handleSwitchPushMode('web-push'); }
                else void handleSelectThirdPartyProvider(provider as ThirdPartyPushProvider);
              }}>
                <option value="ntfy">ntfy（UnifiedPush）</option>
                {pushProviders.map(provider => <option key={provider.id} value={provider.id}>{provider.label}</option>)}
              </select>
            </div>
          </>}

          {config.pushMode === 'third-party' ? (
            (() => {
              const tp = config.thirdPartyPush || { provider: pushProviders[0].id, token: '' };
              const providerMeta = getThirdPartyPushProviderMeta(tp.provider);
              const liveValidation = validateThirdPartyPushConfig(tp);
              const savedAndMatched = Boolean(
                liveValidation.ok
                && pushStatus?.hasSubscription
                && pushStatus?.thirdPartyProvider === providerMeta.id,
              );
              const liveDetail = !liveValidation.ok
                ? liveValidation.error
                : !config.workerUrl?.trim()
                  ? '请先填写 Worker 地址。'
                  : savedAndMatched
                    ? `第三方推送：${providerMeta.shortLabel}`
                    : `已填写 ${providerMeta.shortLabel} 配置，请点击下方「保存并登记推送」生效。`;
              return (
                <div className="space-y-3">
                  <p className="text-xs leading-relaxed text-slate-500">
                    {IS_IOS_PACKAGE ? t('auto_f020ec88') : <>{t('auto_4df02b09')}</>}
                  </p>

                  {!nativeApp && <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block pl-1">{t('auto_14d39307')}</label>
                    <div className="space-y-1.5">
                      {pushProviders.map((item) => {
                        const selected = !showNtfyInfo && providerMeta.id === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => void handleSelectThirdPartyProvider(item.id as ThirdPartyPushProvider)}
                            className={`w-full text-left px-3 py-2.5 rounded-xl border transition-colors flex items-center justify-between gap-2 ${
                              selected
                                ? 'bg-primary/10 border-primary/50 text-slate-800'
                                : 'bg-white border-slate-200 text-slate-700'
                            }`}
                          >
                            <span className="text-xs font-bold">{item.label}</span>
                            <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                              selected ? 'bg-primary/15 text-primary' : 'bg-slate-100 text-slate-500'
                            }`}>
                              {item.badge}
                            </span>
                          </button>
                        );
                      })}
                      {!IS_IOS_PACKAGE && <button type="button" aria-label={t('auto_db1a4fed')} aria-pressed={showNtfyInfo} onClick={() => setShowNtfyInfo(true)} className={`w-full text-left px-3 py-2.5 rounded-xl border transition-colors flex items-center justify-between gap-2 ${showNtfyInfo ? 'bg-primary/10 border-primary/50 text-slate-800' : 'bg-white border-slate-200 text-slate-700'}`}>
                        <span className="text-xs font-bold">ntfy</span><span className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-slate-100 text-slate-500">{t('auto_46979388')}</span>
                      </button>}
                    </div>
                  </div>}

                  {!nativeApp && showNtfyInfo ? <div className="amsg-form-notice space-y-2" role="status">
                    <h4 className="font-semibold">{t('auto_b5ecbac2')}</h4>
                    <p>{t('auto_0184fa02')}</p>
                    <p>{t('auto_14ff1641')}</p>
                  </div> : <>
                  <p className="text-[11px] leading-relaxed text-slate-500 bg-white border border-slate-200 rounded-xl px-3 py-2.5">
                    {pushProviders.find(item => item.id === providerMeta.id)?.helpText ?? providerMeta.helpText}
                  </p>

                  <div>
                    <div className="flex items-center justify-between mb-1 pl-1">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">
                        {providerMeta.tokenLabel}
                      </label>
                      {tp.token ? (
                        <button
                          type="button"
                          onClick={() => setShowThirdPartyToken((v) => !v)}
                          className="text-[10px] font-medium text-slate-500 hover:text-slate-700 px-1"
                        >
                          {showThirdPartyToken ? t('auto_bb0e7e01') : t('auto_71b6771b')}
                        </button>
                      ) : null}
                    </div>
                    <ApiSecretInput
                      revealed={showThirdPartyToken}
                      value={tp.token || ''}
                      onApply={next => {
                        const nextToken = next;
                        if (!nextToken) setShowThirdPartyToken(false);
                        patchConfig({
                          pushMode: 'third-party',
                          thirdPartyPush: {
                            ...tp,
                            provider: providerMeta.id,
                            token: nextToken,
                          },
                        });
                      }}
                      placeholder={providerMeta.tokenPlaceholder}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2.5 text-xs font-mono"
                    />
                  </div>

                  {providerMeta.supportsCustomServer ? (
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 block pl-1">{t('auto_c898a61c')}</label>
                      <ApiInput
                        type="text"
                        value={tp.serverUrl || ''}
                        onChange={(e) => patchConfig({
                          pushMode: 'third-party',
                          thirdPartyPush: {
                            ...tp,
                            provider: providerMeta.id,
                            serverUrl: e.target.value,
                          },
                        })}
                        placeholder={providerMeta.defaultServerOrigin || 'https://'}
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2.5 text-xs font-mono"
                      />
                    </div>
                  ) : null}

                  {liveDetail ? (
                    <p className={`text-xs leading-relaxed ${savedAndMatched ? 'text-emerald-600' : 'text-amber-600'}`}>
                      {liveDetail}
                    </p>
                  ) : null}

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => void handleSaveThirdPartyPush()}
                      disabled={loading}
                      className="flex-1 py-2.5 bg-primary text-white font-bold rounded-xl active:scale-95 transition-transform disabled:opacity-50 text-xs"
                    >
                      {loading ? t('auto_dde1db57') : t('auto_513ab62d')}
                    </button>
                    {isConnected && pushStatus?.hasSubscription ? (
                      <button
                        type="button"
                        onClick={() => void handleSendTestPush()}
                        disabled={loading || globallyPaused}
                        className="shrink-0 px-3.5 py-2.5 bg-white border border-slate-300 text-slate-700 font-bold rounded-xl active:scale-95 transition-transform disabled:opacity-50 text-xs"
                      >{t('auto_d171944c')}</button>
                    ) : null}
                  </div>
                  </>}
                </div>
              );
            })()
          ) : (
            <>
              {nativeApp ? (
                <p className="text-xs leading-relaxed text-slate-500">{t('auto_1bd07230')}</p>
              ) : IS_IOS_PACKAGE ? (
                <p className="text-xs leading-relaxed text-slate-500">{t('auto_f2c73d89')}</p>
              ) : (
                <p className="text-xs leading-relaxed text-slate-500">{t('auto_76eb4f11')}</p>
              )}
              {pushStatus?.needsDistributor ? (
                <a
                  href="https://docs.ntfy.sh/subscribe/phone/"
                  target="_blank"
                  rel="noreferrer"
                  className="block text-xs font-bold text-primary underline"
                >{t('auto_e9d59370')}</a>
              ) : null}
              {pushStatus?.detail ? (
                <p className={`text-xs leading-relaxed ${pushStatus.hasSubscription && pushStatus.permission === 'granted' ? 'text-slate-500' : 'text-amber-600'}`}>{pushStatus.detail}</p>
              ) : null}
              {pushCheckError ? (
                <div role="alert" className="space-y-2 text-xs text-amber-600">
                  <p>{pushCheckError}</p>
                  <button type="button" onClick={() => void refreshPushStatus(config)} className="font-bold underline">{t('auto_f56bfb5d')}</button>
                </div>
              ) : null}
              <div className="flex gap-2">
                <button
                  onClick={handleCreateSubscription}
                  disabled={loading || globallyPaused || !isConnected}
                  className="flex-1 py-2.5 bg-primary text-white font-bold rounded-xl active:scale-95 transition-transform disabled:opacity-50"
                >
                  {/* 按钮文案按当前状态写：已经开着时点它是重建一遍订阅，不写成「开启」 */}
                  {loading ? t('auto_dde1db57') : nativeApp ? (pushStatus?.hasSubscription && !nativePermissionMissing ? t('auto_0e9cfb5c') : t('auto_1b602bee')) : pushStatus?.hasSubscription ? t('auto_0e9cfb5c') : t('auto_434b3921')}
                </button>
                {isConnected && pushStatus?.hasSubscription ? (
                  <button
                    type="button"
                    onClick={() => void handleSendTestPush()}
                    disabled={loading || globallyPaused}
                    className="shrink-0 px-3.5 py-2.5 bg-white border border-slate-300 text-slate-700 font-bold rounded-xl active:scale-95 transition-transform disabled:opacity-50 text-xs"
                  >{t('auto_d171944c')}</button>
                ) : null}
              </div>
            </>
          )}
          {onOpenPushStatus && !workspaceSection && <button type="button" onClick={onOpenPushStatus} className="block w-full py-3 text-left text-xs font-semibold text-primary">{t('auto_bb088375')}</button>}
    </>
  );

  /* 云端生成：私聊（即时对话）以及日程、人格模拟、梦境交给云端跑。私聊几道门缺一不可，缺哪道就把哪道写出来——
     置灰而不说原因的话，用户只会反复点它。
     开着但有门没过时状态不能只写「已开启」——那几道门是真的会让这一轮走本地生成的，
     标成绿色的「已开启」就是在骗人：用户以为聊天在云端跑，实际一直在本地。 */
  const instantStatusText = !instantChatOn ? '私聊未开启' : instantChatBlockedReason ? '私聊已开启 · 暂不生效' : '私聊已开启';
  const instantStatusClass = !instantChatOn ? 'text-slate-400' : instantChatBlockedReason ? 'text-amber-600' : 'text-emerald-600';
  const instantBody = (
    <>
      <p className="amsg-form-notice">{t('auto_8aab9762')}</p>
      {/* 容易被读成「秒回、不走模型」，所以第一句先把这个误会拆掉，再讲两种差在哪。 */}
      <p className="text-xs leading-relaxed text-slate-500">{t('auto_4a518673')}<strong>{t('auto_a3668c27')}</strong>。
      </p>
      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100 text-xs leading-relaxed text-slate-500">
        <div className="px-3 py-2.5">
          <p className="font-bold text-slate-600">{t('auto_5878ef91')}</p>
          <p>{t('auto_e6e40b5d')}</p>
        </div>
        <div className="px-3 py-2.5">
          <p className="font-bold text-primary">{t('auto_30343963')}</p>
          <p>{t('auto_e172a1a0')}</p>
        </div>
      </div>
      {instantChatBlockedReason ? (
        <p className="text-xs leading-relaxed text-amber-600">{instantChatBlockedReason}</p>
      ) : (
        <p className="text-[11px] leading-relaxed text-slate-400">{t('auto_17666d37')}</p>
      )}
      <AmsgCloudGenSettings
        prefix={tabPrefix}
        instantOn={instantChatOn}
        instantDisabled={loading || (!globallyPaused && !instantChatOn && !!instantChatBlockedReason)}
        onToggleInstant={() => void handleToggleInstantChat()}
        cloudGen={config.cloudGen}
        disabled={loading}
        onChangeCloudGen={(purpose, patch) => void handleCloudGenChange(purpose, patch)}
      />
    </>
  );

  const advancedBody = (
            <div className="space-y-3 text-xs">
              <div className="bg-primary/5 border border-primary/20 rounded-2xl p-3 space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-semibold text-slate-700">X-User-Id</span>
                  <span className="font-mono text-primary">{maskActiveMsgUserId(config.userId)}</span>
                </div>
              </div>
              <p className="text-[11px] leading-relaxed text-slate-500">{t('auto_d318f27f')}<code className="font-mono">origin: '*'</code>{t('auto_23aecee3')}</p>
              {onOpenCloudData ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-3 space-y-2">
                  <div className="font-semibold text-slate-700">{t('auto_b2d6291e')}</div>
                  <p className="text-[11px] leading-relaxed text-slate-500">{t('auto_40d93dcd')}</p>
                  <button
                    onClick={onOpenCloudData}
                    className="w-full py-2.5 bg-slate-100 text-slate-700 font-bold rounded-2xl active:scale-95 transition-transform"
                  >{t('auto_76eb0f0a')}</button>
                </div>
              ) : null}

            </div>
  );

  // ── 引导 ────────────────────────────────────────────────────────────────────

  const cardClass = 'bg-white border border-slate-200 rounded-2xl p-4 space-y-3';
  const mutedCardClass = 'bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3';
  const cardHeader = (title: string, status: string, statusClass: string) => (
    <div className="flex items-center justify-between gap-3">
      <span className="font-bold text-slate-700">{title}</span>
      <span className={`text-xs font-bold ${statusClass}`}>{status}</span>
    </div>
  );
  const stepHeader = (title: string, desc: string) => (
    <div className="space-y-2">
      <div className="flex gap-1.5" aria-hidden="true">
        {GUIDE_STEPS.map((name, index) => (
          <span key={name} className={`h-1 flex-1 rounded-full ${index < guideStep ? 'bg-primary' : 'bg-slate-200'}`} />
        ))}
      </div>
      <p className="text-[11px] font-bold text-primary">{tx('第 {guideStep} 步，共 {length} 步 · {p}', { guideStep, length: GUIDE_STEPS.length, p: GUIDE_STEPS[guideStep - 1] })}</p>
      <h4 className="text-base font-bold text-slate-800">{title}</h4>
      <p className="text-xs leading-relaxed text-slate-500">{desc}</p>
    </div>
  );

  const guideContent = guideStep === 0 ? (
    <>
      <AmsgIntroDemo />
      <h4 className="text-base font-bold text-slate-800 text-center">{t('auto_aee8e4d1')}</h4>
      <p className="text-xs leading-relaxed text-slate-500">{t('auto_1da9c51f')}</p>
      <ul className="bg-primary/5 border border-primary/20 rounded-2xl p-4 space-y-2 text-xs leading-relaxed text-slate-600">
        <li><strong>{t('auto_b3bc374d')}</strong>{t('auto_78b74a12')}</li>
        <li><strong>{t('auto_0d4c1f3f')}</strong>{t('auto_9605a68d')}</li>
        <li><strong>{t('auto_4c5dc992')}</strong>{t('auto_51311ee2')}</li>
      </ul>
      {/* 数据会进用户自己的 Worker 这件事，要在动手装之前就说，不能等装完才在折叠区里看到。 */}
      <div className="space-y-1.5 text-xs leading-relaxed text-slate-500">
        <p><strong className="text-slate-700">{t('auto_a686ade7')}</strong>{t('auto_b468670a')}</p>
        <p>
          <strong className="text-slate-700">{t('auto_33cfabe1')}</strong>{t('auto_af21be97')}</p>
      </div>
      <button
        type="button"
        onClick={() => setView('panel')}
        className="w-full text-center text-[11px] font-bold text-slate-400"
      >{t('auto_ae038293')}</button>
    </>
  ) : guideStep === 1 ? (
    <>
      {stepHeader(
        replacementNotice ? '等待旧任务结束' : reconfigure === 'review' ? '先确认后台连接' : '装一个你自己的后端',
        replacementNotice ? '进度已保存，新后台暂不接收任务。' : reconfigure === 'review' ? '检查地址并重新验证，再依次确认通知、云端生成和角色设置。' : '页面关着的时候，得有个一直醒着的地方替角色写消息。它装在你自己的 Cloudflare 账号里，粘一枚 Token 就能自动装好。',
      )}
      {isConnected && reconfigure !== 'review' && !replacementPlan ? (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 space-y-1">
          <p className="font-bold text-emerald-700">{t('auto_6de091ab')}</p>
          <p className="text-[11px] font-mono text-emerald-700/80 break-all">{config.workerUrl}</p>
        </div>
      ) : (
        <>
          {deployCard}
          {/* 地址和密钥那几栏只在用得上时出现：选了手动配置，或者一键部署已经把地址填好、正在等它生效。 */}
          {!replacementPlan && (config.workerUrl?.trim() || manualSetupOpen) ? (
            <><div className={cardClass}>{workerBody}</div>
              {reconfigure === 'review' && <button type="button" className="amsg-button-secondary" disabled={loading || provisioning} onClick={() => setExistingSetup(true)}>{t('auto_df3d8f7d')}</button>}
            </>
          ) : (
<>
{relayToggle}
            <button
              type="button"
              onClick={() => workspaceSection ? setExistingSetup(true) : setView('panel')}
              className="w-full text-center text-[11px] font-bold text-slate-400"
            >
              {workspaceSection ? t('auto_1df1c5ee') : t('auto_1dd13a63')}
            </button>
</>
          )}
        </>
      )}
    </>
  ) : guideStep === 2 ? (
    <>
      {stepHeader(
        '让消息能送到手机上',
        nativeApp ? '后端写好的消息靠系统通知送过来。连接 ntfy，并在手机系统弹窗中允许 App 发送通知。'
          : IS_IOS_PACKAGE ? '后端写好的消息靠系统通知送过来。点下面的按钮，系统问要不要允许通知时选「允许」。'
            : '后端写好的消息靠系统通知送过来。点下面的按钮，浏览器问要不要允许通知时选「允许」。',
      )}
      <div className={mutedCardClass}>
        {cardHeader(pushTitle, pushStatusText, pushStatusClass)}
        {pushBody}
      </div>
    </>
  ) : guideStep === 3 ? (
    <>
      {stepHeader('确认云端生成开关', '私聊的角色默认跟随这里的设置，之后可以分别调整。')}
      <div className={mutedCardClass}>
        {cardHeader('云端生成（防杀后台）', instantStatusText, instantStatusClass)}
        {instantBody}
      </div>
    </>
  ) : (
    <>
      {/* 全局配好只是「能用」，角色那边的开关不开的话一条都不会来——引导在前一步就结束的话，
          用户会以为装坏了。所以单独占一屏，不跟别的内容挤在一起。 */}
      {stepHeader(
        '在每个角色那里单独打开',
        '前面装的后端和通知是所有角色共用的，但主动消息要一个角色一个角色地开。没开的角色不会来找你。',
      )}
      <ol className="bg-primary/5 border border-primary/20 rounded-2xl p-4 space-y-2 text-xs leading-relaxed text-slate-600 list-decimal list-outside pl-8">
        <li>{t('auto_2850886f')}</li>
        <li>{t('auto_65b8bfa6')}<strong>「+」</strong>{t('auto_475e1360')}</li>
        <li>{t('auto_6912d039')}<strong>{t('auto_2ace1eec')}</strong>{t('auto_b5eeb77e')}<strong>{t('auto_3df18b93')}</strong>{t('auto_49ff8672')}</li>
      </ol>
      <p className="text-xs leading-relaxed text-slate-500">
        {workspaceSection ? t('auto_1ee6682a') : t('auto_4741dfd5')}{tx('私聊的云端生成可以在同一个面板里单独关闭，与主动消息排程互不影响。')}</p>
    </>
  );

  // ── 面板 ────────────────────────────────────────────────────────────────────

  const cronPaused = cronState?.kind === 'known' && !cronState.enabled;
  // 功能总览能力表：Worker 以体检探测为准（这一刻连不连得上），旧 Worker 没有体检端点也算版本过旧。
  const capabilityWorker = !diagnosticsProbe ? 'checking' as const
    : diagnosticsProbe.reachable ? (workerOutdated || workerVersion?.state === 'outdated' ? 'outdated' as const : 'ok' as const)
      : diagnosticsProbe.unsupported ? 'outdated' as const : 'unreachable' as const;
  const capabilityPush = checkingPush || (!pushStatus && !pushCheckError) ? 'checking' as const
    : pushCheckError ? 'error' as const : pushStatus?.hasSubscription ? 'ok' as const : 'none' as const;
  const panelTabs = [
    { id: 'worker', label: tx('后端连接'), attention: !isConnected || workerOutdated || workerVersion?.state === 'outdated' || cronPaused },
    { id: 'push', label: tx('通知设置'), attention: Boolean(pushCheckError) || nativePermissionMissing || Boolean(pushStatus && !pushStatus.hasSubscription) },
    { id: 'instant', label: tx('云端生成'), attention: instantChatOn && Boolean(instantChatBlockedReason) },
    { id: 'diagnostics', label: tx('运行体检'), attention: diagnosticLevel === 'bad' || diagnosticLevel === 'warn' },
    { id: 'privacy', label: tx('数据去向') },
    { id: 'advanced', label: tx('高级管理') },
  ];
  const globalSwitchCard = config.workerUrl?.trim() ? (
        <div className={`rounded-2xl border px-4 py-3.5 flex items-center justify-between gap-3 ${
          globallyEnabled ? 'bg-white border-slate-200' : 'bg-amber-50 border-amber-200'
        }`}>
          <div className="min-w-0">
            <div className="text-xs font-bold text-slate-700">{tx('主动消息 2.0 总开关 ·')}{' '}{globallyEnabled ? t('auto_256783b7') : t('auto_fcbae46b')}
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              {globallyEnabled
                ? t('auto_7f84f9e0')
                : t('auto_02e00913')}
            </p>
          </div>
          <Switch
            checked={globallyEnabled}
            aria-label={t('auto_c69fdd77')}
            disabled={loading || provisioning}
            onChange={() => void handleToggleMasterSwitch()}
          />
        </div>
      ) : null;
  const panelContent = (
    <>
      {globalSwitchCard}
      {!globallyPaused && cronPaused && <p className="text-xs leading-relaxed text-amber-700">{t('auto_7d17b28e')}</p>}
      <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px]">
        <span className={isConnected ? 'text-slate-500' : 'text-amber-700'}>{tx('后端')}{globallyPaused ? t('auto_fcbae46b') : isConnected ? t('auto_65fe35c4') : t('auto_f2f3e980')}</span>
        <span className={pushStatusClass}>{tx('通知{pushStatusText}', { pushStatusText })}</span>
      </div>
      <AmsgTabBar tabs={panelTabs} selected={panelTab} onSelect={setPanelTab} label={t('auto_eb4ded28')} prefix={tabPrefix} />
      {pushCheckError && panelTab !== 'push' && <div role="status" className="text-xs text-amber-700 space-y-2"><p>{pushCheckError}</p><button type="button" onClick={() => void refreshPushStatus(config)} className="font-semibold underline">{t('auto_f56bfb5d')}</button></div>}
      {panelTabs.map(tab => <div key={tab.id} id={`${tabPrefix}-panel-${tab.id}`} role="tabpanel" aria-labelledby={`${tabPrefix}-tab-${tab.id}`} hidden={panelTab !== tab.id} className="amsg-config-panel">
        {panelTab === tab.id && <div className="space-y-3">
          {tab.id === 'worker' && <>{deployCard}<h3>{t('auto_0030e3cd')}</h3>{workerBody}</>}
          {tab.id === 'push' && <><h3>{pushTitle}</h3>{pushBody}</>}
          {tab.id === 'instant' && <><div className="flex flex-wrap items-center justify-between gap-2"><h3>{t('auto_d8d549e0')}</h3><span className={`text-xs ${instantStatusClass}`}>{instantStatusText}</span></div>{instantBody}</>}
          {tab.id === 'diagnostics' && (diagnosticsCard || <p className="text-xs text-slate-500 leading-relaxed">{t('auto_05708952')}</p>)}
          {tab.id === 'privacy' && <><h3>{t('auto_bac1f642')}</h3><div className="text-xs leading-relaxed text-slate-600 space-y-3">
            <p>{t('auto_2b416deb')}</p>
            <p>{tx('这是你自己的 Worker、你自己的库，数据不存进项目方的服务器。不过一键部署、后台调用搜索 / Notion / 飞书')}{IS_IOS_PACKAGE ? '' : t('auto_723fe943')}{tx('工具时，请求默认经项目的网络代理转发；开了「大陆连接优化」，发给 Worker 的请求还会经过官方中转。只要数据进库，能碰到这台 Worker / 数据库的人（也就是你自己）就能看到这些内容。')}</p>
            <p>{t('auto_b425cb42')}</p>
          </div></>}
          {tab.id === 'advanced' && <><h3>{t('auto_93a93c40')}</h3>{advancedBody}</>}
        </div>}
      </div>)}
      <p className="text-[11px] leading-relaxed text-slate-400">{t('auto_ad4efa84')}</p>
      <button type="button" onClick={() => { setGuideStep(0); setView('guide'); }} className="w-full py-2 text-left text-[11px] font-semibold text-slate-500">{t('auto_37815905')}</button>
    </>
  );

  // 跟 Worker 打交道的（首次连接、体检、地址与更新）都在第一格；换机是偶尔才做的事，排在后面。
  const modernTabs = [
    { id: 'connection', label: tx('后台连接'), attention: !isConnected || workerOutdated || workerVersion?.state === 'outdated' || cronPaused || diagnosticLevel === 'bad' || diagnosticLevel === 'warn' },
    { id: 'migration', label: tx('换机与迁移') },
    { id: 'cloud', label: tx('数据管理') },
    { id: 'advanced', label: tx('高级设置') },
  ];
  // 已连接时临时清空地址（准备换自己的域名）仍算已连接，不能把编辑框换成首次连接的入口。
  const keepsConnectedView = isConnected || Boolean(config.initializedAt && savedWorkerUrlRef.current.trim());
  const connectionContent = <div className="amsg-section-body">
      {replacementHint && !reconfigure && !existingSetup && <div className="amsg-connect-notice">
        <div><strong>{t('auto_97e9d989')}</strong><p>{replacementHint.scriptName}</p></div>
        <button type="button" onClick={() => { reconfigureOrigin.current = { view, step: guideStep }; setReconfigure('backend'); }}>{t('auto_4e8fe81c')}{' '}<span aria-hidden>→</span></button>
      </div>}
      {reconfigure === 'choose' ? <section className="amsg-reconfigure" aria-label={t('auto_0632c4ed')}>
        <h4>{t('auto_737d0654')}</h4>
        <p className="amsg-caption">{t('auto_84779c5d')}</p>
        <div className="amsg-action-list">
          <button type="button" aria-label={t('auto_db99c5fd')} onClick={() => { setReconfigure('review'); setVerifiedConnection(null); setGuideStep(1); setView('guide'); }}><span>{t('auto_db99c5fd')}<small>{t('auto_d7892fe9')}</small></span><span aria-hidden>→</span></button>
          <button type="button" aria-label={t('auto_f61f1c3c')} onClick={() => setReconfigure('backend')}><span>{t('auto_f61f1c3c')}<small>{t('auto_76b854c6')}</small></span><span aria-hidden>→</span></button>
        </div>
        <p className="amsg-caption">{t('auto_b068b2e2')}</p>
        <button type="button" className="amsg-text-button" onClick={backWithinSettings}>{t('auto_a423a41b')}</button>
      </section> : reconfigure === 'backend' ? <>
        <AmsgConnectionTransfer key="reconfigure-backend" config={config} onApply={handleRestoreConnection} receive intent="redeploy" initialScriptName={replacementHint?.scriptName} onRedeploy={handleRedeploy} active={isOpen && !covered && connectionVisible} />
        <button type="button" className="amsg-text-button" onClick={backWithinSettings}>{t('auto_8395e39c')}</button>
      </> : existingSetup ? <>
        <AmsgConnectionTransfer config={config} onApply={handleRestoreConnection} receive initialToken={cfToken} discoveryRequest={discoveryRequest} onDiscoveryStarted={() => setDiscoveryRequest(null)} onRestoreBackup={onRestoreBackup} onRedeploy={handleRedeploy} active={isOpen && !covered && connectionVisible} />
        {relayToggle}
        <button type="button" className="amsg-text-button" onClick={() => setExistingSetup(false)}>{t('auto_9e460863')}</button>
      </> : !keepsConnectedView && guideStep === 0 && manualConnect ? <>
        <div className="amsg-page-heading"><p>{t('auto_f05e73ea')}</p></div>
        <div className="space-y-4">{workerBody}</div>
        <button type="button" className="amsg-text-button" disabled={loading} onClick={() => setManualConnect(false)}>{t('auto_9e460863')}</button>
      </> : !keepsConnectedView && guideStep === 0 ? <>
        <div className="amsg-start-options">
          <button type="button" onClick={() => { setGuideStep(1); setView('guide'); }}><span><strong>{t('auto_795d33c4')}<em className="amsg-option-badge">{t('auto_62b46f24')}</em></strong><small>{t('auto_d2da20d9')}</small></span><span aria-hidden>→</span></button>
          <button type="button" onClick={() => { setManualConnect(true); trackEvent('展开 2.0 部署指引', { mode: '直接填地址' }); }}><span><strong>{t('auto_8c42568e')}</strong><small>{t('auto_92d46223')}</small></span><span aria-hidden>→</span></button>
          <button type="button" onClick={() => setExistingSetup(true)}><span><strong>{t('auto_1df1c5ee')}</strong><small>{t('auto_67d05c8b')}</small></span><span aria-hidden>→</span></button>
        </div>
        <p className="amsg-caption">{t('auto_9bdd9a39')}</p>
      </> : view === 'guide' ? guideContent : <>
        <div className="amsg-page-heading"><span className="amsg-connection-state"><i />{isConnected ? t('auto_031168a6') : t('auto_bc313379')}</span><p className="amsg-endpoint">{config.workerUrl}</p></div>
        {diagnosticsCard}
        <div className="space-y-4">{workerBody}</div>
        <div className="amsg-next-action"><div><strong>{t('auto_68a58ff5')}</strong><p>{pushStatusText}</p></div><button type="button" onClick={onOpenPushStatus}>{t('auto_f7acefd2')}<span aria-hidden> →</span></button></div>
      </>}
      {!reconfigure && !existingSetup && !manualConnect && <div className="amsg-action-list amsg-reconfigure-entry">
        <button type="button" aria-label={t('auto_737d0654')} disabled={loading || provisioning} onClick={() => { reconfigureOrigin.current = { view, step: guideStep }; setReconfigure('choose'); }}><span>{t('auto_737d0654')}<small>{t('auto_803cba32')}</small></span><span aria-hidden>→</span></button>
      </div>}
    </div>;
  const migrationContent = <div className="amsg-section-body">
      <AmsgConnectionTransfer config={config} onApply={handleRestoreConnection} onRestoreBackup={onRestoreBackup} onRedeploy={handleRedeploy} active={isOpen && !covered && migrationVisible} />
      <section className="amsg-backup-note" aria-label={t('auto_5b294db9')}>
        <h4>{t('auto_5b294db9')}</h4>
        <div className="space-y-4">
          <section className="space-y-3"><h5>{t('auto_02b53d80')}</h5><p>{t('auto_675cf671')}</p></section>
          <section className="space-y-3"><h5>{t('auto_4ef2051e')}</h5><p>{t('auto_81e518de')}</p><p>{t('auto_c03218ff')}</p></section>
          <section className="space-y-3"><h5>{t('auto_dbc5b982')}</h5><p>{t('auto_56cd38df')}</p><p>{t('auto_420b05a4')}</p></section>
        </div>
      </section>
    </div>;
  const workspaceContent = <>
    <div hidden={workspaceSection !== 'overview'} className="amsg-section-body">
      <AmsgVisitedPanel active={isOpen && workspaceSection === 'overview'}>
      <AmsgConnectionGate connected={isConnected} onConnect={() => onSelectWorkspace?.('config')}>
        <AmsgOverview connected={isConnected} active={isOpen && !covered && workspaceSection === 'overview'} enabled={globallyEnabled} cronEnabled={cronState ? cronState.kind === 'token-missing' || cronState.enabled : null} instantEnabled={instantChatOn} busy={loading || provisioning} instantBlockedReason={instantChatBlockedReason}
          cloudGen={config.cloudGen} onChangeCloudGen={(purpose, patch) => void handleCloudGenChange(purpose, patch)}
          worker={capabilityWorker} push={capabilityPush} instantCapabilityBlocked={instantChatBlocker === 'Worker太旧' ? tx('后台版本还不支持，需要更新') : ''} onOpenPush={() => onSelectWorkspace?.('push')}
          characters={characters} characterGroups={characterGroups} onConfigureCharacter={isConnected ? onConfigureCharacter : undefined} onToggleEnabled={() => void handleToggleMasterSwitch()} onToggleInstant={() => void handleToggleInstantChat()}
          onToggleCron={() => {
            // 缺钥匙时补钥匙的表单在维护页，带用户过去。
            if (cronState?.kind === 'token-missing') { setFeatureTab('connection'); onSelectWorkspace?.('features'); }
            handleCronTriggerClick();
          }} onOpenMaintenance={() => { setFeatureTab('connection'); onSelectWorkspace?.('features'); }} />
      </AmsgConnectionGate>
      </AmsgVisitedPanel>
    </div>
    <div hidden={workspaceSection !== 'push'} className="amsg-section-body">
      <AmsgVisitedPanel active={isOpen && workspaceSection === 'push'}>
      <AmsgConnectionGate connected={isConnected} onConnect={() => onSelectWorkspace?.('config')}>
      <p className="amsg-caption">{t('auto_ef15e572')}</p>
      <div className="amsg-notification-controls space-y-4">{pushBody}</div>
      {workspaceSection === 'push' && <section className="amsg-device-card"><h4><AmsgIcon name="device" />{t('auto_847d2910')}</h4><PushSubscriptionPanel workspace active={!covered && isConnected} addToast={addToast} testResult={testPushResult} />
        <details className="amsg-faq amsg-details"><summary><AmsgIcon name="info" />{t('auto_0adb1147')}<AmsgIcon name="chevron" className="amsg-details-chevron ml-auto" /></summary><div><h5>{t('auto_e85c76bc')}</h5><p>{t('auto_e1983614')}</p><h5>{t('auto_22964e59')}</h5><p>{t('auto_b5e2d973')}</p></div></details>
      </section>}
      </AmsgConnectionGate>
      </AmsgVisitedPanel>
    </div>
    <div hidden={workspaceSection !== 'features' && workspaceSection !== 'config'} className="amsg-section-body">
      <AmsgVisitedPanel active={isOpen && (workspaceSection === 'features' || workspaceSection === 'config')}>
      <AmsgTabBar tabs={modernTabs} selected={featureTab} onSelect={setFeatureTab} label={t('auto_7be5ab7f')} prefix={`${tabPrefix}-features`} />
      {modernTabs.map(tab => <div key={tab.id} role="tabpanel" id={`${tabPrefix}-features-panel-${tab.id}`} aria-labelledby={`${tabPrefix}-features-tab-${tab.id}`} hidden={featureTab !== tab.id} className="amsg-feature-content space-y-4">
        <AmsgVisitedPanel active={isOpen && (workspaceSection === 'features' || workspaceSection === 'config') && featureTab === tab.id}>
        {tab.id === 'connection' && connectionContent}
        {tab.id === 'migration' && migrationContent}
        {tab.id === 'cloud' && <><h4>{t('auto_1ade83c4')}</h4><p>{t('auto_55d9cc3a')}</p><button type="button" className="amsg-button-primary" onClick={onOpenCloudData}>{t('auto_c9e32ce1')}</button></>}
        {tab.id === 'advanced' && <><p>{t('auto_e362c138')}</p><button type="button" className="amsg-button-secondary" onClick={onOpenVapid}>{t('auto_579f1422')}</button>{advancedBody}</>}
        </AmsgVisitedPanel>
      </div>)}
      </AmsgVisitedPanel>
    </div>
  </>;
  const inGuide = view === 'guide' && reconfigure !== 'choose' && reconfigure !== 'backend' && (!workspaceSection || (connectionVisible && !existingSetup && guideStep > 0));
  const closeButton = (
    <button
      onClick={onClose}
      className="flex-1 py-2.5 bg-slate-100 text-slate-500 font-bold rounded-xl active:scale-95 transition-transform"
    >{t('auto_f3b15420')}</button>
  );

  return (
    <>
    <SettingsDetailPage
      isOpen={isOpen}
      hidden={covered || pauseConfirmOpen || relayConfirmOpen}
      title={workspaceSection ? '' : t('auto_109d5adf')}
      onClose={onClose}
      footer={!inGuide ? undefined : (
        <>
          {guideStep === 0 ? closeButton : (
            <button
              onClick={backWithinSettings}
              disabled={loading || provisioning}
              className="flex-1 py-2.5 bg-slate-100 text-slate-500 font-bold rounded-xl active:scale-95 transition-transform"
            >{t('auto_75ef1241')}</button>
          )}
          {/* 第 1 步没连上就不放行：后面几步都要问这台后端，跳过去只会看到一排开不了的开关。 */}
          <button
            onClick={() => {
              if (guideStep < GUIDE_STEPS.length) setGuideStep(step => step + 1);
              else { setView('panel'); setReconfigure(null); reconfigureOrigin.current = null; setGuideStep(0); onSelectWorkspace?.('overview'); }
            }}
            disabled={loading || provisioning || (guideStep === 1 && !canContinueConnection)}
            className="flex-1 py-2.5 bg-primary text-white font-bold rounded-xl active:scale-95 transition-transform disabled:opacity-40"
          >
            {guideStep === 0 ? t('auto_59d89e86')
              : guideStep === 1 ? (canContinueConnection ? t('auto_ea0ef2ae') : reconfigure === 'review' ? t('auto_2efb660c') : t('auto_968cf71d'))
              : guideStep === 2 ? (pushStatus?.hasSubscription ? t('auto_ea0ef2ae') : t('auto_43f737d8'))
              : guideStep === 3 ? t('auto_ea0ef2ae')
              : t('auto_33246f6a')}
          </button>
        </>
      )}
    >
      <div ref={topRef} className={`space-y-4 text-sm text-slate-600 ${workspaceSection ? 'amsg-modern-content' : ''}`}>
        <AmsgRescueSettingsBanner />
        {configLoadError ? (
          <div role="alert" className="bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3 text-xs text-amber-700 space-y-2">
            <p>{configLoadError}</p>
            <button type="button" onClick={() => void refresh().catch(() => {})} className="font-bold underline">{t('auto_990f20d4')}</button>
          </div>
        ) : null}
        {workspaceSection ? workspaceContent : inGuide ? guideContent : panelContent}
      </div>
    </SettingsDetailPage>
    {/* 最终确认独立于配置子页，返回优先取消确认。 */}
    <ConfirmDialog
      isOpen={pauseConfirmOpen}
      title={t('auto_b540fb4d')}
      message={tx('暂停后，到点的主动消息、离开后消息和见面提醒都不发，云端生成照常。恢复后只补发晚到一小时以内的，更早的作废，每天或每周重复的跳到下一次。')}
      confirmText={t('auto_130448bc')}
      variant="warning"
      onConfirm={() => void applyCronTrigger(false)}
      onCancel={() => setPauseConfirmOpen(false)}
    />
    {/* 中转要在中间解开 TLS 才能转发，打开前强制读 5 秒，确认后才存盘 */}
    <ConfirmDialog
      isOpen={relayConfirmOpen}
      title={t('auto_bce4a7c7')}
      message={(
        // 共用弹窗的正文默认是小号浅灰字；这份提醒要逐条读完，字号、颜色都提一档，重点加粗
        <ul className="list-disc pl-4 space-y-2.5 text-[15px] leading-relaxed font-medium text-slate-700">
          <li>{t('auto_8253f84e')}<strong className="font-bold text-slate-900">{t('auto_4e584212')}</strong>{t('auto_34588ccf')}</li>
          <li>{t('auto_becfbc0d')}<strong className="font-bold text-slate-900">{t('auto_d3e61d46')}</strong>{t('auto_7cbe401e')}<strong className="font-bold text-slate-900">{t('auto_326599ed')}</strong>{t('auto_d33c32e0')}</li>
          <li>{t('auto_112c9385')}<strong className="font-bold text-slate-900">{t('auto_6e7165fa')}</strong>{t('auto_e713dcde')}<strong className="font-bold text-slate-900">{t('auto_ce134a8d')}</strong>{t('auto_c67384c5')}</li>
          <li>{t('auto_0259e80b')}<strong className="font-bold text-slate-900">{t('auto_19cd3319')}</strong>{t('auto_37f36113')}</li>
          <li className="text-red-600 marker:text-red-600"><strong className="font-bold">{t('auto_e7e65987')}</strong></li>
          <li>{t('auto_88b048d5')}</li>
        </ul>
      )}
      confirmText={t('auto_fcf78487')}
      cancelText={t('auto_607e5714')}
      variant="warning"
      confirmDelaySeconds={5}
      onConfirm={() => {
        setRelayConfirmOpen(false);
        void saveRelay(true);
      }}
      onCancel={() => setRelayConfirmOpen(false)}
    />
    {confirmDialog}
    </>
  );
};

export default React.memo(ActiveMsgGlobalSettingsModal);
