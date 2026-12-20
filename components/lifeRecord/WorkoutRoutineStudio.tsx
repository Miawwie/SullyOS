import React, { useRef, useState } from 'react';
import type { APIConfig, WorkoutMove, WorkoutRoutine } from '../../types';
import {
    MAX_MOVE_THUMBS,
    extractWorkoutRoutineFromText,
    extractWorkoutRoutineFromVideo,
    formatSecondsClock,
    getMoveThumbs,
} from '../../utils/videoRoutineExtractor';
import { processImage } from '../../utils/file';
import { deleteBlobRefIfUnreferenced, migrateDataUrlToRef } from '../../utils/blobRef';
import TokenImg from '../os/TokenImg';
import {
    FourPointStar,
    LifeIcons,
    OrnateFanCard,
    OrnateSectionTitle,
    OrnateTicketPlaque,
} from './OrnatePrimitives';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

export interface WorkoutRoutineStudioProps {
    routines: WorkoutRoutine[];
    apiConfig: APIConfig;
    onSaveRoutine: (routine: WorkoutRoutine) => Promise<void>;
    onDeleteRoutine: (routine: WorkoutRoutine) => Promise<void>;
    onStartRoutine: (routine: WorkoutRoutine) => void;
    addToast: (msg: string, type: 'info' | 'success' | 'error') => void;
}

interface DraftMove {
    id: string;
    name: string;
    sec: string;
    cue: string;
    isRest: boolean;
    thumbRefs: string[];
}

const createDefaultDraftMoves = (): DraftMove[] => [
    { id: `dm-${Date.now()}-1`, name: '开肩沉肘热身', sec: '45', cue: '沉肩夹背，配合均匀呼吸', isRest: false, thumbRefs: [] },
    { id: `dm-${Date.now()}-2`, name: '组间调整呼吸', sec: '15', cue: '放松斜方肌', isRest: true, thumbRefs: [] },
];

export const WorkoutRoutineStudio: React.FC<WorkoutRoutineStudioProps> = ({
    routines,
    apiConfig,
    onSaveRoutine,
    onDeleteRoutine,
    onStartRoutine,
    addToast,
}) => {
  const { t } = useLanguage();
    const [showComposer, setShowComposer] = useState(false);
    const [editingRoutine, setEditingRoutine] = useState<WorkoutRoutine | null>(null);
    const [draftTitle, setDraftTitle] = useState('');
    const [draftMoves, setDraftMoves] = useState<DraftMove[]>(createDefaultDraftMoves);

    const [showAiHelper, setShowAiHelper] = useState(false);
    const [aiHelperMode, setAiHelperMode] = useState<'text' | 'video'>('text');
    const [rawText, setRawText] = useState('');
    const [saveVideoThumbs, setSaveVideoThumbs] = useState(true);
    const [busyStage, setBusyStage] = useState<string | null>(null);

    const [expandedId, setExpandedId] = useState<string | null>(null);

    // 编排草稿内为指定动作添加 1~4 张配图（支持一次多选）
    const movePhotoInputRef = useRef<HTMLInputElement>(null);
    const pendingDraftMoveIdxRef = useRef<number | null>(null);

    // 已保存动作单内直接为某个动作追加配图
    const quickAttachInputRef = useRef<HTMLInputElement>(null);
    const pendingQuickAttachRef = useRef<{ routineId: string; moveId: string } | null>(null);

    const videoInputRef = useRef<HTMLInputElement>(null);

    const openNewComposer = () => {
        setEditingRoutine(null);
        setDraftTitle('');
        setDraftMoves(createDefaultDraftMoves());
        setShowAiHelper(false);
        setShowComposer(true);
    };

    const openEditComposer = (routine: WorkoutRoutine) => {
        setEditingRoutine(routine);
        setDraftTitle(routine.title);
        setDraftMoves(
            routine.moves.map(m => ({
                id: m.id,
                name: m.name,
                sec: String(m.durationSec || 40),
                cue: m.cue || '',
                isRest: Boolean(m.isRest),
                thumbRefs: getMoveThumbs(m),
            })),
        );
        setShowAiHelper(false);
        setShowComposer(true);
    };

    const handlePickDraftMovePhotos = (idx: number) => {
        pendingDraftMoveIdxRef.current = idx;
        movePhotoInputRef.current?.click();
    };

    const onDraftMovePhotoFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || []);
        e.target.value = '';
        const idx = pendingDraftMoveIdxRef.current;
        pendingDraftMoveIdxRef.current = null;
        if (files.length === 0 || idx === null) return;

        const curCount = draftMoves[idx]?.thumbRefs.length || 0;
        const remain = MAX_MOVE_THUMBS - curCount;
        if (remain <= 0) {
            addToast(t('auto_a0ae6acb').split('{MAX_MOVE_THUMBS}').join(String(MAX_MOVE_THUMBS)), 'info');
            return;
        }

        try {
            const addedRefs: string[] = [];
            for (const file of files.slice(0, remain)) {
                const base64 = await processImage(file);
                const ref = await migrateDataUrlToRef(base64);
                addedRefs.push(ref);
            }
            setDraftMoves(list =>
                list.map((m, i) =>
                    i === idx ? { ...m, thumbRefs: [...m.thumbRefs, ...addedRefs].slice(0, MAX_MOVE_THUMBS) } : m,
                ),
            );
            addToast(t('auto_1b1fdc1f').split('{length}').join(String(addedRefs.length)), 'success');
        } catch (err: any) {
            addToast(err?.message || t('auto_25cb794b'), 'error');
        }
    };

    const removeDraftMoveThumb = (moveIdx: number, thumbIdx: number) => {
        setDraftMoves(list =>
            list.map((m, i) =>
                i === moveIdx ? { ...m, thumbRefs: m.thumbRefs.filter((_, ti) => ti !== thumbIdx) } : m,
            ),
        );
    };

    const handleQuickAttachMovePhotos = (routineId: string, moveId: string) => {
        pendingQuickAttachRef.current = { routineId, moveId };
        quickAttachInputRef.current?.click();
    };

    const onQuickAttachFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || []);
        e.target.value = '';
        const target = pendingQuickAttachRef.current;
        pendingQuickAttachRef.current = null;
        if (files.length === 0 || !target) return;
        const routine = routines.find(r => r.id === target.routineId);
        const move = routine?.moves.find(m => m.id === target.moveId);
        if (!routine || !move) return;

        const existing = getMoveThumbs(move);
        const remain = MAX_MOVE_THUMBS - existing.length;
        if (remain <= 0) {
            addToast(t('auto_a0ae6acb').split('{MAX_MOVE_THUMBS}').join(String(MAX_MOVE_THUMBS)), 'info');
            return;
        }

        try {
            const added: string[] = [];
            for (const file of files.slice(0, remain)) {
                const base64 = await processImage(file);
                const ref = await migrateDataUrlToRef(base64);
                added.push(ref);
            }
            const nextThumbs = [...existing, ...added].slice(0, MAX_MOVE_THUMBS);
            const updated: WorkoutRoutine = {
                ...routine,
                updatedAt: Date.now(),
                moves: routine.moves.map(m =>
                    m.id === target.moveId
                        ? { ...m, thumbRef: nextThumbs[0], thumbRefs: nextThumbs }
                        : m,
                ),
            };
            await onSaveRoutine(updated);
            addToast(t('auto_8013b482').split('{name}').join(String(move.name)).split('{length}').join(String(nextThumbs.length)).split('{MAX_MOVE_THUMBS}').join(String(MAX_MOVE_THUMBS)), 'success');
        } catch (err: any) {
            addToast(err?.message || t('auto_b60484cf'), 'error');
        }
    };

    const handleQuickRemoveSavedThumb = async (routine: WorkoutRoutine, moveId: string, thumbIdx: number) => {
        const move = routine.moves.find(m => m.id === moveId);
        if (!move) return;
        const prevThumbs = getMoveThumbs(move);
        const removedRef = prevThumbs[thumbIdx];
        const nextThumbs = prevThumbs.filter((_, i) => i !== thumbIdx);
        const updated: WorkoutRoutine = {
            ...routine,
            updatedAt: Date.now(),
            moves: routine.moves.map(m =>
                m.id === moveId
                    ? {
                        ...m,
                        thumbRef: nextThumbs[0],
                        thumbRefs: nextThumbs.length > 0 ? nextThumbs : undefined,
                    }
                    : m,
            ),
        };
        await onSaveRoutine(updated);
        if (removedRef) {
            await deleteBlobRefIfUnreferenced(removedRef).catch(() => {});
        }
    };

    const moveRowStep = (idx: number, dir: -1 | 1) => {
        setDraftMoves(list => {
            const nextIdx = idx + dir;
            if (nextIdx < 0 || nextIdx >= list.length) return list;
            const copy = [...list];
            const [picked] = copy.splice(idx, 1);
            copy.splice(nextIdx, 0, picked);
            return copy;
        });
    };

    const handleSaveDraft = async () => {
        const valid: WorkoutMove[] = draftMoves
            .map((m, i) => {
                const refs = m.thumbRefs.filter(Boolean).slice(0, MAX_MOVE_THUMBS);
                return {
                    id: m.id || `m-${Date.now()}-${i}`,
                    name: m.name.trim(),
                    durationSec: Math.min(1800, Math.max(5, parseInt(m.sec, 10) || 40)),
                    isRest: m.isRest || /^(休息|组间休息)/i.test(m.name.trim()),
                    cue: m.cue.trim() || undefined,
                    ...(refs[0] ? { thumbRef: refs[0] } : {}),
                    ...(refs.length > 0 ? { thumbRefs: refs } : {}),
                };
            })
            .filter(m => m.name);

        if (!draftTitle.trim() || valid.length === 0) {
            addToast(t('auto_5928267f'), 'error');
            return;
        }

        const now = Date.now();
        const prevRefs = new Set((editingRoutine?.moves || []).flatMap(m => getMoveThumbs(m)));
        const nextRefs = new Set(valid.flatMap(m => getMoveThumbs(m)));

        const saved: WorkoutRoutine = {
            id: editingRoutine?.id || `routine-${now}`,
            title: draftTitle.trim(),
            totalDurationSec: valid.reduce((s, x) => s + x.durationSec, 0),
            sourceNote: editingRoutine?.sourceNote || '图文动作编排',
            moves: valid,
            createdAt: editingRoutine?.createdAt || now,
            updatedAt: now,
            lastCompletedAt: editingRoutine?.lastCompletedAt,
        };

        await onSaveRoutine(saved);
        for (const oldRef of prevRefs) {
            if (!nextRefs.has(oldRef)) {
                await deleteBlobRefIfUnreferenced(oldRef).catch(() => {});
            }
        }
        setShowComposer(false);
        setEditingRoutine(null);
        setExpandedId(saved.id);
        addToast(editingRoutine ? t('auto_2c38b18c').split('{title}').join(String(saved.title)) : t('auto_f18e918b').split('{title}').join(String(saved.title)), 'success');
    };

    const handleAiTextToDraft = async () => {
        if (!rawText.trim()) {
            addToast(t('auto_ab268ca2'), 'error');
            return;
        }
        setBusyStage('正在将文字整理进编排草稿…');
        try {
            const parsed = await extractWorkoutRoutineFromText({
                rawText,
                titleHint: draftTitle.trim() || undefined,
                apiConfig,
            });
            if (!draftTitle.trim()) setDraftTitle(parsed.title);
            setDraftMoves(
                parsed.moves.map(m => ({
                    id: m.id,
                    name: m.name,
                    sec: String(m.durationSec),
                    cue: m.cue || '',
                    isRest: Boolean(m.isRest),
                    thumbRefs: [],
                })),
            );
            setRawText('');
            setShowAiHelper(false);
            addToast(t('auto_dc12c2df').split('{length}').join(String(parsed.moves.length)), 'success');
        } catch (err: any) {
            addToast(err?.message || t('auto_dbb5890f'), 'error');
        } finally {
            setBusyStage(null);
        }
    };

    const handleAiVideoToDraft = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        setBusyStage('正在抽帧整理跟练草稿…');
        try {
            const parsed = await extractWorkoutRoutineFromVideo({
                file,
                titleHint: draftTitle.trim() || undefined,
                saveThumbnails: saveVideoThumbs,
                apiConfig,
                onStage: s => setBusyStage(s),
            });
            if (!draftTitle.trim()) setDraftTitle(parsed.title);
            setDraftMoves(
                parsed.moves.map(m => ({
                    id: m.id,
                    name: m.name,
                    sec: String(m.durationSec),
                    cue: m.cue || '',
                    isRest: Boolean(m.isRest),
                    thumbRefs: getMoveThumbs(m),
                })),
            );
            setShowAiHelper(false);
            addToast(t('auto_dd60613f').split('{length}').join(String(parsed.moves.length)), 'success');
        } catch (err: any) {
            addToast(err?.message || t('auto_87be9349'), 'error');
        } finally {
            setBusyStage(null);
        }
    };

    return (
        <OrnateTicketPlaque withTape className="space-y-3">
            <OrnateSectionTitle
                title={t('auto_d4be2cad')}
                subtitle={t('auto_0b8df695')}
                rightSlot={
                    <button
                        type="button"
                        onClick={() => (showComposer ? setShowComposer(false) : openNewComposer())}
                        className="px-3.5 py-1.5 text-xs font-bold lf-btn-primary"
                    >
                        {showComposer ? t('auto_11131790') : t('auto_d4483691')}
                    </button>
                }
            />

            {/* 支持一次多选图片（最多补满 4 张） */}
            <input ref={movePhotoInputRef} type="file" accept="image/*" multiple className="hidden" onChange={onDraftMovePhotoFiles} />
            <input ref={quickAttachInputRef} type="file" accept="image/*" multiple className="hidden" onChange={onQuickAttachFiles} />
            <input ref={videoInputRef} type="file" accept="video/*" className="hidden" onChange={handleAiVideoToDraft} />

            {/* ─── 图文动作编排工作台 ─── */}
            {showComposer && (
                <OrnateFanCard alt className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold" style={{ color: 'var(--lf-crimson)' }}>
                            ✦ {editingRoutine ? t('auto_8617c363').split('{title}').join(String(editingRoutine.title)) : t('auto_5eebb30d')}
                        </span>
                        <button
                            type="button"
                            onClick={() => setShowAiHelper(v => !v)}
                            className="px-2.5 py-1 text-[10.5px] font-bold lf-btn-brass bg-white"
                        >
                            {showAiHelper ? t('auto_3baac742') : t('auto_7b388a0d')}
                        </button>
                    </div>

                    {showAiHelper && (
                        <div className="rounded-2xl p-3 space-y-2 bg-white" style={{ border: '1px dashed var(--lf-rule-strong)' }}>
                            <div className="flex gap-1.5">
                                <button
                                    type="button"
                                    onClick={() => setAiHelperMode('text')}
                                    className={`flex-1 py-1 text-[11px] font-bold ${aiHelperMode === 'text' ? 'lf-btn-primary' : 'lf-btn-brass'}`}
                                >{t('auto_e5bd583f')}</button>
                                <button
                                    type="button"
                                    onClick={() => setAiHelperMode('video')}
                                    className={`flex-1 py-1 text-[11px] font-bold ${aiHelperMode === 'video' ? 'lf-btn-primary' : 'lf-btn-brass'}`}
                                >{t('auto_bca07b99')}</button>
                            </div>
                            {aiHelperMode === 'text' ? (
                                <div className="space-y-1.5">
                                    <textarea
                                        value={rawText}
                                        onChange={e => setRawText(e.target.value)}
                                        placeholder={t('auto_143e46ea')}
                                        className="w-full h-16 p-2.5 rounded-xl text-xs outline-none resize-none"
                                        style={{ background: 'var(--lf-card-alt)', color: 'var(--lf-ink)', border: '1px solid var(--lf-rule)' }}
                                    />
                                    <button
                                        type="button"
                                        disabled={!!busyStage}
                                        onClick={handleAiTextToDraft}
                                        className="w-full py-1.5 text-xs font-bold lf-btn-primary disabled:opacity-50"
                                    >
                                        {busyStage || t('auto_ee6bbd0f')}
                                    </button>
                                </div>
                            ) : (
                                <div className="space-y-1.5">
                                    <label className="flex items-center gap-2 text-[11px] cursor-pointer" style={{ color: 'var(--lf-muted)' }}>
                                        <input
                                            type="checkbox"
                                            checked={saveVideoThumbs}
                                            onChange={e => setSaveVideoThumbs(e.target.checked)}
                                        />
                                        <span>{t('auto_8215d635')}</span>
                                    </label>
                                    <button
                                        type="button"
                                        disabled={!!busyStage}
                                        onClick={() => videoInputRef.current?.click()}
                                        className="w-full py-1.5 text-xs font-bold lf-btn-primary disabled:opacity-50"
                                    >
                                        {busyStage || t('auto_89646e65')}
                                    </button>
                                </div>
                            )}
                        </div>
                    )}

                    <input
                        value={draftTitle}
                        onChange={e => setDraftTitle(e.target.value)}
                        placeholder={t('auto_31727cb9')}
                        className="lf-ruled-input w-full font-bold"
                    />

                    {/* 逐动作卡片（每组动作支持 0~4 张步骤参考图） */}
                    <div className="space-y-2.5 max-h-80 overflow-y-auto pr-0.5">
                        {draftMoves.map((mv, idx) => (
                            <div
                                key={mv.id}
                                className="rounded-2xl p-3 space-y-2 bg-white"
                                style={{ border: '1px solid var(--lf-rule)' }}
                            >
                                <div className="flex items-center gap-1.5">
                                    <span className="text-[11px] font-bold tabular-nums shrink-0" style={{ color: 'var(--lf-crimson)' }}>
                                        {String(idx + 1).padStart(2, '0')}.
                                    </span>
                                    <input
                                        value={mv.name}
                                        onChange={e => setDraftMoves(list => list.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)))}
                                        placeholder={t('auto_eff8ea62').split('{p}').join(String(idx + 1))}
                                        className="lf-ruled-input flex-1 min-w-0 font-bold !py-0.5"
                                    />
                                    <label className="flex items-baseline gap-0.5 text-[11px] shrink-0" style={{ color: 'var(--lf-muted)' }}>
                                        <input
                                            type="number"
                                            min={5}
                                            max={1800}
                                            value={mv.sec}
                                            onChange={e => setDraftMoves(list => list.map((x, i) => (i === idx ? { ...x, sec: e.target.value } : x)))}
                                            className="lf-ruled-input w-11 text-center font-bold tabular-nums !py-0.5"
                                        />
                                        <span>{t('auto_eb6aaba1')}</span>
                                    </label>
                                </div>

                                <input
                                    value={mv.cue}
                                    onChange={e => setDraftMoves(list => list.map((x, i) => (i === idx ? { ...x, cue: e.target.value } : x)))}
                                    placeholder={t('auto_8e5ee907')}
                                    className="w-full bg-transparent text-[11px] outline-none"
                                    style={{ color: 'var(--lf-muted)' }}
                                />

                                {/* 0~4 张分步动作参考图横排槽位 */}
                                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                                    {mv.thumbRefs.map((ref, ti) => (
                                        <div key={`${ref}-${ti}`} className="relative group">
                                            <TokenImg
                                                value={ref}
                                                alt={`${mv.name || '动作'} 图${ti + 1}`}
                                                className="w-16 h-14 rounded-xl object-cover"
                                                style={{ border: '1px solid var(--lf-rule-strong)' }}
                                            />
                                            <span
                                                className="absolute bottom-0.5 left-1 px-1 rounded text-[9px] font-bold bg-black/45 text-white tabular-nums"
                                            >
                                                {ti + 1}
                                            </span>
                                            <button
                                                type="button"
                                                aria-label={t('auto_9cceb1bd').split('{p}').join(String(ti + 1))}
                                                onClick={() => removeDraftMoveThumb(idx, ti)}
                                                className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-black/65 text-white text-[9px] flex items-center justify-center"
                                            >
                                                ✕
                                            </button>
                                        </div>
                                    ))}

                                    {mv.thumbRefs.length < MAX_MOVE_THUMBS && (
                                        <button
                                            type="button"
                                            onClick={() => handlePickDraftMovePhotos(idx)}
                                            className="h-14 px-2.5 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold"
                                            style={{
                                                background: 'var(--lf-card-alt)',
                                                border: '1px dashed var(--lf-rule-strong)',
                                                color: 'var(--lf-crimson)',
                                            }}
                                        >
                                            {LifeIcons.camera('currentColor')}
                                            <span>{tx('+ 配图 ({length}/{MAX_MOVE_THUMBS})', { length: mv.thumbRefs.length, MAX_MOVE_THUMBS })}</span>
                                        </button>
                                    )}
                                </div>

                                <div className="flex items-center justify-between pt-1 text-[10.5px] border-t border-dashed" style={{ borderColor: 'var(--lf-rule-soft)' }}>
                                    <button
                                        type="button"
                                        onClick={() => setDraftMoves(list => list.map((x, i) => (i === idx ? { ...x, isRest: !x.isRest } : x)))}
                                        className={`px-2.5 py-0.5 text-[10px] ${mv.isRest ? 'lf-btn-primary' : 'lf-btn-brass'}`}
                                    >
                                        {mv.isRest ? t('auto_8600cc58') : t('auto_c98a4b1b')}
                                    </button>
                                    <div className="flex items-center gap-1.5" style={{ color: 'var(--lf-muted)' }}>
                                        <button type="button" disabled={idx === 0} onClick={() => moveRowStep(idx, -1)} className="px-1 disabled:opacity-30">↑</button>
                                        <button type="button" disabled={idx + 1 >= draftMoves.length} onClick={() => moveRowStep(idx, 1)} className="px-1 disabled:opacity-30">↓</button>
                                        <button
                                            type="button"
                                            onClick={() => setDraftMoves(list => (list.length > 1 ? list.filter((_, i) => i !== idx) : list))}
                                            className="px-1 hover:text-rose-500"
                                        >
                                            ✕
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>

                    <div className="grid grid-cols-3 gap-1.5 pt-1">
                        <button
                            type="button"
                            onClick={() => setDraftMoves(list => [...list, { id: `dm-${Date.now()}`, name: '', sec: '45', cue: '', isRest: false, thumbRefs: [] }])}
                            className="py-2 text-xs font-bold lf-btn-brass bg-white"
                        >{t('auto_345bf2f0')}</button>
                        <button
                            type="button"
                            onClick={() => setDraftMoves(list => [...list, { id: `dm-${Date.now()}-r`, name: '组间休息', sec: '15', cue: '深呼吸放松', isRest: true, thumbRefs: [] }])}
                            className="py-2 text-xs font-bold lf-btn-brass bg-white"
                        >{t('auto_71842c98')}</button>
                        <button
                            type="button"
                            onClick={handleSaveDraft}
                            className="py-2 text-xs font-bold lf-btn-primary"
                        >{t('auto_f6832787')}</button>
                    </div>
                </OrnateFanCard>
            )}

            {/* ─── 已保存动作单列表 ─── */}
            {routines.length === 0 ? (
                <div className="py-5 px-3 text-center rounded-2xl" style={{ background: 'var(--lf-card-alt)', border: '1px dashed var(--lf-rule-strong)' }}>
                    <p className="text-xs" style={{ color: 'var(--lf-muted)' }}>{t('auto_72923ef2')}</p>
                </div>
            ) : (
                <div className="space-y-2">
                    {routines.map(r => {
                        const isOpen = expandedId === r.id;
                        const totalThumbs = r.moves.reduce((sum, m) => sum + getMoveThumbs(m).length, 0);
                        return (
                            <OrnateFanCard key={r.id} alt={!isOpen} className="!p-3">
                                <div className="flex items-center justify-between gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setExpandedId(isOpen ? null : r.id)}
                                        className="min-w-0 flex-1 text-left"
                                    >
                                        <div className="text-[13.5px] font-bold truncate flex items-center gap-1.5" style={{ color: 'var(--lf-ink)' }}>
                                            <FourPointStar size={7} color="var(--lf-crimson)" />
                                            <span className="truncate">{r.title}</span>
                                        </div>
                                        <div className="text-[11px] mt-0.5 tabular-nums" style={{ color: 'var(--lf-muted)' }}>{tx('共 {length} 组 · {p}', { length: r.moves.length, p: formatSecondsClock(r.totalDurationSec) })}{totalThumbs > 0 ? t('auto_126a5ec7').split('{totalThumbs}').join(String(totalThumbs)) : ''}
                                        </div>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => onStartRoutine(r)}
                                        className="shrink-0 px-3.5 py-1.5 text-xs font-bold lf-btn-primary"
                                    >{t('auto_760726b5')}</button>
                                </div>

                                {isOpen && (
                                    <div className="mt-2.5 pt-2.5 space-y-2 border-t border-dashed" style={{ borderColor: 'var(--lf-rule)' }}>
                                        {r.moves.map((mv, idx) => {
                                            const thumbs = getMoveThumbs(mv);
                                            return (
                                                <div
                                                    key={mv.id}
                                                    className="rounded-xl p-2.5 space-y-1.5 bg-white"
                                                    style={{ border: '1px solid var(--lf-rule)' }}
                                                >
                                                    <div className="flex items-center justify-between gap-2 text-xs">
                                                        <span className="font-bold truncate" style={{ color: 'var(--lf-ink)' }}>
                                                            <span className="tabular-nums mr-1" style={{ color: 'var(--lf-crimson)' }}>
                                                                {String(idx + 1).padStart(2, '0')}.
                                                            </span>
                                                            {mv.name}
                                                        </span>
                                                        <span className="tabular-nums shrink-0 font-bold" style={{ color: 'var(--lf-crimson)' }}>
                                                            {mv.durationSec}s
                                                        </span>
                                                    </div>

                                                    {mv.cue && (
                                                        <p className="text-[11px] leading-snug" style={{ color: 'var(--lf-muted)' }}>
                                                            {mv.cue}
                                                        </p>
                                                    )}

                                                    {/* 已存动作的 0~4 张配图展示与快捷增删 */}
                                                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                                        {thumbs.map((ref, ti) => (
                                                            <div key={`${ref}-${ti}`} className="relative">
                                                                <TokenImg
                                                                    value={ref}
                                                                    alt={t('auto_87ececeb').split('{name}').join(String(mv.name)).split('{p}').join(String(ti + 1))}
                                                                    className="w-16 h-12 rounded-lg object-cover"
                                                                    style={{ border: '1px solid var(--lf-rule-strong)' }}
                                                                />
                                                                <span className="absolute bottom-0.5 left-1 px-1 rounded text-[8.5px] font-bold bg-black/45 text-white tabular-nums">
                                                                    {ti + 1}
                                                                </span>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => void handleQuickRemoveSavedThumb(r, mv.id, ti)}
                                                                    className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-black/60 text-white text-[9px] flex items-center justify-center"
                                                                >
                                                                    ✕
                                                                </button>
                                                            </div>
                                                        ))}
                                                        {thumbs.length < MAX_MOVE_THUMBS && (
                                                            <button
                                                                type="button"
                                                                onClick={() => handleQuickAttachMovePhotos(r.id, mv.id)}
                                                                className="h-12 px-2.5 rounded-lg flex items-center gap-1 text-[10px] font-semibold"
                                                                style={{
                                                                    background: 'var(--lf-card-alt)',
                                                                    border: '1px dashed var(--lf-rule-strong)',
                                                                    color: 'var(--lf-crimson)',
                                                                }}
                                                            >
                                                                <span>{tx('+配图 ({length}/{MAX_MOVE_THUMBS})', { length: thumbs.length, MAX_MOVE_THUMBS })}</span>
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })}

                                        <div className="flex items-center justify-between pt-1">
                                            <button
                                                type="button"
                                                onClick={() => openEditComposer(r)}
                                                className="px-3 py-1 text-[11px] font-bold lf-btn-brass bg-white"
                                            >{t('auto_2ea06b73')}</button>
                                            <button
                                                type="button"
                                                onClick={() => onDeleteRoutine(r)}
                                                className="text-[11px] px-2 py-1"
                                                style={{ color: 'var(--lf-faint)' }}
                                            >{t('auto_ff4d9f1f')}</button>
                                        </div>
                                    </div>
                                )}
                            </OrnateFanCard>
                        );
                    })}
                </div>
            )}
        </OrnateTicketPlaque>
    );
};

export default WorkoutRoutineStudio;
