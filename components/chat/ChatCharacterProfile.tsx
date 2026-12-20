import ProfileEmotionList from './ProfileEmotionList';
import { useConfirmDialog } from '../../hooks/useConfirmDialog';
import { trackEvent } from '../../utils/analytics';
import React, { lazy, Suspense, useEffect, useId, useRef, useState } from 'react';
import { CaretRight, LinkSimple, SlidersHorizontal, X } from '@phosphor-icons/react';
import type { CharacterProfile, DailySchedule } from '../../types';
import { characterRemark } from '../../utils/characterRemark';
import { isImageValue } from '../../utils/blobRef';
import { getLastInnerState, hasSavedInnerState, saveInnerState } from '../../utils/emotionState';
import { isScheduleFeatureOn } from '../../utils/scheduleFeature';
import { getCurrentScheduleSlotIndex } from '../../utils/scheduleTime';
import { resolveCharTimeZone, tzShortLabel } from '../../utils/timezone';
import { useLocalBackHandler } from '../../hooks/useLocalBackHandler';
import { useTickingNow } from '../../hooks/useTickingNow';
import { handleLocalBack } from '../../utils/localBackHandlers';
import BlobRefStyle from './BlobRefStyle';
import TokenImg from '../os/TokenImg';
import ScheduleTheaterButton from '../schedule/ScheduleTheaterButton';
import './ChatCharacterProfile.css';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

const CharacterEditor = lazy(() => import('../../apps/Character'));
const tabs = ['当前', '设定', '日程'] as const;
type ProfileTab = typeof tabs[number];

function ProfileBackHandler({back}: {back: () => void}) {
    useLocalBackHandler(() => { back(); return true; },30);
    return null;
}

function ProfileEmotion({ character, fallback, preview }: { character: CharacterProfile; fallback?: string; preview?: boolean }) {
  const { t } = useLanguage();
    const [thought, setThought] = useState<string | null>(() => preview || !hasSavedInnerState(character.id) ? null : getLastInnerState(character.id));
    const [editing, setEditing] = useState(false), [draft, setDraft] = useState(''), [error, setError] = useState('');
    const { requestConfirm, confirmDialog } = useConfirmDialog({ portal: true });
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const pressStart = useRef({ x: 0, y: 0 });
    const clearPress = () => { if (timer.current) clearTimeout(timer.current); timer.current = null; };
    useEffect(() => clearPress, []);
    const currentThought = thought ?? fallback ?? '';
    const edit = () => { if (preview) return; setDraft(currentThought); setError(''); setEditing(true); };
    const save = (value: string) => { try { saveInnerState(character.id, value); setThought(value.trim()); setEditing(false); trackEvent(value.trim() ? '编辑角色心声' : '删除角色心声'); } catch { setError(t('auto_03c5f39a')); } };
    useLocalBackHandler(() => { setEditing(false); return true; }, 70, editing);
    useEffect(() => {
        const receive = (event: Event) => {
            const detail = (event as CustomEvent).detail;
            if (detail?.charId === character.id && typeof detail.innerState === 'string') setThought(detail.innerState);
        };
        window.addEventListener('emotion-innerstate-updated', receive);
        return () => window.removeEventListener('emotion-innerstate-updated', receive);
    }, [character.id]);
    return <>
        {confirmDialog}
        {(currentThought || thought !== null) && <section className="chat-profile-thought" aria-label={t('auto_a3a3bc0c')} onContextMenu={e => { if (!preview && !editing) { e.preventDefault(); edit(); } }}
            onPointerDown={e => { if (!preview && !editing && e.button === 0) { clearPress(); pressStart.current = { x: e.clientX, y: e.clientY }; timer.current = setTimeout(edit, 550); } }}
            onPointerUp={clearPress} onPointerCancel={clearPress} onPointerMove={e => { if (Math.hypot(e.clientX - pressStart.current.x, e.clientY - pressStart.current.y) > 8) clearPress(); }} onPointerLeave={clearPress}>
            <span className="chat-profile-caption">{t('auto_a3a3bc0c')}</span>
            {editing ? <div className="space-y-3 text-slate-800 bg-white rounded-xl p-3 [color-scheme:light]">
                <textarea aria-label={t('auto_ea7347d5')} className="w-full min-h-32 border rounded-lg p-2 text-base" value={draft} onChange={e => setDraft(e.target.value)} />
                {error && <p role="alert">{error}</p>}
                <div className="flex gap-4"><button type="button" onClick={async () => { if (draft.trim() || await requestConfirm({ title: tx('清空心声'), message: tx('保存空白内容后，下次请求的当前心声为空。'), confirmText: tx('清空'), variant: 'danger' })) save(draft); }}>{t('save')}</button><button type="button" onClick={() => setEditing(false)}>{t('cancel')}</button><button type="button" onClick={async () => { if (await requestConfirm({ title: tx('删除心声'), message: tx('删除后，下次请求的当前心声为空，不会回退到旧心声。'), confirmText: '删除', variant: 'danger' })) save(''); }}>{t('auto_3755f56f')}</button></div>
            </div> : <p tabIndex={preview ? undefined : 0} onKeyDown={e => { if (e.key === 'Enter') edit(); }}>{currentThought || t('auto_762d5a35')}{!preview && <small className="block opacity-60 text-xs mt-2">{t('auto_a720bac7')}</small>}</p>}
        </section>}
        <ProfileEmotionList character={character} preview={preview} />
    </>;
}

type Props = {
    character: CharacterProfile;
    schedule: DailySchedule | null;
    initialTab?: ProfileTab;
    preview?: boolean;
    customCss?: string;
    onClose: () => void;
    // 下面三项群聊不传：日程设置、小剧场和对话校准都挂在私聊里，不传时对应按钮不显示。
    onSchedule?: () => void;
    onPlayTheater?: (index: number) => void;
    onMemory?: () => void;
};

export default function ChatCharacterProfile({ character, schedule, initialTab = '当前', preview = false, customCss = character.chatProfileAppearance?.customCss, onClose, onSchedule, onPlayTheater, onMemory }: Props) {
  const { t } = useLanguage();
    const dialog = useRef<HTMLDialogElement>(null);
    const scroll = useRef<HTMLDivElement>(null);
    const tablist = useRef<HTMLDivElement>(null);
    const id = useId();
    const [tab, setTab] = useState<ProfileTab>(initialTab);
    const scheduleOn = isScheduleFeatureOn(character);
    const slots = scheduleOn && schedule?.charId === character.id ? schedule.slots : [];
    const now = useTickingNow();
    const current = preview ? 0 : getCurrentScheduleSlotIndex(slots, character, now);
    const timeZone = resolveCharTimeZone(character);

    const selectTab = (next: ProfileTab) => {
        if (next !== tab && next === '设定') trackEvent('查看角色名片栏目', { 栏目: '设定' });
        if (next !== tab && next === '日程') trackEvent('查看角色名片栏目', { 栏目: '日程' });
        setTab(next);
        tablist.current?.querySelector<HTMLButtonElement>(`[data-tab="${next}"]`)?.focus({ preventScroll: true });
    };
    useEffect(() => {
        const element = dialog.current;
        element?.showModal();
        return () => element?.close();
    }, []);
    useEffect(() => { if (scroll.current) scroll.current.scrollTop = 0; }, [tab]);

    return <dialog ref={dialog} open={preview || undefined} data-section={tab} className="chat-profile-dialog" aria-label={t('auto_d7d10053').split('{name}').join(String(character.name))}
        onCancel={event => { event.preventDefault(); handleLocalBack(); }}
        onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
        {!preview && <ProfileBackHandler back={() => tab === '当前' ? onClose() : selectTab('当前')}/>}
        {customCss && !preview && <BlobRefStyle css={customCss}/>}
        <div className="chat-profile-sheet">
            <div className="chat-profile-sky" aria-hidden="true"><i /><i /><i /><i /></div>
            <div ref={tablist} className="chat-profile-tabs" role="tablist" aria-label={t('auto_06bc8d8b')} aria-orientation="vertical">
                {tabs.map((label, index) => <button type="button" role="tab" key={label} data-tab={label} data-preview-scene={preview ? ['profile-current','profile-settings','profile-schedule'][index] : undefined}
                    id={`${id}-tab-${label}`} aria-controls={`${id}-panel`} aria-label={label} aria-selected={label === tab}
                    tabIndex={label === tab ? 0 : -1} onClick={() => selectTab(label)}
                    onKeyDown={event => {
                        const destinations: Record<string, number | undefined> = {
                            ArrowDown: (index + 1) % tabs.length, ArrowUp: (index + tabs.length - 1) % tabs.length,
                            Home: 0, End: tabs.length - 1,
                        };
                        const next = destinations[event.key];
                        if (next === undefined) return;
                        event.preventDefault();
                        selectTab(tabs[next]);
                    }}>
                    <span>{label}</span>
                </button>)}
            </div>
            <button type="button" className="chat-profile-close" aria-label={t('auto_a7221e59')} onClick={onClose}><X size={18} /></button>
            <div ref={scroll} id={`${id}-panel`} role="tabpanel" tabIndex={0} aria-labelledby={`${id}-tab-${tab}`} className="chat-profile-scroll">
                {tab === '当前' ? <div className="chat-profile-current">
                    <header className="chat-profile-identity">
                        <div className="chat-profile-portrait">
                            {isImageValue(character.avatar) || /\//.test(character.avatar || '')
                                ? <TokenImg value={character.avatar} alt={character.name} />
                                : <span aria-hidden="true">{character.avatar || character.name.slice(0, 1)}</span>}
                        </div>
                        <h2>{character.name}</h2>
                        <p className="chat-profile-remark"><span>{t('auto_e0361480')}</span>{characterRemark(character.description) || t('auto_287a1d10')}</p>
                        <span className="chat-profile-divider" aria-hidden="true">✦</span>
                    </header>
                    {scheduleOn && character.emotionConfig?.enabled && <ProfileEmotion preview={preview} key={character.id} character={character} fallback={slots[current]?.innerThought} />}
                </div> : <>
                    <header className="chat-profile-page-heading"><p>{character.name}</p><h2>{tab === '设定' ? t('auto_338affe3') : t('auto_ffe5508d')}</h2></header>
                    {tab === '设定' ? <div className="chat-profile-editor">
                        {preview ? <details open><summary>{t('auto_bdef48f7')}</summary><textarea aria-label={t('auto_bdef48f7')} readOnly value="喜欢安静的书店，习惯在页边写下今天的见闻。" /></details> : <Suspense fallback={<p>{t('auto_5380d22b')}</p>}><CharacterEditor key={character.id} profileCharacterId={character.id} /></Suspense>}
                    </div> : <section className="chat-profile-schedule">
                        <div className="chat-profile-schedule-tools">
                            {timeZone && <span>{tx('{p}时间', { p: tzShortLabel(timeZone) })}</span>}
                            {onSchedule && <button type="button" onClick={onSchedule}><SlidersHorizontal size={15} />{t('auto_9568b82b')}</button>}
                        </div>
                        {slots.length ? <ol>{slots.map((slot, i) => <li key={slot.startTime + '-' + i} aria-current={i === current ? 'time' : undefined}>
                            <time>{slot.startTime}</time><div><h3>{slot.emoji && <span aria-hidden="true">{slot.emoji} </span>}{slot.activity}{i === current && <small>{t('auto_25e74dce')}</small>}</h3>
                                {slot.location && <p>{slot.location}</p>}{slot.description && <p>{slot.description}</p>}
                            </div>
                            {onPlayTheater && <ScheduleTheaterButton slot={slot} future={i > current} onPlay={() => onPlayTheater(i)} />}
                        </li>)}</ol> : <p className="chat-profile-empty">{scheduleOn ? t('auto_582d4297') : t('auto_5b0e6f4b')}</p>}
                    </section>}
                </>}
            </div>
            {tab === '设定' && onMemory && <button type="button" className="chat-profile-memory" onClick={onMemory}><LinkSimple size={15} />{t('auto_f1737138')}<CaretRight size={12} /></button>}
        </div>
    </dialog>;
}
