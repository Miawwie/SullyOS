import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { webUpdateSession } from '../../utils/webUpdateSession';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

export default function WebCacheControl() {
  const { t } = useLanguage();
  const state = useSyncExternalStore(webUpdateSession.subscribe, webUpdateSession.getSnapshot, webUpdateSession.getSnapshot);
  const [confirmClear, setConfirmClear] = useState(false);
  useEffect(() => { if (state.supported) void webUpdateSession.refreshStats(); }, [state.supported]);
  if (!state.supported) return null;
  const mb = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return (
    <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
      <h3 className="font-semibold text-slate-700">{t('auto_2911c52d')}</h3>
      <p className="mt-2 leading-relaxed">
        {state.stats?.offlineReady ? t('auto_ce5d2938') : t('auto_94254933')}{tx('{p}AI 回复仍需联网；没加载过的功能和外部素材可能无法离线使用。', { p: ' ' })}</p>
      {state.stats && <p className="mt-2 text-slate-500">{tx('启动资源 {p} · 按需资源 {p2}（{runtimeEntries} 项）', { p: mb(state.stats.shellBytes), p2: mb(state.stats.runtimeBytes), runtimeEntries: state.stats.runtimeEntries })}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" disabled={state.working} onClick={() => void webUpdateSession.check()} className="rounded-xl bg-violet-100 px-3 py-2 text-violet-700 disabled:opacity-50">{state.working ? t('auto_1cac8ac7') : t('auto_0e5b2717')}</button>
        <button type="button" disabled={state.working} onClick={() => setConfirmClear(true)} className="rounded-xl bg-white px-3 py-2 disabled:opacity-50">{t('auto_029017be')}</button>
        <button type="button" disabled={state.working} onClick={() => void webUpdateSession.refreshStats()} className="px-2 py-2 text-slate-500">{t('auto_b4828328')}</button>
        {state.stats && !state.stats.offlineReady && <button type="button" disabled={state.working} onClick={() => void webUpdateSession.prepareOffline()} className="px-2 py-2 text-violet-700">{t('auto_71d76ee5')}</button>}
      </div>
      {confirmClear && <div className="mt-3 rounded-xl bg-white p-3">
        <p>{t('auto_90b944be')}</p>
        <div className="mt-2 flex gap-3">
          <button type="button" onClick={() => { setConfirmClear(false); void webUpdateSession.clearRuntime(); }} className="text-violet-700">{t('auto_c1ac3cc2')}</button>
          <button type="button" onClick={() => setConfirmClear(false)}>{t('cancel')}</button>
        </div>
      </div>}
      {state.message && <p role="status" className="mt-2 leading-relaxed text-slate-500">{state.message}</p>}
    </div>
  );
}
