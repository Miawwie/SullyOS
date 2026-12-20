import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, DownloadSimple, LockSimple, UploadSimple, UserCircle } from '@phosphor-icons/react';
import { DB } from '../../../utils/db';
import { storyTheaterThreadId } from '../../../utils/storyTheater';
import TokenImg from '../../os/TokenImg';
import type { CharacterProfile, StoryTheaterEntry, StoryTheaterMask, StoryTheaterPreset, UserProfile } from '../../../types';
import { dedupeTheaterWorldbooks, downloadStoryPreset, estimateStoryTokens, getPresetPromptStats, resolveStoryPresetDocument, resolveStoryTheaterMask, hasStoryTheaterParticipant } from '../../../utils/storyTheater';
import { useLanguage } from '../../../context/LanguageContext';
import { tx } from '../../../context/LanguageContext';

interface Props {
    initial: StoryTheaterEntry;
    characters: CharacterProfile[];
    user: UserProfile;
    masks: StoryTheaterMask[];
    maskLocked: boolean;
    presets: StoryTheaterPreset[];
    onCancel: () => void;
    onManualArchive: (entry: StoryTheaterEntry) => Promise<StoryTheaterEntry>;
    onSave: (entry: StoryTheaterEntry) => Promise<void> | void;
    onImportPreset: (file: File) => Promise<StoryTheaterPreset | null>;
    onEditPreset: (preset: StoryTheaterPreset, draft: StoryTheaterEntry) => void;
    onOpenMaskBox: (draft: StoryTheaterEntry) => void;
}

const Toggle: React.FC<{ value: boolean; onChange: (value: boolean) => void; label?: string }> = ({ value, onChange, label }) => <button type='button' aria-label={label} aria-pressed={value} onClick={() => onChange(!value)} className={`w-11 h-6 shrink-0 rounded-full p-1 transition-colors ${value ? 'bg-violet-600' : 'bg-slate-200'}`}><span className={`block w-4 h-4 rounded-full bg-white transition-transform ${value ? 'translate-x-5' : ''}`} /></button>;

const StoryTheaterEditor: React.FC<Props> = ({ initial, characters, user, masks, maskLocked, presets, onCancel, onSave, onManualArchive, onImportPreset, onEditPreset, onOpenMaskBox }) => {
  const { t } = useLanguage();
    const [draft, setDraft] = useState<StoryTheaterEntry>({ ...initial });
    const [saving, setSaving] = useState(false);
    const [summarizing, setSummarizing] = useState(false);
    const summaryLock = useRef(false);
    const [summaryError, setSummaryError] = useState('');
    const [pendingLayers, setPendingLayers] = useState<number | null>(null);
    const [hasCompleteReply, setHasCompleteReply] = useState(false);
    useEffect(() => {
        let cancelled = false;
        void DB.getMessagesByCharId(storyTheaterThreadId(initial.id), true).then(rows => {
            if (cancelled) return;
            const pending = rows.filter(row => row.metadata?.source === 'story_theater' && !row.metadata.theaterArchived).sort((a, b) => a.id - b.id);
            setPendingLayers(pending.length);
            setHasCompleteReply(pending[pending.length - 1]?.role === 'assistant');
        }).catch(() => { if (!cancelled) setSummaryError('剧情读取失败，请重新打开'); });
        return () => { cancelled = true; };
    }, [initial.id, initial.updatedAt]);
    const summarize = async () => {
        if (summaryLock.current || saving) return;
        summaryLock.current = true; setSummarizing(true); setSummaryError('');
        try { setDraft(await onManualArchive(draft)); setPendingLayers(0); }
        catch (error) { setSummaryError(error instanceof Error ? error.message : '总结失败，原文已保留'); }
        finally { summaryLock.current = false; setSummarizing(false); }
    };
    const fileInput = useRef<HTMLInputElement>(null);
    const titleInput = useRef<HTMLInputElement>(null);
    const actors = useMemo(() => characters.filter(char => draft.characterIds.includes(char.id)), [characters, draft.characterIds]);
    const resolvedMask = useMemo(() => resolveStoryTheaterMask(draft.mask, user, characters, masks), [characters, draft.mask, masks, user]);
    const memoryParticipants = useMemo(() => {
        const participantIds = new Set(draft.characterIds);
        if (draft.mask?.type === 'character') participantIds.add(draft.mask.id);
        return characters.filter(char => participantIds.has(char.id));
    }, [characters, draft.characterIds, draft.mask]);
    const books = useMemo(() => dedupeTheaterWorldbooks(memoryParticipants), [memoryParticipants]);
    const canStart = hasStoryTheaterParticipant(draft, characters);
    const preset = presets.find(item => item.id === draft.presetId) || presets[0] || null;
    const effectivePreset = preset ? { ...preset, document: resolveStoryPresetDocument(preset, draft.presetOverride) } : null;
    const presetStats = getPresetPromptStats(effectivePreset);

    const update = <K extends keyof StoryTheaterEntry>(key: K, value: StoryTheaterEntry[K]) => setDraft(current => ({ ...current, [key]: value, updatedAt: Date.now() }));
    const toggleCharacter = (char: CharacterProfile) => setDraft(current => {
        const adding = !current.characterIds.includes(char.id);
        const characterIds = adding ? [...current.characterIds, char.id] : current.characterIds.filter(id => id !== char.id);
        const remaining = characters.filter(item => characterIds.includes(item.id) || (current.mask?.type === 'character' && current.mask.id === item.id));
        const validBooks = new Set(dedupeTheaterWorldbooks(remaining).map(book => book.id));
        return {
            ...current,
            characterIds,
            selectedWorldbookIds: adding ? Array.from(new Set([...current.selectedWorldbookIds, ...(char.mountedWorldbooks || []).map(book => book.id)])) : current.selectedWorldbookIds.filter(id => validBooks.has(id)),
            characterContextLimits: { ...current.characterContextLimits, ...(adding && !current.characterContextLimits[char.id] ? { [char.id]: 100 } : {}) },
            updatedAt: Date.now(),
        };
    });
    const tokenPreview = useMemo(() => {
        const actorText = [resolvedMask.name, resolvedMask.description, resolvedMask.coreInstruction, resolvedMask.worldview, ...actors.map(char => [char.name, char.systemPrompt, char.worldview, draft.carryCharacterMemory ? JSON.stringify(char.memories || []) : ''].join('\n'))].join('\n');
        const bookText = books.filter(book => draft.selectedWorldbookIds.includes(book.id)).map(book => book.content).join('\n');
        const presetText = effectivePreset ? effectivePreset.document.prompts.filter(prompt => prompt.enabled).map(prompt => prompt.content).join('\n') : '';
        const archiveText = draft.archives.map(archive => archive.summary || '').join('\n');
        return { actor: estimateStoryTokens(actorText), book: estimateStoryTokens(bookText), preset: estimateStoryTokens(presetText), archive: estimateStoryTokens(archiveText) };
    }, [actors, books, draft, effectivePreset, resolvedMask]);
    const save = async () => {
        if (summaryLock.current || saving || !draft.title.trim() || !canStart) return;
        setSaving(true);
        const archiveAfter = Math.max(2, Math.min(200, Number(draft.archiveAfter) || 40));
        const archiveKeepRecent = Math.max(1, Math.min(archiveAfter - 1, Number(draft.archiveKeepRecent) || 5));
        try { await onSave({ ...draft, title: draft.title.trim(), premise: draft.premise.trim(), carryCharacterMemory: draft.writesToCharacterMemory || draft.carryCharacterMemory, archiveAfter, archiveKeepRecent, presetId: preset?.id || presets[0]?.id, presetOverride: draft.presetOverride ?? (preset?.builtIn ? preset.document : undefined), updatedAt: Date.now() }); }
        finally { setSaving(false); }
    };

    return <div className='h-full w-full flex flex-col bg-stone-100 text-slate-800'>
        <header className='story-safe-header shrink-0 border-b border-slate-200'>
            <div className='h-16 px-4 flex items-center gap-3'>
                <button disabled={summarizing} onClick={onCancel} className='w-9 h-9 rounded-full grid place-items-center'><ArrowLeft size={20} /></button>
                <div><div className='text-[9px] tracking-[.24em] uppercase font-bold text-violet-500'>Story setup</div><div className='font-semibold'>{initial.title ? t('auto_5ace6965') : t('auto_4a43d912')}</div></div>
                <button onClick={save} disabled={saving || summarizing || !draft.title.trim() || !canStart} className='ml-auto h-9 px-4 rounded-full bg-slate-900 text-white text-xs font-bold disabled:opacity-30'>{saving ? t('auto_a032e8fd') : t('auto_d59baf58')}</button>
            </div>
        </header>
        <main className='story-page-scroll flex-1 overflow-y-auto px-5 py-6 pb-28'><fieldset disabled={summarizing} className='min-w-0 max-w-2xl mx-auto space-y-8'>
            <section>
                <div className='text-[9px] tracking-[.22em] uppercase font-bold text-violet-500'>01 / Story</div>
                <label className='block mt-2'><span className='text-[10px] font-bold text-slate-500'>{t('auto_d0b6fb1d')}</span><input ref={titleInput} value={draft.title} onChange={event => update('title', event.target.value)} placeholder={t('auto_cf77286f')} className='mt-1 w-full bg-transparent text-3xl font-serif font-semibold outline-none placeholder:text-slate-300' /></label>
                <label className='block mt-5'><span className='text-[10px] font-bold text-slate-500'>{t('auto_750730f6')}</span><textarea value={draft.premise} onChange={event => update('premise', event.target.value)} placeholder={t('auto_3177f974')} className='mt-2 w-full min-h-28 p-4 rounded-2xl bg-white border border-slate-200 text-sm leading-7 resize-y outline-none' /></label>
                <div className='mt-5'><div className='text-[10px] font-bold text-slate-500'>{t('auto_87477ac7')}</div><div className='mt-2 grid grid-cols-2 p-1 rounded-xl bg-slate-200'><button disabled={maskLocked} onClick={() => update('openingMode', 'user')} className={`py-2.5 rounded-lg text-[11px] font-bold disabled:opacity-60 ${(draft.openingMode || 'user') === 'user' ? 'bg-white shadow-sm text-violet-700' : 'text-slate-500'}`}>{t('auto_7f545692')}</button><button disabled={maskLocked} onClick={() => update('openingMode', 'assistant')} className={`py-2.5 rounded-lg text-[11px] font-bold disabled:opacity-60 ${draft.openingMode === 'assistant' ? 'bg-white shadow-sm text-violet-700' : 'text-slate-500'}`}>{t('auto_992f53ad')}</button></div><p className='mt-2 text-[10px] text-slate-400'>{draft.openingMode === 'assistant' ? t('auto_26d83ed6') : t('auto_c8a560e2')}</p></div>
            </section>
            <section className='pt-6 border-t border-slate-200'>
                <div className='text-[9px] tracking-[.22em] uppercase font-bold text-violet-500'>02 / Cast</div><h2 className='mt-1 text-lg font-semibold'>{t('auto_02b877ef')}</h2>
                <p className='text-[11px] text-slate-500'>{t('auto_058243b3')}</p>
                <button disabled={maskLocked || draft.writesToCharacterMemory} onClick={() => onOpenMaskBox(draft)} className='mt-4 w-full p-4 rounded-2xl bg-slate-900 text-white flex items-center gap-3 text-left disabled:cursor-not-allowed'>
                    {resolvedMask.avatar ? <TokenImg value={resolvedMask.avatar} alt='' className='w-11 h-11 rounded-full object-cover' /> : <span className='w-11 h-11 rounded-full bg-white/10 grid place-items-center'><UserCircle size={24} /></span>}
                    <span className='min-w-0 flex-1'><span className='block text-[9px] uppercase tracking-[.18em] text-violet-200'>{t('auto_5630b886')}</span><strong className='block mt-1 text-sm truncate'>{resolvedMask.selection.type === 'user' ? t('auto_24f3c197') : resolvedMask.name}</strong><span className='block mt-1 text-[9px] text-slate-300 truncate'>{resolvedMask.selection.type === 'user' ? t('auto_7cd9f516') : resolvedMask.selection.type === 'character' ? t('auto_4f8aa23a') : t('auto_bcd26e51')}</span></span>
                    <span className='text-[10px] font-bold text-violet-200'>{draft.writesToCharacterMemory ? <span className='inline-flex items-center gap-1'><LockSimple size={13} />{t('auto_66eae13b')}</span> : maskLocked ? <span className='inline-flex items-center gap-1'><LockSimple size={13} />{t('auto_b22aad41')}</span> : t('auto_fe029a9f')}</span>
                </button>
                {(maskLocked || draft.writesToCharacterMemory) && <p className='mt-2 text-[10px] leading-5 text-slate-500'>{draft.writesToCharacterMemory ? t('auto_2a4629cc') : t('auto_9c188d07')}</p>}
                <div className='mt-4 grid grid-cols-2 gap-2.5'>{characters.map(char => { const selected = draft.characterIds.includes(char.id); const isMask = draft.mask?.type === 'character' && draft.mask.id === char.id; return <button key={char.id} disabled={isMask} onClick={() => toggleCharacter(char)} className={`flex items-center gap-3 p-3 rounded-2xl border text-left disabled:opacity-45 ${selected ? 'bg-violet-50 border-violet-300' : 'bg-white border-slate-200'}`}><TokenImg value={char.avatar} alt='' className='w-10 h-10 rounded-full object-cover' /><span className='min-w-0 flex-1'><span className='block text-sm font-semibold truncate'>{char.name}</span>{isMask && <span className='block text-[9px] text-violet-500'>{t('auto_02b35156')}</span>}</span><span className={`w-4 h-4 rounded-full border-2 ${selected ? 'bg-violet-600 border-violet-600' : 'border-slate-300'}`} /></button>; })}</div>
            </section>
            <section className='pt-6 border-t border-slate-200'>
                <div className='text-[9px] tracking-[.22em] uppercase font-bold text-violet-500'>03 / Memory</div><h2 className='mt-1 text-lg font-semibold'>{t('auto_b2c0dc8a')}</h2>
                <div className='mt-4 grid grid-cols-2 p-1 rounded-xl bg-slate-200'><button disabled={maskLocked} onClick={() => setDraft(current => ({ ...current, mask: { type: 'user' }, writesToCharacterMemory: true, carryCharacterMemory: true, updatedAt: Date.now() }))} className={`py-3 rounded-lg text-[11px] font-bold disabled:opacity-35 ${draft.writesToCharacterMemory ? 'bg-white shadow-sm text-violet-700' : 'text-slate-500'}`}>{t('auto_1b960ba0')}</button><button disabled={maskLocked} onClick={() => setDraft(current => ({ ...current, writesToCharacterMemory: false, carryCharacterMemory: false, updatedAt: Date.now() }))} className={`py-3 rounded-lg text-[11px] font-bold disabled:opacity-35 ${!draft.writesToCharacterMemory ? 'bg-white shadow-sm text-violet-700' : 'text-slate-500'}`}>{t('auto_2955a649')}</button></div>
                {maskLocked && <p className='mt-2 text-[10px] text-slate-400'>{t('auto_19c99c52')}</p>}
                {draft.writesToCharacterMemory ? <div className='mt-5 p-4 rounded-2xl bg-amber-50 border border-amber-200'>
                    <div className='text-xs font-bold text-amber-800'>{t('auto_465146a0')}</div>
                    <p className='mt-1 text-[10px] leading-5 text-amber-700'>{t('auto_f5adcb24')}</p>
                    <p className='mt-2 text-[10px] leading-5 text-amber-700'>{t('auto_6652ef0f')}</p>
                    <p className='mt-2 pt-2 border-t border-amber-200 text-[10px] leading-5 font-semibold text-amber-800'>{t('auto_330bbe0b')}</p>
                </div> : <div className='mt-5 space-y-5'>
                    <div className='py-3 border-y border-slate-200 flex items-center justify-between gap-3'><div><div className='text-sm font-semibold'>{t('auto_245d9749')}</div><p className='mt-1 text-[10px] leading-5 text-slate-500'>{t('auto_de5d1d6c')}</p></div><span className='shrink-0 px-2 py-1 rounded-full bg-slate-200 text-[9px] font-bold text-slate-500'>{t('auto_6c14bd7f')}</span></div>
                    <div className='flex items-start justify-between gap-5'><div><div className='text-sm font-semibold'>{t('auto_940fb34c')}</div><p className='mt-1 text-[10px] text-slate-500'>{t('auto_a835adf9')}</p></div><Toggle value={draft.carryCharacterMemory} onChange={value => update('carryCharacterMemory', value)} /></div>
                    {draft.carryCharacterMemory && <div className='space-y-2'>{memoryParticipants.map(char => <label key={char.id} className='flex items-center gap-3 text-xs'><span className='flex-1 truncate'>{char.name}{draft.mask?.type === 'character' && draft.mask.id === char.id ? t('auto_6026fe20') : ''}{' '}{tx('最近原文')}</span><input type='number' min={0} max={500} value={draft.characterContextLimits[char.id] ?? 100} onChange={event => update('characterContextLimits', { ...draft.characterContextLimits, [char.id]: Math.max(0, Math.min(500, Number(event.target.value) || 0)) })} className='w-20 px-3 py-2 rounded-xl bg-white border border-slate-200 text-right' /><span className='text-slate-400'>{t('auto_bce2ef61')}</span></label>)}</div>}
                    <div><div className='text-sm font-semibold'>{t('auto_a4edb905')}</div><div className='mt-2 grid grid-cols-3 p-1 rounded-xl bg-slate-200'>
                        {(['summary', 'vector', 'manual'] as const).map(mode => <button key={mode} disabled={summarizing} onClick={() => setDraft(current => ({ ...current, archiveMode: mode === 'manual' ? 'manual' : 'auto', archiveStrategy: mode === 'vector' ? 'vector' : 'summary' }))} className={`py-2 rounded-lg text-[11px] font-bold ${(draft.archiveMode === 'manual' ? mode === 'manual' : mode === draft.archiveStrategy) ? 'bg-white shadow-sm' : 'text-slate-500'}`}>{mode === 'summary' ? t('auto_361c74a6') : mode === 'vector' ? t('auto_986d8c6b') : t('auto_b7ec71ab')}</button>)}
                    </div></div>
                    {draft.archiveMode === 'manual' ? <div className='space-y-3'>
                        <p className='text-[10px] leading-5 text-slate-500'>{t('auto_1b9ea99b')}</p>
                        <p className='text-xs text-slate-600'>{pendingLayers === null ? t('auto_607090b1') : pendingLayers + ' 层未归档'}{tx('（一条输入或回复算一层）')}</p>
                        <button onClick={() => void summarize()} disabled={summarizing || saving || !pendingLayers || !hasCompleteReply || !draft.title.trim()} className='w-full py-3 rounded-xl bg-violet-600 text-white text-xs font-bold disabled:opacity-40'>{summarizing ? t('auto_cf3be4e0') : t('auto_b7ec71ab')}</button>
                        {!!pendingLayers && !hasCompleteReply && <p className='text-[10px] text-slate-500'>{t('auto_ff2308d7')}</p>}
                        {summaryError && <p role='alert' className='text-xs text-red-600'>{summaryError}</p>}
                    </div> : <>
                    <div className='grid grid-cols-2 gap-3'>
                        <label><span className='block mb-2 text-[10px] text-slate-500'>{t('auto_1c7604b6')}</span><input type='number' min={2} max={200} value={draft.archiveAfter} onChange={event => update('archiveAfter', Number(event.target.value))} className='w-full px-3 py-2.5 rounded-xl bg-white border border-slate-200 text-sm' /></label>
                        <label><span className='block mb-2 text-[10px] text-slate-500'>{t('auto_222189c1')}</span><input type='number' min={1} max={Math.max(1, Number(draft.archiveAfter) - 1)} value={draft.archiveKeepRecent ?? 5} onChange={event => update('archiveKeepRecent', Number(event.target.value))} className='w-full px-3 py-2.5 rounded-xl bg-white border border-slate-200 text-sm' /></label>
                    </div>
                    <p className='text-[10px] leading-5 text-slate-500'>{t('auto_23ae5bb2')}</p>
                    </>}
                </div>}
            </section>
            <section className='pt-6 border-t border-slate-200'>
                <div className='text-[9px] tracking-[.22em] uppercase font-bold text-violet-500'>04 / Lore</div><h2 className='mt-1 text-lg font-semibold'>{t('auto_992b3b1c')}</h2><p className='text-[10px] text-slate-500'>{t('auto_83ed0c6f')}</p>
                <div className='mt-3 divide-y divide-slate-100 border-y border-slate-200'>{books.length === 0 ? <div className='py-6 text-center text-xs text-slate-400'>{t('auto_c35aa926')}</div> : books.map(book => { const selected = draft.selectedWorldbookIds.includes(book.id); return <button key={book.id} onClick={() => update('selectedWorldbookIds', selected ? draft.selectedWorldbookIds.filter(id => id !== book.id) : [...draft.selectedWorldbookIds, book.id])} className='w-full py-3 flex items-center gap-3 text-left'><span className={`w-4 h-4 rounded border text-[10px] text-center text-white ${selected ? 'bg-violet-600 border-violet-600' : 'border-slate-300'}`}>{selected ? '✓' : ''}</span><span className='min-w-0'><span className='block text-xs font-semibold truncate'>{book.title}</span><span className='block text-[9px] text-slate-400'>{book.category || t('auto_b28f13ea')}</span></span></button>; })}</div>
            </section>
            <section className='pt-6 border-t border-slate-200'>
                <div className='text-[9px] tracking-[.22em] uppercase font-bold text-violet-500'>05 / Preset</div><h2 className='mt-1 text-lg font-semibold'>{t('auto_729bc34c')}</h2><p className='text-[10px] text-slate-500'>{t('auto_3bb07e01')}</p>
                <div className='mt-3 flex gap-2'><select value={preset?.id || ''} onChange={event => setDraft(current => ({ ...current, presetId: event.target.value, presetOverride: undefined, updatedAt: Date.now() }))} className='min-w-0 flex-1 px-3 py-3 rounded-xl bg-white border border-slate-200 text-xs'>{presets.map(item => <option key={item.id} value={item.id}>{item.id === preset?.id ? effectivePreset?.document.name || item.name : item.name}</option>)}</select><button onClick={() => fileInput.current?.click()} className='w-11 rounded-xl bg-white border border-slate-200 grid place-items-center'><UploadSimple size={18} /></button><button disabled={!preset} onClick={() => { if (effectivePreset) void downloadStoryPreset(effectivePreset); }} className='w-11 rounded-xl bg-white border border-slate-200 grid place-items-center disabled:opacity-30'><DownloadSimple size={18} /></button></div>
                <input ref={fileInput} type='file' accept='.json,.png,application/json,image/png' className='hidden' onChange={async event => { const file = event.target.files?.[0]; event.currentTarget.value = ''; if (!file) return; const imported = await onImportPreset(file); if (imported) setDraft(current => ({ ...current, presetId: imported.id, presetOverride: undefined, updatedAt: Date.now() })); }} />
                {preset && <div className='mt-3 flex items-center justify-between'><span className='text-[10px] text-slate-500'>{tx('启用 {enabled}/{total} 条 · 按当前顺序与插入位置发送', { enabled: presetStats.enabled, total: presetStats.total })}</span><button onClick={() => onEditPreset(preset, draft)} className='text-[10px] font-bold text-violet-600'>{t('auto_8fd8432a')}</button></div>}
                <div className='mt-5 pt-4 border-t border-slate-200'>
                    <div className='flex items-start justify-between gap-5'>
                        <div><div className='text-sm font-semibold'>{t('auto_3078962c')}</div><p className='mt-1 text-[10px] leading-5 text-slate-500'>{t('auto_63aa5d64')}</p></div>
                        <Toggle label={t('auto_3078962c')} value={draft.omitSamplingParams === true} onChange={value => update('omitSamplingParams', value)} />
                    </div>
                    {draft.omitSamplingParams && <p className='mt-3 border-l-2 border-amber-400 pl-3 text-[10px] leading-5 text-amber-700'>{t('auto_2e0db5f5')}</p>}
                </div>
                <div className='mt-5 pt-4 border-t border-slate-200'>
                    <div className='flex items-start justify-between gap-5'>
                        <div><div className='text-sm font-semibold'>{t('auto_664c9554')}</div><p className='mt-1 text-[10px] leading-5 text-slate-500'>{t('auto_0cbfe9fd')}</p></div>
                        <Toggle label={t('auto_664c9554')} value={draft.forceUserLastMessage === true} onChange={value => update('forceUserLastMessage', value)} />
                    </div>
                    {draft.forceUserLastMessage && <p className='mt-3 border-l-2 border-amber-400 pl-3 text-[10px] leading-5 text-amber-700'>{t('auto_42212a03')}</p>}
                </div>
            </section>
            <section className='pt-6 border-t border-slate-200'>
                <div className='text-[9px] tracking-[.22em] uppercase font-bold text-violet-500'>06 / Budget</div>
                <div className='mt-2 flex items-end justify-between gap-4'><div><h2 className='text-lg font-semibold'>{t('auto_4b9c3ce8')}</h2><p className='mt-1 text-[10px] leading-5 text-slate-500'>{t('auto_76396b24')}</p></div><strong className='text-2xl font-serif'>{Object.values(tokenPreview).reduce((sum, value) => sum + value, 0).toLocaleString()}</strong></div>
                <div className='mt-4 grid grid-cols-4 gap-2'>{Object.entries({ '角色': tokenPreview.actor, '世界书': tokenPreview.book, '预设': tokenPreview.preset, '归档': tokenPreview.archive }).map(([label, value]) => <div key={label} className='py-3 rounded-xl bg-white border border-slate-200 text-center'><div className='text-[9px] text-slate-400'>{label}</div><div className='mt-1 text-xs font-bold'>{value.toLocaleString()}</div></div>)}</div>
            </section>
            <div className='space-y-3'>
                {!draft.title.trim() && <button type='button' onClick={() => {
                    titleInput.current?.focus({ preventScroll: true });
                    titleInput.current?.scrollIntoView({ block: 'center' });
                }} className='block w-full py-2 text-center text-xs font-semibold text-violet-600 underline underline-offset-4'>{t('auto_6c02c5ce')}</button>}
                <button onClick={save} disabled={saving || !draft.title.trim() || !canStart} className='w-full py-4 rounded-2xl bg-slate-900 text-white text-sm font-bold disabled:opacity-30'>{saving ? t('auto_397ac532') : t('auto_3f7b24b9')}</button>
            </div>
        </fieldset></main>
    </div>;
};

export default StoryTheaterEditor;
