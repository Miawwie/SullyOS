import { useLocalBackHandler } from '../../hooks/useLocalBackHandler';
import React, { useEffect, useRef, useState } from 'react';
import Modal from '../os/Modal';
import { checkNativeAlarm, createNativeAlarm } from '../../utils/nativeAlarm';
import { trackDiaryEvent } from '../../utils/analytics';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

export interface AlarmTarget { title: string; date?: string; kind: 'task' | 'anniversary' }
export default function SystemAlarmDialog({ target, onClose, onOpened }: { target: AlarmTarget | null; onClose: () => void; onOpened: () => void }) {
  const { t } = useLanguage();
    const [time, setTime] = useState('09:00');
    const [error, setError] = useState('');
    const [ready, setReady] = useState(false);
    const [busy, setBusy] = useState(false);
    const inFlight = useRef(false);
    useLocalBackHandler(() => { if (!inFlight.current) onClose(); return true; }, 70, !!target);
    useEffect(() => {
        if (!target) return;
        let cancelled = false;
        setReady(false); setError(''); setTime('09:00');
        trackDiaryEvent('打开时光契约系统闹钟', { kind: target.kind });
        void checkNativeAlarm().then(() => { if (!cancelled) setReady(true); }).catch(error => {
            if (!cancelled) { setError(error instanceof Error ? error.message : t('auto_7856bdc5')); trackDiaryEvent('时光契约系统闹钟结果', { outcome: 'unavailable' }); }
        });
        return () => { cancelled = true; };
    }, [target]);
    const submit = async () => {
        if (!target || !ready || inFlight.current) return;
        inFlight.current = true; setBusy(true); setError('');
        try {
            await createNativeAlarm(time, target.title);
            trackDiaryEvent('时光契约系统闹钟结果', { outcome: 'opened' });
            onOpened(); onClose();
        } catch (error) {
            setError(error instanceof Error ? error.message : t('auto_5f4c2371'));
            trackDiaryEvent('时光契约系统闹钟结果', { outcome: 'failed' });
        } finally { inFlight.current = false; setBusy(false); }
    };
    return <Modal isOpen={!!target} title={t('auto_01dcdbe5')} onClose={busy ? () => {} : onClose}
        footer={<div className="w-full space-y-2"><button disabled={!ready || busy || !time} onClick={submit} className="w-full rounded-xl bg-slate-800 text-white py-3 text-sm disabled:opacity-40">{busy ? t('auto_e82601e5') : t('auto_39a38f27')}</button><button disabled={busy} onClick={onClose} className="w-full py-2 text-xs text-slate-500">{t('cancel')}</button></div>}>
        <div className="space-y-4 text-slate-700">
            <p className="text-sm font-semibold break-words">{target?.title}</p>
            <label className="block text-xs">{t('auto_fd3d6bef')}<input aria-label={t('auto_7527626f')} type="time" value={time} onChange={e => setTime(e.target.value)} className="mt-2 block w-full min-w-0 rounded-xl border border-slate-200 bg-white p-3 text-base text-slate-800 [color-scheme:light]" /></label>
            <div className="rounded-xl bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
                {target?.date && <p className="font-semibold mb-1">{tx('条目日期：{p}', { p: target.date.slice(0, 10) })}</p>}
                <p>{t('auto_f156946e')}</p>
                <p className="mt-2">{t('auto_30136a0b')}</p>
            </div>
            {!ready && !error && <p role="status" className="text-xs">{t('auto_c1ac9bca')}</p>}
            {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
        </div>
    </Modal>;
}
