import React, { useEffect, useId, useRef, useState } from 'react';
import { ArrowLeft, Play, Robot, SlidersHorizontal } from '@phosphor-icons/react';
import type { APIConfig, AuthoredLive2DMotion } from '../../types';
import type { Live2DParameterInfo } from './Live2DAvatarCanvas';
import { inferLive2DActionTags, type Live2DAction } from '../../utils/live2dModelStore';
import { generateLive2DMotion, Live2DMotionClarification } from '../../utils/live2dMotionAuthoring';
import { trackEvent } from '../../utils/analytics';
import { useLanguage } from '../../context/LanguageContext';

interface MotionDraft {
  id: string;
  text: string;
  action?: Live2DAction;
  previousVersion?: { action: Live2DAction; changed: boolean };
  clarification?: { original: string; question: string; answers: string[] };
  changed: boolean;
}
type Mode = '新建' | '修订';

export function authoredMotionDuration(action: Live2DAction) {
  const seconds = action.authoredMotion?.Meta?.Duration;
  return typeof seconds === 'number' && Number.isFinite(seconds) ? Number(seconds.toFixed(2)) + ' 秒' : '';
}

export function useLive2DMotionAuthor(
  assetId: string, characterId: string, characterName: string, apiConfig: APIConfig,
  parameters: Live2DParameterInfo[], play: (id: string) => void,
) {
  const [draft, setDraft] = useState<MotionDraft | null>(null);
  const [busy, setBusy] = useState(false), [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState('');
  const session = useRef(0), savingRef = useRef(false);
  const active = useRef<{ controller: AbortController; mode: Mode } | null>(null);

  function stopRequest() {
    const request = active.current;
    if (!request) return;
    active.current = null;
    request.controller.abort();
    trackEvent('生成 Live2D AI 动作', { 方式: request.mode, 结果: '取消' });
  }
  useEffect(() => {
    // Production editors are keyed by character/model; also invalidate any response across a prop change.
    setDraft(null); setBusy(false); setSaving(false); setProblem('');
    return () => { session.current++; savingRef.current = false; stopRequest(); };
  }, [assetId, characterId]);

  function open(action?: Live2DAction) {
    session.current++;
    setProblem('');
    setDraft({ id: action?.id || 'custom-motion-' + (globalThis.crypto?.randomUUID?.() ?? (Date.now().toString(36) + Math.random().toString(36).slice(2))), text: '', action, changed: false });
    trackEvent('打开 Live2D AI 动作编辑器');
  }
  function close() {
    stopRequest();
    session.current++;
    setDraft(null); setBusy(false); setProblem('');
  }
  function cancel() {
    stopRequest(); setBusy(false);
  }
  function changeText(text: string) {
    setDraft(current => current && { ...current, text });
  }
  async function generate() {
    if (!draft?.text.trim() || active.current || savingRef.current || !parameters.length) return;
    const previous = draft.action?.authoredMotion ? { name: draft.action.name, motion: draft.action.authoredMotion } : undefined;
    const followUp = draft.clarification;
    const mode: Mode = previous ? '修订' : '新建';
    const controller = new AbortController();
    active.current = { controller, mode }; setBusy(true); setProblem('');
    try {
      const { name, motion } = await generateLive2DMotion({ request: draft.text.trim(), previous,
        ...(followUp && { clarification: { request: [followUp.original, ...followUp.answers].join('\n'), question: followUp.question } }),
        parameters, apiConfig, character: { id: characterId, name: characterName }, signal: controller.signal });
      if (active.current?.controller !== controller) return;
      const action: Live2DAction = { ...draft.action, id: draft.id, kind: 'motion', source: 'custom',
        file: '', permission: draft.action?.permission || 'manual', name, tags: inferLive2DActionTags(name),
        authoredMotion: motion, parameterIds: motion.Curves.map(curve => curve.Id) };
      setDraft({ id: draft.id, action, text: '', changed: true,
        previousVersion: draft.action ? { action: draft.action, changed: draft.changed } : undefined });
      play(action.id);
      trackEvent('生成 Live2D AI 动作', { 方式: mode, 结果: '成功' });
    } catch (error) {
      if (active.current?.controller !== controller) return;
      if (error instanceof Live2DMotionClarification) {
        const original = followUp?.original || draft.text.trim();
        const answers = followUp ? [...followUp.answers, followUp.question.slice(0, 200) + ' → ' + draft.text.trim().slice(0, 200)].slice(-2) : [];
        // Preserve the original request and as many recent answers as fit the service's text limit.
        while (answers.length && [original, ...answers].join('\n').length > 4000) answers.shift();
        setDraft({ ...draft, text: '', clarification: { original, question: error.message, answers } });
        trackEvent('生成 Live2D AI 动作', { 方式: mode, 结果: '待补充' });
        return;
      }
      setProblem(error instanceof Error ? error.message : '生成失败，可以修改描述后重试。');
      trackEvent('生成 Live2D AI 动作', { 方式: mode, 结果: '失败' });
    } finally {
      if (active.current?.controller === controller) { active.current = null; setBusy(false); }
    }
  }
  function restore() {
    if (!draft?.previousVersion || busy || saving) return;
    setDraft({ ...draft, ...draft.previousVersion, previousVersion: undefined });
    setProblem(''); play(draft.id);
  }
  function applyTuning(motion: AuthoredLive2DMotion) {
    if (!draft?.action || busy || saving) return;
    const action = { ...draft.action, authoredMotion: motion, parameterIds: motion.Curves.map(curve => curve.Id) };
    setDraft({ ...draft, action, changed: true, previousVersion: { action: draft.action, changed: draft.changed } });
    setProblem(''); play(action.id);
  }
  async function save(persist: (action: Live2DAction) => void | Promise<unknown>, confirmVersion: () => Promise<boolean>, onCommitted: (action: Live2DAction) => void) {
    if (!draft?.action || !draft.changed || active.current || savingRef.current) return;
    const ticket = session.current;
    savingRef.current = true; setSaving(true);
    try {
      if ((draft.text.trim() || draft.clarification) && !await confirmVersion()) return;
      if (ticket !== session.current) return;
      await persist(draft.action);
      trackEvent('保存 Live2D AI 动作');
      if (ticket === session.current) { onCommitted(draft.action); setDraft(null); setProblem(''); }
    } catch (error) {
      if (ticket === session.current) setProblem(error instanceof Error ? error.message : '保存失败，当前动作仍可试播。');
    } finally {
      if (ticket === session.current) { savingRef.current = false; setSaving(false); }
    }
  }
  return { draft, busy, saving, problem, open, close, cancel, changeText, generate, restore, applyTuning, save,
    dirty: Boolean(draft && (draft.changed || draft.text.trim() || draft.clarification)), replay: () => { if (draft?.action) play(draft.action.id); } };
}

export function Live2DMotionAuthorPanel({ author, ready, loading, canPlay, back, save, tune, tuningError, tuningButtonRef }: {
  author: ReturnType<typeof useLive2DMotionAuthor>; ready: boolean; loading: boolean; canPlay: boolean; back: () => void; save: () => void;
  tune: () => void; tuningError: string; tuningButtonRef: React.Ref<HTMLButtonElement>;
}) {
  const { t } = useLanguage();
  const { draft, busy, saving, problem } = author;
  const fieldLabel = useId();
  if (!draft) return null;
  const hasVersion = Boolean(draft.action);
  const duration = draft.action && authoredMotionDuration(draft.action);
  return <section className="live2d-author" aria-label={t('auto_a9130cb7')}>
    <div className="live2d-author__heading">
      <button type="button" onClick={back} disabled={saving} aria-label={t('auto_561b15dc')}><ArrowLeft size={17} aria-hidden /></button>
      <h3>{t('auto_095614f4')}</h3>
    </div>
    <div className="live2d-author__body">
      {draft.action && <div className="live2d-author__version">
        <div><strong>{draft.action.name}</strong>
          {duration && <small>{duration}{draft.action.authoredMotion?.Meta?.Loop ? t('auto_78170fc1') : ''}</small>}
        </div>
        <div className="live2d-author__version-tools">
          <button type="button" onClick={author.replay} disabled={!canPlay || saving} aria-label={t('auto_43662c88')}><Play size={13} weight="fill" aria-hidden />{t('auto_67597dbc')}</button>
          <button type="button" onClick={tune} disabled={!ready || saving || busy} ref={tuningButtonRef}><SlidersHorizontal size={14} aria-hidden />{t('auto_c6e75dc7')}</button>
        </div>
      </div>}
      {draft.clarification && <div className="live2d-author__question">
        <p role="status">{draft.clarification.question}</p>
        <details><summary>{t('auto_59abf8ea')}</summary><p>{draft.clarification.original}</p></details>
      </div>}
      <label className="live2d-author__field">
        <span id={fieldLabel}>{draft.clarification ? t('auto_ee71941a') : hasVersion ? t('auto_25a0ef13') : t('auto_549c390d')}</span>
        <textarea aria-labelledby={fieldLabel} value={draft.text} rows={2} disabled={busy || saving}
          placeholder={draft.clarification ? t('auto_68d73299') : hasVersion ? t('auto_bfaf929e') : t('auto_41aef72d')}
          onChange={event => author.changeText(event.target.value)} />
      </label>
      {(problem || tuningError) && <p role="alert">{problem || tuningError}</p>}
      {!ready && <p role="status">{loading ? t('auto_d9cdd985') : t('auto_13561c52')}</p>}
      {busy && <p role="status">{hasVersion ? t('auto_2c3b7f84') : t('auto_a52a0812')}</p>}
      <div className="live2d-author__actions">
        {busy ? <button type="button" onClick={author.cancel}>{t('auto_4268b9f8')}</button> :
          <button type="button" className="live2d-author__generate" onClick={() => void author.generate()}
            disabled={saving || !ready || !draft.text.trim()}><Robot size={15} aria-hidden />{draft.clarification ? t('auto_632fa36f') : hasVersion ? t('auto_6b50cf2a') : t('auto_85b9ffdb')}</button>}
        {hasVersion && <button type="button" className="live2d-author__save" disabled={!draft.changed || busy || saving} onClick={save}>
          {saving ? t('auto_9ca32f98') : t('auto_633b3a7a')}
        </button>}
      </div>
      {draft.previousVersion && <button type="button" className="live2d-author__restore" disabled={busy || saving} onClick={author.restore}>{t('auto_414a8d5c')}</button>}
    </div>
  </section>;
}
