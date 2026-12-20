import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import Modal from '../os/Modal';
import { useLocalBackHandler } from '../../hooks/useLocalBackHandler';
import './apiCallLog.css';
import { useConfirmDialog } from '../../hooks/useConfirmDialog';
import { DB } from '../../utils/db';
import {
    API_REQUEST_CAPTURE_EVENT,
    formatApiRequestCaptureTxt,
    getApiRequestCaptureSectionContent,
    getApiRequestCaptureSectionSource,
    isApiRequestCaptureArmed,
    isSameCoreModel,
    isFixedPromptBlockLabel,
    setApiRequestCaptureArmed,
    summarizeApiRequestCaptureDuplicates,
} from '../../utils/apiCallLog';
import type {
    ApiCallLogEntry,
    ApiRequestCapture,
    ApiRequestCaptureSection,
    ApiRequestCaptureSectionKind,
    PromptBlockStat,
} from '../../utils/apiCallLog';
import { trackEvent } from '../../utils/analytics';
import { outputLimitTruncatedNote } from '../../utils/outputLimit';
import { shareOrDownloadFile } from '../../utils/shareExport';
import { IS_IOS_PACKAGE } from '../../utils/iosPackage';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

interface ApiCallLogModalProps {
    isOpen: boolean;
    embedded?: boolean;
    onClose: () => void;
}

/** 把时间戳格式化成「今天 14:03:21 / 昨天 09:12 / 06-04 22:08」这种好扫的形态。 */
function formatTime(ts: number): { day: string; time: string } {
    const d = new Date(ts);
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const time = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
    const sameDay = (a: Date, b: Date) =>
        a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    let day: string;
    if (sameDay(d, now)) day = '今天';
    else if (sameDay(d, yesterday)) day = '昨天';
    else day = `${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    return { day, time };
}

function LogFrame({ embedded, children, footer, ...props }: React.ComponentProps<typeof Modal> & { embedded?: boolean }) {
    return embedded ? <div className="api-call-log-inline">{children}<div className="mt-4">{footer}</div></div> : <Modal {...props} footer={footer}>{children}</Modal>;
}

const ApiCallLogModal: React.FC<ApiCallLogModalProps> = ({ isOpen, onClose, embedded = false }) => {
  const { t } = useLanguage();
    const { requestConfirm, confirmDialog } = useConfirmDialog({ portal: true });
    const [entries, setEntries] = useState<ApiCallLogEntry[]>([]);
    const [loading, setLoading] = useState(false);
    const [showHelp, setShowHelp] = useState(false);
    const [detailEntry, setDetailEntry] = useState<ApiCallLogEntry | null>(null);
    const [page, setPage] = useState(0);
    const pageCount = Math.max(1, Math.ceil(entries.length / 5));
    const currentPage = Math.min(page, pageCount - 1);
    const pageEntries = entries.slice(currentPage * 5, currentPage * 5 + 5);
    const [capture, setCapture] = useState<ApiRequestCapture | null>(null);
    const [captureArmed, setCaptureArmedState] = useState(() => isApiRequestCaptureArmed());

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const [data, savedCapture] = await Promise.all([
                DB.getApiCallLog(),
                DB.getApiRequestCapture(),
            ]);
            // DB 里已按新→旧 unshift，这里再兜底排一次序
            data.sort((a: ApiCallLogEntry, b: ApiCallLogEntry) => (b.timestamp ?? 0) - (a.timestamp ?? 0));
            setEntries(data);
            setCapture(savedCapture);
            setCaptureArmedState(isApiRequestCaptureArmed());
            // 这一批记录里只要有一条「实际后端」跟请求的模型对不上，就记一次。
            // 只记「出现过」这件事，模型名一个字都不带出去。
            if (data.some((e: ApiCallLogEntry) =>
                !!e.backendModel && e.backendModel !== e.model && !isSameCoreModel(e.model, e.backendModel)
            )) {
                trackEvent('记录里出现模型不符警告');
            }
        } catch {
            setEntries([]);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        if (isOpen) load();
    }, [isOpen, load]);

    useEffect(() => {
        const handleCaptureChange = async (event: Event) => {
            setCaptureArmedState(isApiRequestCaptureArmed());
            if ((event as CustomEvent)?.detail?.status === 'saved') {
                setCapture(await DB.getApiRequestCapture());
            }
        };
        window.addEventListener(API_REQUEST_CAPTURE_EVENT, handleCaptureChange);
        return () => window.removeEventListener(API_REQUEST_CAPTURE_EVENT, handleCaptureChange);
    }, []);

    const handleClear = useCallback(async () => {
        const ok = await requestConfirm({
            title: tx('清空 API 调用记录？'),
            message: tx('将清空所有本地 API 调用记录，此操作不可撤销。'),
            confirmText: tx('确认清空'),
            variant: 'danger',
        });
        if (!ok) return;
        await DB.clearApiCallLog();
        setEntries([]);
        setPage(0); setDetailEntry(null);
    }, [requestConfirm]);

    const handleCaptureToggle = useCallback(() => {
        setApiRequestCaptureArmed(!captureArmed);
        setCaptureArmedState(isApiRequestCaptureArmed());
    }, [captureArmed]);

    const handleCaptureClear = useCallback(async () => {
        const ok = await requestConfirm({
            title: tx('清除本次发送统计？'),
            message: tx('将清除已抓取的这一次完整发送内容。'),
            confirmText: tx('确认清除'),
            variant: 'danger',
        });
        if (!ok) return;
        await DB.clearApiRequestCapture();
        setCapture(null);
    }, [requestConfirm]);

    return (
        <>
        <LogFrame
            embedded={embedded}
            isOpen={isOpen}
            title={t('auto_16b4ae13')}
            onClose={onClose}
            footer={
                <div className="flex gap-2 w-full">
                    {!embedded && <button
                        onClick={onClose}
                        className="flex-1 py-3 bg-slate-100 text-slate-600 font-bold rounded-2xl active:scale-95 transition-transform"
                    >{t('auto_6c14bd7f')}</button>}
                    <button
                        onClick={handleClear}
                        disabled={entries.length === 0}
                        className="px-5 py-3 bg-rose-50 text-rose-500 font-bold rounded-2xl active:scale-95 transition-transform disabled:opacity-40"
                    >{t('auto_84fcd70d')}</button>
                </div>
            }
        >
            <div className="flex items-start justify-between gap-2 mb-3 px-1">
                <p className="text-[11px] text-slate-400 leading-relaxed">{t('auto_e7a8384b')}{' '}<span className="font-semibold text-slate-500">{t('auto_5cbabf17')}</span>{tx('的调用，超期自动丢弃。记录在')}{IS_IOS_PACKAGE ? t('auto_9292824e') : t('auto_2d414d9b')}{tx('，不上传。')}</p>
                <button
                    onClick={() => setShowHelp(v => !v)}
                    className={`shrink-0 w-5 h-5 rounded-full text-[11px] font-bold leading-none flex items-center justify-center transition-colors ${
                        showHelp ? 'bg-primary text-white' : 'bg-slate-200 text-slate-500'
                    }`}
                    aria-label={t('auto_41f4206f')}
                >
                    ?
                </button>
            </div>

            {showHelp && (
                <div className="mb-3 rounded-2xl bg-amber-50/70 border border-amber-200/60 px-4 py-3 text-[11px] text-slate-600 leading-relaxed space-y-2">
                    <p className="font-bold text-amber-700">{t('auto_bc8b35b5')}</p>
                    <p>{t('auto_725ea818')}<span className="font-semibold">{t('auto_530f9856')}</span>{t('auto_98c53222')}</p>
                    <p className="font-semibold">{t('auto_8c439b6e')}</p>
                    <p>
                        <span className="font-semibold text-amber-600">{t('auto_78dff35a')}</span>{t('auto_c0c1a698')}<span className="font-semibold">{t('auto_8a55d3c0')}</span>{t('auto_8ca0c965')}</p>
                    <p>
                        <span className="font-semibold">{t('auto_ff62b916')}</span>{t('auto_b3c3acb4')}</p>
                    <p>
                        <span className="font-semibold">{t('auto_f6252865')}</span>{t('auto_859482eb')}<span className="font-semibold">{t('auto_74799bda')}</span>{t('auto_d4ffc747')}<span className="font-semibold">{t('auto_b20db56e')}</span>
                    </p>
                    <p>{t('auto_91092654')}<span className="font-semibold">{t('auto_db2a75d0')}</span>{t('auto_b895981d')}</p>
                    <div className="pt-2 border-t border-amber-200/60 space-y-2">
                        <p className="font-bold text-sky-700">{t('auto_781738f2')}</p>
                        <p>{t('auto_9ff1ff36')}<span className="font-semibold">{t('auto_edc3b3ad')}</span>{t('auto_2e4cf357')}</p>
                        <p>
                            <span className="font-semibold">{t('auto_b569827a')}</span>{t('auto_53eee8f4')}</p>
                        <p>
                            <span className="font-semibold">{t('auto_e70e1993')}</span>{t('auto_a0aeba65')}</p>
                        <p>
                            <span className="font-semibold text-amber-600">{t('auto_c3c7400a')}</span>{t('auto_d7a109b2')}</p>
                        <p>
                            <span className="font-semibold">{t('auto_50ad0543')}</span>{t('auto_61c60409')}</p>
                    </div>
                </div>
            )}

            <OneShotCapturePanel
                capture={capture}
                armed={captureArmed}
                onToggle={handleCaptureToggle}
                onClear={handleCaptureClear}
            />

            {entries.length > 0 && (() => {
                const totalTok = entries.reduce((s, e) => s + (e.totalTokens ?? 0), 0);
                const promptTok = entries.reduce((s, e) => s + (e.promptTokens ?? 0), 0);
                const compTok = entries.reduce((s, e) => s + (e.completionTokens ?? 0), 0);
                const fmt = (n: number) => n.toLocaleString('en-US');
                return (
                    <div className="mb-3 rounded-2xl bg-primary/5 border border-primary/15 px-4 py-3 flex items-center justify-around text-center">
                        <div>
                            <div className="text-[10px] text-slate-400">{t('auto_15a52faa')}</div>
                            <div className="text-sm font-bold text-slate-600">{entries.length}</div>
                        </div>
                        <div className="w-px h-7 bg-slate-200" />
                        <div>
                            <div className="text-[10px] text-slate-400">{t('auto_2d5ae336')}</div>
                            <div className="text-sm font-bold text-primary">{fmt(totalTok)}</div>
                        </div>
                        <div className="w-px h-7 bg-slate-200" />
                        <div>
                            <div className="text-[10px] text-slate-400">{t('auto_337468db')}</div>
                            <div className="text-[11px] font-semibold text-slate-500">{fmt(promptTok)} / {fmt(compTok)}</div>
                        </div>
                    </div>
                );
            })()}

            {loading ? (
                <div className="py-10 text-center text-sm text-slate-400">{t('auto_300ee3de')}</div>
            ) : entries.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-400">{t('auto_2f08b655')}<br />
                    <span className="text-[11px]">{IS_IOS_PACKAGE ? t('auto_ba9dbe3f') : t('auto_e84747d1')}</span>
                </div>
            ) : (
                <>
                <div className="api-log-page" key={currentPage} role="region" aria-label={t('auto_89c536cb')} tabIndex={0}>
                    {pageEntries.map((e) => {
                        const { day, time } = formatTime(e.timestamp);
                        const hasBreakdown = !!e.promptBreakdown?.length;
                        // HTTP 200 但没写出正文：两个记账入口合并时 ok 可能被另一笔写回 true，以这个标记为准
                        const ok = e.ok && !e.outputLimit;
                        return (
                            <div
                                key={e.id}
                                className={`rounded-2xl border p-3 ${
                                    ok ? 'bg-white/70 border-slate-200/60' : 'bg-rose-50/60 border-rose-200/60'
                                }`}
                            >
                                <div className="flex items-center justify-between gap-2 mb-1.5">
                                    <div className="flex items-center gap-1.5 min-w-0">
                                        <span className="text-[11px] font-bold text-slate-400 shrink-0">{day}</span>
                                        <span className="text-[11px] font-mono text-slate-500 shrink-0">{time}</span>
                                    </div>
                                    <div className="flex items-center gap-1.5 shrink-0">
                                        {/* 这条不是浏览器自己发的，是云端那台 Worker 发的。不标出来的话，
                                            同一条记录里「没有耗时、没有实际后端、Token 偏小」全都没法解释 */}
                                        {e.route && (
                                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-100 text-sky-600">{t('auto_009f9fc3')}</span>
                                        )}
                                        <span
                                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                                e.superseded ? 'bg-slate-100 text-slate-500'
                                                    : e.pending ? 'bg-amber-100 text-amber-600'
                                                        : ok ? 'bg-emerald-100 text-emerald-600' : 'bg-rose-100 text-rose-600'
                                            }`}
                                        >
                                            {e.superseded ? t('auto_d5489a14')
                                                : e.pending ? t('auto_57c08c73')
                                                    : ok ? t('success') : e.outputLimit ? t('auto_3e3c8068') : `失败${e.status ? ` ${e.status}` : ''}`}
                                        </span>
                                    </div>
                                </div>
                                <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
                                    <Field label="API" value={e.presetName} accent />
                                    <Field label="App" value={e.appName} />
                                    <Field label={t('auto_6b26695e')} value={e.charName} />
                                    <Field label={t('auto_7c49c8f2')} value={e.purpose} />
                                    {/* 自定义 App 写进来的数据连带引出的调用，比如角色接 App 发的哔哔动态 */}
                                    {e.initiatedBy && <div className="col-span-2"><Field label={t('auto_c63f79e6')} value={`${e.initiatedBy.appName}（自定义 App）· ${e.initiatedBy.purposeLabel}`} /></div>}
                                    <div className="col-span-2">
                                        {/* 模型/实际后端两行不截断（break-all 换行）：截断会把「为什么黄了」的
                                            关键差异（后缀 -c、渠道标签）藏进省略号里，用户看着两行一样却标黄一头雾水 */}
                                        <Field label={t('auto_98fd0cbd')} value={e.model} mono wrap />
                                    </div>
                                    {/* 后端自报身份（response.model）：字符串不同就展示；琥珀判定见
                                        isSameCoreModel——渠道标签/前缀（[渠道]、(按次)、gcli-、models/）算同名
                                        （灰色），尾巴长出变体（X-c / X-lite）才是真被换了后端（琥珀）。 */}
                                    {(() => {
                                        const swapped = !!e.backendModel && !isSameCoreModel(e.model, e.backendModel);
                                        return (
                                            <div className="col-span-2 flex items-baseline gap-1.5 min-w-0">
                                                <span className={`text-[10px] shrink-0 ${swapped ? 'text-amber-500' : 'text-slate-400'}`}>{t('auto_92ecfff8')}</span>
                                                <span className={`break-all font-mono ${swapped ? 'font-semibold text-amber-600' : 'text-slate-500'}`}>
                                                    {e.backendModel || t('auto_2db14a77')}{swapped ? ' ⚠️' : ''}
                                                </span>
                                            </div>
                                        );
                                    })()}
                                    {e.durationMs != null && (
                                        <Field label={t('auto_a9704e19')} value={e.durationMs >= 1000 ? `${(e.durationMs / 1000).toFixed(1)}s` : `${e.durationMs}ms`} />
                                    )}
                                    {(e.totalTokens != null || e.promptTokens != null || e.completionTokens != null) && (
                                        <div className="col-span-2 flex items-baseline gap-1.5 min-w-0">
                                            <span className="text-[10px] text-slate-400 shrink-0">Token</span>
                                            <span className="text-slate-600 truncate">
                                                {e.totalTokens?.toLocaleString('en-US') ?? '—'}
                                                <span className="text-slate-400">{tx('{p}（入', { p: ' ' })}{' '}{e.promptTokens?.toLocaleString('en-US') ?? '—'}{' '}{tx('· 出')}{' '}{e.completionTokens?.toLocaleString('en-US') ?? '—'}）
                                                </span>
                                                {/* 供应商缺报或旧版 Worker 只报末次，不能当作完整账单。 */}
                                                {e.tokensPartial && <span className="text-amber-500">{' '}{t('auto_837e8e52')}</span>}
                                                {(e.cacheReadTokens != null || e.cacheWriteTokens != null) && <span className="block text-emerald-600">{tx('缓存读取')}{' '}{(e.cacheReadTokens ?? 0).toLocaleString('en-US')}{' '}{tx('· 缓存写入')}{' '}{(e.cacheWriteTokens ?? 0).toLocaleString('en-US')}</span>}
                                            </span>
                                        </div>
                                    )}
                                </div>
                                {e.outputLimit && <p className="mt-1 text-[10px] leading-relaxed text-rose-600">{t('auto_c3d491a1')}</p>}
                                {e.outputTruncated && !e.outputLimit && <p className="mt-1 text-[10px] leading-relaxed text-amber-600">{outputLimitTruncatedNote()}</p>}
                                {e.cloudCallIndex != null && <p className="mt-1 text-[10px] text-slate-400">{tx('本轮第 {cloudCallIndex} 次模型调用 · 用量仅计本次请求', { cloudCallIndex: e.cloudCallIndex })}</p>}
                                {e.cloudCallIndex != null && e.totalTokens == null && e.promptTokens == null && e.completionTokens == null && <p className="mt-1 text-[10px] text-slate-400">{t('auto_d83cf805')}</p>}
                                {e.cloudUsageAggregated && <p className="mt-1 text-[10px] leading-relaxed text-amber-600">{t('auto_e19aefd3')}</p>}
                                {hasBreakdown && <button type="button" className="api-log-detail-button"
                                    onClick={() => setDetailEntry(e)}>{t('auto_abe19e2a')}</button>}
                            </div>
                        );
                    })}
                </div>
                <nav className="api-log-pagination" aria-label={t('auto_02c42c90')}>
                    <button type="button" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>{t('auto_b41561d8')}</button>
                    <span role="status" aria-atomic="true">{tx('{p} / {pageCount} 页 · 共 {length} 条', { p: currentPage + 1, pageCount, length: entries.length })}</span>
                    <button type="button" disabled={currentPage + 1 >= pageCount} onClick={() => setPage(currentPage + 1)}>{t('auto_67a246a3')}</button>
                </nav>
                </>
            )}
        </LogFrame>
        {detailEntry && <InputBreakdownDialog entry={detailEntry} onClose={() => setDetailEntry(null)} />}
        {confirmDialog}
        </>
    );
};

function InputBreakdownDialog({ entry, onClose }: { entry: ApiCallLogEntry; onClose: () => void }) {
  const { t } = useLanguage();
    const ref = useRef<HTMLDialogElement>(null);
    useLocalBackHandler(() => { onClose(); return true; }, 60);
    useEffect(() => {
        const previous = document.activeElement as HTMLElement | null;
        const dialog = ref.current!;
        dialog.showModal(); dialog.focus();
        return () => { dialog.close(); previous?.focus({ preventScroll: true }); };
    }, []);
    return <dialog ref={ref} tabIndex={-1} autoFocus className="api-log-breakdown-dialog" aria-labelledby="api-log-breakdown-title"
        onCancel={event => { event.preventDefault(); onClose(); }}
        onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
        <section className="api-log-breakdown-panel">
            <header><h3 id="api-log-breakdown-title">{t('auto_a9c71563')}</h3><button type="button" onClick={onClose}>{t('auto_6c14bd7f')}</button></header>
            <div className="api-log-breakdown-body">
                <p className="text-xs text-slate-500 break-words">{entry.presetName} · {entry.purpose || t('auto_bdcf7f46')}</p>
                <p className="text-xs text-slate-500 mt-2 break-all">{tx('请求模型：{model}', { model: entry.model })}<br />{tx('后端自报：')}{entry.backendModel || t('auto_2db14a77')}</p>
                {entry.route === 'cloud-instant-chat' && <p className="text-xs text-slate-500 mt-3 leading-relaxed">{t('auto_aea6bada')}</p>}
                <PromptBreakdownView blocks={entry.promptBreakdown || []} promptTokens={entry.promptTokens} />
            </div>
        </section>
    </dialog>;
}

const CAPTURE_KIND_LABEL: Record<ApiRequestCaptureSectionKind, string> = {
    request: '参数',
    tools: '工具',
    system: '系统提示词',
    memory: '记忆召回',
    worldbook: '世界书',
    group: '群聊背景',
    history: '对话历史',
    context: '角色上下文',
    user: '用户消息',
    assistant: '角色历史',
    tool: '工具结果',
};

const CAPTURE_KIND_STYLE: Record<ApiRequestCaptureSectionKind, string> = {
    request: 'bg-slate-100 text-slate-500',
    tools: 'bg-sky-50 text-sky-600',
    system: 'bg-violet-50 text-violet-600',
    memory: 'bg-amber-50 text-amber-700',
    worldbook: 'bg-emerald-50 text-emerald-700',
    group: 'bg-fuchsia-50 text-fuchsia-700',
    history: 'bg-orange-50 text-orange-700',
    context: 'bg-indigo-50 text-indigo-600',
    user: 'bg-blue-50 text-blue-600',
    assistant: 'bg-rose-50 text-rose-600',
    tool: 'bg-cyan-50 text-cyan-700',
};

async function copyCaptureText(value: string): Promise<void> {
    if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
        return;
    }
    const textarea = document.createElement('textarea');
    textarea.value = value;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand('copy');
    textarea.remove();
}

async function downloadCaptureTxt(capture: ApiRequestCapture, content: string): Promise<void> {
    const d = new Date(capture.capturedAt);
    const pad = (value: number) => String(value).padStart(2, '0');
    const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`;
    await shareOrDownloadFile({
        content: `\uFEFF${content}`,
        fileName: `SullyOS-LLM本次发送统计-${stamp}.txt`,
        mimeType: 'text/plain;charset=utf-8',
        shareTitle: 'SullyOS·糯米机 LLM 本次发送统计',
    });
}

const OneShotCapturePanel: React.FC<{
    capture: ApiRequestCapture | null;
    armed: boolean;
    onToggle: () => void;
    onClear: () => void;
}> = ({ capture, armed, onToggle, onClear }) => {
  const { t } = useLanguage();
    const [expandedSectionId, setExpandedSectionId] = useState<string | null>(null);
    const [showFixedSections, setShowFixedSections] = useState(false);
    const [copyNotice, setCopyNotice] = useState('');

    useEffect(() => {
        setExpandedSectionId(null);
        setShowFixedSections(false);
        setCopyNotice('');
    }, [capture?.id]);

    const copy = useCallback(async (value: string, notice: string) => {
        try {
            await copyCaptureText(value);
            setCopyNotice(notice);
            window.setTimeout(() => setCopyNotice(''), 1600);
        } catch {
            setCopyNotice('复制失败，请展开后手动复制');
        }
    }, []);

    const capturedTime = capture ? formatTime(capture.capturedAt) : null;
    const fmt = (n: number) => n.toLocaleString('en-US');
    const rawId = '__raw_request__';
    const txtReport = useMemo(() => capture ? formatApiRequestCaptureTxt(capture) : '', [capture]);
    const promptTokenValue = !capture
        ? '—'
        : capture.promptTokens != null
            ? fmt(capture.promptTokens)
            : capture.usageStatus === 'pending'
                ? '等待响应…'
                : capture.usageStatus === 'failed'
                    ? '请求失败'
                    : capture.usageStatus == null
                        ? '旧记录未采集'
                        : '接口未返回';
    const fixedSections = useMemo(
        () => capture?.sections.filter(section => section.kind === 'system') || [],
        [capture],
    );
    const detailSections = useMemo(
        () => capture?.sections.filter(section => section.kind !== 'system') || [],
        [capture],
    );
    const duplicateSummary = useMemo(
        () => capture ? summarizeApiRequestCaptureDuplicates(capture) : null,
        [capture],
    );
    const sourceStats = useMemo(() => {
        if (!capture) return [];
        const grouped = new Map<ApiRequestCaptureSectionKind, { chars: number; count: number; source: string }>();
        capture.sections
            .filter(section => section.kind !== 'system' && section.kind !== 'request' && section.kind !== 'tools')
            .forEach(section => {
            const current = grouped.get(section.kind) || {
                chars: 0,
                count: 0,
                source: getApiRequestCaptureSectionSource(section),
            };
            current.chars += section.chars;
            current.count++;
            grouped.set(section.kind, current);
            });
        const total = [...grouped.values()].reduce((sum, item) => sum + item.chars, 0) || 1;
        return [...grouped.entries()]
            .map(([kind, item]) => ({ ...item, kind, pct: item.chars / total * 100 }))
            .sort((a, b) => b.chars - a.chars);
    }, [capture]);

    const exportTxt = useCallback(async () => {
        if (!capture || !txtReport) return;
        await downloadCaptureTxt(capture, txtReport);
        setCopyNotice('TXT 已导出');
        window.setTimeout(() => setCopyNotice(''), 1600);
    }, [capture, txtReport]);

    const renderSection = (section: ApiRequestCaptureSection) => {
        const expanded = expandedSectionId === section.id;
        return (
            <div key={section.id} className="overflow-hidden rounded-xl border border-slate-200/70 bg-white/80">
                <button
                    type="button"
                    onClick={() => setExpandedSectionId(expanded ? null : section.id)}
                    className="flex w-full items-start gap-2 px-3 py-2.5 text-left"
                >
                    <span className={`mt-0.5 shrink-0 rounded-md px-1.5 py-0.5 text-[9px] font-semibold ${CAPTURE_KIND_STYLE[section.kind]}`}>
                        {CAPTURE_KIND_LABEL[section.kind]}
                    </span>
                    <span className="min-w-0 flex-1">
                        <span className="flex items-baseline gap-2">
                            <span className="min-w-0 flex-1 truncate text-[10px] font-semibold text-slate-600" title={section.label}>{section.label}</span>
                            <span className="shrink-0 font-mono text-[9px] text-slate-400">{tx('{p} 字符', { p: fmt(section.chars) })}</span>
                        </span>
                        <span className="mt-0.5 block break-words text-[9px] leading-relaxed text-slate-400">{tx('来自：{p}', { p: getApiRequestCaptureSectionSource(section) })}</span>
                        <span className="mt-0.5 block truncate font-mono text-[8px] text-slate-300" title={section.path || ''}>
                            {section.path || (section.messageIndex != null ? `messages[${section.messageIndex}]` : t('auto_a526db39'))}
                        </span>
                    </span>
                    <span className="mt-0.5 shrink-0 text-[9px] text-slate-300">{expanded ? '▲' : '▼'}</span>
                </button>
                {expanded && (
                    <CaptureSectionContent
                        content={getApiRequestCaptureSectionContent(capture!, section)}
                        mono={section.kind === 'request' || section.kind === 'tools' || section.kind === 'tool'}
                        onCopy={value => copy(value, '本区已复制')}
                    />
                )}
            </div>
        );
    };

    return (
        <section className="mb-4 border-y border-slate-200/70 py-4" aria-labelledby="one-shot-capture-title">
            <div className="flex items-start justify-between gap-4 px-1">
                <div className="min-w-0">
                    <div className="flex items-center gap-2">
                        <h3 id="one-shot-capture-title" className="text-sm font-bold text-slate-700">{t('auto_a006cf2d')}</h3>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[9px] font-semibold text-slate-400">{t('auto_b471ca3e')}</span>
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-400">{t('auto_6a4e8fa6')}</p>
                </div>
                <button
                    type="button"
                    role="switch"
                    aria-checked={armed}
                    aria-label={t('auto_a006cf2d')}
                    onClick={onToggle}
                    className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition-colors ${armed ? 'bg-primary' : 'bg-slate-200'}`}
                >
                    <span className={`absolute left-0 top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${armed ? 'translate-x-5' : 'translate-x-0.5'}`} />
                </button>
            </div>

            <div className={`mt-3 rounded-2xl border px-4 py-3 ${
                armed ? 'border-primary/25 bg-primary/5' : capture ? 'border-emerald-200/70 bg-emerald-50/40' : 'border-slate-200/60 bg-slate-50/60'
            }`}>
                <div className="flex items-center gap-2 text-[11px] font-semibold">
                    <span className={`h-2 w-2 rounded-full ${armed ? 'animate-pulse bg-primary' : capture ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                    <span className={armed ? 'text-primary' : capture ? 'text-emerald-700' : 'text-slate-500'}>
                        {armed ? t('auto_4b207491') : capture ? t('auto_d74b65e0') : t('auto_6fdcc23d')}
                    </span>
                </div>
                {armed && capture && (
                    <p className="mt-1 pl-4 text-[10px] text-slate-400">{t('auto_be94fd3c')}</p>
                )}

                {capture && (
                    <div className="mt-3">
                        <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-[10px]">
                            <Field label={t('auto_89b4aa63')} value={`${capturedTime?.day} ${capturedTime?.time}`} />
                            <Field label="App" value={capture.meta.appName} />
                            <Field label={t('auto_7c49c8f2')} value={capture.meta.purpose} />
                            <Field label={t('auto_6b26695e')} value={capture.meta.charName} />
                            <div className="col-span-2"><Field label={t('auto_98fd0cbd')} value={capture.model} mono wrap /></div>
                        </div>
                        <div className="mt-3 border-y border-emerald-100/80 py-3">
                            <div className="flex items-end justify-between gap-4">
                                <div>
                                    <div className="text-[9px] font-semibold text-slate-400">{t('auto_8c7f4cf5')}</div>
                                    <div className="mt-0.5 text-xl font-bold tracking-tight text-slate-700">{promptTokenValue}</div>
                                </div>
                                <div className="pb-0.5 text-right text-[9px] leading-relaxed text-slate-400">
                                    <div>{t('auto_eeaca6c6')}</div>
                                    <div>{t('auto_8b639789')}</div>
                                </div>
                            </div>
                            <div className="mt-2 border-t border-emerald-100/70 pt-2 text-[9px] leading-relaxed text-slate-400">{tx('辅助计数：请求 JSON {p} 字符（非 Token） · {messageCount} 条消息 · {length} 个分区', { p: fmt(capture.totalChars), messageCount: capture.messageCount, length: capture.sections.length })}</div>
                        </div>

                        {duplicateSummary && (
                            <div className={`mt-3 border-l-2 py-1.5 pl-3 ${
                                duplicateSummary.groups === 0 ? 'border-emerald-400' : 'border-amber-400'
                            }`}>
                                <div className={`text-[10px] font-bold ${
                                    duplicateSummary.groups === 0 ? 'text-emerald-700' : 'text-amber-700'
                                }`}>
                                    {duplicateSummary.groups === 0
                                        ? t('auto_35ecc151')
                                        : t('auto_d09b2abc').split('{groups}').join(String(duplicateSummary.groups))}
                                </div>
                                <p className="mt-0.5 text-[9px] leading-relaxed text-slate-500">
                                    {duplicateSummary.groups === 0
                                        ? t('auto_372b2168')
                                        : t('auto_24c9298d').split('{p}').join(String(fmt(duplicateSummary.extraChars)))}
                                </p>
                            </div>
                        )}

                        <p className="mt-2 text-[10px] leading-relaxed text-amber-700/80">{t('auto_55da4a5f')}{capture.binaryPlaceholders > 0 && t('auto_3ffa74b6').split('{binaryPlaceholders}').join(String(capture.binaryPlaceholders))}
                        </p>

                        <div className="mt-3 grid grid-cols-2 gap-2">
                            <button
                                type="button"
                                onClick={() => copy(txtReport, '完整 TXT 报告已复制')}
                                className="rounded-xl bg-primary px-3 py-2.5 text-[10px] font-bold text-white active:scale-[0.98] transition-transform"
                            >{t('auto_e17a7df6')}</button>
                            <button
                                type="button"
                                onClick={exportTxt}
                                className="rounded-xl border border-primary/20 bg-white px-3 py-2.5 text-[10px] font-bold text-primary active:scale-[0.98] transition-transform"
                            >{t('auto_78622e1e')}</button>
                        </div>

                        {sourceStats.length > 0 && (
                            <div className="mt-4 border-t border-slate-200/70 pt-3">
                                <div className="flex items-baseline justify-between gap-2">
                                    <h4 className="text-[11px] font-bold text-slate-600">{t('auto_f8a34e03')}</h4>
                                    <span className="text-[9px] text-slate-400">{t('auto_eb8931d8')}</span>
                                </div>
                                <p className="mt-1 text-[9px] leading-relaxed text-slate-400">{t('auto_16fd10f4')}</p>
                                <div className="mt-2.5 space-y-2.5">
                                    {sourceStats.map(item => (
                                        <div key={item.kind}>
                                            <div className="flex items-baseline gap-2">
                                                <span className="min-w-0 flex-1 truncate text-[10px] font-semibold text-slate-600" title={item.source}>
                                                    {CAPTURE_KIND_LABEL[item.kind]}
                                                </span>
                                                <span className="shrink-0 font-mono text-[9px] text-slate-400">{tx('{p} 字符 ·', { p: fmt(item.chars) })}{' '}{item.pct < 1 ? '<1' : Math.round(item.pct)}%
                                                </span>
                                            </div>
                                            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
                                                <div
                                                    className="h-full rounded-full bg-primary/55"
                                                    style={{ width: `${Math.max(item.pct, 1.5)}%` }}
                                                />
                                            </div>
                                            <p className="mt-0.5 break-words text-[9px] leading-relaxed text-slate-400">{tx('来自：{source} · {count} 个分区', { source: item.source, count: item.count })}</p>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {fixedSections.length > 0 && (
                            <div className="mt-4 border-t border-slate-200/70 pt-3">
                                <button
                                    type="button"
                                    onClick={() => setShowFixedSections(value => !value)}
                                    className="flex w-full items-start gap-3 text-left"
                                >
                                    <span className="mt-0.5 h-2 w-2 shrink-0 rounded-full bg-violet-300" />
                                    <span className="min-w-0 flex-1">
                                        <span className="flex items-center gap-2">
                                            <span className="text-[11px] font-bold text-slate-600">{t('auto_4ef138ff')}</span>
                                            <span className="rounded-full bg-violet-50 px-1.5 py-0.5 text-[8px] font-semibold text-violet-500">{t('auto_6a3f9744')}</span>
                                        </span>
                                        <span className="mt-0.5 block text-[9px] leading-relaxed text-slate-400">{t('auto_267fe3e3')}</span>
                                    </span>
                                    <span className="shrink-0 pt-0.5 text-[9px] font-semibold text-violet-500">
                                        {showFixedSections ? t('auto_5d581564') : t('auto_b8dd7e7b')}
                                    </span>
                                </button>
                                {showFixedSections && (
                                    <div className="mt-2 space-y-1.5 border-l border-violet-100 pl-3">
                                        {fixedSections.map(renderSection)}
                                    </div>
                                )}
                            </div>
                        )}

                        <div className="mt-4 border-t border-slate-200/70 pt-3">
                            <div className="mb-2">
                                <h4 className="text-[11px] font-bold text-slate-600">{t('auto_8d3074c6')}</h4>
                                <p className="mt-0.5 text-[9px] text-slate-400">{t('auto_e7a015aa')}</p>
                            </div>
                            <div className="space-y-1.5">
                            {detailSections.map(renderSection)}

                            <div className="overflow-hidden rounded-xl border border-slate-200/70 bg-white/80">
                                <button
                                    type="button"
                                    onClick={() => setExpandedSectionId(expandedSectionId === rawId ? null : rawId)}
                                    className="flex w-full items-center gap-2 px-3 py-2 text-left"
                                >
                                    <span className="shrink-0 rounded-md bg-slate-800 px-1.5 py-0.5 text-[9px] font-semibold text-white">{t('auto_a55afe4b')}</span>
                                    <span className="min-w-0 flex-1 truncate text-[10px] text-slate-600">{t('auto_143014fa')}</span>
                                    <span className="shrink-0 text-[9px] text-slate-300">{expandedSectionId === rawId ? '▲' : '▼'}</span>
                                </button>
                                {expandedSectionId === rawId && (
                                    <CaptureSectionContent
                                        content={JSON.stringify(capture.payload, null, 2)}
                                        mono
                                        onCopy={value => copy(value, '完整请求已复制')}
                                    />
                                )}
                            </div>
                            </div>
                        </div>

                        <div className="mt-3 flex items-center justify-between gap-3">
                            <span className="text-[10px] font-semibold text-primary">{copyNotice}</span>
                            <button type="button" onClick={onClear} className="ml-auto text-[10px] font-semibold text-rose-500">{t('auto_e1d463c2')}</button>
                        </div>
                    </div>
                )}
            </div>
        </section>
    );
};

const CaptureSectionContent: React.FC<{ content: string; mono?: boolean; onCopy: (value: string) => void }> = ({ content, mono, onCopy }) => {
  const { t } = useLanguage();
  return (
    <div className="border-t border-slate-100 bg-slate-50/70 p-2.5">
        <div className="mb-2 flex justify-end">
            <button type="button" onClick={() => onCopy(content)} className="rounded-lg bg-white px-2 py-1 text-[9px] font-semibold text-primary shadow-sm">{t('auto_82dcd067')}</button>
        </div>
        <pre
            tabIndex={0}
            className={`max-h-72 overflow-auto whitespace-pre-wrap break-all rounded-lg border border-slate-200/70 bg-white p-3 text-[10px] leading-5 text-slate-700 select-text ${mono ? 'font-mono' : 'font-sans'}`}
        >
            {content || t('auto_4772bc1f')}
        </pre>
    </div>
);
};

/**
 * 输入构成面板：按字数降序列出每块（system 的 ### 段落 / 聚合的聊天历史），
 * 附占比条 + 按字符占比折算的 token 估算（分词器差异下只是量级参考，不是精确值）。
 */
const PromptBreakdownView: React.FC<{ blocks: PromptBlockStat[]; promptTokens?: number }> = ({ blocks, promptTokens }) => {
  const { t } = useLanguage();
    const totalChars = blocks.reduce((sum, b) => sum + b.chars, 0) || 1;
    // 写死的固定骨架块（行为规范/表达底线/钢印等）合并成一行——它们不随用户数据
    // 变化、也没有可优化空间，散成一堆小行只会淹没真正有信息量的数据块。
    const fixed = blocks.filter(b => isFixedPromptBlockLabel(b.label));
    const merged: PromptBlockStat[] = fixed.length >= 2
        ? [
            ...blocks.filter(b => !isFixedPromptBlockLabel(b.label)),
            { label: tx('固定提示词（规则/格式，共 {length} 块）', { length: fixed.length }), chars: fixed.reduce((s, b) => s + b.chars, 0) },
        ]
        : blocks;
    const rows = [...merged].sort((a, b) => b.chars - a.chars);
    const fmt = (n: number) => n.toLocaleString('en-US');
    return (
        <div className="mt-2 pt-2 border-t border-slate-100 space-y-1.5" onClick={(ev) => ev.stopPropagation()}>
            <div className="flex items-baseline justify-between">
                <span className="text-[10px] font-bold text-slate-400">{tx('输入构成 · 共 {p} 字符', { p: fmt(totalChars) })}</span>
                {promptTokens != null && (
                    <span className="text-[9px] text-slate-300">{t('auto_a0b3fbbf')}</span>
                )}
            </div>
            {rows.map((b, i) => {
                const pct = (b.chars / totalChars) * 100;
                const estTok = promptTokens != null ? Math.round(promptTokens * b.chars / totalChars) : null;
                return (
                    <div key={i} className="min-w-0">
                        <div className="flex items-baseline justify-between gap-2 min-w-0">
                            <span className="text-[10px] text-slate-500 truncate" title={b.label}>{b.label}</span>
                            <span className="text-[10px] font-mono text-slate-400 shrink-0">{tx('{p} 字', { p: fmt(b.chars) })}{estTok != null ? ` · ~${fmt(estTok)} tok` : ''} · {pct < 1 ? '<1' : Math.round(pct)}%
                            </span>
                        </div>
                        <div className="h-1 rounded-full bg-slate-100 overflow-hidden">
                            <div className="h-full rounded-full bg-primary/50" style={{ width: `${Math.max(pct, 1.5)}%` }} />
                        </div>
                    </div>
                );
            })}
        </div>
    );
};

const Field: React.FC<{ label: string; value?: string; accent?: boolean; mono?: boolean; wrap?: boolean }> = ({
    label,
    value,
    accent,
    mono,
    wrap,
}) => (
    <div className="flex items-baseline gap-1.5 min-w-0">
        <span className="text-[10px] text-slate-400 shrink-0">{label}</span>
        <span
            className={`${wrap ? 'break-all' : 'truncate'} ${mono ? 'font-mono' : ''} ${
                accent ? 'font-semibold text-primary' : 'text-slate-600'
            }`}
            title={value || ''}
        >
            {value && value.trim() ? value : '—'}
        </span>
    </div>
);

export default ApiCallLogModal;
