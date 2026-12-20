import React, { useEffect, useRef, useState } from 'react';
import SettingsDetailPage from './SettingsDetailPage';
import Modal from '../os/Modal';
import { useLocalBackHandler } from '../../hooks/useLocalBackHandler';
import ConfirmDialog from '../os/ConfirmDialog';
import Checkbox from '../os/Checkbox';
import { AmsgIcon } from './AmsgArtwork';
import type { CharacterProfile } from '../../types';
import { ActiveMsgClient } from '../../utils/activeMsgClient';
import { ActiveMsgStore } from '../../utils/activeMsgStore';
import {
  CloudDataError, CLOUD_RESOURCE_LABELS, cloudResourceIdentity, describeCloudOperation, mergeCloudResourcePage, readCloudPageSummary,
  type CloudDataSession, type CloudResource, type CloudResourceType, type CloudDataGap,
  type CloudDataSummary, type CloudCleanupPlan, type CloudCleanupOperation, type CloudOwner, type CloudOwnerState,
} from '../../utils/amsgCloudData';
import { collectCloudInventory, formatCloudSize, type CloudInventory } from '../../utils/amsgCloudInventory';
import { pendingCloudRetirements, retireCloudCharacter } from '../../utils/amsgCloudRetirement';
import { readDetachedWorkers } from '../../utils/amsgDetachedWorkers';
import { AMSG_GLOBAL_CONFIG_EVENT, isAmsg2GloballyEnabled } from '../../utils/amsgGlobalGate';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  characters: CharacterProfile[];
  addToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

const buttonClass = 'rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 disabled:opacity-40';
const errorText = (error: unknown) => error instanceof Error ? error.message : String(error);
const ownerKey = (owner: CloudOwner) => JSON.stringify([owner.type, owner.id]);
const RESOURCE_STATUS_LABELS: Record<string, string> = { pending: '待处理', running: '处理中', processing: '处理中', completed: '已完成', failed: '失败', acked: '已接收', delivered: '已送达', registered: '已登记', unreadable: '内容无法读取', 'orphan-chunks': '未清理完的缓存碎片' };
const resourceStatus = (status: string) => RESOURCE_STATUS_LABELS[status] ?? status;
const localDate = (time: number | null) => time == null ? '更新时间未知' : new Date(time).toLocaleString();

const Gaps: React.FC<{ gaps: CloudDataGap[] }> = ({ gaps }) => gaps.length ? (
  <div className="space-y-1 rounded-xl bg-amber-50 p-3 text-xs leading-relaxed text-amber-800" role="status">
    <p className="font-semibold">{tx('部分数据尚未查清，不能据此判断云端已空')}</p>
    {gaps.map((gap, index) => <p key={`${gap.source}:${gap.code}:${index}`}>{gap.message}</p>)}
  </div>
) : null;

/** 以服务端资源为清单；本地角色只补充身份提示。清理状态留在服务端，不随关页丢失。 */
const AmsgCloudDataModal: React.FC<Props> = ({ isOpen, onClose, characters, addToast }) => {
  const { t } = useLanguage();
  const [knownCharacters, setKnownCharacters] = useState(characters);
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    void import('../../utils/userSpaceCloudSettings').then(module => module.allSpaceCharacters()).then(all => {
      if (!cancelled) setKnownCharacters(all);
    }).catch(() => { /* Cloud identities remain available if local storage cannot be read. */ });
    return () => { cancelled = true; };
  }, [isOpen, characters]);
  const [session, setSession] = useState<CloudDataSession | null>(null);
  const [resources, setResources] = useState<CloudResource[]>([]);
  const [summary, setSummary] = useState<CloudDataSummary | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [gaps, setGaps] = useState<CloudDataGap[]>([]);
  const [complete, setComplete] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [filter, setFilter] = useState<CloudResourceType | ''>('');
  const [selectedOwner, setSelectedOwner] = useState<CloudOwner | null>(null);
  const [knownOwners, setKnownOwners] = useState<CloudOwnerState[]>([]);
  const [ownerState, setOwnerState] = useState<CloudOwnerState | null>(null);
  const [operations, setOperations] = useState<CloudCleanupOperation[]>([]);
  const [plan, setPlan] = useState<CloudCleanupPlan | null>(null);
  const [restore, setRestore] = useState<CloudOwner | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [unsupported, setUnsupported] = useState(false);
  const [legacy, setLegacy] = useState<CloudInventory | null>(null);
  const [operationError, setOperationError] = useState('');
  const [pendingRetirements, setPendingRetirements] = useState<Array<{ id: string; name: string }>>([]);
  const [lookupId, setLookupId] = useState('');
  const [detached, setDetached] = useState<string[]>([]);
  const [globallyPaused, setGloballyPaused] = useState(false);
  const [pausedWorkerUrl, setPausedWorkerUrl] = useState('');
  const epoch = useRef(0);
  const executing = useRef(false);
  const requestId = useRef('');

  const loadResources = async (current: CloudDataSession, options: { type?: CloudResourceType; owner?: CloudOwner; cursor?: string }, requestEpoch: number, includeSummary = false) => {
    const page = await current.listResources({ ...options, limit: 50 });
    if (epoch.current !== requestEpoch) return;
    setResources(previous => options.cursor ? mergeCloudResourcePage(previous, page.resources) : page.resources);
    setCursor(page.nextCursor);
    setComplete(page.complete);
    setGaps(previous => options.cursor ? [...previous, ...page.gaps] : page.gaps);
    if (includeSummary) {
      try {
        const pageSummary = await readCloudPageSummary(current, page);
        if (epoch.current === requestEpoch) setSummary(pageSummary);
      } catch (failure) {
        if (epoch.current === requestEpoch) setGaps(previous => [...previous, { source: 'summary', code: 'READ_FAILED', message: errorText(failure) }]);
      }
    }
  };

  const open = async () => {
    const requestEpoch = ++epoch.current;
    setBusy(true); setComplete(false); setGaps([]); setPendingRetirements([]); setError(''); setUnsupported(false); setLegacy(null); setSession(null);
    setResources([]); setSelected(new Set()); setFilter(''); setSelectedOwner(null); setOwnerState(null); setKnownOwners([]);
    setSummary(null); setOperations([]); setOperationError(''); setPlan(null); setRestore(null); setCursor(null);
    setGloballyPaused(false); setPausedWorkerUrl('');
    try {
      const globalConfig = await ActiveMsgStore.getGlobalConfig();
      if (epoch.current !== requestEpoch) return;
      if (globalConfig.workerUrl?.trim() && globalConfig.userId) {
        try {
          setPendingRetirements(pendingCloudRetirements({ workerUrl: globalConfig.workerUrl, userId: globalConfig.userId }));
        } catch {
          setError(t('auto_06df13ea'));
        }
      }
      if (!isAmsg2GloballyEnabled(globalConfig)) {
        setGloballyPaused(true);
        setPausedWorkerUrl(globalConfig.workerUrl?.trim() || '');
        return;
      }
      const current = await ActiveMsgClient.openCloudDataSession();
      if (epoch.current !== requestEpoch) return;
      setSession(current);
      try { setPendingRetirements(pendingCloudRetirements(current)); }
      catch { setError(t('auto_06df13ea')); }
      const results = await Promise.allSettled([
        loadResources(current, {}, requestEpoch, true), current.listOperations(), current.listOwners(),
      ]);
      if (epoch.current !== requestEpoch) return;
      if (results[0].status === 'rejected') setError(errorText(results[0].reason));
      if (results[1].status === 'fulfilled') {
        setOperations(results[1].value.operations);
        if (!results[1].value.complete) setOperationError('最近清理记录未能完整读取，请刷新记录重试。');
      } else setOperationError(errorText(results[1].reason));
      if (results[2].status === 'fulfilled') {
        const directory = results[2].value; setKnownOwners(directory.owners);
        if (!directory.complete || directory.gaps.length) setGaps(previous => [...previous, { source: 'owners', code: 'INCOMPLETE', message: tx('角色目录尚未完整读取，已停用角色可能暂未列出。') }, ...directory.gaps]);
      } else { const message = errorText(results[2].reason); setGaps(previous => [...previous, { source: 'owners', code: 'READ_FAILED', message }]); }
    } catch (failure) {
      if (epoch.current !== requestEpoch) return;
      setUnsupported(failure instanceof CloudDataError && failure.code === 'CLOUD_DATA_UNSUPPORTED');
      setError(errorText(failure));
    } finally { if (epoch.current === requestEpoch) setBusy(false); }
  };

  useEffect(() => {
    if (isOpen) {
      setDetached(readDetachedWorkers().map(row => row.url));
      void open();
      const onGlobalCfg = () => { void open(); };
      window.addEventListener(AMSG_GLOBAL_CONFIG_EVENT, onGlobalCfg);
      return () => {
        epoch.current += 1;
        window.removeEventListener(AMSG_GLOBAL_CONFIG_EVENT, onGlobalCfg);
      };
    }
    return () => { epoch.current += 1; };
  }, [isOpen]);

  // 只轮询未结束操作的轻量记录；不会按时扫描整个数据库。
  const pendingIds = operations.filter(operation => operation.status === 'pending' || operation.status === 'running').map(operation => operation.id).join('|');
  useEffect(() => {
    if (!isOpen || !session || !pendingIds) return;
    let cancelled = false;
    let polling = false;
    const timer = setInterval(async () => {
      if (polling) return;
      polling = true;
      try {
        const updates = await Promise.allSettled(pendingIds.split('|').map(id => session.getOperation(id)));
        if (cancelled) return;
        const successful = updates.flatMap(result => result.status === 'fulfilled' ? [result.value] : []);
        setOperations(previous => previous.map(operation => successful.find(update => update.id === operation.id) ?? operation));
        if (updates.some(result => result.status === 'rejected')) setOperationError('暂时读不到部分清理进度，云端操作不会因此取消。');
        else setOperationError('');
      } finally { polling = false; }
    }, 4000);
    return () => { cancelled = true; clearInterval(timer); };
  }, [isOpen, session, pendingIds]);

  const refresh = async (nextFilter = filter, nextOwner = selectedOwner, nextCursor?: string) => {
    if (!session || busy) return;
    const requestEpoch = ++epoch.current;
    setBusy(true); setError('');
    if (!nextCursor) { setResources([]); setCursor(null); setSelected(new Set()); }
    setFilter(nextFilter); setSelectedOwner(nextOwner); setOwnerState(null);
    try {
      await loadResources(session, { ...(nextFilter ? { type: nextFilter } : {}), ...(nextOwner ? { owner: nextOwner } : {}), ...(nextCursor ? { cursor: nextCursor } : {}) }, requestEpoch, !nextCursor);
      if (nextOwner) {
        const state = await session.getOwner(nextOwner);
        if (epoch.current === requestEpoch) setOwnerState(state);
      } else setOwnerState(null);
    } catch (failure) { if (epoch.current === requestEpoch) setError(errorText(failure)); }
    finally { if (epoch.current === requestEpoch) setBusy(false); }
  };

  const preview = async (owner?: CloudOwner) => {
    if (!session || executing.current) return;
    executing.current = true; setBusy(true); setError('');
    try {
      const next = await session.prepare(owner ? { mode: 'retire-owner', owner } : { mode: 'purge', resourceIds: [...selected] });
      requestId.current = crypto.randomUUID();
      setPlan(next);
    } catch (failure) { setError(errorText(failure)); }
    finally { executing.current = false; setBusy(false); }
  };

  const execute = async () => {
    if (!session || !plan || executing.current) return;
    executing.current = true; setBusy(true); setError('');
    try {
      const operation = await session.start(plan, requestId.current);
      setOperations(previous => [operation, ...previous.filter(row => row.id !== operation.id)]);
      setPlan(null); setSelected(new Set());
      addToast(operation.status === 'failed' ? t('auto_576319c2') : describeCloudOperation(operation).complete ? t('auto_20f5617f') : t('auto_9a321c77'), operation.status === 'failed' ? 'error' : 'info');
    } catch (failure) { setError(errorText(failure)); }
    finally { executing.current = false; setBusy(false); }
  };

  const restoreOwner = async () => {
    if (!session || !restore || executing.current) return;
    executing.current = true; setBusy(true);
    try {
      await session.restoreOwner(restore);
      setRestore(null);
      addToast(t('auto_83a13953'), 'success');
      await open();
    } catch (failure) { setRestore(null); setError(errorText(failure)); }
    finally { executing.current = false; setBusy(false); }
  };

  const retryRetirement = async (character: { id: string; name: string }) => {
    if (busy || executing.current) return;
    executing.current = true; setBusy(true);
    try {
      const result = await retireCloudCharacter(character, session ?? undefined);
      if (result.status === 'failed') { setError(result.detail); return; }
      if (result.status !== 'accepted') { setError(t('auto_dffb32ac')); return; }
      addToast(result.completed ? t('auto_b9b0dd02') : t('auto_d5b34459'), 'info');
      await open();
    } finally { executing.current = false; setBusy(false); }
  };

  const readLegacy = async () => {
    setBusy(true);
    try { setLegacy(await collectCloudInventory(characters)); }
    catch (failure) { setError(errorText(failure)); }
    finally { setBusy(false); }
  };

  const refreshOperations = async () => {
    if (!session) return;
    try {
      const result = await session.listOperations(); setOperations(result.operations);
      setOperationError(result.complete ? '' : '清理记录尚未完整读取。');
    } catch (failure) { setOperationError(errorText(failure)); }
  };

  const owners = [...new Map([
    ...knownOwners.filter(state => state.owner.type === 'character').map(state => state.owner),
    ...resources.flatMap(row => row.owner?.type === 'character' ? [row.owner] : []),
    ...operations.flatMap(row => row.owner?.type === 'character' ? [row.owner] : []),
    ...(selectedOwner ? [selectedOwner] : []),
  ].map(owner => [ownerKey(owner), owner])).values()];
  const close = () => { if (!executing.current) onClose(); };
  useLocalBackHandler(() => { if (!busy) { setPlan(null); setRestore(null); setError(''); } return true; }, 60, isOpen && Boolean(plan || restore));
  const allGaps = [...gaps, ...(summary?.gaps ?? []), ...(summary && !summary.complete && !summary.gaps.length ? [{ source: 'summary', code: 'INCOMPLETE', message: tx('云端汇总尚未确认完整。') }] : [])];

  return <>
    <SettingsDetailPage isOpen={isOpen} hidden={Boolean(plan || restore)} title={t('auto_76eb0f0a')} onClose={close} footer={session ? (
      // 左上返回就是关闭，底部只留「预览清理」，一个面板只留一个出口
      <button type="button" disabled={busy || !selected.size} onClick={() => void preview()} className="flex-1 rounded-xl bg-rose-600 px-3 py-2.5 text-xs font-bold text-white disabled:opacity-40">{tx('预览清理 ({size})', { size: selected.size })}</button>
    ) : undefined}>
      <div className="space-y-4 text-xs leading-relaxed">
        <p className="text-slate-600">{t('auto_3df06d14')}</p>
        {session && <p className="break-all border-l-2 border-primary/30 pl-3 text-slate-500">{tx('当前连接：{workerUrl}', { workerUrl: session.workerUrl })}</p>}
        {globallyPaused && (
          <div role="status" className="space-y-1.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-800">
            <p className="font-semibold">{t('auto_56c851c4')}</p>
            <p>{t('auto_aceb730e')}</p>
            {pausedWorkerUrl ? <p className="break-all text-[11px] text-amber-700/80">{tx('已保存连接：{pausedWorkerUrl}', { pausedWorkerUrl })}</p> : null}
          </div>
        )}
        {globallyPaused && !!pendingRetirements.length && (
          <div className="space-y-2 rounded-xl bg-amber-50 p-3 text-amber-800">
            <p className="font-semibold">{t('auto_d137aa6b')}</p>
            <p>{t('auto_99e3f592')}</p>
            {pendingRetirements.map(character => (
              <div key={character.id} className="flex items-center justify-between gap-2">
                <span className="min-w-0 break-all">{character.name}（{character.id}）</span>
                <button type="button" disabled className={`${buttonClass} shrink-0`}>{t('auto_249b255c')}</button>
              </div>
            ))}
          </div>
        )}
        {error && <div role="alert" className="rounded-xl bg-rose-50 p-3 text-rose-700">{error}<button type="button" className={`${buttonClass} mt-2 block bg-white`} disabled={busy} onClick={() => void open()}>{t('auto_bac95e1e')}</button></div>}
        {busy && <p role="status" className="text-slate-500">{t('auto_2858ad04')}</p>}
        {unsupported && <div className="space-y-2"><p className="text-amber-800">{t('auto_e352c4b2')}</p><button type="button" className={buttonClass} disabled={busy} onClick={() => void readLegacy()}>{t('auto_c891f4ee')}</button></div>}
        {legacy && <div className="divide-y divide-slate-100">{[...legacy.live, ...legacy.orphans].map(row => <div key={row.charId} className="py-2"><p>{row.local?.name ?? t('auto_15d00653')}</p><p className="break-all text-slate-400">{row.charId}</p><p>{tx('{taskCount} 个任务，{length} 项凭据', { taskCount: row.taskCount, length: row.credPurposes.length })}</p></div>)}{legacy.gaps.map(gap => <p key={gap.kind} className="py-2 text-amber-700">{gap.message}</p>)}{legacy.globals.map(row => <p key={row.namespace} className="break-all py-2">{row.namespace}：{formatCloudSize(row.usage.byteSize)}</p>)}</div>}
        {session && <>
          {summary && <div className="flex flex-wrap gap-x-4 gap-y-1 border-y border-slate-100 py-3 text-slate-600">{summary.counts.map(row => <span key={row.type}>{CLOUD_RESOURCE_LABELS[row.type]} <b>{row.count}</b></span>)}</div>}
          <Gaps gaps={allGaps} />
          {!!pendingRetirements.length && <div className="space-y-2 rounded-xl bg-amber-50 p-3 text-amber-800"><p className="font-semibold">{t('auto_e84e2db9')}</p><p>{t('auto_98c5e776')}</p>{pendingRetirements.map(character => <div key={character.id} className="flex items-center justify-between gap-2"><span className="min-w-0 break-all">{character.name}（{character.id}）</span><button type="button" disabled={busy} className={`${buttonClass} shrink-0`} onClick={() => void retryRetirement(character)}>{t('auto_a3167d81')}</button></div>)}</div>}
          <div className="grid grid-cols-2 gap-2">
            <select aria-label={t('auto_39ae5796')} value={filter} disabled={busy} onChange={event => void refresh(event.target.value as CloudResourceType | '')} className="min-w-0 rounded-xl border border-slate-200 bg-white p-2 text-slate-700"><option value="">{t('auto_0cfe9315')}</option>{Object.entries(CLOUD_RESOURCE_LABELS).map(([type, label]) => <option key={type} value={type}>{label}</option>)}</select>
            <select aria-label={t('auto_b30b6e5b')} value={selectedOwner ? ownerKey(selectedOwner) : ''} disabled={busy} onChange={event => void refresh(filter, owners.find(owner => ownerKey(owner) === event.target.value) ?? null)} className="min-w-0 rounded-xl border border-slate-200 bg-white p-2 text-slate-700"><option value="">{t('auto_75ff5bcb')}</option>{owners.map(owner => <option key={ownerKey(owner)} value={ownerKey(owner)}>{owner.label ?? owner.id}</option>)}</select>
          </div>
          <details className="amsg-details text-slate-500"><summary>{t('auto_e8ecf385')}<AmsgIcon name="chevron" className="amsg-details-chevron" /></summary><div className="mt-2 flex gap-2"><input aria-label={t('auto_7d830c09')} value={lookupId} onChange={event => setLookupId(event.target.value)} placeholder={t('auto_2b468686')} className="min-w-0 flex-1 rounded-xl border border-slate-200 p-2" /><button type="button" disabled={busy || !lookupId.trim()} className={buttonClass} onClick={() => void refresh('', { type: 'character', id: lookupId.trim() })}>{t('auto_711363c4')}</button></div></details>
          {selectedOwner && <div className="space-y-2 border-l-2 border-rose-200 pl-3"><p className="break-all text-slate-600">{selectedOwner.label ?? t('auto_702e1c50')}：{selectedOwner.id}</p>{ownerState?.retired ? <p className="text-rose-700">{t('auto_ec206217')}</p> : null}<div className="flex flex-wrap gap-2"><button type="button" disabled={busy} className={`${buttonClass} text-rose-700`} onClick={() => void preview(selectedOwner)}>{t('auto_384719e8')}</button>{ownerState?.complete && <button type="button" disabled={busy} className={buttonClass} onClick={() => setRestore(selectedOwner)}>{ownerState.retired ? t('auto_f5319cd7') : t('auto_06cca90c')}</button>}</div></div>}
          <div className="flex items-center justify-between gap-2 text-slate-500"><span>{tx('已加载 {length} 项', { length: resources.length })}{cursor ? t('auto_693c22a6') : complete ? '' : t('auto_b3b92ad9')}</span><button type="button" className={buttonClass} disabled={busy} onClick={() => void refresh()}>{t('auto_1af18d00')}</button></div>
          {resources.length > 0 && <div className="flex gap-3"><button type="button" className="text-primary" disabled={busy} onClick={() => setSelected(new Set(resources.map(row => row.id)))}>{t('auto_a2517eee')}</button><button type="button" className="text-slate-500" disabled={busy} onClick={() => setSelected(new Set())}>{t('auto_f02e9439')}</button></div>}
          <div className="divide-y divide-slate-100">
            {resources.map(row => {
              const identity = cloudResourceIdentity(row, knownCharacters);
              return <Checkbox key={row.id} checked={selected.has(row.id)} disabled={busy} onChange={() => setSelected(previous => { const next = new Set(previous); if (next.has(row.id)) next.delete(row.id); else next.add(row.id); return next; })} className="w-full gap-3 py-3" label={
                <span className="block min-w-0"><span className="block break-words font-semibold text-slate-800">{identity.name}</span><span className="block break-all text-[10px] text-slate-500">{identity.detail}{row.owner?.type === 'character' ? identity.local ? t('auto_ea72e2eb') : t('auto_e353265d') : ''}</span><span className="mt-1 block break-all text-slate-600">{CLOUD_RESOURCE_LABELS[row.type]}：{row.label}</span><span className="block text-[10px] text-slate-400">{row.byteSize == null ? t('auto_4f6367e8') : formatCloudSize(row.byteSize)} · {localDate(row.updatedAt)}{row.status ? ` · ${resourceStatus(row.status)}` : ''}</span></span>
              } />;
            })}
          </div>
          {!busy && resources.length === 0 && <p className="py-4 text-center text-slate-400">{complete && !allGaps.length ? t('auto_6538db6e') : t('auto_ffb825f1')}</p>}
          {cursor && <button type="button" className={`${buttonClass} w-full`} disabled={busy} onClick={() => void refresh(filter, selectedOwner, cursor)}>{t('auto_4a467776')}</button>}
          <section className="space-y-2 border-t border-slate-200 pt-4"><div className="flex items-center justify-between"><h4 className="font-bold text-slate-700">{t('auto_199b317a')}</h4><button type="button" className={buttonClass} onClick={() => void refreshOperations()}>{t('auto_7b0ae4c9')}</button></div><p className="text-slate-500">{t('auto_dc9349b4')}</p>{operationError && <p role="alert" className="text-amber-700">{operationError}</p>}
            {operations.map(operation => {
              const result = describeCloudOperation(operation);
              return <div key={operation.id} className="space-y-1 border-b border-slate-100 py-3"><p className={result.complete ? 'font-semibold text-emerald-700' : 'font-semibold text-slate-700'}>{result.label}{operation.owner ? ` · ${operation.owner.label ?? operation.owner.id}` : ''}</p><p className="text-slate-500">{tx('已删 {deleted}，剩余 {remaining}，失败 {failed}', { deleted: result.deleted, remaining: result.remaining, failed: result.failed })}</p>{operation.counts.map(row => <p key={row.type} className="text-[10px] text-slate-500">{tx('{p}：已删 {deleted} / 剩余 {remaining} / 失败 {failed}', { p: CLOUD_RESOURCE_LABELS[row.type], deleted: row.deleted, remaining: row.remaining, failed: row.failed })}</p>)}{operation.errors.map((item, index) => <p key={index} className="break-words text-rose-700">{item.message}</p>)}<p className="break-all text-[10px] text-slate-400">{operation.id}</p>{operation.owner?.type === 'character' && <button type="button" className="text-primary" disabled={busy} onClick={() => void refresh('', operation.owner)}>{t('auto_0af061c1')}</button>}</div>;
            })}
            {!operations.length && !operationError && <p className="text-slate-400">{t('auto_e8662e82')}</p>}
          </section>
        </>}
        {!!detached.length && <details className="amsg-details border-t border-slate-100 pt-3 text-slate-500"><summary>{t('auto_63eabc62')}<AmsgIcon name="chevron" className="amsg-details-chevron" /></summary><p className="py-2">{t('auto_4612a97e')}</p>{detached.map(url => <p key={url} className="break-all">{url}</p>)}</details>}
      </div>
    </SettingsDetailPage>
    <Modal isOpen={isOpen && !!plan} title={plan?.mode === 'retire-owner' ? t('auto_5c6718c9') : t('auto_a40a87e2')} onClose={() => { if (!busy) { setPlan(null); setError(''); } }} footer={<div className="flex w-full gap-2"><button type="button" disabled={busy} onClick={() => { setPlan(null); setError(''); }} className={`${buttonClass} flex-1`}>{t('back')}</button><button type="button" disabled={busy || !plan?.complete || !!plan.gaps.length} onClick={() => void execute()} className="flex-1 rounded-xl bg-rose-600 px-3 py-2.5 text-xs font-bold text-white disabled:opacity-40">{busy ? t('auto_10b2dbd5') : plan?.mode === 'retire-owner' ? t('auto_d7b512a2') : t('auto_907c3945')}</button></div>}>
      {plan && <div className="space-y-3 text-xs leading-relaxed text-slate-600"><p>{tx('以下范围由云端确认，共 {count} 项。', { count: plan.count })}</p>{plan.counts.map(row => <p key={row.type}>{tx('{p}：{count} 项', { p: CLOUD_RESOURCE_LABELS[row.type], count: row.count })}</p>)}{!!plan.resources.length && <details className="amsg-details"><summary className="font-semibold">{t('auto_8a79b734')}<AmsgIcon name="chevron" className="amsg-details-chevron" /></summary><div className="mt-2 max-h-48 space-y-2 overflow-y-auto">{plan.resources.map(resource => <p key={resource.id} className="break-all">{cloudResourceIdentity(resource, characters).name} · {CLOUD_RESOURCE_LABELS[resource.type]}：{resource.label}</p>)}</div></details>}<p className="break-all">{tx('当前连接：{workerUrl}', { workerUrl: session?.workerUrl })}</p>{plan.owner && <p className="break-all">{tx('归属：')}{plan.owner.label ?? plan.owner.id}（{plan.owner.id}）</p>}<p className="font-semibold text-rose-700">{plan.mode === 'retire-owner' ? t('auto_4ead3b41') : t('auto_7c79d348')}</p>{plan.impacts.map((impact, index) => <p key={index}>{impact}</p>)}<Gaps gaps={plan.gaps} /><p>{t('auto_b44c282d')}</p>{error && <p role="alert" className="text-rose-700">{error}</p>}</div>}
    </Modal>
    <ConfirmDialog isOpen={isOpen && !!restore} title={t('auto_ad61a5e2')} message={`允许「${restore?.label ?? '此角色'}」（${restore?.id ?? ''}）在这台设备上重新使用云端。旧数据和旧任务不会恢复，也不会重新接受删除前的旧请求。`} confirmText={busy ? t('auto_1cac8ac7') : t('auto_4c0c0aed')} onConfirm={() => void restoreOwner()} onCancel={() => { if (!busy) setRestore(null); }} />
  </>;
};

export default AmsgCloudDataModal;
