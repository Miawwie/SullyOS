import { trackEvent } from '../../utils/analytics';
import { transferSpaceCharacters } from '../../utils/characterTransfer';
import { useConfirmDialog } from '../../hooks/useConfirmDialog';
import React, { useEffect, useState } from 'react';
import { listUserSpaces, SESSION_SPACE_ID, isUserSpaceDeleting } from '../../utils/userSpaces';
import { MissingCompanionRecordingsError, readSpaceStore } from '../../utils/userSpaceData';
import { openSpaceDB } from '../../utils/db';
import type { CharacterProfile, CharacterGroup } from '../../types';
import { useOS } from '../../context/OSContext';
import { sortCharacterGroups, filterCharactersByGroup, GROUP_FILTER_UNGROUPED } from './CharacterGroupFilter';
import TokenImg from '../os/TokenImg';
import { useLocalBackHandler } from '../../hooks/useLocalBackHandler';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

export default function CharacterLinkActions({ onCreate }: { onCreate: () => void }) {
  const { t } = useLanguage();
    const { requestConfirm, confirmDialog } = useConfirmDialog({ portal: true });
    const [chat, setChat] = useState(false), [memory, setMemory] = useState(false), [remove, setRemove] = useState(false);
    const { addToast } = useOS();
    const spaces = listUserSpaces().filter(s => s.id !== SESSION_SPACE_ID && !isUserSpaceDeleting(s.id));
    const [open, setOpen] = useState(false), [source, setSource] = useState(spaces[0]?.id || '');
    const [chars, setChars] = useState<CharacterProfile[]>([]), [selected, setSelected] = useState<string[]>([]);
    const [groups, setGroups] = useState<CharacterGroup[]>([]);
    const [loading, setLoading] = useState(false);
    const [busy, setBusy] = useState(false), [error, setError] = useState<string | MissingCompanionRecordingsError>('');
    useLocalBackHandler(() => { if (!busy) setOpen(false); return true; }, 60, open);
    useEffect(() => {
        if (!open || !source) return;
        let cancelled = false; setChars([]); setGroups([]); setSelected([]); setError(''); setLoading(true);
        openSpaceDB(source).then(db => Promise.all([readSpaceStore<CharacterProfile>(db, 'characters'), readSpaceStore<CharacterGroup>(db, 'character_groups')])).then(([rows, folders]) => { if (!cancelled) { setChars(rows); setGroups(folders); } }).catch(e => { if (!cancelled) setError(String(e)); }).finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [open, source]);
    const sections = [...sortCharacterGroups(groups).map(g => ({ id: g.id, name: g.name })), { id: GROUP_FILTER_UNGROUPED, name: '未分组' }]
        .map(g => ({ ...g, characters: filterCharactersByGroup(chars, groups, g.id) })).filter(g => g.characters.length);
    const toggle = (ids: string[], checked: boolean) => {
        setError('');
        setSelected(old => checked ? [...new Set([...old, ...ids])] : old.filter(id => !ids.includes(id)));
    };
    const inherit = async (skipMissingVoices = false) => {
        setBusy(true);
        try {
            if (remove && !await requestConfirm({ title: tx('复制后删除来源角色'), message: tx('复制成功后，将删除来源用户下所选角色。未勾选的聊天和记忆不会复制。请确认已选择需要保留的内容。'), confirmText: tx('确认复制并删除'), confirmDelaySeconds: 5, variant: 'danger' })) return;
            setError('');
            const result = await transferSpaceCharacters(source, selected, { chat, memory, remove, skipMissingVoices });
            trackEvent('跨用户角色载入完成');
            if (result.retained) {
                trackEvent('跨用户来源角色删除失败');
                await requestConfirm({ title: tx('复制成功，来源未删除'), message: tx('来源角色删除未完成，源角色已保留。请勿重复复制；可稍后在来源用户中删除角色。'), confirmText: tx('知道了'), variant: 'warning' });
            }
            addToast(t('auto_9c4f7948'), 'success');
            window.location.reload();
        } catch (e) {
            trackEvent('跨用户角色载入失败');
            setError(e instanceof MissingCompanionRecordingsError ? e : e instanceof Error ? e.message : t('auto_62f78e38'));
        } finally {
            setBusy(false);
        }
    };
    return <>{confirmDialog}<div className="shrink-0"><button onClick={onCreate} className="w-full py-4 rounded-3xl border border-dashed border-primary/35 text-primary/70 text-sm bg-white/50 hover:bg-white transition-colors flex items-center justify-center gap-2">
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" /></svg>{t('auto_5d017e99')}</button>
        {spaces.length > 0 && <div className="text-center mt-1"><button onClick={() => { setChat(false); setMemory(false); setRemove(false); setOpen(true); trackEvent('打开跨用户角色载入'); }} className="px-3 py-2 text-xs text-primary/70 hover:text-primary transition-colors">{t('auto_fe015590')}</button></div>}
        </div>
        {open && <div role="dialog" aria-modal="true" aria-label={t('auto_ad9d40c8')} className="fixed inset-0 z-[200] bg-black/40 flex items-center justify-center p-5">
            <div className="w-full max-w-md bg-white rounded-2xl p-5 space-y-4 max-h-[80vh] overflow-y-auto">
                <h2 className="font-bold">{t('auto_ad9d40c8')}</h2>
                <p className="text-xs text-slate-500 leading-relaxed">{t('auto_460a1f4a')}</p>
                <select aria-label={t('auto_2999af2d')} disabled={busy} value={source} onChange={e => { setSource(e.target.value); setSelected([]); setChars([]); setLoading(true); }} className="w-full p-2 border rounded-xl">{spaces.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
                {loading && <p className="text-sm text-slate-400">{t('auto_88d695c5')}</p>}
                {!loading && chars.length > 0 && <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" disabled={busy} checked={selected.length === chars.length} ref={el => { if (el) el.indeterminate = selected.length > 0 && selected.length < chars.length; }} onChange={e => toggle(chars.map(c => c.id), e.target.checked)} />{t('auto_3e26ad94')}{' '}<span className="ml-auto text-xs text-slate-400">{tx('已选 {length} / {length2}', { length: selected.length, length2: chars.length })}</span></label>}
                {sections.map(section => {
                    const count = section.characters.filter(c => selected.includes(c.id)).length;
                    return <section key={section.id} className="border-t border-slate-100 pt-3">
                        <label className="flex items-center gap-2 text-xs font-medium text-slate-500"><input type="checkbox" aria-label={t('auto_9bdb1c6e').split('{name}').join(String(section.name))} disabled={busy} checked={count === section.characters.length} ref={el => { if (el) el.indeterminate = count > 0 && count < section.characters.length; }} onChange={e => toggle(section.characters.map(c => c.id), e.target.checked)} />{section.name}<span className="ml-auto">{count} / {section.characters.length}</span></label>
                        {section.characters.map(c => <label key={c.id} className="flex gap-3 items-center py-2 pl-4"><input type="checkbox" disabled={busy} checked={selected.includes(c.id)} onChange={e => toggle([c.id], e.target.checked)} /><TokenImg value={c.avatar} className="w-9 h-9 rounded-full object-cover" /><span>{c.name}</span></label>)}
                    </section>;
                })}
                {!loading && !error && !chars.length && <p className="text-sm text-slate-400">{t('auto_b8177d63')}</p>}
                <label className="flex gap-2 text-sm"><input type="checkbox" disabled={busy} checked={chat} onChange={e => setChat(e.target.checked)} />{t('auto_89176272')}</label>
                <label className="flex gap-2 text-sm"><input type="checkbox" disabled={busy} checked={memory} onChange={e => setMemory(e.target.checked)} />{t('auto_e45fee7c')}</label>
                <label className="flex gap-2 text-sm text-red-600"><input type="checkbox" disabled={busy} checked={remove} onChange={e => setRemove(e.target.checked)} />{t('auto_b67b16d7')}</label>
                {error && <p role="alert" className="text-xs text-red-600">{typeof error === 'string' ? error : error.message}</p>}
                {error instanceof MissingCompanionRecordingsError && (
                    remove ? <p className="text-xs text-slate-600">{t('auto_0578fd41')}</p>
                        : <button disabled={busy || loading} onClick={() => inherit(true)} className="w-full rounded-xl border border-primary/35 py-2 text-sm text-primary">{t('auto_bb9ad5df')}</button>
                )}
                <div className="flex gap-3"><button disabled={busy} onClick={() => setOpen(false)} className="flex-1 py-2 rounded-xl bg-slate-100">{t('cancel')}</button><button disabled={busy || loading || !selected.length} className="flex-1 py-2 rounded-xl bg-primary text-white disabled:opacity-40" onClick={() => inherit()}>{busy ? t('auto_8887cf29') : t('auto_e70d0f4f').split('{length}').join(String(selected.length))}</button></div>
            </div>
        </div>}</>;
}
