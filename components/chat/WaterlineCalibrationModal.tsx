import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { Message } from '../../types';
import { trackEvent } from '../../utils/analytics';
import { getReliableMemoryPalaceHighWaterMark } from '../../utils/memoryPalace/highWaterMark';
import { formatRangeTimestamp } from '../../utils/memoryPalace/rangeMessagePage';
import { calibrateWaterline, loadCalibrationMemories, WaterlineBusyError, WaterlineChangedError, type CalibrationMemory } from '../../utils/memoryPalace/waterlineCalibration';
import Modal from '../os/Modal';
import { useConfirmDialog } from '../../hooks/useConfirmDialog';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

interface Props {
    charId: string;
    name: string;
    messages: Message[];
    onClose: () => void;
    onSaved: () => void;
}

function preview(message: Message) {
    if (message.type === 'image') return '[图片]';
    if (message.type === 'emoji') return '[表情]';
    if (message.content?.startsWith('data:')) return '[媒体]';
    return message.content || '[' + message.type + ']';
}

export default function WaterlineCalibrationModal({ charId, name, messages, onClose, onSaved }: Props) {
  const { t } = useLanguage();
    const [references, setReferences] = useState<CalibrationMemory[]>([]);
    const [hwm, setHwm] = useState<number | null>(null);
    const [query, setQuery] = useState('');
    const [page, setPage] = useState(0);
    const [selected, setSelected] = useState<Message | null>(null);
    const [error, setError] = useState('');
    const [stale, setStale] = useState(false);
    const [saving, setSaving] = useState(false);
    const [confirming, setConfirming] = useState(false);
    const { requestConfirm, confirmDialog } = useConfirmDialog({ portal: true });
    const busy = useRef(false);
    const mounted = useRef(false);
    useEffect(() => {
        let active = true;
        mounted.current = true;
        Promise.all([loadCalibrationMemories(charId), getReliableMemoryPalaceHighWaterMark(charId)])
            .then(([nodes, boundary]) => {
                if (active) { setReferences(nodes); setHwm(boundary); }
            }).catch(() => {
                if (!active) return;
                setError(t('auto_ca40df30'));
                trackEvent('手动线校准', { 结果: '失败', 原因: '读取失败' });
            });
        return () => { active = false; mounted.current = false; };
    }, [charId]);
    const pending = useMemo(() => hwm === null ? [] : messages.filter(m =>
        m.charId === charId && !m.groupId && m.id > hwm
    ).sort((a, b) => a.id - b.id), [charId, hwm, messages]);
    const matches = useMemo(() => {
        const needle = query.trim().toLocaleLowerCase();
        return (needle ? pending.filter(m => formatRangeTimestamp(m.timestamp).includes(needle) ||
            preview(m).toLocaleLowerCase().includes(needle)) : pending.slice()).reverse();
    }, [pending, query]);
    const through = selected ? pending.findIndex(m => m.id === selected.id) + 1 : 0;
    const describe = (m: Message) => formatRangeTimestamp(m.timestamp) + ' · ' +
        (m.role === 'user' ? '我' : m.role === 'system' ? '系统' : name);
    const save = async () => {
        if (!selected || !through || hwm === null || busy.current || stale) return;
        busy.current = true;
        const reviewedMessages = pending.slice(0, through);
        setConfirming(true);
        const confirmed = await requestConfirm({
            title: tx('确定推进记忆水位线？'),
            variant: 'danger',
            message: <div className="space-y-2">
                <p><b>{name}</b>{' '}{t('auto_21a1c7c8')}{' '}<b>{tx('{through} 条', { through })}</b>{t('auto_dc67a9f4')}</p>
                <blockquote className="border-l-2 pl-3 break-words">{describe(selected)}<br />{preview(selected).slice(0, 160)}</blockquote>
                <p>{t('auto_4caab82c')}</p>
            </div>,
            cancelText: tx('返回核对'),
            confirmText: tx('整段已整理，推进水位'),
            confirmDelaySeconds: 3,
        });
        if (!mounted.current) return;
        setConfirming(false);
        if (!confirmed) { busy.current = false; return; }
        setSaving(true);
        setError('');
        try {
            await calibrateWaterline(charId, hwm, reviewedMessages);
        } catch (e) {
            const changed = e instanceof WaterlineChangedError;
            const locked = e instanceof WaterlineBusyError;
            trackEvent('手动线校准', { 结果: '失败', 原因: changed ? '范围变化' : locked ? '整理中' : '保存失败' });
            if (mounted.current) {
                setStale(changed);
                setError(changed || locked ? e.message : t('auto_1aae87e6'));
                setSaving(false);
            }
            busy.current = false;
            return;
        }
        trackEvent('手动线校准', { 结果: '已校准' });
        onSaved();
    };
    const close = () => {
        if (busy.current) return;
        trackEvent('手动线校准', { 结果: '退出' });
        onClose();
    };
    return <><Modal isOpen={!confirming} title={t('auto_628a1015')} onClose={close} footer={<>
        <button type="button" disabled={saving} onClick={close} className="flex-1 py-3 rounded-2xl bg-slate-100 text-slate-600">{t('auto_6c14bd7f')}</button>
        {selected && <button type="button" disabled={saving || stale || !through} onClick={save}
            className="flex-1 py-3 rounded-2xl bg-violet-700 text-white font-bold disabled:opacity-40">{saving ? t('auto_6644f061') : t('auto_db231917')}</button>}
    </>}>
        <div className="space-y-3 text-sm text-slate-700">
            <h4 className="font-bold">{tx('{name} · 日期最新的宫殿记忆', { name })}</h4>
            {error && <p role="alert" className="text-red-700">{error}</p>}
            {hwm === null ? !error && <p>{t('auto_0fc4578b')}</p> : references.length === 0 ? <p>{t('auto_78770053')}</p> :
                <ol className="space-y-2">{references.map(m => <li key={m.id} className="rounded-xl bg-violet-50 p-3">
                    <div className="text-xs text-violet-700">{new Date(m.createdAt).toLocaleDateString('zh-CN')}</div>
                    <p className="mt-1 whitespace-pre-wrap break-words">{m.content}</p>
                </li>)}</ol>}
            {references.length > 0 && (selected ? <section className="space-y-2">
                <h4 className="font-bold">{t('auto_adab5014')}</h4>
                <p className="text-xs">{describe(selected)}</p>
                <p className="whitespace-pre-wrap break-words">{preview(selected)}</p>
                <p>{tx('从旧水位到这句（含）共 {through} 条，将全部标为已处理。请确认中间的原文都已整理。', { through })}</p>
                <p className="text-xs">{pending[through] ? '下一条待整理 · ' + describe(pending[through]) + ' · ' + preview(pending[through]).slice(0, 100) : t('auto_614750e2')}</p>
                <button type="button" disabled={saving || stale} onClick={() => { setSelected(null); setError(''); }} className="text-violet-700 underline">{t('auto_04f8be83')}</button>
            </section> : <section className="space-y-2">
                <h4 className="font-bold">{t('auto_e5dfa1df')}</h4>
                <p className="text-xs">{t('auto_a94116ac')}</p>
                <input value={query} onChange={e => { setQuery(e.target.value); setPage(0); }} aria-label={t('auto_c4067386')}
                    placeholder={t('auto_d1d82d31')} className="w-full rounded-xl bg-slate-50 text-slate-800 border px-3 py-2"/>
                {matches.slice(page * 25, (page + 1) * 25).map(m => <button type="button" key={m.id} onClick={() => setSelected(m)}
                    className="w-full rounded-xl border bg-white text-left px-3 py-2">
                    <span className="block text-xs text-slate-500">{describe(m)}</span>
                    <span className="line-clamp-2 break-words">{preview(m).slice(0, 200)}</span>
                </button>)}
                {!matches.length && <p>{pending.length ? t('auto_b77a8508') : t('auto_c55b11d3')}</p>}
                {matches.length > 25 && <div className="flex justify-between items-center text-xs">
                    <button disabled={page === 0} className="p-2 disabled:opacity-40" onClick={() => setPage(page - 1)}>{t('auto_6253cbe8')}</button>
                    <span>{page + 1} / {Math.ceil(matches.length / 25)}</span>
                    <button disabled={(page + 1) * 25 >= matches.length} className="p-2 disabled:opacity-40" onClick={() => setPage(page + 1)}>{t('auto_861d6bcd')}</button>
                </div>}
            </section>)}
        </div>
    </Modal>{confirmDialog}</>;
}
