import CharacterLinkActions from '../components/character/CharacterLinkActions';
import CharacterApiPanel from '../components/character/CharacterApiPanel';
import CharacterSettingsSection from '../components/character/CharacterSettingsSection';
import ProfileTextField from '../components/character/ProfileTextField';
import CharacterStatsPanel from '../components/character/CharacterStatsPanel';
import { characterRemark } from '../utils/characterRemark';
import { useLocalBackHandler } from '../hooks/useLocalBackHandler';
import { loadCharacterContextMessages } from '../utils/chatContextRange';

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useOS } from '../context/OSContext';
import { AppID, CharacterProfile, CharacterExportData, UserImpression, MemoryFragment, type Worldbook } from '../types';
import { SlidersHorizontal, SpeakerHigh, Books, BookOpen } from '@phosphor-icons/react';
import Modal from '../components/os/Modal';
import Switch from '../components/os/Switch';
import BackButton from '../components/os/BackButton';
import { useConfirmDialog } from '../hooks/useConfirmDialog';
import { processImage } from '../utils/file';
import { DB } from '../utils/db';
import { ContextBuilder } from '../utils/context';
import { buildSARMemoryBoundaryInstruction, formatMessageWithTime, formatMessageForPrompt } from '../utils/messageFormat';
import { DEFAULT_ARCHIVE_PROMPTS } from '../components/chat/ChatConstants';
import ImpressionPanel from '../components/character/ImpressionPanel';
import RoomPlatePanel from '../components/character/RoomPlatePanel';
import MemoryArchivist from '../components/character/MemoryArchivist';
import { isReplacedByForceArchive } from '../utils/memoryArchiveIndex';
import MonthlyRecallSetting, { MemoryEyeHelpButton } from '../components/character/MonthlyRecallSetting';
import { resolveLinkedArchives, useLinkedArchives } from '../utils/memoryPalace/linkedArchive';
import { updateStoredMemoryNode } from '../utils/memoryPalace/vectorStore';
import { MemoryNodeDB } from '../utils/memoryPalace/db';
import ChibiStudio, { ChibiShelfPanel } from '../components/character/ChibiStudio';
import TokenImg from '../components/os/TokenImg';
import OverflowRow from '../components/os/OverflowRow';
import { resolveBlobRefsDeep, migrateDataUrlToRef } from '../utils/blobRef';
import { characterLaunch } from '../utils/characterLaunch';
import { safeFetchJson, extractContent } from '../utils/safeApi';
import { isOutputLimitError, isTruncatedCompletionAtOutputLimit, outputLimitIncompleteMessage, outputLimitShortMessage } from '../utils/outputLimit';
import { fetchMiniMaxVoices, MiniMaxVoiceItem } from '../utils/minimaxVoice';
import { resolveMiniMaxApiKey } from '../utils/minimaxApiKey';
import { normalizeElevenLabsVoiceId, synthesizeSpeechElevenLabsDetailed } from '../utils/elevenLabsTts';
import { isElevenLabsV4Model } from '../utils/elevenLabsModels';
import { normalizeUserImpression } from '../utils/impression';
import { parseGeneratedImpression } from '../utils/impressionGeneration';
import { injectMemoryPalace } from '../utils/memoryPalace/pipeline';
import { COMMON_TIMEZONES } from '../utils/timezone';
import {
    clearTimeAwarenessOverride,
    disableCharacterAmsg2Schedule,
    shouldPromptDisableAmsg2OnTimeAwarenessOff,
} from '../utils/amsg2TimeAwarenessGate';
import { buildWorldbookCatalog, resolveWorldbookCategoryMeta, toMountedWorldbook, WORLDBOOK_DEFAULT_CATEGORY, type WorldbookPackage } from '../utils/worldbook';
import { stripSensitiveCardFields } from '../utils/characterCard';
import { shareOrDownloadFile } from '../utils/shareExport';
import { readShareText } from '../utils/pngShare';
import { confirmExportSafety } from '../utils/exportGuard';
import { trackDiaryEvent, trackEvent } from '../utils/analytics';
import { sortCharacterGroups, GROUP_FILTER_UNGROUPED } from '../components/character/CharacterGroupFilter';
import { sanitizeWorldbookScenes } from '../utils/worldbookScenes';
import {
    EXTERNAL_MEMORY_MAX_CHARS,
    extractExternalMemoryText,
    getExternalMemoryLengthInfo,
    getExternalMemoryOverLimitMessage,
} from '../utils/memoryPalace/externalMemory';
import { useLanguage } from '../context/LanguageContext';
import { tx } from '../context/LanguageContext';

// ── 神经链接 · 列表页视觉件（主题色留白风）────────────────────
// 之前的「星点 + 玻璃饰带 + 华丽头像框」看久了眼花、低端机也重绘卡。
// 改成留白为主的干净版：主题色淡底、圆角方钮、朴素圆头像、素白卡片。
// 神经链接是系统界面，强调色一律用主题色 token（底色按主题色相调淡），不写死紫色，用户换主题色时整页跟着变。
// 无常驻动画 / 无 filter / 无大模糊阴影，既清爽又省电。仅列表页，编辑页不动。

/** 顶栏圆角方钮（squircle）：白底细紫描边 + 线性图标 + 底部小字标签 */
const ToolButton: React.FC<{ label: string; title?: string; onClick: () => void; children: React.ReactNode }> = ({ label, title, onClick, children }) => (
    <button onClick={onClick} title={title} className="flex flex-col items-center gap-1.5 active:scale-90 transition-transform">
        <span className="w-12 h-12 flex items-center justify-center rounded-2xl bg-white border border-primary/25 text-primary shadow-[0_2px_6px_rgba(15,23,42,0.06)]">
            {children}
        </span>
        <span className="text-[11px] text-primary/65 font-medium tracking-wider">{label}</span>
    </button>
);

const CharacterCard: React.FC<{
    char: CharacterProfile;
    /** 当前激活（正在聊）的角色走淡紫高亮 */
    active?: boolean;
    onClick: () => void;
    onDelete: (e: React.MouseEvent) => void;
}> = ({ char, active, onClick, onDelete }) => {
  const { t } = useLanguage();
  return (
    <div
        data-guide={char.id === 'preset-sully-v2' ? 'sully-card' : undefined}
        onClick={onClick}
        className={`relative px-4 py-3.5 rounded-3xl border bg-white transition-colors cursor-pointer group shrink-0 shadow-[0_2px_10px_rgba(15,23,42,0.05)] ${
            active ? 'border-primary/50' : 'border-slate-100 hover:border-primary/30'
        }`}
    >
        <div className="flex items-center gap-4">
            <div className="w-14 h-14 shrink-0 rounded-full overflow-hidden border border-primary/20 bg-primary/5">
                <TokenImg value={char.avatar} className="w-full h-full object-cover" alt={char.name} />
            </div>
            <div className="flex-1 min-w-0 pr-6">
                <h3 className="text-lg font-bold truncate text-slate-800">
                    {char.name}
                </h3>
                <p className="text-xs truncate mt-0.5 text-primary/55">
                    {char.description || t('auto_4b64e784')}
                </p>
            </div>
        </div>
        <button
            onClick={onDelete}
            className="absolute top-1/2 -translate-y-1/2 right-4 w-7 h-7 flex items-center justify-center rounded-full bg-slate-50 border border-slate-100 text-slate-300 hover:text-primary/70 hover:border-primary/30 active:scale-90 transition-colors"
        >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-3.5 h-3.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
            </svg>
        </button>
    </div>
);
};

const Character: React.FC<{ profileCharacterId?: string }> = ({ profileCharacterId }) => {
  const { t } = useLanguage();
  const { closeApp, openApp, characters, activeCharacterId, setActiveCharacterId, addCharacter, updateCharacter, deleteCharacter, characterGroups, createCharacterGroup, renameCharacterGroup, deleteCharacterGroup, apiConfig, addToast, userProfile, worldbooks, addWorldbook } = useOS();
  const { requestConfirm, confirmDialog } = useConfirmDialog();
  const launchIntent = profileCharacterId ? null : characterLaunch.peek();
  const [view, setView] = useState<'list' | 'detail'>(() => profileCharacterId || launchIntent ? 'detail' : 'list');
  const [charPage, setCharPage] = useState(0); // 角色列表分页（每页 6 个，仅未建分组时）
  // 分组展开状态：存"已展开"的分组 id（未记录 = 收起）。跨会话记住，key 见下
  const [expandedGroups, setExpandedGroups] = useState<string[]>(() => {
      try {
          const raw = localStorage.getItem('os_char_groups_expanded');
          if (raw) {
              const arr = JSON.parse(raw);
              if (Array.isArray(arr)) return arr;
          }
      } catch {}
      return [GROUP_FILTER_UNGROUPED]; // 首次进入只展开「未分组」，命名分组默认收起
  });
  const toggleGroupExpanded = (id: string) => {
      setExpandedGroups(prev => {
          const next = prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id];
          try { localStorage.setItem('os_char_groups_expanded', JSON.stringify(next)); } catch {}
          return next;
      });
  };
  const [detailTab, setDetailTab] = useState<'identity' | 'memory' | 'impression' | 'plates' | 'chibi' | 'stats'>(() => launchIntent?.openChibiStudio ? 'chibi' : 'identity');
  // QQ捏人工坊（手办柜）全屏覆盖层
  const [showChibiStudio, setShowChibiStudio] = useState(() => !!launchIntent?.openChibiStudio);
  const [editingId, setEditingId] = useState<string | null>(() => profileCharacterId || launchIntent?.charId || null);
  const formData = characters.find(character => character.id === editingId);
  const linkedMemoryEnabled = !!formData?.memoryPalaceEnabled;
  const archiveMemories = useLinkedArchives(formData?.id, formData?.memories, !profileCharacterId && linkedMemoryEnabled);
  const { memoryPalaceConfig, remoteVectorConfig } = useOS();
  const [expandedMountedBookIds, setExpandedMountedBookIds] = useState<Set<string>>(new Set());
  const [isCompressing, setIsCompressing] = useState(false);
  // 头像 URL 输入的 draft, 不逐字 commit 到 formData.avatar —— 否则每输入一个字符,
  // 所有引用 char.avatar 的 <img> 都会拿到不完整字符串当相对路径请求根目录,
  // 导致打字时疯狂 GET / 和满屏破图. 失焦 / 回车才校验 + commit.
  const [avatarUrlDraft, setAvatarUrlDraft] = useState('');
  // 生活记录被全局隐藏的模块（档案 App 长按页签隐藏）——对应的小开关行直接不显示
  const [hiddenLifeModules, setHiddenLifeModules] = useState<string[]>([]);
  useEffect(() => {
      DB.getLifeRecordSettings()
          .then(s => setHiddenLifeModules(s?.hiddenModules || []))
          .catch(() => {});
  }, []);
  useEffect(() => {
      if (profileCharacterId) return;
      const apply = () => {
          const intent = characterLaunch.consume();
          if (!intent) return;
          if (!characters.some(character => character.id === intent.charId)) { setView('list'); return; }
          setEditingId(intent.charId); setView('detail');
          setDetailTab(intent.detailTab || (intent.openChibiStudio ? 'chibi' : 'identity'));
          setShowChibiStudio(!!intent.openChibiStudio);
      };
      apply();
      return characterLaunch.subscribe(apply);
  }, [characters, profileCharacterId]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cardImportRef = useRef<HTMLInputElement>(null);
  
  // Race Condition Guards
  const editingIdRef = useRef<string | null>(null);
  
  // Modals
  const [showImportModal, setShowImportModal] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [showBatchModal, setShowBatchModal] = useState(false); 
  // 云端 amsg2 任务没清干净、本地删除被拦下的角色 → 弹「重试 / 仍然删除」二次确认。
  const [cloudCleanupFailTarget, setCloudCleanupFailTarget] = useState<string | null>(null);
  // 删除要先 await 云端任务取消（名下有 amsg2 任务时），期间锁住按钮防连点。
  const [isDeleting, setIsDeleting] = useState(false);
  const [showTimeAwareAmsgModal, setShowTimeAwareAmsgModal] = useState(false);
  const [isDisablingAmsgFromTimeAware, setIsDisablingAmsgFromTimeAware] = useState(false);
  const [showWorldbookModal, setShowWorldbookModal] = useState(false); // New Modal
  useLocalBackHandler(() => {
      if (showWorldbookModal) setShowWorldbookModal(false);
      else if (!isDisablingAmsgFromTimeAware) setShowTimeAwareAmsgModal(false);
      return true;
  }, 45, !!profileCharacterId && (showTimeAwareAmsgModal || showWorldbookModal));
  // 挂载世界书弹窗：搜索词 + 当前展开的分组（分组默认折叠，避免全量条目一次性渲染卡爆）
  const [wbModalSearch, setWbModalSearch] = useState('');
  const [wbModalExpandedCategory, setWbModalExpandedCategory] = useState<string | null>(null);
  const [showGroupModal, setShowGroupModal] = useState(false); // 角色分组管理
  const [newGroupName, setNewGroupName] = useState('');
  // 编辑页「新建分组并指派」的内联输入
  const [detailGroupDraft, setDetailGroupDraft] = useState<string | null>(null);

  const [importText, setImportText] = useState('');
  const [exportText, setExportText] = useState('');
  const [isProcessingMemory, setIsProcessingMemory] = useState(false);
  const [importStatus, setImportStatus] = useState('');
  const importLengthInfo = useMemo(() => getExternalMemoryLengthInfo(importText), [importText]);

  // Batch Summarize State
  const [batchRange, setBatchRange] = useState({ start: '', end: '' });
  const [isBatchProcessing, setIsBatchProcessing] = useState(false);
  const [batchProgress, setBatchProgress] = useState('');

  // Archive Prompts State (shared with ChatApp)
  const [archivePrompts, setArchivePrompts] = useState<{id: string, name: string, content: string}[]>(DEFAULT_ARCHIVE_PROMPTS);
  const [selectedPromptId, setSelectedPromptId] = useState<string>('preset_rational');
  const [editingPrompt, setEditingPrompt] = useState<{id: string, name: string, content: string} | null>(null);
  const [showPromptEditor, setShowPromptEditor] = useState(false);

  // Impression State
  const [isGeneratingImpression, setIsGeneratingImpression] = useState(false);
  const [isLoadingVoices, setIsLoadingVoices] = useState(false);
  const [isTestingElevenLabsVoice, setIsTestingElevenLabsVoice] = useState(false);
  const [voiceOptions, setVoiceOptions] = useState<Record<'system' | 'voice_cloning' | 'voice_generation', MiniMaxVoiceItem[]>>({
      system: [],
      voice_cloning: [],
      voice_generation: [],
  });

  const handleLoadMiniMaxVoices = async () => {
      const minimaxApiKey = resolveMiniMaxApiKey(apiConfig);
      if (!minimaxApiKey) {
          addToast(t('auto_70e8f5d0'), 'error');
          return;
      }

      setIsLoadingVoices(true);
      try {
          const result = await fetchMiniMaxVoices(minimaxApiKey, 'all');
          setVoiceOptions({
              system: result.system_voice,
              voice_cloning: result.voice_cloning,
              voice_generation: result.voice_generation,
          });
          addToast(t('auto_dc707771').split('{length}').join(String(result.system_voice.length)).split('{length2}').join(String(result.voice_cloning.length)).split('{length3}').join(String(result.voice_generation.length)), 'success');
      } catch (e: any) {
          console.error('[MiniMax Voice] load failed', e);
          addToast(e?.message || t('auto_5a9ee076'), 'error');
      } finally {
          setIsLoadingVoices(false);
      }
  };

  const applyVoiceToCharacter = (voice: MiniMaxVoiceItem, source: 'system' | 'voice_cloning' | 'voice_generation') => {
      if (!formData) return;
      handleChange('voiceProfile', {
          ...(formData.voiceProfile || {}),
          provider: 'minimax',
          voiceId: voice.voice_id,
          voiceName: voice.voice_name || '',
          source,
          model: formData.voiceProfile?.model || 'speech-2.8-hd',
          notes: formData.voiceProfile?.notes || '',
      });
      addToast(`已应用音色：${voice.voice_name || voice.voice_id}`, 'success');
      trackEvent('应用音色到角色', { source });
  };

  const handleTestElevenLabsVoice = async () => {
      if (!formData || isTestingElevenLabsVoice) return;
      const voiceId = normalizeElevenLabsVoiceId(formData.voiceProfile?.elevenLabsVoiceId);
      if (!voiceId) {
          addToast(t('auto_d88c363c'), 'info');
          return;
      }
      if (!apiConfig.elevenLabsApiKey?.trim()) {
          addToast(t('auto_a56c2f48'), 'info');
          return;
      }
      setIsTestingElevenLabsVoice(true);
      let previewUrl = '';
      const releasePreviewUrl = () => {
          if (previewUrl.startsWith('blob:')) URL.revokeObjectURL(previewUrl);
          previewUrl = '';
      };
      try {
          const previewChar: CharacterProfile = {
              ...formData,
              voiceProfile: { ...(formData.voiceProfile || {}), elevenLabsVoiceId: voiceId },
          };
          const { url } = await synthesizeSpeechElevenLabsDetailed(
              `你好，我是${formData.name || '你的角色'}。现在能听见我的声音吗？`,
              previewChar,
              apiConfig,
          );
          previewUrl = url;
          const audio = new Audio(url);
          audio.onended = releasePreviewUrl;
          audio.onerror = releasePreviewUrl;
          await audio.play();
          addToast(t('auto_d96c5741'), 'success');
      } catch (error: any) {
          releasePreviewUrl();
          addToast(error?.message || t('auto_025da1ca'), 'error');
      } finally {
          setIsTestingElevenLabsVoice(false);
      }
  };

  // Load archive prompts from localStorage (shared with ChatApp)
  useEffect(() => {
      const savedPrompts = localStorage.getItem('chat_archive_prompts');
      if (savedPrompts) {
          try {
              const parsed = JSON.parse(savedPrompts);
              const merged = [...DEFAULT_ARCHIVE_PROMPTS, ...parsed.filter((p: any) => !p.id.startsWith('preset_'))];
              setArchivePrompts(merged);
          } catch(e) {}
      }
      const savedId = localStorage.getItem('chat_active_archive_prompt_id');
      if (savedId) setSelectedPromptId(savedId);
  }, []);

  // Sync Ref with State
  useEffect(() => {
      editingIdRef.current = editingId;
      setShowTimeAwareAmsgModal(false);
  }, [editingId]);

  // 草稿只跟随已保存的头像，输入中的 URL 等到失焦再提交。
  useEffect(() => {
    const av = formData?.avatar || '';
    setAvatarUrlDraft(/^https?:\/\/.+/i.test(av) ? av : '');
  }, [editingId, formData?.avatar]);

  const handleBack = () => {
      if (view === 'detail') {
          setView('list');
          setEditingId(null);
      } else closeApp();
  };

  const handleAddGroup = async () => {
      const name = newGroupName.trim();
      if (!name) return;
      if (characterGroups.some(g => g.name === name)) {
          addToast(t('auto_fe490cd8'), 'error');
          return;
      }
      await createCharacterGroup(name);
      setNewGroupName('');
  };

  // 新建后直接进入这位角色的「设定」。
  const handleAddCharacter = async () => {
      const created = await addCharacter();
      setEditingId(created.id);
      setDetailTab('identity');
      setView('detail');
  };

  const handleChange = (field: keyof CharacterProfile, value: any) => {
      if (editingId) updateCharacter(editingId, { [field]: value });
  };

  // 关闭「聊天 · 时间感知强化」时：主动消息 2.0 依赖现实时间调度与作息，若当前角色正开着 2.0，
  // 默认引导一并停用并清远端排期；用户必须主动点确认才能保留 2.0。
  const handleToggleChatTimeAwareness = () => {
      if (!formData) return;
      if (formData.timeAwarenessEnabled === false) {
          updateCharacter(formData.id, prev => ({
              timeAwarenessEnabled: true,
              activeMsg2Config: clearTimeAwarenessOverride(prev.activeMsg2Config),
          }));
          return;
      }
      if (shouldPromptDisableAmsg2OnTimeAwarenessOff(formData)) {
          setShowTimeAwareAmsgModal(true);
          return;
      }
      handleChange('timeAwarenessEnabled', false);
  };

  const confirmDisableTimeAwarenessAndAmsg2 = async () => {
      if (!formData || isDisablingAmsgFromTimeAware) return;
      const targetChar = characters.find(c => c.id === formData.id) ?? formData;
      const targetId = targetChar.id;
      setIsDisablingAmsgFromTimeAware(true);
      try {
          const outcome = await disableCharacterAmsg2Schedule(targetChar);
          if (outcome.cleanupFailed) {
              addToast(t('auto_c0e8726f'), 'error');
          }
          updateCharacter(targetId, prev => ({
              timeAwarenessEnabled: false,
              activeMsg2Config: outcome.applyToConfig(prev.activeMsg2Config),
          }));
          addToast(t('auto_1c6bfe62').split('{toastMessage}').join(String(outcome.toastMessage)), outcome.toastType);
          setShowTimeAwareAmsgModal(false);
      } finally {
          setIsDisablingAmsgFromTimeAware(false);
      }
  };

  const confirmKeepAmsg2WithoutTimeAwareness = () => {
      if (!formData || isDisablingAmsgFromTimeAware) return;
      updateCharacter(formData.id, prev => ({
          timeAwarenessEnabled: false,
          activeMsg2Config: {
              ...(prev.activeMsg2Config ?? { enabled: true }),
              allowWithoutTimeAwareness: true,
          },
      }));
      setShowTimeAwareAmsgModal(false);
      addToast(t('auto_c58104ab'), 'info');
  };

  // Worldbook Logic
  const mountWorldbook = (bookId: string) => {
      if (!formData) return;
      const book = worldbooks.find(b => b.id === bookId);
      if (!book) return;

      const currentBooks = formData.mountedWorldbooks || [];
      if (currentBooks.some(b => b.id === book.id)) {
          addToast(t('auto_22873a9e'), 'info');
          return;
      }

      // CACHE THE CONTENT, include category
      const newBookEntry = toMountedWorldbook(book);
      handleChange('mountedWorldbooks', [...currentBooks, newBookEntry]);
      setShowWorldbookModal(false);
      addToast(t('auto_0543bdc8').split('{title}').join(String(book.title)), 'success');
      trackEvent('给角色挂载世界书');
  };

  // Mount entire worldbook (category)
  const mountCategory = (category: string) => {
      if (!formData) return;
      const booksToMount = worldbooks.filter(b => (b.category || WORLDBOOK_DEFAULT_CATEGORY) === category);
      if (booksToMount.length === 0) return;

      const currentBooks = formData.mountedWorldbooks || [];
      const newEntries = [];
      let addedCount = 0;

      for (const book of booksToMount) {
          if (!currentBooks.some(b => b.id === book.id)) {
              newEntries.push(toMountedWorldbook(book));
              addedCount++;
          }
      }

      if (addedCount > 0) {
          handleChange('mountedWorldbooks', [...currentBooks, ...newEntries]);
          addToast(t('auto_16ab239b').split('{category}').join(String(category)).split('{addedCount}').join(String(addedCount)), 'success');
      } else {
          addToast(t('auto_d379cdac'), 'info');
      }
      setShowWorldbookModal(false);
  };

  // Mount all worldbooks in an outer group
  const mountOuterGroup = (groupName: string) => {
      if (!formData) return;
      const booksToMount = worldbooks.filter(b => (b.group || '').trim() === groupName);
      if (booksToMount.length === 0) return;

      const currentBooks = formData.mountedWorldbooks || [];
      const newEntries = [];
      let addedCount = 0;

      for (const book of booksToMount) {
          if (!currentBooks.some(b => b.id === book.id)) {
              newEntries.push(toMountedWorldbook(book));
              addedCount++;
          }
      }

      if (addedCount > 0) {
          handleChange('mountedWorldbooks', [...currentBooks, ...newEntries]);
          addToast(t('auto_002a6ef0').split('{groupName}').join(String(groupName)).split('{addedCount}').join(String(addedCount)), 'success');
      } else {
          addToast(t('auto_1408f486'), 'info');
      }
      setShowWorldbookModal(false);
  };

  const unmountWorldbook = (bookId: string) => {
      if (!formData) return;
      const currentBooks = formData.mountedWorldbooks || [];
      handleChange('mountedWorldbooks', currentBooks.filter(b => b.id !== bookId));
  };

  // 挂载弹窗的分组与世界书目录。必须 useMemo：弹窗没打开时编辑表单每敲一个字不会重复重算。
  const wbModalCatalog = useMemo(() => buildWorldbookCatalog(worldbooks), [worldbooks]);

  // 搜索态：按标题 / 世界书名 / 外层分组名过滤，最多展示前 60 条避免长列表卡顿。
  const WB_SEARCH_LIMIT = 60;
  const wbModalSearchResults = useMemo(() => {
      const query = wbModalSearch.trim().toLowerCase();
      if (!query) return null;
      const matched = worldbooks.filter(wb =>
          wb.title.toLowerCase().includes(query) ||
          (wb.category || WORLDBOOK_DEFAULT_CATEGORY).toLowerCase().includes(query) ||
          (wb.group || '').toLowerCase().includes(query)
      );
      return { books: matched.slice(0, WB_SEARCH_LIMIT), total: matched.length };
  }, [worldbooks, wbModalSearch]);

  const openWorldbookModal = () => {
      setWbModalSearch('');
      setWbModalExpandedCategory(null);
      setShowWorldbookModal(true);
      trackEvent('打开挂载世界书弹窗');
  };

  // ... (Other handlers unchanged)
  const handleToggleActiveMonth = (year: string, month: string) => {
      if (!formData) return;
      const key = `${year}-${month}`;
      const current = formData.activeMemoryMonths || [];
      const next = current.includes(key) ? current.filter(k => k !== key) : [...current, key];
      handleChange('activeMemoryMonths', next);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
          try {
              setIsCompressing(true);
              const processedBase64 = await processImage(file);
              // 头像存令牌，二进制单独躺在 blob_assets 里（省掉 base64 那 ~33% 的膨胀）。
              // 同一张图之前存过就复用它的令牌；转不动时原样还回这条 data URL，图不会丢。
              handleChange('avatar', await migrateDataUrlToRef(processedBase64));
              addToast(t('auto_b44d98bf'), 'success');
          } catch (error: any) { 
              addToast(error.message || t('auto_7ed1686d'), 'error'); 
          } finally {
              setIsCompressing(false);
              if (fileInputRef.current) fileInputRef.current.value = '';
          }
      }
  };
  
  const handleRefineMonth = async (year: string, month: string, rawText: string, formattedPrompt?: string) => {
      if (!apiConfig.apiKey) { addToast(t('auto_0e46ed78'), 'error'); return; }
      if (!formData) return;

      const targetId = formData.id; // LOCK ID
      trackEvent('提炼当月核心记忆');

      // Build lightweight character identity context (no memories - we're generating those)
      let identityContext = `[角色身份]\n名字: ${formData.name}\n`;
      if (formData.systemPrompt) identityContext += `核心性格/指令:\n${formData.systemPrompt}\n`;
      if (formData.worldview?.trim()) identityContext += `世界观设定: ${formData.worldview}\n`;
      identityContext += `互动对象: ${userProfile.name}`;
      if (userProfile.bio) identityContext += ` (${userProfile.bio})`;
      identityContext += '\n\n';

      // Gemini 3.1 preview 对"人设堆 3000+ token → 迟到任务句"的 all-in-one user 消息
      // 会静默拒答（completion_tokens=0，代理回 "Token count: N" stub 污染记忆库）。
      // 两条对抗措施一起上：
      //   (A) 任务声明放最前，明确这是总结不是角色扮演
      //   (B) 拆 system+user：规则/身份/任务走 system，原始日记走 user，
      //       让模型看清哪段是指令、哪段是数据
      const taskPreamble = `### 任务（最优先，请先读此段再读后文）
你正在执行"月度记忆精炼"：把 user 消息里提供的【${year}-${month} 每日记忆碎片】压缩成一份简洁的月度核心记忆。
这是**总结写作任务**，不是角色扮演对话——不要进入聊天模式、不要等待对方发言、不要只输出空白或沉默，直接输出总结正文。`;
      const sarMemoryBoundary = buildSARMemoryBoundaryInstruction(rawText);

      const systemContent = formattedPrompt
          ? `${taskPreamble}${sarMemoryBoundary ? `\n\n${sarMemoryBoundary}` : ''}\n\n### 角色视角（仅供写作口吻参考）\n${identityContext}### 详细规则与输出格式\n${formattedPrompt}`
          : `${taskPreamble}${sarMemoryBoundary ? `\n\n${sarMemoryBoundary}` : ''}\n\n### 角色视角（仅供写作口吻参考）\n${identityContext}### 详细规则\n以该角色的第一人称写作，使用与日记相同的语言（中文），输出一段精简的月度核心记忆。`;
      const userContent = rawText;

      const refineUrl = `${apiConfig.baseUrl.replace(/\/+$/, '')}/chat/completions`;
      const t0 = performance.now();
      try {
          const data = await safeFetchJson(refineUrl, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiConfig.apiKey}` },
              body: JSON.stringify({
                  model: apiConfig.model,
                  messages: [
                      { role: 'system', content: systemContent },
                      { role: 'user', content: userContent },
                  ],
                  temperature: 0.3,
              })
          }, 0, 0, { appId: 'character', appName: '神经链接', charId: targetId, charName: formData.name, purpose: '月度核心记忆提炼' });
          const dt = Math.round(performance.now() - t0);
          const summary = extractContent(data);
          if (!summary) {
              // 失败时留一条诊断 warn：Gemini 3.1 preview 在某些 prompt 下会静默拒答
              // （completion_tokens=0，代理回 "Token count: N" stub），这些信息能帮
              // 之后快速确认是不是同一个坑复发
              const msg = data?.choices?.[0]?.message;
              const rawContent = typeof msg?.content === 'string' ? msg.content : '';
              const finishReason = data?.choices?.[0]?.finish_reason;
              console.warn(`🧠 [Refine ${year}-${month}] 模型返回空: dt=${dt}ms finish=${finishReason} content.length=${rawContent.length} preview=${rawContent.slice(0, 120)} usage=`, data?.usage);
              addToast(`精炼失败: 模型返回为空 (${dt}ms, finish=${finishReason || 'n/a'})，详情见控制台`, 'error');
              return;
          }
          const key = `${year}-${month}`;

          // CHECK IF USER SWITCHED
          if (editingIdRef.current === targetId) {
              // Still on same page
              handleChange('refinedMemories', { ...(formData.refinedMemories || {}), [key]: summary });
              addToast(t('auto_285250e1').split('{year}').join(String(year)).split('{month}').join(String(month)), 'success');
          } else {
              // Switched page - Save to DB directly
              const currentRefined = characters.find(c => c.id === targetId)?.refinedMemories || {};
              updateCharacter(targetId, { refinedMemories: { ...currentRefined, [key]: summary } });
              addToast(t('auto_83d16d09'), 'success');
          }
      } catch (e: any) { addToast(t('auto_457e763b').split('{message}').join(String(e.message)), 'error'); }
  };

  const handleDeleteMemories = (ids: string[]) => { if (!formData) return; handleChange('memories', (formData.memories || []).filter(m => !ids.includes(m.id))); addToast(t('auto_168322b5').split('{length}').join(String(ids.length)), 'success'); };
  const handleUpdateMemory = async (id: string, newSummary: string) => {
      if (!formData) return;
      const targetId = formData.id;
      const memory = formData.memories?.find(item => item.id === id);
      if (linkedMemoryEnabled && memory?.palaceMemoryId) {
          const source = await MemoryNodeDB.getById(memory.palaceMemoryId);
          if (!source || source.charId !== targetId) throw new Error('关联的宫殿记忆已不存在，档案文本仍保留；关闭宫殿后可按传统档案编辑');
          await updateStoredMemoryNode(memory.palaceMemoryId, { content: newSummary }, memoryPalaceConfig.embedding, remoteVectorConfig);
      }
      // In traditional mode an edit becomes an independent archive; re-enabling must not undo it.
      const update = (memories: MemoryFragment[]) => memories.map(item => item.id === id
          ? { ...item, summary: newSummary, palaceMemoryId: linkedMemoryEnabled ? item.palaceMemoryId : undefined } : item);
      updateCharacter(targetId, previous => ({ memories: update(previous.memories || []) }));
      addToast(t('auto_07505d2d'), 'success');
  };

  /**
   * 按指定日期强制重新总结：读原始聊天记录（忽略 hideBeforeMessageId），LLM 总结，
   * upsert 同日期的 'archive' MemoryFragment（'palace' 自动归档的不动，保持并存）。
   * 这是自动化的兜底路径：即使 4.5 已经被 palace 处理+隐藏+向量化，用户依然能让 AI
   * 重新阅读 4.5 原始聊天做一版手动总结。
   */
  /**
   * @param overridePromptId 用户在 MemoryArchivist 的重总结弹窗里现场选的模板 id；
   *                        没提供则退回到当前 selectedPromptId
   */
  const handleForceArchiveDate = async (dateStr: string, overridePromptId?: string): Promise<void> => {

      if (!apiConfig.apiKey || !formData) { addToast(t('auto_0e46ed78'), 'error'); return; }
      const targetId = formData.id;
      try {
          const allMsgs = await DB.getMessagesByCharId(targetId, true);
          // 忽略 hideBeforeMessageId —— 这是强制重总结的关键
          const dayMsgs = allMsgs.filter(m => {
              const d = new Date(m.timestamp);
              const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
              return key === dateStr;
          });
          if (dayMsgs.length === 0) { addToast(t('auto_abb893df').split('{dateStr}').join(String(dateStr)), 'info'); return; }

          const timeFmt = (ts: number) => new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
          const rawLog = dayMsgs
              .map(m => formatMessageWithTime(m, formData.name, userProfile.name, timeFmt))
              .join('\n');

          // 模板优先级：override（弹窗现场选）→ 当前 state → 默认 preset
          const effectivePromptId = overridePromptId || selectedPromptId;
          const templateObj = archivePrompts.find(p => p.id === effectivePromptId) || DEFAULT_ARCHIVE_PROMPTS[0];
          const characterContextInput = { char: formData, user: userProfile };
          let prompt = '' + '\n\n' + templateObj.content;
          const sarMemoryBoundary = buildSARMemoryBoundaryInstruction(rawLog);
          if (sarMemoryBoundary) prompt = `${sarMemoryBoundary}\n\n${prompt}`;
          prompt = prompt.replace(/\$\{dateStr\}/g, dateStr);
          prompt = prompt.replace(/\$\{char\.name\}/g, formData.name);
          prompt = prompt.replace(/\$\{userProfile\.name\}/g, userProfile.name);
          prompt = prompt.replace(/\$\{rawLog.*?\}/g, rawLog.substring(0, 200000));

          const data = await safeFetchJson(`${apiConfig.baseUrl.replace(/\/+$/, '')}/chat/completions`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiConfig.apiKey}` },
              body: JSON.stringify({ model: apiConfig.model, messages: (await ContextBuilder.buildCharacterRequest({ ...characterContextInput, scene: 'memory.summary' }, [{ role: 'user', content: prompt }])), temperature: 0.5, max_tokens: 8000, stream: false }),
              __sullyFixedOutputLimit: true,
          }, 0, 0, { appId: 'character', appName: '神经链接', charId: targetId, charName: formData.name, purpose: '单日记忆强制归档' });
          // 半句摘要不存：存成记忆之后补不回来，原来那条也会被它替换掉
          if (isTruncatedCompletionAtOutputLimit(data)) throw new Error(outputLimitIncompleteMessage(true));
          let summary = extractContent(data).replace(/^["']|["']$/g, '');
          if (!summary) throw new Error('空响应');

          // upsert：同日期的 mood='archive' 替换；'palace' 自动归档不碰
          const existing = formData.memories || [];
          const kept = existing.filter(m => !isReplacedByForceArchive(m, dateStr));
          const newFrag: MemoryFragment = {
              id: `mem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              date: dateStr,
              summary,
              mood: 'archive',
          };

          if (editingIdRef.current === targetId) {
              handleChange('memories', [...kept, newFrag]);
          } else {
              // 用户切角色了 —— 直接写回目标角色
              const currentMems = characters.find(c => c.id === targetId)?.memories || [];
              const curKept = currentMems.filter(m => !isReplacedByForceArchive(m, dateStr));
              updateCharacter(targetId, { memories: [...curKept, newFrag] });
          }
          addToast(t('auto_b8a4b637').split('{dateStr}').join(String(dateStr)), 'success');
      } catch (e: any) {
          addToast(isOutputLimitError(e) ? `重总结失败。${outputLimitShortMessage(true)}` : `重总结失败: ${e.message || '未知错误'}`, 'error');
      }
  };

  // NEW: Core Memory Handlers
  const handleUpdateRefinedMemory = (year: string, month: string, newContent: string) => {
      if (!formData) return;
      const key = `${year}-${month}`;
      handleChange('refinedMemories', { ...(formData.refinedMemories || {}), [key]: newContent });
      addToast(t('auto_0dbc4bc0'), 'success');
  };

  const handleDeleteRefinedMemory = (year: string, month: string) => {
      if (!formData || !formData.refinedMemories) return;
      const key = `${year}-${month}`;
      const newRefined = { ...formData.refinedMemories };
      delete newRefined[key];
      handleChange('refinedMemories', newRefined);
      addToast(t('auto_a0099d6c'), 'success');
  };

  const handleExportPreview = async () => { if (!formData) return; let mems: MemoryFragment[]; try { mems = linkedMemoryEnabled ? await resolveLinkedArchives(formData.id, formData.memories || [], true) : (formData.memories || []); } catch { addToast(t('auto_53016336'), "error"); return; } if (!mems || mems.length === 0) { addToast(t('auto_e313484a'), 'info'); return; } const sortedMemories = [...mems].sort((a, b) => a.date.localeCompare(b.date)); let text = `【角色档案】\nName: ${formData.name}\nExported: ${new Date().toLocaleString()}\n\n`; if (formData.refinedMemories) { text += `=== 核心记忆 ===\n`; Object.entries(formData.refinedMemories).sort().forEach(([k, v]) => { text += `[${k}]: ${v}\n`; }); text += `\n=== 详细日志 ===\n`; } let currentYear = '', currentMonth = ''; sortedMemories.forEach(mem => { const match = mem.date.match(/(\d{4})[-/年](\d{1,2})/); if (match) { const y = match[1], m = match[2]; if (y !== currentYear) { text += `\n[ ${y}年 ]\n`; currentYear = y; currentMonth = ''; } if (m !== currentMonth) { text += `\n-- ${parseInt(m)}月 --\n\n`; currentMonth = m; } } text += `${mem.date} ${mem.mood ? `(#${mem.mood})` : ''}\n${mem.summary}\n\n--------------------------\n\n`; }); setExportText(text); setShowExportModal(true); navigator.clipboard.writeText(text).then(() => addToast(t('auto_d963f0f8'), 'info')).catch(() => {}); };
  const handleExportMemoryFile = async () => {
      if (!exportText) return;
      try {
          const result = await shareOrDownloadFile({
              content: exportText,
              fileName: `${formData?.name || 'character'}_memories.txt`,
              mimeType: 'text/plain;charset=utf-8',
              shareTitle: '记忆档案',
          });
          addToast(result === 'shared' ? t('auto_346c4859') : t('auto_6b2f10ba'), 'success');
      } catch (error) {
          console.error('Memory export failed', error);
          addToast(t('auto_ade92b67'), 'error');
      }
  };
  
  const handleImportMemories = async () => { 
      if (!importText.trim() || !apiConfig.apiKey) { addToast(t('auto_ac9ef3ef'), 'error'); return; } 
      if (!formData) return;
      if (importLengthInfo.overLimit) {
          const message = getExternalMemoryOverLimitMessage(importText);
          setImportStatus(message);
          addToast(t('auto_a2b07095').split('{suggestedBatches}').join(String(importLengthInfo.suggestedBatches)), 'error');
          return;
      }
      
      const targetId = formData.id; // LOCK ID
      setIsProcessingMemory(true); 
      setImportStatus('准备清洗：只整理时间和结构，不压缩内容…');
      trackEvent('执行记忆导入清洗');
      
      try { 
          const result = await extractExternalMemoryText(
              importText,
              targetId,
              formData.name,
              userProfile.name,
              {
                  baseUrl: apiConfig.baseUrl,
                  apiKey: apiConfig.apiKey,
                  model: apiConfig.model,
              },
              stage => setImportStatus(stage),
          );
          const failedBatch = result.batches.find(batch => !batch.ok);
          if (failedBatch) {
              throw new Error(
                  `第 ${failedBatch.index}/${failedBatch.total} 批未能无损清洗：${failedBatch.error || '完整性校验失败'}。本次没有写入任何记忆`,
              );
          }
          if (result.memories.length === 0) {
              throw new Error('没有整理出可导入的记忆');
          }

          const pad2 = (value: number) => String(value).padStart(2, '0');
          const newMems: MemoryFragment[] = result.memories.map(memory => {
              const date = new Date(memory.createdAt);
              return {
                  id: `mem-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
                  date: `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`,
                  // content 是保真清洗后的完整事件，不再二次概括成短 summary。
                  summary: memory.content,
                  mood: memory.mood || '记录',
              };
          });
          if (editingIdRef.current === targetId) {
              handleChange('memories', [...(formData.memories || []), ...newMems]);
              setShowImportModal(false);
              setImportText('');
              addToast(t('auto_5b36547c').split('{length}').join(String(newMems.length)), 'success');
          } else {
              // Background update
              const currentMems = characters.find(c => c.id === targetId)?.memories || [];
              updateCharacter(targetId, { memories: [...currentMems, ...newMems] });
              addToast(t('auto_213f3dd4').split('{length}').join(String(newMems.length)), 'success');
          }
      } catch (e: any) { setImportStatus(`错误: ${e.message || '未知错误'}`); addToast(t('auto_2bb05f96'), 'error'); } finally { setIsProcessingMemory(false); } 
  };
  
  const handleBatchSummarize = async () => {

        if (!apiConfig.apiKey || !formData) return;
        
        const targetId = formData.id; // LOCK ID
        setIsBatchProcessing(true);
        setBatchProgress('Initializing...');
        trackEvent('执行批量记忆总结');
        
        try {
            const msgs = await DB.getMessagesByCharId(targetId, true);
            const validMsgs = msgs.filter(m => !formData.hideBeforeMessageId || m.id >= formData.hideBeforeMessageId);
            const msgsByDate: Record<string, any[]> = {};
            
            msgs.forEach(m => {
                const d = new Date(m.timestamp);
                const year = d.getFullYear();
                const month = String(d.getMonth() + 1).padStart(2, '0');
                const day = String(d.getDate()).padStart(2, '0');
                const dateStr = `${year}-${month}-${day}`;
                
                if (batchRange.start && dateStr < batchRange.start) return;
                if (batchRange.end && dateStr > batchRange.end) return;
                
                if (!msgsByDate[dateStr]) msgsByDate[dateStr] = [];
                msgsByDate[dateStr].push(m);
            });

            const dates = Object.keys(msgsByDate).sort();
            const newMemories: MemoryFragment[] = [];
            let hitOutputLimit = false;

            await injectMemoryPalace(formData);
            const characterContextInput = { char: formData, user: userProfile };

            for (let i = 0; i < dates.length; i++) {
                const date = dates[i];
                setBatchProgress(`Processing ${date} (${i+1}/${dates.length})`);
                
                const dayMsgs = msgsByDate[date];
                const timeFmt = (ts: number) => new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
                const rawLog = dayMsgs
                    .map(m => formatMessageWithTime(m, formData.name, userProfile.name, timeFmt))
                    .join('\n');

                // Use selected template (same as ChatApp) with variable substitution
                const templateObj = archivePrompts.find(p => p.id === selectedPromptId) || DEFAULT_ARCHIVE_PROMPTS[0];
                let prompt = '' + '\n\n' + templateObj.content;
                const sarMemoryBoundary = buildSARMemoryBoundaryInstruction(rawLog);
                if (sarMemoryBoundary) prompt = `${sarMemoryBoundary}\n\n${prompt}`;
                prompt = prompt.replace(/\$\{dateStr\}/g, date);
                prompt = prompt.replace(/\$\{char\.name\}/g, formData.name);
                prompt = prompt.replace(/\$\{userProfile\.name\}/g, userProfile.name);
                prompt = prompt.replace(/\$\{rawLog.*?\}/g, rawLog.substring(0, 200000));

                let data: any = null;
                try {
                    data = await safeFetchJson(`${apiConfig.baseUrl.replace(/\/+$/, '')}/chat/completions`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiConfig.apiKey}` },
                        body: JSON.stringify({
                            model: apiConfig.model,
                            messages: (await ContextBuilder.buildCharacterRequest({ ...characterContextInput, scene: 'memory.summary' }, [{ role: "user", content: prompt }])),
                            max_tokens: 8000,
                            temperature: 0.5
                        }),
                        __sullyFixedOutputLimit: true,
                    }, 0, 0, { appId: 'character', appName: '神经链接', charId: targetId, charName: formData.name, purpose: '批量记忆总结' });
                } catch (e) {
                    // 单天失败软跳过，继续后面的日期（与原 if(response.ok) 的语义一致）；输出上限的原因记下来最后说
                    if (isOutputLimitError(e)) hitOutputLimit = true;
                }

                // 半句摘要不存，同样算这天失败
                if (data && isTruncatedCompletionAtOutputLimit(data)) {
                    hitOutputLimit = true;
                    data = null;
                }
                if (data) {
                    let summary = extractContent(data);
                    summary = summary.replace(/^["']|["']$/g, '').trim();

                    if (summary) {
                        newMemories.push({
                            id: `mem-${Date.now()}-${Math.random()}`,
                            date: date,
                            summary: summary,
                            mood: 'auto'
                        });
                    }
                }
                await new Promise(r => setTimeout(r, 500));
            }

            const totalDays = dates.length;
            const okCount = newMemories.length;
            const toastLevel: 'success' | 'info' | 'error' =
                okCount === 0 ? 'error' : okCount < totalDays ? 'info' : 'success';
            const limitNotice = hitOutputLimit ? `。${outputLimitShortMessage(true)}` : '';
            const toastMsg = okCount === 0
                ? `批量总结失败：${totalDays} 天均未生成记忆${limitNotice || '（请检查 API/模型）'}`
                : okCount < totalDays
                    ? `批量总结完成：${okCount}/${totalDays} 天成功（部分失败）${limitNotice}`
                    : `批量总结完成：已生成 ${okCount} 条记忆`;

            if (editingIdRef.current === targetId) {
                if (okCount > 0) handleChange('memories', [...(formData.memories || []), ...newMemories]);
                setBatchProgress('Done!');
                setTimeout(() => {
                    setIsBatchProcessing(false);
                    setShowBatchModal(false);
                    addToast(toastMsg, toastLevel);
                }, 1000);
            } else {
                // Background update
                if (okCount > 0) {
                    const currentMems = characters.find(c => c.id === targetId)?.memories || [];
                    updateCharacter(targetId, { memories: [...currentMems, ...newMemories] });
                }
                setIsBatchProcessing(false);
                setShowBatchModal(false);
                addToast(`${formData.name}：${toastMsg}`, toastLevel);
            }

        } catch (e: any) {
            setBatchProgress(`Error: ${e.message}`);
            setIsBatchProcessing(false);
            setShowBatchModal(false);
            addToast(t('auto_e6ef936f').split('{message}').join(String(e.message)), 'error');
        }
    };

  const handleGenerateImpression = async (type: 'initial' | 'update') => {

      if (!formData || !apiConfig.apiKey) {
          addToast(t('auto_0e46ed78'), 'error');
          return;
      }
      
      const targetId = formData.id; // LOCK ID
      setIsGeneratingImpression(true);
      trackEvent('生成角色印象', { type });
      try {
          const charName = formData.name;
          const boundUser = userProfile;

          // 构建完整角色上下文（包含人设、世界观、用户档案、精炼记忆等宏观信息）
          await injectMemoryPalace(formData);
          const characterContextInput = { char: formData, user: userProfile };

          let messagesToAnalyze = "";

          // 第一层：完整上下文 —— 宏观人格分析的基石
          messagesToAnalyze += `\n【完整角色上下文 (Full Context - 宏观分析的基石)】:\n\n`;

          // 第二层：最近聊天 —— 仅用于检测近期变化
          // 记忆部分已包含在 buildCoreContext 中（精炼月度总结 + 点亮月份的详细记忆），
          // 与聊天时角色能看到的记忆完全一致，不再额外抓取。
          // 重置模式下大幅减少近期聊天的数量，避免近因偏差
          const recentMsgs = await loadCharacterContextMessages(formData).then(messages => messages.slice(-(type === 'initial' ? 15 : 50)));
          const msgText = recentMsgs
              .map(m => formatMessageForPrompt(m, charName, boundUser.name))
              .join('\n');

          if (msgText) messagesToAnalyze += `\n【最近的聊天记录 (Recent Chats - 仅用于检测近期变化)】:\n${msgText}\n`;
          const sarMemoryBoundary = buildSARMemoryBoundaryInstruction(messagesToAnalyze);

          // 重置时不传旧印象，避免模型锚定在旧内容上
          const normalizedCurrentImpression = normalizeUserImpression(formData.impression);
          const currentProfileJSON = (type === 'initial') ? "null" : (normalizedCurrentImpression ? JSON.stringify(normalizedCurrentImpression, null, 2) : "null");
          const isInitialGeneration = type === 'initial' || !normalizedCurrentImpression;
          
          const summaryInstruction = isInitialGeneration 
              ? "用一段话（100字以内）概括你对TA的【宏观整体印象】。不要局限于最近的对话，而是定义TA本质上是个什么样的人，以及TA对你意味着什么。必须第一人称。"
              : "基于旧的总结，结合新发现，更新你对TA的【宏观整体印象】。请保持长期视角的连贯性，除非发生了重大转折，否则不要因为一两句闲聊就彻底推翻对TA的本质判断。必须第一人称。";
              
          const listInstruction = isInitialGeneration ? `"项目1", "项目2"` : `"保留旧项目", "新项目"`;
          const changesInstruction = isInitialGeneration ? "" : `"描述变化1", "描述变化2"`;

          const prompt = `
当前档案（你过去的观察）
\`\`\`json
${currentProfileJSON}
\`\`\`
${messagesToAnalyze}${sarMemoryBoundary ? `\n${sarMemoryBoundary}\n` : ''}

【重要：语气与视角】
你【就是】"${charName}"。这份档案是你写的【私人笔记】。
因此，所有总结性的字段（如 \`core_values\`, \`summary\`, \`emotion_summary\` 等），【必须】使用你的第一人称（"我"）视角来撰写。

【核心指令：数据层级与权重分配】
1. **完整角色上下文 (Full Context)**: 这是你【最重要的分析基础】。它包含了你的人设、世界观、用户档案、以及你的全部记忆（月度核心总结 + 激活月份的每日详细回忆）。你对TA的核心性格、核心价值观、互动模式、人格特质的判断，必须主要基于这些跨越完整时间线的宏观数据。你必须【平等对待】早期记忆和近期记忆，从整段关系的完整弧线中提炼人格特征。
2. **近期聊天 (Recent Chats)**: 这【仅仅】代表TA当下的状态切片。它的作用【严格限定】在更新 [behavior_profile.emotion_summary] 和 [observed_changes] 两个字段。除非发生了重大事件（如价值观冲突、人生转折），否则【绝对不要】因为最近几次聊天的情绪波动就改变对TA本质人格的判断。
${isInitialGeneration ? `
【重置模式特别指令 - CRITICAL】
这是一次【完全重置】，你需要从零开始，基于所有可用的宏观数据重新构建对TA的完整认知。
- 你的分析必须覆盖从最早记忆到最新记忆的【完整时间跨度】
- 早期记忆和近期记忆拥有【相同的权重】——不要因为某些记忆发生得更近就赋予它们更大的影响
- personality_core、value_map、emotion_schema 必须反映TA在【整段关系中】展现出的稳定特征，而非仅仅是近期状态
- 如果早期记忆和近期记忆中TA的表现有差异，请在 observed_changes 中记录这种演变，但 personality_core 应反映最持久稳定的特质
` : ''}
【反面教材 - 严禁出现】
- ❌ 仅根据最近聊天就总结"TA是一个喜欢讨论XX话题的人" —— 这是把近期话题当成了人格特质
- ❌ personality_core.summary 里出现"最近"、"这几天"等时间限定词 —— summary 应该是跨越所有记忆的宏观总结
- ✅ 正确做法：personality_core 基于完整上下文和长期记忆，observed_changes 基于近期聊天与长期印象的对比

分析指令：五维画像更新 (第一人称视角)
根据【强制对比协议】和你自己的视角，分析新消息，并${isInitialGeneration ? '【生成】' : '【增量更新】'}以下JSON结构。

输出JSON结构v3.0（严格遵守, 不要用markdown代码块包裹，直接返回JSON）
{
  "version": 3.0,
  "lastUpdated": ${Date.now()},
  "value_map": {
    "likes": [${listInstruction}],
    "dislikes": [${listInstruction}],
    "core_values": "..."
  },
  "behavior_profile": {
    "tone_style": "...",
    "emotion_summary": "...",
    "response_patterns": "..."
  },
  "emotion_schema": {
    "triggers": { 
        "positive": [${listInstruction}],
        "negative": [${listInstruction}]
    },
    "comfort_zone": "...",
    "stress_signals": [${listInstruction}]
  },
  "personality_core": {
    "observed_traits": [${listInstruction}],
    "interaction_style": "...",
    "summary": "..."
  },
  "mbti_analysis": {
    "type": "XXXX",
    "reasoning": "...",
    "dimensions": {
        "e_i": 50,
        "s_n": 50,
        "t_f": 50,
        "j_p": 50
    }
  },
  "observed_changes": [
    ${changesInstruction}
  ]
}
注意：observed_changes 的每一项必须是纯字符串（string），例如 ["最近变得更开朗了", "开始主动分享日常"]。严禁使用对象格式如 {"period": "...", "description": "..."}。`;

          const data = await safeFetchJson(`${apiConfig.baseUrl.replace(/\/+$/, '')}/chat/completions`, {
              method: 'POST',
              // parseGeneratedImpression 自己认「达到输出上限」并给了专门的提示
              __sullyAllowEmptyOutput: true,
              headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiConfig.apiKey}` },
              body: JSON.stringify({
                  model: apiConfig.model,
                  messages: (await ContextBuilder.buildCharacterRequest({ ...characterContextInput, scene: 'memory.impression' }, [{ role: "user", content: prompt }])),
                  max_tokens: 8000,
                  temperature: 0.5,
                  // 与「设置 → API → 流式输出」保持一致，不在印象功能里强制覆盖用户选择。
                  // 流式响应由 safeResponseJson 拼回完整对象，下游 extractContent 无需改动。
                  stream: apiConfig.stream === true
              })
          }, 0, 0, { appId: 'character', appName: '神经链接', charId: targetId, charName, purpose: '生成用户印象档案' });
          const parsed = parseGeneratedImpression(data);

          if (editingIdRef.current === targetId) {
              handleChange('impression', parsed);
              addToast(isInitialGeneration ? t('auto_01bc83ba') : t('auto_b91afcd2'), 'success');
          } else {
              updateCharacter(targetId, { impression: parsed });
              addToast(t('auto_096097e6'), 'success');
          }

      } catch (e: any) {
          console.error(e);
          addToast(t('auto_4faa3089').split('{message}').join(String(e.message)), 'error');
      } finally {
          setIsGeneratingImpression(false);
      }
  };

  // 真正执行删除。新版 Worker 先停用云端归属，清理操作受理后才放行本地删除，
  // 清不掉返回 cloud-cleanup-failed 且本地未删 → 转进「重试 / 仍然删除」弹窗；
  // force=true 是用户在那个弹窗里选了「仍然删除」，放行本地删除。
  const runDeleteCharacter = async (targetId: string, force = false) => {
      setIsDeleting(true);
      try {
          const result = await deleteCharacter(targetId, force ? { force: true } : undefined);
          if (result.status === 'cloud-cleanup-failed') {
              setCloudCleanupFailTarget(targetId);
              return;
          }
          setCloudCleanupFailTarget(null);
          addToast(result.cloudUnconfirmed ? t('auto_67d927f8') : result.cloudPending ? t('auto_f0703871') : t('auto_570f6d33'), result.cloudUnconfirmed ? 'error' : 'success');
      } finally {
          setIsDeleting(false);
      }
  };

  // 和删消息共用同一个确认框（useConfirmDialog），不再单独手写一套 Modal。
  const requestDeleteCharacter = async (targetId: string) => {
      if (isDeleting) return;
      const confirmed = await requestConfirm({
          title: tx('断开连接'),
          message: tx('确定要删除与该角色的所有连接吗？该操作不可恢复，记忆将被清空，仅对 TA 可见的专属表情分类也会一并删除。'),
          confirmText: tx('断开连接'),
          variant: 'danger',
      });
      if (confirmed) void runDeleteCharacter(targetId);
  };

  const handleExportCard = async () => {
      if (!formData) return;
      
      const {
          id, memories, refinedMemories, activeMemoryMonths, impression, guidebookInsights,
          ...rest
      } = formData;

      // 只导出「角色」本身：凭据 / 美化 / 语言偏好 / 运行时状态一律剥离，
      // 绝不把发卡人的 API 密钥等私密字段打包进卡里。清单见 utils/characterCard.ts。
      const cardProps = stripSensitiveCardFields(rest);

      const exportData: CharacterExportData = {
          ...cardProps,
          version: 1,
          type: 'sully_character_card'
      };

      // 导出前明文密钥体检 + 二次确认：正常为「安全，可分享」；若意外检出密钥则中止并提示上报。
      if (!(await confirmExportSafety(exportData))) return;

      // 角色身上的图（Q 版形象 sprites、见面皮肤 dateSkinSets）存的是令牌，令牌只有本机认得，
      // 原样导出对方只会拿到一串死字符串、图全空。所以先在一份深拷贝上把令牌换回内嵌的 data URL
      // （resolveBlobRefsDeep 是原地改的，绝不能拿 formData 去喂，那等于把用户自己的角色图改没了）。
      const portableData: CharacterExportData =
          typeof structuredClone === 'function'
              ? structuredClone(exportData)
              : JSON.parse(JSON.stringify(exportData));
      try {
          await resolveBlobRefsDeep(portableData);
      } catch {
          addToast(t('auto_3c3189fc'), 'error');
          return;
      }

      trackEvent('导出角色卡');

      const json = JSON.stringify(portableData, null, 2);
      const fileName = `${formData.name || 'Character'}_Card.json`;

      try {
          const result = await shareOrDownloadFile({
              card: { kind: 'character', title: formData.name, previewUrl: /^(data:|blob:|https?:|\/)/.test(portableData.avatar || '') ? portableData.avatar : undefined },
              content: json,
              fileName,
              mimeType: 'application/json;charset=utf-8',
              shareTitle: '导出角色卡',
          });
          if (result === 'cancelled') return;
          addToast(result === 'shared' ? t('auto_3211e0e0') : t('auto_f66b6927'), 'success');
      } catch (error: any) { addToast(error?.message || t('auto_68a5add4'), 'error'); }
  };

  const handleImportCard = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      try {
          let data: CharacterExportData;
          try {
              data = JSON.parse(await readShareText(file, 'character'));
              if (data?.type !== 'sully_character_card') throw new Error();
          } catch {
              throw new Error('糯米机仅支持导入糯米机专用格式角色卡，无法导入酒馆角色卡。');
          }

          // 导入侧同样剥离凭据 / 美化 / 语言 / 运行时状态：即便对方给的是旧版
          // 角色卡（把 API 密钥等私密字段一起打包了），也不会被写进本地角色，
          // 不会用发卡人的 key / 主题 / 语言偏好覆盖你自己的。清单见 utils/characterCard.ts。
          const safeData = stripSensitiveCardFields(data);

          // Sync mounted worldbooks into the global worldbook app so they
          // appear under their original category (or the character's name
          // as a sensible fallback when the card has no category set).
          const library = new Map(worldbooks.map(book => [book.id, book]));
          const incomingMounted: NonNullable<CharacterProfile['mountedWorldbooks']> = [];
          const fallbackCategory = `${data.name || '导入角色'} 的世界书`;
          let importedWbCount = 0;
          for (const wb of safeData.mountedWorldbooks || []) {
              if (!wb?.id) continue;
              const existing = library.get(wb.id);
              if (existing) {
                  incomingMounted.push(toMountedWorldbook(existing));
                  continue;
              }
              const category = wb.category && wb.category.trim() ? wb.category : fallbackCategory;
              const book: Worldbook = {
                  ...wb,
                  ...resolveWorldbookCategoryMeta(worldbooks, category),
                  scenes: sanitizeWorldbookScenes(wb.scenes),
                  id: wb.id,
                  title: wb.title || tx('未命名设定'),
                  content: wb.content || '',
                  category,
                  createdAt: Date.now(),
                  updatedAt: Date.now(),
              };
              await addWorldbook(book);
              library.set(book.id, book);
              incomingMounted.push(toMountedWorldbook(book));
              importedWbCount++;
          }

          const newChar: CharacterProfile = {
              ...safeData,
              id: `char-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
              memories: [],
              refinedMemories: {},
              activeMemoryMonths: [],
              mountedWorldbooks: incomingMounted,
          } as CharacterProfile;

          await DB.saveCharacter(newChar);
          trackEvent('导入角色卡');
          // 不要调用 addCharacter()——它不是"刷新"，而是真的新建一个空白
          // "New Character" 并写进 DB，reload 后就会多出一张空白卡。
          // 导入的角色已经存进了 DB（上一行），reload 时 OSContext 会从
          // DB 重新读全部角色，导入的角色自然会出现，无需手动刷新 state。
          setTimeout(() => window.location.reload(), 500);

          const wbToastSuffix = importedWbCount > 0 ? `，并同步 ${importedWbCount} 本世界书` : '';
          addToast(t('auto_005efa00').split('{name}').join(String(newChar.name)).split('{wbToastSuffix}').join(String(wbToastSuffix)), 'success');

      } catch (err: any) {
          console.error(err);
          addToast(err.message || t('auto_a01a8d53'), 'error');
      } finally {
          if (cardImportRef.current) cardImportRef.current.value = '';
      }
  };

  return (
    <div className={profileCharacterId ? 'w-full relative' : 'h-full w-full bg-slate-50/30 font-light relative'}>
       {view === 'list' ? (
           <div className="flex flex-col h-full animate-fade-in relative"
                style={{ background: 'linear-gradient(180deg, hsl(var(--primary-hue), 30%, 97%) 0%, hsl(var(--primary-hue), 22%, 93%) 100%)' }}>
               {/* safe-area: pt 用 max(3.5rem, 刘海高度)，保呼吸感同时更高刘海设备不被挡 */}
               <div className="px-6 pb-4 shrink-0 flex items-start justify-between" style={{ paddingTop: 'max(3.5rem, var(--chrome-top))' }}>
                   <div className="relative">
                       <span className="absolute -top-3 -left-2 text-primary/50 text-xs select-none">✦</span>
                       <span className="absolute -top-1 left-9 text-primary/30 text-[10px] select-none">✦</span>
                       <h1 className="text-[30px] font-serif font-bold tracking-wide leading-tight text-slate-800">{t('auto_6517341b')}</h1>
                       <p className="text-xs text-primary/65 mt-2">{t('auto_1ec23f9d')}{' '}<span className="font-bold text-primary">{characters.length}</span>{' '}{t('auto_bf18cf30')}</p>
                   </div>
                   <div className="flex gap-3 pt-1">
                        <ToolButton label={t('auto_97d8a6c0')} title={t('auto_52f4a20e')} onClick={() => { setShowGroupModal(true); trackEvent('打开角色分组管理弹窗'); }}>
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" className="w-5 h-5">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12.75V12A2.25 2.25 0 0 1 4.5 9.75h15A2.25 2.25 0 0 1 21.75 12v.75m-8.69-6.44-2.12-2.12a1.5 1.5 0 0 0-1.061-.44H4.5A2.25 2.25 0 0 0 2.25 6v12a2.25 2.25 0 0 0 2.25 2.25h15A2.25 2.25 0 0 0 21.75 18V9a2.25 2.25 0 0 0-2.25-2.25h-5.379a1.5 1.5 0 0 1-1.06-.44Z" />
                            </svg>
                        </ToolButton>
                        <ToolButton label={t('auto_60e2bcad')} title={t('auto_eff24c79')} onClick={() => cardImportRef.current?.click()}>
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" className="w-5 h-5">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5m-13.5-9L12 3m0 0 4.5 4.5M12 3v13.5" />
                            </svg>
                        </ToolButton>
                        <ToolButton label={t('auto_6c14bd7f')} title={t('auto_6c14bd7f')} onClick={closeApp}>
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" /></svg>
                        </ToolButton>
                        <input type="file" ref={cardImportRef} className="hidden" accept=".json,.png,application/json,image/png" onChange={handleImportCard} />
                   </div>
               </div>
               <div className="flex-1 overflow-y-auto px-5 pb-20 no-scrollbar flex flex-col gap-3">
                   {(() => {
                       // 建过分组 → 按组折叠展开（不再分页，分组本身就把列表变短了）；
                       // 没建过分组 → 维持原来的分页列表，零变化。
                       if (characterGroups.length > 0) {
                           const knownGroupIds = new Set(characterGroups.map(g => g.id));
                           const sections = [
                               ...sortCharacterGroups(characterGroups).map(g => ({
                                   id: g.id,
                                   name: g.name,
                                   chars: characters.filter(c => c.groupId === g.id),
                               })),
                               {
                                   id: GROUP_FILTER_UNGROUPED,
                                   name: '未分组',
                                   // groupId 指向已删分组的角色也归到未分组，不会凭空消失
                                   chars: characters.filter(c => !c.groupId || !knownGroupIds.has(c.groupId)),
                               },
                           ].filter(s => s.id !== GROUP_FILTER_UNGROUPED || s.chars.length > 0);
                           return (
                               <>
                                   {sections.map(section => {
                                       const expanded = expandedGroups.includes(section.id);
                                       return (
                                           <div key={section.id} className="shrink-0">
                                               {/* 分组条：干净的圆角白卡，左折叠箭头 + 组名 + 数量胶囊，右侧 ">" 指示可展开 */}
                                               <button onClick={() => toggleGroupExpanded(section.id)}
                                                   className={`w-full h-14 flex items-center gap-3 px-5 rounded-2xl bg-white border transition-colors active:scale-[0.99] ${expanded ? 'border-primary/30' : 'border-slate-100 hover:border-primary/30'} shadow-[0_2px_10px_rgba(15,23,42,0.05)]`}>
                                                   <svg viewBox="0 0 12 12" className={`w-3 h-3 text-primary/70 transition-transform ${expanded ? '' : '-rotate-90'}`}>
                                                       <path d="M2 4l4 5 4-5z" fill="currentColor" />
                                                   </svg>
                                                   <span className="text-base font-bold text-slate-700 tracking-wide truncate">{section.name}</span>
                                                   <span className="min-w-[26px] px-2 py-0.5 rounded-full bg-primary/5 text-[12px] text-primary text-center font-medium tabular-nums">{section.chars.length}</span>
                                                   <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className={`w-4 h-4 ml-auto text-slate-300 transition-transform ${expanded ? 'rotate-90' : ''}`}><path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" /></svg>
                                               </button>
                                               {expanded && (
                                                   <div className="flex flex-col gap-3 mt-3">
                                                       {section.chars.map(char => (
                                                           <CharacterCard
                                                               key={char.id}
                                                               char={char}
                                                               active={char.id === activeCharacterId}
                                                               onClick={() => { setEditingId(char.id); setView('detail'); }}
                                                               onDelete={(e) => {
                                                                   e.stopPropagation();
                                                                   void requestDeleteCharacter(char.id);
                                                               }}
                                                           />
                                                       ))}
                                                       {section.chars.length === 0 && (
                                                           <div className="text-xs text-primary/50 px-3 pb-1">{t('auto_740952ce')}</div>
                                                       )}
                                                   </div>
                                               )}
                                           </div>
                                       );
                                   })}
                                   <CharacterLinkActions onCreate={handleAddCharacter} />
                               </>
                           );
                       }
                       const PAGE_SIZE = 6;
                       const totalPages = Math.max(1, Math.ceil(characters.length / PAGE_SIZE));
                       const page = Math.min(charPage, totalPages - 1);
                       const pageChars = characters.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);
                       return (
                           <>
                               {pageChars.map(char => (
                                   <CharacterCard
                                       key={char.id}
                                       char={char}
                                       active={char.id === activeCharacterId}
                                       onClick={() => { setEditingId(char.id); setView('detail'); }}
                                       onDelete={(e) => {
                                           e.stopPropagation();
                                           void requestDeleteCharacter(char.id);
                                       }}
                                   />
                               ))}
                               <CharacterLinkActions onCreate={handleAddCharacter} />
                               {totalPages > 1 && (
                                   <div className="flex items-center justify-center gap-3 pt-2 shrink-0">
                                       <button onClick={() => setCharPage(Math.max(0, page - 1))} disabled={page === 0}
                                           className="w-9 h-9 rounded-full bg-white/70 border border-primary/20 shadow-sm flex items-center justify-center text-primary/70 disabled:opacity-30 active:scale-90 transition-all">
                                           <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4"><path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5 8.25 12l7.5-7.5" /></svg>
                                       </button>
                                       <span className="text-sm text-primary font-medium tabular-nums min-w-[40px] text-center">{page + 1}/{totalPages}</span>
                                       <button onClick={() => setCharPage(Math.min(totalPages - 1, page + 1))} disabled={page >= totalPages - 1}
                                           className="w-9 h-9 rounded-full bg-white/70 border border-primary/20 shadow-sm flex items-center justify-center text-primary/70 disabled:opacity-30 active:scale-90 transition-all">
                                           <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4"><path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" /></svg>
                                       </button>
                                   </div>
                               )}
                           </>
                       );
                   })()}
               </div>
           </div>
       ) : formData && (
           <div className={profileCharacterId ? 'relative' : 'flex flex-col h-full animate-fade-in bg-slate-50/50 relative'}>
               {/* safe-area: OUTER 保留渐变背景 + 模糊 + sticky，安全区和 SullyOS 状态栏由 paddingTop 让位；
                   INNER 不再用 h-32 沉底——那是老的「做高栏 + 内容沉底」状态栏预留写法，会和 chrome-top 叠加出一大块空白。
                   改为内容自然高度、直接贴在 chrome-top 下方。 */}
               {/* 顶栏 paddingTop 用 max(2.75rem, chrome-top) 保底：--chrome-top 较小的环境
                   （无刘海/某些 WebView）下也留出状态栏高度，避免「列表/发消息」贴到状态栏。
                   与列表页及全项目 detail 顶栏惯例（max(rem, var(--chrome-top))）一致。 */}
               {!profileCharacterId && <div className="bg-gradient-to-b from-white/90 to-transparent backdrop-blur-sm shrink-0 z-40 sticky top-0" style={{ paddingTop: 'max(2.75rem, var(--chrome-top))' }}>
                 <div className="flex flex-col px-5 pt-2 pb-2">
                   <div className="flex justify-between items-center mb-3">
                       <BackButton onClick={handleBack} aria-label={t('auto_5a00c68e')} className="text-slate-600" />
                       <button data-guide={formData.id === 'preset-sully-v2' ? 'sully-message' : undefined} onClick={() => { setActiveCharacterId(formData.id); openApp(AppID.Chat); }} className="text-xs px-3 py-1.5 bg-primary text-white rounded-full font-bold shadow-sm shadow-primary/30 flex items-center gap-1 active:scale-95 transition-transform"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-3 h-3"><path d="M3.105 2.288a.75.75 0 0 0-.826.95l1.414 4.926H16.5a.75.75 0 0 1 0 1.5H3.693l-1.414 4.926a.75.75 0 0 0 .826.95 28.897 28.897 0 0 0 15.293-7.155.75.75 0 0 0 0-1.114A28.897 28.897 0 0 0 3.105 2.288Z" /></svg>{t('auto_78345bb0')}</button>
                   </div>
                   <OverflowRow className="flex gap-5 overflow-x-auto whitespace-nowrap no-scrollbar [&>button]:shrink-0 text-sm font-medium text-slate-400 pl-1">
                       <button onClick={() => { setDetailTab('identity'); trackEvent('切换角色详情标签页', { tab: 'identity' }); }} className={`pb-2 transition-colors relative ${detailTab === 'identity' ? 'text-slate-800' : ''}`}>设定{detailTab === 'identity' && <div className="absolute bottom-0 left-0 w-full h-0.5 bg-primary rounded-full"></div>}</button>
                       <button onClick={() => { setDetailTab('memory'); trackEvent('切换角色详情标签页', { tab: 'memory' }); }} className={`pb-2 transition-colors relative ${detailTab === 'memory' ? 'text-slate-800' : ''}`}>{tx('记忆 (')}{(formData.memories || []).length}){detailTab === 'memory' && <div className="absolute bottom-0 left-0 w-full h-0.5 bg-primary rounded-full"></div>}</button>
                       <button onClick={() => { setDetailTab('impression'); trackEvent('切换角色详情标签页', { tab: 'impression' }); }} className={`pb-2 transition-colors relative ${detailTab === 'impression' ? 'text-slate-800' : ''}`}>{tx('印象')}{detailTab === 'impression' && <div className="absolute bottom-0 left-0 w-full h-0.5 bg-primary rounded-full"></div>}</button>
                       <button onClick={() => { setDetailTab('plates'); trackEvent('切换角色详情标签页', { tab: 'plates' }); }} className={`pb-2 transition-colors relative ${detailTab === 'plates' ? 'text-slate-800' : ''}`}>{tx('门牌')}{detailTab === 'plates' && <div className="absolute bottom-0 left-0 w-full h-0.5 bg-primary rounded-full"></div>}</button>
                       <button onClick={() => { setDetailTab('chibi'); trackEvent('切换角色详情标签页', { tab: 'chibi' }); }} className={`pb-2 transition-colors relative ${detailTab === 'chibi' ? 'text-slate-800' : ''}`}>{tx('手办')}{detailTab === 'chibi' && <div className="absolute bottom-0 left-0 w-full h-0.5 bg-primary rounded-full"></div>}</button>
                       <button onClick={() => setDetailTab('stats')} className={`pb-2 transition-colors relative ${detailTab === 'stats' ? 'text-slate-800' : ''}`}>{tx('角色统计')}{detailTab === 'stats' && <div className="absolute bottom-0 left-0 w-full h-0.5 bg-primary rounded-full" />}</button>
                   </OverflowRow>
                 </div>
               </div>}
               <div className={profileCharacterId ? 'py-3' : 'flex-1 overflow-y-auto p-5 no-scrollbar pb-10'}>
                   {detailTab === 'identity' && (
                       <div className="space-y-6 animate-fade-in">
                           <div className="flex items-center gap-5">
                               <div className="relative group cursor-pointer w-24 h-24 shrink-0" onClick={() => fileInputRef.current?.click()}>
                                   <div className="w-full h-full rounded-[2rem] shadow-md bg-white border-4 border-white overflow-hidden relative"><TokenImg value={formData.avatar} className={`w-full h-full object-cover ${isCompressing ? 'opacity-50 blur-sm' : ''}`} alt="A" /></div>
                                   <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handleFileChange} />
                               </div>
                               <div className="min-w-0 flex-1 space-y-3">
                                   <input value={formData.name} onChange={(e) => handleChange('name', e.target.value)} className="w-full bg-transparent py-1 text-xl font-medium text-slate-800 border-b border-slate-200" placeholder={t('auto_1be7ae4f')} />
                                   <div className="flex min-w-0 items-center gap-2 border-b border-slate-200">
                                       <input value={characterRemark(formData.description)} onChange={(e) => handleChange('description', e.target.value)} className="min-w-0 flex-1 bg-transparent py-1 text-sm text-slate-500 outline-none focus-visible:ring-1 focus-visible:ring-primary" placeholder={t('auto_d8522381')} aria-label={t('auto_d8522381')} />
                                       <div className="flex shrink-0 items-center gap-1.5 py-2 text-[10px] text-slate-400">
                                           <span>{t('auto_043dff16')}</span>
                                           <Switch size="sm" aria-label={t('auto_e031abd6')} checked={!!formData.chatShowRemark} onChange={next => handleChange('chatShowRemark', next)} />
                                       </div>
                                   </div>
                                   {/* 头像 URL 入口: 与左侧上传文件平级. 走 draft -> 失焦/回车 commit,
                                       避免逐字 commit 导致所有引用 char.avatar 的 <img> 在打字时疯狂
                                       请求不完整 URL. https URL 会作为主动消息的通知图标传到 worker;
                                       本地上传 (data URL) 仅本地显示, 不进 push payload. */}
                                   <input
                                       type="url"
                                       value={avatarUrlDraft}
                                       onChange={(e) => setAvatarUrlDraft(e.target.value)}
                                       onBlur={() => {
                                           const v = avatarUrlDraft.trim();
                                           // 空 draft 分两种情况:
                                           //  - 当前 avatar 是 https URL: 用户清空 = 想移除这个 URL, commit '' 让头像清空
                                           //  - 当前 avatar 是 data URL / emoji / 空: input 本就为空, 不动 (避免误清已上传的图)
                                           if (!v) {
                                               if (/^https?:\/\//i.test(formData.avatar || '')) {
                                                   handleChange('avatar', '');
                                                   addToast(t('auto_51f81cc0'), 'info');
                                               }
                                               return;
                                           }
                                           try {
                                               const u = new URL(v);
                                               if (!/^https?:$/.test(u.protocol)) throw new Error();
                                           } catch {
                                               addToast(t('auto_0e4151cf'), 'error');
                                               return;
                                           }
                                           if (v !== formData.avatar) {
                                               handleChange('avatar', v);
                                               addToast(t('auto_9e459855'), 'success');
                                           }
                                       }}
                                       onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
                                       placeholder={t('auto_43641ff7')}
                                       className="w-full bg-transparent py-1 text-xs text-slate-400 border-b border-slate-200 placeholder:text-slate-300"
                                   />
                               </div>
                           </div>

                           <div>
                               <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 block">{t('auto_97d8a6c0')}</label>
                               <div className="flex gap-2 items-center">
                                   <select
                                       value={formData.groupId && characterGroups.some(g => g.id === formData.groupId) ? formData.groupId : ''}
                                       onChange={e => handleChange('groupId', e.target.value || undefined)}
                                       className="flex-1 bg-white rounded-2xl px-4 py-2.5 text-sm text-slate-700 shadow-sm focus:ring-1 focus:ring-primary/20 outline-none appearance-none"
                                   >
                                       <option value="">{t('auto_8de957a7')}</option>
                                       {sortCharacterGroups(characterGroups).map(g => (
                                           <option key={g.id} value={g.id}>{g.name}</option>
                                       ))}
                                   </select>
                                   {detailGroupDraft === null ? (
                                       <button onClick={() => setDetailGroupDraft('')} className="px-3 py-2.5 rounded-2xl bg-white text-xs text-slate-500 shadow-sm active:scale-95 transition-transform shrink-0">{t('auto_5fbc46f1')}</button>
                                   ) : (
                                       <input
                                           autoFocus
                                           value={detailGroupDraft}
                                           onChange={e => setDetailGroupDraft(e.target.value)}
                                           onBlur={async () => {
                                               const name = detailGroupDraft.trim();
                                               setDetailGroupDraft(null);
                                               if (!name) return;
                                               const existing = characterGroups.find(g => g.name === name);
                                               // 同名分组直接指派进去，不重复创建
                                               const group = existing || await createCharacterGroup(name);
                                               if (group) handleChange('groupId', group.id);
                                           }}
                                           onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }}
                                           placeholder={t('auto_6925cca6')}
                                           className="w-36 px-3 py-2.5 rounded-2xl bg-white text-xs text-slate-700 shadow-sm outline-none focus:ring-1 focus:ring-primary/20 shrink-0"
                                       />
                                   )}
                               </div>
                           </div>

                           <div>
                               <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 block">{t('auto_ac95b6c2')}</label>
                               <ProfileTextField label={t('auto_bdef48f7')} expandable={!!profileCharacterId} value={formData.systemPrompt} onChange={(e) => handleChange('systemPrompt', e.target.value)} className="w-full h-40 bg-white rounded-3xl p-5 text-sm shadow-sm resize-none focus:ring-1 focus:ring-primary/20 transition-all vr-reader-scroll" placeholder={t('auto_9703ad49')} />
                           </div>

                           <div>
                               <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 block">{t('auto_a4ca6529')}</label>
                               <ProfileTextField label={t('auto_b666a218')} expandable={!!profileCharacterId}
                                    value={formData.worldview || ''}
                                    onChange={(e) => handleChange('worldview', e.target.value)}
                                    className="w-full h-24 bg-white rounded-3xl p-5 text-sm shadow-sm resize-none focus:ring-1 focus:ring-primary/20 transition-all vr-reader-scroll"
                                    placeholder={t('auto_35bce8bf')}
                                />
                           </div>

                           <CharacterSettingsSection title={t('auto_8f2e4c55')} summary={formData.customTimezoneEnabled ? formData.customTimezone || tx('自定义时区') : tx('跟随本机时区')}>
                           {/* 时间感知 & 时区：三个独立开关，可任意组合（聊天时间感知 / 自定义时区 / 线下时间感知） */}
                           <div className="bg-white rounded-3xl p-4 shadow-sm border border-slate-100 space-y-4">
                               <div>
                                   <label className="text-[10px] font-bold text-primary uppercase tracking-widest block">{t('auto_7345bd66')}</label>
                                   <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">{t('auto_a7a12085')}</p>
                               </div>

                               {/* 1. 聊天 · 时间感知强化 */}
                               <div className="border-t border-slate-100 pt-3">
                                   <div className="flex items-center justify-between gap-3">
                                       <div className="min-w-0">
                                           <p className="text-xs font-bold text-slate-700">{t('auto_3cf96aab')}</p>
                                           <p className="text-[10px] text-slate-400 mt-0.5 leading-relaxed">{t('auto_e800032f')}</p>
                                       </div>
                                       <Switch
                                           aria-label={t('auto_3cf96aab')}
                                           checked={formData.timeAwarenessEnabled !== false}
                                           onChange={handleToggleChatTimeAwareness}
                                       />
                                   </div>
                                   {formData.timeAwarenessEnabled === false && formData.activeMsg2Config?.enabled === true && (
                                       <p className="mt-2 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-[11px] leading-relaxed text-amber-800">{t('auto_75c51d30')}</p>
                                   )}
                               </div>

                               {/* 2. 自定义时区（异国恋等） */}
                               <div className="border-t border-slate-100 pt-3">
                                   <div className="flex items-center justify-between gap-3">
                                       <div className="min-w-0">
                                           <p className="text-xs font-bold text-slate-700">{t('auto_818bfd11')}</p>
                                           <p className="text-[10px] text-slate-400 mt-0.5 leading-relaxed">{t('auto_e9205224')}</p>
                                       </div>
                                       <Switch
                                           aria-label={t('auto_818bfd11')}
                                           checked={!!formData.customTimezoneEnabled}
                                           onChange={() => handleChange('customTimezoneEnabled', !formData.customTimezoneEnabled)}
                                       />
                                   </div>
                                   {formData.customTimezoneEnabled && (
                                       <select
                                           value={formData.customTimezone || ''}
                                           onChange={(e) => handleChange('customTimezone', e.target.value)}
                                           className="mt-3 w-full bg-slate-50 rounded-2xl px-3 py-2.5 text-xs border border-slate-200 outline-none focus:ring-1 focus:ring-primary/30"
                                       >
                                           <option value="">{t('auto_dbe8d7e5')}</option>
                                           {COMMON_TIMEZONES.map(tz => (
                                               <option key={tz.id} value={tz.id}>{tz.label}</option>
                                           ))}
                                       </select>
                                   )}
                               </div>

                               {/* 3. 线下时间感知（约会 / 见面 App） */}
                               <div className="border-t border-slate-100 pt-3">
                                   <div className="flex items-center justify-between gap-3">
                                       <div className="min-w-0">
                                           <p className="text-xs font-bold text-slate-700">{t('auto_3eef3956')}</p>
                                           <p className="text-[10px] text-slate-400 mt-0.5 leading-relaxed">{t('auto_af8f7705')}</p>
                                       </div>
                                       <Switch
                                           aria-label={t('auto_3eef3956')}
                                           checked={formData.dateTimeAwarenessEnabled !== false}
                                           onChange={() => handleChange('dateTimeAwarenessEnabled', formData.dateTimeAwarenessEnabled === false ? undefined : false)}
                                       />
                                   </div>
                               </div>
                           </div>

                           </CharacterSettingsSection>

                           <CharacterSettingsSection title={t('auto_2f7bb8ec')} summary={formData.lifeRecordEnabled ? tx('已开启') : tx('未开启')}>
                           {/* 生活记录注入：总开关 + 4 个模块小开关（数据在档案 App「生活记录」里维护） */}
                           <div className="bg-white rounded-3xl p-4 shadow-sm border border-slate-100 space-y-4">
                               <div>
                                   <label className="text-[10px] font-bold text-rose-500 uppercase tracking-widest block">{t('auto_2f7bb8ec')}</label>
                                    <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">{t('auto_0256a24c')}</p>
                               </div>

                               {/* 总开关 */}
                               <div className="border-t border-slate-100 pt-3">
                                   <div className="flex items-center justify-between gap-3">
                                       <div className="min-w-0">
                                           <p className="text-xs font-bold text-slate-700">{t('auto_befe9571')}</p>
                                           <p className="text-[10px] text-slate-400 mt-0.5 leading-relaxed">{t('auto_8ba0a76e')}</p>
                                       </div>
                                        <Switch
                                            aria-label={t('auto_79c974d0')}
                                            checked={!!formData.lifeRecordEnabled}
                                            onChange={() => { handleChange('lifeRecordEnabled', !formData.lifeRecordEnabled); trackDiaryEvent('开启角色生活记录注入', { state: formData.lifeRecordEnabled ? 'off' : 'on' }); }}
                                        />
                                   </div>
                               </div>

                               {/* 模块小开关（总开关关闭时整体置灰） */}
                               <div className={`border-t border-slate-100 pt-3 space-y-3 ${formData.lifeRecordEnabled ? '' : 'opacity-40 pointer-events-none'}`}>
                                   {([
                                       ['lifeRecordDietEnabled', 'diet', '饮食', '今日餐食与你勾选的关注指标 + 代记「吃了什么」'],
                                       ['lifeRecordExerciseEnabled', 'exercise', '锻炼与手环', '今日 / 本周锻炼、手环步数 + 代记「做了 xx 运动」'],
                                       ['lifeRecordWaterEnabled', 'water', '饮水', '今日饮水进度 + 代记「喝了多少水/茶/咖」'],
                                       ['lifeRecordSleepEnabled', 'sleep', '睡眠与早睡', '睡眠时长与早睡目标 + 代记睡眠情况'],
                                       ['lifeRecordTodoEnabled', 'todo', '待办', '可了解用户本地今天的未完成排期与时段'],
                                       ['lifeRecordPeriodEnabled', 'period', '生理期', '经期状态 / 周期预测 + 代记「来了 / 结束了」'],
                                       ['lifeRecordMedEnabled', 'med', '药盒', '今日用药计划与打卡情况 + 代记「吃了 xx 药」'],
                                       ['lifeRecordExpenseEnabled', 'expense', '记账', '今日收支（与银行 App 打通）+ 代记花费与到账收入'],
                                       ['lifeRecordCustomEnabled', 'custom', '自定义日常', '仅注入你在自定义模块里显式勾选「角色可感知」的项目'],
                                   ] as const).filter(([, moduleKey]) => !hiddenLifeModules.includes(moduleKey)).map(([field, , label, desc]) => (
                                       <div key={field} className="flex items-center justify-between gap-3">
                                           <div className="min-w-0">
                                               <p className="text-xs font-bold text-slate-700">{label}</p>
                                               <p className="text-[10px] text-slate-400 mt-0.5 leading-relaxed">{desc}</p>
                                           </div>
                                           <Switch
                                               aria-label={label}
                                               checked={formData[field] !== false}
                                               onChange={() => handleChange(field, formData[field] === false)}
                                           />
                                       </div>
                                   ))}
                               </div>
                           </div>

                           </CharacterSettingsSection>

                           <CharacterSettingsSection title={t('auto_cf421e9b')} summary={formData.appLockEnabled ? tx('已开启') : tx('未开启')}>
                           {/* 应用锁：允许上锁 + 允许主动上锁（docs/app-lock.md）；能锁哪些在设置页的名单里选 */}
                           <div className="bg-white rounded-3xl p-4 shadow-sm border border-slate-100 space-y-3">
                               <p className="text-[11px] text-slate-400 leading-relaxed">{t('auto_bc24af80')}</p>
                               <div className="border-t border-slate-100 pt-3 flex items-center justify-between gap-3">
                                   <p className="text-xs font-bold text-slate-700">{t('auto_9405e998')}</p>
                                   <Switch
                                       aria-label={t('auto_9405e998')}
                                       checked={!!formData.appLockEnabled}
                                       onChange={() => { handleChange('appLockEnabled', !formData.appLockEnabled); trackEvent('开启角色应用锁', { state: formData.appLockEnabled ? 'off' : 'on' }); }}
                                   />
                               </div>
                               <div className={`border-t border-slate-100 pt-3 flex items-center justify-between gap-3 ${formData.appLockEnabled ? '' : 'opacity-40 pointer-events-none'}`}>
                                   <p className="text-xs font-bold text-slate-700">{t('auto_2e30a516')}</p>
                                   <Switch
                                       aria-label={t('auto_2e30a516')}
                                       checked={!!formData.appLockProactive}
                                       onChange={() => { handleChange('appLockProactive', !formData.appLockProactive); trackEvent('开启角色主动上锁', { state: formData.appLockProactive ? 'off' : 'on' }); }}
                                   />
                               </div>
                           </div>
                           </CharacterSettingsSection>

                           <CharacterSettingsSection title={t('auto_c466b285')} summary={formData.voiceProfile?.voiceName || tx('音色与合成参数')}>
                           <div className="bg-white rounded-3xl p-4 shadow-sm border border-slate-100 space-y-3">
                               <div className="flex items-center justify-between">
                                   <label className="text-[10px] font-bold text-primary uppercase tracking-widest flex items-center gap-1"><SpeakerHigh size={12} />{' '}{t('auto_c466b285')}</label>
                                   <div className="flex gap-1.5">
                                       <button
                                           onClick={() => { setActiveCharacterId(formData.id); openApp(AppID.VoiceDesigner); }}
                                           className="text-[10px] bg-primary/5 text-primary px-2 py-1 rounded font-bold hover:bg-primary/10 flex items-center gap-0.5"
                                       >
                                           <SlidersHorizontal size={10} weight="bold" />{' '}{t('auto_c48f8e75')}</button>
                                       <button
                                           onClick={handleLoadMiniMaxVoices}
                                           className="text-[10px] bg-primary/5 text-primary px-2 py-1 rounded font-bold hover:bg-primary/10 disabled:opacity-60"
                                           disabled={isLoadingVoices}
                                       >
                                           {isLoadingVoices ? t('auto_a880c9b5') : t('auto_42f151ed')}
                                       </button>
                                   </div>
                               </div>
                               <p className="text-[11px] text-slate-500">{t('auto_92b1bc3f')}</p>

                               <div className="rounded-2xl border border-primary/20 bg-primary/5 p-2.5 space-y-2">
                                   <div className="flex items-center justify-between gap-2">
                                       <span className="text-[10px] font-bold text-primary uppercase tracking-widest">{t('auto_db9802a2')}</span>
                                       <span className="text-[9px] text-slate-400">{t('auto_7e99117f')}</span>
                                   </div>
                                   <div className="grid grid-cols-2 gap-1 rounded-xl bg-white/80 p-1">
                                       {([
                                           ['legacy', '经典参数'],
                                           ['natural-v2', '新版自然参数'],
                                       ] as const).map(([version, label]) => {
                                           const activeVersion = formData.voiceProfile?.minimaxParamVersion === 'natural-v2' ? 'natural-v2' : 'legacy';
                                           return (
                                               <button
                                                   key={version}
                                                   type="button"
                                                   onClick={() => handleChange('voiceProfile', {
                                                       ...(formData.voiceProfile || {}),
                                                       minimaxParamVersion: version,
                                                   })}
                                                   className={`rounded-lg px-2 py-1.5 text-[10px] font-bold transition-colors ${activeVersion === version ? 'bg-primary text-white shadow-sm' : 'text-slate-400'}`}
                                               >
                                                   {label}
                                               </button>
                                           );
                                       })}
                                   </div>
                                   <p className="text-[10px] text-slate-400 leading-relaxed">
                                       {formData.voiceProfile?.minimaxParamVersion === 'natural-v2'
                                           ? t('auto_e06e033e')
                                           : t('auto_b364f481')}
                                   </p>
                               </div>

                               <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                   <input
                                       value={formData.voiceProfile?.voiceId || ''}
                                       onChange={(e) => handleChange('voiceProfile', {
                                           ...(formData.voiceProfile || {}),
                                           provider: 'minimax',
                                           voiceId: e.target.value,
                                           voiceName: formData.voiceProfile?.voiceName || '',
                                           source: formData.voiceProfile?.source || 'custom',
                                           model: formData.voiceProfile?.model || 'speech-2.8-hd',
                                           notes: formData.voiceProfile?.notes || '',
                                       })}
                                       className="w-full bg-slate-50 rounded-2xl px-3 py-2 text-xs border border-slate-200"
                                       placeholder={t('auto_da7fecc7')}
                                   />
                                   <input
                                       value={formData.voiceProfile?.model || 'speech-2.8-hd'}
                                       onChange={(e) => handleChange('voiceProfile', {
                                           ...(formData.voiceProfile || {}),
                                           provider: 'minimax',
                                           voiceId: formData.voiceProfile?.voiceId || '',
                                           voiceName: formData.voiceProfile?.voiceName || '',
                                           source: formData.voiceProfile?.source || 'custom',
                                           model: e.target.value,
                                           notes: formData.voiceProfile?.notes || '',
                                       })}
                                       className="w-full bg-slate-50 rounded-2xl px-3 py-2 text-xs border border-slate-200"
                                       placeholder={t('auto_da58992b')}
                                   />
                               </div>

                               {/* 鱼声 Fish Audio 音色：仅当全局语音服务商切到鱼声时生效（设置 → 语音与写歌） */}
                               <div className="rounded-2xl border border-primary/20 bg-primary/5 p-2.5 space-y-1.5">
                                   <div className="text-[10px] font-bold text-primary uppercase tracking-widest">{t('auto_d7036295')}</div>
                                   <input
                                       value={formData.voiceProfile?.fishReferenceId || ''}
                                       onChange={(e) => handleChange('voiceProfile', {
                                           ...(formData.voiceProfile || {}),
                                           fishReferenceId: e.target.value,
                                       })}
                                       className="w-full bg-white rounded-2xl px-3 py-2 text-xs border border-slate-200"
                                       placeholder={t('auto_63792a60')}
                                   />
                                   <p className="text-[10px] text-slate-400">{t('auto_ab5be63c')}</p>
                               </div>

                               {/* ElevenLabs 音色：角色独立保存，设置页只负责 Key / 模型。 */}
                               <div className="rounded-2xl border border-primary/20 bg-primary/5 p-2.5 space-y-1.5">
                                   <div className="flex items-center justify-between gap-2">
                                       <div className="text-[10px] font-bold text-primary uppercase tracking-widest">{t('auto_2be201e3')}</div>
                                       <button
                                           type="button"
                                           onClick={() => void handleTestElevenLabsVoice()}
                                           disabled={isTestingElevenLabsVoice}
                                           className="text-[10px] rounded-lg border border-primary/30 bg-white px-2 py-1 font-bold text-primary disabled:opacity-50"
                                       >
                                           {isTestingElevenLabsVoice ? t('auto_3020aa73') : t('auto_854b122e')}
                                       </button>
                                   </div>
                                   <input
                                       value={formData.voiceProfile?.elevenLabsVoiceId || ''}
                                       onChange={(e) => handleChange('voiceProfile', {
                                           ...(formData.voiceProfile || {}),
                                           elevenLabsVoiceId: e.target.value,
                                       })}
                                       className="w-full bg-white rounded-2xl px-3 py-2 text-xs border border-slate-200"
                                       placeholder={t('auto_0f956852')}
                                   />
                                   <p className="text-[10px] text-slate-400">{t('auto_9a0ad270')}</p>
                               </div>

                               {/* 语速：三家 TTS 共用 voiceProfile.speed */}
                               <div className="space-y-1 pt-1">
                                   <div className="flex items-center justify-between">
                                       <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{t('auto_74737477')}</label>
                                       <span className="text-[11px] font-mono text-slate-500">{(formData.voiceProfile?.speed ?? 1).toFixed(2)}×</span>
                                   </div>
                                   <input
                                       type="range"
                                       min={0.5}
                                       max={1.5}
                                       step={0.05}
                                       value={formData.voiceProfile?.speed ?? 1}
                                       onChange={(e) => handleChange('voiceProfile', {
                                           ...(formData.voiceProfile || {}),
                                           speed: parseFloat(e.target.value),
                                       })}
                                       className="w-full accent-primary"
                                   />
                                   <p className="text-[10px] text-slate-400">
                                       {apiConfig.ttsProvider === 'elevenlabs' && isElevenLabsV4Model(apiConfig.elevenLabsModel)
                                           ? t('auto_b135b04e')
                                           : t('auto_a06c77c5')}
                                   </p>
                               </div>

                               {(voiceOptions.system.length + voiceOptions.voice_cloning.length + voiceOptions.voice_generation.length) > 0 && (
                                   <div className="space-y-2 pt-1">
                                       {([
                                           ['system', '系统音色'],
                                           ['voice_cloning', '复刻音色'],
                                           ['voice_generation', '文生音色'],
                                       ] as const).map(([source, label]) => {
                                           const list = voiceOptions[source];
                                           if (!list.length) return null;
                                           return (
                                               <div key={source}>
                                                   <div className="text-[10px] text-slate-400 mb-1">{label}</div>
                                                   <div className="max-h-28 overflow-y-auto space-y-1 pr-1">
                                                       {list.slice(0, 50).map((v) => (
                                                           <button
                                                               key={`${source}-${v.voice_id}`}
                                                               onClick={() => applyVoiceToCharacter(v, source)}
                                                               className="w-full text-left px-2 py-1 rounded-xl text-xs border border-slate-200 hover:border-primary/30 hover:bg-primary/5"
                                                           >
                                                               <div className="font-medium text-slate-700 truncate">{v.voice_name || t('auto_5b95c4ea')}</div>
                                                               <div className="text-[10px] text-slate-400 truncate">{v.voice_id}</div>
                                                           </button>
                                                       ))}
                                                   </div>
                                               </div>
                                           );
                                       })}
                                   </div>
                               )}
                           </div>

                               <div className="flex items-center justify-between gap-3 px-1 py-3">
                                   <div>
                                       <span className="text-sm font-medium text-slate-700">{t('auto_927ea822')}</span>
                                       <p className="mt-1 text-xs text-slate-500">{t('auto_273c67e9')}</p>
                                   </div>
                                   <Switch aria-label={t('auto_927ea822')} checked={!!formData.chatVoiceEnabled} onChange={next => handleChange('chatVoiceEnabled', next)} />
                               </div>
                           </CharacterSettingsSection>

                           <CharacterApiPanel key={formData.id} character={formData} onChange={api => handleChange('dialogueApi', api)} />

                           {/* Worldbook Section */}
                           <div>
                               <div className="flex justify-between items-center mb-2 px-1">
                                   <label className="text-[10px] font-bold text-primary uppercase tracking-widest block flex items-center gap-1"><Books size={12} />{' '}{t('auto_300e150d')}</label>
                                   <button onClick={openWorldbookModal} className="text-[10px] bg-primary/5 text-primary px-2 py-1 rounded font-bold hover:bg-primary/10">{t('auto_ddf1e0af')}</button>
                                </div>
                                <div className="space-y-2">
                                   {formData.mountedWorldbooks && formData.mountedWorldbooks.length > 0 ? (
                                       buildWorldbookCatalog(formData.mountedWorldbooks).packages.map(({ category, group, bookDisabled, books }) => (
                                           <details key={category} className={`rounded-2xl border overflow-hidden ${bookDisabled ? 'border-slate-200 bg-slate-50/70' : 'border-primary/10 bg-white'}`} data-mounted-worldbook-group={category}>
                                               <summary className="cursor-pointer px-4 py-3 text-xs font-bold text-slate-700 break-words flex items-center gap-1.5 flex-wrap">
                                                   <span className={bookDisabled ? 'text-slate-400' : 'text-slate-700'}>{category}</span>
                                                   {group && <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-primary/5 text-primary">{group}</span>}
                                                   {bookDisabled && <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-50 text-amber-600">{t('auto_683c50db')}</span>}
                                                   <span className="font-normal text-slate-400">{tx('· {length} 条', { length: books.length })}</span>
                                                   {/* 只解除本角色的挂载、可再挂回，放在标题行不加二次确认；阻止冒泡以免顺带展开收起 */}
                                                   <button type="button" onClick={event => {
                                                       event.preventDefault(); event.stopPropagation();
                                                       const ids = new Set(books.map(book => book.id));
                                                       updateCharacter(formData.id, prev => ({ mountedWorldbooks: (prev.mountedWorldbooks || []).filter(book => !ids.has(book.id)) }));
                                                   }} className="ml-auto py-1 text-[11px] font-normal text-rose-400">{t('auto_1676d96b')}</button>
                                               </summary>
                                               <div className="px-4 pb-3">
                                                   {books.map(wb => <div key={wb.id} className="flex items-start gap-2 border-t border-slate-100 py-2">
                                                       <details className="min-w-0 flex-1" onToggle={event => {
                                                           const open = event.currentTarget.open;
                                                           setExpandedMountedBookIds(prev => { const next = new Set(prev); if (open) next.add(wb.id); else next.delete(wb.id); return next; });
                                                       }}>
                                                           <summary className={`cursor-pointer text-xs break-words ${wb.disable || bookDisabled ? 'text-slate-400' : 'text-slate-600'}`}>
                                                               {wb.title}
                                                               {wb.disable && <span className="ml-1.5 text-[10px] text-slate-400">{t('auto_3259a817')}</span>}
                                                           </summary>
                                                           {expandedMountedBookIds.has(wb.id) && <p className="mt-2 whitespace-pre-wrap break-words text-[11px] leading-relaxed text-slate-500">{wb.content}</p>}
                                                       </details>
                                                       <button type="button" aria-label={'取消挂载 ' + wb.title} onClick={() => unmountWorldbook(wb.id)} className="shrink-0 px-2 text-xs leading-4 text-slate-400">×</button>
                                                   </div>)}
                                               </div>
                                           </details>
                                       ))
                                   ) : (
                                       <div className="text-center py-4 bg-slate-50 rounded-2xl border border-dashed border-slate-200 text-slate-400 text-xs">{t('auto_86cfe4c0')}</div>
                                   )}
                               </div>
                           </div>

                           {/* Export Card Button */}
                           <div className="pt-4">
                               <button
                                   onClick={handleExportCard}
                                   className="w-full py-4 bg-slate-800 text-white rounded-2xl text-xs font-bold shadow-lg flex items-center justify-center gap-2 hover:bg-slate-700 active:scale-95 transition-all"
                               >
                                   <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4">
                                       <path strokeLinecap="round" strokeLinejoin="round" d="M7.217 10.907a2.25 2.25 0 1 0 0 2.186m0-2.186c.18.324.283.696.283 1.093s-.103.77-.283 1.093m0-2.186 9.566-5.314m-9.566 7.5 9.566 5.314m0 0a2.25 2.25 0 1 0 3.935 2.186 2.25 2.25 0 0 0-3.935-2.186Zm0-12.814a2.25 2.25 0 1 0 3.933-2.185 2.25 2.25 0 0 0-3.933 2.185Z" />
                                   </svg>{t('auto_3065dd30')}</button>
                               <p className="text-[10px] text-slate-400 text-center mt-2">{t('auto_63b980cb')}</p>
                           </div>
                       </div>
                   )}
                   
                   {detailTab === 'memory' && (
                       <div className="space-y-4 animate-fade-in">
                           <CharacterSettingsSection title={t('auto_538c4d66')}>
                               <MonthlyRecallSetting enabled={formData.monthlyRecallEnabled} onChange={enabled => handleChange('monthlyRecallEnabled', enabled)} />
                               <div className="flex items-center justify-between gap-4 border-t border-slate-100 px-4 py-3">
                               <span className="min-w-0">
                                   <span className="block text-sm font-semibold text-slate-700">{t('auto_d93a313e')}</span>
                                   <span className="mt-1 block text-xs leading-relaxed text-slate-400">{t('auto_1c4a2b6a')}</span>
                               </span>
                               <Switch aria-label={t('auto_d93a313e')} checked={formData.hideMonthlyRecallPrompt !== false} onChange={next => handleChange('hideMonthlyRecallPrompt', next)} />
                               </div>
                           </CharacterSettingsSection>
                           <div className="flex justify-end"><MemoryEyeHelpButton /></div>
                           <div className="flex justify-center gap-2 mb-4">
                               <button onClick={() => { setShowBatchModal(true); trackEvent('打开批量记忆总结弹窗'); }} className="px-4 py-2 bg-white rounded-full text-xs font-semibold text-slate-500 shadow-sm border border-slate-100">{t('auto_71a11f7e')}</button>
                               <button onClick={() => setShowImportModal(true)} className="px-4 py-2 bg-white rounded-full text-xs font-semibold text-slate-500 shadow-sm border border-slate-100">{t('auto_560066f0')}</button>
                               <button onClick={handleExportPreview} className="px-4 py-2 bg-white rounded-full text-xs font-semibold text-slate-500 shadow-sm border border-slate-100">{t('auto_2aadd3e0')}</button>
                           </div>
                           <MemoryArchivist
                               memories={archiveMemories}
                               linkedMemoryEnabled={linkedMemoryEnabled}
                               refinedMemories={formData.refinedMemories || {}}
                               activeMemoryMonths={formData.activeMemoryMonths || []}
                               charName={formData.name || ''}
                               userName={userProfile.name}
                               onRefine={handleRefineMonth}
                               onDeleteMemories={handleDeleteMemories}
                               onUpdateMemory={handleUpdateMemory}
                               onToggleActiveMonth={handleToggleActiveMonth}
                               onUpdateRefinedMemory={handleUpdateRefinedMemory}
                               onDeleteRefinedMemory={handleDeleteRefinedMemory}
                               onForceArchiveDate={handleForceArchiveDate}
                               forceArchiveTemplates={archivePrompts}
                               forceArchiveDefaultPromptId={selectedPromptId}
                           />
                       </div>
                   )}

                   {detailTab === 'impression' && (
                       <ImpressionPanel
                           impression={formData.impression}
                           isGenerating={isGeneratingImpression}
                           onGenerate={handleGenerateImpression}
                           onUpdateImpression={(newImp) => handleChange('impression', newImp)}
                           onDelete={() => handleChange('impression', undefined)}
                       />
                   )}

                   {detailTab === 'chibi' && formData.id && (
                       <ChibiShelfPanel charId={formData.id} onOpen={() => { setShowChibiStudio(true); trackEvent('打开QQ捏人工坊'); }} />
                   )}

                   {detailTab === 'stats' && <CharacterStatsPanel character={formData} user={userProfile} onOpenMemory={() => setDetailTab('memory')} />}

                   {detailTab === 'plates' && formData.id && (
                       <RoomPlatePanel charId={formData.id} userName={userProfile.name} />
                   )}
               </div>
           </div>
       )}
       
       {/* QQ捏人工坊：直接写库（sprites / vrState / specialMomentRecords / chibiStudio），
           关闭时把最新角色数据拉回 formData——否则后续编辑会用旧副本 auto-save 盖掉工坊成果 */}
       {showChibiStudio && formData && (
           <ChibiStudio
               charId={formData.id}
               onClose={() => setShowChibiStudio(false)}
           />
       )}

       {/* Modals ... */}
       <Modal isOpen={showImportModal} title={t('auto_7c2c2d66')} onClose={() => setShowImportModal(false)} footer={<><button onClick={() => setShowImportModal(false)} className="flex-1 py-3 bg-slate-100 text-slate-500 font-bold rounded-2xl">{t('cancel')}</button><button onClick={handleImportMemories} disabled={isProcessingMemory || importLengthInfo.overLimit} className={`flex-1 py-3 text-white font-bold rounded-2xl shadow-lg flex items-center justify-center gap-2 ${importLengthInfo.overLimit ? 'bg-slate-300 cursor-not-allowed shadow-none' : 'bg-primary shadow-primary/30'}`}>{isProcessingMemory && <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>}{isProcessingMemory ? t('auto_dde1db57') : importLengthInfo.overLimit ? t('auto_3da211b5') : t('auto_3fb3114d')}</button></>}>
           <div className="space-y-3">
               <div className="text-xs text-slate-400 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-100">{t('auto_b9939c78')}</div>
               {importStatus && <div className="text-xs text-primary font-medium">{importStatus}</div>}
               <textarea
                   value={importText}
                   onChange={e => setImportText(e.target.value)}
                   placeholder={t('auto_3ed992a6')}
                   className="w-full h-40 bg-slate-100 border-none rounded-2xl px-4 py-3 text-sm text-slate-700 resize-none focus:ring-2 focus:ring-primary/20 transition-all"
               />
               {importLengthInfo.overLimit && (
                   <div className="text-xs leading-relaxed rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-700">
                       {getExternalMemoryOverLimitMessage(importText)}
                   </div>
               )}
               <div className={`text-right text-[10px] ${importLengthInfo.overLimit ? 'text-red-500 font-bold' : 'text-slate-400'}`}>{tx('{p} / {p2} 字（本地统计）', { p: importLengthInfo.count.toLocaleString(), p2: EXTERNAL_MEMORY_MAX_CHARS.toLocaleString() })}</div>
           </div>
       </Modal>

       <Modal isOpen={showBatchModal} title={t('auto_2c4c974f')} onClose={() => { setShowBatchModal(false); setShowPromptEditor(false); }} footer={
           isBatchProcessing ?
           <div className="w-full py-3 bg-slate-100 text-primary font-bold rounded-2xl text-center flex items-center justify-center gap-2"><div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>{batchProgress}</div> :
           <button onClick={handleBatchSummarize} className="w-full py-3 bg-primary text-white font-bold rounded-2xl">{t('auto_6793e8ac')}</button>
       }>
           <div className="space-y-3">
               <p className="text-xs text-slate-400">{t('auto_57861088')}</p>
               {/* Prompt Selection */}
               <div className="bg-primary/5 p-3 rounded-xl border border-primary/20">
                   <label className="text-[10px] font-bold text-primary/70 uppercase mb-2 block">{t('auto_90ea0c50')}</label>
                   <div className="flex flex-col gap-2">
                       {archivePrompts.map(p => (
                           <div key={p.id} onClick={() => { setSelectedPromptId(p.id); localStorage.setItem('chat_active_archive_prompt_id', p.id); }} className={`p-2.5 rounded-lg border cursor-pointer flex items-center justify-between ${selectedPromptId === p.id ? 'bg-white border-primary shadow-sm ring-1 ring-primary' : 'bg-white/50 border-primary/30 hover:bg-white'}`}>
                               <span className={`text-xs font-bold ${selectedPromptId === p.id ? 'text-primary' : 'text-slate-600'}`}>{p.name}</span>
                               <div className="flex gap-1.5">
                                   <button onClick={(e) => { e.stopPropagation(); setEditingPrompt(p); setShowPromptEditor(true); }} className="text-[10px] text-slate-400 hover:text-primary px-2 py-0.5 rounded bg-slate-100 hover:bg-primary/5">{t('auto_f7acefd2')}</button>
                                   {!p.id.startsWith('preset_') && (
                                       <button onClick={async (e) => {
                                           e.stopPropagation();
                                           const ok = await requestConfirm({
                                               title: tx('删除模板「{name}」？', { name: p.name }),
                                               message: tx('删除后该自定义总结提示词无法恢复。'),
                                               confirmText: tx('确认删除'),
                                               variant: 'danger',
                                           });
                                           if (!ok) return;
                                           const next = archivePrompts.filter(ap => ap.id !== p.id);
                                           setArchivePrompts(next);
                                           localStorage.setItem('chat_archive_prompts', JSON.stringify(next.filter(ap => !ap.id.startsWith('preset_'))));
                                           if (selectedPromptId === p.id) setSelectedPromptId('preset_rational');
                                       }} className="text-[10px] text-red-300 hover:text-red-500 px-1.5 py-0.5 rounded hover:bg-red-50">x</button>
                                   )}
                               </div>
                           </div>
                       ))}
                   </div>
                   <button onClick={() => { const newP = { id: `custom_${Date.now()}`, name: '新自定义模板', content: DEFAULT_ARCHIVE_PROMPTS[0].content }; setEditingPrompt(newP); setShowPromptEditor(true); }} className="mt-2 w-full py-1.5 text-xs font-bold text-primary border border-dashed border-primary/50 rounded-lg hover:bg-primary/10">{t('auto_885d624a')}</button>
               </div>
               {/* Date Range */}
               <div className="flex gap-2">
                   <div className="flex-1"><label className="text-[10px] uppercase text-slate-400 font-bold">{t('auto_a7dba0d8')}</label><input type="date" value={batchRange.start} onChange={e => setBatchRange({...batchRange, start: e.target.value})} className="w-full bg-slate-100 rounded-xl px-3 py-2 text-xs" /></div>
                   <div className="flex-1"><label className="text-[10px] uppercase text-slate-400 font-bold">{t('auto_c7b3ff5a')}</label><input type="date" value={batchRange.end} onChange={e => setBatchRange({...batchRange, end: e.target.value})} className="w-full bg-slate-100 rounded-xl px-3 py-2 text-xs" /></div>
               </div>
               <div className="text-[10px] text-slate-400 bg-slate-50 p-2.5 rounded-xl leading-relaxed">{t('auto_fa99b9ca')}{' '}<code>{'${dateStr}'}</code>, <code>{'${char.name}'}</code>, <code>{'${userProfile.name}'}</code>, <code>{'${rawLog}'}</code>
               </div>
           </div>
       </Modal>

       {/* Prompt Editor Modal */}
       <Modal isOpen={showPromptEditor} title={t('auto_432fe822')} onClose={() => setShowPromptEditor(false)} footer={<button onClick={() => {
           if (!editingPrompt) return;
           const isNew = !archivePrompts.some(p => p.id === editingPrompt.id);
           const next = isNew ? [...archivePrompts, editingPrompt] : archivePrompts.map(p => p.id === editingPrompt.id ? editingPrompt : p);
           setArchivePrompts(next);
           setSelectedPromptId(editingPrompt.id);
           localStorage.setItem('chat_archive_prompts', JSON.stringify(next.filter(p => !p.id.startsWith('preset_'))));
           localStorage.setItem('chat_active_archive_prompt_id', editingPrompt.id);
           setShowPromptEditor(false);
           addToast(t('auto_2268a771'), 'success');
       }} className="w-full py-3 bg-primary text-white font-bold rounded-2xl">{t('save')}</button>}>
           <div className="space-y-3">
               <input
                   value={editingPrompt?.name || ''}
                   onChange={e => setEditingPrompt(prev => prev ? {...prev, name: e.target.value} : null)}
                   placeholder={t('auto_a32b088c')}
                   className="w-full px-4 py-2 bg-slate-100 rounded-xl text-sm font-bold text-slate-700 outline-none focus:ring-2 focus:ring-primary/20"
                   readOnly={editingPrompt?.id.startsWith('preset_')}
               />
               <textarea
                   value={editingPrompt?.content || ''}
                   onChange={e => setEditingPrompt(prev => prev ? {...prev, content: e.target.value} : null)}
                   className="w-full h-64 bg-slate-100 rounded-xl p-3 text-xs font-mono resize-none focus:outline-none focus:ring-2 focus:ring-primary/20 leading-relaxed"
                   placeholder={t('auto_4ac98d09')}
                   readOnly={editingPrompt?.id.startsWith('preset_')}
               />
               {editingPrompt?.id.startsWith('preset_') && (
                   <p className="text-[10px] text-slate-400 text-center">{t('auto_cd44fedc')}</p>
               )}
           </div>
       </Modal>

       <Modal isOpen={showExportModal} title={t('auto_ecbeb5d4')} onClose={() => setShowExportModal(false)} footer={<div className="flex gap-2 w-full"><button onClick={() => { navigator.clipboard.writeText(exportText); addToast(t('auto_e381a576'), 'success'); }} className="flex-1 py-3 bg-slate-100 text-slate-600 font-bold rounded-2xl">{t('auto_ecb629bb')}</button><button onClick={handleExportMemoryFile} className="flex-1 py-3 bg-slate-800 text-white font-bold rounded-2xl shadow-lg flex items-center justify-center gap-2"><svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4"><path strokeLinecap="round" strokeLinejoin="round" d="M7.217 10.907a2.25 2.25 0 1 0 0 2.186m0-2.186c.18.324.283.696.283 1.093s-.103.77-.283 1.093m0-2.186 9.566-5.314m-9.566 7.5 9.566 5.314m0 0a2.25 2.25 0 1 0 3.935 2.186 2.25 2.25 0 0 0-3.935-2.186Zm0-12.814a2.25 2.25 0 1 0 3.933-2.185 2.25 2.25 0 0 0-3.933 2.185Z" /></svg>{t('auto_c2cd73be')}</button></div>}>
           <div className="bg-slate-50 rounded-2xl p-3 border border-slate-100 space-y-2"><div className="text-[10px] text-slate-400">{t('auto_256604b2')}</div><textarea value={exportText} readOnly className="w-full h-40 bg-transparent border-none text-[10px] font-mono text-slate-600 resize-none focus:ring-0 leading-relaxed select-all" onClick={(e) => e.currentTarget.select()}/></div>
       </Modal>

        {/* Worldbook Select Modal */}
        <Modal 
            isOpen={showWorldbookModal} 
            title={t('auto_508391c7')} 
            onClose={() => setShowWorldbookModal(false)} 
        >
            <div className="max-h-[50vh] overflow-y-auto no-scrollbar space-y-3 p-1">
                {worldbooks.length === 0 ? (
                    <div className="text-center text-slate-400 text-xs py-8">{t('auto_889b0366')}</div>
                ) : (
                    <>
                        <input
                            value={wbModalSearch}
                            onChange={e => setWbModalSearch(e.target.value)}
                            placeholder={t('auto_06f9a6fb')}
                            className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-700 outline-none focus:bg-white focus:border-primary/50 transition-all"
                        />
                        {wbModalSearchResults ? (
                            // 搜索态：扁平结果列表
                            <div className="space-y-2">
                                {wbModalSearchResults.books.length === 0 ? (
                                    <div className="text-center text-slate-400 text-xs py-6">{t('auto_0549e2dc')}</div>
                                ) : (
                                    wbModalSearchResults.books.map(wb => {
                                        const isMounted = formData?.mountedWorldbooks?.some(m => m.id === wb.id);
                                        return (
                                            <button
                                                key={wb.id}
                                                onClick={() => !isMounted && mountWorldbook(wb.id)}
                                                disabled={isMounted}
                                                className={`w-full p-3 rounded-xl border text-left transition-all ${isMounted ? 'bg-slate-50 border-slate-200 opacity-50 cursor-not-allowed' : 'bg-white border-primary/20 hover:border-primary/50 shadow-sm active:scale-95'}`}
                                            >
                                                <div className="flex justify-between items-center gap-2">
                                                    <span className="font-bold text-slate-700 text-sm truncate">{wb.title}</span>
                                                    {isMounted && <span className="text-[10px] text-slate-400 shrink-0">{t('auto_669e6ae8')}</span>}
                                                </div>
                                                <div className="text-[10px] text-slate-400 truncate mt-0.5">
                                                    {wb.group ? `${wb.group} · ` : ''}{wb.category || WORLDBOOK_DEFAULT_CATEGORY}{wb.bookDisabled ? t('auto_59817894') : ''}
                                                </div>
                                            </button>
                                        );
                                    })
                                )}
                                {wbModalSearchResults.total > wbModalSearchResults.books.length && (
                                    <div className="text-center text-[10px] text-slate-400 py-1">{tx('共 {total} 条匹配，仅显示前 {length} 条，请继续输入缩小范围。', { total: wbModalSearchResults.total, length: wbModalSearchResults.books.length })}</div>
                                )}
                            </div>
                        ) : (() => {
                            const renderMountPkg = (pkg: WorldbookPackage) => {
                                const { category, books, bookDisabled } = pkg;
                                const isExpanded = wbModalExpandedCategory === category;
                                return (
                                    <div key={category} className="rounded-xl border border-slate-100 bg-slate-50/50 overflow-hidden">
                                        <div
                                            onClick={() => setWbModalExpandedCategory(isExpanded ? null : category)}
                                            className="flex items-center gap-2 px-3 py-2.5 cursor-pointer select-none"
                                        >
                                            <span className={`transition-transform duration-200 text-slate-400 ${isExpanded ? 'rotate-90' : ''}`}>
                                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-3.5 h-3.5"><path fillRule="evenodd" d="M7.21 14.77a.75.75 0 01.02-1.06L11.168 10 7.23 6.29a.75.75 0 111.04-1.08l4.5 4.25a.75.75 0 010 1.08l-4.5 4.25a.75.75 0 01-1.06-.02z" clipRule="evenodd" /></svg>
                                            </span>
                                            <h4 className={`flex-1 min-w-0 text-xs font-bold truncate ${bookDisabled ? 'text-slate-400' : 'text-slate-600'}`}>{category}</h4>
                                            {bookDisabled && <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-50 text-amber-600 font-semibold shrink-0">{t('auto_6c7dcbb7')}</span>}
                                            <span className="text-[10px] text-slate-400 shrink-0">{books.length}</span>
                                            <button
                                                onClick={(e) => { e.stopPropagation(); mountCategory(category); }}
                                                className="text-[10px] bg-primary/5 text-primary px-2 py-0.5 rounded font-bold hover:bg-primary/10 shrink-0"
                                            >{t('auto_9807a8ac')}</button>
                                        </div>
                                        {isExpanded && (
                                            <div className="px-2 pb-2 space-y-2">
                                                {books.map(wb => {
                                                    const isMounted = formData?.mountedWorldbooks?.some(m => m.id === wb.id);
                                                    return (
                                                        <button
                                                            key={wb.id}
                                                            onClick={() => !isMounted && mountWorldbook(wb.id)}
                                                            disabled={isMounted}
                                                            className={`w-full p-3 rounded-xl border text-left transition-all ${isMounted ? 'bg-slate-50 border-slate-200 opacity-50 cursor-not-allowed' : 'bg-white border-primary/20 hover:border-primary/50 shadow-sm active:scale-95'}`}
                                                        >
                                                            <div className="flex justify-between items-center gap-2">
                                                                <span className="font-bold text-slate-700 text-sm truncate">{wb.title}</span>
                                                                {isMounted && <span className="text-[10px] text-slate-400 shrink-0">{t('auto_669e6ae8')}</span>}
                                                            </div>
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </div>
                                );
                            };

                            if (!wbModalCatalog.hasNamedGroups) {
                                return wbModalCatalog.packages.map(renderMountPkg);
                            }

                            return wbModalCatalog.groups.map(section => (
                                <div key={section.key} className="rounded-2xl border border-primary/15 bg-white p-2.5 space-y-2">
                                    <div className="flex items-center justify-between gap-2 px-1">
                                        <span className="text-xs font-bold text-primary truncate">
                                            {section.name} <span className="font-normal text-slate-400">{tx('· {length} 本', { length: section.packages.length })}</span>
                                        </span>
                                        {!section.isUngrouped && (
                                            <button
                                                type="button"
                                                onClick={() => mountOuterGroup(section.name)}
                                                className="text-[10px] bg-primary text-white px-2.5 py-0.5 rounded-full font-bold hover:bg-primary/90 shrink-0"
                                            >{t('auto_5a264c00')}</button>
                                        )}
                                    </div>
                                    <div className="space-y-2">
                                        {section.packages.map(renderMountPkg)}
                                    </div>
                                </div>
                            ));
                        })()}
                    </>
                )}
            </div>
        </Modal>

        {/* 角色分组管理 */}
        <Modal isOpen={showGroupModal} title={t('auto_52f4a20e')} onClose={() => { setShowGroupModal(false); setNewGroupName(''); }}>
            <div className="space-y-3">
                <div className="flex gap-2">
                    <input
                        value={newGroupName}
                        onChange={e => setNewGroupName(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter') handleAddGroup(); }}
                        placeholder={t('auto_168435b6')}
                        className="flex-1 px-4 py-2.5 bg-slate-100 rounded-xl text-sm text-slate-700 outline-none focus:ring-2 focus:ring-primary/20"
                    />
                    <button onClick={handleAddGroup} className="px-4 py-2.5 bg-primary text-white text-sm font-bold rounded-xl shadow-sm shadow-primary/30 active:scale-95 transition-transform shrink-0">{t('auto_94191ce2')}</button>
                </div>
                {characterGroups.length === 0 ? (
                    <div className="text-center text-xs text-slate-400 py-6">{t('auto_4899ab75')}</div>
                ) : (
                    <div className="space-y-2 max-h-64 overflow-y-auto no-scrollbar">
                        {sortCharacterGroups(characterGroups).map(g => (
                            <div key={g.id} className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                                <input
                                    defaultValue={g.name}
                                    onBlur={e => { const v = e.target.value.trim(); if (v && v !== g.name) renameCharacterGroup(g.id, v); else e.target.value = g.name; }}
                                    onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }}
                                    className="flex-1 min-w-0 bg-transparent text-sm text-slate-700 outline-none border-b border-transparent focus:border-slate-300 py-0.5"
                                />
                                <span className="text-xs text-slate-400 tabular-nums shrink-0">{characters.filter(c => c.groupId === g.id).length}{' '}{tx('个角色')}</span>
                                <button
                                    onClick={async () => {
                                        const ok = await requestConfirm({
                                            title: tx('删除分组「{name}」？', { name: g.name }),
                                            message: tx('分组内的角色不会被删除，只会移回「未分组」。'),
                                            confirmText: tx('删除分组'),
                                            variant: 'danger',
                                        });
                                        if (!ok) return;
                                        deleteCharacterGroup(g.id);
                                        addToast(t('auto_17c37c21').split('{name}').join(String(g.name)), 'info');
                                    }}
                                    className="p-1.5 rounded-full text-slate-300 hover:bg-red-50 hover:text-red-400 transition-all shrink-0"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-3.5 h-3.5"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" /></svg>
                                </button>
                            </div>
                        ))}
                    </div>
                )}
                <p className="text-[10px] text-slate-400 leading-relaxed bg-slate-50 p-2.5 rounded-xl">{t('auto_2c4e3c0c')}</p>
            </div>
        </Modal>


        {/* 云端 amsg2 任务没清干净时删除会被拦下（不然已删角色的推送之后还会弹出来），
            在这里给出重试或强行放行的选择。 */}
        <Modal
            isOpen={!!cloudCleanupFailTarget}
            title={t('auto_4cee2bac')}
            onClose={() => setCloudCleanupFailTarget(null)}
            footer={<div className="flex gap-2 w-full">
                <button
                    onClick={() => { if (cloudCleanupFailTarget && !isDeleting) void runDeleteCharacter(cloudCleanupFailTarget); }}
                    disabled={isDeleting}
                    className="flex-1 py-3 bg-slate-100 text-slate-600 rounded-2xl font-bold disabled:opacity-50"
                >{isDeleting ? t('auto_53a7a3f7') : t('auto_e2d53a6d')}</button>
                <button
                    onClick={() => { if (cloudCleanupFailTarget && !isDeleting) void runDeleteCharacter(cloudCleanupFailTarget, true); }}
                    disabled={isDeleting}
                    className="flex-1 py-3 bg-red-500 text-white font-bold rounded-2xl shadow-lg shadow-red-200 disabled:opacity-50"
                >{t('auto_da954239')}</button>
            </div>}
        >
            <p className="text-sm text-slate-600 leading-relaxed py-2">{t('auto_bfe01f68')}<br/>
                <span className="text-xs text-red-400 font-bold">{t('auto_2382ff67')}</span>
                <span className="text-xs text-slate-400">{t('auto_e4a034a9')}</span>
            </p>
        </Modal>

        <Modal
            isOpen={showTimeAwareAmsgModal}
            title={t('auto_b9d1593d')}
            onClose={() => { if (!isDisablingAmsgFromTimeAware) setShowTimeAwareAmsgModal(false); }}
            footer={<div className="flex flex-col gap-2 w-full">
                <button
                    type="button"
                    onClick={() => void confirmDisableTimeAwarenessAndAmsg2()}
                    disabled={isDisablingAmsgFromTimeAware}
                    className="w-full py-3 bg-primary text-white font-bold rounded-2xl active:scale-95 transition-transform disabled:opacity-50"
                >{isDisablingAmsgFromTimeAware ? t('auto_f13c122c') : t('auto_b4ad5754')}</button>
                <div className="flex gap-2 w-full">
                    <button
                        type="button"
                        onClick={() => setShowTimeAwareAmsgModal(false)}
                        disabled={isDisablingAmsgFromTimeAware}
                        className="flex-1 py-2.5 bg-slate-100 text-slate-600 rounded-2xl text-xs font-bold active:scale-95 transition-transform disabled:opacity-50"
                    >{t('cancel')}</button>
                    <button
                        type="button"
                        onClick={confirmKeepAmsg2WithoutTimeAwareness}
                        disabled={isDisablingAmsgFromTimeAware}
                        className="flex-[1.6] py-2.5 bg-amber-50 border border-amber-200 text-amber-800 rounded-2xl text-xs font-bold active:scale-95 transition-transform disabled:opacity-50"
                    >{t('auto_78139c62')}</button>
                </div>
            </div>}
        >
            <div className="space-y-2.5 py-2 text-sm text-slate-600 leading-relaxed">
                <p>{t('auto_1fec7a67')}</p>
                <p className="text-xs text-slate-500">{t('auto_8212f8e6')}</p>
            </div>
        </Modal>
        {confirmDialog}
    </div>
  );
};
export default Character;
