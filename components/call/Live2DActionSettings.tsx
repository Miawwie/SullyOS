import './live2dActionSettings.css';
import { useLocalBackHandler } from '../../hooks/useLocalBackHandler';
import { useConfirmDialog } from '../../hooks/useConfirmDialog';
import { Live2DTouchCalibrationPanel, useLive2DTouchCalibration } from './Live2DTouchCalibration';
import { authoredMotionDuration, Live2DMotionAuthorPanel, useLive2DMotionAuthor } from './Live2DMotionAuthor';
import { useLive2DMotionTuning } from './useLive2DMotionTuning';
import { Live2DMotionTuningPanel } from './Live2DMotionTuningPanel';
import type { APIConfig } from '../../types';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RolePlacementLayer, type RolePlacementControl } from './RolePlacement';
import { ArrowLeft, ArrowsInSimple, ArrowsOutSimple, Check, FadersHorizontal, HandTap, PencilSimple, Play, Plus, Prohibit, Robot, Trash, TShirt, X } from '@phosphor-icons/react';
import { inferLive2DActionTags, type Live2DAction, type Live2DActionPermission, type Live2DAvatarConfig } from '../../utils/live2dModelStore';
import {
  describeLive2DParameter,
  groupLive2DParameters,
  live2DParameterPosition,
} from '../../utils/live2dParameterSemantics';
import Live2DAvatarCanvas, { type Live2DActionTrigger, type Live2DParameterInfo } from './Live2DAvatarCanvas';
import { BUILTIN_SULLY_DEFAULT_FRAMING, isBuiltinSullyLive2D } from '../../utils/builtinSullyLive2D';
import OverflowRow from '../os/OverflowRow';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

interface Live2DActionSettingsProps {
  config: Live2DAvatarConfig;
  rolePlacement?: RolePlacementControl;
  characterId: string;
  apiConfig: APIConfig;
  characterName: string;
  accentColor: string;
  setupMode?: 'import' | 'advanced';
  onSave: (config: Live2DAvatarConfig) => void;
  onSaveAction: (action: Live2DAction) => void | Promise<unknown>;
  onClose: () => void;
}

const permissionOptions: Array<{
  value: Live2DActionPermission;
  label: string;
  Icon: typeof Robot;
}> = [
  { value: 'ai', label: tx('AI 可用'), Icon: Robot },
  { value: 'manual', label: tx('仅手动'), Icon: HandTap },
  { value: 'blocked', label: tx('禁用'), Icon: Prohibit },
];

const Live2DActionSettings: React.FC<Live2DActionSettingsProps> = ({
  config,
  rolePlacement,
  characterId,
  apiConfig,
  characterName,
  accentColor,
  setupMode = 'advanced',
  onSave,
  onSaveAction,
  onClose,
}) => {
  const { t } = useLanguage();
  const calibration = useLive2DTouchCalibration(config, characterId, characterName, apiConfig);
  const defaultFraming = isBuiltinSullyLive2D(config)
    ? { ...BUILTIN_SULLY_DEFAULT_FRAMING }
    : { scale: 1, offsetX: 0, offsetY: 0 };
  const [actions, setActions] = useState(() => config.actions.map(action => action.wardrobe ? { ...action, permission: 'manual' as const } : action));
  const savedWardrobeId = config.actions.find(action => action.id === config.activeWardrobeActionId && action.wardrobe)?.id
    || config.actions.find(action => action.wardrobe)?.id;
  const [activeWardrobeActionId, setActiveWardrobeActionId] = useState(savedWardrobeId);
  const [previewAction, setPreviewAction] = useState<Live2DActionTrigger | null>(null);
  const [previewError, setPreviewError] = useState('');
  const [playbackError, setPlaybackError] = useState('');
  useEffect(() => setPlaybackError(''), [previewAction]);
  const [loading, setLoading] = useState(true);
  const [loadingStage, setLoadingStage] = useState('正在准备预览…');
  const [framing, setFraming] = useState(config.framing || { scale: 1, offsetX: 0, offsetY: 0 });
  // VTS 风格自定义参数动作：模型参数表由预览画布加载完成后回传。
  const [modelParameters, setModelParameters] = useState<Live2DParameterInfo[]>([]);
  const [authoringReady, setAuthoringReady] = useState(false);
  const discoverParameters = useCallback((parameters: Live2DParameterInfo[], ready: boolean) => {
    setModelParameters(parameters); setAuthoringReady(ready);
  }, []);
  const author = useLive2DMotionAuthor(config.assetId, characterId, characterName, apiConfig, authoringReady ? modelParameters : [],
    id => setPreviewAction({ id, nonce: Date.now() + Math.random() }));
  const tuning = useLive2DMotionTuning(author.draft?.action, modelParameters, setPreviewAction, author.applyTuning);
  const tuningOpen = Boolean(tuning.timeline);
  const tuningButtonRef = useRef<HTMLButtonElement>(null);
  const wasTuning = useRef(false);
  useEffect(() => {
    if (wasTuning.current && !tuningOpen) tuningButtonRef.current?.focus({ preventScroll: true });
    wasTuning.current = tuningOpen;
  }, [tuningOpen]);
  const authoredPreview = tuning.audition ?? author.draft?.action;
  const [customDraft, setCustomDraft] = useState<null | { id: string; name: string; params: Array<{ id: string; value: number }> }>(null);
  const [parameterSaveError, setParameterSaveError] = useState('');
  const [savingParameter, setSavingParameter] = useState(false);
  const savingParameterRef = useRef(false);
  const [showTargetPreview, setShowTargetPreview] = useState(true);
  const [focusedParamId, setFocusedParamId] = useState('');
  const [previewRetryKey, setPreviewRetryKey] = useState(0);
  const [settingsPanelOpen, setSettingsPanelOpen] = useState(true);
  const [settingsPage, setSettingsPage] = useState<'actions' | 'framing' | 'touch'>('actions');
  const calibratingTouch = settingsPage === 'touch';
  const { requestConfirm, confirmDialog } = useConfirmDialog({ portal: !calibratingTouch && !tuningOpen });
  const previewReturnTimerRef = useRef<number | null>(null);

  useEffect(() => () => {
    if (previewReturnTimerRef.current !== null) window.clearTimeout(previewReturnTimerRef.current);
  }, []);

  // Settings preview may play every discovered item so the user can decide whether to ban it.
  // framing 走单独的 prop 实时预览，不揉进 config，避免滑杆每动一下都重建 config。
  // 正在编辑的参数动作草稿也临时塞进预览配置，让「试一下」能直接播。
  const previewConfig = useMemo<Live2DAvatarConfig>(() => ({
    ...config,
    activeWardrobeActionId,
    actions: [
      ...actions
        .filter(action => action.id !== customDraft?.id && action.id !== authoredPreview?.id)
        .map(action => ({ ...action, permission: 'manual' as const })),
      ...(authoredPreview ? [{ ...authoredPreview, permission: 'manual' as const }] : []),
      ...(customDraft?.params.length ? [{
        id: customDraft.id,
        kind: 'params' as const,
        name: customDraft.name || '参数动作',
        file: '',
        source: 'custom' as const,
        params: customDraft.params,
        tags: [],
        permission: 'manual' as const,
      }] : []),
    ],
  }), [actions, activeWardrobeActionId, config, customDraft, authoredPreview]);

  const groupedParameters = useMemo(
    () => groupLive2DParameters(modelParameters),
    [modelParameters],
  );
  const focusedParameter = customDraft?.params.find(param => param.id === focusedParamId)
    || customDraft?.params[customDraft.params.length - 1];
  const focusedSemantics = focusedParameter
    ? describeLive2DParameter(focusedParameter.id)
    : null;

  const setPermission = (id: string, permission: Live2DActionPermission) => {
    setActions(current => current.map(action => {
      if (action.id !== id) return action;
      if (action.wardrobe && permission !== 'manual') return action;
      return { ...action, permission };
    }));
  };

  const toggleWardrobe = (id: string) => {
    setActions(current => {
      const selected = current.find(action => action.id === id);
      const enabling = !selected?.wardrobe;
      const next = current.map(action => action.id === id
        ? { ...action, wardrobe: enabling, permission: 'manual' as const }
        : action);
      if (enabling) setActiveWardrobeActionId(id);
      else if (activeWardrobeActionId === id) setActiveWardrobeActionId(next.find(action => action.wardrobe)?.id);
      return next;
    });
  };

  const previewDraft = () => {
    if (!customDraft?.params.length) return;
    const now = Date.now();
    if (previewReturnTimerRef.current !== null) window.clearTimeout(previewReturnTimerRef.current);
    setShowTargetPreview(false);
    setPreviewAction({ id: customDraft.id, nonce: now + Math.random() });
    previewReturnTimerRef.current = window.setTimeout(() => {
      setShowTargetPreview(true);
      previewReturnTimerRef.current = null;
    }, 4_150);
  };
  const chooseDraftPose = (target: boolean) => {
    if (previewReturnTimerRef.current !== null) window.clearTimeout(previewReturnTimerRef.current);
    previewReturnTimerRef.current = null;
    setPreviewAction(null);
    setShowTargetPreview(target);
  };
  const updateDraftParam = (index: number, patch: Partial<{ id: string; value: number }>) => {
    setCustomDraft(current => current ? {
      ...current,
      params: current.params.map((item, i) => i === index ? { ...item, ...patch } : item),
    } : current);
  };
  const openCustomDraft = (draft?: { id: string; name: string; params: Array<{ id: string; value: number }> }) => {
    setParameterSaveError('');
    if (draft) {
      setCustomDraft(draft);
      setFocusedParamId(draft.params[0]?.id || '');
    } else {
      const starter = modelParameters.find(parameter => describeLive2DParameter(parameter.id).area !== 'tracking')
        || modelParameters[0];
      setCustomDraft({
        id: `custom-params-${Date.now().toString(36)}`,
        name: '',
        params: starter ? [{ id: starter.id, value: starter.max }] : [],
      });
      setFocusedParamId(starter?.id || '');
    }
    chooseDraftPose(true);
  };
  const addDraftParam = () => {
    if (!customDraft) return;
    const used = new Set(customDraft.params.map(item => item.id));
    const nextParam = modelParameters.find(param => !used.has(param.id));
    if (!nextParam) return;
    setCustomDraft({ ...customDraft, params: [...customDraft.params, { id: nextParam.id, value: nextParam.max }] });
    setFocusedParamId(nextParam.id);
    setShowTargetPreview(true);
  };
  const draftAction = (): Live2DAction | undefined => {
    if (!customDraft?.params.length) return;
    const name = customDraft.name.trim() || '自定义动作';
    // 名字里带"生气/微笑/wink"等词时自动打上情绪标签，AI 的 emotion/gesture 也能匹配到它
    const tags = inferLive2DActionTags(name);
    const existing = actions.find(action => action.id === customDraft.id);
    return { ...existing, id: customDraft.id, kind: 'params', name,
      file: existing?.file || '', source: existing?.source || 'custom', params: customDraft.params, tags,
      permission: existing?.permission || 'manual' };
  };
  const withDraftAction = (action: Live2DAction, library = actions) => library.some(item => item.id === action.id)
    ? library.map(item => item.id === action.id ? action : item) : [...library, action];
  const saveCustomDraft = async () => {
    const action = draftAction();
    if (!action || savingParameterRef.current) return;
    savingParameterRef.current = true;
    setSavingParameter(true); setParameterSaveError('');
    try {
      await onSaveAction(action);
      setActions(current => withDraftAction(action, current));
      setCustomDraft(null);
    } catch (error) {
      setParameterSaveError(error instanceof Error ? error.message : '保存失败，请重试。');
    } finally {
      savingParameterRef.current = false;
      setSavingParameter(false);
    }
  };

  const counts = useMemo(() => ({
    ai: actions.filter(action => action.permission === 'ai' && !action.wardrobe).length,
    manual: actions.filter(action => action.permission === 'manual').length,
    blocked: actions.filter(action => action.permission === 'blocked').length,
    wardrobe: actions.filter(action => action.wardrobe).length,
  }), [actions]);

  const cancelDraft = async () => {
    if (savingParameterRef.current) return;
    if (await requestConfirm({ title: tx('放弃这个动作的编辑？'), message: tx('已保存的动作仍在模型动作库中。'), confirmText: tx('放弃编辑'), cancelText: tx('继续编辑') })) setCustomDraft(null);
  };
  const openAuthor = (action?: Live2DAction) => { tuning.close(); author.open(action); };
  const leaveTuning = async () => {
    if (tuning.dirty && !await requestConfirm({
      title: tx('放弃本次微调？'), message: tx('返回后可以继续编辑进入微调前的版本。'),
      confirmText: tx('放弃微调'), cancelText: tx('继续微调'), variant: 'danger',
    })) return;
    setSettingsPanelOpen(true);
    tuning.close();
  };
  const returnToActions = async () => {
    if (author.saving) return;
    if (author.dirty && !await requestConfirm({ title: tx('放弃本次动作编辑？'), message: tx('这次未保存的描述和动作版本会丢失。'), confirmText: tx('放弃编辑'), cancelText: tx('继续编辑'), variant: 'danger' })) return;
    author.close(); setPreviewAction(null);
  };
  const saveAuthored = () => author.save(onSaveAction, () => requestConfirm({
    title: tx('保存当前试播版本？'), message: tx('输入框里的修改要求还没有应用。'), confirmText: tx('保存当前版本'), cancelText: tx('继续编辑'),
  }), action => {
    setActions(current => withDraftAction(action, current));
    setPreviewAction(null);
  });
  const removeAuthored = async (action: Live2DAction) => {
    if (!await requestConfirm({ title: tx('删除这个动作？'), message: tx('保存并完成后，将从此模型的动作库移除「{name}」。', { name: action.name }), confirmText: tx('删除动作'), cancelText: '取消', variant: 'danger' })) return;
    setActions(current => current.filter(item => item.id !== action.id));
    if (previewAction?.id === action.id) setPreviewAction(null);
  };
  const discardOrClose = async () => {
    if (author.saving || savingParameterRef.current) return;
    const configActions = config.actions.map(action => action.wardrobe ? { ...action, permission: 'manual' as const } : action);
    const changed = customDraft || author.dirty || calibration.dirty || JSON.stringify(actions) !== JSON.stringify(configActions)
      || activeWardrobeActionId !== savedWardrobeId
      || JSON.stringify(framing) !== JSON.stringify(config.framing || { scale: 1, offsetX: 0, offsetY: 0 });
    if (changed && !await requestConfirm({ title: tx('放弃未保存的调整？'), message: tx('继续编辑可以保存当前调整。已经保存的自定义动作会保留。'), confirmText: tx('放弃并退出'), cancelText: tx('继续编辑'), variant: 'danger' })) return;
    if (author.draft) author.close();
    onClose();
  };
  const goBack = () => tuningOpen ? leaveTuning() : author.draft ? returnToActions() : discardOrClose();
  useLocalBackHandler(() => { void goBack(); return true; }, 55);

  const saveLabel = setupMode === 'import' ? '保存并完成导入' : '保存并完成';
  const saveDisabled = savingParameter || Boolean(customDraft && !customDraft.params.length);
  const saveAndClose = () => {
    const draft = draftAction();
    const normalizedActions = (draft ? withDraftAction(draft) : actions).map(action =>
      action.wardrobe ? { ...action, permission: 'manual' as const } : action);
    const selectedWardrobeId = normalizedActions.find(action => action.id === activeWardrobeActionId && action.wardrobe)?.id
      ?? normalizedActions.find(action => action.wardrobe)?.id;
    onSave({ ...config, ...calibration.configPatch, actionPolicyVersion: 2, framing, actions: normalizedActions, activeWardrobeActionId: selectedWardrobeId });
    if (calibration.dirty) calibration.markSaved();
  };

  const preview = <Live2DAvatarCanvas
    key={`${config.assetId}-${previewRetryKey}`}
    config={previewConfig}
    framing={framing}
    motionState="idle"
    manualAction={previewAction}
    preserveActiveWardrobe={!actions.some(action => action.id === previewAction?.id && action.wardrobe)}
    onLoadingChange={(nextLoading, stage) => {
      setLoading(nextLoading);
      if (stage) setLoadingStage(stage);
    }}
    onError={setPreviewError}
    onManualActionError={tuningOpen ? tuning.playbackError : setPlaybackError}
    onParametersDiscovered={discoverParameters}
    parameterPreview={tuningOpen ? tuning.pose : settingsPage === 'actions' && customDraft && showTargetPreview ? customDraft.params : []}
    {...(settingsPage === 'touch' ? calibration.canvasProps : {})}
  />;

  return (
    <div className="live2d-settings-viewport absolute inset-0 z-[90] overflow-hidden">
    <div className="live2d-action-settings sully-stage-dark [color-scheme:dark] absolute inset-0 flex flex-col bg-[#08070d] text-white"
      data-page={tuningOpen ? 'tuning' : settingsPage} data-expanded={settingsPanelOpen}
      onKeyDown={event => {
        if ((!calibratingTouch && !author.draft) || event.key !== 'Escape' || event.defaultPrevented) return;
        event.preventDefault();
        event.stopPropagation();
        void goBack();
      }}>
      {!tuningOpen && <header className="live2d-settings-header" data-statusbar-tone="light">
        <h2 className="min-w-0 flex-1 truncate text-sm font-semibold">{characterName} · {setupMode === 'import' ? t('auto_82b7de57') : t('auto_1f10a5c2')}</h2>
        <button type="button" onClick={() => setSettingsPanelOpen(open => !open)} aria-expanded={settingsPanelOpen}
          aria-label={settingsPanelOpen ? t('auto_d5de3fdb') : t('auto_7303cae7')} data-testid="live2d-floating-settings-toggle">
          <FadersHorizontal size={16} />{settingsPanelOpen ? t('auto_d542d716') : t('auto_409fafde')}
        </button>
        {calibratingTouch && (
          <button type="button" className="live2d-calibration-save" disabled={saveDisabled} onClick={saveAndClose}>
            <span>{saveLabel}</span>
          </button>
        )}
        <button type="button" disabled={author.saving || savingParameter} onClick={() => void discardOrClose()} aria-label={t('auto_b3e39d9c')}><X size={17} weight="bold" /></button>
      </header>}

      {setupMode === 'import' && !calibratingTouch && !author.draft && (
        <div className="mx-4 mt-3 shrink-0 border-l-4 border-fuchsia-300 bg-fuchsia-300/10 px-3 py-2.5" data-testid="live2d-wardrobe-onboarding">
          <div className="flex items-center gap-2 text-[11px] font-semibold text-fuchsia-100"><TShirt size={15} weight="fill" />{' '}{t('auto_8cf7415e')}</div>
          <p className="mt-1 text-[9px] leading-relaxed text-white/48">{t('auto_8acb6e36')}</p>
        </div>
      )}

      <div className="live2d-settings-workspace">
      <div className="live2d-settings-preview" aria-label={t('auto_58c242e4')}>
        <div className="relative h-full overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-b from-[#171322] to-[#090810]">
          <div className="absolute inset-0 opacity-60" style={{ background: `radial-gradient(circle at 50% 55%, ${accentColor}38, transparent 64%)` }} />
          {rolePlacement ? <RolePlacementLayer control={rolePlacement} sceneModel>{preview}</RolePlacementLayer> : preview}
          {tuningOpen && <div className="live2d-tuning-stage-tools" data-statusbar-tone="light">
            {!settingsPanelOpen && <button type="button" onClick={() => void leaveTuning()} aria-label={t('auto_22a28d9d')}><ArrowLeft size={17} aria-hidden /></button>}
            <button type="button" onClick={() => setSettingsPanelOpen(open => !open)} aria-expanded={settingsPanelOpen}
              aria-label={settingsPanelOpen ? t('auto_8eb2ff77') : t('auto_be9ce1f4')} title={settingsPanelOpen ? t('auto_8eb2ff77') : t('auto_be9ce1f4')}>
              {settingsPanelOpen ? <ArrowsOutSimple size={17} aria-hidden /> : <><ArrowsInSimple size={17} aria-hidden />{t('auto_dd80843c')}</>}
            </button>
          </div>}
          {(loading || (!calibratingTouch && !author.draft)) && <div className="pointer-events-none absolute left-3 top-3 rounded-full border border-white/10 bg-black/35 px-2.5 py-1 text-[9px] text-white/55 backdrop-blur-md">
            {loading
              ? loadingStage
              : settingsPage === 'actions' && customDraft
                ? showTargetPreview ? t('auto_d0d8588c') : previewAction ? t('auto_1060395c') : t('auto_d87258c6')
                : t('auto_599b2a7e')}
          </div>}
          {settingsPage === 'actions' && customDraft && !loading && (
            <div className="absolute inset-x-3 bottom-3 flex items-end justify-between gap-3">
              <div className="min-w-0 rounded-2xl border border-white/10 bg-black/55 px-3 py-2 backdrop-blur-md">
                <div className="text-[9px] font-medium text-emerald-200/80">
                  {focusedSemantics ? `${focusedSemantics.areaLabel} · ${focusedSemantics.label}` : t('auto_cfc04b80')}
                </div>
                <div className="mt-0.5 max-w-[52vw] truncate text-[9px] text-white/45">
                  {focusedSemantics?.description || t('auto_5bdd25ea')}
                </div>
              </div>
              <div className="flex shrink-0 rounded-full border border-white/10 bg-black/55 p-1 backdrop-blur-md">
                <button
                  onClick={() => chooseDraftPose(false)}
                  className={`rounded-full px-2.5 py-1 text-[9px] transition ${showTargetPreview ? 'text-white/40' : 'bg-white/15 text-white'}`}
                >{t('auto_a55afe4b')}</button>
                <button
                  onClick={() => chooseDraftPose(true)}
                  className={`rounded-full px-2.5 py-1 text-[9px] transition ${showTargetPreview ? 'bg-emerald-400/20 text-emerald-100' : 'text-white/40'}`}
                >{t('auto_941f0831')}</button>
              </div>
            </div>
          )}
          {playbackError && previewAction && !previewError && <div className="live2d-settings-playback-error">
            <p role="alert">{playbackError}</p>
            <button type="button" onClick={() => setPreviewAction({ id: previewAction.id, nonce: Date.now() + Math.random() })}>{t('auto_112380a7')}</button>
          </div>}
          {previewError && (
            <div className="absolute inset-x-3 bottom-3 rounded-xl border border-rose-300/20 bg-rose-950/85 px-3 py-2 text-[10px] text-rose-100">
              <span className="line-clamp-3 break-all">{previewError}</span>
              <button
                onClick={() => { setPreviewError(''); setLoading(true); setLoadingStage('正在重新加载模型…'); setPreviewRetryKey(key => key + 1); }}
                className="mt-1.5 rounded-full border border-rose-200/30 bg-rose-400/15 px-2.5 py-1 text-[10px] font-medium text-rose-50 active:scale-95"
              >{t('auto_5982c44c')}</button>
            </div>
          )}
        </div>
      </div>

      {(settingsPanelOpen || tuningOpen) && (
      <section className="live2d-settings-controls" hidden={!settingsPanelOpen} data-testid="live2d-floating-settings-panel">
        {!author.draft && <div className="live2d-settings-tabs" role="group" aria-label={t('auto_382e02bc')}>
          {([['actions', `动作按键 · ${actions.length}`], ['framing', '镜头构图'], ['touch', '触摸校准']] as const).map(([page, label]) => (
            <button key={page} type="button" aria-pressed={settingsPage === page} onClick={() => setSettingsPage(page)}>
              <span>{label}</span>
            </button>
          ))}
        </div>}

        {tuning.timeline ? <Live2DMotionTuningPanel timeline={tuning.timeline} time={tuning.time} onSeek={tuning.seek}
          onEdit={tuning.edit} onPlay={tuning.togglePlay} playing={Boolean(tuning.audition)}
          onBack={() => void leaveTuning()} onApply={tuning.apply} dirty={tuning.dirty} error={tuning.error} /> :
        author.draft ? <Live2DMotionAuthorPanel author={author} canPlay={!loading} ready={Boolean(modelParameters.length && !loading && authoringReady)} loading={loading || !authoringReady}
          tune={tuning.open} tuningError={tuning.error} tuningButtonRef={tuningButtonRef}
          back={() => void returnToActions()} save={() => void saveAuthored()} /> :
        calibratingTouch ? <Live2DTouchCalibrationPanel calibration={calibration} /> : settingsPage === 'framing' ? (
        <div className="min-h-0 overflow-y-auto p-3 no-scrollbar">
      <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-2.5">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[10px] font-medium text-white/65">{t('auto_5d2ee58e')}</span>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setFraming({ scale: 3.4, offsetX: 0, offsetY: 1.12 })}
              className="rounded-full border border-white/10 bg-white/[0.05] px-2 py-1 text-[9px] text-white/55"
            >{t('auto_5f4ed8b8')}</button>
            <button
              onClick={() => setFraming({ scale: 5.4, offsetX: 0, offsetY: 2.15 })}
              className="rounded-full border border-violet-300/20 bg-violet-400/10 px-2 py-1 text-[9px] text-violet-200"
            >{t('auto_a9d723d4')}</button>
            <button onClick={() => setFraming(defaultFraming)} className="px-1 text-[9px] text-white/35">{t('auto_a191935b')}</button>
          </div>
        </div>
        {([
          { key: 'scale' as const, label: tx('大小'), min: 0.55, max: 6, step: 0.01, display: `${Math.round(framing.scale * 100)}%` },
          { key: 'offsetX' as const, label: tx('左右'), min: -1.4, max: 1.4, step: 0.01, display: `${Math.round(framing.offsetX * 100)}` },
          { key: 'offsetY' as const, label: tx('上下'), min: -3.2, max: 3.2, step: 0.01, display: `${Math.round(framing.offsetY * 100)}` },
        ]).map(control => (
          <label key={control.key} className="grid grid-cols-[2.2rem_1fr_2.8rem] items-center gap-2 py-1 text-[9px] text-white/40">
            <span>{control.label}</span>
            <input
              type="range"
              aria-label={control.label}
              min={control.min}
              max={control.max}
              step={control.step}
              value={framing[control.key]}
              onChange={event => setFraming(current => ({ ...current, [control.key]: Number(event.target.value) }))}
              className="h-1 w-full accent-violet-400"
            />
            <span className="text-right tabular-nums text-white/55">{control.display}</span>
          </label>
        ))}
      </div>
        </div>
        ) : !customDraft ? (
        <div className="min-h-0 flex flex-1 flex-col">

      <OverflowRow wrapperClassName="shrink-0" arrowClassName="text-white/70" className="flex items-center gap-2 overflow-x-auto px-3 py-1 no-scrollbar">
        <button type="button" className="live2d-author-entry" onClick={() => openAuthor()}>
          <Robot size={14} aria-hidden />{t('auto_095614f4')}</button>
        <button
          onClick={() => openCustomDraft()}
          disabled={!modelParameters.length}
          className="shrink-0 inline-flex items-center gap-1 rounded-full border border-emerald-300/25 bg-emerald-400/10 px-2.5 py-1 text-[10px] text-emerald-200 disabled:opacity-35"
          title={modelParameters.length ? t('auto_e3154dee') : t('auto_0d0dea7e')}
        >
          <Plus size={10} weight="bold" />{' '}{t('auto_bc604276')}</button>
        <span className="shrink-0 rounded-full bg-violet-400/15 px-2.5 py-1 text-[10px] text-violet-200">AI {counts.ai}</span>
        <span className="shrink-0 rounded-full bg-sky-400/15 px-2.5 py-1 text-[10px] text-sky-200">{tx('手动 {manual}', { manual: counts.manual })}</span>
        <span className="shrink-0 rounded-full bg-rose-400/15 px-2.5 py-1 text-[10px] text-rose-200">{tx('禁用 {blocked}', { blocked: counts.blocked })}</span>
        <span className="shrink-0 rounded-full bg-fuchsia-400/15 px-2.5 py-1 text-[10px] text-fuchsia-100">{tx('衣橱 {wardrobe}', { wardrobe: counts.wardrobe })}</span>
        <span className="min-w-4 flex-1" />
        <button onClick={() => setActions(current => current.map(action => ({ ...action, permission: 'manual' })))} className="shrink-0 text-[10px] text-white/45">{t('auto_ec11631c')}</button>
        <button onClick={() => setActions(current => current.map(action => action.wardrobe ? { ...action, permission: 'manual' } : { ...action, permission: 'blocked' }))} className="shrink-0 text-[10px] text-rose-300/65">{t('auto_db02efed')}</button>
      </OverflowRow>

      <p className="shrink-0 px-3 pb-2 text-[9px] leading-relaxed text-white/35">{t('auto_1624b7e8')}</p>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3 no-scrollbar">
        {!actions.length ? (
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-8 text-center text-sm text-white/45">{t('auto_f6d88599')}</div>
        ) : (
          <div className="space-y-2">
            {actions.map(action => (
              <div key={action.id} data-live2d-action-id={action.id} data-live2d-wardrobe={action.wardrobe ? 'true' : 'false'} className={`rounded-2xl border p-3 ${action.wardrobe ? 'border-fuchsia-300/35 bg-fuchsia-300/[0.07]' : 'border-white/10 bg-white/[0.045]'}`}>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setPreviewAction({ id: action.id, nonce: Date.now() + Math.random() })}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.07] text-white/70 active:scale-90"
                    disabled={loading}
                    aria-label={t('auto_c0e631b8').split('{name}').join(String(action.name))}
                  >
                    <Play size={13} weight="fill" />
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm text-white/85">{action.name}</div>
                    <div className="mt-0.5 truncate text-[9px] text-white/30">
                      {action.authoredMotion ? ['AI 动作', authoredMotionDuration(action)].filter(Boolean).join(' · ') : action.kind === 'motion'
                        ? `动作 · ${action.group || 'Motion'} #${(action.index ?? 0) + 1}`
                        : action.kind === 'params'
                          ? `参数动作 · ${(action.params || []).length} 项参数`
                          : `表情 · ${action.expressionId || action.id}`}
                      {action.hotkey ? t('auto_b1047958').split('{hotkey}').join(String(action.hotkey)) : ''}
                      {action.source === 'vtube' ? ' · VTube Studio' : action.source === 'discovered' ? t('auto_b83de4dd') : action.source === 'custom' ? t('auto_be09c607') : ''}
                      {action.tags.length ? ` · ${action.tags.join(' / ')}` : ''}
                    </div>
                  </div>
                  {(action.kind === 'params' || action.authoredMotion) && (
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        onClick={() => action.authoredMotion ? openAuthor(action) : openCustomDraft({ id: action.id, name: action.name, params: [...(action.params || [])] })}
                        className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/[0.05] text-white/55 active:scale-90"
                        aria-label={t('auto_feaeda3a').split('{name}').join(String(action.name))}
                      >
                        <PencilSimple size={12} weight="bold" />
                      </button>
                      <button
                        onClick={() => action.authoredMotion ? void removeAuthored(action) : setActions(current => current.filter(item => item.id !== action.id))}
                        className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/[0.05] text-rose-300/70 active:scale-90"
                        aria-label={t('auto_4f259ff4').split('{name}').join(String(action.name))}
                      >
                        <Trash size={12} weight="bold" />
                      </button>
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => toggleWardrobe(action.id)}
                  className={`mt-2.5 flex w-full items-center justify-between border px-3 py-2 text-left text-[10px] transition active:scale-[.99] ${action.wardrobe ? 'border-fuchsia-300/35 bg-fuchsia-300/15 text-fuchsia-100' : 'border-white/8 bg-black/15 text-white/42'}`}
                >
                  <span className="flex items-center gap-2"><TShirt size={13} weight={action.wardrobe ? 'fill' : 'regular'} /> {action.wardrobe ? t('auto_48e54287') : t('auto_09cc38c2')}</span>
                  <span>{action.wardrobe ? t('auto_77b86f95') : t('auto_b7db4426')}</span>
                </button>
                {action.wardrobe && (
                  <button
                    type="button"
                    onClick={() => { setActiveWardrobeActionId(action.id); setPreviewAction(null); }}
                    className={`mt-1.5 flex w-full items-center justify-between border px-3 py-2 text-left text-[10px] ${activeWardrobeActionId === action.id ? 'border-emerald-300/35 bg-emerald-300/15 text-emerald-100' : 'border-white/8 bg-black/15 text-white/42'}`}
                  >
                    <span>{t('auto_d25fb0b8')}</span>
                    <span>{activeWardrobeActionId === action.id ? t('auto_a351bdf3') : t('auto_536a009a')}</span>
                  </button>
                )}
                <div className="mt-2.5 grid grid-cols-3 gap-1 rounded-xl bg-black/20 p-1">
                  {permissionOptions.map(({ value, label, Icon }) => {
                    const selected = action.permission === value;
                    return (
                      <button
                        key={value}
                        data-live2d-permission={value}
                        onClick={() => setPermission(action.id, value)}
                        disabled={Boolean(action.wardrobe && value !== 'manual')}
                        className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-[10px] transition disabled:cursor-not-allowed disabled:opacity-20 ${selected ? 'text-white' : 'text-white/35'}`}
                        style={selected ? { background: value === 'blocked' ? 'rgba(244,63,94,.24)' : `${accentColor}44`, boxShadow: `inset 0 0 0 1px ${value === 'blocked' ? 'rgba(251,113,133,.32)' : `${accentColor}66`}` } : undefined}
                      >
                        <Icon size={11} weight={selected ? 'fill' : 'regular'} /> {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
        </div>
        ) : (
        <fieldset disabled={savingParameter} className="live2d-settings-draft min-h-0 min-w-0 flex flex-1 flex-col" aria-label={t('auto_6ec5748f')}>
          <div className="shrink-0 border-b border-white/10 px-4 pb-3 pt-3">
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <div className="text-[9px] font-medium tracking-[0.18em] text-emerald-200/55">{t('auto_6ec5748f')}</div>
                <input
                  value={customDraft.name}
                  onChange={event => setCustomDraft(current => current ? { ...current, name: event.target.value } : current)}
                  aria-label={t('auto_7bfa73f4')}
                  placeholder={t('auto_8ecd5cfd')}
                  className="mt-1 w-full border-0 bg-transparent p-0 text-base font-semibold text-white outline-none placeholder:text-white/25"
                />
              </div>
              <button
                onClick={previewDraft}
                disabled={!customDraft.params.length}
                className="flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.06] px-3 text-[10px] text-white/70 transition active:scale-95 disabled:opacity-35"
              >
                <Play size={11} weight="fill" />{' '}{t('auto_b0576a7b')}</button>
              <button
                onClick={() => void cancelDraft()}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.05] text-white/55 active:scale-90"
                aria-label={t('auto_5a27b4bf')}
              >
                <X size={15} weight="bold" />
              </button>
            </div>
            <div className="mt-2 flex items-center justify-between text-[9px] text-white/35">
              <span>{t('auto_b7ef4564')}</span>
              <span className="tabular-nums">{tx('{length} 项参数', { length: customDraft.params.length })}</span>
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-4 no-scrollbar">
            {!customDraft.params.length ? (
              <div className="flex h-full min-h-32 flex-col items-center justify-center text-center">
                <div className="text-sm font-medium text-white/70">{t('auto_cf1193e8')}</div>
                <div className="mt-1 max-w-64 text-[10px] leading-relaxed text-white/35">{t('auto_8e59c2b7')}</div>
                <button
                  onClick={addDraftParam}
                  disabled={!modelParameters.length}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-emerald-300/20 bg-emerald-400/10 px-4 py-2 text-[11px] text-emerald-100 disabled:opacity-35"
                >
                  <Plus size={12} weight="bold" />{' '}{t('auto_4065cf6f')}</button>
              </div>
            ) : customDraft.params.map((param, index) => {
              const meta = modelParameters.find(item => item.id === param.id);
              const min = meta?.min ?? -1;
              const max = meta?.max ?? 1;
              const defaultValue = meta?.defaultValue ?? 0;
              const semantics = describeLive2DParameter(param.id);
              const defaultPosition = live2DParameterPosition(defaultValue, min, max);
              const isFocused = focusedParameter?.id === param.id;
              return (
                <section
                  key={`${param.id}-${index}`}
                  data-live2d-parameter-id={param.id}
                  onPointerDown={() => setFocusedParamId(param.id)}
                  className={`border-b py-4 transition-colors ${isFocused ? 'border-emerald-300/20' : 'border-white/[0.07]'}`}
                >
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-emerald-400/10 px-2 py-0.5 text-[9px] font-medium text-emerald-200/80">
                          {semantics.areaLabel}
                        </span>
                        <span className="text-[13px] font-medium text-white/90">{semantics.label}</span>
                      </div>
                      <p className="mt-1 text-[10px] leading-relaxed text-white/40">{semantics.description}</p>
                    </div>
                    <span className="shrink-0 rounded-md bg-black/25 px-2 py-1 font-mono text-[8px] text-white/28">
                      {param.id}
                    </span>
                    <button
                      onClick={() => setCustomDraft(current => current ? { ...current, params: current.params.filter((_, i) => i !== index) } : current)}
                      className="flex h-7 w-7 shrink-0 items-center justify-center text-rose-300/55 active:scale-90"
                      aria-label={t('auto_df2deb2d').split('{label}').join(String(semantics.label))}
                    >
                      <Trash size={12} weight="bold" />
                    </button>
                  </div>

                  <select
                    value={param.id}
                    aria-label={t('auto_f99d4e36').split('{label}').join(String(semantics.label))}
                    onChange={event => {
                      const nextMeta = modelParameters.find(item => item.id === event.target.value);
                      updateDraftParam(index, {
                        id: event.target.value,
                        value: nextMeta ? nextMeta.max : param.value,
                      });
                      setFocusedParamId(event.target.value);
                      setShowTargetPreview(true);
                    }}
                    className="mt-3 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-[10px] text-white/65 [color-scheme:dark] [&_option]:bg-[#12101b] [&_option]:text-white [&>optgroup]:bg-[#12101b] [&>optgroup]:text-white/70 outline-none"
                  >
                    {!meta && <option value={param.id}>{param.id}</option>}
                    {groupedParameters.map(group => (
                      <optgroup key={group.area} label={group.label}>
                        {group.parameters.map(item => {
                          const itemSemantics = describeLive2DParameter(item.id);
                          return (
                            <option key={item.id} value={item.id} disabled={customDraft.params.some((other, i) => i !== index && other.id === item.id)}>
                              {itemSemantics.label} · {item.id}
                            </option>
                          );
                        })}
                      </optgroup>
                    ))}
                  </select>

                  <div className="mt-4">
                    <div className="relative">
                      <div
                        className="pointer-events-none absolute -top-1 h-3 w-px bg-white/30"
                        style={{ left: `${defaultPosition}%` }}
                        title={t('auto_7d5d6016').split('{p}').join(String(defaultValue.toFixed(2)))}
                      />
                      <input
                        type="range"
                        aria-label={t('auto_61818f51').split('{label}').join(String(semantics.label))}
                        min={min}
                        max={max}
                        step={0.01}
                        value={param.value}
                        onChange={event => {
                          updateDraftParam(index, { value: Number(event.target.value) });
                          setFocusedParamId(param.id);
                          setShowTargetPreview(true);
                        }}
                        className="relative z-10 h-1 w-full accent-emerald-400"
                      />
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-[9px]">
                      <span className="text-white/38">{semantics.negativeLabel} · {min.toFixed(2)}</span>
                      <span className="text-white/38">{semantics.positiveLabel} · {max.toFixed(2)}</span>
                    </div>
                    <div className="mt-2 flex items-center justify-between">
                      <span className="text-[10px] tabular-nums text-emerald-100/75">{tx('目标 {p}', { p: param.value.toFixed(2) })}<span className="ml-2 text-white/28">{tx('默认 {p}', { p: defaultValue.toFixed(2) })}</span>
                      </span>
                      <button
                        onClick={() => {
                          updateDraftParam(index, { value: defaultValue });
                          setFocusedParamId(param.id);
                          setShowTargetPreview(true);
                        }}
                        className="text-[9px] text-white/38 active:text-white/70"
                      >{t('auto_5347ba6e')}</button>
                    </div>
                  </div>
                </section>
              );
            })}

            {!!customDraft.params.length && (
              <button
                onClick={addDraftParam}
                disabled={!modelParameters.length}
                className="my-4 flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-white/12 py-2.5 text-[10px] text-white/45 disabled:opacity-35"
              >
                <Plus size={11} weight="bold" />{' '}{t('auto_bff2b41c')}</button>
            )}
          </div>

          {parameterSaveError && <p role="alert" className="px-4 text-xs text-rose-200">{parameterSaveError}</p>}
          <div className="flex shrink-0 gap-2 border-t border-white/10 bg-black/25 px-4 pt-3" style={{ paddingBottom: 'max(1rem, var(--safe-bottom))' }}>
            <button
              onClick={() => void cancelDraft()} disabled={savingParameter}
              className="rounded-2xl border border-white/10 px-5 py-3 text-sm text-white/55 transition active:scale-[0.98]"
            >{t('cancel')}</button>
            <button
              onClick={() => void saveCustomDraft()}
              disabled={savingParameter || !customDraft.params.length}
              className="flex-1 rounded-2xl py-3 text-sm font-semibold text-white transition active:scale-[0.98] disabled:opacity-35"
              style={{ background: `linear-gradient(90deg, ${accentColor}aa, ${accentColor})` }}
            >
              {savingParameter ? t('auto_9ca32f98') : t('auto_1d53b4a2')}
            </button>
          </div>
        </fieldset>
        )}
      </section>
      )}
      </div>
      {!calibratingTouch && !author.draft && <div className="live2d-settings-footer shrink-0 border-t border-white/10 bg-black/30">
        <button
          disabled={saveDisabled}
          onClick={saveAndClose}
          className="flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-sm font-semibold text-white active:scale-[0.98] disabled:opacity-40"
          style={{ background: `linear-gradient(90deg, ${accentColor}aa, ${accentColor})`, boxShadow: `0 0 20px ${accentColor}44` }}
        >
          <Check size={16} weight="bold" /> {saveLabel}
        </button>
      </div>}
      {confirmDialog}
    </div>
    </div>
  );
};

export default Live2DActionSettings;
