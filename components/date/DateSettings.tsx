import {meetingAppearance} from '../../utils/meetingAppearance';
import MeetingAppearanceControl from './MeetingAppearanceControl';

import React, { useState, useRef, useEffect } from 'react';
import { useOS } from '../../context/OSContext';
import { CharacterProfile, SpriteConfig, DateStyleConfig, DateExperienceConfig } from '../../types';
import DateExperiencePicker from './DateExperiencePicker';
import { dateSessionOptions, snapshotDateExperience } from '../../utils/dateExperience';
import { useBlobRefUrl } from '../../utils/blobRef';
import { dateSpritesForSkin, pickDateFallbackSprite } from '../../utils/dateSprites';
import TokenImg from '../os/TokenImg';
import ObserveSettings from './ObserveSettings';
import DateExtraPresets from './DateExtraPresets';
import DateSupplementField from './DateSupplementField';
import DateArtworkSettings from './DateArtworkSettings';
import Section from './DateSettingsSection';
import { DateFeatureHeader, DateSettingSwitch } from './DateSettingsControls';
import { isAwayCloudRoute } from '../../utils/awayMessage';
import {
    DATE_LEAVE_MAX_MINUTES, DATE_LEAVE_MIN_MINUTES, disarmDateLeaveReminder, resolveDateLeaveDelayMinutes,
} from '../../utils/dateLeaveReminder';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

// 标准情绪列表
const REQUIRED_EMOTIONS = ['normal', 'happy', 'angry', 'sad', 'shy'];
const DEFAULT_SPRITE_CONFIG: SpriteConfig = { scale: 1, x: 0, y: 0 };

interface DateSettingsProps {
    char: CharacterProfile;
    onBack: () => void;
    experience?: DateExperienceConfig;
    onExperienceChange?: (value: DateExperienceConfig) => void;
}

/** 见面离开提醒：见面对话中途走开多久，角色在私聊里找对方（见 docs/date-leave-reminder.md）。 */
const LeaveReminderSection: React.FC<{ char: CharacterProfile }> = ({ char }) => {
  const { t } = useLanguage();
    const { updateCharacter } = useOS();
    const [open, setOpen] = useState(false);
    const enabled = !!char.dateLeaveReminder?.enabled;
    const savedDelay = resolveDateLeaveDelayMinutes(char);
    const [delay, setDelay] = useState(savedDelay);
    useEffect(() => setDelay(savedDelay), [savedDelay]);
    const [cloud, setCloud] = useState<boolean | null>(null);
    useEffect(() => {
        let cancelled = false;
        void isAwayCloudRoute(char).then(v => { if (!cancelled) setCloud(v); });
        return () => { cancelled = true; };
    }, [char]);

    // 关掉或改了时长都撤掉已经备好的那条（它带着旧时长），见面对话里会按新设置重新备好。
    const save = (next: { enabled: boolean; delayMinutes: number }) => {
        void disarmDateLeaveReminder({ char, updateCharacter });
        updateCharacter(char.id, { dateLeaveReminder: next });
    };
    // 拖动时只改显示，松手才保存：每一格都保存会反复撤掉、新建云端任务。
    const commitDelay = () => { if (delay !== savedDelay) save({ enabled, delayMinutes: delay }); };

    return (
        <section className="date-feature">
            <DateFeatureHeader title={t('auto_3961b429')} description={t('auto_d8377165').split('{name}').join(String(char.name))}
                open={open} onExpand={() => setOpen(value => !value)} checked={enabled} onChange={enabled => save({ enabled, delayMinutes: delay })} switchLabel={tx('切换离开提醒')} />
            {open && <div className="date-feature__body space-y-4">
                <p>{tx('见面聊到一半走开，如果没有回来或继续在私聊里找 {name}，过一会儿 TA 会在私聊里找你。', { name: char.name })}</p>
                {enabled && (
                    <>
                        <div>
                            <div className="flex justify-between text-[10px] text-slate-500 mb-2"><span>{t('auto_80565dab')}</span><span>{tx('{delay} 分钟', { delay })}</span></div>
                            <input
                                type="range" min={DATE_LEAVE_MIN_MINUTES} max={DATE_LEAVE_MAX_MINUTES} step={1} value={delay}
                                aria-label={t('auto_b046ca8b')}
                                onChange={e => setDelay(parseInt(e.target.value, 10))}
                                onPointerUp={commitDelay} onKeyUp={commitDelay} onBlur={commitDelay}
                                className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-primary"
                            />
                        </div>
                        {cloud !== null && (
                            <p className="text-[11px] text-slate-400 leading-relaxed">
                                {cloud
                                    ? t('auto_b6b63736').split('{name}').join(String(char.name))
                                    : t('auto_7a6870a6')}
                            </p>
                        )}
                    </>
                )}
                {!enabled && <p>{t('auto_d664ca86')}</p>}
            </div>}
        </section>
    );
};

const ActionChoicesSection: React.FC<{ char: CharacterProfile }> = ({ char }) => {
  const { t } = useLanguage();
    const { updateCharacter } = useOS();
    const [open, setOpen] = useState(false);
    return <section className="date-feature">
        <DateFeatureHeader title={t('auto_7152f509')} description={t('auto_868a72cf')}
            open={open} onExpand={() => setOpen(value => !value)} checked={char.dateActionChoicesEnabled === true}
            onChange={dateActionChoicesEnabled => updateCharacter(char.id, { dateActionChoicesEnabled })} switchLabel={tx('开启行动选择')} />
        {open && <div className="date-feature__body">{t('auto_4f578fef')}</div>}
    </section>;
};

const DateSettings: React.FC<DateSettingsProps> = ({ char, onBack, experience, onExperienceChange }) => {
  const { t } = useLanguage();
    const { updateCharacter, userProfile } = useOS();
    const pageRef = useRef<HTMLDivElement>(null);
    const scrollRef = useRef<HTMLDivElement>(null);
    const [previewOpen, setPreviewOpen] = useState(true);
    useEffect(() => {
        const viewport = window.visualViewport;
        let frame = 0;
        const sync = () => {
            if (viewport && viewport.scale !== 1) return;
            const page = pageRef.current;
            if (!page) return;
            const bottom = viewport ? viewport.offsetTop + viewport.height : window.innerHeight;
            page.style.maxHeight = `${Math.max(0, bottom - page.getBoundingClientRect().top)}px`;
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(() => {
                const focused = document.activeElement;
                const scroll = scrollRef.current;
                if (!(focused instanceof HTMLInputElement || focused instanceof HTMLTextAreaElement || focused instanceof HTMLSelectElement) || !scroll?.contains(focused)) return;
                const field = focused.getBoundingClientRect(), area = scroll.getBoundingClientRect();
                if (field.top < area.top || field.height > area.height) scroll.scrollTop += field.top - area.top - 8;
                else if (field.bottom > area.bottom) scroll.scrollTop += field.bottom - area.bottom + 8;
            });
        };
        sync();
        viewport?.addEventListener('resize', sync);
        viewport?.addEventListener('scroll', sync);
        window.addEventListener('resize', sync);
        pageRef.current?.addEventListener('focusin', sync);
        const page = pageRef.current;
        return () => {
            cancelAnimationFrame(frame);
            viewport?.removeEventListener('resize', sync);
            viewport?.removeEventListener('scroll', sync);
            window.removeEventListener('resize', sync);
            page?.removeEventListener('focusin', sync);
        };
    }, []);
    // 背景字段存的是 blobref 令牌（二进制在 IndexedDB），CSS url() 喂不了令牌，
    // 先在这里解析成能直接用的地址。非令牌值（旧 data: / 外链）原样透传。
    const dateBackgroundUrl = useBlobRefUrl(char.dateBackground);

    // 文风与叙事（即时生效：system prompt 每次请求重建，存上就影响下一条回复）
    const styleConfig = { ...char.dateStyleConfig, ...(experience && dateSessionOptions(experience)) };
    const patchStyleConfig = (patch: Partial<DateStyleConfig>) => {
        if (onExperienceChange && !('pov' in patch)) {
            onExperienceChange(dateSessionOptions({ ...styleConfig, ...patch }));
        } else updateCharacter(char.id, previous => ({ dateStyleConfig: { ...previous.dateStyleConfig, ...patch } }));
    };
    const readingAppearance = meetingAppearance(char.dateAppearance);
    const userName = userProfile?.name || '用户';
    const POV_OPTIONS: { id: DateStyleConfig['pov']; label: string; example: string }[] = [
        { id: undefined, label: '默认', example: '不额外指定，随模型发挥' },
        { id: 'third-name', label: tx('第三人称 · 称名字'), example: `${char.name}看着${userName}` },
        { id: 'third-you', label: tx('第三人称 · 称"你"'), example: `${char.name}看着你` },
        { id: 'first-you', label: tx('第一人称'), example: '我看着你' },
    ];

    const [tempSpriteConfig, setTempSpriteConfig] = useState<SpriteConfig>(char.spriteConfig || DEFAULT_SPRITE_CONFIG);
    const pendingSpriteConfig = useRef<SpriteConfig | null>(null);
    const updateCharacterRef = useRef(updateCharacter);
    updateCharacterRef.current = updateCharacter;
    const commitSpriteConfig = () => {
        const next = pendingSpriteConfig.current;
        if (!next) return;
        pendingSpriteConfig.current = null;
        updateCharacterRef.current(char.id, { spriteConfig: next });
    };
    const changeSpriteConfig = (patch: Partial<SpriteConfig>) => {
        const next = { ...(pendingSpriteConfig.current || tempSpriteConfig), ...patch };
        pendingSpriteConfig.current = next;
        setTempSpriteConfig(next);
    };
    // 拖动即时预览，松手/键盘调整后落库；退出也写入尚未结束的调整，避免逐帧写库。
    const spriteSliderEvents = { onPointerUp: commitSpriteConfig, onPointerCancel: commitSpriteConfig, onKeyUp: commitSpriteConfig, onBlur: commitSpriteConfig };

    useEffect(() => {
        setTempSpriteConfig(char.spriteConfig || DEFAULT_SPRITE_CONFIG);
        return () => {
            const next = pendingSpriteConfig.current;
            pendingSpriteConfig.current = null;
            if (next) updateCharacterRef.current(char.id, { spriteConfig: next });
        };
    }, [char.id]);

    const currentSpriteImg = pickDateFallbackSprite(
        dateSpritesForSkin(char),
        [...REQUIRED_EMOTIONS, ...(char.customDateSprites || [])],
    );
    const previewAvatar = char.dateAvatarOnly === true || (!currentSpriteImg && !char.dateBackground);
    const previewImage = previewAvatar ? char.avatar : currentSpriteImg;

    return (
        <div ref={pageRef} className="h-full min-h-0 w-full bg-slate-50 text-slate-800 flex flex-col overflow-hidden">
            <header className="bg-white shrink-0 z-20" style={{ paddingTop: 'var(--chrome-top)' }}>
                <div className="h-16 flex items-center justify-between px-4 border-b border-slate-200">
                    <button aria-label={t('back')} onClick={onBack} className="min-h-11 min-w-11 p-2 -ml-2 text-slate-600 active:scale-95 transition-transform">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6"><path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5 8.25 12l7.5-7.5" /></svg>
                    </button>
                    <span className="font-bold text-slate-700">{t('auto_8629921a')}</span>
                    <div className="w-8" />
                </div>
            </header>
            <div ref={scrollRef} className="flex-1 min-h-0 overflow-y-auto overscroll-contain" data-testid="date-settings-scroll">
            <MeetingAppearanceControl surface="date" characterId={char.id} />
            <button type="button" onClick={() => setPreviewOpen(open => !open)} aria-expanded={previewOpen}
                className="w-full px-5 py-3 text-left text-xs font-bold text-slate-500 bg-white border-b border-slate-100">
                {previewOpen ? t('auto_1100dc14') : t('auto_e252ae38')}
            </button>
            {/* Live Preview Area */}
            {previewOpen && <div className="h-64 bg-black relative overflow-hidden shrink-0 border-b border-slate-200">
                {readingAppearance.id!=='none'&&!char.dateAvatarOnly&&<div className="absolute inset-0 z-10 px-8 py-6 font-serif leading-8" style={{background:readingAppearance.background,color:readingAppearance.ink}}><small className="text-xs opacity-50">{tx('{name} · 阅读预览', { name: readingAppearance.name })}</small><p className="mt-4">{t('auto_57954cad')}</p><p>{t('auto_ac337355')}</p><p>{t('auto_db55ce7c')}</p></div>}
                    <div className="absolute inset-0 bg-cover bg-center opacity-60" style={{ backgroundImage: dateBackgroundUrl ? `url("${dateBackgroundUrl}")` : 'none' }}></div>
                    <div className="absolute inset-0 flex items-end justify-center pointer-events-none">
                        {previewImage && <TokenImg
                        value={previewImage}
                        className={previewAvatar ? 'mb-16 h-16 w-16 rounded-full object-cover ring-2 ring-white/20' : 'max-h-[90%] object-contain transition-transform'}
                        style={{ 
                            transform: `translate(${tempSpriteConfig.x}%, ${tempSpriteConfig.y}%) scale(${tempSpriteConfig.scale})`
                        }}
                        />}
                    </div>
                    <div className="absolute top-2 left-2 bg-black/50 text-white text-[10px] px-2 py-1 rounded backdrop-blur-sm">{t('auto_de61aa8e')}</div>
            </div>}

            <div className="p-5 space-y-8">
                <div className="flex items-center justify-between gap-4 rounded-2xl border border-slate-100 bg-white p-4">
                    <div>
                        <h3 className="text-sm font-bold">{t('auto_1e38229b')}</h3>
                        <p className="mt-1 text-xs text-slate-500">{t('auto_5bfb51d1')}</p>
                    </div>
                    <DateSettingSwitch label={t('auto_1e38229b')} checked={char.dateAvatarOnly === true} onChange={dateAvatarOnly => updateCharacter(char.id, { dateAvatarOnly })} />
                </div>
                <Section title={t('auto_039957d6')}>
                    <div className="space-y-6">
                        <div>
                            <div className="flex justify-between text-[10px] text-slate-500 mb-2"><span>{t('auto_2b1a8c88')}</span><span>{tx('{p} 倍', { p: tempSpriteConfig.scale.toFixed(1) })}</span></div>
                            <input aria-label={t('auto_a6e01e51')} type="range" min="0.5" max="2.0" step="0.1" value={tempSpriteConfig.scale} onChange={e => changeSpriteConfig({ scale: parseFloat(e.target.value) })} {...spriteSliderEvents} className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-primary" />
                        </div>
                        <div>
                            <div className="flex justify-between text-[10px] text-slate-500 mb-2"><span>{t('auto_331b0fd4')}</span><span>{tempSpriteConfig.x}%</span></div>
                            <input aria-label={t('auto_25159178')} type="range" min="-100" max="100" step="5" value={tempSpriteConfig.x} onChange={e => changeSpriteConfig({ x: parseInt(e.target.value) })} {...spriteSliderEvents} className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-primary" />
                        </div>
                            <div>
                            <div className="flex justify-between text-[10px] text-slate-500 mb-2"><span>{t('auto_6ba04aa0')}</span><span>{tempSpriteConfig.y}%</span></div>
                            <input aria-label={t('auto_1c057012')} type="range" min="-50" max="50" step="5" value={tempSpriteConfig.y} onChange={e => changeSpriteConfig({ y: parseInt(e.target.value) })} {...spriteSliderEvents} className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-primary" />
                        </div>
                    </div>
                </Section>

                {readingAppearance.id=== 'none' && <section className="bg-white rounded-2xl border border-slate-100 shadow-sm divide-y divide-slate-100">
                    <div className="flex items-center justify-between gap-4 p-4">
                        <div className="min-w-0">
                            <h3 className="text-xs font-bold text-slate-400 uppercase">{t('auto_ce50217d')}</h3>
                            <p className="text-[11px] text-slate-400 mt-1">{t('auto_05d1a613')}</p>
                        </div>
                        <DateSettingSwitch label={t('auto_3c514c66')} checked={!!char.dateLightReading} onChange={dateLightReading => updateCharacter(char.id, { dateLightReading })} />
                    </div>
                    <div className="flex items-center justify-between gap-4 p-4">
                        <div className="min-w-0">
                            <h3 className="text-xs font-bold text-slate-400 uppercase">{t('auto_a154946b')}</h3>
                            <p className="text-[11px] text-slate-400 mt-1">{t('auto_14bfbd18')}</p>
                        </div>
                        <DateSettingSwitch label={t('auto_515332b5')} checked={!!char.dateReadingShowAvatars} onChange={dateReadingShowAvatars => updateCharacter(char.id, { dateReadingShowAvatars })} />
                    </div>
                </section>}

                <section className="date-settings-features" aria-label={t('auto_0f509e6e')}>
                    <ObserveSettings char={char} />
                    <ActionChoicesSection char={char} />
                    <LeaveReminderSection char={char} />
                </section>

                <Section title={t('auto_491c28ce')} defaultOpen>
                    <p className="text-[11px] text-slate-400 mt-1 mb-4">{t('auto_64b9f265')}</p>
                        <DateExperiencePicker char={char} value={dateSessionOptions(styleConfig)} presets={char.dateExtraPresets}
                            hidePreset hideExtras onChange={patchStyleConfig}
                            onReset={onExperienceChange ? () => onExperienceChange(dateSessionOptions(char.dateStyleConfig)) : undefined}
                            onSaveDefault={onExperienceChange ? () => updateCharacter(char.id, previous => ({ dateStyleConfig: { ...previous.dateStyleConfig, ...dateSessionOptions(styleConfig) } })) : undefined}>
                    <section className="date-writing__group" aria-label={t('auto_d173f229')}>
                        <h4 className="date-writing__heading">{t('auto_b5f1fb94')}</h4>
                        <div className="date-writing__choices">{POV_OPTIONS.map(opt => <button type="button" key={opt.id || 'default'} className="date-writing__choice" aria-pressed={(styleConfig.pov || '') === (opt.id || '')} onClick={() => patchStyleConfig({ pov: opt.id })}><span>{opt.label}</span><small>{opt.example}</small></button>)}</div>
                        <p className="date-writing__hint">{t('auto_08752838')}</p>
                    </section>
                    <section className="date-writing__group">
                    <h4 className="date-writing__heading">{t('auto_34c25d4b')}</h4>
                    <div className="mb-4 flex items-center justify-between">
                        <div className="pr-4">
                            <label className="text-[11px] text-slate-500 font-bold block">{t('auto_f5409fbd')}</label>
                            <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">{t('auto_390e0353')}</p>
                        </div>
                        <DateSettingSwitch label={t('auto_f5409fbd')} checked={styleConfig.digDeeper !== false} onChange={enabled => patchStyleConfig({ digDeeper: enabled ? undefined : false })} />
                    </div>

                    <DateSupplementField key={char.id} char={char} expandable
                        className="w-full h-28 px-4 pt-3 pb-11 bg-slate-100 text-slate-800 placeholder:text-slate-400 rounded-xl text-sm resize-none focus:ring-1 focus:ring-primary/30 outline-none transition-all leading-relaxed" />
                    </section>
                    <details className="py-4"><summary className="cursor-pointer text-xs text-slate-500 mb-3">{t('auto_1cf453ec')}</summary>
                        <DateExtraPresets key={char.id} presets={char.dateExtraPresets || []} value={styleConfig.extra || ''}
                            experience={snapshotDateExperience(styleConfig)}
                            onApply={(content, preset) => {
                                if (preset && onExperienceChange) onExperienceChange(dateSessionOptions(preset));
                                updateCharacter(char.id, previous => ({ dateStyleConfig: { ...previous.dateStyleConfig,
                                    ...(preset && !onExperienceChange ? dateSessionOptions(preset) : {}), extra: content } }));
                            }}
                            onChange={dateExtraPresets => updateCharacter(char.id, { dateExtraPresets })} />
                    </details>
                        </DateExperiencePicker>
                </Section>



                <DateArtworkSettings char={char} />
            </div>

            </div>
        </div>
    );
};

export default DateSettings;
