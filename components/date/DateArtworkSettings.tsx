import React, { useRef, useState } from 'react';
import { useOS } from '../../context/OSContext';
import type { CharacterProfile } from '../../types';
import { useConfirmDialog } from '../../hooks/useConfirmDialog';
import { useLocalBackHandler } from '../../hooks/useLocalBackHandler';
import { processImageToBlob } from '../../utils/file';
import { putImageBlob } from '../../utils/blobRef';
import Modal from '../os/Modal';
import TokenImg from '../os/TokenImg';
import Section from './DateSettingsSection';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

const EMOTIONS: Record<string, string> = { normal: '平静', happy: '开心', angry: '生气', sad: '难过', shy: '害羞' };
type ImageTarget = { kind: 'background' } | { kind: 'entryBackground' } | { kind: 'sprite'; key: string; skinId: string | null };
const spriteLabels: Record<string, string> = { ...EMOTIONS, default: '默认' };
const field = 'min-w-0 w-full px-3 py-3 bg-slate-100 text-slate-800 rounded-xl text-sm outline-none focus:ring-1 focus:ring-primary/30';
const secondary = 'min-h-11 px-3 py-2 rounded-xl bg-slate-100 text-slate-600 text-xs font-medium';

/** Keep the existing role / skin fields; one image chooser for local files and URLs. */
export default function DateArtworkSettings({ char }: { char: CharacterProfile }) {
  const { t } = useLanguage();
    const { updateCharacter, addToast } = useOS();
    const { requestConfirm, confirmDialog } = useConfirmDialog({ portal: true });
    const [skinPickerOpen, setSkinPickerOpen] = useState(false);
    const [creatingSkin, setCreatingSkin] = useState(false);
    const skinPickerId = React.useId();
    const skinTrigger = useRef<HTMLButtonElement>(null);
    const skinPicker = useRef<HTMLDivElement>(null);
    const [skinName, setSkinName] = useState('');
    const [emotionName, setEmotionName] = useState('');
    const [target, setTarget] = useState<ImageTarget | null>(null);
    const [urlMode, setUrlMode] = useState(false);
    const [url, setUrl] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [artOpen, setArtOpen] = useState(false);
    const fileInput = useRef<HTMLInputElement>(null);
    const dialogContent = useRef<HTMLDivElement>(null);
    const trigger = useRef<HTMLElement | null>(null);
    const skin = char.dateSkinSets?.find(item => item.id === char.activeSkinSetId);
    const editingId = skin?.id || null;
    const sprites = skin?.sprites || char.sprites || {};
    const keys = [...new Set([...Object.keys(EMOTIONS), ...(char.customDateSprites || []), ...Object.keys(sprites)])].filter(key => key !== 'chibi');
    const closeSkinPicker = () => { setSkinPickerOpen(false); setCreatingSkin(false); skinTrigger.current?.focus({ preventScroll: true }); };
    useLocalBackHandler(() => { closeSkinPicker(); return true; }, 55, skinPickerOpen);
    const selectSkin = (id: string | null) => {
        updateCharacter(char.id, { activeSkinSetId: id || undefined });
        closeSkinPicker();
    };
    const close = () => { if (!busy) { setTarget(null); trigger.current?.focus({ preventScroll: true }); } };
    useLocalBackHandler(() => { close(); return true; }, 60, !!target);
    const chooseImage = (next: ImageTarget) => {
        trigger.current = document.activeElement as HTMLElement;
        setTarget(next); setUrl(''); setUrlMode(false); setError('');
        requestAnimationFrame(() => dialogContent.current?.querySelector<HTMLButtonElement>('button')?.focus());
    };
    const saveImage = (destination: ImageTarget, value: string) => {
        updateCharacter(char.id, previous => {
            if (destination.kind === 'background') return { dateBackground: value };
            if (destination.kind === 'entryBackground') return { dateEntryBackground: value };
            const updateSlot = (sprites: Record<string, string> = {}) => {
                const next = { ...sprites };
                if (value) next[destination.key] = value;
                else delete next[destination.key];
                return next;
            };
            const customDateSprites = !value || spriteLabels[destination.key] || (previous.customDateSprites || []).includes(destination.key)
                ? previous.customDateSprites : [...(previous.customDateSprites || []), destination.key];
            if (destination.skinId) return {
                dateSkinSets: (previous.dateSkinSets || []).map(item => item.id === destination.skinId
                    ? { ...item, sprites: updateSlot(item.sprites) } : item), customDateSprites,
            };
            return { sprites: updateSlot(previous.sprites), customDateSprites };
        });
        setTarget(null); trigger.current?.focus({ preventScroll: true });
        addToast(destination.kind === 'sprite' ? t('auto_632455d2') : t('auto_4aa31159'), 'success');
    };
    const upload = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0], destination = target;
        if (!file || !destination) return;
        setBusy(true); setError('');
        try {
            const blob = await processImageToBlob(file, destination.kind === 'sprite' ? undefined : { skipCompression: true });
            saveImage(destination, await putImageBlob(blob));
        } catch (cause) { setError(cause instanceof Error ? cause.message : t('auto_06a2bc44')); }
        finally { setBusy(false); if (fileInput.current) fileInput.current.value = ''; }
    };
    const saveUrl = () => {
        if (!target || busy) return;
        try {
            const parsed = new URL(url.trim());
            if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error();
            saveImage(target, url.trim());
        } catch { setError(t('auto_da3310d4')); }
    };
    const createSkin = () => {
        const name = skinName.trim();
        if (!name) return;
        if (char.dateSkinSets?.some(item => item.name === name)) { addToast(t('auto_559e51a3'), 'error'); return; }
        const id = `skin_${crypto.randomUUID()}`;
        updateCharacter(char.id, previous => ({ dateSkinSets: [...(previous.dateSkinSets || []), { id, name, sprites: {} }], activeSkinSetId: id }));
        setSkinName(''); closeSkinPicker();
        addToast(t('auto_409e6ebb'), 'success');
    };
    const addEmotion = () => {
        const key = emotionName.trim().toLowerCase().replace(/\s+/g, '_');
        if (!/^[a-z][a-z0-9_-]*$/.test(key) || key === 'chibi' || key === 'default') { addToast(t('auto_fbbfbb25'), 'error'); return; }
        if (keys.includes(key)) { addToast(t('auto_fbd751a6'), 'error'); return; }
        updateCharacter(char.id, previous => ({ customDateSprites: [...(previous.customDateSprites || []), key] }));
        setEmotionName('');
        chooseImage({ kind: 'sprite', key, skinId: editingId });
    };
    const deleteSkin = async () => {
        if (!skin || !await requestConfirm({ title: tx('删除皮肤「{name}」？', { name: skin.name }), message: tx('这套皮肤的立绘配置会移除，其他皮肤保留。'), confirmText: tx('确认删除'), variant: 'danger' })) return;
        updateCharacter(char.id, previous => ({ dateSkinSets: previous.dateSkinSets?.filter(item => item.id !== skin.id),
            ...(previous.activeSkinSetId === skin.id ? { activeSkinSetId: undefined } : {}) }));
    };
    const deleteEmotion = async (key: string) => {
        if (!await requestConfirm({ title: tx('删除情绪「{key}」？', { key }), message: tx('默认立绘和所有皮肤中的这个情绪配置都会移除，无法恢复。'), confirmText: tx('确认删除'), variant: 'danger' })) return;
        updateCharacter(char.id, previous => {
            const without = (values: Record<string, string> = {}) => { const next = { ...values }; delete next[key]; return next; };
            return { customDateSprites: previous.customDateSprites?.filter(value => value !== key), sprites: without(previous.sprites),
                dateSkinSets: previous.dateSkinSets?.map(item => ({ ...item, sprites: without(item.sprites) })) };
        });
    };
    return <>
        <Section title={t('auto_b13d33a5')}>
            <button type="button" aria-label={t('auto_8f17789e')} onClick={() => chooseImage({ kind: 'background' })} className="w-full aspect-video bg-slate-100 rounded-xl overflow-hidden relative border border-dashed border-slate-300 flex items-center justify-center">
                {char.dateBackground ? <TokenImg value={char.dateBackground} className="w-full h-full object-cover" loading="lazy" /> : <span className="text-slate-500 text-xs">{t('auto_010fa4c3')}</span>}
                {char.dateBackground && <span className="absolute bottom-2 right-2 rounded-lg bg-black/60 text-white text-xs px-3 py-2">{t('auto_294eaf59')}</span>}
            </button>
        </Section>
        <Section title={t('auto_6c09297c')}>
            <button type="button" aria-label={t('auto_7f6afdc2')} onClick={() => chooseImage({ kind: 'entryBackground' })} className="w-full aspect-video bg-slate-100 rounded-xl overflow-hidden relative border border-dashed border-slate-300 flex items-center justify-center">
                {char.dateEntryBackground ? <TokenImg value={char.dateEntryBackground} alt="" className="w-full h-full object-cover" loading="lazy" /> : <span className="text-slate-500 text-xs">{t('auto_d3fc2d62')}</span>}
                {char.dateEntryBackground && <span className="absolute bottom-2 right-2 rounded-lg bg-black/60 text-white text-xs px-3 py-2">{t('auto_294eaf59')}</span>}
            </button>
            {char.dateEntryBackground && <button type="button" className={secondary} onClick={() => updateCharacter(char.id, { dateEntryBackground: '' })}>{t('auto_bc7caaf9')}</button>}
        </Section>
        <Section title={t('auto_834ff33f')} onOpenChange={setArtOpen}>
            <div className="space-y-4">
                <p className="text-[11px] leading-relaxed text-slate-500">{t('auto_2258a722')}</p>
                <div onKeyDown={event => { if (event.key === 'Escape' && skinPickerOpen) { event.preventDefault(); event.stopPropagation(); closeSkinPicker(); } }}>
                    <span className="block text-xs text-slate-500 mb-2">{t('auto_fcfea355')}</span>
                    <button ref={skinTrigger} type="button" aria-label={t('auto_4826ce97')} aria-expanded={skinPickerOpen} aria-controls={skinPickerId}
                        className="w-full min-h-14 flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-100 px-3 py-3 text-left text-sm text-slate-800"
                        onClick={() => { if (skinPickerOpen) closeSkinPicker(); else { setSkinPickerOpen(true); requestAnimationFrame(() => skinPicker.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus()); } }}>
                        <span className="min-w-0 flex-1 break-words">{skin?.name || t('auto_48d821d0')}</span>
                        <span className="shrink-0 flex items-center gap-1 text-[11px] text-slate-600"><SkinCheck />{t('auto_297318c2')}</span>
                        <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className={`w-4 h-4 shrink-0 ${skinPickerOpen ? 'rotate-180' : ''}`}><path d="m5 8 5 5 5-5" stroke="currentColor" strokeWidth="1.3" /></svg>
                    </button>
                    {skinPickerOpen && <div id={skinPickerId} ref={skinPicker} className="mt-2 rounded-xl border border-slate-200 bg-white overflow-hidden">
                        <div role="radiogroup" aria-label={t('auto_6384252b')} className="max-h-56 overflow-y-auto p-1" onKeyDown={event => {
                            if (!['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
                            event.preventDefault();
                            const options = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]')];
                            const index = options.indexOf(document.activeElement as HTMLButtonElement);
                            const next = event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1 : (index + (['ArrowUp', 'ArrowLeft'].includes(event.key) ? -1 : 1) + options.length) % options.length;
                            options[next]?.focus();
                            updateCharacter(char.id, { activeSkinSetId: options[next]?.dataset.skinId || undefined });
                        }}>
                            {[{ id: '', name: '默认立绘' }, ...(char.dateSkinSets || [])].map(item => {
                                const current = item.id === (editingId || '');
                                return <button key={item.id} type="button" role="radio" data-skin-id={item.id} tabIndex={current ? 0 : -1} aria-label={item.name} aria-checked={current} onClick={() => selectSkin(item.id || null)}
                                    className={`w-full min-h-12 flex items-center gap-3 rounded-lg px-3 py-3 text-left text-sm text-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-500 ${current ? 'bg-slate-100' : 'hover:bg-slate-50'}`}>
                                    <span className="flex-1 min-w-0 break-words">{item.name}</span>
                                    {current && <span className="shrink-0 flex items-center gap-1 text-[11px] text-slate-600"><SkinCheck />{t('auto_297318c2')}</span>}
                                </button>;
                            })}
                        </div>
                        <div className="border-t border-slate-100 p-2">
                            {creatingSkin ? <div className="flex gap-2"><input autoFocus aria-label={t('auto_c08dd278')} value={skinName} onChange={event => setSkinName(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); createSkin(); } }} placeholder={t('auto_5bfe2d56')} className={field} /><button type="button" className={`${secondary} shrink-0 disabled:opacity-40`} disabled={!skinName.trim()} onClick={createSkin}>{t('auto_fcbd0932')}</button></div>
                                : <button type="button" aria-label={t('auto_42fc3f3b')} className="w-full min-h-11 flex items-center gap-2 px-3 text-left text-sm text-slate-600" onClick={() => setCreatingSkin(true)}><span aria-hidden="true" className="text-lg">＋</span>{t('auto_42fc3f3b')}</button>}
                        </div>
                    </div>}
                </div>
                {skin && <div className="flex justify-end"><button type="button" className="min-h-11 px-3 text-xs text-slate-500" onClick={() => void deleteSkin()}>{t('auto_f6f79d4c')}</button></div>}
                {artOpen && <div className="grid grid-cols-3 gap-3">
                    {keys.map(key => <div key={key} className="min-w-0">
                        <button type="button" aria-label={`设置${spriteLabels[key] || key}立绘`} onClick={() => chooseImage({ kind: 'sprite', key, skinId: editingId })} className="w-full aspect-[3/4] rounded-xl bg-slate-100 border border-slate-200 overflow-hidden flex items-center justify-center">
                            {sprites[key] ? <TokenImg value={sprites[key]} className="w-full h-full object-contain" loading="lazy" decoding="async" /> : <span className="text-xl text-slate-400">+</span>}
                        </button>
                        <div className="flex items-center justify-center gap-1 min-h-10">
                            <span className="truncate text-xs text-slate-600" title={key}>{spriteLabels[key] || key}</span>
                            {!spriteLabels[key] && <button type="button" aria-label={t('auto_e1dc6ddf').split('{key}').join(String(key))} onClick={() => void deleteEmotion(key)} className="shrink-0 w-8 h-10 text-slate-400">×</button>}
                        </div>
                    </div>)}
                </div>}
                <div className="flex gap-2"><input aria-label={t('auto_58d6bd78')} value={emotionName} onChange={event => setEmotionName(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') addEmotion(); }} placeholder={t('auto_8033c67f')} className={field} /><button type="button" className={`${secondary} shrink-0`} disabled={!emotionName.trim()} onClick={addEmotion}>{t('auto_a912d9f9')}</button></div>
            </div>
        </Section>
        <input type="file" ref={fileInput} accept="image/*" className="hidden" onChange={upload} />
        <div onKeyDown={event => {
                if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(); }
                if (event.key !== 'Tab') return;
                const elements = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled)'));
                const index = elements.indexOf(document.activeElement as HTMLElement);
                if (event.shiftKey && index <= 0) { event.preventDefault(); elements.at(-1)?.focus(); }
                else if (!event.shiftKey && index === elements.length - 1) { event.preventDefault(); elements[0]?.focus(); }
            }}>
        <Modal isOpen={!!target} title={target?.kind === 'sprite' ? `设置${spriteLabels[target.key] || target.key}立绘` : target?.kind === 'entryBackground' ? t('auto_cd0e2a4b') : t('auto_cf50e2c4')} onClose={close} className="z-[240]">
            <div ref={dialogContent} className="space-y-3">
                <button type="button" className={`${secondary} w-full`} disabled={busy} onClick={() => fileInput.current?.click()}>{busy ? t('auto_c5624ed9') : t('auto_3300200f')}</button>
                <button type="button" className={`${secondary} w-full`} disabled={busy} onClick={() => setUrlMode(true)}>{t('auto_301e0d43')}</button>
                {target?.kind === 'sprite' && sprites[target.key] && <button type="button" className={`${secondary} w-full`} disabled={busy} onClick={async () => {
                    if (await requestConfirm({ title: tx('清空这张立绘？'), message: tx('将移除当前套装里这个表情的图片。'), confirmText: tx('清空立绘'), variant: 'danger' })) saveImage(target, '');
                }}>{t('auto_caa6b270')}</button>}
                {target?.kind === 'background' && char.dateBackground && <button type="button" className={`${secondary} w-full`} disabled={busy} onClick={async () => {
                    if (await requestConfirm({ title: tx('恢复默认背景？'), message: tx('将移除当前角色的见面场景背景。'), confirmText: '恢复默认' })) saveImage(target, '');
                }}>{t('auto_b7ef9674')}</button>}
                {urlMode && <div className="space-y-3"><input type="url" aria-label={t('auto_02e11f66')} value={url} onChange={event => { setUrl(event.target.value); setError(''); }} placeholder="https://…" className={field} /><button type="button" className="w-full min-h-11 rounded-xl bg-primary text-white text-sm" disabled={busy || !url.trim()} onClick={saveUrl}>{t('auto_a927c749')}</button></div>}
                {error && <p role="alert" className="text-xs leading-relaxed text-red-600">{error}</p>}
            </div>
        </Modal>
        </div>
        {confirmDialog}
    </>;
}

function SkinCheck() {
    return <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" className="w-3.5 h-3.5"><path d="m3 8 3 3 7-7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}
