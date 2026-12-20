import React, { useState, useEffect, useCallback } from 'react';
import { useOS } from '../context/OSContext';
import BackButton from '../components/os/BackButton';
import { ArrowClockwise, Newspaper, WarningCircle, ArrowSquareOut } from '@phosphor-icons/react';
import { DB } from '../utils/db';
import { RealtimeContextManager } from '../utils/realtimeContext';
import { trackEvent } from '../utils/analytics';
import { IS_IOS_PACKAGE } from '../utils/iosPackage';
import type { HotNewsSnapshot, HotNewsItem } from '../types';
import { useLanguage } from '../context/LanguageContext';
import { tx } from '../context/LanguageContext';

const SLOT_WINDOW = ['00:00–04:00', '04:00–08:00', '08:00–12:00', '12:00–16:00', '16:00–20:00', '20:00–24:00'];

const HotNewsApp: React.FC = () => {
  const { t } = useLanguage();
    const { closeApp, realtimeConfig, addToast } = useOS();
    const [snapshot, setSnapshot] = useState<HotNewsSnapshot | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            await RealtimeContextManager.getSlottedHotNews(realtimeConfig);
            const { id } = RealtimeContextManager.getHotNewsSlot();
            let snap = await DB.getHotNewsSnapshot(id);
            if (!snap) snap = await DB.getLatestHotNewsSnapshot();
            setSnapshot(snap);
            if (!snap) setError(IS_IOS_PACKAGE ? t('auto_39f98212') : t('auto_e65298ff'));
        } catch (e: any) {
            setError(e?.message || t('auto_f6b7a41e'));
        } finally {
            setLoading(false);
        }
    }, [realtimeConfig]);

    // 手动刷新：无视时段去重，强制重拉当前时段
    const forceRefresh = useCallback(async () => {
        setLoading(true);
        setError(null);
        trackEvent('手动刷新热点日报');
        try {
            const { id, date, slot, label } = RealtimeContextManager.getHotNewsSlot();
            const platforms = (realtimeConfig.newsPlatforms && realtimeConfig.newsPlatforms.length > 0)
                ? realtimeConfig.newsPlatforms
                : RealtimeContextManager.DEFAULT_HOTNEWS_PLATFORMS;
            const items = await RealtimeContextManager.fetchHotNews(platforms);
            if (items.length > 0) {
                const fresh: HotNewsSnapshot = { id, date, slot, slotLabel: label, items, platforms, fetchedAt: Date.now() };
                await DB.saveHotNewsSnapshot(fresh);
                setSnapshot(fresh);
                addToast(t('auto_7ea69402').split('{label}').join(String(label)).split('{length}').join(String(items.length)), 'success');
            } else {
                const latest = await DB.getLatestHotNewsSnapshot();
                setSnapshot(latest);
                addToast(t('auto_74a3b83f'), 'error');
            }
        } catch (e: any) {
            setError(e?.message || t('auto_be6ff1fb'));
        } finally {
            setLoading(false);
        }
    }, [realtimeConfig, addToast]);

    useEffect(() => { load(); }, [load]);

    // 按平台分组
    const grouped: { source: string; items: HotNewsItem[] }[] = [];
    if (snapshot) {
        const map = new Map<string, HotNewsItem[]>();
        for (const it of snapshot.items) {
            const key = it.source || '热点';
            if (!map.has(key)) map.set(key, []);
            map.get(key)!.push(it);
        }
        for (const [source, items] of map) grouped.push({ source, items });
    }

    const fetchedTime = snapshot
        ? new Date(snapshot.fetchedAt).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
        : '';

    return (
        <div className="h-full w-full bg-[#f4efe4] flex flex-col font-serif text-stone-900">
            {/* 顶栏 */}
            <div className="bg-[#f4efe4] border-b-2 border-stone-800 shrink-0 sticky top-0 z-10" style={{ paddingTop: 'var(--chrome-top)' }}>
                <div className="flex items-center px-4 py-3">
                    <div className="flex items-center gap-2 w-full">
                        <BackButton onClick={closeApp} className="text-stone-700" />
                        <h1 className="text-xl font-bold tracking-wide text-stone-800 flex items-center gap-2">
                            <Newspaper size={22} weight="fill" />{' '}{t('auto_b31957e7')}</h1>
                        <button
                            onClick={forceRefresh}
                            disabled={loading}
                            className="ml-auto p-2 rounded-full hover:bg-black/5 active:scale-90 transition-transform disabled:opacity-40"
                            title={t('auto_7be3d9f6')}
                        >
                            <ArrowClockwise size={20} weight="bold" className={`text-stone-700 ${loading ? 'animate-spin' : ''}`} />
                        </button>
                    </div>
                </div>
            </div>

            <div className="flex-1 overflow-y-auto no-scrollbar px-4 pb-24">
                {/* 报头 */}
                <div className="text-center pt-4 pb-3 border-b border-stone-400">
                    <p className="text-[10px] tracking-[0.4em] text-stone-500 uppercase">{t('auto_788e9c43')}</p>
                    <h2 className="text-3xl font-black tracking-tight mt-1">{t('auto_4705c6be')}</h2>
                    {snapshot && (
                        <p className="text-[11px] text-stone-500 mt-1.5">{tx('{date} · {slotLabel}版（', { date: snapshot.date, slotLabel: snapshot.slotLabel })}{SLOT_WINDOW[snapshot.slot] || ''}{tx('） · 更新于 {fetchedTime}', { fetchedTime })}</p>
                    )}
                </div>

                {/* 可视化声明 */}
                <div className="my-3 bg-stone-800 text-stone-100 rounded-lg px-3 py-2.5 text-[11px] leading-relaxed flex gap-2">
                    <WarningCircle size={16} weight="fill" className="shrink-0 mt-0.5 text-amber-300" />
                    <span>{t('auto_e62d0a4f')}<b>{t('auto_8cba2e9d')}</b>{t('auto_1e8049b6')}<b>{t('auto_00fdbffd')}</b>{t('auto_dd282b95')}<b>{t('auto_dfb955e7')}</b>{t('auto_a9dd803d')}{realtimeConfig.newsEnabled
                            ? t('auto_03a5f58c')
                            : t('auto_b0f48534')}
                    </span>
                </div>

                {/* 内容 */}
                {loading && !snapshot && (
                    <div className="text-center text-stone-400 py-16 text-sm">{t('auto_d6031ced')}</div>
                )}

                {error && !snapshot && (
                    <div className="text-center text-stone-500 py-12 px-6 text-sm leading-relaxed">
                        <WarningCircle size={32} weight="thin" className="mx-auto mb-3 text-stone-400" />
                        {error}
                    </div>
                )}

                {snapshot && grouped.length > 0 && (
                    <div className="mt-1 divide-y divide-stone-300">
                        {grouped.map(({ source, items }) => (
                            <section key={source} className="py-3">
                                <h3 className="text-sm font-black text-stone-800 mb-2 flex items-center gap-2 before:content-[''] before:w-1 before:h-4 before:bg-red-700 before:rounded">
                                    {source}
                                </h3>
                                <ol className="space-y-2">
                                    {items.map((it, i) => (
                                        <li key={i} className="flex gap-2 text-[13px] leading-snug">
                                            <span className="font-black text-red-700 w-5 shrink-0 text-right">{i + 1}</span>
                                            <div className="flex-1 min-w-0">
                                                {it.url ? (
                                                    <a
                                                        href={it.url}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        className="text-stone-800 hover:text-red-700 hover:underline decoration-stone-400 inline-flex items-start gap-1"
                                                    >
                                                        <span>{it.title}</span>
                                                        <ArrowSquareOut size={11} weight="bold" className="shrink-0 mt-1 text-stone-400" />
                                                    </a>
                                                ) : (
                                                    <span className="text-stone-800">{it.title}</span>
                                                )}
                                                {it.desc && it.desc !== it.title && (
                                                    <p className="text-[11px] text-stone-500/90 leading-snug mt-0.5">{it.desc}</p>
                                                )}
                                            </div>
                                        </li>
                                    ))}
                                </ol>
                            </section>
                        ))}
                    </div>
                )}

                {snapshot && (
                    <p className="text-center text-[10px] text-stone-400 mt-6 tracking-wide">{t('auto_83c33b94')}</p>
                )}
            </div>
        </div>
    );
};

export default HotNewsApp;
