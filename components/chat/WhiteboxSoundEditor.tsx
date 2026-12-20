import React, { useRef, useState } from 'react';
import BeautyConfirmDialog from '../share/BeautyConfirmDialog';
import Switch from '../os/Switch';
import { useOS } from '../../context/OSContext';
import { readShareText } from '../../utils/pngShare';
import { shareOrDownloadFile } from '../../utils/shareExport';
import { AUDIO_FILE_ACCEPT } from '../../utils/localMusic';
import {
    BUILTIN_SOUNDS,
    WhiteboxSound,
    playWhiteboxSound,
    unlockWhiteboxAudio,
    isCustomAudioSrc,
    encodeSoundShare,
    decodeSoundShare,
} from '../../utils/whiteboxSound';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

// 白框「提示音」编辑器（独立于白框 CSS）。
//
// 触发时机（播放逻辑见 apps/Chat.tsx）：仅当"ta 新发的消息"成为会话最后一条时响一次；
// 你自己发消息 / 翻旧记录都不会响。
//
// 存储与分享：
// - 默认「解绑」——提示音独立存在角色字段里，样式分享码保持轻量、纯 CSS。提示音可用下方「分享码」单独传。
// - 打开「绑定到进阶样式」——提示音会写进白框 CSS 的指令注释，跟白框一起分享出去（随时可解绑）。
// 本组件不关心存哪，只吐出 (sound, bound) 的变化，落地位置由 Chat.tsx 决定。

// 上传音频转 data URI 的体积上限：绑定分享时会进分享码，太大会爆；提示音本就该短，200KB 足够。
const MAX_UPLOAD_BYTES = 200 * 1024;

const readFileAsDataUrl = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
    });

const copyText = async (text: string): Promise<boolean> => {
    try { await navigator.clipboard.writeText(text); return true; } catch { /* fall through */ }
    try {
        const ta = document.createElement('textarea');
        ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        const ok = document.execCommand('copy'); document.body.removeChild(ta); return ok;
    } catch { return false; }
};

interface Props {
    sound: WhiteboxSound | null;
    onChangeSound: (sound: WhiteboxSound | null) => void;
    /** 「绑定到进阶样式」开关；全局默认提示音不涉及绑定，传 false 隐藏。默认显示。 */
    showBind?: boolean;
    bound?: boolean;
    onChangeBound?: (bound: boolean) => void;
    /** 顶部提示条文案（区分「角色版」与「全局默认版」）。 */
    hint?: React.ReactNode;
}

const WhiteboxSoundEditor: React.FC<Props> = ({ sound, onChangeSound, showBind = true, bound = false, onChangeBound, hint }) => {
  const { t } = useLanguage();
    const volume = sound?.volume ?? 0.6;
    const src = sound?.src || '';
    const isBuiltin = !!BUILTIN_SOUNDS[src];
    const isCustom = !!src && isCustomAudioSrc(src);
    const isUpload = isCustom && !/^https?:/i.test(src);

    const [urlDraft, setUrlDraft] = useState(isCustom && /^https?:/i.test(src) ? src : '');
    const [busy, setBusy] = useState(false);
    const [pendingOverwrite, setPendingOverwrite] = useState<
        null | { kind: 'clear' } | { kind: 'replace'; next: { src: string; volume: number } }
    >(null);
    const fileRef = useRef<HTMLInputElement>(null);
    const { addToast } = useOS();
    // 粘贴分享码用就地展开的一行输入框，不用原生 prompt（iOS 全屏 PWA 里会打断操作、也不跟主题）；null 表示收起
    const [importDraft, setImportDraft] = useState<string | null>(null);

    const applyNextSound = (next: { src: string; volume: number }) => {
        unlockWhiteboxAudio();
        onChangeSound(next);
        playWhiteboxSound(next); // 点一下即试听
    };

    const pickBuiltin = (key: string) => {
        const next = { src: key, volume };
        if (isUpload) {
            setPendingOverwrite({ kind: 'replace', next });
            return;
        }
        applyNextSound(next);
    };

    const setVolume = (v: number) => {
        if (!src) return;
        onChangeSound({ src, volume: v });
    };

    const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        if (!file.type.startsWith('audio/')) { addToast(t('auto_2dcdf9db'), 'error'); return; }
        if (file.size > MAX_UPLOAD_BYTES) {
            addToast(t('auto_231d3484').split('{p}').join(String(Math.round(file.size / 1024))).split('{p2}').join(String(MAX_UPLOAD_BYTES / 1024)), 'error');
            return;
        }
        setBusy(true);
        try {
            const dataUrl = await readFileAsDataUrl(file);
            unlockWhiteboxAudio();
            const next = { src: dataUrl, volume };
            onChangeSound(next);
            playWhiteboxSound(next);
        } catch {
            addToast(t('auto_35e6d0bf'), 'error');
        } finally {
            setBusy(false);
        }
    };

    const applyUrl = () => {
        const u = urlDraft.trim();
        if (!u) return;
        if (!/^https?:\/\//i.test(u)) { addToast(t('auto_a1f766a9'), 'error'); return; }
        const next = { src: u, volume };
        if (isUpload) {
            setPendingOverwrite({ kind: 'replace', next });
            return;
        }
        applyNextSound(next);
    };

    const clearSound = () => { onChangeSound(null); setUrlDraft(''); };

    const handleShareExport = async () => {
        if (!sound) return;
        const ok = await copyText(encodeSoundShare(sound));
        if (ok) addToast(t('auto_26711e19'), 'success');
        else addToast(t('auto_7bdd9cc1'), 'error');
    };
    const handleShareImport = () => setImportDraft('');
    const submitImportDraft = () => {
        const code = importDraft?.trim();
        setImportDraft(null);
        if (!code) return;
        importSoundCode(code);
    };
    const importSoundCode = (code: string) => {
        const incoming = decodeSoundShare(code);
        if (!incoming) { addToast(t('auto_a8305bcd'), 'error'); return; }
        unlockWhiteboxAudio();
        onChangeSound(incoming);
        playWhiteboxSound(incoming);
    };

    const chipCls = (active: boolean) =>
        `rounded-full px-3 py-1.5 text-[11px] font-semibold transition-all active:scale-95 ${
            active ? 'bg-primary text-white shadow-sm' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
        }`;

    return (
        <div className="space-y-4">
            <div className="rounded-2xl border border-amber-100 bg-amber-50/70 px-3.5 py-2.5 text-[11px] leading-relaxed text-amber-700">
                {hint ?? <>{t('auto_bf47e01a')}{' '}<b>{t('auto_69cd72a2')}</b>{' '}{t('auto_c3e9a2f7')}</>}
            </div>

            {/* 内置音效 */}
            <div>
                <div className="mb-2 text-[11px] font-bold text-slate-500">{t('auto_cbac42fb')}{' '}<span className="font-normal text-slate-400">{t('auto_4b72cbd5')}</span></div>
                <div className="flex flex-wrap gap-1.5">
                    {Object.entries(BUILTIN_SOUNDS).map(([key, s]) => (
                        <button key={key} onClick={() => pickBuiltin(key)} className={chipCls(isBuiltin && src === key)}>
                            {isBuiltin && src === key ? '✓ ' : ''}{s.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* 上传 / URL */}
            <div>
                <div className="mb-2 text-[11px] font-bold text-slate-500">{t('auto_c493338e')}{' '}<span className="font-normal text-slate-400">{t('auto_c9385f15')}</span></div>
                <div className="flex flex-wrap items-center gap-2">
                    <input ref={fileRef} type="file" accept={AUDIO_FILE_ACCEPT} className="hidden" onChange={handleUpload} />
                    <button
                        onClick={() => fileRef.current?.click()}
                        disabled={busy}
                        className="rounded-xl border border-primary/20 bg-primary/10 px-3 py-1.5 text-[11px] font-semibold text-primary hover:bg-primary/15 disabled:opacity-50"
                    >{busy ? t('auto_f950213a') : t('auto_ad59e848')}</button>
                    {isUpload && (
                        <span className="rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-semibold text-emerald-600">{t('auto_d41a0c09')}</span>
                    )}
                </div>
                <div className="mt-2 flex items-center gap-1.5">
                    <input
                        value={urlDraft}
                        onChange={(e) => setUrlDraft(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter') applyUrl(); }}
                        placeholder="https://…/ding.mp3"
                        className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-[11px] text-slate-600 outline-none focus:border-primary/40"
                    />
                    <button onClick={applyUrl} className="shrink-0 rounded-xl bg-slate-100 px-3 py-1.5 text-[11px] font-semibold text-slate-500 hover:bg-slate-200">{t('auto_6cd9eb96')}</button>
                </div>
            </div>

            {/* 音量 + 试听 + 关闭 */}
            <div>
                <div className="mb-2 flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-500">{t('auto_1aa999a5')}</span>
                    <span className="text-[10px] text-slate-400">{Math.round(volume * 100)}%</span>
                </div>
                <input
                    type="range" min={0} max={1} step={0.05} value={volume}
                    disabled={!src}
                    onChange={(e) => setVolume(Number(e.target.value))}
                    className="w-full accent-primary disabled:opacity-40"
                />
                <div className="mt-3 flex items-center gap-2">
                    <button
                        onClick={() => { unlockWhiteboxAudio(); playWhiteboxSound(sound); }}
                        disabled={!src}
                        className="rounded-xl bg-primary px-4 py-1.5 text-[11px] font-bold text-white hover:bg-primary/90 disabled:opacity-40"
                    >{t('auto_ae09dcb1')}</button>
                    {src && (
                        <button onClick={() => { if (isUpload) setPendingOverwrite({ kind: 'clear' }); else clearSound(); }} className="rounded-xl px-3 py-1.5 text-[11px] font-semibold text-rose-400 hover:bg-rose-50 hover:text-rose-500">{t('auto_8bab3798')}</button>
                    )}
                    <span className="ml-auto text-[10px] text-slate-400">
                        {src ? (isBuiltin ? t('auto_b307682e') : t('auto_ec5ed9bf')) : t('auto_464fb349')}
                    </span>
                </div>
            </div>

            {pendingOverwrite !== null && (
                <BeautyConfirmDialog
                    title={pendingOverwrite.kind === 'clear' ? t('auto_efa115cd') : t('auto_41825932')}
                    confirm={pendingOverwrite.kind === 'clear' ? tx('确认清除') : tx('确认替换')}
                    danger
                    onClose={() => setPendingOverwrite(null)}
                    onConfirm={async () => {
                        if (pendingOverwrite.kind === 'clear') {
                            clearSound();
                        } else {
                            applyNextSound(pendingOverwrite.next);
                        }
                    }}
                >
                    <p>
                        {pendingOverwrite.kind === 'clear'
                            ? t('auto_841b5e97')
                            : t('auto_963086de')}
                    </p>
                </BeautyConfirmDialog>
            )}

            {/* 绑定到进阶样式 开关（全局默认版不显示） */}
            {showBind && (
                <div className="rounded-2xl border border-slate-100 bg-slate-50/70 px-3.5 py-3">
                    <div className="flex items-start justify-between gap-3">
                        <span className="min-w-0">
                            <span className="block text-[12px] font-bold text-slate-700">{t('auto_f8bb688f')}</span>
                            <span className="block text-[10px] leading-snug text-slate-400">
                                {bound
                                    ? t('auto_adb871da')
                                    : t('auto_f3dad346')}
                            </span>
                        </span>
                        <Switch size="sm" checked={bound} onChange={next => onChangeBound?.(next)} aria-label={t('auto_f8bb688f')} />
                    </div>
                </div>
            )}

            {/* 提示音独立分享码 */}
            <div className="flex flex-wrap gap-2">
                <label className="cursor-pointer rounded-lg px-2.5 py-1 text-[10px] font-semibold text-primary">{t('auto_bb46ae85')}<input type="file" accept=".png,.txt,image/png,text/plain" className="sr-only" onChange={async event => {
                        const file = event.target.files?.[0]; event.target.value = ''; if (!file) return;
                        try { importSoundCode(await readShareText(file, 'whitebox-sound')); }
                        catch (error: any) { addToast(error?.message || t('auto_b23f0224'), 'error'); }
                    }} />
                </label>
                <button disabled={!sound} className="rounded-lg px-2.5 py-1 text-[10px] font-semibold text-primary disabled:opacity-30" onClick={async () => {
                    if (!sound) return;
                    try { await shareOrDownloadFile({ content: encodeSoundShare(sound), fileName: '白框提示音.txt', mimeType: 'text/plain', card: { kind: 'whitebox-sound', title: tx('白框提示音') } }); }
                    catch (error: any) { addToast(error?.message || t('auto_f6d7c25e'), 'error'); }
                }}>{t('auto_2a61d1e7')}</button>
            </div>
            <div className="flex items-center gap-2">
                <button onClick={handleShareImport} className="rounded-lg px-2.5 py-1 text-[10px] font-semibold text-slate-400 hover:bg-slate-100 hover:text-slate-600">{t('auto_7ff7ee2a')}</button>
                <button onClick={handleShareExport} disabled={!sound} className={`rounded-lg px-2.5 py-1 text-[10px] font-semibold ${sound ? 'text-slate-400 hover:bg-slate-100 hover:text-slate-600' : 'text-slate-300'}`}>{t('auto_de5f26ae')}</button>
                <span className="ml-auto text-[10px] text-slate-300">{t('auto_27ec150e')}</span>
            </div>
            {importDraft !== null && (
                <div className="flex items-center gap-1.5">
                    <input
                        autoFocus
                        value={importDraft}
                        onChange={(e) => setImportDraft(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter') submitImportDraft(); else if (e.key === 'Escape') setImportDraft(null); }}
                        placeholder={t('auto_74997e4a')}
                        className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-base text-slate-800 placeholder:text-slate-400 outline-none focus:border-primary/40"
                    />
                    <button onClick={submitImportDraft} className="shrink-0 rounded-xl bg-primary px-3 py-1.5 text-xs font-semibold text-white">{t('auto_60e2bcad')}</button>
                    <button onClick={() => setImportDraft(null)} className="shrink-0 rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600">{t('cancel')}</button>
                </div>
            )}
        </div>
    );
};

export default WhiteboxSoundEditor;
