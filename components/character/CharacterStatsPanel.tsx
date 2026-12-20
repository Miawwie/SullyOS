import React, { useEffect, useState } from 'react';
import type { CharacterProfile, Emoji, UserProfile } from '../../types';
import { buildCharacterStats, countContextCharacters } from '../../utils/characterStats';
import { clampManualContextLimit, loadCharacterContextRange } from '../../utils/chatContextRange';
import { resolveMemoryPalaceWaterline } from '../../utils/memoryPalace/waterline';
import { DB } from '../../utils/db';
import { WORLDBOOK_POSITION_LABELS, WORLDBOOK_ROLE_LABELS } from '../../utils/worldbook';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

const EMPTY_EMOJIS: Emoji[] = [];
const number = (n: number) => n.toLocaleString('zh-CN');
const statuses: Record<string, string> = { readable: '当前可读', waiting: '等待关键词', probability: '概率待定', disabled: '已停用', bookDisabled: '世界书已停用', empty: '空正文', zero: '概率为 0', otherScene: '未在私聊启用' };

function TextRows({ rows }: { rows: { title: string; content: string; note?: string }[] }) {
  const { t } = useLanguage();
    const [limit, setLimit] = useState(20);
    return <div className="divide-y divide-slate-100">
        {rows.slice(0, limit).map((row, i) => <details key={`${row.title}-${i}`} className="group py-3">
            <summary className="flex cursor-pointer list-none items-start justify-between gap-3 text-xs hover:text-primary">
                <span className="min-w-0 break-words leading-5">{row.title}{row.note && <span className="block text-[10px] text-slate-400">{row.note}</span>}</span>
                <span className="shrink-0 pt-1 font-mono text-slate-500">{tx('{p} 字', { p: number(countContextCharacters(row.content)) })}{' '}<span className="inline-block transition-transform group-open:rotate-90 motion-reduce:transition-none">›</span></span>
            </summary>
            <p className="mt-3 max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-slate-50 p-3 text-xs leading-6 text-slate-600">{row.content || t('auto_7b9517c2')}</p>
        </details>)}
        {rows.length > limit && <button className="w-full py-3 text-xs text-primary" onClick={() => setLimit(n => n + 50)}>{tx('继续显示（剩余 {p} 条）', { p: rows.length - limit })}</button>}
        {!rows.length && <p className="py-4 text-xs text-slate-400">{t('auto_6d912729')}</p>}
    </div>;
}

export default function CharacterStatsPanel({ character, user, emojis = EMPTY_EMOJIS, onOpenMemory }: { character: CharacterProfile; user: UserProfile; emojis?: Emoji[]; onOpenMemory: () => void }) {
  const { t } = useLanguage();
    const [stats, setStats] = useState<ReturnType<typeof buildCharacterStats> | null>(null);
    const [revision, setRevision] = useState(0);
    const [error, setError] = useState(false);
    useEffect(() => {
        let cancelled = false;
        setStats(null); setError(false);
        Promise.all([
            loadCharacterContextRange(character),
            emojis.length ? Promise.resolve(emojis) : DB.getEmojis(),
            // 门牌不存在角色对象上，统计时现读（纯本地读，不调模型）。
            character.memoryPalaceEnabled
                ? import('../../utils/memoryPalace/roomPlates').then(m => m.buildRoomPlatesInjection(character.id, user.name))
                : Promise.resolve(''),
        ]).then(([range, availableEmojis, roomPlatesInjection]) => {
            if (!cancelled) setStats(buildCharacterStats({ ...character, roomPlatesInjection }, user, range, availableEmojis));
        }).catch(() => { if (!cancelled) setError(true); });
        return () => { cancelled = true; };
    }, [character, user, emojis, revision]);
    const refresh = () => setRevision(n => n + 1);
    const waterline = resolveMemoryPalaceWaterline(character.memoryPalaceWaterline);
    return <section className="mx-auto max-w-2xl text-slate-700" aria-label={t('auto_32219432')}>
        <header className="flex items-start justify-between gap-4 pb-6">
            <div><p className="text-[10px] font-semibold tracking-[0.2em] text-primary">CONTEXT INSIGHT</p><h2 className="mt-2 text-xl font-semibold tracking-tight text-slate-900">{t('auto_32219432')}</h2><p className="mt-1 text-xs text-slate-400">{t('auto_1ca63240')}</p></div>
            <button onClick={refresh} className="rounded-full border border-slate-200 px-3 py-1.5 text-xs transition-colors hover:border-primary/50 hover:text-primary">{t('auto_38108eaa')}</button>
        </header>
        {error ? <p role="alert" className="py-8 text-sm">{t('auto_7eba08a8')}</p> : !stats ? <p role="status" className="py-8 text-sm text-slate-400">{t('auto_b50fcf6c')}</p> : <>
            <div className="border-y border-slate-200 py-5">
                <div className="flex items-center justify-between text-xs"><span>{t('auto_9c56897b')}</span><span className={character.memoryPalaceEnabled ? 'text-primary' : 'text-slate-400'}>● {character.memoryPalaceEnabled ? t('auto_0eeffdd7') : t('auto_5464aca4')}</span></div>
                <div className="mt-4 flex items-start justify-between gap-4 text-xs"><span>{t('auto_3f77c6cf')}</span><span className="text-right font-medium">{stats.range.mode === 'adaptive' ? t('auto_21079c5a') : t('auto_808afb83').split('{p}').join(String(clampManualContextLimit(character.contextLimit)))}</span></div>
                <p className="mt-3 text-[11px] leading-5 text-slate-400">{stats.range.mode === 'adaptive' ? t('auto_ef2de59e') : t('auto_cbdd053e')}{stats.range.effectiveStartMessageId ? t('auto_9fddfb81').split('{length}').join(String(stats.range.messages.length)) : t('auto_d5471053')}{stats.range.userStartMessageId ? t('auto_51909505') : ''}{stats.range.userBreakpointExpired ? t('auto_e7fe6d39') : ''}</p>
                <p className="mt-1 text-[11px] leading-5 text-slate-400">{tx('自动归档')}{character.autoArchiveEnabled ? t('auto_256783b7') : t('auto_6c14bd7f')}{' '}{tx('· 平时保留 {hotZoneSize} 条原文 / 每满 {bufferThreshold} 条整理一次（整理节奏，不是上下文条数上限）', { hotZoneSize: waterline.hotZoneSize, bufferThreshold: waterline.bufferThreshold })}</p>
            </div>
            <div className="py-7"><p className="text-xs text-slate-500">{t('auto_4e8fe542')}</p><p className="mt-2 font-mono text-4xl tracking-tight text-slate-900">{number(stats.total)}<span className="ml-2 font-sans text-xs tracking-normal text-slate-400">{t('auto_2618f373')}</span></p>
                <div className="mt-5 flex h-1.5 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">{[stats.historyCharacters, stats.memoryCharacters, stats.worldbookCharacters, stats.otherCharacters].map((v, i) => <div key={i} className={['bg-primary', 'bg-slate-500', 'bg-primary/20', 'bg-slate-300'][i]} style={{ width: `${stats.total ? v / stats.total * 100 : 0}%` }} />)}</div>
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-[10px] text-slate-500">{[['消息', stats.historyCharacters], ['记忆', stats.memoryCharacters], ['世界书', stats.worldbookCharacters], ['其他', stats.otherCharacters]].map(([label, n]) => <span key={label}>{label} <b className="font-mono font-medium">{number(Number(n))}</b></span>)}</div>
                <p className="mt-4 text-[11px] leading-5 text-slate-400">{t('auto_54a14aa2')}</p>
            </div>
            <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-4">
                <p className="text-sm font-semibold text-amber-900">{tx('≈ {p} Token · 估计值，非真实用量', { p: number(stats.estimatedTokens) })}</p>
                <p className="mt-2 text-[11px] leading-5 text-amber-800">{t('auto_49c746d7')}</p>
                <details className="mt-3 text-xs text-amber-900"><summary className="cursor-pointer">{t('auto_7281bcf8')}</summary><p className="mt-2 text-[11px] leading-5">{t('auto_49c514f3')}</p><div className="mt-2 flex flex-wrap gap-3 text-[11px] underline"><a href="https://api-docs.deepseek.com/zh-cn/quick_start/token_usage/" target="_blank" rel="noreferrer">{t('auto_f1e7de73')}</a><a href="https://ai.google.dev/gemini-api/docs/tokens" target="_blank" rel="noreferrer">{t('auto_d17b1c8b')}</a><a href="https://platform.claude.com/docs/en/build-with-claude/token-counting" target="_blank" rel="noreferrer">{t('auto_2a94b9d8')}</a></div></details>
            </div>
            <details open className="border-t border-slate-200 py-5"><summary className="cursor-pointer text-sm font-semibold">{t('auto_c9e70687')}{' '}<span className="float-right font-mono text-xs font-normal text-slate-400">{tx('{length} 条 / {p} 字', { length: stats.memoryRows.length, p: number(stats.memoryCharacters) })}</span></summary>
                <div className="my-4 border-l-2 border-primary/50 bg-primary/5 px-3 py-3 text-xs leading-6 text-primary">
                    {stats.memories.daily.length ? `小眼睛已开启：${stats.memories.daily.map(g => `${g.month}（${g.entries.length} 条）`).join('、')}。这些日度记忆仍可被读取。` : t('auto_913b56b1')}
                    <span className="block">{tx('月度总结 {length} 条，关闭小眼睛后仍然可读。', { length: stats.memories.monthly.length })}</span>
                    <button onClick={onOpenMemory} className="mt-1 underline underline-offset-4">{t('auto_779015ad')}</button>
                </div><TextRows rows={stats.memoryRows} />
            </details>
            <details open className="border-t border-slate-200 py-5"><summary className="cursor-pointer text-sm font-semibold">{t('auto_fb67f57f')}{' '}<span className="float-right font-mono text-xs font-normal text-slate-400">{stats.books.filter(b => b.status === 'readable').length}{' '}{tx('条 / {p} 字', { p: number(stats.worldbookCharacters) })}</span></summary>
                <p className="my-3 text-[11px] leading-5 text-slate-400">{t('auto_fc009ecb')}</p>
                <TextRows rows={stats.books.map(({ book, content, status, probability }) => ({ title: book.title || tx('未命名世界书'), content, note: `${statuses[status]}${status === 'probability' ? ` ${probability}%` : ''} · ${WORLDBOOK_POSITION_LABELS[book.position ?? 1]}${book.position === 4 ? ` · 深度 ${book.depth ?? 4} · ${WORLDBOOK_ROLE_LABELS[book.role ?? 0]}` : ''} · 顺序 ${book.order ?? 100}` }))} />
            </details>
            <details className="border-t border-slate-200 py-5"><summary className="cursor-pointer text-sm font-semibold">{t('auto_65346552')}{' '}<span className="float-right font-mono text-xs font-normal text-slate-400">{tx('{p} 字', { p: number(stats.otherCharacters) })}</span></summary><TextRows rows={stats.otherRows} /></details>
            <details open className="border-t border-slate-200 py-5"><summary className="cursor-pointer text-sm font-semibold">{t('auto_bcebbbd1')}{' '}<span className="float-right font-mono text-xs font-normal text-slate-400">{stats.sources.reduce((n, s) => n + s.count, 0)}{' '}{tx('条')}</span></summary>
                <p className="my-3 text-[11px] leading-5 text-slate-400">{t('auto_40df0e8a')}</p>
                {stats.sources.map(source => <div key={source.name} className="border-b border-slate-100 py-3"><div className="flex justify-between gap-3 text-xs"><span className="break-all">{source.name}</span><span className="shrink-0 font-mono text-slate-500">{tx('{p} 字', { p: number(source.characters) })}</span></div><div className="mt-2 flex items-center gap-3"><div className="h-1 flex-1 rounded-full bg-slate-100"><div className="h-full rounded-full bg-primary/30" style={{ width: `${stats.historyCharacters ? source.characters / stats.historyCharacters * 100 : 0}%` }} /></div><span className="text-[10px] text-slate-400">{tx('{count} 条', { count: source.count })}</span></div></div>)}
                {!stats.sources.length && <p className="py-4 text-xs text-slate-400">{t('auto_2311764f')}</p>}
            </details>
        </>}
    </section>;
}
