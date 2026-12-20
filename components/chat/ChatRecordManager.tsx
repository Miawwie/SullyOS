import { useLocalBackHandler } from '../../hooks/useLocalBackHandler';
import React, { useEffect, useRef, useState } from 'react';
import Modal from '../os/Modal';
import { useConfirmDialog } from '../../hooks/useConfirmDialog';
import { countChatRecords, importChatRecordText, parseChatRecordText, readChatRecordPage, type RecordOwner } from '../../utils/chatRecordManagement';
import { formatChatTextExport } from '../../utils/chatTextExport';
import { shareOrDownloadFile } from '../../utils/shareExport';
import { trackEvent } from '../../utils/analytics';
import type { Message } from '../../types';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

/** senderNameOf：群聊里每条消息的发言成员名；私聊不传，角色消息统一显示会话名。 */
export default function ChatRecordManager({ owner, name, senderNameOf, onClose, onImported }: { owner: RecordOwner; name: string; senderNameOf?: (m: Message) => string; onClose: () => void; onImported: () => void }) {
  const { t } = useLanguage();
    const [view, setView] = useState(false), [rows, setRows] = useState<Message[]>([]);
    const [bounds, setBounds] = useState<Array<number | undefined>>([undefined]);
    const [page, setPage] = useState(0), [more, setMore] = useState(false), [total, setTotal] = useState<number | null>(null);
    const [busy, setBusy] = useState(false), [loading, setLoading] = useState(false), [status, setStatus] = useState(''), [revision, setRevision] = useState(0);
    useLocalBackHandler(() => { if (!busy) { if (view) setView(false); else onClose(); } return true; }, 70, true);
    const fileInput = useRef<HTMLInputElement>(null);
    const { requestConfirm, confirmDialog } = useConfirmDialog({ portal: true });
    useEffect(() => { let cancelled = false; setTotal(null); countChatRecords(owner).then(n => { if (!cancelled) setTotal(n); }).catch(() => { if (!cancelled) setStatus(t('auto_360650ca')); }); return () => { cancelled = true; }; }, [owner.id, owner.group, revision]);
    useEffect(() => {
        if (!view) return;
        let cancelled = false; setLoading(true); setRows([]);
        readChatRecordPage(owner, bounds[page]).then(result => { if (!cancelled) { setRows(result.messages); setMore(result.hasMore); } }).catch(() => { if (!cancelled) setStatus(t('auto_db94b34f')); }).finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [view, page, owner.id, owner.group, revision]);
    return <>{confirmDialog}<Modal isOpen title={view ? t('auto_63577aaf') : t('auto_b1dc3655')} onClose={() => { if (!busy) onClose(); }}>
        <div className="space-y-4 text-slate-800 [color-scheme:light]">
            <p className="text-sm">{tx('{name} · 共', { name })}{' '}{total === null ? '…' : total}{' '}{tx('条')}</p>
            {status && <p role="status" className="text-sm text-primary">{status}</p>}
            {!view ? <div className="flex flex-col gap-3">
                <button disabled={busy} onClick={() => fileInput.current?.click()} className="p-3 rounded-xl bg-slate-100">{t('auto_31c7546d')}</button>
                <p className="text-xs text-slate-500">{t('auto_bebf2765')}</p>
                <button disabled={busy} className="p-3 rounded-xl bg-slate-100" onClick={async () => {
                    setBusy(true); setStatus(t('auto_5e0aa0b1'));
                    try {
                        const chunks: string[] = []; let before: number | undefined;
                        for (;;) { const result = await readChatRecordPage(owner, before); if (!result.messages.length) break; chunks.unshift(formatChatTextExport(result.messages).replace(/^\uFEFF/, '')); if (!result.hasMore) break; before = result.messages[0].id; }
                        if (!chunks.length) { setStatus(t('auto_1bc60ed3')); return; }
                        const result: string = await shareOrDownloadFile({ content: '\uFEFF' + chunks.join('\n\n'), fileName: `${name.replace(/[\\/:*?"<>|]/g, '_')}_聊天原文.txt`, mimeType: 'text/plain;charset=utf-8', shareTitle: '聊天记录' });
                        setStatus(String(result) === 'cancelled' ? t('auto_c8feb7b4') : t('auto_8ff75cc9'));
                    } catch { setStatus(t('auto_a425c33e')); } finally { setBusy(false); }
                }}>{t('auto_3f9ce99e')}</button>
                <button disabled={busy} className="p-3 rounded-xl bg-primary text-white" onClick={() => { setView(true); trackEvent('查看聊天记录'); }}>{t('auto_63577aaf')}</button>
                <input ref={fileInput} type="file" accept=".txt,text/plain" className="hidden" onChange={async e => {
                    const file = e.target.files?.[0]; e.target.value = ''; if (!file) return;
                    setBusy(true); setStatus('');
                    try {
                        if (file.size > 50 * 1024 * 1024) throw new Error('文件超过 50MB，请分批导入');
                        const text = await file.text(), count = parseChatRecordText(text).length;
                        if (!await requestConfirm({ title: tx('导入聊天记录'), message: tx('向「{name}」追加 {count} 条记录，不覆盖现有记录。重复导入会产生重复记录。', { name, count }), confirmText: tx('确认导入'), variant: 'warning' })) return;
                        await importChatRecordText(owner, text); setStatus(t('auto_2e56f485').split('{count}').join(String(count))); setBounds([undefined]); setPage(0); setRevision(n => n + 1); onImported(); trackEvent('导入聊天记录完成');
                    } catch (e) { setStatus(e instanceof Error ? e.message : t('auto_a01a8d53')); trackEvent('导入聊天记录失败'); } finally { setBusy(false); }
                }} />
            </div> : <>
                <div className="flex items-center gap-3 text-sm"><button disabled={loading || page === 0} onClick={() => setPage(p => p - 1)}>{t('auto_b41561d8')}</button><span>{tx('第 {p} 页 · 每页 50 条', { p: page + 1 })}</span><button disabled={loading || !more} onClick={() => { setBounds(b => [...b.slice(0, page + 1), rows[0].id]); setPage(p => p + 1); }}>{t('auto_67a246a3')}</button><button onClick={() => setView(false)}>{t('auto_9ef07f14')}</button></div>
                <div className="max-h-[55vh] overflow-y-auto space-y-3" key={page}>
                    {loading ? <p>{t('auto_fcabadb2')}</p> : !rows.length ? <p>{t('auto_4f9ba235')}</p> : rows.map(m => <article key={m.id} className="rounded-xl bg-slate-50 p-3"><p className="text-xs text-slate-500">{m.role === 'user' ? t('auto_34f201bc') : m.role === 'assistant' ? (senderNameOf?.(m) || name) : t('auto_1a1f6dff')} · {new Date(m.timestamp).toLocaleString()}</p><p className="whitespace-pre-wrap break-words text-sm mt-2">{m.content.slice(0, 2000)}</p>{m.content.length > 2000 && <details><summary>{t('auto_cf485ca7')}</summary><p className="whitespace-pre-wrap break-words text-sm">{m.content.slice(2000)}</p></details>}</article>)}
                </div>
            </>}
        </div>
    </Modal></>;
}
