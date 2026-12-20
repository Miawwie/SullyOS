import { ApiInput, ApiSecretInput } from '../components/settings/ApiInput';
import { INIT_SQL, getVectorSyncProgress, subscribeVectorSync, syncLocalToRemote, testConnection } from '../utils/memoryPalace/supabaseVector';
import { ContextBuilder } from '../utils/context';
import { formatUnknownError } from '../utils/errorSelfCheck';

import MemoryMaintenancePanel from '../components/chat/MemoryMaintenancePanel';
import ChatHistoryCleanupModal from '../components/chat/ChatHistoryCleanupModal';
import { MemoryTimeText } from '../components/MemoryTimeText';
import { relativeTimeEdit } from '../utils/memoryPalace/relativeTime';
import { MemoryContentEditor } from '../components/MemoryContentEditor';
import { DB } from '../utils/db';
import { askLinkedArchiveDeletion } from '../utils/memoryPalace/linkedArchiveDeletion';
import { deleteMemoryNode } from '../utils/memoryPalace/deleteMemoryNode';
import { markAmsgStateDirty } from '../utils/amsgStateSync';
import { loadRangeMessagePage, formatRangeTimestamp } from '../utils/memoryPalace/rangeMessagePage';
import { MainApiMemoryChoice, SkipVectorMemoryChoice } from '../components/MemoryGuideActions';
import ApiSlotEditor from '../components/settings/ApiSlotEditor';
import { normalizeApiBaseUrl, normalizeApiCredential, normalizeApiModel } from '../utils/apiConfigNormalize';
import { isBlankApiSlot } from '../utils/apiSlots';
import { hasRunnableMemoryPalaceLlm, resolveMemoryPalaceLlm } from '../utils/memoryPalace/pipeline';
import { useFirstUseGuideStep, GUIDE_SULLY_ID } from '../utils/firstUseGuide';
import React, { useState, useEffect, useLayoutEffect, useRef, useCallback, useMemo } from 'react';
import { useOS } from '../context/OSContext';
import BackButton from '../components/os/BackButton';
import Switch from '../components/os/Switch';
import {
    MemoryRoom, MemoryNode, ROOM_CONFIGS, ROOM_LABELS, getRoomLabel,
    MemoryNodeDB, AnticipationDB, MemoryLinkDB, EventBoxDB,
    migrateOldMemories, runCognitiveDigestion, AUTO_DIGEST_ROUNDS, getDigestRoundCount,
    getAvailableMonths, getAvailableChunks,
    detectPersonalityStyle,
    manuallyBindMemories, removeMemoryFromBox, unbindAllLiveMemories,
    reviveArchivedMemory,
    wipeAllMemoryPalace,
    exportMemoryPalace, importMemoryPalace, isMemoryPalaceExportFile,
    DigestReportDB, PLATE_TITLES,
    bootstrapPlatesFromHistory, markPlateBootstrapDone,
    getBootstrapResume, setBootstrapResume, clearBootstrapResume,
    updateStoredMemoryNode,
    regenerateEventBoxSummary,
    DEFAULT_CHARACTER_ACCOMMODATION,
    EMPTY_PARTIAL_DATE_DRAFT,
    parsePartialDateDraft,
    applyPartialDatePatchToNode,
    getSharedDatePlaceholders,
    syncLinkedArchiveFragmentDates,
    batchUpdateMemoryDates,
} from '../utils/memoryPalace';
import type { Anticipation, MigrationProgress, DigestResult, MemoryLink, EventBox, DigestReport, PartialDateDraft } from '../utils/memoryPalace';
import { confirmExportSafety } from '../utils/exportGuard';
import type { CharacterAccommodationPolicy, CharacterProfile, MemoryPalaceWaterlinePreset, Message } from '../types';
import { CharacterGroupFilterBar, filterCharactersByGroup, GROUP_FILTER_ALL } from '../components/character/CharacterGroupFilter';
import TokenImg from '../components/os/TokenImg';
import { useConfirmDialog } from '../hooks/useConfirmDialog';
import {
    CONTEXT_RANGE_POLICY_VERSION,
    DEFAULT_MANUAL_CONTEXT_LIMIT,
} from '../utils/chatContextRange';
import {
    getRangeEndpointLabel,
    getRangeSelectionHint,
} from '../utils/memoryPalace/rangeSelection';
import { trackEvent } from '../utils/analytics';
import { saveMemoryPalaceExport } from '../utils/memoryPalace/saveExport';
import {
    EXTERNAL_MEMORY_MAX_CHARS,
    getExternalMemoryLengthInfo,
    getExternalMemoryOverLimitMessage,
} from '../utils/memoryPalace/externalMemory';
import {
    MAX_MEMORY_BUFFER_THRESHOLD,
    MAX_MEMORY_HOT_ZONE_SIZE,
    MEMORY_PALACE_WATERLINE_PRESETS,
    MIN_MEMORY_BUFFER_THRESHOLD,
    MIN_MEMORY_HOT_ZONE_SIZE,
    makeCustomMemoryPalaceWaterline,
    resolveMemoryPalaceWaterline,
} from '../utils/memoryPalace/waterline';

const PixelHomeView = React.lazy(() => import('./pixelHome/PixelHomeView'));

// 两个页签共用同一套浅色样式，pixel 只决定哪一页是选中态（像素家园的顶栏也跟着用浅色）
function CharacterHomePages({pixel=false,onChange}:{pixel?:boolean;onChange:(page:'palace'|'pixelHome')=>void}) {
  const { t } = useLanguage();
    return <nav aria-label={t('auto_a34021ea')} style={{display:'flex',gap:4,padding:4,margin:'12px 0',borderRadius:14,background:'#f3f0fa'}}>
        {([{id:'palace',label:tx('记忆房间')},{id:'pixelHome',label:tx('像素家园')}] as const).map(page=><button key={page.id} type="button" aria-pressed={(page.id==='pixelHome')===pixel} onClick={()=>onChange(page.id)} style={{flex:1,padding:'10px 8px',border:0,borderRadius:10,fontSize:12,fontWeight:600,cursor:'pointer',background:(page.id==='pixelHome')===pixel?'#fff':'transparent',color:'#715588'}}>{page.label}</button>)}
    </nav>;
}

/** 年 / 月 / 日三框局部编辑组件：留空的框保持每条记忆原本的对应字段不变 */
const PartialDateFields: React.FC<{
    value: PartialDateDraft;
    onChange: (next: PartialDateDraft) => void;
    placeholders: { year: string; month: string; day: string };
    disabled?: boolean;
    ariaPrefix?: string;
}> = ({ value, onChange, placeholders, disabled, ariaPrefix = '记忆' }) => {
  const { t } = useLanguage();
    const boxStyle: React.CSSProperties = {
        width: '100%', boxSizing: 'border-box', minWidth: 0,
        padding: '6px 8px', borderRadius: 8,
        border: '1px solid #d1d5db', background: 'white',
        fontSize: 13, color: '#111827', outline: 'none',
        textAlign: 'center', fontFamily: 'inherit',
    };
    const unitStyle: React.CSSProperties = {
        fontSize: 12, color: '#6b7280', fontWeight: 600, flexShrink: 0,
    };
    return (
        <div style={{ display: 'grid', gridTemplateColumns: '1.35fr 1fr 1fr', gap: 8, alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4, minWidth: 0 }}>
                <input
                    type="text"
                    inputMode="numeric"
                    aria-label={t('auto_b08efb73').split('{ariaPrefix}').join(String(ariaPrefix))}
                    placeholder={placeholders.year}
                    value={value.year}
                    disabled={disabled}
                    maxLength={4}
                    onChange={e => onChange({ ...value, year: e.target.value.replace(/\s+/g, '') })}
                    style={boxStyle}
                />
                <span style={unitStyle}>{t('auto_6f14c264')}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4, minWidth: 0 }}>
                <input
                    type="text"
                    inputMode="numeric"
                    aria-label={t('auto_58da0f5b').split('{ariaPrefix}').join(String(ariaPrefix))}
                    placeholder={placeholders.month}
                    value={value.month}
                    disabled={disabled}
                    maxLength={2}
                    onChange={e => onChange({ ...value, month: e.target.value.replace(/\s+/g, '') })}
                    style={boxStyle}
                />
                <span style={unitStyle}>{t('auto_d9b59879')}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4, minWidth: 0 }}>
                <input
                    type="text"
                    inputMode="numeric"
                    aria-label={t('auto_4bf680fa').split('{ariaPrefix}').join(String(ariaPrefix))}
                    placeholder={placeholders.day}
                    value={value.day}
                    disabled={disabled}
                    maxLength={2}
                    onChange={e => onChange({ ...value, day: e.target.value.replace(/\s+/g, '') })}
                    style={boxStyle}
                />
                <span style={unitStyle}>{t('auto_15917f3b')}</span>
            </div>
        </div>
    );
};

/** 手动总结面板：每页渲染多少条聊天记录（翻页，避免一次性塞几百条 DOM 卡顿） */
const RANGE_PAGE_SIZE = 50;

/** 手动总结面板：把毫秒时间戳格式化成「2026-03-20 14:30」 */
const fmtRangeTs = formatRangeTimestamp;

/** UI 内部类型：统一描述"关联"来源（EventBox 兄弟 or 旧 MemoryLink） */
type LinkedMemoryUI = {
    /** 伪 link ID，用于 React key */
    id: string;
    /** 关系类型：box 兄弟（live / summary / archived）或 legacy causal link */
    relation: 'box_live' | 'box_summary' | 'box_archived' | 'legacy_causal';
    /** 所属 EventBox（box 关系时非 null） */
    box?: EventBox | null;
    node: MemoryNode;
};

// ─── 房间图标映射 ─────────────────────────────────────

/**
 * 顶部安全区 padding：用 --chrome-top（安全区 + SullyOS 状态栏，状态栏隐藏时自动收回成安全区），
 * 再加 16px 呼吸间距，并保证至少 40px，避免状态栏遮挡按钮。
 * 各视图的最外层滚动容器（自带背景）直接套这个 paddingTop，让背景顺着填到刘海下方。
 */
const SAFE_PAD_TOP: React.CSSProperties['paddingTop'] = 'max(40px, calc(var(--chrome-top) + 16px))';
// 宫殿各层（含像素家园顶栏）的返回键统一用全站 BackButton，颜色沿用原来的灰色文字返回
const MP_BACK_CLS = 'text-slate-500';

/** 房间图标：用纯线条 SVG 代替 emoji，用 currentColor 跟随房间主题色 */
const RoomIcon: React.FC<{ room: MemoryRoom; size?: number; style?: React.CSSProperties }> = ({ room, size = 20, style }) => {
    const commonProps = {
        width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
        stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const,
        style: { display: 'inline-block', verticalAlign: 'middle', ...style },
    };
    switch (room) {
        case 'living_room': // 沙发
            return (
                <svg {...commonProps}>
                    <path d="M3 14v4a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-4" />
                    <path d="M4 14V8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v6" />
                    <path d="M2 14h20" />
                    <path d="M7 14V10h10v4" />
                </svg>
            );
        case 'bedroom': // 床
            return (
                <svg {...commonProps}>
                    <path d="M3 18v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6" />
                    <path d="M3 18h18" />
                    <path d="M3 21v-3M21 21v-3" />
                    <path d="M8 10V7a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v3" />
                </svg>
            );
        case 'study': // 书本
            return (
                <svg {...commonProps}>
                    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z" />
                    <path d="M9 7h7M9 11h5" />
                </svg>
            );
        case 'user_room': // 用户
            return (
                <svg {...commonProps}>
                    <circle cx="12" cy="8" r="4" />
                    <path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8" />
                </svg>
            );
        case 'self_room': // 镜子/自我
            return (
                <svg {...commonProps}>
                    <ellipse cx="12" cy="10" rx="6" ry="8" />
                    <path d="M12 18v4M8 22h8" />
                    <path d="M9 8a3 3 0 0 1 3-3" />
                </svg>
            );
        case 'attic': // 大脑
            return (
                <svg {...commonProps}>
                    <path d="M9.5 3A3.5 3.5 0 0 0 6 6.5v0A3.5 3.5 0 0 0 4 12a3.5 3.5 0 0 0 2 5.5 3.5 3.5 0 0 0 3.5 3.5h0a2.5 2.5 0 0 0 2.5-2.5V5.5A2.5 2.5 0 0 0 9.5 3Z" />
                    <path d="M14.5 3A3.5 3.5 0 0 1 18 6.5v0A3.5 3.5 0 0 1 20 12a3.5 3.5 0 0 1-2 5.5 3.5 3.5 0 0 1-3.5 3.5h0a2.5 2.5 0 0 1-2.5-2.5V5.5A2.5 2.5 0 0 1 14.5 3Z" />
                </svg>
            );
        case 'windowsill': // 日出
            return (
                <svg {...commonProps}>
                    <path d="M12 3v2M4.6 7.6l1.4 1.4M18 9l1.4-1.4M2 14h2M20 14h2" />
                    <path d="M6 14a6 6 0 0 1 12 0" />
                    <path d="M2 19h20" />
                    <path d="M8 22h8" />
                </svg>
            );
        default:
            return null;
    }
};

/** 通用 UI 图标，避免再用 emoji 当图标 */
const Icon: React.FC<{ name: string; size?: number; style?: React.CSSProperties }> = ({ name, size = 16, style }) => {
    const p = {
        width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
        stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const,
        style: { display: 'inline-block', verticalAlign: 'middle', flexShrink: 0, ...style },
    };
    switch (name) {
        case 'palace': // 记忆宫殿总图标：大脑 + 圆顶
            return (
                <svg {...p}>
                    <path d="M12 3a7 7 0 0 0-7 7v8h14v-8a7 7 0 0 0-7-7Z" />
                    <path d="M9 18v3M15 18v3M5 18h14" />
                    <path d="M12 9v6M9 12h6" />
                </svg>
            );
        case 'search':
            return (
                <svg {...p}>
                    <circle cx="11" cy="11" r="7" />
                    <path d="m20 20-3.5-3.5" />
                </svg>
            );
        case 'settings':
            return (
                <svg {...p}>
                    <circle cx="12" cy="12" r="3" />
                    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
                </svg>
            );
        case 'list':
            return (
                <svg {...p}>
                    <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />
                </svg>
            );
        case 'box':
            return (
                <svg {...p}>
                    <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
                    <path d="m3.3 7 8.7 5 8.7-5M12 22V12" />
                </svg>
            );
        case 'link':
            return (
                <svg {...p}>
                    <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                    <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                </svg>
            );
        case 'sparkle':
            return (
                <svg {...p}>
                    <path d="M12 3v4M12 17v4M3 12h4M17 12h4" />
                    <path d="M5.6 5.6 8 8M16 16l2.4 2.4M5.6 18.4 8 16M16 8l2.4-2.4" />
                </svg>
            );
        case 'pin':
            return (
                <svg {...p}>
                    <path d="M12 2v6" />
                    <path d="M6 8h12l-2 6H8Z" />
                    <path d="M12 14v8" />
                </svg>
            );
        case 'trash':
            return (
                <svg {...p}>
                    <path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
                    <path d="M10 11v6M14 11v6" />
                </svg>
            );
        case 'refresh':
            return (
                <svg {...p}>
                    <path d="M21 12a9 9 0 1 1-6.2-8.55" />
                    <path d="M21 4v5h-5" />
                </svg>
            );
        case 'beaker':
            return (
                <svg {...p}>
                    <path d="M9 3h6M10 3v7L5 20a1 1 0 0 0 .9 1.4h12.2A1 1 0 0 0 19 20l-5-10V3" />
                    <path d="M7 14h10" />
                </svg>
            );
        case 'cloud':
            return (
                <svg {...p}>
                    <path d="M18 10h-1.3A6 6 0 0 0 6.3 8.5 4.5 4.5 0 0 0 6 17.5h12a3.75 3.75 0 0 0 0-7.5Z" />
                </svg>
            );
        case 'target':
            return (
                <svg {...p}>
                    <circle cx="12" cy="12" r="9" />
                    <circle cx="12" cy="12" r="5" />
                    <circle cx="12" cy="12" r="1.5" fill="currentColor" />
                </svg>
            );
        case 'robot':
            return (
                <svg {...p}>
                    <rect x="4" y="7" width="16" height="12" rx="2" />
                    <path d="M12 3v4M8 12h.01M16 12h.01M9 16h6" />
                </svg>
            );
        case 'warning':
            return (
                <svg {...p}>
                    <path d="M10.3 3.86 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.86a2 2 0 0 0-3.4 0Z" />
                    <path d="M12 9v4M12 17h.01" />
                </svg>
            );
        case 'check':
            return (
                <svg {...p}>
                    <path d="M20 6 9 17l-5-5" />
                </svg>
            );
        case 'x':
            return (
                <svg {...p}>
                    <path d="M18 6 6 18M6 6l12 12" />
                </svg>
            );
        case 'pencil':
            return (
                <svg {...p}>
                    <path d="M12 20h9" />
                    <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
                </svg>
            );
        case 'book':
            return (
                <svg {...p}>
                    <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2Z" />
                    <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7Z" />
                </svg>
            );
        case 'sunrise':
            return (
                <svg {...p}>
                    <path d="M12 3v2M4.6 7.6l1.4 1.4M18 9l1.4-1.4M2 14h2M20 14h2" />
                    <path d="M6 14a6 6 0 0 1 12 0" />
                    <path d="M2 19h20" />
                </svg>
            );
        case 'lock':
            return (
                <svg {...p}>
                    <rect x="4" y="11" width="16" height="10" rx="2" />
                    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                </svg>
            );
        case 'broken-heart':
            return (
                <svg {...p}>
                    <path d="M12 21s-8-4.5-8-11a5 5 0 0 1 8-4 5 5 0 0 1 8 4c0 6.5-8 11-8 11Z" />
                    <path d="m10 8 3 3-2 2 3 3" />
                </svg>
            );
        case 'moon':
            return (
                <svg {...p}>
                    <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
                </svg>
            );
        case 'bomb':
            return (
                <svg {...p}>
                    <circle cx="11" cy="15" r="7" />
                    <path d="M15 9l3-3 2 2-3 3M18 6v-2h2" />
                </svg>
            );
        case 'bolt':
            return (
                <svg {...p}>
                    <path d="M13 2 3 14h9l-1 8 10-12h-9Z" />
                </svg>
            );
        case 'arrow-left':
            return (
                <svg {...p}>
                    <path d="M19 12H5M12 19l-7-7 7-7" />
                </svg>
            );
        case 'document':
            return (
                <svg {...p}>
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
                    <path d="M14 2v6h6M8 13h8M8 17h5" />
                </svg>
            );
        case 'download':
            return (
                <svg {...p}>
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <path d="m7 10 5 5 5-5M12 15V3" />
                </svg>
            );
        case 'money':
            return (
                <svg {...p}>
                    <circle cx="12" cy="12" r="9" />
                    <path d="M14.5 9h-3.5a2 2 0 0 0 0 4h2a2 2 0 0 1 0 4H9M12 7v10" />
                </svg>
            );
        case 'mask':
            return (
                <svg {...p}>
                    <path d="M4 8c0-2 2-3 4-3s3 1 4 1 2-1 4-1 4 1 4 3c0 4-2 10-8 10S4 12 4 8Z" />
                    <path d="M9 11h.01M15 11h.01M10 15c.5.5 1.2.8 2 .8s1.5-.3 2-.8" />
                </svg>
            );
        case 'crystal':
            return (
                <svg {...p}>
                    <path d="M12 3 6 10l6 11 6-11-6-7Z" />
                    <path d="M6 10h12M12 3v18" />
                </svg>
            );
        case 'sync':
            return (
                <svg {...p}>
                    <path d="M21 12a9 9 0 1 1-6.2-8.55" />
                    <path d="M21 4v5h-5" />
                    <path d="M12 7v5l3 2" />
                </svg>
            );
        case 'square-check':
            return (
                <svg {...p}>
                    <rect x="3" y="3" width="18" height="18" rx="3" />
                    <path d="m8 12 3 3 5-6" />
                </svg>
            );
        case 'square':
            return (
                <svg {...p}>
                    <rect x="3" y="3" width="18" height="18" rx="3" />
                </svg>
            );
        case 'calendar':
            return (
                <svg {...p}>
                    <rect x="3" y="4" width="18" height="18" rx="2" />
                    <path d="M16 2v4M8 2v4M3 10h18" />
                </svg>
            );
        case 'celebrate':
            return (
                <svg {...p}>
                    <path d="m5 19 3-9 9 9H5Z" />
                    <path d="M12 3v3M18 6l-2 2M18 11h3" />
                </svg>
            );
        case 'hourglass':
            return (
                <svg {...p}>
                    <path d="M6 3h12M6 21h12" />
                    <path d="M6 3v5l6 4 6-4V3M6 21v-5l6-4 6 4v5" />
                </svg>
            );
        default:
            return null;
    }
};

/** 解析带状态前缀（[ok]/[warn]/[err]）的结果字符串 */
const parseStatusPrefix = (msg: string | null | undefined): { status: 'ok' | 'warn' | 'err' | 'plain'; text: string } => {
    if (!msg) return { status: 'plain', text: '' };
    if (msg.startsWith('[ok]')) return { status: 'ok', text: msg.slice(4) };
    if (msg.startsWith('[warn]')) return { status: 'warn', text: msg.slice(6) };
    if (msg.startsWith('[err]')) return { status: 'err', text: msg.slice(5) };
    return { status: 'plain', text: msg };
};

/** 渲染带状态图标的结果消息 */
const StatusMessage: React.FC<{ msg: string | null | undefined; style?: React.CSSProperties }> = ({ msg, style }) => {
    const { status, text } = parseStatusPrefix(msg);
    if (!text) return null;
    const iconName = status === 'ok' ? 'check' : status === 'warn' ? 'warning' : status === 'err' ? 'x' : null;
    const iconColor = status === 'ok' ? '#16a34a' : status === 'warn' ? '#d97706' : status === 'err' ? '#dc2626' : '#6b7280';
    return (
        <span style={{ display: 'inline-flex', alignItems: 'flex-start', gap: 6, ...style }}>
            {iconName && <span style={{ color: iconColor, flexShrink: 0, marginTop: 2 }}><Icon name={iconName} size={12} /></span>}
            <span>{text}</span>
        </span>
    );
};

const ROOM_COLORS: Record<MemoryRoom, string> = {
    living_room: '#22c55e',
    bedroom: '#ec4899',
    study: '#3b82f6',
    user_room: '#f59e0b',
    self_room: '#8b5cf6',
    attic: '#6b7280',
    windowsill: '#f97316',
};

// ─── 通用样式 ─────────────────────────────────────────

const inputClass = "w-full bg-white/50 border border-slate-200/60 rounded-xl px-4 py-2.5 text-sm font-mono text-slate-800 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-1 focus:ring-violet-300 transition-all";
const labelClass = "text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 block pl-1";

const WATERLINE_PRESET_COPY: Record<MemoryPalaceWaterlinePreset, { label: string; short: string; description: string }> = {
    online: {
        label: tx('线上为主'),
        short: '默认',
        description: tx('主要在私聊里慢慢聊，保留更长的连续原文，整理节奏更从容。'),
    },
    balanced: {
        label: tx('综合'),
        short: '均衡',
        description: tx('私聊、见面和剧情都会用，在上下文长度与沉淀速度之间取平衡。'),
    },
    offline: {
        label: tx('见面/剧情为主'),
        short: '更快',
        description: tx('经常使用见面或剧情陪伴，更快沉淀；副 API 会更频繁地被调用。'),
    },
    custom: {
        label: '自定义',
        short: '微调',
        description: tx('自己决定保留多少条原文、积累多少条后开始整理。'),
    },
};

const WATERLINE_PRESET_ORDER: MemoryPalaceWaterlinePreset[] = ['online', 'balanced', 'offline', 'custom'];

const MemoryWaterlineEditor: React.FC<{
    character: CharacterProfile;
    expanded: boolean;
    disabled?: boolean;
    onToggle: () => void;
    onPresetChange: (preset: MemoryPalaceWaterlinePreset) => void;
    onSaveCustom: (hotZoneSize: number, bufferThreshold: number) => void;
}> = ({ character, expanded, disabled, onToggle, onPresetChange, onSaveCustom }) => {
  const { t } = useLanguage();
    const resolved = resolveMemoryPalaceWaterline(character.memoryPalaceWaterline);
    const [hotDraft, setHotDraft] = useState(String(resolved.hotZoneSize));
    const [bufferDraft, setBufferDraft] = useState(String(resolved.bufferThreshold));
    const [showHelp, setShowHelp] = useState(false);

    useEffect(() => {
        setHotDraft(String(resolved.hotZoneSize));
        setBufferDraft(String(resolved.bufferThreshold));
    }, [character.id, resolved.hotZoneSize, resolved.bufferThreshold]);

    const saveCustom = () => {
        const hot = Number(hotDraft);
        const buffer = Number(bufferDraft);
        onSaveCustom(hot, buffer);
    };

    return (
        <div
            style={{
                marginTop: -2,
                borderRadius: 15,
                border: '1px solid #f5d0e3',
                background: 'linear-gradient(135deg, rgba(253,242,248,0.9), rgba(250,245,255,0.9))',
                overflow: 'hidden',
                opacity: disabled ? 0.65 : 1,
            }}
        >
            <div style={{ display: 'flex', alignItems: 'center', paddingRight: 10 }}>
                <button
                    type="button"
                    disabled={disabled}
                    onClick={e => { e.stopPropagation(); onToggle(); }}
                    style={{
                        minWidth: 0, flex: 1, border: 0, background: 'transparent', padding: '10px 6px 10px 12px',
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10,
                        cursor: disabled ? 'wait' : 'pointer', textAlign: 'left',
                    }}
                >
                    <span style={{ minWidth: 0 }}>
                        <span style={{ display: 'block', fontSize: 11, fontWeight: 800, color: '#9d174d' }}>{t('auto_b64e466b')}</span>
                        <span style={{ display: 'block', marginTop: 2, fontSize: 10, color: '#9ca3af' }}>{tx('{label} · AI 直接读最近 {hotZoneSize} 条 · 每攒 {bufferThreshold} 条整理', { label: WATERLINE_PRESET_COPY[resolved.preset].label, hotZoneSize: resolved.hotZoneSize, bufferThreshold: resolved.bufferThreshold })}</span>
                    </span>
                    <span style={{ color: '#be185d', fontSize: 14, transform: expanded ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }}>⌄</span>
                </button>
                <button
                    type="button"
                    aria-label={t('auto_bd2e6b52')}
                    title={t('auto_bd2e6b52')}
                    onClick={e => { e.stopPropagation(); setShowHelp(open => !open); }}
                    style={{
                        width: 22, height: 22, flexShrink: 0, borderRadius: '50%',
                        border: '1px solid #e9a8c7', background: showHelp ? '#db2777' : 'rgba(255,255,255,0.8)',
                        color: showHelp ? '#fff' : '#be185d', fontSize: 11, fontWeight: 900,
                        lineHeight: 1, display: 'grid', placeItems: 'center', cursor: 'pointer',
                    }}
                >
                    ?
                </button>
            </div>

            {showHelp && (
                <div
                    style={{
                        margin: '0 10px 10px', padding: '11px 12px', borderRadius: 12,
                        background: '#fff', border: '1px solid #f1d5e4', color: '#6b4b64',
                        fontSize: 10, lineHeight: 1.65, boxShadow: '0 5px 14px rgba(88,28,135,0.08)',
                    }}
                    onClick={e => e.stopPropagation()}
                >
                    <div style={{ fontSize: 11, fontWeight: 900, color: '#9d174d', marginBottom: 6 }}>{t('auto_ee6d7599')}</div>
                    <div style={{ padding: '7px 8px', borderRadius: 9, background: '#faf5ff', color: '#6d28d9', fontWeight: 800, textAlign: 'center' }}>{t('auto_86a73bd7')}</div>
                    <div style={{ marginTop: 7 }}><b style={{ color: '#7c3aed' }}>{t('auto_473f22a2')}</b>{t('auto_a04a4dc2')}</div>
                    <div style={{ marginTop: 4 }}><b style={{ color: '#7c3aed' }}>{t('auto_f492cc3e')}</b>{t('auto_8a082c0b')}</div>
                    <div style={{ marginTop: 4 }}>{t('auto_5877311c')}</div>
                    <div style={{ marginTop: 6, padding: '7px 8px', borderRadius: 9, background: '#faf5ff', color: '#6d28d9' }}>{t('auto_6c1c3d47')}</div>
                    <div style={{ marginTop: 7, padding: '7px 8px', borderRadius: 9, background: '#fff1f7', color: '#9d174d' }}>
                        <b>{t('auto_2005564d')}</b><br />{t('auto_bbfb2e75')}</div>
                </div>
            )}

            {expanded && (
                <div style={{ padding: '0 10px 11px' }} onClick={e => e.stopPropagation()}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 6 }}>
                        {WATERLINE_PRESET_ORDER.map(preset => {
                            const active = resolved.preset === preset;
                            const presetNumbers = preset === 'custom'
                                ? null
                                : MEMORY_PALACE_WATERLINE_PRESETS[preset];
                            return (
                                <button
                                    key={preset}
                                    type="button"
                                    disabled={disabled}
                                    onClick={() => onPresetChange(preset)}
                                    style={{
                                        border: active ? '1px solid #db2777' : '1px solid #f1d5e4',
                                        borderRadius: 11,
                                        padding: '8px 7px',
                                        background: active ? '#fff1f7' : 'rgba(255,255,255,0.78)',
                                        color: active ? '#9d174d' : '#6b7280',
                                        textAlign: 'left', cursor: disabled ? 'wait' : 'pointer',
                                        boxShadow: active ? '0 2px 8px rgba(219,39,119,0.1)' : 'none',
                                    }}
                                >
                                    <span style={{ display: 'block', fontSize: 10, fontWeight: 800 }}>{WATERLINE_PRESET_COPY[preset].label}</span>
                                    <span style={{ display: 'block', marginTop: 2, fontSize: 9, opacity: 0.72 }}>
                                        {presetNumbers
                                            ? t('auto_2be489a8').split('{hotZoneSize}').join(String(presetNumbers.hotZoneSize)).split('{bufferThreshold}').join(String(presetNumbers.bufferThreshold))
                                            : WATERLINE_PRESET_COPY[preset].short}
                                    </span>
                                </button>
                            );
                        })}
                    </div>

                    <div style={{ marginTop: 8, padding: '8px 9px', borderRadius: 10, background: 'rgba(255,255,255,0.68)', fontSize: 9.5, lineHeight: 1.5, color: '#7c3aed' }}>
                        {WATERLINE_PRESET_COPY[resolved.preset].description}
                    </div>

                    {resolved.preset === 'custom' && (
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: 6, alignItems: 'end', marginTop: 8 }}>
                            <label style={{ minWidth: 0 }}>
                                <span style={{ display: 'block', fontSize: 9, color: '#9ca3af', marginBottom: 3 }}>{t('auto_8898912f')}</span>
                                <input
                                    type="number"
                                    min={MIN_MEMORY_HOT_ZONE_SIZE}
                                    max={MAX_MEMORY_HOT_ZONE_SIZE}
                                    step={10}
                                    value={hotDraft}
                                    onChange={e => setHotDraft(e.target.value)}
                                    style={{ width: '100%', minWidth: 0, border: '1px solid #e9d5ff', borderRadius: 9, padding: '7px 6px', fontSize: 11, color: '#581c87', background: '#fff' }}
                                />
                            </label>
                            <label style={{ minWidth: 0 }}>
                                <span style={{ display: 'block', fontSize: 9, color: '#9ca3af', marginBottom: 3 }}>{t('auto_cb8ab3dd')}</span>
                                <input
                                    type="number"
                                    min={MIN_MEMORY_BUFFER_THRESHOLD}
                                    max={MAX_MEMORY_BUFFER_THRESHOLD}
                                    step={10}
                                    value={bufferDraft}
                                    onChange={e => setBufferDraft(e.target.value)}
                                    style={{ width: '100%', minWidth: 0, border: '1px solid #e9d5ff', borderRadius: 9, padding: '7px 6px', fontSize: 11, color: '#581c87', background: '#fff' }}
                                />
                            </label>
                            <button
                                type="button"
                                disabled={disabled}
                                onClick={saveCustom}
                                style={{ border: 0, borderRadius: 9, padding: '8px 9px', background: '#7c3aed', color: '#fff', fontSize: 10, fontWeight: 800, cursor: disabled ? 'wait' : 'pointer' }}
                            >{t('save')}</button>
                        </div>
                    )}

                    <div style={{ marginTop: 8, fontSize: 9, lineHeight: 1.45, color: '#9ca3af' }}>{t('auto_cb6968ee')}</div>
                </div>
            )}
        </div>
    );
};

// ─── 主组件 ───────────────────────────────────────────

export default function MemoryPalaceApp() {
  const { t } = useLanguage();
    const guideStep = useFirstUseGuideStep();
    const { activeCharacterId, characters, updateCharacter, setActiveCharacterId, closeApp, apiPresets, userProfile, memoryPalaceConfig, updateMemoryPalaceConfig, remoteVectorConfig, updateRemoteVectorConfig, addToast, apiConfig, characterGroups, groups, realtimeConfig } = useOS();
    const { requestConfirm, confirmDialog } = useConfirmDialog({ portal: true });
    const char = characters.find(c => c.id === activeCharacterId);
    const [selectGroupId, setSelectGroupId] = useState(GROUP_FILTER_ALL); // 选角色页的分组筛选

    const [view, setView] = useState<'picker' | 'palace' | 'pixelHome' | 'room' | 'memory' | 'settings' | 'globalSettings' | 'all' | 'boxes'>(() => guideStep === 1 ? 'globalSettings' : 'picker');
    useEffect(() => {
        const reveal = () => {
            if (guideStep === 1) setView('globalSettings');
            if (guideStep === 2) setView('picker');
        };
        reveal();
        window.addEventListener('sully:guide-navigate', reveal);
        return () => window.removeEventListener('sully:guide-navigate', reveal);
    }, [guideStep]);
    const [selectedRoom, setSelectedRoom] = useState<MemoryRoom | null>(null);
    const [selectedNode, setSelectedNode] = useState<MemoryNode | null>(null);
    const [roomCounts, setRoomCounts] = useState<Record<MemoryRoom, number>>({} as any);
    const [showCharPicker, setShowCharPicker] = useState(false);
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [selectMode, setSelectMode] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [roomNodes, setRoomNodes] = useState<MemoryNode[]>([]);
    const [totalCount, setTotalCount] = useState(0);
    const [linkCount, setLinkCount] = useState(0);
    const [boxCount, setBoxCount] = useState(0);
    const [anticipations, setAnticipations] = useState<Anticipation[]>([]);
    const [pinnedNodes, setPinnedNodes] = useState<MemoryNode[]>([]);
    const [editingAnticipation, setEditingAnticipation] = useState<Anticipation | null>(null);
    const [anticipationDraft, setAnticipationDraft] = useState('');
    const [savingAnticipation, setSavingAnticipation] = useState(false);
    const anticipationPressTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
    const anticipationPressStartRef = React.useRef<{ x: number; y: number } | null>(null);

    // 事件盒视图
    const [allBoxes, setAllBoxes] = useState<EventBox[]>([]);
    const [expandedBoxId, setExpandedBoxId] = useState<string | null>(null);
    const [boxMembers, setBoxMembers] = useState<Record<string, { summary: MemoryNode | null; live: MemoryNode[]; archived: MemoryNode[] }>>({});
    // 事件盒名/tag 手动编辑状态（box.name / box.tags 仅用于展示抬头，不参与召回打分）
    const [editingBoxId, setEditingBoxId] = useState<string | null>(null);
    const [boxNameDraft, setBoxNameDraft] = useState('');
    const [boxTagsDraft, setBoxTagsDraft] = useState('');
    const [savingBox, setSavingBox] = useState(false);
    const [regeneratingBoxId, setRegeneratingBoxId] = useState<string | null>(null);

    // 迁移状态
    const [migrating, setMigrating] = useState(false);
    const [migrationProgress, setMigrationProgress] = useState<MigrationProgress | null>(null);
    const [migrationResult, setMigrationResult] = useState<string | null>(null);

    // 月份选择（导入旧记忆）
    const [availableMonths, setAvailableMonths] = useState<string[]>([]);
    const [availableChunks, setAvailableChunks] = useState<{ key: string; count: number }[]>([]);
    const [selectedMonths, setSelectedMonths] = useState<Set<string>>(new Set());

    // 手动总结与向量化（保底机制）：圈选聊天区间 → 走一次总结，不碰水位线
    const [showHistoryCleanup, setShowHistoryCleanup] = useState(false);
    useEffect(() => setShowHistoryCleanup(false), [char?.id]);
    const [rangeModalOpen, setRangeModalOpen] = useState(false);
    const [rangeMessages, setRangeMessages] = useState<Message[]>([]);
    const [rangeLoading, setRangeLoading] = useState(false);
    const [rangeQuery, setRangeQuery] = useState('');
    const [rangePage, setRangePage] = useState(0); // 当前页（0 起）
    const [rangeStartId, setRangeStartId] = useState<number | null>(null);
    const [rangeEndId, setRangeEndId] = useState<number | null>(null);
    // 点一条消息先进入"待确认"，弹出[设为起点/设为终点]，避免误触
    const [rangePendingId, setRangePendingId] = useState<number | null>(null);
    const [rangeRunning, setRangeRunning] = useState(false);
    const [rangeProgress, setRangeProgress] = useState('');
    const [rangeResult, setRangeResult] = useState<string | null>(null);
    const [rangeCursor, setRangeCursor] = useState<{ beforeId?: number; afterId?: number }>({});
    const [rangeHasOlder, setRangeHasOlder] = useState(false);
    const [rangeHasNewer, setRangeHasNewer] = useState(false);
    useEffect(() => {
        if (!rangeModalOpen || !char) { setRangeMessages([]); return; }
        const controller = new AbortController();
        setRangeLoading(true);
        setRangePendingId(null);
        const timer = setTimeout(() => {
            void loadRangeMessagePage(char.id, { ...rangeCursor, query: rangeQuery, limit: RANGE_PAGE_SIZE, signal: controller.signal })
                .then(result => {
                    if (controller.signal.aborted) return;
                    setRangeMessages(result.messages);
                    setRangeHasOlder(rangeCursor.afterId !== undefined || result.hasMore);
                    setRangeHasNewer(rangeCursor.beforeId !== undefined || (rangeCursor.afterId !== undefined && result.hasMore));
                }).catch(error => {
                    if (controller.signal.aborted) return;
                    setRangeMessages([]);
                    setRangeHasOlder(false);
                    setRangeHasNewer(false);
                    addToast('加载聊天记录失败：' + (error?.message || error), 'error');
                }).finally(() => { if (!controller.signal.aborted) setRangeLoading(false); });
        }, rangeQuery ? 250 : 0);
        return () => { clearTimeout(timer); controller.abort(); };
    }, [rangeModalOpen, char?.id, rangeCursor, rangeQuery]);
    // 完成后的结果弹窗（逐条列出新增记忆，和水位线总结一致）
    const [rangeResultData, setRangeResultData] = useState<import('../utils/memoryPalace/pipeline').RangeProcessResult | null>(null);

    // 全部记忆视图与列表滚动位置保持
    const [allNodes, setAllNodes] = useState<MemoryNode[]>([]);
    const [allSortBy, setAllSortBy] = useState<'time' | 'importance'>('time');
    const [allSortDir, setAllSortDir] = useState<'desc' | 'asc'>('desc');
    type MemoryListOriginView = 'palace' | 'room' | 'all' | 'boxes';
    const [prevView, setPrevView] = useState<MemoryListOriginView>('room');
    const listScrollRef = useRef<HTMLDivElement | null>(null);
    const scrollPositionsRef = useRef<Record<MemoryListOriginView, number>>({
        palace: 0,
        room: 0,
        all: 0,
        boxes: 0,
    });
    useEffect(() => {
        scrollPositionsRef.current = { palace: 0, room: 0, all: 0, boxes: 0 };
    }, [char?.id]);
    // 列表与详情通过条件分支切换，进入详情会卸载列表 DOM；
    // 在绘制前恢复来源列表的 scrollTop，返回时停在刚才查看的位置。
    useLayoutEffect(() => {
        if (view === 'palace' || view === 'room' || view === 'all' || view === 'boxes') {
            const el = listScrollRef.current;
            if (el) {
                el.scrollTop = scrollPositionsRef.current[view] || 0;
            }
        }
    }, [view, selectedRoom]);

    // 认知消化状态
    const [digesting, setDigesting] = useState(false);
    const [digestResult, setDigestResult] = useState<string | null>(null);
    // 消化日志：null=未打开；[]=打开但没有记录
    const [digestReports, setDigestReports] = useState<DigestReport[] | null>(null);
    const [expandedReportId, setExpandedReportId] = useState<string | null>(null);
    useEffect(() => { setDigestReports(null); setExpandedReportId(null); }, [char?.id]);
    // 门牌历史回填（老用户把积压立牌）
    const [bootstrapping, setBootstrapping] = useState(false);
    const [bootstrapStatus, setBootstrapStatus] = useState<string | null>(null);

    const handleBootstrapPlates = async () => {
        if (!char || bootstrapping) return;
        const lightApi = resolveMemoryPalaceLlm(memoryPalaceConfig.lightLLM, apiConfig);
        if (!hasRunnableMemoryPalaceLlm(lightApi)) {
            setBootstrapStatus('[err]请先在设置中配置主 API 或在记忆宫殿设置中配置副 API');
            return;
        }
        setBootstrapping(true);
        setBootstrapStatus(null);
        trackEvent('整理历史记忆到门牌');
        try {
            // 每按一次只清一小段（断点续传）：上千条记忆的用户不会被一长串批次吓到，
            // 也随时可以停——进度存在本地，下次按继续
            const MANUAL_BATCHES_PER_PRESS = 5;
            const result = await bootstrapPlatesFromHistory(char.id, char.name, userProfile?.name, lightApi, {
                startBatch: getBootstrapResume(char.id),
                maxBatches: MANUAL_BATCHES_PER_PRESS,
                onProgress: (done, total) => setBootstrapStatus(`正在整理第 ${done}/${total} 批历史记忆…（请留在本页）`),
            });
            if (result.totalLines === 0) {
                setBootstrapStatus('记忆宫殿里还没有可立牌的历史');
            } else if (result.complete) {
                markPlateBootstrapDone(char.id);
                clearBootstrapResume(char.id);
                setBootstrapStatus(`[ok]历史全部整理完（共 ${result.neededBatches} 批），更新 ${result.updated.length} 块门牌——去神经链接「门牌」页看看`);
            } else {
                setBootstrapResume(char.id, result.nextBatch);
                setBootstrapStatus(`[ok]本次整理了 ${result.batches} 批（总进度 ${result.nextBatch}/${result.neededBatches}），更新 ${result.updated.length} 块门牌。再按一次继续`);
            }
        } catch (err: any) {
            setBootstrapStatus(`[err]整理失败：${err?.message || err}（可再按一次重试，已整理的部分不会重复计入）`);
        } finally {
            setBootstrapping(false);
        }
    };


    // 一键清空
    const [wiping, setWiping] = useState(false);
    const [wipeResult, setWipeResult] = useState<string | null>(null);

    // 导出记忆（接入外置记忆库）
    const [exporting, setExporting] = useState(false);
    const [exportResult, setExportResult] = useState<string | null>(null);
    // 默认带上向量：多数用户长期用同一套 embedding 模型，向量可直接复用、免重新向量化
    const [exportWithVectors, setExportWithVectors] = useState(true);

    // 导入记忆
    const [importing, setImporting] = useState(false);
    const [importResult, setImportResult] = useState<string | null>(null);
    const importInputRef = React.useRef<HTMLInputElement>(null);
    // 从其它应用搬来的原始文本：同一次清洗结果双写向量宫殿与神经链接角色档案。
    const [externalMemoryText, setExternalMemoryText] = useState('');
    const [externalImporting, setExternalImporting] = useState(false);
    const [externalImportProgress, setExternalImportProgress] = useState('');
    const [externalImportResult, setExternalImportResult] = useState<string | null>(null);
    const externalLengthInfo = useMemo(
        () => getExternalMemoryLengthInfo(externalMemoryText),
        [externalMemoryText],
    );

    // 关联记忆状态（记忆详情页展示 EventBox 兄弟 + 兼容展示遗留 causal link）
    const [linkedMemories, setLinkedMemories] = useState<LinkedMemoryUI[]>([]);
    const [currentBox, setCurrentBox] = useState<EventBox | null>(null);
    const [loadingLinks, setLoadingLinks] = useState(false);
    const [showLinkSearch, setShowLinkSearch] = useState(false);
    const [linkSearchQuery, setLinkSearchQuery] = useState('');
    const [linkSearchResults, setLinkSearchResults] = useState<MemoryNode[]>([]);

    // 全局搜索状态
    const [globalSearchQuery, setGlobalSearchQuery] = useState('');
    const [globalSearchResults, setGlobalSearchResults] = useState<MemoryNode[]>([]);
    const globalSearchTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

    // 全自动记忆（自动归档）catch-up 状态：按角色 id 分别记录
    const [autoArchiveSyncingId, setAutoArchiveSyncingId] = useState<string | null>(null);
    const [autoArchiveSyncProgress, setAutoArchiveSyncProgress] = useState('');
    const [waterlineEditorCharId, setWaterlineEditorCharId] = useState<string | null>(null);

    // 全自动记忆追平确认弹窗（替代原生 confirm）
    const [autoArchiveConfirm, setAutoArchiveConfirm] = useState<{
        charId: string;
        charName: string;
        unprocessedCount: number;
        minutes: number;
        mpEmb: any;
        mpLLM: any;
    } | null>(null);

    // 记忆编辑状态
    const [editing, setEditing] = useState(false);
    const [editContent, setEditContent] = useState('');
    const [editImportance, setEditImportance] = useState(5);
    const [editMood, setEditMood] = useState('');
    const [editRoom, setEditRoom] = useState<MemoryRoom>('living_room');
    const [editTags, setEditTags] = useState('');
    const [editDateDraft, setEditDateDraft] = useState<PartialDateDraft>(EMPTY_PARTIAL_DATE_DRAFT);
    const [saving, setSaving] = useState(false);

    // 列表选择与批量改日期状态
    const [batchDateOpen, setBatchDateOpen] = useState(false);
    const [batchDateDraft, setBatchDateDraft] = useState<PartialDateDraft>(EMPTY_PARTIAL_DATE_DRAFT);
    const [updatingDates, setUpdatingDates] = useState(false);
    const resetSelectionState = useCallback((nextSelectMode = false) => {
        setSelectMode(nextSelectMode);
        setSelectedIds(new Set());
        setBatchDateOpen(false);
        setBatchDateDraft(EMPTY_PARTIAL_DATE_DRAFT);
    }, []);
    useEffect(() => {
        resetSelectionState(false);
    }, [char?.id, resetSelectionState]);

    // Embedding 配置本地状态（从全局配置初始化，仅监听自身字段并在非编辑态同步）
    const [embUrl, setEmbUrl] = useState(memoryPalaceConfig.embedding.baseUrl || 'https://api.siliconflow.cn/v1');
    const [embKey, setEmbKey] = useState(memoryPalaceConfig.embedding.apiKey || '');
    const [embModel, setEmbModel] = useState(memoryPalaceConfig.embedding.model || 'BAAI/bge-m3');
    const [embDimensions, setEmbDimensions] = useState(memoryPalaceConfig.embedding.dimensions || 1024);
    const [embAutoSaveHint, setEmbAutoSaveHint] = useState('');
    const [testingEmb, setTestingEmb] = useState(false);
    const [testResult, setTestResult] = useState<string | null>(null);
    const embDirtyRef = useRef(false);
    const embSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    // Rerank 配置（全局；cross-encoder 二次排序，独立于主召回的可选增强通道）
    const [rrEnabled, setRrEnabled] = useState(!!memoryPalaceConfig.rerank?.enabled);
    const [rrUrl, setRrUrl] = useState(memoryPalaceConfig.rerank?.baseUrl || '');
    const [rrKey, setRrKey] = useState(memoryPalaceConfig.rerank?.apiKey || '');
    const [rrModel, setRrModel] = useState(memoryPalaceConfig.rerank?.model || 'BAAI/bge-reranker-v2-m3');
    const [rrTopN, setRrTopN] = useState(memoryPalaceConfig.rerank?.topN || 5);
    const [rrAutoSaveHint, setRrAutoSaveHint] = useState('');
    const [rrTesting, setRrTesting] = useState(false);
    const [rrTestResult, setRrTestResult] = useState<string | null>(null);
    const rrDirtyRef = useRef(false);
    const rrSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    // 远程向量存储配置
    const [rvUrl, setRvUrl] = useState(remoteVectorConfig.supabaseUrl);
    const [rvKey, setRvKey] = useState(remoteVectorConfig.supabaseAnonKey);
    const [rvAutoSaveHint, setRvAutoSaveHint] = useState('');
    const [rvTestResult, setRvTestResult] = useState('');
    const [rvTesting, setRvTesting] = useState(false);
    const rvDirtyRef = useRef(false);
    const rvSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const rvSync = React.useSyncExternalStore(subscribeVectorSync, () => getVectorSyncProgress(remoteVectorConfig));
    const rvSyncing = !!rvSync?.running;
    const rvTestAttempt = useRef(0);
    const rvCredentialsSaved = normalizeApiBaseUrl(rvUrl) === normalizeApiBaseUrl(remoteVectorConfig.supabaseUrl)
        && normalizeApiCredential(rvKey) === normalizeApiCredential(remoteVectorConfig.supabaseAnonKey);
    const [showInitSQL, setShowInitSQL] = useState(false);

    // 拆分跨卡片同步：各自只监听对应子字段，且处于编辑态时绝不覆盖正在输入的草稿
    useEffect(() => {
        if (embDirtyRef.current) return;
        setEmbUrl(memoryPalaceConfig.embedding.baseUrl || 'https://api.siliconflow.cn/v1');
        setEmbKey(memoryPalaceConfig.embedding.apiKey || '');
        setEmbModel(memoryPalaceConfig.embedding.model || 'BAAI/bge-m3');
        setEmbDimensions(memoryPalaceConfig.embedding.dimensions || 1024);
    }, [
        memoryPalaceConfig.embedding.baseUrl,
        memoryPalaceConfig.embedding.apiKey,
        memoryPalaceConfig.embedding.model,
        memoryPalaceConfig.embedding.dimensions,
    ]);

    useEffect(() => {
        if (rrDirtyRef.current) return;
        setRrEnabled(!!memoryPalaceConfig.rerank?.enabled);
        setRrUrl(memoryPalaceConfig.rerank?.baseUrl || '');
        setRrKey(memoryPalaceConfig.rerank?.apiKey || '');
        setRrModel(memoryPalaceConfig.rerank?.model || 'BAAI/bge-reranker-v2-m3');
        setRrTopN(memoryPalaceConfig.rerank?.topN || 5);
    }, [
        memoryPalaceConfig.rerank?.enabled,
        memoryPalaceConfig.rerank?.baseUrl,
        memoryPalaceConfig.rerank?.apiKey,
        memoryPalaceConfig.rerank?.model,
        memoryPalaceConfig.rerank?.topN,
    ]);

    useEffect(() => {
        if (rvDirtyRef.current) return;
        setRvUrl(remoteVectorConfig.supabaseUrl);
        setRvKey(remoteVectorConfig.supabaseAnonKey);
    }, [remoteVectorConfig.supabaseUrl, remoteVectorConfig.supabaseAnonKey]);

    useEffect(() => () => {
        if (embSaveTimerRef.current) clearTimeout(embSaveTimerRef.current);
        if (rrSaveTimerRef.current) clearTimeout(rrSaveTimerRef.current);
        if (rvSaveTimerRef.current) clearTimeout(rvSaveTimerRef.current);
    }, []);

    // 人格风格 + 反刍倾向 检测
    const [detectingPersonality, setDetectingPersonality] = useState(false);
    const [pendingPersonality, setPendingPersonality] = useState<{ style: string; ruminationTendency: number; reasoning: string } | null>(null);
    // pendingPersonality 绑定到产生它的角色 id，防止切角色后把旧结果应用到新角色
    const [pendingPersonalityCharId, setPendingPersonalityCharId] = useState<string | null>(null);
    // 统一解析宫殿副 API（留空时自动回退主 API，绑定预设时实时取最新快照）
    const resolvedPalaceLlm = useMemo(
        () => resolveMemoryPalaceLlm(memoryPalaceConfig?.lightLLM, apiConfig),
        [memoryPalaceConfig?.lightLLM, apiConfig, apiPresets],
    );
    const resolvedPalaceLlmUrl = resolvedPalaceLlm.baseUrl?.trim() || '';
    const resolvedPalaceLlmKey = resolvedPalaceLlm.apiKey || '';
    const resolvedPalaceLlmModel = resolvedPalaceLlm.model?.trim() || '';

    // 切换角色时清掉上一个角色遗留的待确认结果
    useEffect(() => {
        if (pendingPersonalityCharId && pendingPersonalityCharId !== char?.id) {
            setPendingPersonality(null);
            setPendingPersonalityCharId(null);
        }
    }, [char?.id, pendingPersonalityCharId]);

    useEffect(() => {
        if (!char || (char as any).personalityStyle) return;
        // 只在 palace 视图里检测；picker 只是选人页，此时 char 还是上个上下文遗留的 activeCharacterId
        // （比如刚从 Sully 的聊天退出就打开记忆宫殿），在 picker 里跑会把旧角色当前角色拿去检测
        if (view !== 'palace') return;
        // 已经尝试过或已确认过，不再重复检测（避免 LLM 偶发重置人格）
        const skipKey = `mp_personality_tried_${char.id}`;
        if (localStorage.getItem(skipKey)) return;
        if (!resolvedPalaceLlmUrl || !resolvedPalaceLlmModel) return;

        // 切换角色时，丢弃旧角色尚未返回的检测结果，避免把 A 的人格应用到 B
        let cancelled = false;
        const detectingCharId = char.id;

        setDetectingPersonality(true);
        const persona = [char.systemPrompt || '', char.worldview || ''].filter(Boolean).join('\n');
        detectPersonalityStyle(detectingCharId, char.name, persona, {
            baseUrl: resolvedPalaceLlmUrl,
            apiKey: resolvedPalaceLlmKey,
            model: resolvedPalaceLlmModel,
        })
            .then(result => {
                if (cancelled) return;
                setPendingPersonality(result);
                setPendingPersonalityCharId(detectingCharId);
            })
            .catch(e => {
                if (cancelled) return;
                console.warn('🎭 性格检测失败:', e.message);
                // 标记已尝试，避免重复弹窗；用户可在设置里手动调整
                localStorage.setItem(skipKey, '1');
            })
            .finally(() => {
                if (!cancelled) setDetectingPersonality(false);
            });

        return () => { cancelled = true; };
        // 依赖用原始字符串字段，避免配置对象每次新引用都重跑
    }, [char?.id, (char as any)?.personalityStyle, view, resolvedPalaceLlmUrl, resolvedPalaceLlmKey, resolvedPalaceLlmModel]);

    // 手动触发 AI 评估（认知参数设置区的按钮）。和自动检测共用 detecting/pending
    // 两个状态，所以结果同样走"分析中 → 确认"两屏流程。副 API 没配时退回主 API。
    const manualDetectPersonality = () => {
        if (!char || detectingPersonality) return;
        const llm = resolveMemoryPalaceLlm(memoryPalaceConfig.lightLLM, apiConfig);
        if (!hasRunnableMemoryPalaceLlm(llm)) {
            addToast(t('auto_f6786e9e'), 'error');
            return;
        }
        const detectingCharId = char.id;
        const persona = [char.systemPrompt || '', char.worldview || ''].filter(Boolean).join('\n');
        setDetectingPersonality(true);
        trackEvent('评估角色认知参数');
        detectPersonalityStyle(detectingCharId, char.name, persona, llm)
            .then(result => {
                setPendingPersonality(result);
                setPendingPersonalityCharId(detectingCharId);
            })
            .catch(e => {
                console.warn('🎭 手动性格评估失败:', e?.message || e);
                addToast(`评估失败：${e?.message || e}`, 'error');
            })
            .finally(() => setDetectingPersonality(false));
    };

    // 判断是否已配置（使用全局配置）
    const hasEmbeddingConfig = !!(memoryPalaceConfig.embedding.baseUrl && memoryPalaceConfig.embedding.apiKey);

    // 加载数据
    const loadStats = useCallback(async () => {
        if (!char) return;

        const allNodes = await MemoryNodeDB.getByCharId(char.id);
        setTotalCount(allNodes.length);

        const counts: Record<string, number> = {};
        const rooms: MemoryRoom[] = ['living_room', 'bedroom', 'study', 'user_room', 'self_room', 'attic', 'windowsill'];
        for (const room of rooms) {
            counts[room] = allNodes.filter(n => n.room === room).length;
        }
        setRoomCounts(counts as any);

        const boxes = await EventBoxDB.getByCharId(char.id);
        setBoxCount(boxes.length);

        const ants = await AnticipationDB.getByCharId(char.id);
        setAnticipations(ants);

        // 加载便利贴置顶记忆
        const now = Date.now();
        setPinnedNodes(allNodes.filter(n => n.pinnedUntil && n.pinnedUntil > now));

        let links = 0;
        for (const node of allNodes.slice(0, 5)) {
            const nodeLinks = await MemoryLinkDB.getByNodeId(node.id);
            links += nodeLinks.length;
        }
        setLinkCount(links);
    }, [char]);

    useEffect(() => { loadStats(); }, [loadStats]);

    const cancelAnticipationLongPress = useCallback(() => {
        if (anticipationPressTimerRef.current) {
            clearTimeout(anticipationPressTimerRef.current);
            anticipationPressTimerRef.current = null;
        }
        anticipationPressStartRef.current = null;
    }, []);

    const openAnticipationEditor = useCallback((ant: Anticipation) => {
        cancelAnticipationLongPress();
        setEditingAnticipation(ant);
        setAnticipationDraft(ant.content);
    }, [cancelAnticipationLongPress]);

    const startAnticipationLongPress = useCallback((e: React.PointerEvent<HTMLDivElement>, ant: Anticipation) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        cancelAnticipationLongPress();
        anticipationPressStartRef.current = { x: e.clientX, y: e.clientY };
        anticipationPressTimerRef.current = setTimeout(() => {
            anticipationPressTimerRef.current = null;
            anticipationPressStartRef.current = null;
            setEditingAnticipation(ant);
            setAnticipationDraft(ant.content);
        }, 550);
    }, [cancelAnticipationLongPress]);

    const moveAnticipationLongPress = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
        const start = anticipationPressStartRef.current;
        if (!start) return;
        if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) {
            cancelAnticipationLongPress();
        }
    }, [cancelAnticipationLongPress]);

    useEffect(() => () => cancelAnticipationLongPress(), [cancelAnticipationLongPress]);
    useEffect(() => {
        setEditingAnticipation(null);
        setAnticipationDraft('');
    }, [char?.id]);

    const handleSaveAnticipation = async () => {
        if (!editingAnticipation) return;
        const content = anticipationDraft.trim();
        if (!content) {
            addToast(t('auto_8f35f62d'), 'error');
            return;
        }
        setSavingAnticipation(true);
        try {
            const updated = { ...editingAnticipation, content };
            await AnticipationDB.save(updated);
            setAnticipations(prev => prev.map(ant => ant.id === updated.id ? updated : ant));
            setEditingAnticipation(null);
            setAnticipationDraft('');
            addToast(t('auto_f98d0340'), 'success');
        } finally {
            setSavingAnticipation(false);
        }
    };

    const handleDeleteAnticipation = async () => {
        if (!editingAnticipation) return;
        const confirmed = await requestConfirm({
            title: tx('删除窗台期盼？'),
            message: tx('确定删除这条窗台期盼吗？删除后不会自动恢复。'),
            confirmText: '删除',
            variant: 'danger',
        });
        if (!confirmed) return;
        setSavingAnticipation(true);
        try {
            await AnticipationDB.delete(editingAnticipation.id);
            setAnticipations(prev => prev.filter(ant => ant.id !== editingAnticipation.id));
            setEditingAnticipation(null);
            setAnticipationDraft('');
            addToast(t('auto_1649fad7'), 'success');
        } finally {
            setSavingAnticipation(false);
        }
    };

    // 加载可用月份和分块（旧记忆迁移用）
    useEffect(() => {
        if (char?.memories && char.memories.length > 0) {
            const months = getAvailableMonths(char.memories as any);
            setAvailableMonths(months);
            const chunks = getAvailableChunks(char.memories as any);
            setAvailableChunks(chunks);
        } else {
            setAvailableMonths([]);
            setAvailableChunks([]);
        }
    }, [char?.id, char?.memories?.length]);

    const openAllMemories = async () => {
        if (!char) return;
        const nodes = await MemoryNodeDB.getByCharId(char.id);
        scrollPositionsRef.current.all = 0;
        resetSelectionState(false);
        setAllNodes(nodes);
        setView('all');
    };

    const openAllBoxes = async () => {
        if (!char) return;
        trackEvent('打开事件盒列表');
        const boxes = await EventBoxDB.getByCharId(char.id);
        boxes.sort((a, b) => b.updatedAt - a.updatedAt);
        scrollPositionsRef.current.boxes = 0;
        setAllBoxes(boxes);
        setExpandedBoxId(null);
        setBoxMembers({});
        setView('boxes');
    };

    /** 把一条归档记忆复活成活节点。
     *  归档节点默认被压入 summary 不参与召回——手动点"复活"后回到活池独立参与召回。
     *  数据层走 reviveArchivedMemory：archived=false + box.archivedMemoryIds → liveMemoryIds
     *  + MemoryNodeDB.save 触发远程 upsertVector 同步 archived=false 到云。 */
    const handleReviveArchived = async (box: EventBox, node: MemoryNode) => {
        if (!char) return;
        try {
            await reviveArchivedMemory(node.id);
            // 重新拉取本盒成员（archived → live 的位置变化 + 盒元数据 updatedAt）
            const fresh = (await EventBoxDB.getById(box.id)) || box;
            const summary = fresh.summaryNodeId ? await MemoryNodeDB.getById(fresh.summaryNodeId) : null;
            const live: MemoryNode[] = [];
            for (const id of fresh.liveMemoryIds) {
                const n = await MemoryNodeDB.getById(id);
                if (n) live.push(n);
            }
            const archived: MemoryNode[] = [];
            for (const id of fresh.archivedMemoryIds) {
                const n = await MemoryNodeDB.getById(id);
                if (n) archived.push(n);
            }
            setBoxMembers(prev => ({ ...prev, [box.id]: { summary: summary || null, live, archived } }));
            // 盒列表的 updatedAt 也变了，刷一下
            const boxes = await EventBoxDB.getByCharId(char.id);
            boxes.sort((a, b) => b.updatedAt - a.updatedAt);
            setAllBoxes(boxes);
            loadStats();
        } catch (e: any) {
            addToast(`复活失败：${e?.message || e}`, 'error');
        }
    };

    /** 进入/退出某盒的名字+tag 编辑态。box.name/box.tags 只决定召回时的展示抬头，
     *  不参与向量/BM25 检索打分（检索只认成员节点的 content/tags），改它不影响召回结果。 */
    const startEditBoxMeta = (box: EventBox) => {
        setEditingBoxId(box.id);
        setBoxNameDraft(box.name || '');
        setBoxTagsDraft(box.tags.join(', '));
    };
    const cancelEditBoxMeta = () => {
        setEditingBoxId(null);
        setBoxNameDraft('');
        setBoxTagsDraft('');
    };
    const handleSaveBoxMeta = async (box: EventBox) => {
        if (!char) return;
        setSavingBox(true);
        try {
            const fresh = (await EventBoxDB.getById(box.id)) || box;
            // 名字留空 → 回退默认值，避免存出空标题
            fresh.name = boxNameDraft.trim() || '未命名事件';
            fresh.tags = boxTagsDraft.split(/[,，]/).map(t => t.trim()).filter(Boolean).slice(0, 20);
            fresh.updatedAt = Date.now();
            await EventBoxDB.save(fresh);
            // 刷新盒列表（保持原排序：按 updatedAt 倒序）
            const boxes = await EventBoxDB.getByCharId(char.id);
            boxes.sort((a, b) => b.updatedAt - a.updatedAt);
            setAllBoxes(boxes);
            cancelEditBoxMeta();
        } catch (e: any) {
            addToast(`保存失败：${e?.message || e}`, 'error');
        } finally {
            setSavingBox(false);
        }
    };

    /**
     * 用盒内全部 archived + live 原始节点重新生成 summary。
     * 数据层保证 Embedding 成功后才覆盖旧正文；这里负责确认、忙碌态和刷新 UI。
     */
    const handleRegenerateBoxSummary = async (box: EventBox) => {
        if (!char || regeneratingBoxId) return;
        const lightApi = resolveMemoryPalaceLlm(memoryPalaceConfig.lightLLM, apiConfig);
        const embedding = memoryPalaceConfig.embedding;
        if (!hasRunnableMemoryPalaceLlm(lightApi)) {
            addToast(t('auto_f6786e9e'), 'error');
            return;
        }
        if (!embedding?.baseUrl || !embedding.apiKey || !embedding.model) {
            addToast(t('auto_96bf4f34'), 'error');
            return;
        }

        const sourceCount = new Set([
            ...box.archivedMemoryIds,
            ...box.liveMemoryIds,
        ]).size;
        if (sourceCount === 0) {
            addToast(t('auto_9c3e5f85'), 'error');
            return;
        }
        const confirmed = await requestConfirm({
            title: `重新整合「${box.name || '未命名事件'}」？`,
            message: (
                <span className="whitespace-pre-line">
                    {t('auto_917362cd').split('{sourceCount}').join(String(sourceCount))}
                </span>
            ),
            confirmText: tx('重新整合'),
            variant: 'warning',
        });
        if (!confirmed) return;

        setRegeneratingBoxId(box.id);
        try {
            const result = await regenerateEventBoxSummary(
                box.id,
                lightApi,
                embedding,
                char.name,
                userProfile?.name,
                remoteVectorConfig,
                );

            const fresh = result.box;
            const live = (await Promise.all(
                fresh.liveMemoryIds.map(id => MemoryNodeDB.getById(id)),
            )).filter((node): node is MemoryNode => Boolean(node));
            const archived = (await Promise.all(
                fresh.archivedMemoryIds.map(id => MemoryNodeDB.getById(id)),
            )).filter((node): node is MemoryNode => Boolean(node));
            setBoxMembers(prev => ({
                ...prev,
                [fresh.id]: { summary: result.summary, live, archived },
            }));

            const boxes = await EventBoxDB.getByCharId(char.id);
            boxes.sort((a, b) => b.updatedAt - a.updatedAt);
            setAllBoxes(boxes);
            setSelectedNode(prev => prev?.id === result.summary.id ? result.summary : prev);
            await loadStats();
            addToast(t('auto_9c633939').split('{sourceCount}').join(String(result.sourceCount)), 'success');
        } catch (e: any) {
            addToast(`重新整合失败：${e?.message || e}`, 'error');
        } finally {
            setRegeneratingBoxId(null);
        }
    };

    /** 一键移出某 box 的所有活节点（应急出口：压缩连续失败导致活池堆到几十条时用）。
     *  记忆不删，回到"地上"作为独立记忆。summary / archived 保持不动。 */
    const handleUnbindAllLive = async (box: EventBox) => {
        if (!char) return;
        const liveCount = box.liveMemoryIds.length;
        if (liveCount === 0) return;
        const confirmed = await requestConfirm({
            title: tx('一键移出近期片段？'),
            message: (
                <span className="whitespace-pre-line">
                    {`把「${box.name || '未命名'}」里的 ${liveCount} 条近期片段全部移出？\n\n这些记忆不会被删除，只是脱离当前事件盒、变回普通独立记忆。整合回忆和已合入总结的旧片段保持不动。`}
                </span>
            ),
            confirmText: tx('全部移出'),
            variant: 'warning',
        });
        if (!confirmed) return;
        try {
            await unbindAllLiveMemories(box.id);
            // 刷新 allBoxes + 展开态（盒可能已被整个删掉）
            const boxes = await EventBoxDB.getByCharId(char.id);
            boxes.sort((a, b) => b.updatedAt - a.updatedAt);
            setAllBoxes(boxes);
            const stillExists = boxes.some(b => b.id === box.id);
            if (!stillExists) {
                setExpandedBoxId(null);
                setBoxMembers(prev => {
                    const next = { ...prev };
                    delete next[box.id];
                    return next;
                });
            } else {
                setBoxMembers(prev => ({
                    ...prev,
                    [box.id]: { ...(prev[box.id] || { summary: null, live: [], archived: [] }), live: [] },
                }));
            }
            loadStats();
        } catch (e: any) {
            addToast(`移出失败：${e?.message || e}`, 'error');
        }
    };

    const toggleBoxExpand = async (box: EventBox) => {
        if (expandedBoxId === box.id) {
            setExpandedBoxId(null);
            return;
        }
        if (!boxMembers[box.id]) {
            const summary = box.summaryNodeId ? await MemoryNodeDB.getById(box.summaryNodeId) : null;
            const live: MemoryNode[] = [];
            for (const id of box.liveMemoryIds) {
                const n = await MemoryNodeDB.getById(id);
                if (n) live.push(n);
            }
            const archived: MemoryNode[] = [];
            for (const id of box.archivedMemoryIds) {
                const n = await MemoryNodeDB.getById(id);
                if (n) archived.push(n);
            }
            setBoxMembers(prev => ({ ...prev, [box.id]: { summary: summary || null, live, archived } }));
        }
        setExpandedBoxId(box.id);
    };

    const openRoom = async (room: MemoryRoom) => {
        if (!char) return;
        trackEvent('打开记忆宫殿房间', { room });
        const nodes = await MemoryNodeDB.getByRoom(char.id, room);
        nodes.sort((a: MemoryNode, b: MemoryNode) => b.createdAt - a.createdAt);
        scrollPositionsRef.current.room = 0;
        resetSelectionState(false);
        setRoomNodes(nodes);
        setSelectedRoom(room);
        setView('room');
    };

    const loadLinkedMemories = async (nodeId: string) => {
        setLoadingLinks(true);
        try {
            const node = await MemoryNodeDB.getById(nodeId);
            const results: LinkedMemoryUI[] = [];
            let box: EventBox | null = null;

            // 1) 若归属 EventBox → 列出 summary + 所有兄弟（live / archived）
            if (node?.eventBoxId) {
                box = (await EventBoxDB.getById(node.eventBoxId)) || null;
                if (box) {
                    // summary 节点
                    if (box.summaryNodeId && box.summaryNodeId !== nodeId) {
                        const s = await MemoryNodeDB.getById(box.summaryNodeId);
                        if (s) results.push({
                            id: `eb-summary-${box.id}`, relation: 'box_summary', box, node: s,
                        });
                    }
                    // live 兄弟
                    for (const id of box.liveMemoryIds) {
                        if (id === nodeId) continue;
                        const n = await MemoryNodeDB.getById(id);
                        if (n) results.push({
                            id: `eb-live-${box.id}-${id}`, relation: 'box_live', box, node: n,
                        });
                    }
                    // archived 兄弟（展示但视觉上弱化）
                    for (const id of box.archivedMemoryIds) {
                        if (id === nodeId) continue;
                        const n = await MemoryNodeDB.getById(id);
                        if (n) results.push({
                            id: `eb-arch-${box.id}-${id}`, relation: 'box_archived', box, node: n,
                        });
                    }
                }
            }

            // 2) 兼容展示遗留 causal MemoryLink（旧版本残留，新代码不再创建）
            const legacyLinks = await MemoryLinkDB.getByNodeId(nodeId);
            for (const link of legacyLinks.filter(l => l.type === 'causal')) {
                const otherId = link.sourceId === nodeId ? link.targetId : link.sourceId;
                if (results.some(r => r.node.id === otherId)) continue; // box 里已展示，不再重复
                const otherNode = await MemoryNodeDB.getById(otherId);
                if (otherNode) results.push({
                    id: link.id, relation: 'legacy_causal', node: otherNode,
                });
            }

            setCurrentBox(box);
            setLinkedMemories(results);
        } catch {
            setCurrentBox(null);
            setLinkedMemories([]);
        } finally {
            setLoadingLinks(false);
        }
    };

    /** 将更新后的节点同步到当前已加载的各列表状态，返回上一视图时直接展示最新数据。 */
    const syncUpdatedNodesInLists = useCallback((updatedNodes: MemoryNode[]) => {
        if (updatedNodes.length === 0) return;
        const updatedMap = new Map(updatedNodes.map(n => [n.id, n]));
        setSelectedNode(prev => (prev && updatedMap.has(prev.id) ? updatedMap.get(prev.id)! : prev));
        setAllNodes(prev => prev.length > 0 ? prev.map(n => updatedMap.get(n.id) || n) : prev);
        setPinnedNodes(prev => {
            if (prev.length === 0) return prev;
            const now = Date.now();
            return prev
                .map(n => updatedMap.get(n.id) || n)
                .filter(n => n.pinnedUntil && n.pinnedUntil > now && !n.archived);
        });
        setGlobalSearchResults(prev => prev.length > 0 ? prev.map(n => updatedMap.get(n.id) || n) : prev);
        setRoomNodes(prev => {
            if (!selectedRoom || prev.length === 0) return prev;
            return prev
                .map(n => updatedMap.get(n.id) || n)
                .filter(n => n.room === selectedRoom)
                .sort((a, b) => b.createdAt - a.createdAt);
        });
        setBoxMembers(prev => {
            let changed = false;
            const next: typeof prev = {};
            for (const [boxId, group] of Object.entries(prev)) {
                const summary = group.summary && updatedMap.has(group.summary.id)
                    ? (changed = true, updatedMap.get(group.summary.id)!)
                    : group.summary;
                const live = group.live.map(n => {
                    const u = updatedMap.get(n.id);
                    if (u) { changed = true; return u; }
                    return n;
                });
                const archived = group.archived.map(n => {
                    const u = updatedMap.get(n.id);
                    if (u) { changed = true; return u; }
                    return n;
                });
                next[boxId] = { summary, live, archived };
            }
            return changed ? next : prev;
        });
    }, [selectedRoom]);

    const openMemory = (node: MemoryNode, from?: MemoryListOriginView) => {
        if (view === 'palace' || view === 'room' || view === 'all' || view === 'boxes') {
            if (listScrollRef.current) {
                scrollPositionsRef.current[view] = listScrollRef.current.scrollTop;
            }
            setPrevView(from || view);
        } else if (from) {
            setPrevView(from);
        }
        setSelectedNode(node);
        setEditing(false);
        setEditContent(node.content);
        setEditImportance(node.importance);
        setEditMood(node.mood);
        setEditRoom(node.room);
        setEditTags(node.tags.join(', '));
        setEditDateDraft(EMPTY_PARTIAL_DATE_DRAFT);
        setLinkedMemories([]);
        setCurrentBox(null);
        setView('memory');
        loadLinkedMemories(node.id);
    };

    const handleSaveEdit = async () => {
        if (!selectedNode || !char) return;
        const annotate = memoryPalaceConfig.relativeTimeAnnotations === true && !selectedNode.archived && !selectedNode.isBoxSummary;
        setSaving(true);
        try {
            const datePatch = parsePartialDateDraft(editDateDraft);
            const dateAdjusted = applyPartialDatePatchToNode(selectedNode, datePatch);
            const result = await updateStoredMemoryNode(
                selectedNode.id,
                {
                content: editContent.trim(),
                ...relativeTimeEdit(selectedNode, editContent, annotate),
                importance: editImportance,
                mood: editMood.trim(),
                room: editRoom,
                tags: editTags.split(/[,，]/).map(t => t.trim()).filter(Boolean),
                createdAt: dateAdjusted.createdAt,
                lastAccessedAt: dateAdjusted.lastAccessedAt,
                },
                memoryPalaceConfig.embedding,
                remoteVectorConfig,
            );
            const updated = result.node;
            syncUpdatedNodesInLists([updated]);
            const nextLinkedMemories = syncLinkedArchiveFragmentDates(char.memories, [updated]);
            if (nextLinkedMemories) {
                updateCharacter(char.id, { memories: nextLinkedMemories });
            }
            setEditDateDraft(EMPTY_PARTIAL_DATE_DRAFT);
            setEditing(false);
            addToast(
                result.reembedded ? t('auto_daa3568b') : t('auto_5a15d85f'),
                'success',
            );
            if (selectedRoom) {
                const nodes = await MemoryNodeDB.getByRoom(char.id, selectedRoom);
                nodes.sort((a: MemoryNode, b: MemoryNode) => b.createdAt - a.createdAt);
                setRoomNodes(nodes);
            }
            loadStats();
        } catch (error: any) {
            addToast(error?.message || t('auto_d0e234d2'), 'error');
        } finally {
            setSaving(false);
        }
    };

    const flushEmbeddingDraft = (draft: { url: string; key: string; model: string; dimensions: number }) => {
        const baseUrl = normalizeApiBaseUrl(draft.url);
        const apiKey = normalizeApiCredential(draft.key);
        const model = normalizeApiModel(draft.model) || 'BAAI/bge-m3';
        const dimensions = draft.dimensions || 1024;
        if (!baseUrl) {
            setEmbAutoSaveHint('还缺：BASE URL（填好后自动保存）');
            return;
        }
        if (!apiKey) {
            setEmbAutoSaveHint('还缺：API KEY（填好后自动保存）');
            return;
        }
        embDirtyRef.current = false;
        const prev = memoryPalaceConfig.embedding;
        if (
            normalizeApiBaseUrl(prev.baseUrl) === baseUrl
            && normalizeApiCredential(prev.apiKey) === apiKey
            && (normalizeApiModel(prev.model) || 'BAAI/bge-m3') === model
            && (prev.dimensions || 1024) === dimensions
        ) {
            setEmbAutoSaveHint('');
            return;
        }
        // 只写全局 embedding 配置，停止往单个角色 char.embeddingConfig 双写
        updateMemoryPalaceConfig({
            embedding: { baseUrl, apiKey, model, dimensions },
        });
        setEmbAutoSaveHint('已自动保存');
    };

    const scheduleEmbeddingSave = (
        draft: { url: string; key: string; model: string; dimensions: number },
        immediate = false,
    ) => {
        embDirtyRef.current = true;
        if (embSaveTimerRef.current) {
            clearTimeout(embSaveTimerRef.current);
            embSaveTimerRef.current = null;
        }
        if (immediate) {
            flushEmbeddingDraft(draft);
            return;
        }
        embSaveTimerRef.current = setTimeout(() => {
            embSaveTimerRef.current = null;
            flushEmbeddingDraft(draft);
        }, 600);
    };

    const flushRerankDraft = (
        draft: { enabled: boolean; url: string; key: string; model: string; topN: number },
        options: { allowIncompleteWhenToggle?: boolean } = {},
    ) => {
        const baseUrl = normalizeApiBaseUrl(draft.url);
        const apiKey = normalizeApiCredential(draft.key);
        const model = normalizeApiModel(draft.model) || 'BAAI/bge-reranker-v2-m3';
        const topN = Math.max(1, Math.min(20, draft.topN || 5));
        const prev = memoryPalaceConfig.rerank;

        if ((!baseUrl || !apiKey) && !options.allowIncompleteWhenToggle && draft.enabled) {
            setRrAutoSaveHint(!baseUrl ? '还缺：BASE URL（填好后自动保存）' : '还缺：API KEY（填好后自动保存）');
            return;
        }

        const nextRerank = (baseUrl && apiKey) || (!baseUrl && !apiKey)
            ? { enabled: draft.enabled, baseUrl, apiKey, model, topN }
            : {
                enabled: draft.enabled,
                baseUrl: baseUrl || prev?.baseUrl || '',
                apiKey: apiKey || prev?.apiKey || '',
                model,
                topN,
            };

        if ((baseUrl && apiKey) || (!baseUrl && !apiKey)) {
            rrDirtyRef.current = false;
        }

        if (
            Boolean(prev?.enabled) === nextRerank.enabled
            && normalizeApiBaseUrl(prev?.baseUrl) === nextRerank.baseUrl
            && normalizeApiCredential(prev?.apiKey) === nextRerank.apiKey
            && (normalizeApiModel(prev?.model) || 'BAAI/bge-reranker-v2-m3') === nextRerank.model
            && (prev?.topN || 5) === nextRerank.topN
        ) {
            if (baseUrl && apiKey) setRrAutoSaveHint('');
            return;
        }

        updateMemoryPalaceConfig({ rerank: nextRerank });
        setRrAutoSaveHint(
            nextRerank.enabled && (!nextRerank.baseUrl || !nextRerank.apiKey)
                ? '已开启开关，请继续填写地址与 API Key'
                : '已自动保存',
        );
    };

    const scheduleRerankSave = (
        draft: { enabled: boolean; url: string; key: string; model: string; topN: number },
        immediate = false,
        allowIncompleteWhenToggle = false,
    ) => {
        rrDirtyRef.current = true;
        if (rrSaveTimerRef.current) {
            clearTimeout(rrSaveTimerRef.current);
            rrSaveTimerRef.current = null;
        }
        if (immediate) {
            flushRerankDraft(draft, { allowIncompleteWhenToggle });
            return;
        }
        rrSaveTimerRef.current = setTimeout(() => {
            rrSaveTimerRef.current = null;
            flushRerankDraft(draft);
        }, 600);
    };

    const updateAccommodation = (key: keyof CharacterAccommodationPolicy, value: number) => {
        if (!char) return;
        updateCharacter(char.id, {
            interactionAccommodation: {
                ...DEFAULT_CHARACTER_ACCOMMODATION,
                ...(char.interactionAccommodation || {}),
                [key]: value,
            },
        });
    };

    const handleSwitchChar = (id: string) => {
        setActiveCharacterId(id);
        setShowCharPicker(false);
        setView('palace');
        setSelectedRoom(null);
        setSelectedNode(null);
    };
    useAppShortcut(ShortcutAppID.MemoryPalace, (intent, isCurrent) => {
        setSelectedRoom(null); setSelectedNode(null); setShowCharPicker(false);
        if (intent.entryId === 'globalSettings') {
            setView('globalSettings');
            if (intent.resourceId === 'remoteVector') requestAnimationFrame(() => {
                const section = document.querySelector<HTMLDetailsElement>('[data-remote-vector-settings]');
                if (section) { section.open = true; section.scrollIntoView({ block: 'start' }); }
            });
            return;
        }
        const target = characters.find(c => c.id === intent.characterId);
        if (!target) { setView('picker'); return; }
        setActiveCharacterId(target.id);
        if (intent.entryId === 'all' || intent.entryId === 'boxes') {
            scrollPositionsRef.current[intent.entryId] = 0;
            setAllNodes([]); setAllBoxes([]); setExpandedBoxId(null); setBoxMembers({});
            setView(intent.entryId);
            const load = async () => {
                if (intent.entryId === 'all') {
                    const items = await MemoryNodeDB.getByCharId(target.id); if (isCurrent()) setAllNodes(items);
                } else {
                    const items = await EventBoxDB.getByCharId(target.id); if (isCurrent()) setAllBoxes(items.sort((a, b) => b.updatedAt - a.updatedAt));
                }
            };
            void load().catch(() => { if (isCurrent()) addToast(t('auto_cab90e28'), 'error'); });
        } else setView(intent.entryId === 'pixelHome' ? 'pixelHome' : intent.entryId === 'settings' ? 'settings' : 'palace');
    });

    // 切换"记忆宫殿"总开关（picker 卡片上）
    const handleTogglePalaceFromPicker = (charId: string, on: boolean) => {
        trackEvent('开启记忆宫殿', { enabled: on ? 'on' : 'off' });
        if (on) {
            updateCharacter(charId, { memoryPalaceEnabled: true } as any);
        } else {
            // 关闭 palace 必然连带关闭全自动记忆；同时清空残留的向量召回注入，
            // 否则旧的 memoryPalaceInjection 会被 saveCharacter 持久化并继续注入 prompt。
            updateCharacter(charId, {
                memoryPalaceEnabled: false,
                autoArchiveEnabled: false,
                memoryPalaceInjection: undefined,
                contextRangeMode: 'manual',
                contextRangePolicyVersion: CONTEXT_RANGE_POLICY_VERSION,
            } as any);
        }
    };

    // 切换"全自动记忆"（原 autoArchive）开关：复用原 Character.tsx 中的追平逻辑
    const handleToggleAutoArchiveFromPicker = async (charId: string, on: boolean): Promise<void> => {
        trackEvent('开启全自动记忆', { enabled: on ? 'on' : 'off' });
        const target = characters.find(c => c.id === charId);
        if (!target) return;

        if (!on) {
            updateCharacter(charId, {
                autoArchiveEnabled: false,
                contextRangeMode: 'manual',
                contextRangePolicyVersion: CONTEXT_RANGE_POLICY_VERSION,
            } as any);
            addToast(t('auto_7a5b25e1'), 'info');
            return;
        }

        if (!(target as any).memoryPalaceEnabled) {
            addToast(t('auto_0e6a6c59'), 'error');
            return;
        }
        const mpEmb = memoryPalaceConfig?.embedding;
        const mpLLM = resolveMemoryPalaceLlm(memoryPalaceConfig?.lightLLM, apiConfig);
        if (!mpEmb?.baseUrl || !mpEmb?.apiKey) {
            addToast(t('auto_298ceed8'), 'error');
            return;
        }
        if (!hasRunnableMemoryPalaceLlm(mpLLM)) {
            addToast(t('auto_f6786e9e'), 'error');
            return;
        }

        updateCharacter(charId, {
            autoArchiveEnabled: true,
            contextRangeMode: 'adaptive',
            contextRangePolicyVersion: CONTEXT_RANGE_POLICY_VERSION,
            contextLimit: DEFAULT_MANUAL_CONTEXT_LIMIT,
            contextUserStartMessageId: undefined,
        } as any);

        // 统计未同步消息数并决定是否立即追平历史
        // 口径必须和 pipeline 的缓冲区定义一致：排除该角色档位指定的热区，
        // 否则会把"永远不会被处理"的热区也算成未同步，欺骗用户去点立即追平。
        const { getMemoryPalaceUnprocessedBufferCount } = await import('../utils/memoryPalace/pipeline');
        const unprocessedCount = await getMemoryPalaceUnprocessedBufferCount(charId);

        if (unprocessedCount < 10) {
            addToast(t('auto_bb26f887'), 'success');
            return;
        }

        const minutes = Math.max(1, Math.ceil(unprocessedCount / 300));
        // 弹出好看的确认弹窗（替代原生 confirm）
        setAutoArchiveConfirm({
            charId,
            charName: target.name,
            unprocessedCount,
            minutes,
            mpEmb,
            mpLLM,
        });
    };

    const saveCharacterWaterline = (
        target: CharacterProfile,
        nextConfig: CharacterProfile['memoryPalaceWaterline'],
    ) => {
        const before = resolveMemoryPalaceWaterline(target.memoryPalaceWaterline);
        const after = resolveMemoryPalaceWaterline(nextConfig);
        updateCharacter(target.id, { memoryPalaceWaterline: nextConfig });

        const faster = after.hotZoneSize <= before.hotZoneSize
            && after.bufferThreshold <= before.bufferThreshold
            && (after.hotZoneSize < before.hotZoneSize || after.bufferThreshold < before.bufferThreshold);
        const slower = after.hotZoneSize >= before.hotZoneSize
            && after.bufferThreshold >= before.bufferThreshold
            && (after.hotZoneSize > before.hotZoneSize || after.bufferThreshold > before.bufferThreshold);
        if (faster) {
            addToast(t('auto_8b968b72'), 'success');
        } else if (slower) {
            addToast(t('auto_4b568a4b'), 'success');
        } else {
            addToast(t('auto_90a6639d'), 'success');
        }
    };

    const handleWaterlinePresetChange = (
        target: CharacterProfile,
        preset: MemoryPalaceWaterlinePreset,
    ) => {
        if (preset === 'custom') {
            const current = resolveMemoryPalaceWaterline(target.memoryPalaceWaterline);
            saveCharacterWaterline(target, makeCustomMemoryPalaceWaterline(
                current.hotZoneSize,
                current.bufferThreshold,
            ));
            return;
        }
        saveCharacterWaterline(target, { preset });
    };

    const handleSaveCustomWaterline = (
        target: CharacterProfile,
        hotZoneSize: number,
        bufferThreshold: number,
    ) => {
        saveCharacterWaterline(target, makeCustomMemoryPalaceWaterline(hotZoneSize, bufferThreshold));
    };

    // 全自动记忆：用户点「立即追平」后跑的循环逻辑
    const runAutoArchiveCatchUp = async (params: {
        charId: string;
        charName: string;
        unprocessedCount: number;
        mpEmb: any;
        mpLLM: any;
    }) => {
        const { charId, charName, unprocessedCount, mpEmb, mpLLM } = params;
        const target = characters.find(c => c.id === charId);
        if (!target) return;

        const {
            getMemoryPalaceHighWaterMark,
            getMemoryPalaceUnprocessedBufferCount,
            processNewMessages,
            mergePalaceFragmentsIntoMemories,
        } = await import('../utils/memoryPalace/pipeline');

        setAutoArchiveSyncingId(charId);
        setAutoArchiveSyncProgress(`准备中... (${unprocessedCount} 条)`);
        try {
            const MAX_ROUNDS = 50;
            let accumulatedMemories = (target as any).memories ? [...(target as any).memories] : [];
            let latestHideBefore = (target as any).hideBeforeMessageId;
            let totalProcessed = 0;

            for (let round = 1; round <= MAX_ROUNDS; round++) {
                const curHwm = getMemoryPalaceHighWaterMark(charId);
                // 用 pipeline 的真实缓冲区口径（排除该角色档位的热区），避免把热区
                // 当未同步反复重试——下面的 force=true 调用其实也只会处理缓冲区，
                // 用同一口径循环才能正确收敛。
                const remaining = await getMemoryPalaceUnprocessedBufferCount(charId);
                if (remaining < 10) break;
                setAutoArchiveSyncProgress(`第 ${round} 轮：剩余 ${remaining} 条`);

                // processNewMessages 忽略首个参数（内部直接从 DB 加载），传 [] 即可
                const result = await processNewMessages([], charId, charName, mpEmb, mpLLM, userProfile.name, true);

                // 软跳过：缓冲区没到阈值 / 热区还没被挤出 / 已有任务在跑 —— 不是 palace 失败
                if (result?.skipReason) {
                    if (result.skipReason !== 'lock') {
                        addToast(t('auto_b378b156'), 'info');
                    }
                    break;
                }

                if (result?.autoArchive) {
                    accumulatedMemories = mergePalaceFragmentsIntoMemories(accumulatedMemories, result.autoArchive.fragments);
                    latestHideBefore = result.autoArchive.hideBeforeMessageId;
                }

                const newHwm = getMemoryPalaceHighWaterMark(charId);
                if (newHwm <= curHwm) {
                    addToast(t('auto_9996269f'), 'error');
                    break;
                }
                totalProcessed += result?.processedMessages || 0;
            }

            updateCharacter(charId, { memories: accumulatedMemories, hideBeforeMessageId: latestHideBefore } as any);
            addToast(t('auto_69fc9d84').split('{totalProcessed}').join(String(totalProcessed)), 'success');
        } catch (e: any) {
            addToast(`追平失败：${e?.message || '未知错误'}（开关保持开启，后续会按常规进度处理）`, 'error');
        } finally {
            setAutoArchiveSyncingId(null);
            setAutoArchiveSyncProgress('');
        }
    };

    const flushRemoteVectorDraft = (draft: { url: string; key: string }) => {
        const cleanUrl = normalizeApiBaseUrl(draft.url);
        const cleanKey = normalizeApiCredential(draft.key);
        if (!cleanUrl && !cleanKey) {
            rvDirtyRef.current = false;
            if (remoteVectorConfig.enabled || remoteVectorConfig.supabaseUrl || remoteVectorConfig.supabaseAnonKey) {
                updateRemoteVectorConfig({ enabled: false, supabaseUrl: '', supabaseAnonKey: '', initialized: false });
                setRvAutoSaveHint('已清空并关闭远程存储');
            } else {
                setRvAutoSaveHint('');
            }
            return;
        }
        if (!cleanUrl) {
            setRvAutoSaveHint('还缺：PROJECT URL（填好后自动保存）');
            return;
        }
        if (!cleanKey) {
            setRvAutoSaveHint('还缺：ANON / PUBLIC KEY（填好后自动保存）');
            return;
        }
        rvDirtyRef.current = false;
        const sameCreds =
            cleanUrl === normalizeApiBaseUrl(remoteVectorConfig.supabaseUrl)
            && cleanKey === normalizeApiCredential(remoteVectorConfig.supabaseAnonKey);
        if (sameCreds && remoteVectorConfig.enabled) {
            setRvAutoSaveHint('');
            return;
        }
        const initialized = sameCreds ? remoteVectorConfig.initialized : false;
        updateRemoteVectorConfig({
            enabled: true,
            supabaseUrl: cleanUrl,
            supabaseAnonKey: cleanKey,
            initialized,
        });
        setRvAutoSaveHint(initialized ? '已自动保存' : '已自动保存（点下方测试连接验证后生效）');
    };

    const scheduleRemoteVectorSave = (draft: { url: string; key: string }, immediate = false) => {
        rvDirtyRef.current = true;
        if (rvSaveTimerRef.current) {
            clearTimeout(rvSaveTimerRef.current);
            rvSaveTimerRef.current = null;
        }
        if (immediate) {
            flushRemoteVectorDraft(draft);
            return;
        }
        rvSaveTimerRef.current = setTimeout(() => {
            rvSaveTimerRef.current = null;
            flushRemoteVectorDraft(draft);
        }, 600);
    };

    // 远程向量：测试连接（测试前剥离空白与零宽字符，验证通过后自动落盘启用）
    const handleTestRemoteVector = async () => {
        const cleanUrl = normalizeApiBaseUrl(rvUrl);
        const cleanKey = normalizeApiCredential(rvKey);
        if (!cleanUrl || !cleanKey) return;
        if (rvSaveTimerRef.current) {
            clearTimeout(rvSaveTimerRef.current);
            rvSaveTimerRef.current = null;
        }
        rvDirtyRef.current = false;
        setRvUrl(cleanUrl);
        setRvKey(cleanKey);
        const attempt = ++rvTestAttempt.current;
        setRvTesting(true);
        setRvTestResult('');
        try {
            const result = await testConnection({ enabled: true, supabaseUrl: cleanUrl, supabaseAnonKey: cleanKey, initialized: false });
            if (attempt !== rvTestAttempt.current) return;
            if (result.ok && result.tableExists) {
                setRvTestResult('[ok]' + result.message);
                updateRemoteVectorConfig({ enabled: true, supabaseUrl: cleanUrl, supabaseAnonKey: cleanKey, initialized: true });
                setRvAutoSaveHint('已验证并自动启用远程向量存储');
            } else {
                setRvTestResult('[err]' + result.message);
                updateRemoteVectorConfig({ enabled: true, supabaseUrl: cleanUrl, supabaseAnonKey: cleanKey, initialized: false });
            }
        } catch (e: any) { if (attempt === rvTestAttempt.current) setRvTestResult('[err]' + e.message); }
        if (attempt === rvTestAttempt.current) setRvTesting(false);
    };

    // 远程向量：关闭
    const handleDisableRemoteVector = () => {
        if (rvSaveTimerRef.current) {
            clearTimeout(rvSaveTimerRef.current);
            rvSaveTimerRef.current = null;
        }
        rvDirtyRef.current = false;
        setRvAutoSaveHint('');
        updateRemoteVectorConfig({ enabled: false, initialized: false });
        addToast(t('auto_a8dc4767'), 'info');
    };

    // 远程向量：同步本地到远程
    const handleSyncToRemote = async () => {
        trackEvent('同步记忆向量到云端');
        try {
            const result = await syncLocalToRemote(remoteVectorConfig);
            trackEvent('记忆向量同步结果', { 结果: result.reason ? (result.synced ? '部分完成' : '失败') : '完成' });
            const summary = `同步结束：成功 ${result.synced} 条，失败 ${result.failed} 条`;
            addToast(result.reason ? `${summary}。${result.reason}` : summary, result.reason ? 'error' : 'success');
        } catch (error) {
            addToast(error instanceof Error ? error.message : t('auto_98e0090b'), 'error');
        }
    };

    // 远程向量：复制初始化 SQL
    const handleCopyInitSQL = async () => {
        try {
            try {
                await navigator.clipboard.writeText(INIT_SQL);
            } catch {
                const ta = document.createElement('textarea');
                ta.value = INIT_SQL;
                document.body.appendChild(ta);
                ta.select();
                try {
                    if (!document.execCommand('copy')) throw new Error('复制失败');
                } finally { ta.remove(); }
            }
            addToast(t('auto_1712c347'), 'success');
        } catch { addToast(t('auto_f2c6b516'), 'error'); }
    };

    // ─── 手动总结与向量化（保底机制） ───────────────────────
    // 打开区间选择弹窗：加载该角色全部聊天记录（含已被自动总结过的）
    const openRangeModal = async () => {
        if (!char) return;
        trackEvent('打开手动区间总结面板');
        setRangeModalOpen(true);
        setRangeLoading(true);
        setRangeResult(null);
        setRangeResultData(null);
        setRangeProgress('');
        setRangeStartId(null);
        setRangeEndId(null);
        setRangePendingId(null);
        setRangeQuery('');
        setRangeCursor({});
        setRangePage(0);
        setRangeMessages([]);
    };

    // 点选一条消息：先进入"待确认"，由用户再点[设为起点]/[设为终点]，避免误触
    const onTapRangeMessage = (id: number) => {
        setRangePendingId(prev => prev === id ? null : id); // 再点同一条 = 收起菜单
    };
    // 从待确认菜单里确认这条是起点 / 终点
    const confirmRangeEndpoint = (id: number, which: 'start' | 'end') => {
        if (which === 'start') setRangeStartId(id);
        else setRangeEndId(id);
        setRangePendingId(null);
    };

    // 跑一次区间总结：调 processMessageRange，全程不碰水位线
    const runRangeSummary = async () => {
        if (!char || rangeRunning) return;
        if (rangeStartId == null || rangeEndId == null) {
            addToast(t('auto_f420c315'), 'info');
            return;
        }
        const emb = memoryPalaceConfig.embedding;
        const llm = resolveMemoryPalaceLlm(memoryPalaceConfig.lightLLM, apiConfig);
        if (!emb?.baseUrl || !emb?.apiKey) {
            addToast(t('auto_f1dce6dc'), 'error');
            return;
        }
        if (!hasRunnableMemoryPalaceLlm(llm)) {
            addToast(t('auto_f6786e9e'), 'error');
            return;
        }

        const lo = Math.min(rangeStartId, rangeEndId);
        const hi = Math.max(rangeStartId, rangeEndId);

        setRangeRunning(true);
        setRangeResult(null);
        setRangeProgress('准备中...');
        trackEvent('运行手动区间总结');
        try {
            const { processMessageRange } = await import('../utils/memoryPalace/pipeline');
            const r = await processMessageRange(
                char.id, char.name, emb, llm, lo, hi, userProfile?.name || '',
                (s) => setRangeProgress(s),
            );
            if (r.error === 'lock') {
                setRangeResult('[err]有其它记忆任务正在运行，请稍后再试');
            } else if (r.error === 'empty') {
                setRangeResult('[err]选定区间没有可处理的消息');
            } else if (r.error === 'no_memories') {
                setRangeResult('[warn]这段对话没有提取出新记忆（可能内容太碎，或都已存在于记忆里）');
            } else if (r.error) {
                setRangeResult(`[err]总结失败：${r.error}`);
            } else {
                setRangeResult(`[ok]完成！新增 ${r.stored} 条记忆${r.skipped > 0 ? `，${r.skipped} 条因重复跳过` : ''}（处理了 ${r.processedMessages} 条消息，未改动水位线）`);
                // 弹出"记忆整理完成"结果弹窗（逐条列出新增内容，和水位线总结一致）
                setRangeResultData(r);
                // 复位选择，避免误点再跑同一段
                setRangeStartId(null);
                setRangeEndId(null);
                setRangePendingId(null);
            }
            loadStats();
        } catch (e: any) {
            setRangeResult(`[err]总结失败：${e?.message || e}`);
        } finally {
            setRangeRunning(false);
            setRangeProgress('');
        }
    };

    const handleMigrate = async () => {
        if (!char || migrating) return;
        trackEvent('迁移旧记忆到记忆宫殿');
        const emb = memoryPalaceConfig.embedding;
        if (!emb?.baseUrl || !emb?.apiKey) {
            setMigrationResult('[err]请先配置 Embedding API');
            return;
        }

        const oldMemories = char.memories || [];
        if (oldMemories.length === 0) {
            setMigrationResult('没有旧记忆可以迁移');
            return;
        }

        const lightApi = resolveMemoryPalaceLlm(memoryPalaceConfig.lightLLM, apiConfig);
        if (!hasRunnableMemoryPalaceLlm(lightApi)) {
            setMigrationResult('[err]请先在设置中配置主 API 或在记忆宫殿设置中配置副 API');
            return;
        }

        setMigrating(true);
        setMigrationResult(null);

        try {

            const charContext = (await ContextBuilder.buildCoreContext(char, userProfile, false, undefined, undefined, { worldbookScene: 'memory.palace' }));
            // selectedMonths 现在存的是分块 key（如 "2026-03 上旬"）
            const monthsToProcess = selectedMonths.size > 0 ? Array.from(selectedMonths) : undefined;
            const result = await migrateOldMemories(
                char.id,
                char.name,
                oldMemories,
                char.refinedMemories,
                lightApi,
                emb,
                (p) => setMigrationProgress(p),
                charContext,
                monthsToProcess,
                userProfile?.name,
                remoteVectorConfig,
            );
            setMigrationResult(`[ok]迁移完成：${result.months} 个月 → ${result.migrated} 条记忆，${result.skipped} 条去重跳过`);
            loadStats(); // 刷新数据
        } catch (err: any) {
            setMigrationResult(`[err]迁移失败：${err.message}`);
        } finally {
            setMigrating(false);
            setMigrationProgress(null);
        }
    };

    const handleDigest = async () => {
        if (!char || digesting) return;
        trackEvent('手动触发认知消化');
        const lightApi = resolveMemoryPalaceLlm(memoryPalaceConfig.lightLLM, apiConfig);
        if (!hasRunnableMemoryPalaceLlm(lightApi)) {
            setDigestResult('[err]请先在设置中配置主 API 或在记忆宫殿设置中配置副 API');
            return;
        }

        setDigesting(true);
        setDigestResult(null);

        try {
            const persona = [char.systemPrompt || '', char.worldview || ''].filter(Boolean).join('\n');
            const embApi = memoryPalaceConfig.embedding;
            const result = await runCognitiveDigestion(
                char.id, char.name, persona, lightApi, true, userProfile?.name, embApi,
                (stage) => setDigestResult(stage), // 审视→回填续传→整理门牌, 逐阶段刷给用户看
            );
            if (!result) {
                setDigestResult('没有需要消化的内容');
            } else {
                // 自我领悟的归宿已改为 self_room 门牌（digestion 内部提交），
                // 不再追加 char.selfInsights；这里只做结果摘要展示
                const parts: string[] = [];
                if (result.resolved.length) parts.push(`${result.resolved.length} 条困惑化解`);
                if (result.deepened.length) parts.push(`${result.deepened.length} 条创伤加深`);
                if (result.faded.length) parts.push(`${result.faded.length} 条淡忘`);
                if (result.fulfilled.length) parts.push(`${result.fulfilled.length} 个期盼实现`);
                if (result.disappointed.length) parts.push(`${result.disappointed.length} 个期盼落空`);
                if (result.internalized.length) parts.push(`${result.internalized.length} 条知识内化`);
                if (result.synthesizedUser.length) parts.push(`${result.synthesizedUser.length} 条用户认知整合`);
                if (result.selfInsights.length) parts.push(`${result.selfInsights.length} 条自我领悟`);
                if (result.selfConfused.length) parts.push(`${result.selfConfused.length} 条新困惑`);
                if (result.worries?.length) parts.push(`${result.worries.length} 条回看担忧`);
                if (result.aspirations?.length) parts.push(`${result.aspirations.length} 个新期盼`);
                if (result.distilled?.length) parts.push(`${result.distilled.length} 条沉淀到门牌`);
                if (result.plateUpdated?.length) parts.push(`${result.plateUpdated.length} 块门牌更新`);
                // 门牌整理是交给云端跑的（页面关着也能跑完），交出去就返回，门牌得过几分钟
                // 才动。手动消化时用户刚盯着「正在整理门牌…」一路看到这里，不说这一句的话
                // 他看到的就是整理阶段一闪而过、门牌纹丝不动，跟没跑过一模一样。
                if (result.plateCloudPending) parts.push('门牌整理在云端跑，结果晚几分钟落地');
                setDigestResult(parts.length > 0 ? `[ok]${parts.join('，')}` : '没有变化');
            }
            loadStats();
            // 消化日志面板开着的话，刷新出刚落的这条报告
            if (digestReports !== null) {
                try { setDigestReports(await DigestReportDB.getByCharId(char.id)); } catch { /* ignore */ }
            }
        } catch (err: any) {
            setDigestResult(`[err]消化失败：${formatUnknownError(err, '未知错误')}`);
        } finally {
            setDigesting(false);
        }
    };

    /** 彻底删除一条记忆：问清日度档案备份怎么处理后交给 deleteMemoryNode */
    const deleteMemory = async (nodeId: string) => {
        const node = await MemoryNodeDB.getById(nodeId);
        if (!node) return true;
        const character = await DB.getCharacter(node.charId);
        const hasBackup = character?.memories?.some(memory => memory.palaceMemoryId === nodeId);
        const choice = hasBackup ? await askLinkedArchiveDeletion() : undefined;
        if (choice === null) return false;
        await deleteMemoryNode(nodeId, { archiveChoice: choice, remoteVectorConfig });
        return true;
    };

    /** 批量按年/月/日局部修改选中记忆的日期（单选或多选共用，留空字段保留原值） */
    const handleBatchUpdateDate = async () => {
        if (selectedIds.size === 0 || !char || updatingDates) return;
        let patch;
        try {
            patch = parsePartialDateDraft(batchDateDraft, { requireAtLeastOne: true });
        } catch (error: any) {
            addToast(error?.message || t('auto_21f369f6'), 'error');
            return;
        }
        setUpdatingDates(true);
        try {
            const updatedNodes = await batchUpdateMemoryDates(selectedIds, patch, remoteVectorConfig);
            syncUpdatedNodesInLists(updatedNodes);
            const nextLinkedMemories = syncLinkedArchiveFragmentDates(char.memories, updatedNodes);
            if (nextLinkedMemories) {
                updateCharacter(char.id, { memories: nextLinkedMemories });
            }
            addToast(t('auto_6c896272').split('{length}').join(String(updatedNodes.length)), 'success');
            resetSelectionState(false);
            loadStats();
        } catch (error: any) {
            addToast(error?.message || t('auto_a12a903e'), 'error');
        } finally {
            setUpdatingDates(false);
        }
    };

    /** 批量删除选中的记忆 */
    const handleBatchDelete = async () => {
        if (selectedIds.size === 0 || !char) return;
        const confirmed = await requestConfirm({
            title: tx('批量删除记忆？'),
            message: tx('确定删除选中的 {size} 条记忆吗？删除后无法恢复。', { size: selectedIds.size }),
            confirmText: '删除',
            variant: 'danger',
        });
        if (!confirmed) return;
        setDeleting(true);
        try {
            const deletedIds = new Set<string>();
            for (const id of selectedIds) {
                if (!await deleteMemory(id)) break;
                deletedIds.add(id);
            }
            if (selectedRoom) {
                const nodes = await MemoryNodeDB.getByRoom(char.id, selectedRoom);
                nodes.sort((a: MemoryNode, b: MemoryNode) => b.createdAt - a.createdAt);
                setRoomNodes(nodes);
            }
            if (deletedIds.size > 0) {
                setAllNodes(prev => prev.filter(n => !deletedIds.has(n.id)));
                setPinnedNodes(prev => prev.filter(n => !deletedIds.has(n.id)));
                setGlobalSearchResults(prev => prev.filter(n => !deletedIds.has(n.id)));
            }
            resetSelectionState(false);
            loadStats();
        } catch (error) {
            addToast(error instanceof Error ? error.message : t('auto_a5eae00e'), 'error');
        } finally {
            setDeleting(false);
        }
    };

    /** 删除单条记忆并返回上一视图 */
    const handleDeleteSingle = async (nodeId: string) => {
        setDeleting(true);
        try {
            if (!await deleteMemory(nodeId)) return;
            setSelectedNode(null);
            setView(prevView);
            if (prevView === 'palace') {
                setPinnedNodes(prev => prev.filter(n => n.id !== nodeId));
                setGlobalSearchResults(prev => prev.filter(n => n.id !== nodeId));
            } else if (prevView === 'room' && selectedRoom && char) {
                const nodes = await MemoryNodeDB.getByRoom(char.id, selectedRoom);
                nodes.sort((a: MemoryNode, b: MemoryNode) => b.createdAt - a.createdAt);
                setRoomNodes(nodes);
            } else if (prevView === 'all' && char) {
                const nodes = await MemoryNodeDB.getByCharId(char.id);
                setAllNodes(nodes);
            } else if (prevView === 'boxes' && char) {
                const boxes = await EventBoxDB.getByCharId(char.id);
                boxes.sort((a, b) => b.updatedAt - a.updatedAt);
                setAllBoxes(boxes);
                setBoxMembers({});
                setExpandedBoxId(null);
            }
            loadStats();
        } catch (error) {
            addToast(error instanceof Error ? error.message : t('auto_a5eae00e'), 'error');
        } finally {
            setDeleting(false);
        }
    };

    /** 清除所有已迁移数据 */
    /** 一键清空记忆宫殿（本地 + 可选云端）。双重确认后执行。 */
    const handleWipeAll = async (includeRemote: boolean) => {
        const firstPrompt = includeRemote
            ? '即将清空【本地 + 云端 Supabase】所有记忆宫殿数据，包括：\n\n' +
              '- 所有角色的记忆节点、向量、关联、事件盒\n- 高水位标记\n- 云端 memory_vectors 全表\n\n' +
              '此操作不可撤销。确定继续？'
            : '即将清空【本地】所有记忆宫殿数据（云端保留）。\n\n' +
              '包括所有角色的记忆节点、向量、关联、事件盒、高水位标记。\n\n' +
              '此操作不可撤销。确定继续？';
        const firstConfirmed = await requestConfirm({
            title: includeRemote ? tx('清空本地与云端记忆宫殿？') : tx('清空本地记忆宫殿？'),
            message: <span className="whitespace-pre-line">{firstPrompt}</span>,
            confirmText: tx('继续'),
            variant: 'danger',
        });
        if (!firstConfirmed) return;
        const secondConfirmed = await requestConfirm({
            title: tx('再次确认清空'),
            message: tx('再次确认：真的要清空？此操作不可撤销。'),
            confirmText: tx('确定清空'),
            variant: 'danger',
        });
        if (!secondConfirmed) return;

        setWiping(true);
        setWipeResult(null);
        trackEvent('清空全部记忆数据', { scope: includeRemote ? 'all' : 'local' });
        try {
            const result = await wipeAllMemoryPalace({
                remoteConfig: includeRemote ? remoteVectorConfig : undefined,
                skipRemote: !includeRemote,
            });
            // 友好分项：记忆节点才是"一条记忆"，其余是衍生数据
            const STORE_LABELS: Record<string, string> = {
                memory_nodes: '记忆',
                memory_vectors: '向量',
                memory_links: '关联',
                memory_batches: '批次',
                anticipations: '期盼',
                event_boxes: '事件盒',
            };
            const parts: string[] = [];
            for (const [store, count] of Object.entries(result.local)) {
                if (count > 0) parts.push(`${STORE_LABELS[store] || store} ${count}`);
            }
            const breakdown = parts.length > 0 ? `（${parts.join('、')}）` : '';
            const remoteNote = !result.remoteAttempted
                ? '；云端未清'
                : (result.remoteError ? `；⚠️ 云端向量清空失败（${result.remoteError}）` : `；云端向量 ${result.remote} 行`);
            const msg = `${result.remoteError ? '[err]' : ''}本地已清空${breakdown}；高水位 ${result.highWatermarks} 条${remoteNote}`;
            setWipeResult(msg);
            await loadStats();
        } catch (e: any) {
            setWipeResult(`[err]清空失败：${e?.message || e}`);
        } finally {
            setWiping(false);
        }
    };

    /** 导出当前角色的记忆宫殿为 JSON 文件（接入外置记忆库）。
     *  含记忆节点 / 事件盒 / 期盼，不含向量（向量与 embedding 模型强绑定，外置库无意义）。 */
    const handleExportMemories = async () => {
        if (!char) return;
        setExporting(true);
        setExportResult(null);
        try {
            const data = await exportMemoryPalace(
                [{ id: char.id, name: char.name }],
                { includeVectors: exportWithVectors },
            );
            const c = data.characters[0]?.counts;
            const nodeCount = c?.nodes ?? 0;
            if (nodeCount === 0) {
                setExportResult('[warn]当前角色还没有记忆宫殿节点，没什么可导出的');
                return;
            }
            // 导出前明文密钥体检 + 二次确认（记忆宫殿正常不含密钥 → 提示「安全，可分享」）。
            if (!(await confirmExportSafety(data))) return;
            const json = JSON.stringify(data, null, 2);
            const safeName = (char.name || 'character').replace(/[\\/:*?"<>|]/g, '_');
            const fileName = `${safeName}_记忆宫殿_${new Date().toISOString().slice(0, 10)}.json`;
            const exportDisposition = await saveMemoryPalaceExport(json, fileName, `${char.name}的记忆宫殿`);
            if (exportDisposition.kind === 'cancelled') {
                setExportResult('[warn]已取消分享');
                return;
            }
            trackEvent('导出记忆宫殿备份');
            const vecPart = exportWithVectors ? `、${c.vectors} 条向量` : '';
            const destination = exportDisposition.kind === 'shared' ? '已交给系统分享，请在所选应用中完成保存：' : '已交给浏览器下载：';
            setExportResult(`[ok]${destination}${nodeCount} 条记忆、${c.eventBoxes} 个事件盒、${c.anticipations} 个期盼${vecPart}`);
        } catch (e: any) {
            setExportResult(`[err]导出失败：${e?.message || e}`);
        } finally {
            setExporting(false);
        }
    };

    /** 选了导入文件后：解析 JSON → 校验 → 合并进当前角色的记忆宫殿。 */
    const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const fileObj = e.target.files?.[0];
        // 清空 input，方便重复选同一个文件也能再次触发 onChange
        if (importInputRef.current) importInputRef.current.value = '';
        if (!fileObj || !char) return;
        setImporting(true);
        setImportResult(null);
        try {
            const text = await fileObj.text();
            const data = JSON.parse(text);
            if (!isMemoryPalaceExportFile(data)) {
                setImportResult('[err]这不是 SullyOS·糯米机 记忆宫殿导出文件');
                return;
            }
            const totalNodes = data.characters.reduce((s, c) => s + (c.nodes?.length || 0), 0);
            const hadVectors = data.includeVectors;
            const confirmed = await requestConfirm({
                title: tx('导入 {totalNodes} 条记忆？', { totalNodes }),
                message: (
                    <span className="whitespace-pre-line">
                        {`即将把文件里的 ${totalNodes} 条记忆合并进【${char.name}】的记忆宫殿。\n\n· 不会覆盖现有记忆，是追加合并（重复导入会得到多份副本）。\n${hadVectors ? '· 文件含向量，将一并导入。' : '· 文件不含向量，导入后这些记忆需重建向量才能被语义检索。'}`}
                    </span>
                ),
                confirmText: tx('导入合并'),
                variant: 'warning',
            });
            if (!confirmed) return;

            const result = await importMemoryPalace(data, char.id);
            trackEvent('导入记忆宫殿备份');
            const vecPart = result.vectors > 0 ? `、${result.vectors} 条向量` : '';
            const platePart = result.roomPlateEntries > 0 ? `、${result.roomPlateEntries} 条门牌认知` : '';
            setImportResult(
                `[ok]已导入 ${result.nodes} 条记忆、${result.eventBoxes} 个事件盒、${result.anticipations} 个期盼${vecPart}${platePart}`
                + (hadVectors ? '' : '（无向量，建议到「全局设置」重建向量后再用语义检索）')
            );
            await loadStats();
        } catch (err: any) {
            setImportResult(`[err]导入失败：${err?.message || err}`);
        } finally {
            setImporting(false);
        }
    };

    /** 外部原始文本 → 保真清洗 → 向量宫殿 + 神经链接传统档案双写。 */
    const handleExternalMemoryImport = async () => {
        if (!char || externalImporting) return;
        const text = externalMemoryText.trim();
        if (!text) {
            setExternalImportResult('[err]请先粘贴要搬家的记忆文本');
            return;
        }
        if (externalLengthInfo.overLimit) {
            setExternalImportResult(`[err]${getExternalMemoryOverLimitMessage(externalMemoryText)}`);
            return;
        }
        const emb = memoryPalaceConfig.embedding;
        const llm = resolveMemoryPalaceLlm(memoryPalaceConfig.lightLLM, apiConfig);
        if (!emb?.baseUrl || !emb?.apiKey || !emb?.model) {
            setExternalImportResult('[err]请先在记忆宫殿设置中配置 Embedding API');
            return;
        }
        if (!hasRunnableMemoryPalaceLlm(llm)) {
            setExternalImportResult('[err]请先在设置中配置主 API 或在记忆宫殿设置中配置副 API');
            return;
        }

        const target = { id: char.id, name: char.name };
        setExternalImporting(true);
        setExternalImportResult(null);
        setExternalImportProgress('准备搬家：只整理时间和结构，不压缩内容…');
        try {
            const {
                importExternalMemoryText,
                mergePalaceFragmentsIntoMemories,
            } = await import('../utils/memoryPalace/pipeline');
            const result = await importExternalMemoryText(
                text,
                target.id,
                target.name,
                emb,
                llm,
                userProfile?.name || '',
                stage => setExternalImportProgress(stage),
            );
            if (result.error === 'lock') {
                setExternalImportResult('[err]这个角色已有其它记忆任务正在运行，请稍后再试');
            } else if (result.error === 'no_memories') {
                setExternalImportResult('[warn]没有整理出可导入的记忆，请检查原文或副 API 返回');
            } else if (result.error) {
                setExternalImportResult(`[err]搬家失败：${result.error}`);
            } else {
                // 与全自动总结水位线共用同一个桥接器：把本次真正写入向量库的
                // 同一批节点按日期合并进角色 memories。外部导入没有消息 ID，
                // 因此只双写记忆，不推进 hideBeforeMessageId / 聊天水位线。
                setExternalImportProgress(`正在把同一批记忆同步到【${target.name}】的神经链接档案…`);
                const latestMemories = characters.find(c => c.id === target.id)?.memories || [];
                const mergedMemories = mergePalaceFragmentsIntoMemories(
                    latestMemories,
                    result.archiveFragments,
                );
                updateCharacter(target.id, { memories: mergedMemories });
                setExternalImportResult(
                    `[ok]已放入【${target.name}】：${result.stored} 条向量记忆；同一批内容已同步到神经链接档案`
                    + (result.skipped ? `，${result.skipped} 条重复内容已跳过` : ''),
                );
                setExternalMemoryText('');
                await loadStats();
            }
        } catch (error: any) {
            setExternalImportResult(`[err]搬家失败：${error?.message || error}`);
        } finally {
            setExternalImporting(false);
            setExternalImportProgress('');
        }
    };

    const handleClearMigrated = async () => {
        if (!char) return;
        setDeleting(true);
        try {
            const allNodes = await MemoryNodeDB.getByCharId(char.id);
            const migrated = allNodes.filter(n => n.boxId?.startsWith('migrated_'));
            for (const node of migrated) {
                if (!await deleteMemory(node.id)) break;
            }
            setMigrationResult(`已清除 ${migrated.length} 条迁移数据`);
            loadStats();
        } finally {
            setDeleting(false);
        }
    };

    const toggleSelect = (id: string) => {
        setSelectedIds(prev => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    const renderView = () => {
    // ─── 入口页：选角色（picker）─ view='picker' 或未选择 activeCharacterId 时渲染 ─────
    //     退出按钮在这里才真正关闭 App；其它 view 的"← 返回"只回到这一层

    if (view === 'picker' || (!char && view !== 'globalSettings')) {
        return (
            <div
                style={{
                    paddingLeft: 20, paddingRight: 20, paddingBottom: 28, paddingTop: SAFE_PAD_TOP,
                    maxHeight: '100%', overflowY: 'auto', overflowX: 'hidden',
                    background: 'linear-gradient(180deg, #faf5ff 0%, #f5f3ff 40%, #ffffff 100%)',
                    minHeight: '100%',
                    position: 'relative',
                }}
            >
                {/* 装饰性背景光斑 */}
                <div
                    style={{
                        position: 'absolute', top: -40, right: -40, width: 220, height: 220,
                        borderRadius: '50%',
                        background: 'radial-gradient(circle, rgba(167,139,250,0.22) 0%, rgba(167,139,250,0) 70%)',
                        pointerEvents: 'none',
                    }}
                />
                <div
                    style={{
                        position: 'absolute', top: 160, left: -60, width: 200, height: 200,
                        borderRadius: '50%',
                        background: 'radial-gradient(circle, rgba(236,72,153,0.14) 0%, rgba(236,72,153,0) 70%)',
                        pointerEvents: 'none',
                    }}
                />

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, position: 'relative', zIndex: 1 }}>
                    <BackButton onClick={closeApp} aria-label={t('auto_b49911f8')} className={MP_BACK_CLS} />
                    <div
                        onClick={() => setView('globalSettings')}
                        title={t('auto_8e9c0d18')}
                        style={{
                            position: 'relative',
                            width: 36, height: 36, borderRadius: 12,
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            cursor: 'pointer',
                            background: hasEmbeddingConfig
                                ? 'rgba(255,255,255,0.8)'
                                : 'linear-gradient(135deg, #fef3c7 0%, #fde68a 100%)',
                            border: hasEmbeddingConfig
                                ? '1px solid rgba(124,58,237,0.15)'
                                : '1.5px solid #f59e0b',
                            color: hasEmbeddingConfig ? '#7c3aed' : '#b45309',
                            boxShadow: hasEmbeddingConfig
                                ? '0 2px 6px rgba(124,58,237,0.08)'
                                : '0 0 0 3px rgba(245,158,11,0.15), 0 4px 10px rgba(245,158,11,0.2)',
                            animation: hasEmbeddingConfig ? undefined : 'pulse 2s ease-in-out infinite',
                        }}
                    >
                        <Icon name="settings" size={16} />
                        {!hasEmbeddingConfig && (
                            <span style={{
                                position: 'absolute', top: -3, right: -3,
                                width: 10, height: 10, borderRadius: '50%',
                                background: '#ef4444', border: '2px solid #fff',
                            }} />
                        )}
                    </div>
                </div>

                {/* Embedding 未配置高亮提醒 */}
                {!hasEmbeddingConfig && (
                    <div
                        onClick={() => setView('globalSettings')}
                        style={{
                            position: 'relative', zIndex: 1,
                            marginBottom: 20, padding: '12px 14px', borderRadius: 16,
                            background: 'linear-gradient(135deg, #fef3c7 0%, #fde68a 100%)',
                            border: '1.5px solid #f59e0b',
                            cursor: 'pointer',
                            display: 'flex', alignItems: 'center', gap: 10,
                            boxShadow: '0 4px 14px rgba(245,158,11,0.2)',
                        }}
                    >
                        <span style={{
                            width: 32, height: 32, borderRadius: 10,
                            background: 'rgba(245,158,11,0.2)',
                            color: '#b45309',
                            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                            flexShrink: 0,
                        }}>
                            <Icon name="warning" size={16} />
                        </span>
                        <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontSize: 12, fontWeight: 700, color: '#78350f' }}>{t('auto_edeaca67')}</div>
                            <div style={{ fontSize: 10, color: '#92400e', marginTop: 2 }}>{t('auto_0ef3cfad')}</div>
                        </div>
                        <span style={{ color: '#b45309', flexShrink: 0 }}>
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round"><path d="M9 18l6-6-6-6" /></svg>
                        </span>
                    </div>
                )}

                {/* Hero 标题区 */}
                <div style={{ textAlign: 'center', marginBottom: 28, position: 'relative', zIndex: 1 }}>
                    <div
                        style={{
                            fontSize: 10, fontWeight: 700, letterSpacing: '0.42em',
                            color: '#a78bfa', marginBottom: 10, textTransform: 'uppercase',
                        }}
                    >
                        Memory Palace
                    </div>
                    <div
                        style={{
                            fontSize: 28, fontWeight: 800, color: '#1f1147',
                            letterSpacing: '-0.01em',
                            background: 'linear-gradient(135deg, #4c1d95 0%, #7c3aed 50%, #db2777 100%)',
                            WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
                            backgroundClip: 'text',
                            marginBottom: 6,
                        }}
                    >{t('auto_9c56897b')}</div>
                    <div style={{ fontSize: 12, color: '#8b5cf6', opacity: 0.8, letterSpacing: '0.04em' }}>{t('auto_c3cfcf32')}</div>
                </div>

                {/* 分组筛选（没建分组时不渲染） */}
                <CharacterGroupFilterBar characters={characters} groups={characterGroups}
                    value={selectGroupId} onChange={setSelectGroupId}
                    className="mb-4 relative z-[1]" />
                {characters.length === 0 ? (
                    <div
                        style={{
                            textAlign: 'center', color: '#9ca3af', fontSize: 13, marginTop: 40,
                            padding: 32, borderRadius: 24, background: 'rgba(255,255,255,0.6)',
                            border: '1px dashed #ddd6fe',
                            position: 'relative', zIndex: 1,
                        }}
                    >{t('auto_0d698f2e')}</div>
                ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 14, position: 'relative', zIndex: 1 }}>
                        {filterCharactersByGroup(characters, characterGroups, selectGroupId).map(c => {
                            const isActive = c.id === activeCharacterId;
                            const palaceOn = !!(c as any).memoryPalaceEnabled;
                            const autoOn = !!(c as any).autoArchiveEnabled;
                            const syncing = autoArchiveSyncingId === c.id;

                            return (
                                <div
                                    key={c.id}
                                    style={{
                                        position: 'relative',
                                        borderRadius: 22,
                                        padding: 2,
                                        background: palaceOn
                                            ? 'linear-gradient(135deg, #a78bfa 0%, #ec4899 100%)'
                                            : 'linear-gradient(135deg, #e5e7eb 0%, #f3f4f6 100%)',
                                        boxShadow: palaceOn
                                            ? '0 10px 30px -8px rgba(167,139,250,0.35), 0 4px 12px rgba(236,72,153,0.12)'
                                            : '0 4px 14px rgba(15,23,42,0.05)',
                                        transition: 'all 0.3s ease',
                                    }}
                                >
                                    <div
                                        style={{
                                            borderRadius: 20,
                                            background: isActive
                                                ? 'linear-gradient(180deg, #ffffff 0%, #faf5ff 100%)'
                                                : '#ffffff',
                                            padding: 16,
                                            display: 'flex', flexDirection: 'column', gap: 12,
                                        }}
                                    >
                                        {/* 顶部：头像 + 姓名 + 进入按钮 */}
                                        <div
                                            style={{ display: 'flex', alignItems: 'center', gap: 14, cursor: 'pointer' }}
                                            onClick={() => handleSwitchChar(c.id)}
                                        >
                                            <div
                                                style={{
                                                    position: 'relative',
                                                    width: 56, height: 56, borderRadius: 18, overflow: 'hidden',
                                                    flexShrink: 0,
                                                    boxShadow: palaceOn
                                                        ? '0 0 0 2px #fff, 0 0 0 4px rgba(167,139,250,0.5), 0 6px 16px rgba(167,139,250,0.25)'
                                                        : '0 2px 8px rgba(15,23,42,0.08)',
                                                    background: '#f3f4f6',
                                                }}
                                            >
                                                <TokenImg value={c.avatar} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                                {palaceOn && (
                                                    <div
                                                        style={{
                                                            position: 'absolute', bottom: 2, right: 2,
                                                            width: 12, height: 12, borderRadius: '50%',
                                                            background: 'linear-gradient(135deg, #a78bfa, #ec4899)',
                                                            border: '2px solid #fff',
                                                            boxShadow: '0 0 6px rgba(167,139,250,0.6)',
                                                        }}
                                                    />
                                                )}
                                            </div>

                                            <div style={{ flex: 1, minWidth: 0 }}>
                                                <div
                                                    style={{
                                                        fontSize: 16, fontWeight: 700, color: '#1f1147',
                                                        letterSpacing: '-0.01em', marginBottom: 3,
                                                        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                                                    }}
                                                >
                                                    {c.name}
                                                </div>
                                                <div
                                                    style={{
                                                        fontSize: 10, fontWeight: 600, letterSpacing: '0.12em',
                                                        textTransform: 'uppercase',
                                                        color: palaceOn ? '#7c3aed' : '#9ca3af',
                                                    }}
                                                >
                                                    {palaceOn ? (syncing ? t('auto_04816ddc') : t('auto_f2afde89')) : t('auto_8bb38ef0')}
                                                </div>
                                            </div>

                                            {palaceOn && (
                                                <div
                                                    style={{
                                                        width: 34, height: 34, borderRadius: 12,
                                                        background: 'linear-gradient(135deg, #a78bfa 0%, #7c3aed 100%)',
                                                        color: '#fff',
                                                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                                                        boxShadow: '0 4px 10px rgba(124,58,237,0.3)',
                                                    }}
                                                >
                                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 5l7 7-7 7" /></svg>
                                                </div>
                                            )}
                                        </div>

                                        {/* 分隔线 */}
                                        <div style={{ height: 1, background: 'linear-gradient(90deg, transparent, #ede9fe, transparent)' }} />

                                        {/* 开关区 */}
                                        <div data-guide={c.id === GUIDE_SULLY_ID ? 'sully-memory' : undefined} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                                            {/* 记忆宫殿开关 */}
                                            <div
                                                style={{
                                                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                                                    padding: '6px 4px',
                                                }}
                                            >
                                                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 }}>
                                                    <div
                                                        style={{
                                                            width: 30, height: 30, borderRadius: 10,
                                                            background: palaceOn
                                                                ? 'linear-gradient(135deg, rgba(167,139,250,0.2), rgba(236,72,153,0.15))'
                                                                : '#f3f4f6',
                                                            color: palaceOn ? '#7c3aed' : '#9ca3af',
                                                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                                                            flexShrink: 0,
                                                        }}
                                                    >
                                                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                                                            <path d="M12 2a9 9 0 0 0-9 9c0 3 1.5 5.5 4 7v3h10v-3c2.5-1.5 4-4 4-7a9 9 0 0 0-9-9Z" />
                                                            <path d="M9 22v-4M15 22v-4M12 12v6M9 15h6" />
                                                        </svg>
                                                    </div>
                                                    <div style={{ minWidth: 0, flex: 1 }}>
                                                        <div style={{ fontSize: 13, fontWeight: 700, color: '#1f1147' }}>{t('auto_9c56897b')}</div>
                                                        <div
                                                            style={{
                                                                fontSize: 10, color: '#9ca3af', marginTop: 1,
                                                                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                                                            }}
                                                        >{t('auto_79754ead')}</div>
                                                    </div>
                                                </div>
                                                <label
                                                    style={{
                                                        position: 'relative', display: 'inline-block',
                                                        width: 42, height: 24, cursor: 'pointer', flexShrink: 0,
                                                    }}
                                                    onClick={e => e.stopPropagation()}
                                                >
                                                    <input
                                                        type="checkbox"
                                                        checked={palaceOn}
                                                        onChange={e => handleTogglePalaceFromPicker(c.id, e.target.checked)}
                                                        style={{ opacity: 0, width: 0, height: 0 }}
                                                    />
                                                    <span
                                                        style={{
                                                            position: 'absolute', inset: 0, borderRadius: 24,
                                                            background: palaceOn
                                                                ? 'linear-gradient(135deg, #a78bfa, #7c3aed)'
                                                                : '#e5e7eb',
                                                            transition: 'background 0.25s',
                                                            boxShadow: palaceOn
                                                                ? 'inset 0 1px 2px rgba(0,0,0,0.1), 0 2px 6px rgba(124,58,237,0.3)'
                                                                : 'inset 0 1px 2px rgba(0,0,0,0.05)',
                                                        }}
                                                    />
                                                    <span
                                                        style={{
                                                            position: 'absolute', top: 2, left: palaceOn ? 20 : 2,
                                                            width: 20, height: 20, borderRadius: '50%',
                                                            background: '#fff',
                                                            transition: 'left 0.25s',
                                                            boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
                                                        }}
                                                    />
                                                </label>
                                            </div>

                                            {/* 全自动记忆开关（依赖 palace） */}
                                            <div
                                                style={{
                                                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                                                    padding: '6px 4px',
                                                    opacity: palaceOn ? 1 : 0.4,
                                                    pointerEvents: palaceOn ? 'auto' : 'none',
                                                    transition: 'opacity 0.25s',
                                                }}
                                            >
                                                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 }}>
                                                    <div
                                                        style={{
                                                            width: 30, height: 30, borderRadius: 10,
                                                            background: autoOn && palaceOn
                                                                ? 'linear-gradient(135deg, rgba(236,72,153,0.2), rgba(251,146,60,0.15))'
                                                                : '#f3f4f6',
                                                            color: autoOn && palaceOn ? '#db2777' : '#9ca3af',
                                                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                                                            flexShrink: 0,
                                                        }}
                                                    >
                                                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                                                            <path d="M21 12a9 9 0 1 1-6.2-8.55" />
                                                            <path d="M21 4v5h-5" />
                                                            <path d="M12 7v5l3 2" />
                                                        </svg>
                                                    </div>
                                                    <div style={{ minWidth: 0, flex: 1 }}>
                                                        <div style={{ fontSize: 13, fontWeight: 700, color: '#1f1147' }}>{t('auto_60005bfa')}</div>
                                                        <div
                                                            style={{
                                                                fontSize: 10, color: '#9ca3af', marginTop: 1,
                                                                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                                                            }}
                                                        >
                                                            {syncing
                                                                ? autoArchiveSyncProgress || t('auto_ce40da5b')
                                                                : t('auto_f8fd592f')}
                                                        </div>
                                                    </div>
                                                </div>
                                                <label
                                                    style={{
                                                        position: 'relative', display: 'inline-block',
                                                        width: 42, height: 24, cursor: syncing ? 'wait' : 'pointer', flexShrink: 0,
                                                    }}
                                                    onClick={e => e.stopPropagation()}
                                                >
                                                    <input
                                                        type="checkbox"
                                                        checked={autoOn}
                                                        disabled={syncing || !palaceOn}
                                                        onChange={e => handleToggleAutoArchiveFromPicker(c.id, e.target.checked)}
                                                        style={{ opacity: 0, width: 0, height: 0 }}
                                                    />
                                                    <span
                                                        style={{
                                                            position: 'absolute', inset: 0, borderRadius: 24,
                                                            background: autoOn
                                                                ? 'linear-gradient(135deg, #f472b6, #db2777)'
                                                                : '#e5e7eb',
                                                            transition: 'background 0.25s',
                                                            boxShadow: autoOn
                                                                ? 'inset 0 1px 2px rgba(0,0,0,0.1), 0 2px 6px rgba(219,39,119,0.3)'
                                                                : 'inset 0 1px 2px rgba(0,0,0,0.05)',
                                                            opacity: syncing ? 0.6 : 1,
                                                        }}
                                                    />
                                                    <span
                                                        style={{
                                                            position: 'absolute', top: 2, left: autoOn ? 20 : 2,
                                                            width: 20, height: 20, borderRadius: '50%',
                                                            background: '#fff',
                                                            transition: 'left 0.25s',
                                                            boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
                                                        }}
                                                    />
                                                </label>
                                            </div>

                                            {palaceOn && autoOn && (
                                                <MemoryWaterlineEditor
                                                    character={c}
                                                    expanded={waterlineEditorCharId === c.id}
                                                    disabled={syncing}
                                                    onToggle={() => setWaterlineEditorCharId(current => current === c.id ? null : c.id)}
                                                    onPresetChange={preset => handleWaterlinePresetChange(c, preset)}
                                                    onSaveCustom={(hotZoneSize, bufferThreshold) => handleSaveCustomWaterline(
                                                        c,
                                                        hotZoneSize,
                                                        bufferThreshold,
                                                    )}
                                                />
                                            )}
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}

                {/* 全自动记忆追平确认弹窗（替代原生 confirm） */}
                {autoArchiveConfirm && (
                    <div
                        style={{
                            position: 'fixed', inset: 0, zIndex: 200,
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            padding: 24,
                            background: 'rgba(31,17,71,0.45)',
                            backdropFilter: 'blur(8px)',
                            WebkitBackdropFilter: 'blur(8px)',
                            animation: 'fade-in 0.2s ease-out',
                        }}
                        onClick={() => {
                            setAutoArchiveConfirm(null);
                            addToast(t('auto_996448da'), 'info');
                        }}
                    >
                        <div
                            onClick={e => e.stopPropagation()}
                            style={{
                                width: '100%', maxWidth: 360,
                                borderRadius: 28, overflow: 'hidden',
                                background: 'linear-gradient(180deg, #ffffff 0%, #faf5ff 100%)',
                                boxShadow: '0 25px 60px -15px rgba(124,58,237,0.4), 0 10px 30px rgba(0,0,0,0.15)',
                                border: '1px solid rgba(167,139,250,0.25)',
                            }}
                        >
                            {/* Hero 头部 */}
                            <div
                                style={{
                                    padding: '26px 24px 20px',
                                    background: 'linear-gradient(135deg, rgba(167,139,250,0.12) 0%, rgba(236,72,153,0.08) 100%)',
                                    textAlign: 'center',
                                    position: 'relative',
                                }}
                            >
                                <div
                                    style={{
                                        width: 54, height: 54, borderRadius: 18,
                                        margin: '0 auto 12px',
                                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                                        background: 'linear-gradient(135deg, #a78bfa 0%, #7c3aed 100%)',
                                        color: '#fff',
                                        boxShadow: '0 8px 20px rgba(124,58,237,0.35)',
                                    }}
                                >
                                    <Icon name="sync" size={26} />
                                </div>
                                <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.32em', color: '#a78bfa', textTransform: 'uppercase', marginBottom: 6 }}>
                                    Auto Memory
                                </div>
                                <div style={{ fontSize: 17, fontWeight: 800, color: '#1f1147', letterSpacing: '-0.01em' }}>{t('auto_dde29c7b')}</div>
                                <div style={{ fontSize: 12, color: '#7c3aed', marginTop: 4, opacity: 0.85 }}>{tx('{charName} · 历史消息追平', { charName: autoArchiveConfirm.charName })}</div>
                            </div>

                            {/* 数据卡片 */}
                            <div style={{ padding: '18px 24px 4px' }}>
                                <div
                                    style={{
                                        display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10,
                                        marginBottom: 14,
                                    }}
                                >
                                    <div
                                        style={{
                                            padding: '12px 14px', borderRadius: 16,
                                            background: 'rgba(167,139,250,0.08)',
                                            border: '1px solid rgba(167,139,250,0.2)',
                                        }}
                                    >
                                        <div style={{ fontSize: 9, fontWeight: 700, color: '#a78bfa', letterSpacing: '0.16em', textTransform: 'uppercase' }}>{t('auto_16f4087b')}</div>
                                        <div style={{ fontSize: 22, fontWeight: 800, color: '#4c1d95', marginTop: 4, fontFamily: `'Space Grotesk', sans-serif`, lineHeight: 1 }}>
                                            {autoArchiveConfirm.unprocessedCount}
                                        </div>
                                        <div style={{ fontSize: 10, color: '#8b5cf6', marginTop: 2 }}>{t('auto_16adcd7a')}</div>
                                    </div>
                                    <div
                                        style={{
                                            padding: '12px 14px', borderRadius: 16,
                                            background: 'rgba(236,72,153,0.08)',
                                            border: '1px solid rgba(236,72,153,0.2)',
                                        }}
                                    >
                                        <div style={{ fontSize: 9, fontWeight: 700, color: '#ec4899', letterSpacing: '0.16em', textTransform: 'uppercase' }}>{t('auto_4852ab18')}</div>
                                        <div style={{ fontSize: 22, fontWeight: 800, color: '#9d174d', marginTop: 4, fontFamily: `'Space Grotesk', sans-serif`, lineHeight: 1 }}>
                                            ~{autoArchiveConfirm.minutes}
                                            <span style={{ fontSize: 13, fontWeight: 700, marginLeft: 2 }}>{t('auto_28bf227b')}</span>
                                        </div>
                                        <div style={{ fontSize: 10, color: '#db2777', marginTop: 2 }}>{t('auto_48037839')}</div>
                                    </div>
                                </div>

                                {/* 说明 */}
                                <div style={{ fontSize: 11, color: '#64748b', lineHeight: 1.7, padding: '4px 2px' }}>{t('auto_e241be41')}</div>
                            </div>

                            {/* 操作按钮 */}
                            <div
                                style={{
                                    padding: '14px 24px 22px',
                                    display: 'flex', flexDirection: 'column', gap: 8,
                                }}
                            >
                                <button
                                    onClick={() => {
                                        const conf = autoArchiveConfirm;
                                        setAutoArchiveConfirm(null);
                                        runAutoArchiveCatchUp({
                                            charId: conf.charId,
                                            charName: conf.charName,
                                            unprocessedCount: conf.unprocessedCount,
                                            mpEmb: conf.mpEmb,
                                            mpLLM: conf.mpLLM,
                                        });
                                    }}
                                    style={{
                                        padding: '13px 0', borderRadius: 16,
                                        border: 'none', cursor: 'pointer',
                                        background: 'linear-gradient(135deg, #a78bfa 0%, #7c3aed 100%)',
                                        color: '#fff', fontSize: 14, fontWeight: 700,
                                        letterSpacing: '0.02em',
                                        boxShadow: '0 6px 16px rgba(124,58,237,0.35)',
                                        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                                    }}
                                >
                                    <Icon name="bolt" size={14} />{t('auto_af92f0ba')}</button>
                                <button
                                    onClick={() => {
                                        setAutoArchiveConfirm(null);
                                        addToast(t('auto_996448da'), 'info');
                                    }}
                                    style={{
                                        padding: '11px 0', borderRadius: 16,
                                        border: '1px solid rgba(124,58,237,0.2)',
                                        cursor: 'pointer',
                                        background: 'transparent',
                                        color: '#7c3aed', fontSize: 13, fontWeight: 600,
                                    }}
                                >{t('auto_a8cf263e')}</button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        );
    }

    // The pixel home keeps its existing per-character IndexedDB records. Opening
    // it does not require enabling memory extraction or changing the active owner.
    if (view === 'pixelHome' && char) {
        return <React.Suspense fallback={<div role="status" className="h-full grid place-items-center bg-slate-900 text-slate-200" data-statusbar-tone="light">{t('auto_7d83826a')}</div>}>
            <PixelHomeView key={char.id} charId={char.id} charName={char.name} charAvatar={char.avatar} userName={userProfile?.name || '用户'} onBack={()=>setView('palace')} navigation={<CharacterHomePages pixel onChange={setView}/>} />
        </React.Suspense>;
    }

    // ─── 未启用记忆宫殿 ─────────────────────────────────
    // 走到这里时只有全局配置页可能没有 char（上面的 picker 分支兜住了其它 view），
    // 下面各个角色视图都带上 char 判断，免得从选人页直接进全局配置时读空角色崩掉

    if (char && !char.memoryPalaceEnabled && view !== 'globalSettings') {
        return (
            <div style={{ paddingLeft: 16, paddingRight: 16, paddingBottom: 16, paddingTop: SAFE_PAD_TOP, maxHeight: '100%', overflowY: 'auto' }}>
                <div style={{ marginBottom: 8 }}>
                    <BackButton onClick={() => setView('picker')} aria-label={t('auto_3bc8523b')} className={MP_BACK_CLS} />
                </div>
                <CharacterHomePages onChange={setView} />
                <div style={{ textAlign: 'center', color: '#9ca3af' }}>
                    <div style={{ marginBottom: 16, color: '#c4b5fd', display: 'inline-flex' }}>
                        <Icon name="palace" size={56} />
                    </div>
                    <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 8 }}>{t('auto_9c56897b')}</div>
                    <div style={{ fontSize: 13, marginBottom: 20 }}>{tx('{name} 尚未开启记忆宫殿功能', { name: char.name })}</div>
                    <div style={{ fontSize: 12, color: '#6b7280', marginBottom: 20 }}>{t('auto_06c61930')}</div>
                </div>
                {/* 切换到其他角色 */}
                <div style={{ fontSize: 12, fontWeight: 600, color: '#6b7280', marginBottom: 8 }}>{t('auto_559d3394')}</div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    {characters.filter(c => c.id !== char.id).map(c => (
                        <div
                            key={c.id}
                            onClick={() => handleSwitchChar(c.id)}
                            style={{
                                display: 'flex', alignItems: 'center', gap: 8,
                                padding: 10, borderRadius: 12, cursor: 'pointer',
                                border: '1px solid #e5e7eb', backgroundColor: '#fafafa',
                            }}
                        >
                            <TokenImg value={c.avatar} alt="" style={{ width: 28, height: 28, borderRadius: 8, objectFit: 'cover' }} />
                            <div>
                                <div style={{ fontSize: 12, fontWeight: 600 }}>{c.name}</div>
                                <div style={{ fontSize: 10, color: '#7c3aed', display: 'inline-flex' }}>
                                    {(c as any).memoryPalaceEnabled ? <Icon name="palace" size={12} /> : null}
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    // ─── 性格检测弹窗（检测中 / 等待确认） ──────────────

    const STYLE_LABELS: Record<string, string> = {
        emotional: '情感型', narrative: '叙事型', imagery: '意象型', analytical: '分析型',
    };
    const STYLE_DESCS: Record<string, string> = {
        emotional: '思维以情绪为主导，联想时优先走情感链路',
        narrative: '思维以时间线为主导，喜欢回顾经历和讲故事',
        imagery: '思维以隐喻和画面为主导，喜欢用比喻理解世界',
        analytical: '思维以逻辑因果为主导，喜欢分析和推理',
    };
    const RUM_LABELS = (v: number) =>
        v <= 0.2 ? '洒脱，很少纠结过去' :
        v <= 0.5 ? '偶尔会想起旧事' :
        v <= 0.8 ? '敏感，容易纠结旧事' : '执念很深，难以释怀';

    if (char && detectingPersonality && view !== 'globalSettings') {
        return (
            <div style={{ paddingLeft: 32, paddingRight: 32, paddingBottom: 32, paddingTop: SAFE_PAD_TOP, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: 300 }}>
                <div style={{ marginBottom: 16, color: '#7c3aed', animation: 'pulse 2s ease-in-out infinite', display: 'inline-flex' }}>
                    <Icon name="crystal" size={40} />
                </div>
                <div style={{ fontSize: 15, fontWeight: 700, color: '#4b5563', marginBottom: 8 }}>{tx('正在分析 {name} 的性格特征…', { name: char.name })}</div>
                <div style={{ fontSize: 12, color: '#9ca3af', textAlign: 'center', lineHeight: 1.6 }}>{t('auto_f9fded09')}<br />{t('auto_0a339a17')}</div>
            </div>
        );
    }

    if (char && pendingPersonality && view !== 'globalSettings') {
        return (
            <div style={{ paddingLeft: 24, paddingRight: 24, paddingBottom: 24, paddingTop: SAFE_PAD_TOP, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: 300 }}>
                <div style={{ marginBottom: 12, color: '#7c3aed', display: 'inline-flex' }}>
                    <Icon name="mask" size={40} />
                </div>
                <div style={{ fontSize: 16, fontWeight: 700, color: '#1f2937', marginBottom: 16 }}>{tx('{name} 的性格分析结果', { name: char.name })}</div>

                <div style={{
                    width: '100%', maxWidth: 320, borderRadius: 16, overflow: 'hidden',
                    border: '1px solid #e5e7eb', background: 'white',
                }}>
                    {/* 认知风格 */}
                    <div style={{ padding: '16px 20px', borderBottom: '1px solid #f3f4f6' }}>
                        <div style={{ fontSize: 11, color: '#9ca3af', marginBottom: 4 }}>{t('auto_4584945a')}</div>
                        <div style={{ fontSize: 18, fontWeight: 700, color: '#7c3aed' }}>
                            {STYLE_LABELS[pendingPersonality.style] || pendingPersonality.style}
                        </div>
                        <div style={{ fontSize: 12, color: '#6b7280', marginTop: 4 }}>
                            {STYLE_DESCS[pendingPersonality.style] || ''}
                        </div>
                    </div>
                    {/* 反刍倾向 */}
                    <div style={{ padding: '16px 20px', borderBottom: '1px solid #f3f4f6' }}>
                        <div style={{ fontSize: 11, color: '#9ca3af', marginBottom: 4 }}>{t('auto_3aee2219')}</div>
                        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                            <span style={{ fontSize: 18, fontWeight: 700, color: '#7c3aed' }}>
                                {pendingPersonality.ruminationTendency.toFixed(1)}
                            </span>
                            <span style={{ fontSize: 12, color: '#6b7280' }}>
                                {RUM_LABELS(pendingPersonality.ruminationTendency)}
                            </span>
                        </div>
                    </div>
                    {/* 理由 */}
                    {pendingPersonality.reasoning && (
                        <div style={{ padding: '12px 20px', background: '#faf5ff' }}>
                            <div style={{ fontSize: 12, color: '#7c3aed', fontStyle: 'italic', lineHeight: 1.5 }}>
                                "{pendingPersonality.reasoning}"
                            </div>
                        </div>
                    )}
                </div>

                <div style={{ display: 'flex', gap: 10, marginTop: 20, width: '100%', maxWidth: 320 }}>
                    <button
                        onClick={() => {
                            // 防御：只把结果应用到产生它的角色
                            if (pendingPersonalityCharId && pendingPersonalityCharId !== char.id) {
                                setPendingPersonality(null);
                                setPendingPersonalityCharId(null);
                                return;
                            }
                            updateCharacter(char.id, {
                                personalityStyle: pendingPersonality.style,
                                ruminationTendency: pendingPersonality.ruminationTendency,
                            } as any);
                            // 标记已定过人格，之后永不自动重测
                            try { localStorage.setItem(`mp_personality_tried_${char.id}`, '1'); } catch {}
                            setPendingPersonality(null);
                            setPendingPersonalityCharId(null);
                        }}
                        style={{
                            flex: 1, padding: '12px 0', borderRadius: 12, border: 'none',
                            fontSize: 14, fontWeight: 700, color: 'white', background: '#7c3aed',
                            cursor: 'pointer',
                        }}
                    >{t('confirm')}</button>
                    <button
                        onClick={() => {
                            // 防御：只把跳过写到产生结果的角色
                            if (pendingPersonalityCharId && pendingPersonalityCharId !== char.id) {
                                setPendingPersonality(null);
                                setPendingPersonalityCharId(null);
                                return;
                            }
                            // 用默认值，让用户后续在认知参数里改
                            updateCharacter(char.id, {
                                personalityStyle: 'emotional',
                                ruminationTendency: 0.3,
                            } as any);
                            try { localStorage.setItem(`mp_personality_tried_${char.id}`, '1'); } catch {}
                            setPendingPersonality(null);
                            setPendingPersonalityCharId(null);
                        }}
                        style={{
                            padding: '12px 16px', borderRadius: 12, border: '1px solid #e5e7eb',
                            fontSize: 13, fontWeight: 600, color: '#6b7280', background: 'white',
                            cursor: 'pointer',
                        }}
                    >{t('auto_31a98593')}</button>
                </div>

                <div style={{ fontSize: 10, color: '#c4c4c4', marginTop: 12, textAlign: 'center' }}>{t('auto_ee66e973')}</div>
            </div>
        );
    }

    // ─── 设置视图（Embedding 配置） ──────────────────────

    if (view === 'settings' || view === 'globalSettings') {
        const isGlobal = view === 'globalSettings';
        const guideSetup = isGlobal && guideStep === 1;
        const backTarget: 'palace' | 'picker' = isGlobal ? 'picker' : 'palace';
        const backLabel = isGlobal ? '返回选择角色' : '返回宫殿';
        return (
            <div data-guide={guideSetup ? 'memory-apis' : undefined} style={{ paddingLeft: 16, paddingRight: 16, paddingBottom: 16, paddingTop: guideSetup ? 16 : SAFE_PAD_TOP, maxHeight: '100%', overflowY: 'auto' }}>
                {!guideSetup && <>
                <div style={{ marginBottom: 8 }}>
                    <BackButton onClick={() => setView(backTarget)} aria-label={backLabel} className={MP_BACK_CLS} />
                </div>

                <div style={{ textAlign: 'center', marginBottom: 20 }}>
                    <div style={{ marginBottom: 6, color: '#7c3aed', display: 'inline-flex' }}>
                        <Icon name="settings" size={28} />
                    </div>
                    <div style={{ fontSize: 16, fontWeight: 700 }}>
                        {isGlobal ? t('auto_747f9fe3') : `${char?.name ?? ''} 的记忆设置`}
                    </div>
                    <div style={{ fontSize: 12, color: '#9ca3af', marginTop: 4 }}>
                        {isGlobal ? t('auto_26200162') : t('auto_e81bef10')}
                    </div>
                </div>

                </>}
                {/* 费用警告 */}
                {isGlobal && (<>

                {!guideSetup && <div style={{ padding: 16, marginBottom: 16, borderRadius: 12, background: '#f5f3ff' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 600 }}>
                        <Switch size="sm" checked={memoryPalaceConfig.relativeTimeAnnotations === true}
                            onChange={next => updateMemoryPalaceConfig({ relativeTimeAnnotations: next })} />{t('auto_cb6d9a75')}</label>
                    <p style={{ fontSize: 12, lineHeight: 1.7, margin: '8px 0 0', color: '#6b7280' }}>{t('auto_a743992b')}</p>
                </div>}

                {!guideSetup && <div style={{
                    padding: 14, borderRadius: 14, marginBottom: 16,
                    background: '#fef2f2', border: '2px solid #fca5a5',
                    fontSize: 12, color: '#991b1b', lineHeight: 1.7,
                }}>
                    <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Icon name="warning" size={14} />
                        <span>{t('auto_08d98d30')}</span>
                    </div>{t('auto_2adb10ef')}<br/>
                    <b>{t('auto_c1676fd5')}</b>{t('auto_2607501f')}<br/>
                    <span style={{ fontSize: 11, color: '#b91c1c' }}>{t('auto_8f5d7b9e')}</span>
                </div>}

                {/* 副 API 配置 */}
                <div style={{ background: '#f0fdf4', borderRadius: 16, padding: 16, border: '1px solid #bbf7d0', marginBottom: 16 }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: '#166534', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Icon name="robot" size={14} />
                        <span>{t('auto_91e553c8')}</span>
                    </div>
                    <MainApiMemoryChoice />
                    <ApiSlotEditor
                        slotName="记忆副API"
                        value={isBlankApiSlot(memoryPalaceConfig.lightLLM) ? undefined : memoryPalaceConfig.lightLLM}
                        onCommit={(next) => updateMemoryPalaceConfig({ lightLLM: next ?? { baseUrl: '', apiKey: '', model: '' } })}
                        followButtonLabel={tx('清空并回退主 API')}
                        globalScopeNotice={tx('全局共用 · 所有角色的记忆整理共用此配置')}
                        helperText={t('auto_4bdaf63c')}
                        meta={{ appId: 'memory_palace', appName: '记忆宫殿' }}
                    />
                </div>

                {/* Embedding API */}
                <div data-guide="embedding" style={{ background: '#f8f7ff', borderRadius: 16, padding: 16, border: '1px solid #e9e5ff' }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: '#7c3aed', marginBottom: 12, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                            <Icon name="link" size={14} />
                            <span>{t('auto_ebf30b7e')}</span>
                        </span>
                        <span style={{ fontSize: 10, fontWeight: 600, color: '#8b5cf6' }}>{t('auto_48eafb29')}</span>
                    </div>
                    <div style={{ fontSize: 11, color: '#6b7280', marginBottom: 16, lineHeight: 1.6 }}>{t('auto_8668bd90')}<br/>
                        <span style={{ color: '#a16207', fontWeight: 600 }}>{t('auto_d932211b')}{' '}<code>/embeddings</code>{' '}{t('auto_f5140aa6')}<b>{t('auto_dcd4057b')}</b>{t('auto_3bd2261a')}</span>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                        <div>
                            <label className={labelClass}>BASE URL</label>
                            <ApiInput
                                type="text"
                                value={embUrl}
                                onChange={e => {
                                    const nextUrl = e.target.value;
                                    setEmbUrl(nextUrl);
                                    scheduleEmbeddingSave({ url: nextUrl, key: embKey, model: embModel, dimensions: embDimensions });
                                }}
                                onBlur={() => {
                                    const cleanUrl = normalizeApiBaseUrl(embUrl);
                                    if (cleanUrl !== embUrl) setEmbUrl(cleanUrl);
                                    scheduleEmbeddingSave({ url: cleanUrl, key: embKey, model: embModel, dimensions: embDimensions }, true);
                                }}
                                placeholder="https://api.siliconflow.cn/v1"
                                className={inputClass}
                            />
                        </div>

                        <div>
                            <label className={labelClass}>API KEY</label>
                            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                                <ApiSecretInput
                                    value={embKey}
                                    onApply={next => {
                                        const nextKey = normalizeApiCredential(next);
                                        setEmbKey(nextKey);
                                        scheduleEmbeddingSave({ url: embUrl, key: nextKey, model: embModel, dimensions: embDimensions }, true);
                                    }}
                                    placeholder="sk-..."
                                    className={inputClass}
                                    style={{ flex: 1 }}
                                />
                                <button type="button" onClick={() => window.open('https://cloud.siliconflow.cn/account/ak', '_blank')} style={{
                                    padding: '8px 12px', borderRadius: 10, fontSize: 11, fontWeight: 600,
                                    border: '1px solid #e9e5ff', background: 'white', color: '#7c3aed',
                                    cursor: 'pointer', whiteSpace: 'nowrap', flexShrink: 0,
                                }}>{t('auto_cc9e22c6')}</button>
                            </div>
                        </div>

                        <div>
                            <label className={labelClass}>{t('auto_b8825d67')}</label>

                            {/* 红框警告：已有记忆时提醒不要随意换模型 */}
                            {memoryPalaceConfig.embedding.model && totalCount > 0 && (
                                <div style={{
                                    margin: '0 0 10px 0', padding: '10px 14px', borderRadius: 12,
                                    border: '1.5px solid #fca5a5', background: '#fef2f2',
                                    fontSize: 11, color: '#991b1b', lineHeight: 1.7,
                                }}>
                                    <span style={{ fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 4, marginRight: 4 }}>
                                        <Icon name="warning" size={12} />
                                        <span>{t('auto_cba6f925')}</span>
                                    </span>{t('auto_5e50cd83')}{' '}<b>{totalCount}</b>{' '}{t('auto_d632cf4f')}{' '}<b>{memoryPalaceConfig.embedding.model.split('/').pop()}</b>{' '}{t('auto_387c9b55')}<b>{t('auto_c780c5da')}</b>{t('auto_6a29b1f6')}</div>
                            )}

                            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 8 }}>
                                {[
                                    { model: 'BAAI/bge-m3', dim: 1024, tag: '推荐', desc: tx('多语言顶级模型，免费'), color: '#7c3aed' },
                                    { model: 'Pro/BAAI/bge-m3', dim: 1024, tag: '最强', desc: tx('加速推理版，¥0.7/百万token'), color: '#f59e0b' },
                                ].map(opt => {
                                    const isActive = embModel === opt.model && embDimensions === opt.dim;
                                    return (
                                        <button type="button" key={opt.model} onClick={() => {
                                            const nextUrl = normalizeApiBaseUrl(embUrl) || 'https://api.siliconflow.cn/v1';
                                            setEmbModel(opt.model);
                                            setEmbDimensions(opt.dim);
                                            if (!normalizeApiBaseUrl(embUrl)) setEmbUrl(nextUrl);
                                            scheduleEmbeddingSave({ url: nextUrl, key: embKey, model: opt.model, dimensions: opt.dim }, true);
                                        }} style={{
                                            display: 'flex', alignItems: 'center', gap: 8,
                                            padding: '10px 14px', borderRadius: 12, fontSize: 12,
                                            border: isActive ? `2px solid ${opt.color}` : '1px solid #e5e7eb',
                                            background: isActive ? `${opt.color}11` : 'white',
                                            cursor: 'pointer', textAlign: 'left', width: '100%',
                                            transition: 'all 0.15s',
                                        }}>
                                            <span style={{ fontWeight: 700, fontSize: 11, color: opt.color, whiteSpace: 'nowrap' }}>{opt.tag}</span>
                                            <span style={{ flex: 1 }}>
                                                <span style={{ fontWeight: 600, fontSize: 12, color: '#1f2937' }}>{opt.model.split('/').pop()}</span>
                                                <span style={{ fontSize: 10, color: '#9ca3af', marginLeft: 6 }}>{opt.desc}</span>
                                            </span>
                                            <span style={{ fontSize: 10, color: '#9ca3af' }}>{tx('{dim}维', { dim: opt.dim })}</span>
                                        </button>
                                    );
                                })}
                            </div>
                            <div style={{ fontSize: 10, color: '#9ca3af', paddingLeft: 4, marginBottom: 4 }}>{t('auto_7ee7a75b')}</div>
                            <ApiInput
                                type="text"
                                value={embModel}
                                onChange={e => {
                                    const nextModel = e.target.value;
                                    setEmbModel(nextModel);
                                    scheduleEmbeddingSave({ url: embUrl, key: embKey, model: nextModel, dimensions: embDimensions });
                                }}
                                onBlur={() => {
                                    const cleanModel = normalizeApiModel(embModel) || 'BAAI/bge-m3';
                                    if (cleanModel !== embModel) setEmbModel(cleanModel);
                                    scheduleEmbeddingSave({ url: embUrl, key: embKey, model: cleanModel, dimensions: embDimensions }, true);
                                }}
                                placeholder="BAAI/bge-m3"
                                className={inputClass}
                            />
                        </div>

                        <div>
                            <label className={labelClass}>DIMENSIONS</label>
                            <input
                                type="number"
                                value={embDimensions}
                                onChange={e => {
                                    const nextDim = parseInt(e.target.value, 10) || 1024;
                                    setEmbDimensions(nextDim);
                                    scheduleEmbeddingSave({ url: embUrl, key: embKey, model: embModel, dimensions: nextDim });
                                }}
                                onBlur={() => {
                                    scheduleEmbeddingSave({ url: embUrl, key: embKey, model: embModel, dimensions: embDimensions }, true);
                                }}
                                placeholder="1024"
                                className={inputClass}
                            />
                            <div style={{ fontSize: 10, color: '#9ca3af', marginTop: 4, paddingLeft: 4 }}>{t('auto_65af29f2')}</div>
                        </div>
                    </div>

                    {embAutoSaveHint && (
                        <div style={{ marginTop: 10, fontSize: 11, color: '#6b7280', paddingLeft: 4 }}>
                            {embAutoSaveHint}
                        </div>
                    )}

                    {/* 测试 Embedding 连接 */}
                    <button
                        type="button"
                        onClick={async () => {
                            const cleanUrl = normalizeApiBaseUrl(embUrl);
                            const cleanKey = normalizeApiCredential(embKey);
                            if (!cleanUrl || !cleanKey) return;
                            setTestingEmb(true);
                            setTestResult(null);
                            try {
                                const { getEmbedding } = await import('../utils/memoryPalace/embedding');
                                const config = {
                                    baseUrl: cleanUrl,
                                    apiKey: cleanKey,
                                    model: normalizeApiModel(embModel) || 'BAAI/bge-m3',
                                    dimensions: embDimensions || 1024,
                                };
                                const vec = await getEmbedding('测试文本', config);
                                setTestResult(`[ok]成功！返回 ${vec.length} 维向量`);
                            } catch (err: any) {
                                setTestResult(`[err]失败：${err.message}`);
                            } finally {
                                setTestingEmb(false);
                            }
                        }}
                        disabled={testingEmb || !normalizeApiBaseUrl(embUrl) || !normalizeApiCredential(embKey)}
                        style={{
                            width: '100%',
                            marginTop: 12,
                            padding: '10px 0',
                            borderRadius: 12,
                            border: '1px solid #7c3aed44',
                            fontWeight: 600,
                            fontSize: 13,
                            color: '#7c3aed',
                            background: 'white',
                            cursor: testingEmb ? 'not-allowed' : 'pointer',
                            opacity: (!normalizeApiBaseUrl(embUrl) || !normalizeApiCredential(embKey)) ? 0.5 : 1,
                        }}
                    >
                        {testingEmb ? t('auto_f43705cb') : (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                                <Icon name="beaker" size={13} />
                                <span>{t('auto_10b7d8ec')}</span>
                            </span>
                        )}
                    </button>

                    <SkipVectorMemoryChoice />
                    {testResult && (
                        <div style={{
                            marginTop: 8, fontSize: 12, padding: '8px 12px', borderRadius: 8,
                            background: testResult.startsWith('[ok]') ? '#f0fdf4' : '#fef2f2',
                            color: testResult.startsWith('[ok]') ? '#16a34a' : '#dc2626',
                        }}>
                            <StatusMessage msg={testResult} />
                        </div>
                    )}
                </div>

                {!guideSetup && <>
                {/* Rerank API（可选 cross-encoder 二次排序） */}
                <details style={{ marginTop: 16, background: '#f0f9ff', borderRadius: 16, padding: 16, border: '1px solid #bae6fd' }}>
                    <summary style={{ cursor: 'pointer', userSelect: 'none', display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontSize: 12, fontWeight: 700, color: '#0369a1', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                            <Icon name="target" size={14} />
                            <span>{t('auto_a79fae3e')}</span>
                        </span>
                        {memoryPalaceConfig.rerank?.enabled && (
                            <span style={{
                                fontSize: 9, fontWeight: 700, padding: '2px 6px', borderRadius: 4,
                                color: (memoryPalaceConfig.rerank.baseUrl && memoryPalaceConfig.rerank.apiKey) ? '#15803d' : '#92400e',
                                background: (memoryPalaceConfig.rerank.baseUrl && memoryPalaceConfig.rerank.apiKey) ? '#dcfce7' : '#fef3c7',
                            }}>
                                {(memoryPalaceConfig.rerank.baseUrl && memoryPalaceConfig.rerank.apiKey) ? t('auto_25d28431') : t('auto_51652737')}
                            </span>
                        )}
                    </summary>

                    <div style={{
                        marginTop: 12, padding: 12, borderRadius: 12,
                        background: '#eff6ff', border: '1px solid #bfdbfe',
                        fontSize: 11, color: '#1e3a8a', lineHeight: 1.7,
                    }}>
                        <div style={{ fontWeight: 700, marginBottom: 4 }}>{t('auto_890375ee')}</div>{t('auto_826b5ed6')}</div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 12 }}>
                        {/* 启用开关 */}
                        <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                            <Switch
                                size="sm"
                                checked={rrEnabled}
                                onChange={nextEnabled => {
                                    setRrEnabled(nextEnabled);
                                    scheduleRerankSave(
                                        { enabled: nextEnabled, url: rrUrl, key: rrKey, model: rrModel, topN: rrTopN },
                                        true,
                                        true,
                                    );
                                }}
                            />
                            <span style={{ fontSize: 12, fontWeight: 600, color: '#0369a1' }}>{t('auto_ee31e960')}</span>
                        </label>

                        {/* 一键同步 embedding 服务商 */}
                        <button
                            type="button"
                            onClick={() => {
                                const syncedUrl = normalizeApiBaseUrl(embUrl || memoryPalaceConfig.embedding.baseUrl);
                                const syncedKey = normalizeApiCredential(embKey || memoryPalaceConfig.embedding.apiKey);
                                setRrUrl(syncedUrl);
                                setRrKey(syncedKey);
                                scheduleRerankSave(
                                    { enabled: rrEnabled, url: syncedUrl, key: syncedKey, model: rrModel, topN: rrTopN },
                                    true,
                                );
                            }}
                            disabled={!normalizeApiBaseUrl(embUrl || memoryPalaceConfig.embedding.baseUrl) || !normalizeApiCredential(embKey || memoryPalaceConfig.embedding.apiKey)}
                            style={{
                                padding: '8px 12px', borderRadius: 10, fontSize: 11, fontWeight: 600,
                                border: '1px solid #bae6fd',
                                background: (!normalizeApiBaseUrl(embUrl || memoryPalaceConfig.embedding.baseUrl) || !normalizeApiCredential(embKey || memoryPalaceConfig.embedding.apiKey)) ? '#f1f5f9' : 'white',
                                color: (!normalizeApiBaseUrl(embUrl || memoryPalaceConfig.embedding.baseUrl) || !normalizeApiCredential(embKey || memoryPalaceConfig.embedding.apiKey)) ? '#94a3b8' : '#0369a1',
                                cursor: (!normalizeApiBaseUrl(embUrl || memoryPalaceConfig.embedding.baseUrl) || !normalizeApiCredential(embKey || memoryPalaceConfig.embedding.apiKey)) ? 'not-allowed' : 'pointer',
                                textAlign: 'left',
                            }}
                            title={t('auto_023952a6')}
                        >
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                                <Icon name="document" size={13} />
                                <span>{t('auto_788d4dbd')}</span>
                            </span>
                        </button>

                        <div>
                            <label className={labelClass}>BASE URL</label>
                            <ApiInput
                                type="text"
                                value={rrUrl}
                                onChange={e => {
                                    const nextUrl = e.target.value;
                                    setRrUrl(nextUrl);
                                    scheduleRerankSave({ enabled: rrEnabled, url: nextUrl, key: rrKey, model: rrModel, topN: rrTopN });
                                }}
                                onBlur={() => {
                                    const cleanUrl = normalizeApiBaseUrl(rrUrl);
                                    if (cleanUrl !== rrUrl) setRrUrl(cleanUrl);
                                    scheduleRerankSave({ enabled: rrEnabled, url: cleanUrl, key: rrKey, model: rrModel, topN: rrTopN }, true);
                                }}
                                placeholder="https://api.siliconflow.cn/v1"
                                className={inputClass}
                            />
                        </div>

                        <div>
                            <label className={labelClass}>API KEY</label>
                            <ApiSecretInput
                                value={rrKey}
                                onApply={next => {
                                    const nextKey = normalizeApiCredential(next);
                                    setRrKey(nextKey);
                                    scheduleRerankSave({ enabled: rrEnabled, url: rrUrl, key: nextKey, model: rrModel, topN: rrTopN }, true);
                                }}
                                placeholder="sk-..."
                                className={inputClass}
                            />
                        </div>

                        <div>
                            <label className={labelClass}>{t('auto_3b43b1cf')}</label>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 8 }}>
                                {[
                                    { model: 'BAAI/bge-reranker-v2-m3', tag: '推荐', desc: tx('多语言 cross-encoder，中文强，免费额度大'), color: '#0369a1' },
                                    { model: 'Pro/BAAI/bge-reranker-v2-m3', tag: 'Pro 版', desc: tx('加速推理，延迟更低，按量计费'), color: '#f59e0b' },
                                    { model: 'netease-youdao/bce-reranker-base_v1', tag: '免费', desc: tx('网易有道 BCE，中文专精'), color: '#10b981' },
                                ].map(opt => {
                                    const isActive = rrModel === opt.model;
                                    return (
                                        <button type="button" key={opt.model} onClick={() => {
                                            setRrModel(opt.model);
                                            scheduleRerankSave(
                                                { enabled: rrEnabled, url: rrUrl, key: rrKey, model: opt.model, topN: rrTopN },
                                                true,
                                            );
                                        }} style={{
                                            display: 'flex', alignItems: 'center', gap: 8,
                                            padding: '10px 14px', borderRadius: 12, fontSize: 12,
                                            border: isActive ? `2px solid ${opt.color}` : '1px solid #e5e7eb',
                                            background: isActive ? `${opt.color}11` : 'white',
                                            cursor: 'pointer', textAlign: 'left', width: '100%',
                                        }}>
                                            <span style={{ fontWeight: 700, fontSize: 11, color: opt.color, whiteSpace: 'nowrap' }}>{opt.tag}</span>
                                            <span style={{ flex: 1 }}>
                                                <span style={{ fontWeight: 600, fontSize: 12, color: '#1f2937' }}>{opt.model.split('/').pop()}</span>
                                                <span style={{ fontSize: 10, color: '#9ca3af', marginLeft: 6 }}>{opt.desc}</span>
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                            <div style={{ fontSize: 10, color: '#9ca3af', paddingLeft: 4, marginBottom: 4 }}>{t('auto_20935ee1')}</div>
                            <ApiInput
                                type="text"
                                value={rrModel}
                                onChange={e => {
                                    const nextModel = e.target.value;
                                    setRrModel(nextModel);
                                    scheduleRerankSave({ enabled: rrEnabled, url: rrUrl, key: rrKey, model: nextModel, topN: rrTopN });
                                }}
                                onBlur={() => {
                                    const cleanModel = normalizeApiModel(rrModel) || 'BAAI/bge-reranker-v2-m3';
                                    if (cleanModel !== rrModel) setRrModel(cleanModel);
                                    scheduleRerankSave({ enabled: rrEnabled, url: rrUrl, key: rrKey, model: cleanModel, topN: rrTopN }, true);
                                }}
                                placeholder="BAAI/bge-reranker-v2-m3"
                                className={inputClass}
                            />
                        </div>

                        <div>
                            <label className={labelClass}>{t('auto_257df4d5')}</label>
                            <input
                                type="number"
                                value={rrTopN}
                                onChange={e => {
                                    const nextTopN = parseInt(e.target.value, 10) || 5;
                                    setRrTopN(nextTopN);
                                    scheduleRerankSave({ enabled: rrEnabled, url: rrUrl, key: rrKey, model: rrModel, topN: nextTopN });
                                }}
                                onBlur={() => {
                                    scheduleRerankSave({ enabled: rrEnabled, url: rrUrl, key: rrKey, model: rrModel, topN: rrTopN }, true);
                                }}
                                min={1}
                                max={20}
                                className={inputClass}
                            />
                            <div style={{ fontSize: 10, color: '#9ca3af', marginTop: 4, paddingLeft: 4 }}>{t('auto_28b1f961')}</div>
                        </div>
                    </div>

                    {rrAutoSaveHint && (
                        <div style={{ marginTop: 10, fontSize: 11, color: '#0369a1', paddingLeft: 4 }}>
                            {rrAutoSaveHint}
                        </div>
                    )}

                    {/* 测试 rerank 连接 */}
                    <button
                        type="button"
                        onClick={async () => {
                            const cleanUrl = normalizeApiBaseUrl(rrUrl);
                            const cleanKey = normalizeApiCredential(rrKey);
                            if (!cleanUrl || !cleanKey) return;
                            setRrTesting(true);
                            setRrTestResult(null);
                            try {
                                const { rerankDocuments } = await import('../utils/memoryPalace/rerank');
                                const results = await rerankDocuments(
                                    { baseUrl: cleanUrl, apiKey: cleanKey, model: normalizeApiModel(rrModel) || 'BAAI/bge-reranker-v2-m3' },
                                    '测试问题：外公身体怎么样',
                                    ['外公前几天去医院做了心脏检查，结果正常', '今天下雨了，路上有点堵', '她最喜欢吃妈妈做的红烧肉'],
                                    3,
                                );
                                if (results.length > 0) {
                                    setRrTestResult(`[ok]成功！返回 ${results.length} 条，top1 index=${results[0].index} score=${results[0].relevance_score.toFixed(3)}`);
                                } else {
                                    setRrTestResult(`[warn]API 接通了但返回空数组，检查模型名是否正确`);
                                }
                            } catch (err: any) {
                                setRrTestResult(`[err]失败：${err.message}`);
                            } finally {
                                setRrTesting(false);
                            }
                        }}
                        disabled={rrTesting || !normalizeApiBaseUrl(rrUrl) || !normalizeApiCredential(rrKey)}
                        style={{
                            width: '100%', marginTop: 12, padding: '10px 0',
                            borderRadius: 12, border: '1px solid #0369a144',
                            fontWeight: 600, fontSize: 13, color: '#0369a1',
                            background: 'white',
                            cursor: rrTesting ? 'not-allowed' : 'pointer',
                            opacity: (!normalizeApiBaseUrl(rrUrl) || !normalizeApiCredential(rrKey)) ? 0.5 : 1,
                        }}
                    >
                        {rrTesting ? t('auto_f43705cb') : (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                                <Icon name="beaker" size={13} />
                                <span>{t('auto_3f5439bb')}</span>
                            </span>
                        )}
                    </button>

                    {rrTestResult && (
                        <div style={{
                            marginTop: 8, fontSize: 12, padding: '8px 12px', borderRadius: 8,
                            background: rrTestResult.startsWith('[ok]') ? '#f0fdf4' : rrTestResult.startsWith('[warn]') ? '#fffbeb' : '#fef2f2',
                            color: rrTestResult.startsWith('[ok]') ? '#16a34a' : rrTestResult.startsWith('[warn]') ? '#92400e' : '#dc2626',
                        }}>
                            <StatusMessage msg={rrTestResult} />
                        </div>
                    )}
                </details>

                {/* 远程向量存储（Supabase，可选）— 默认折叠 */}
                <details data-remote-vector-settings style={{ marginTop: 16, background: '#faf5ff', borderRadius: 16, padding: 16, border: '1px solid #e9d5ff' }}>
                    <summary style={{ cursor: 'pointer', userSelect: 'none', display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontSize: 12, fontWeight: 700, color: '#7c3aed', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                            <Icon name="cloud" size={14} />
                            <span>{t('auto_5cd6836a')}</span>
                        </span>
                        {remoteVectorConfig.enabled && (
                            <span style={{
                                fontSize: 9, fontWeight: 700, padding: '2px 6px', borderRadius: 4,
                                color: remoteVectorConfig.initialized ? '#15803d' : '#92400e',
                                background: remoteVectorConfig.initialized ? '#dcfce7' : '#fef3c7',
                            }}>
                                {remoteVectorConfig.initialized ? t('auto_dc7cd22f') : t('auto_0b48e4bd')}
                            </span>
                        )}
                    </summary>

                    {/* 什么时候考虑用 */}
                    <div style={{
                        marginTop: 12, padding: 12, borderRadius: 12,
                        background: '#fffbeb', border: '1px solid #fde68a',
                        fontSize: 11, color: '#78350f', lineHeight: 1.7,
                    }}>
                        <div style={{ fontWeight: 700, marginBottom: 4 }}>{t('auto_20b0548a')}</div>{t('auto_24aeba22')}<b>{t('auto_d94dd47e')}</b>{t('auto_d82a6f84')}<b>{t('auto_31564b32')}</b>。
                        <div style={{ marginTop: 8, padding: 8, borderRadius: 8, background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', display: 'flex', alignItems: 'flex-start', gap: 5 }}>
                            <span style={{ flexShrink: 0, marginTop: 2 }}><Icon name="warning" size={12} /></span>
                            <div>
                                <b>{t('auto_281b1abc')}</b>{t('auto_206ddd11')}<b>{t('auto_d963ed59')}</b>{t('auto_bcaf4df9')}</div>
                        </div>
                    </div>

                    {/* 图文教程 */}
                    <a href="https://www.kdocs.cn/l/ctifnJA5VGA3" target="_blank" rel="noopener noreferrer"
                        style={{
                            display: 'block', marginTop: 10, padding: '10px 12px', borderRadius: 12,
                            background: 'white', border: '1px dashed #c4b5fd', color: '#7c3aed',
                            fontSize: 11, fontWeight: 600, textDecoration: 'none', textAlign: 'center',
                        }}
                    >
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                            <Icon name="book" size={13} />
                            <span>{t('auto_48610c1f')}</span>
                        </span>
                    </a>

                    {/* 3 步操作提示 */}
                    <div style={{ marginTop: 12, padding: 12, borderRadius: 12, background: '#f5f3ff', fontSize: 11, color: '#5b21b6', lineHeight: 1.8 }}>
                        <b>{t('auto_81d9ae6a')}</b><br/>{t('auto_dda0cbbe')}<br/>{t('auto_024810f0')}<br/>{t('auto_9a830f4b')}<a href="https://supabase.com/dashboard" target="_blank" rel="noopener noreferrer"
                            style={{
                                marginTop: 8, display: 'inline-block', padding: '6px 12px', borderRadius: 8,
                                background: '#7c3aed', color: 'white', fontSize: 11, fontWeight: 700, textDecoration: 'none',
                            }}>{t('auto_17f58c4a')}</a>
                    </div>

                    {/* 初始化 SQL */}
                    <div style={{ marginTop: 12 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                            <span style={{ fontSize: 11, color: '#6b7280', fontWeight: 600 }}>{t('auto_833f2d04')}</span>
                            <div style={{ display: 'flex', gap: 8 }}>
                                <button onClick={() => setShowInitSQL(!showInitSQL)} style={{
                                    fontSize: 10, color: '#7c3aed', fontWeight: 600, background: 'none', border: 'none', cursor: 'pointer',
                                }}>
                                    {showInitSQL ? t('auto_5d581564') : t('auto_f7acefd2')}
                                </button>
                                <button onClick={handleCopyInitSQL} style={{
                                    fontSize: 10, color: 'white', fontWeight: 700, background: '#7c3aed',
                                    border: 'none', borderRadius: 6, padding: '3px 10px', cursor: 'pointer',
                                }}>{t('auto_4edd1d00')}</button>
                            </div>
                        </div>
                        {showInitSQL && (
                            <pre style={{
                                background: '#0f172a', color: '#86efac', fontSize: 9, padding: 12, borderRadius: 10,
                                overflow: 'auto', maxHeight: 200, lineHeight: 1.6, whiteSpace: 'pre-wrap',
                            }}>{INIT_SQL}</pre>
                        )}
                        <div style={{ fontSize: 10, color: '#9ca3af', marginTop: 4 }}>{t('auto_aad2ac12')}</div>
                    </div>

                    {/* Project URL & anon key */}
                    <div style={{ marginTop: 12 }}>
                        <label className={labelClass}>PROJECT URL</label>
                        <ApiInput
                            type="url"
                            value={rvUrl}
                            onChange={e => {
                                const nextUrl = e.target.value;
                                ++rvTestAttempt.current;
                                setRvTesting(false);
                                setRvTestResult('');
                                setRvUrl(nextUrl);
                                scheduleRemoteVectorSave({ url: nextUrl, key: rvKey });
                            }}
                            onBlur={() => {
                                const cleanUrl = normalizeApiBaseUrl(rvUrl);
                                if (cleanUrl !== rvUrl) setRvUrl(cleanUrl);
                                scheduleRemoteVectorSave({ url: cleanUrl, key: rvKey }, true);
                            }}
                            placeholder="https://xxxxx.supabase.co"
                            className={inputClass}
                        />
                        <div style={{ fontSize: 10, color: '#9ca3af', marginTop: 2, paddingLeft: 4 }}>Settings → API → Project URL</div>
                    </div>
                    <div style={{ marginTop: 10 }}>
                        <label className={labelClass}>ANON / PUBLIC KEY</label>
                        <ApiSecretInput
                            value={rvKey}
                            onApply={next => {
                                const nextKey = normalizeApiCredential(next);
                                ++rvTestAttempt.current;
                                setRvTesting(false);
                                setRvTestResult('');
                                setRvKey(nextKey);
                                scheduleRemoteVectorSave({ url: rvUrl, key: nextKey }, true);
                            }}
                            placeholder="eyJhbGciOiJIUzI1NiIs..."
                            className={inputClass}
                        />
                        <div style={{ fontSize: 10, color: '#9ca3af', marginTop: 2, paddingLeft: 4 }}>Settings → API → anon public key</div>
                    </div>

                    {rvAutoSaveHint && (
                        <div style={{ marginTop: 10, fontSize: 11, color: '#7c3aed', paddingLeft: 4 }}>
                            {rvAutoSaveHint}
                        </div>
                    )}

                    {/* 测试连接（自动落盘验证结果） */}
                    <button type="button" onClick={handleTestRemoteVector} disabled={rvSyncing || rvTesting || !normalizeApiBaseUrl(rvUrl) || !normalizeApiCredential(rvKey)}
                        style={{
                            width: '100%', marginTop: 12, padding: '10px 0', borderRadius: 12,
                            border: '1px solid #e5e7eb', fontWeight: 600, fontSize: 12,
                            color: '#475569', background: 'white',
                            cursor: (rvTesting || !normalizeApiBaseUrl(rvUrl) || !normalizeApiCredential(rvKey)) ? 'not-allowed' : 'pointer',
                            opacity: (rvTesting || !normalizeApiBaseUrl(rvUrl) || !normalizeApiCredential(rvKey)) ? 0.5 : 1,
                        }}
                    >
                        {rvTesting ? t('auto_f43705cb') : (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                                <Icon name="beaker" size={13} />
                                <span>{t('auto_10b7d8ec')}</span>
                            </span>
                        )}
                    </button>
                    {rvTestResult && (
                        <div style={{
                            marginTop: 8, fontSize: 11, textAlign: 'center', fontWeight: 600,
                            color: rvTestResult.startsWith('[ok]') ? '#16a34a' : rvTestResult.startsWith('[warn]') ? '#d97706' : '#dc2626',
                        }}>
                            <StatusMessage msg={rvTestResult} />
                        </div>
                    )}

                    {/* 已启用后的操作 */}
                    {rvCredentialsSaved && remoteVectorConfig.enabled && remoteVectorConfig.initialized && (
                        <button onClick={handleSyncToRemote} disabled={rvSyncing}
                            style={{
                                width: '100%', marginTop: 8, padding: '10px 0', borderRadius: 12,
                                border: '1px solid #e9d5ff', fontWeight: 600, fontSize: 12,
                                color: '#7c3aed', background: 'white',
                                cursor: rvSyncing ? 'not-allowed' : 'pointer',
                                opacity: rvSyncing ? 0.5 : 1,
                            }}
                        >
                            {rvSyncing ? t('auto_ed1af5ec') : (
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                                    <Icon name="refresh" size={13} />
                                    <span>{t('auto_bbee1e44')}</span>
                                </span>
                            )}
                        </button>
                    )}
                    {rvCredentialsSaved && rvSync && (
                        <div role="status" aria-live="polite" style={{ marginTop: 8, fontSize: 12, lineHeight: 1.6 }}>
                            <div>{rvSyncing ? t('auto_7a193f1d') : t('auto_d32ef829')}{' '}{tx('· {p} / {total} 条', { p: rvSync.synced + rvSync.failed, total: rvSync.total })}</div>
                            <div>{tx('成功 {synced} · 失败 {failed}', { synced: rvSync.synced, failed: rvSync.failed })}{' '}{rvSync.uploading > 0 && t('auto_970619da').split('{uploading}').join(String(rvSync.uploading))}{tx('· 尚未尝试 {p}', { p: rvSync.total - rvSync.synced - rvSync.failed - rvSync.uploading })}</div>
                            {rvSync.reason && <div style={{ color: '#b91c1c' }}>{tx('{reason}。修复后可重新同步，已写入的记录按原 ID 更新。', { reason: rvSync.reason })}</div>}
                        </div>
                    )}
                    {remoteVectorConfig.enabled && (
                        <button onClick={handleDisableRemoteVector} disabled={rvSyncing}
                            style={{
                                width: '100%', marginTop: 8, padding: '8px 0',
                                border: 'none', background: 'none',
                                fontSize: 11, color: '#ef4444', fontWeight: 600, cursor: 'pointer',
                            }}
                        >{t('auto_8ff4be22')}</button>
                    )}
                </details>
                </>}
                </>)}

                {/* 人格风格 & 反刍倾向：由 LLM 自动推断，默认折叠 */}
                {!isGlobal && char && (<>
                <details style={{ marginTop: 16 }}>
                    <summary style={{ fontSize: 10, color: '#c4c4c4', cursor: 'pointer', userSelect: 'none' }}>{t('auto_3917419d')}</summary>
                    <div style={{ marginTop: 8, background: '#f9fafb', borderRadius: 12, padding: 14, border: '1px solid #e5e7eb', display: 'flex', flexDirection: 'column', gap: 10 }}>
                        <div>
                            <label className={labelClass}>{t('auto_4584945a')}</label>
                            <select
                                value={(char as any).personalityStyle || ''}
                                onChange={e => updateCharacter(char.id, { personalityStyle: e.target.value } as any)}
                                className={inputClass}
                                style={{ fontFamily: 'inherit', fontSize: 12 }}
                            >
                                {/* 未评估时如实显示，而不是假装成"情感型"（检索时按情感型默认值跑） */}
                                {!(char as any).personalityStyle && (
                                    <option value="" disabled>{t('auto_201e5a9d')}</option>
                                )}
                                <option value="emotional">{t('auto_5ae17605')}</option>
                                <option value="narrative">{t('auto_6564c14a')}</option>
                                <option value="imagery">{t('auto_4a42ec3d')}</option>
                                <option value="analytical">{t('auto_46cc3f0c')}</option>
                            </select>
                        </div>
                        <div>
                            <label className={labelClass}>{tx('反刍倾向')}{' '}{(char as any).ruminationTendency == null
                                    ? t('auto_4bbb8fb6')
                                    : ((char as any).ruminationTendency).toFixed(1)}
                            </label>
                            <input
                                type="range" min="0" max="1" step="0.1"
                                value={(char as any).ruminationTendency ?? 0.3}
                                onChange={e => updateCharacter(char.id, { ruminationTendency: parseFloat(e.target.value) } as any)}
                                style={{ width: '100%' }}
                            />
                        </div>
                        <button
                            onClick={manualDetectPersonality}
                            disabled={detectingPersonality}
                            style={{
                                width: '100%', padding: '10px 0', borderRadius: 10,
                                border: '1px solid #ddd6fe', background: '#f5f3ff',
                                fontSize: 12, fontWeight: 700, color: '#7c3aed',
                                cursor: detectingPersonality ? 'wait' : 'pointer',
                                opacity: detectingPersonality ? 0.6 : 1,
                            }}
                        >
                            {detectingPersonality ? t('auto_553bfe80') : t('auto_6917928a')}
                        </button>
                        <div style={{ fontSize: 10, color: '#b0b0b0', lineHeight: 1.5 }}>{t('auto_f794146b')}</div>
                    </div>
                </details>

                <details style={{ marginTop: 12 }}>
                    <summary style={{ fontSize: 10, color: '#0f766e', cursor: 'pointer', userSelect: 'none' }}>{t('auto_48d4288a')}</summary>
                    <div style={{ marginTop: 8, background: '#f0fdfa', borderRadius: 12, padding: 14, border: '1px solid #99f6e4' }}>
                        <div style={{ fontSize: 11, color: '#115e59', lineHeight: 1.65, marginBottom: 12 }}>{t('auto_f68e8c86')}</div>
                        {([
                            ['length', '回复长度'],
                            ['rhythm', '来回节奏'],
                            ['energy', '情绪能量'],
                            ['punctuation', '标点力度'],
                            ['emoji', 'Emoji 使用'],
                        ] as Array<[keyof CharacterAccommodationPolicy, string]>).map(([key, label]) => {
                            const value = char.interactionAccommodation?.[key]
                                ?? DEFAULT_CHARACTER_ACCOMMODATION[key];
                            return (
                                <div key={key} style={{ marginBottom: key === 'emoji' ? 0 : 10 }}>
                                    <label className={labelClass} style={{ display: 'flex', justifyContent: 'space-between' }}>
                                        <span>{label}</span>
                                        <span style={{ color: '#0f766e' }}>{Math.round(value * 100)}%</span>
                                    </label>
                                    <input
                                        type="range"
                                        min="0"
                                        max="1"
                                        step="0.05"
                                        value={value}
                                        onChange={event => updateAccommodation(key, parseFloat(event.target.value))}
                                        style={{ width: '100%', accentColor: '#0f766e' }}
                                    />
                                </div>
                            );
                        })}
                        <button
                            onClick={() => updateCharacter(char.id, { interactionAccommodation: { ...DEFAULT_CHARACTER_ACCOMMODATION } })}
                            style={{
                                width: '100%', marginTop: 12, padding: '8px 0', borderRadius: 9,
                                border: '1px solid #99f6e4', background: '#ffffff',
                                fontSize: 11, fontWeight: 700, color: '#0f766e', cursor: 'pointer',
                            }}
                        >{t('auto_bc40c1e1')}</button>
                        <div style={{ fontSize: 10, color: '#0f766e', lineHeight: 1.55, marginTop: 10 }}>{t('auto_20f79569')}</div>
                    </div>
                </details>

                {/* 手动总结与向量化（保底机制）：圈选聊天区间走一次总结，不碰水位线 */}
                <div style={{ marginTop: 16, background: '#f5f3ff', borderRadius: 16, padding: 16, border: '1px solid #ddd6fe' }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: '#5b21b6', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Icon name="book" size={14} />
                        <span>{t('auto_8653c994')}</span>
                    </div>
                    <div style={{ fontSize: 11, color: '#6b7280', marginBottom: 12, lineHeight: 1.6 }}>{t('auto_25d163a4')}<b>{t('auto_e188ebca')}</b>{t('auto_9a3eb340')}<b>{t('auto_a7fe1193')}</b>{t('auto_8e1f936b')}<b>{t('auto_298f3bad')}</b>{t('auto_ddd4e091')}<b>{t('auto_63ce3433')}</b>{t('auto_5684a0dd')}</div>

                    {rangeResult && (
                        <div style={{ fontSize: 12, marginBottom: 8, color: rangeResult.startsWith('[ok]') ? '#16a34a' : rangeResult.startsWith('[warn]') ? '#d97706' : '#dc2626' }}>
                            <StatusMessage msg={rangeResult} />
                        </div>
                    )}

                    <button
                        onClick={openRangeModal}
                        disabled={!hasEmbeddingConfig}
                        style={{
                            width: '100%', padding: '10px 0', borderRadius: 12,
                            border: 'none', fontWeight: 700, fontSize: 13,
                            color: 'white',
                            background: !hasEmbeddingConfig ? '#cbd5e1' : '#7c3aed',
                            cursor: !hasEmbeddingConfig ? 'not-allowed' : 'pointer',
                        }}
                    >
                        {!hasEmbeddingConfig ? t('auto_f1dce6dc') : t('auto_173576a1')}
                    </button>
                </div>

                {!isGlobal && char && <div style={{ marginTop: 16 }}>
                    <button type="button" onClick={() => setShowHistoryCleanup(true)} className="w-full rounded-2xl border border-red-100 bg-red-50 py-3 text-sm font-bold text-red-700">{t('auto_804b1cb1')}</button>
                    <p className="mt-2 text-center text-xs text-slate-500">{t('auto_fa07bec5')}</p>
                    {showHistoryCleanup && <ChatHistoryCleanupModal key={char.id} character={char} onClose={() => setShowHistoryCleanup(false)} onDeleted={() => {
                        trackEvent('清空聊天记录');
                        // 同 Chat.tsx：用户删的正是云端那份快照里存着的对话原文，不能让它
                        // 因为「这个角色没有待触发任务」被悄悄留下。
                        markAmsgStateDirty({ char, userProfile, groups, realtimeConfig }, 'invalidate');
                        setRangeModalOpen(false); setRangeMessages([]); setRangeStartId(null); setRangeEndId(null);
                        addToast(t('auto_9fda221c'), 'success');
                    }} />}
                </div>}

                {/* 手动总结：区间选择弹窗（浏览聊天记录 → 点选起点/终点 → 总结） */}
                {rangeModalOpen && char && (() => {
                    const bothSet = rangeStartId != null && rangeEndId != null;
                    const hasEndpoint = rangeStartId != null || rangeEndId != null;
                    const lo = bothSet ? Math.min(rangeStartId!, rangeEndId!) : null;
                    const hi = bothSet ? Math.max(rangeStartId!, rangeEndId!) : null;
                    const shown = rangeMessages;
                    const page = rangePage;

                    return (
                        <div
                            style={{
                                position: 'fixed', inset: 0, zIndex: 210,
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                padding: 12,
                                background: 'rgba(31,17,71,0.45)',
                                animation: 'fade-in 0.2s ease-out',
                            }}
                            onClick={() => { if (!rangeRunning) setRangeModalOpen(false); }}
                        >
                            <div
                                onClick={e => e.stopPropagation()}
                                style={{
                                    width: '100%', maxWidth: 420, height: 'min(82dvh, 720px)', maxHeight: 'calc(100dvh - 24px)',
                                    minHeight: 0,
                                    display: 'flex', flexDirection: 'column',
                                    borderRadius: 24, overflow: 'hidden',
                                    background: '#ffffff',
                                    boxShadow: '0 25px 60px -15px rgba(124,58,237,0.4), 0 10px 30px rgba(0,0,0,0.15)',
                                    border: '1px solid rgba(167,139,250,0.25)',
                                }}
                            >
                                {/* 头部 */}
                                <div style={{ padding: '16px 18px 12px', borderBottom: '1px solid #f1f5f9' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                                        <div style={{ fontSize: 15, fontWeight: 800, color: '#1f1147' }}>{t('auto_8653c994')}</div>
                                        <button
                                            onClick={() => { if (!rangeRunning) setRangeModalOpen(false); }}
                                            style={{ border: 'none', background: 'transparent', cursor: rangeRunning ? 'not-allowed' : 'pointer', color: '#94a3b8', padding: 4 }}
                                        >
                                            <Icon name="x" size={18} />
                                        </button>
                                    </div>
                                    <div style={{ fontSize: 11, color: '#7c3aed' }}>{tx('{name} · 点一条消息，再选「设为起点 / 终点」', { name: char.name })}</div>

                                    {/* 模糊搜索 */}
                                    <div style={{ marginTop: 10, position: 'relative' }}>
                                        <span style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }}>
                                            <Icon name="search" size={14} />
                                        </span>
                                        <input
                                            value={rangeQuery}
                                            onChange={e => { setRangeQuery(e.target.value); setRangePage(0); setRangeCursor({}); }}
                                            placeholder={t('auto_cfe3fe36')}
                                            style={{
                                                width: '100%', padding: '8px 10px 8px 30px', borderRadius: 10,
                                                border: '1px solid #e2e8f0', fontSize: 12, outline: 'none', boxSizing: 'border-box',
                                            }}
                                        />
                                    </div>
                                </div>

                                {/* 消息列表 */}
                                <div style={{
                                    flex: 1, minHeight: 0, overflowY: 'auto', padding: '8px 10px',
                                    WebkitOverflowScrolling: 'touch', overscrollBehavior: 'contain', touchAction: 'pan-y',
                                }}>
                                    {rangeLoading && (
                                        <div style={{ textAlign: 'center', color: '#94a3b8', fontSize: 12, padding: 24 }}>{t('auto_78ddf32f')}</div>
                                    )}
                                    {!rangeLoading && shown.length === 0 && (
                                        <div style={{ textAlign: 'center', color: '#94a3b8', fontSize: 12, padding: 24 }}>
                                            {rangeQuery ? t('auto_bcc32369') : t('auto_2125aa16')}
                                        </div>
                                    )}
                                    {!rangeLoading && (rangeHasOlder || rangeHasNewer) && (
                                        <div style={{
                                            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                                            gap: 8, padding: '6px 8px', marginBottom: 6,
                                            background: '#faf5ff', borderRadius: 8,
                                        }}>
                                            <button
                                                onClick={() => { setRangeCursor({ beforeId: shown[0]?.id }); setRangePage(p => p + 1); }}
                                                disabled={!rangeHasOlder}
                                                style={{ fontSize: 11, fontWeight: 700, padding: '4px 10px', borderRadius: 7, border: '1px solid #ddd6fe', background: !rangeHasOlder ? '#f1f5f9' : '#fff', color: !rangeHasOlder ? '#cbd5e1' : '#7c3aed', cursor: !rangeHasOlder ? 'not-allowed' : 'pointer' }}
                                            >{t('auto_d9035f66')}</button>
                                            <span style={{ fontSize: 10, color: '#7c3aed', fontWeight: 600 }}>{tx('从最新起第 {p} 页 · 本页 {length} 条', { p: page + 1, length: shown.length })}</span>
                                            <button
                                                onClick={() => { setRangeCursor({ afterId: shown[shown.length - 1]?.id }); setRangePage(p => Math.max(0, p - 1)); }}
                                                disabled={!rangeHasNewer}
                                                style={{ fontSize: 11, fontWeight: 700, padding: '4px 10px', borderRadius: 7, border: '1px solid #ddd6fe', background: !rangeHasNewer ? '#f1f5f9' : '#fff', color: !rangeHasNewer ? '#cbd5e1' : '#7c3aed', cursor: !rangeHasNewer ? 'not-allowed' : 'pointer' }}
                                            >{t('auto_27215b73')}</button>
                                        </div>
                                    )}
                                    {!rangeLoading && shown.map(m => {
                                        const isStart = m.id === rangeStartId;
                                        const isEnd = m.id === rangeEndId;
                                        const endpointLabel = getRangeEndpointLabel(m.id, rangeStartId, rangeEndId);
                                        const isPending = m.id === rangePendingId;
                                        const inRange = lo != null && hi != null && m.id >= lo && m.id <= hi;
                                        const isEndpoint = !!endpointLabel;
                                        const who = m.type === 'secret_note' ? '✉ 秘密小纸条' : m.role === 'user' ? '我' : m.role === 'system' ? '系统' : char.name;
                                        const isDate = (m.metadata as any)?.source === 'date';
                                        const preview = (m.content || '').replace(/\s+/g, ' ').trim().slice(0, 48);
                                        return (
                                            <div
                                                key={m.id}
                                                onClick={() => { if (!rangeRunning) onTapRangeMessage(m.id); }}
                                                style={{
                                                    padding: '8px 10px', marginBottom: 4, borderRadius: 10, cursor: rangeRunning ? 'default' : 'pointer',
                                                    background: isEndpoint ? '#ede9fe' : isPending ? '#faf5ff' : inRange ? '#f5f3ff' : '#fff',
                                                    border: isPending ? '1.5px solid #c4b5fd' : isEndpoint ? '1.5px solid #7c3aed' : inRange ? '1px solid #ddd6fe' : '1px solid #f1f5f9',
                                                }}
                                            >
                                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                                                    <span style={{ fontSize: 10, color: '#64748b', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                                                        {isDate && (
                                                            <span style={{ fontSize: 9, fontWeight: 700, color: '#db2777', background: '#fce7f3', borderRadius: 5, padding: '0 5px' }}>{t('auto_039bb1a0')}</span>
                                                        )}
                                                        {who} · {fmtRangeTs(m.timestamp)}
                                                    </span>
                                                    {(isStart || isEnd) && (
                                                        <span style={{ fontSize: 9, fontWeight: 800, color: '#fff', background: '#7c3aed', borderRadius: 6, padding: '1px 6px' }}>
                                                            {endpointLabel}
                                                        </span>
                                                    )}
                                                </div>
                                                <div style={{ fontSize: 12, color: '#334155', marginTop: 2, lineHeight: 1.4 }}>
                                                    {preview || t('auto_8ba6a699')}
                                                </div>

                                                {/* 待确认菜单：点了这条才出现，避免误触直接改动起止 */}
                                                {isPending && (
                                                    <div style={{ display: 'flex', gap: 6, marginTop: 8 }} onClick={e => e.stopPropagation()}>
                                                        <button
                                                            onClick={() => confirmRangeEndpoint(m.id, 'start')}
                                                            style={{ flex: 1, padding: '6px 0', borderRadius: 8, border: '1px solid #7c3aed', background: '#7c3aed', color: '#fff', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}
                                                        >{t('auto_5a4cb88e')}</button>
                                                        <button
                                                            onClick={() => confirmRangeEndpoint(m.id, 'end')}
                                                            style={{ flex: 1, padding: '6px 0', borderRadius: 8, border: '1px solid #7c3aed', background: '#fff', color: '#7c3aed', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}
                                                        >{t('auto_4b2b2069')}</button>
                                                        <button
                                                            onClick={() => setRangePendingId(null)}
                                                            style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid #e2e8f0', background: '#fff', color: '#94a3b8', fontSize: 11, fontWeight: 600, cursor: 'pointer' }}
                                                        >{t('cancel')}</button>
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>

                                {/* 底部操作 */}
                                <div style={{ borderTop: '1px solid #f1f5f9', padding: '10px 14px 14px' }}>
                                    {rangeRunning && rangeProgress && (
                                        <div style={{ fontSize: 11, color: '#7c3aed', marginBottom: 8, textAlign: 'center' }}>{rangeProgress}</div>
                                    )}
                                    {!rangeRunning && rangeResult && (
                                        <div style={{ fontSize: 12, marginBottom: 8, color: rangeResult.startsWith('[ok]') ? '#16a34a' : rangeResult.startsWith('[warn]') ? '#d97706' : '#dc2626' }}>
                                            <StatusMessage msg={rangeResult} />
                                        </div>
                                    )}
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                                        <span style={{ fontSize: 11, color: '#64748b' }}>
                                            {bothSet ? t('auto_d111849c') : getRangeSelectionHint(rangeStartId, rangeEndId, 0)}
                                        </span>
                                        <button
                                            onClick={() => { setRangeStartId(null); setRangeEndId(null); }}
                                            disabled={rangeRunning || !hasEndpoint}
                                            style={{
                                                fontSize: 11, fontWeight: 600, color: (rangeRunning || !hasEndpoint) ? '#cbd5e1' : '#dc2626',
                                                background: 'transparent', border: 'none',
                                                cursor: (rangeRunning || !hasEndpoint) ? 'not-allowed' : 'pointer',
                                            }}
                                        >{t('auto_1955f6f3')}</button>
                                    </div>
                                    <button
                                        onClick={runRangeSummary}
                                        disabled={rangeRunning || !bothSet}
                                        style={{
                                            width: '100%', padding: '11px 0', borderRadius: 12,
                                            border: 'none', fontWeight: 700, fontSize: 13, color: 'white',
                                            background: (rangeRunning || !bothSet) ? '#cbd5e1' : '#7c3aed',
                                            cursor: (rangeRunning || !bothSet) ? 'not-allowed' : 'pointer',
                                        }}
                                    >
                                        {rangeRunning ? t('auto_19a225a4') : t('auto_e010f2cb')}
                                    </button>
                                </div>
                            </div>
                        </div>
                    );
                })()}

                {/* 手动总结：完成结果弹窗（逐条列出新增记忆，和水位线总结一致） */}
                {rangeResultData && (
                    <div
                        style={{
                            position: 'fixed', inset: 0, zIndex: 220,
                            display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16,
                            background: 'rgba(15,23,42,0.55)',
                            backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)',
                            animation: 'fade-in 0.2s ease-out',
                        }}
                        onClick={() => setRangeResultData(null)}
                    >
                        <div
                            onClick={e => e.stopPropagation()}
                            style={{
                                width: '100%', maxWidth: 380, maxHeight: '82vh',
                                display: 'flex', flexDirection: 'column', overflow: 'hidden',
                                background: 'linear-gradient(160deg, #ffffff 0%, #f8fafc 100%)',
                                borderRadius: 28, border: '1px solid rgba(148,163,184,0.18)',
                                boxShadow: '0 20px 50px -20px rgba(15,23,42,0.35)',
                            }}
                        >
                            <div style={{ padding: '26px 24px 14px', textAlign: 'center' }}>
                                <div style={{
                                    width: 54, height: 54, margin: '0 auto 12px', borderRadius: 18,
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    background: 'linear-gradient(135deg, rgba(124,58,237,0.14), rgba(167,139,250,0.06))',
                                    border: '1px solid rgba(124,58,237,0.15)', fontSize: 26,
                                }}>🗂️</div>
                                <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.25em', textTransform: 'uppercase', color: '#7c3aed' }}>Manual Summary</div>
                                <div style={{ fontSize: 17, fontWeight: 800, color: '#0f172a', marginTop: 4 }}>{t('auto_55d2bd10')}</div>
                                <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 4 }}>{tx('新增 {stored} 条 · 去重跳过 {skipped} 条', { stored: rangeResultData.stored, skipped: rangeResultData.skipped })}{rangeResultData.batches.length > 1 && t('auto_5756f27e').split('{length}').join(String(rangeResultData.batches.length))}{tx('{p}处理 {processedMessages} 条消息', { p: ' · ', processedMessages: rangeResultData.processedMessages })}</div>
                                <div style={{ fontSize: 10, color: '#16a34a', marginTop: 2 }}>{t('auto_80fe8058')}</div>
                                {rangeResultData.batches.some(b => !b.ok) && (
                                    <div style={{ fontSize: 10, color: '#ef4444', marginTop: 2 }}>
                                        {rangeResultData.batches.filter(b => !b.ok).map(b => `batch ${b.index} 失败`).join(', ')}
                                    </div>
                                )}
                            </div>

                            <div style={{ flex: 1, overflowY: 'auto', padding: '0 18px 8px', display: 'flex', flexDirection: 'column', gap: 8 }}>
                                {rangeResultData.memories.map((m, i) => {
                                    const roomMeta: Record<string, { label: string; color: string }> = {
                                        living_room: { label: '客厅', color: '#f59e0b' },
                                        bedroom: { label: '卧室', color: '#8b5cf6' },
                                        study: { label: '书房', color: '#0ea5e9' },
                                        user_room: { label: tx('用户房间'), color: '#ec4899' },
                                        self_room: { label: tx('自我房间'), color: '#10b981' },
                                        attic: { label: '阁楼', color: '#6366f1' },
                                        windowsill: { label: tx('窗台'), color: '#14b8a6' },
                                    };
                                    const meta = roomMeta[m.room] || { label: m.room, color: '#64748b' };
                                    const roomLabel = getRoomLabel(m.room as any, userProfile?.name) || meta.label;
                                    return (
                                        <div key={i} style={{
                                            padding: 12, borderRadius: 16,
                                            background: 'rgba(255,255,255,0.75)', border: `1px solid ${meta.color}22`,
                                            boxShadow: `0 2px 8px ${meta.color}14`,
                                        }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                                                <span style={{ fontSize: 10, fontWeight: 600, padding: '1px 8px', borderRadius: 999, background: `${meta.color}18`, color: meta.color }}>{roomLabel}</span>
                                                <span style={{ fontSize: 10, color: '#94a3b8' }}>{m.mood}</span>
                                                <span style={{ fontSize: 10, fontWeight: 700, marginLeft: 'auto', color: '#f59e0b' }}>{'★'.repeat(Math.min(m.importance, 5))}</span>
                                            </div>
                                            <div style={{ fontSize: 12, color: '#334155', lineHeight: 1.6 }}>{m.content}</div>
                                            {m.tags.length > 0 && (
                                                <div style={{ display: 'flex', gap: 4, marginTop: 8, flexWrap: 'wrap' }}>
                                                    {m.tags.map((t, j) => (
                                                        <span key={j} style={{ fontSize: 9, padding: '1px 6px', borderRadius: 999, background: 'rgba(148,163,184,0.15)', color: '#64748b' }}>{t}</span>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                                {rangeResultData.memories.length === 0 && (
                                    <div style={{ textAlign: 'center', fontSize: 12, color: '#94a3b8', padding: 16 }}>{tx('本次没提取到新记忆')}{rangeResultData.skipped > 0 ? t('auto_8a91c80d') : ''}
                                    </div>
                                )}
                            </div>

                            <div style={{ padding: '8px 24px 22px' }}>
                                <button
                                    onClick={() => setRangeResultData(null)}
                                    style={{
                                        width: '100%', padding: '12px 0', borderRadius: 14, border: 'none',
                                        color: '#fff', fontSize: 13, fontWeight: 700, cursor: 'pointer',
                                        background: 'linear-gradient(135deg, #7c3aed, #6d28d9)',
                                        boxShadow: '0 6px 18px -6px rgba(124,58,237,0.5)',
                                    }}
                                >{t('confirm')}</button>
                            </div>
                        </div>
                    </div>
                )}

                {/* 聊天记录向量化 */}
                {/* 迁移旧记忆 */}
                <div style={{ marginTop: 16, background: '#fefce8', borderRadius: 16, padding: 16, border: '1px solid #fde68a' }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: '#92400e', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Icon name="download" size={14} />
                        <span>{t('auto_37bf314b')}</span>
                    </div>
                    <div style={{ fontSize: 11, color: '#78716c', marginBottom: 12, lineHeight: 1.6 }}>{tx('按月将旧的日度记忆 (')}{char.memories?.length || 0}{' '}{tx('条) 送给 LLM， 以 {name} 的第一人称视角重新提取为记忆节点。可选择具体月份，不选则全部导入。旧数据不会被删除。', { name: char.name })}</div>

                    {/* 开销提示：旧记忆一次性灌入 LLM 是一次性高消耗，提醒用户避免误用昂贵 API */}
                    <div style={{
                        marginBottom: 12, padding: 10, borderRadius: 10,
                        border: '1px solid #fca5a5', background: '#fef2f2',
                        fontSize: 11, color: '#991b1b', lineHeight: 1.7,
                    }}>
                        <div style={{ fontWeight: 700, marginBottom: 4, display: 'flex', alignItems: 'center', gap: 5 }}>
                            <Icon name="money" size={12} />
                            <span>{t('auto_c1f5871b')}</span>
                        </div>
                        <div>
                            <b>1.</b>{' '}{t('auto_0690fb85')}{' '}<b>{t('auto_0734a460')}</b>{t('auto_5d58e937')}<b>{t('auto_3497e1f7')}</b>{t('auto_32a279e8')}</div>
                        <div>
                            <b>2.</b>{' '}{t('auto_5fe1c37f')}<b>{t('auto_77df6f9c')}</b>{t('auto_0a356bde')}</div>
                        <div>
                            <b>3.</b>{' '}{t('auto_c5134eb1')}<b>{t('auto_13228e37')}</b>{t('auto_47efc177')}</div>
                        <div>
                            <b>4.</b>{' '}{t('auto_304fa101')}<b>{t('auto_39f94ba4')}</b>{t('auto_e84cab00')}</div>
                    </div>

                    {/* 分块选择器（每月拆上旬/中旬/下旬） */}
                    {availableChunks.length > 0 && (
                        <div style={{ marginBottom: 12 }}>
                            <div style={{ fontSize: 11, fontWeight: 600, color: '#92400e', marginBottom: 6 }}>{t('auto_5ec803ce')}</div>
                            {availableMonths.map(month => {
                                const monthChunks = availableChunks.filter(c => c.key.startsWith(month));
                                if (monthChunks.length === 0) return null;
                                return (
                                    <div key={month} style={{ marginBottom: 6 }}>
                                        <div style={{ fontSize: 10, color: '#78716c', marginBottom: 3, fontWeight: 600 }}>{month}</div>
                                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                                            {monthChunks.map(chunk => (
                                                <button
                                                    key={chunk.key}
                                                    onClick={() => {
                                                        setSelectedMonths(prev => {
                                                            const next = new Set(prev);
                                                            if (next.has(chunk.key)) next.delete(chunk.key);
                                                            else next.add(chunk.key);
                                                            return next;
                                                        });
                                                    }}
                                                    style={{
                                                        padding: '3px 8px', borderRadius: 6, fontSize: 10, fontWeight: 600,
                                                        border: selectedMonths.has(chunk.key) ? '2px solid #f59e0b' : '1px solid #d4d4d4',
                                                        background: selectedMonths.has(chunk.key) ? '#fef3c7' : 'white',
                                                        color: selectedMonths.has(chunk.key) ? '#92400e' : '#6b7280',
                                                        cursor: 'pointer',
                                                    }}
                                                >{tx('{p} ({count}条)', { p: chunk.key.replace(month + ' ', ''), count: chunk.count })}</button>
                                            ))}
                                        </div>
                                    </div>
                                );
                            })}
                            {selectedMonths.size > 0 && (
                                <div style={{ fontSize: 10, color: '#92400e', marginTop: 4 }}>{tx('已选 {size} 个分块', { size: selectedMonths.size })}<span
                                        onClick={() => setSelectedMonths(new Set())}
                                        style={{ marginLeft: 8, color: '#dc2626', cursor: 'pointer', textDecoration: 'underline' }}
                                    >{t('auto_1955f6f3')}</span>
                                </div>
                            )}
                        </div>
                    )}

                    {migrationProgress && (
                        <div style={{ fontSize: 11, color: '#92400e', marginBottom: 8 }}>
                            {migrationProgress.phase === 'grouping' && t('auto_5f693e05')}
                            {migrationProgress.phase === 'extracting' && `LLM 提取中... ${migrationProgress.currentMonth || ''} (${migrationProgress.current}/${migrationProgress.total} 块)`}
                            {migrationProgress.phase === 'vectorizing' && t('auto_5785b999').split('{current}').join(String(migrationProgress.current)).split('{total}').join(String(migrationProgress.total))}
                            {migrationProgress.phase === 'linking' && t('auto_035fac1e')}
                            {migrationProgress.phase === 'done' && t('auto_33246f6a')}
                        </div>
                    )}

                    {migrationResult && (
                        <div style={{ fontSize: 12, marginBottom: 8, color: migrationResult.startsWith('[ok]') ? '#16a34a' : '#dc2626' }}>
                            <StatusMessage msg={migrationResult} />
                        </div>
                    )}

                    <button
                        onClick={handleMigrate}
                        disabled={migrating || !hasEmbeddingConfig}
                        style={{
                            width: '100%', padding: '10px 0', borderRadius: 12,
                            border: 'none', fontWeight: 700, fontSize: 13,
                            color: 'white',
                            background: migrating ? '#d4d4d4' : !hasEmbeddingConfig ? '#cbd5e1' : '#f59e0b',
                            cursor: migrating || !hasEmbeddingConfig ? 'not-allowed' : 'pointer',
                        }}
                    >
                        {migrating ? t('auto_2a3bd39c') : !hasEmbeddingConfig ? t('auto_f1dce6dc') : selectedMonths.size > 0 ? t('auto_9e57f072').split('{size}').join(String(selectedMonths.size)) : t('auto_6f6c9e31')}
                    </button>

                    <button
                        onClick={async () => {
                            const confirmed = await requestConfirm({
                                title: tx('清除已迁移数据？'),
                                message: tx('确定清除所有从旧版总结迁移过来的记忆吗？（平时聊天产生的记忆不受影响）'),
                                confirmText: tx('清除'),
                                variant: 'danger',
                            });
                            if (confirmed) {
                                void handleClearMigrated();
                            }
                        }}
                        disabled={deleting}
                        style={{
                            width: '100%', marginTop: 8, padding: '8px 0',
                            borderRadius: 10, border: '1px solid #fecaca',
                            fontSize: 12, fontWeight: 600,
                            color: '#dc2626', background: 'white',
                            cursor: deleting ? 'not-allowed' : 'pointer',
                        }}
                    >
                        {deleting ? t('auto_d9e336f1') : (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                                <Icon name="trash" size={13} />
                                <span>{t('auto_67fed6ac')}</span>
                            </span>
                        )}
                    </button>
                </div>

                {/* 认知消化（手动触发/测试） */}
                <div style={{ marginTop: 16, background: '#f0fdf4', borderRadius: 16, padding: 16, border: '1px solid #bbf7d0' }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: '#166534', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
                        <RoomIcon room="attic" size={14} style={{ color: ROOM_COLORS.attic }} />
                        <span>{t('auto_f8198629')}</span>
                        <span style={{ marginLeft: 'auto' }}>{tx('已累计 {p} 轮', { p: getDigestRoundCount(char.id) })}</span>
                    </div>
                    <div style={{ fontSize: 11, color: '#6b7280', marginBottom: 12, lineHeight: 1.6 }}>{tx('TA 会回想最近的经历、困惑和期盼，把新的认识写进房间门牌。 记忆整理按消息条数计算，认知消化每 {AUTO_DIGEST_ROUNDS} 轮对话自动触发。一次回复分成多个气泡也只算一轮。手动消化开始时，轮数归零。', { AUTO_DIGEST_ROUNDS })}{memoryPalaceConfig.manualMaintenance
                            ? <div style={{ color: '#92400e' }}>{t('auto_e9753e31')}</div>
                            : !hasEmbeddingConfig && <div style={{ color: '#92400e' }}>{t('auto_71ef72b7')}</div>}
                    </div>

                    {digestResult && (
                        <div style={{ fontSize: 12, marginBottom: 8, color: digestResult.startsWith('[ok]') ? '#16a34a' : digestResult.startsWith('[err]') ? '#dc2626' : '#6b7280' }}>
                            <StatusMessage msg={digestResult} />
                        </div>
                    )}

                    <button
                        onClick={handleDigest}
                        disabled={digesting}
                        style={{
                            width: '100%', padding: '10px 0', borderRadius: 12,
                            border: 'none', fontWeight: 700, fontSize: 13,
                            color: 'white',
                            background: digesting ? '#d4d4d4' : '#16a34a',
                            cursor: digesting ? 'not-allowed' : 'pointer',
                        }}
                    >
                        {digesting ? t('auto_bdeac279').split('{name}').join(String(char.name)) : t('auto_ff3811af')}
                    </button>

                    {/* 门牌历史回填：老用户的积压不该白攒——分批扫全部历史立牌 */}
                    {bootstrapStatus && (
                        <div style={{ fontSize: 12, marginTop: 8, color: bootstrapStatus.startsWith('[ok]') ? '#7c3aed' : bootstrapStatus.startsWith('[err]') ? '#dc2626' : '#6b7280' }}>
                            <StatusMessage msg={bootstrapStatus} />
                        </div>
                    )}
                    <button
                        onClick={handleBootstrapPlates}
                        disabled={bootstrapping}
                        style={{
                            width: '100%', marginTop: 8, padding: '8px 0',
                            borderRadius: 10, border: '1px solid #ddd6fe',
                            fontSize: 12, fontWeight: 600,
                            color: '#7c3aed', background: 'white',
                            cursor: bootstrapping ? 'not-allowed' : 'pointer',
                            opacity: bootstrapping ? 0.6 : 1,
                        }}
                    >
                        {bootstrapping ? t('auto_1a5c2087') : t('auto_cacc566a')}
                    </button>

                    {/* 消化日志：每次消化到底审视了什么、改了什么、往门牌提交了什么 */}
                    <button
                        onClick={async () => {
                            if (!char || digestReports !== null) { setDigestReports(null); return; }
                            try {
                                setDigestReports(await DigestReportDB.getByCharId(char.id));
                            } catch { setDigestReports([]); }
                        }}
                        style={{
                            width: '100%', marginTop: 8, padding: '8px 0',
                            borderRadius: 10, border: '1px solid #bbf7d0',
                            fontSize: 12, fontWeight: 600,
                            color: '#166534', background: 'white', cursor: 'pointer',
                        }}
                    >
                        {digestReports === null ? t('auto_9f1af146') : t('auto_78d61afa')}
                    </button>

                    {digestReports !== null && (
                        <div style={{ marginTop: 10 }}>
                            {digestReports.length === 0 && (
                                <div style={{ fontSize: 11, color: '#9ca3af', textAlign: 'center', padding: '12px 0' }}>{t('auto_e0b22b7a')}</div>
                            )}
                            {digestReports.map(report => {
                                const expanded = expandedReportId === report.id;
                                const outcomeCount = report.outcomes.reduce((s, sec) => s + sec.items.length, 0);
                                const submitCount = report.plateSubmissions.reduce((s, sec) => s + sec.items.length, 0);
                                const examinedCount = report.examined.reduce((s, sec) => s + sec.items.length, 0);
                                const renderSection = (sec: { label: string; items: string[] }, color: string) => (
                                    <div key={sec.label} style={{ marginTop: 6 }}>
                                        <div style={{ fontSize: 10, fontWeight: 700, color }}>{sec.label}</div>
                                        {sec.items.map((it, i) => (
                                            <div key={i} style={{ fontSize: 11, color: '#475569', lineHeight: 1.5, padding: '2px 0 2px 8px', borderLeft: `2px solid ${color}22` }}>{it}</div>
                                        ))}
                                    </div>
                                );
                                return (
                                    <div
                                        key={report.id}
                                        style={{ background: 'white', borderRadius: 10, border: '1px solid #e5e7eb', padding: '8px 10px', marginBottom: 6, cursor: 'pointer' }}
                                        onClick={() => setExpandedReportId(expanded ? null : report.id)}
                                    >
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                                            <span style={{ fontSize: 11, fontWeight: 700, color: '#334155' }}>
                                                {fmtRangeTs(report.createdAt)}
                                                <span style={{ fontWeight: 400, color: '#94a3b8', marginLeft: 6 }}>{report.trigger === 'auto' ? t('auto_4afad877') : t('auto_2a4a4de8')}</span>
                                            </span>
                                            <span style={{ fontSize: 10, color: '#94a3b8' }}>{tx('审视 {examinedCount} · 变化 {outcomeCount} · 提交门牌 {submitCount}', { examinedCount, outcomeCount, submitCount })}</span>
                                        </div>
                                        {expanded && (
                                            <div style={{ marginTop: 4 }} onClick={e => e.stopPropagation()}>
                                                {examinedCount === 0 && outcomeCount === 0 && submitCount === 0 && (
                                                    <div style={{ fontSize: 11, color: '#9ca3af', marginTop: 4 }}>{tx('这次没有待消化的内容')}{report.plateUpdated.length > 0 ? t('auto_f12e2d11') : ''}</div>
                                                )}
                                                {report.examined.map(sec => renderSection(sec, '#0ea5e9'))}
                                                {report.outcomes.map(sec => renderSection(sec, '#16a34a'))}
                                                {report.plateSubmissions.map(sec => renderSection(sec, '#8b5cf6'))}
                                                {report.plateUpdated.length > 0 && (
                                                    <div style={{ fontSize: 10, color: '#8b5cf6', marginTop: 6 }}>{tx('门牌已更新：')}{report.plateUpdated.map(r => (PLATE_TITLES as Record<string, string>)[r] || r).join('、')}
                                                    </div>
                                                )}
                                                {report.plateCloudPending && (
                                                    <div style={{ fontSize: 10, color: '#8b5cf6', marginTop: 6 }}>{t('auto_65d24eea')}</div>
                                                )}
                                                {submitCount > 0 && report.plateUpdated.length === 0 && !report.plateCloudPending && (
                                                    <div style={{ fontSize: 10, color: '#f59e0b', marginTop: 6 }}>{t('auto_803aae2b')}</div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>

                {/* 导出 / 导入记忆：接入外置记忆库、跨设备迁移 */}
                <div style={{ marginTop: 16, background: '#eff6ff', borderRadius: 16, padding: 16, border: '1px solid #bfdbfe' }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: '#1e40af', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Icon name="download" size={14} />
                        <span>{t('auto_8303c2a5')}</span>
                    </div>
                    <div style={{ fontSize: 11, color: '#6b7280', marginBottom: 12, lineHeight: 1.6 }}>{t('auto_b3ba7814')}{' '}<b>{char.name}</b>{' '}{t('auto_53ee8dce')}</div>

                    {/* 是否带向量：长期用同一 embedding 模型就勾上，向量可直接复用免重新向量化 */}
                    <label style={{
                        display: 'flex', alignItems: 'flex-start', gap: 8, cursor: 'pointer',
                        marginBottom: 12, fontSize: 11, color: '#334155', lineHeight: 1.6,
                    }}>
                        <input
                            type="checkbox"
                            checked={exportWithVectors}
                            onChange={e => setExportWithVectors(e.target.checked)}
                            style={{ marginTop: 2, flexShrink: 0, cursor: 'pointer' }}
                        />
                        <span>
                            <b>{t('auto_a29139c8')}</b>{t('auto_976915ec')}<br/>
                            <span style={{ color: '#64748b' }}>{t('auto_52f6c9a4')}<b>{t('auto_1a40845c')}</b>{t('auto_98ce3388')}</span>
                        </span>
                    </label>

                    {exportResult && (
                        <div style={{ fontSize: 12, marginBottom: 8, overflowWrap: 'anywhere', color: exportResult.startsWith('[err]') ? '#dc2626' : exportResult.startsWith('[warn]') ? '#d97706' : '#16a34a' }}>
                            <StatusMessage msg={exportResult} />
                        </div>
                    )}

                    <button
                        onClick={() => void handleExportMemories()}
                        disabled={exporting}
                        style={{
                            width: '100%', padding: '10px 0', borderRadius: 12,
                            border: 'none', fontWeight: 700, fontSize: 13,
                            color: 'white',
                            background: exporting ? '#d4d4d4' : '#2563eb',
                            cursor: exporting ? 'not-allowed' : 'pointer',
                        }}
                    >
                        {exporting ? t('auto_5f413182') : (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                                <Icon name="download" size={13} />
                                <span>{t('auto_fe0231a9')}</span>
                            </span>
                        )}
                    </button>


                    {/* 外部文本搬家：原文清洗后直接向量化、分房间并建链 */}
                    <div style={{ marginTop: 14, paddingTop: 14, borderTop: '1px solid #dbeafe' }}>
                        <div style={{ fontSize: 12, fontWeight: 700, color: '#1e40af', marginBottom: 6 }}>{t('auto_874b44a4')}</div>
                        <div style={{ fontSize: 11, color: '#6b7280', marginBottom: 10, lineHeight: 1.65 }}>{t('auto_0df73824')}<b>{t('auto_a6180ee1')}</b>{t('auto_635b4d2f')}<b>{t('auto_e22be71f')}</b>{t('auto_11d2bf1f')}<b>【{char?.name || t('auto_9723b382')}{tx('】的神经链接记忆档案')}</b>{t('auto_024466ab')}</div>
                        <textarea
                            value={externalMemoryText}
                            onChange={event => setExternalMemoryText(event.target.value)}
                            disabled={externalImporting}
                            placeholder={t('auto_f5e7c35a')}
                            style={{
                                width: '100%',
                                minHeight: 150,
                                resize: 'vertical',
                                borderRadius: 12,
                                border: '1px solid #bfdbfe',
                                background: externalImporting ? '#f8fafc' : 'white',
                                color: '#334155',
                                fontSize: 12,
                                lineHeight: 1.65,
                                padding: 12,
                                outline: 'none',
                            }}
                        />
                        <div style={{
                            fontSize: 10,
                            color: externalLengthInfo.overLimit ? '#dc2626' : '#94a3b8',
                            fontWeight: externalLengthInfo.overLimit ? 700 : 400,
                            textAlign: 'right',
                            margin: '4px 2px 8px',
                        }}>{tx('{p} / {p2} 字（本地统计）', { p: externalLengthInfo.count.toLocaleString(), p2: EXTERNAL_MEMORY_MAX_CHARS.toLocaleString() })}</div>
                        {externalLengthInfo.overLimit && (
                            <div style={{
                                fontSize: 11,
                                lineHeight: 1.65,
                                color: '#92400e',
                                background: '#fffbeb',
                                border: '1px solid #fde68a',
                                borderRadius: 10,
                                padding: 10,
                                marginBottom: 8,
                            }}>
                                {getExternalMemoryOverLimitMessage(externalMemoryText)}
                            </div>
                        )}
                        <details style={{
                            fontSize: 11,
                            color: '#475569',
                            background: '#f8fafc',
                            border: '1px solid #e2e8f0',
                            borderRadius: 10,
                            padding: '8px 10px',
                            marginBottom: 10,
                        }}>
                            <summary style={{ cursor: 'pointer', fontWeight: 700, color: '#475569' }}>{t('auto_e1258d14')}</summary>
                            <div style={{ marginTop: 8, lineHeight: 1.75 }}>
                                <div><b>{t('auto_a1ed442d')}</b>{' '}{tx('只导入当前选中的【')}{char?.name || t('auto_9723b382')}{tx('】，不会串到其他角色。')}</div>
                                <div><b>{t('auto_78625168')}</b>{' '}{t('auto_c67d1880')}</div>
                                <div><b>{t('auto_018143a3')}</b>{' '}{t('auto_cfe9ab2e')}</div>
                                <div><b>{t('auto_e7cd9d7c')}</b>{' '}{t('auto_0f8c6e6e')}</div>
                                <div><b>{t('auto_153f1827')}</b>{' '}{t('auto_25431fcc')}</div>
                                <div><b>{t('auto_61137252')}</b>{' '}{t('auto_b5c776a5')}</div>
                                <div><b>{t('auto_f1c81e3e')}</b>{' '}{t('auto_e5c35d1e')}</div>
                                <div><b>{t('auto_fc030a69')}</b>{' '}{t('auto_ff0defd1')}</div>
                            </div>
                        </details>
                        {externalImportProgress && (
                            <div style={{ fontSize: 11, color: '#2563eb', marginBottom: 8 }}>
                                {externalImportProgress}
                            </div>
                        )}
                        {externalImportResult && (
                            <div style={{
                                fontSize: 12,
                                marginBottom: 8,
                                color: externalImportResult.startsWith('[err]')
                                    ? '#dc2626'
                                    : externalImportResult.startsWith('[warn]') ? '#d97706' : '#16a34a',
                            }}>
                                <StatusMessage msg={externalImportResult} />
                            </div>
                        )}
                        <button
                            onClick={handleExternalMemoryImport}
                            disabled={externalImporting || !externalMemoryText.trim() || externalLengthInfo.overLimit}
                            style={{
                                width: '100%',
                                padding: '10px 0',
                                borderRadius: 12,
                                border: 'none',
                                fontWeight: 700,
                                fontSize: 13,
                                color: 'white',
                                background: externalImporting || !externalMemoryText.trim() || externalLengthInfo.overLimit ? '#cbd5e1' : '#4f46e5',
                                cursor: externalImporting || !externalMemoryText.trim() || externalLengthInfo.overLimit ? 'not-allowed' : 'pointer',
                            }}
                        >
                            {externalImporting
                                ? t('auto_81523ce3')
                                : externalLengthInfo.overLimit ? t('auto_1518ce36') : t('auto_b698678d')}
                        </button>
                    </div>

                    {/* 结构化导入：把本系统导出的 JSON 合并回当前角色（跨设备迁移 / 恢复） */}
                    <div style={{ marginTop: 14, paddingTop: 14, borderTop: '1px solid #dbeafe' }}>
                        <div style={{ fontSize: 11, color: '#6b7280', marginBottom: 10, lineHeight: 1.6 }}>{t('auto_f1fb0eb4')}{' '}<b>{char.name}</b>{t('auto_347e031e')}</div>

                        {importResult && (
                            <div style={{ fontSize: 12, marginBottom: 8, color: importResult.startsWith('[err]') ? '#dc2626' : importResult.startsWith('[warn]') ? '#d97706' : '#16a34a' }}>
                                <StatusMessage msg={importResult} />
                            </div>
                        )}

                        <input
                            ref={importInputRef}
                            type="file"
                            accept="application/json,.json"
                            onChange={handleImportFile}
                            style={{ display: 'none' }}
                        />
                        <button
                            onClick={() => importInputRef.current?.click()}
                            disabled={importing}
                            style={{
                                width: '100%', padding: '10px 0', borderRadius: 12,
                                border: '1px solid #bfdbfe', fontWeight: 700, fontSize: 13,
                                color: '#1d4ed8', background: 'white',
                                cursor: importing ? 'not-allowed' : 'pointer',
                            }}
                        >
                            {importing ? t('auto_de56a0bf') : (
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                                    <Icon name="document" size={13} />
                                    <span>{t('auto_09bc3f6f')}</span>
                                </span>
                            )}
                        </button>
                    </div>
                </div>
                </>)}

                {/* 危险区：一键清空 */}
                {!guideSetup && <MemoryMaintenancePanel key={char?.id || 'global'} config={memoryPalaceConfig} update={updateMemoryPalaceConfig} char={isGlobal ? null : char} userName={userProfile.name} apiConfig={apiConfig} />}
                {isGlobal && !guideSetup && (
                <div style={{ marginTop: 16, background: '#fef2f2', borderRadius: 16, padding: 16, border: '2px solid #fca5a5' }}>
                    <div style={{ fontSize: 12, fontWeight: 800, color: '#991b1b', marginBottom: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Icon name="warning" size={14} />
                        <span>{t('auto_da7ef1da')}</span>
                    </div>
                    <div style={{ fontSize: 11, color: '#7f1d1d', marginBottom: 12, lineHeight: 1.7 }}>{t('auto_0dce1dc5')}{' '}<code>memory_vectors</code>{' '}{t('auto_572b0c0b')}<b>{' '}{t('auto_3812abb8')}</b>
                    </div>

                    {wipeResult && (
                        <div style={{
                            fontSize: 12, marginBottom: 10,
                            color: wipeResult.startsWith('[err]') ? '#dc2626' : '#166534',
                        }}>
                            <StatusMessage msg={wipeResult} />
                        </div>
                    )}

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        <button
                            onClick={() => handleWipeAll(false)}
                            disabled={wiping}
                            style={{
                                width: '100%', padding: '10px 0', borderRadius: 12,
                                border: '1px solid #fecaca', fontWeight: 700, fontSize: 13,
                                color: '#b91c1c', background: 'white',
                                cursor: wiping ? 'not-allowed' : 'pointer',
                            }}
                        >
                            {wiping ? t('auto_e2654567') : (
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                                    <Icon name="trash" size={13} />
                                    <span>{t('auto_b7a09a9c')}</span>
                                </span>
                            )}
                        </button>
                        <button
                            onClick={() => handleWipeAll(true)}
                            disabled={wiping || !remoteVectorConfig?.enabled || !remoteVectorConfig?.initialized}
                            title={
                                !remoteVectorConfig?.enabled ? t('auto_809e999e')
                                : !remoteVectorConfig?.initialized ? t('auto_92e4e36a')
                                : undefined
                            }
                            style={{
                                width: '100%', padding: '10px 0', borderRadius: 12,
                                border: 'none', fontWeight: 700, fontSize: 13,
                                color: 'white',
                                background: (wiping || !remoteVectorConfig?.enabled || !remoteVectorConfig?.initialized)
                                    ? '#d4d4d4' : '#dc2626',
                                cursor: (wiping || !remoteVectorConfig?.enabled || !remoteVectorConfig?.initialized)
                                    ? 'not-allowed' : 'pointer',
                            }}
                        >
                            {wiping ? t('auto_e2654567') : (
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                                    <Icon name="bomb" size={13} />
                                    <span>{t('auto_70d53b71')}</span>
                                </span>
                            )}
                        </button>
                    </div>
                </div>
                )}
            </div>
        );
    }

    // ─── 宫殿概览视图 ────────────────────────────────

    if (view === 'palace' && char) {
        return (
            <div
                key="palace"
                ref={listScrollRef}
                data-mp-scroll-view="palace"
                onScroll={e => { scrollPositionsRef.current.palace = e.currentTarget.scrollTop; }}
                style={{ paddingLeft: 16, paddingRight: 16, paddingBottom: 16, paddingTop: SAFE_PAD_TOP, maxHeight: '100%', overflowY: 'auto' }}
            >
                {/* 标题 + 返回 + 设置 */}
                <div style={{ textAlign: 'center', marginBottom: 20, position: 'relative' }}>
                    {/* 返回（到选角界面）按钮 */}
                    <div style={{ position: 'absolute', left: 0, top: -4 }}>
                        <BackButton onClick={() => setView('picker')} aria-label={t('auto_3bc8523b')} className={MP_BACK_CLS} />
                    </div>
                    {/* 设置齿轮 */}
                    <div
                        onClick={() => setView('settings')}
                        style={{
                            position: 'absolute', right: 0, top: 0,
                            width: 32, height: 32, borderRadius: 10,
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            cursor: 'pointer',
                            background: '#f3f0ff', color: '#7c3aed',
                        }}
                    >
                        <Icon name="settings" size={16} />
                    </div>

                    {/* 角色名（可点击切换） */}
                    <div
                        onClick={() => setShowCharPicker(!showCharPicker)}
                        style={{ fontSize: 18, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}
                    >
                        <TokenImg value={char.avatar} alt="" style={{ width: 24, height: 24, borderRadius: 8, objectFit: 'cover' }} />{tx('{name} 的记忆宫殿', { name: char.name })}<span style={{ fontSize: 10, color: '#9ca3af' }}>▼</span>
                    </div>
                    <div style={{ fontSize: 12, color: '#9ca3af', marginTop: 4 }}>{tx('{totalCount} 条记忆 · {boxCount} 个事件盒 · {length} 个期盼', { totalCount, boxCount, length: anticipations.length })}</div>
                    <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                        <div
                            onClick={openAllMemories}
                            style={{
                                display: 'inline-flex', alignItems: 'center', gap: 5,
                                fontSize: 11, fontWeight: 600, color: '#7c3aed',
                                cursor: 'pointer', padding: '4px 12px',
                                borderRadius: 8, border: '1px solid #e9e5ff',
                                background: '#f8f6ff',
                            }}
                        >
                            <Icon name="list" size={13} />
                            <span>{t('auto_7daf641b')}</span>
                        </div>
                        <div
                            onClick={openAllBoxes}
                            style={{
                                display: 'inline-flex', alignItems: 'center', gap: 5,
                                fontSize: 11, fontWeight: 600, color: '#6366f1',
                                cursor: 'pointer', padding: '4px 12px',
                                borderRadius: 8, border: '1px solid #c7d2fe',
                                background: '#eef2ff',
                            }}
                        >
                            <Icon name="box" size={13} />
                            <span>{t('auto_e8823e6f')}</span>
                        </div>
                    </div>

                    <CharacterHomePages onChange={setView} />
                    {/* 全局搜索 */}
                    <div style={{ marginTop: 12, textAlign: 'left', position: 'relative' }}>
                        <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#9ca3af', display: 'inline-flex', pointerEvents: 'none' }}>
                            <Icon name="search" size={14} />
                        </span>
                        <input
                            type="text"
                            value={globalSearchQuery}
                            onChange={(e) => {
                                const q = e.target.value;
                                setGlobalSearchQuery(q);
                                if (globalSearchTimerRef.current) clearTimeout(globalSearchTimerRef.current);
                                if (q.trim().length < 2) { setGlobalSearchResults([]); return; }
                                globalSearchTimerRef.current = setTimeout(async () => {
                                    const allNodes = await MemoryNodeDB.getByCharId(char!.id);
                                    const keywords = q.trim().toLowerCase().split(/\s+/);
                                    const filtered = allNodes
                                        .filter(n => {
                                            const text = (n.content + ' ' + n.tags.join(' ') + ' ' + n.mood).toLowerCase();
                                            return keywords.every(kw => text.includes(kw));
                                        })
                                        .sort((a, b) => b.importance - a.importance)
                                        .slice(0, 20);
                                    setGlobalSearchResults(filtered);
                                }, 300);
                            }}
                            placeholder={t('auto_070f24e6')}
                            style={{
                                width: '100%', padding: '10px 14px 10px 34px', borderRadius: 12,
                                border: '1px solid #e5e7eb', background: '#f9fafb',
                                fontSize: 13, outline: 'none', boxSizing: 'border-box',
                            }}
                        />
                    </div>

                    {/* 角色切换面板 */}
                    {showCharPicker && (
                        <div style={{
                            marginTop: 12, padding: 8, borderRadius: 12,
                            border: '1px solid #e5e7eb', backgroundColor: 'white',
                            textAlign: 'left', boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
                        }}>
                            {characters.map(c => (
                                <div
                                    key={c.id}
                                    onClick={() => handleSwitchChar(c.id)}
                                    style={{
                                        display: 'flex', alignItems: 'center', gap: 10,
                                        padding: '8px 10px', borderRadius: 8, cursor: 'pointer',
                                        backgroundColor: c.id === activeCharacterId ? '#f3f0ff' : 'transparent',
                                    }}
                                >
                                    <TokenImg value={c.avatar} alt="" style={{ width: 32, height: 32, borderRadius: 10, objectFit: 'cover' }} />
                                    <div>
                                        <div style={{ fontSize: 13, fontWeight: 600 }}>{c.name}</div>
                                        <div style={{ fontSize: 10, color: '#9ca3af' }}>
                                            {(c as any).memoryPalaceEnabled ? t('auto_25d28431') : t('auto_8bb38ef0')}
                                        </div>
                                    </div>
                                    {c.id === activeCharacterId && (
                                        <span style={{ marginLeft: 'auto', color: '#7c3aed', display: 'inline-flex' }}>
                                            <Icon name="check" size={14} />
                                        </span>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}

                    {/* Embedding 配置警告 */}
                    {!hasEmbeddingConfig && (
                        <div
                            onClick={() => setView('globalSettings')}
                            style={{
                                marginTop: 12, padding: '8px 12px', borderRadius: 10,
                                background: '#fef3c7', border: '1px solid #fde68a',
                                fontSize: 12, color: '#92400e', cursor: 'pointer',
                                display: 'flex', alignItems: 'center', gap: 6,
                            }}
                        >
                            <Icon name="warning" size={14} />
                            <span>{t('auto_56e8993f')}</span>
                        </div>
                    )}
                </div>

                {/* 便利贴置顶 */}
                {pinnedNodes.length > 0 && !globalSearchQuery.trim() && (
                    <div style={{ marginBottom: 16 }}>
                        <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
                            <Icon name="pin" size={14} />
                            <span>{t('auto_a61b972d')}</span>
                        </div>
                        {pinnedNodes.map(node => {
                            const daysLeft = Math.ceil((node.pinnedUntil! - Date.now()) / (24 * 60 * 60 * 1000));
                            const color = ROOM_COLORS[node.room];
                            return (
                                <div key={node.id} style={{
                                    padding: '10px 12px', borderRadius: 10, marginBottom: 6,
                                    border: '1px solid #fde68a', background: '#fffbeb',
                                    display: 'flex', alignItems: 'flex-start', gap: 8,
                                }}>
                                    <div style={{ flex: 1, cursor: 'pointer' }} onClick={() => openMemory(node, 'palace')}>
                                        <div style={{ fontSize: 13, lineHeight: 1.5, color: '#1f2937' }}>
                                            <MemoryTimeText node={node} enabled={memoryPalaceConfig.relativeTimeAnnotations === true} maxLength={80} />
                                        </div>
                                        <div style={{ fontSize: 10, color: '#92400e', marginTop: 4, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                            <RoomIcon room={node.room} size={12} style={{ color: ROOM_COLORS[node.room] }} />
                                            <span>{tx('{p} · 剩余 {daysLeft} 天', { p: getRoomLabel(node.room, userProfile?.name), daysLeft })}</span>
                                        </div>
                                    </div>
                                    <button
                                        onClick={async () => {
                                            const updated = { ...node, pinnedUntil: null };
                                            await MemoryNodeDB.save(updated);
                                            setPinnedNodes(prev => prev.filter(n => n.id !== node.id));
                                        }}
                                        style={{
                                            flexShrink: 0, padding: '4px 8px', borderRadius: 6,
                                            border: '1px solid #fde68a', background: 'white',
                                            fontSize: 10, color: '#92400e', cursor: 'pointer',
                                        }}
                                    >{t('auto_cfb5cd4d')}</button>
                                </div>
                            );
                        })}
                    </div>
                )}

                {/* 搜索结果 or 七个房间 */}
                {globalSearchQuery.trim().length >= 2 ? (
                    <div style={{ marginBottom: 20 }}>
                        <div style={{ fontSize: 12, color: '#9ca3af', marginBottom: 8 }}>
                            {globalSearchResults.length > 0
                                ? t('auto_241f1c29').split('{length}').join(String(globalSearchResults.length))
                                : t('auto_a065e87e')}
                        </div>
                        {globalSearchResults.map(node => {
                            const color = ROOM_COLORS[node.room];
                            return (
                                <div
                                    key={node.id}
                                    onClick={() => openMemory(node, 'palace')}
                                    style={{
                                        padding: '10px 12px', borderRadius: 10, marginBottom: 6,
                                        border: `1px solid ${color}33`, background: `${color}08`,
                                        cursor: 'pointer',
                                    }}
                                >
                                    <div style={{ fontSize: 13, lineHeight: 1.5, color: '#1f2937' }}>
                                        <MemoryTimeText node={node} enabled={memoryPalaceConfig.relativeTimeAnnotations === true} maxLength={100} />
                                    </div>
                                    <div style={{ fontSize: 10, color: '#9ca3af', marginTop: 4, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                                            <RoomIcon room={node.room} size={12} style={{ color: ROOM_COLORS[node.room] }} />
                                            {getRoomLabel(node.room, userProfile?.name)}
                                        </span>
                                        <span>{new Date(node.createdAt).toLocaleDateString('zh-CN')}</span>
                                        <span style={{ color }}>{'★'.repeat(Math.min(node.importance, 5))}</span>
                                        <span>{node.mood}</span>
                                    </div>
                                    {node.tags.length > 0 && (
                                        <div style={{ marginTop: 4, display: 'flex', gap: 3, flexWrap: 'wrap' }}>
                                            {node.tags.map((t: string) => (
                                                <span key={t} style={{
                                                    fontSize: 9, padding: '1px 6px', borderRadius: 4,
                                                    backgroundColor: `${color}18`, color,
                                                }}>{t}</span>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                ) : (
                    <>
                        {/* 七个房间 */}
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 20 }}>
                            {(Object.keys(ROOM_CONFIGS) as MemoryRoom[]).map(room => {
                                const config = ROOM_CONFIGS[room];
                                const count = roomCounts[room] || 0;
                                const color = ROOM_COLORS[room];
                                return (
                                    <div
                                        key={room}
                                        onClick={() => openRoom(room)}
                                        style={{
                                            padding: 14,
                                            borderRadius: 12,
                                            border: `1px solid ${color}33`,
                                            backgroundColor: `${color}11`,
                                            cursor: 'pointer',
                                            transition: 'transform 0.15s',
                                        }}
                                    >
                                        <div style={{ marginBottom: 6, color }}><RoomIcon room={room} size={26} /></div>
                                        <div style={{ fontSize: 14, fontWeight: 600, color }}>{getRoomLabel(room, userProfile?.name)}</div>
                                        <div style={{ fontSize: 11, color: '#9ca3af', marginTop: 2 }}>{config.description}</div>
                                        <div style={{ fontSize: 20, fontWeight: 700, marginTop: 8, color }}>
                                            {count}
                                            <span style={{ fontSize: 11, fontWeight: 400, color: '#9ca3af', marginLeft: 4 }}>
                                                {config.capacity ? `/ ${config.capacity}` : t('auto_bce2ef61')}
                                            </span>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </>
                )}

                {/* 期盼区 */}
                {anticipations.length > 0 && (
                    <div style={{ marginBottom: 16 }}>
                        <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
                            <Icon name="sunrise" size={14} />
                            <span>{t('auto_ec765b04')}</span>
                            <span style={{ marginLeft: 'auto', fontSize: 10, color: '#9ca3af', fontWeight: 400 }}>{t('auto_99c7605d')}</span>
                        </div>
                        {anticipations.map((ant: Anticipation) => (
                            <div
                                key={ant.id}
                                onPointerDown={(e) => startAnticipationLongPress(e, ant)}
                                onPointerMove={moveAnticipationLongPress}
                                onPointerUp={cancelAnticipationLongPress}
                                onPointerCancel={cancelAnticipationLongPress}
                                onPointerLeave={cancelAnticipationLongPress}
                                onContextMenu={(e) => {
                                    e.preventDefault();
                                    openAnticipationEditor(ant);
                                }}
                                style={{
                                padding: 10, borderRadius: 8, marginBottom: 6,
                                backgroundColor: ant.status === 'fulfilled' ? '#ecfdf5' :
                                    ant.status === 'disappointed' ? '#fef2f2' : '#fefce8',
                                fontSize: 13, display: 'flex', alignItems: 'flex-start', gap: 6,
                                cursor: 'pointer', userSelect: 'none', touchAction: 'pan-y',
                            }}>
                                <span style={{ display: 'inline-flex', color:
                                    ant.status === 'active' ? '#7c3aed' :
                                    ant.status === 'anchor' ? '#6b7280' :
                                    ant.status === 'fulfilled' ? '#16a34a' : '#ef4444'
                                }}>
                                    <Icon
                                        name={ant.status === 'active' ? 'sparkle' :
                                            ant.status === 'anchor' ? 'lock' :
                                            ant.status === 'fulfilled' ? 'celebrate' : 'broken-heart'}
                                        size={14}
                                    />
                                </span>
                                <div style={{ minWidth: 0, flex: 1 }}>
                                    <div style={{ lineHeight: 1.5, color: '#1f2937', whiteSpace: 'pre-wrap' }}>{ant.content}</div>
                                    <div style={{ fontSize: 11, color: '#9ca3af', marginTop: 2 }}>
                                        {new Date(ant.createdAt).toLocaleDateString('zh-CN')} · {{ active: '期盼中', anchor: '长期挂念', fulfilled: '已实现', disappointed: '已落空' }[ant.status] || ant.status}
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {editingAnticipation && (
                    <div
                        onClick={() => {
                            if (!savingAnticipation) {
                                setEditingAnticipation(null);
                                setAnticipationDraft('');
                            }
                        }}
                        style={{
                            position: 'fixed', inset: 0, zIndex: 120,
                            background: 'rgba(15,23,42,0.42)', backdropFilter: 'blur(4px)',
                            display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
                            padding: 16,
                        }}
                    >
                        <div
                            onClick={e => e.stopPropagation()}
                            style={{
                                width: '100%', maxWidth: 520, padding: 18,
                                borderRadius: 22, background: 'white',
                                boxShadow: '0 18px 50px rgba(15,23,42,0.22)',
                            }}
                        >
                            <div style={{ fontSize: 16, fontWeight: 700, color: '#1f2937' }}>{t('auto_e3d53e99')}</div>
                            <div style={{ fontSize: 11, color: '#9ca3af', marginTop: 3, marginBottom: 12 }}>{t('auto_4819387b')}</div>
                            <textarea
                                autoFocus
                                value={anticipationDraft}
                                onChange={e => setAnticipationDraft(e.target.value)}
                                rows={5}
                                maxLength={2000}
                                style={{
                                    width: '100%', boxSizing: 'border-box', resize: 'vertical',
                                    border: '1px solid #e5e7eb', borderRadius: 14,
                                    background: '#fffbeb', color: '#1f2937',
                                    fontSize: 14, lineHeight: 1.6, padding: 12, outline: 'none',
                                }}
                            />
                            <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
                                <button
                                    onClick={handleDeleteAnticipation}
                                    disabled={savingAnticipation}
                                    style={{
                                        padding: '10px 14px', borderRadius: 12,
                                        border: '1px solid #fecaca', background: '#fef2f2',
                                        color: '#dc2626', fontWeight: 700, cursor: 'pointer',
                                    }}
                                >{t('auto_3755f56f')}</button>
                                <button
                                    onClick={() => {
                                        setEditingAnticipation(null);
                                        setAnticipationDraft('');
                                    }}
                                    disabled={savingAnticipation}
                                    style={{
                                        marginLeft: 'auto', padding: '10px 16px', borderRadius: 12,
                                        border: '1px solid #e5e7eb', background: 'white',
                                        color: '#6b7280', fontWeight: 600, cursor: 'pointer',
                                    }}
                                >{t('cancel')}</button>
                                <button
                                    onClick={handleSaveAnticipation}
                                    disabled={savingAnticipation || !anticipationDraft.trim()}
                                    style={{
                                        padding: '10px 18px', borderRadius: 12,
                                        border: 'none', background: '#7c3aed',
                                        color: 'white', fontWeight: 700, cursor: 'pointer',
                                        opacity: savingAnticipation || !anticipationDraft.trim() ? 0.5 : 1,
                                    }}
                                >
                                    {savingAnticipation ? t('auto_6644f061') : t('save')}
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        );
    }

    const renderSelectionToolbar = (visibleNodes: MemoryNode[]) => {
        if (!selectMode) return null;
        const selectedList = visibleNodes.filter(n => selectedIds.has(n.id));
        const allSelected = visibleNodes.length > 0 && selectedList.length === visibleNodes.length;
        const placeholders = getSharedDatePlaceholders(selectedList);
        const busy = deleting || updatingDates;

        return (
            <div style={{
                padding: '10px 12px', borderRadius: 10, marginBottom: 12,
                background: '#f8f6ff', border: '1px solid #ddd6fe',
                display: 'flex', flexDirection: 'column', gap: 10,
            }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <div style={{ fontSize: 12, color: '#4c1d95', fontWeight: 600 }}>{tx('已选 {size} 条', { size: selectedIds.size })}<span
                            onClick={() => {
                                if (busy) return;
                                setSelectedIds(allSelected ? new Set() : new Set(visibleNodes.map(n => n.id)));
                            }}
                            style={{ marginLeft: 8, color: '#6b7280', fontWeight: 500, cursor: busy ? 'default' : 'pointer', textDecoration: 'underline' }}
                        >
                            {allSelected ? t('auto_a6d3de0e') : t('auto_3e44b2a9')}
                        </span>
                    </div>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                        <button
                            type="button"
                            onClick={() => setBatchDateOpen(v => !v)}
                            disabled={busy}
                            style={{
                                display: 'inline-flex', alignItems: 'center', gap: 4,
                                padding: '4px 10px', borderRadius: 8,
                                border: batchDateOpen ? '1px solid #7c3aed' : '1px solid #c4b5fd',
                                fontSize: 12, fontWeight: 700,
                                color: batchDateOpen ? 'white' : '#6d28d9',
                                background: batchDateOpen ? '#7c3aed' : 'white',
                                cursor: busy ? 'not-allowed' : 'pointer',
                            }}
                        >
                            <Icon name="calendar" size={13} />
                            <span>{t('auto_f4a418a5')}</span>
                        </button>
                        <button
                            type="button"
                            onClick={handleBatchDelete}
                            disabled={selectedIds.size === 0 || busy}
                            style={{
                                padding: '4px 10px', borderRadius: 8, border: 'none',
                                fontSize: 12, fontWeight: 700,
                                color: 'white', background: selectedIds.size > 0 && !busy ? '#dc2626' : '#d4d4d4',
                                cursor: selectedIds.size > 0 && !busy ? 'pointer' : 'not-allowed',
                            }}
                        >
                            {deleting ? t('auto_6f941d67') : t('auto_9233f8dc').split('{size}').join(String(selectedIds.size))}
                        </button>
                    </div>
                </div>

                {batchDateOpen && (
                    <div style={{
                        paddingTop: 10, borderTop: '1px solid #ede9fe',
                        display: 'flex', flexDirection: 'column', gap: 8,
                    }}>
                        <div style={{ fontSize: 11, color: '#6b7280' }}>{t('auto_f7b3fbc2')}</div>
                        <PartialDateFields
                            value={batchDateDraft}
                            onChange={setBatchDateDraft}
                            placeholders={placeholders}
                            disabled={busy}
                            ariaPrefix={tx('批量记忆')}
                        />
                        <div style={{ display: 'flex', gap: 8 }}>
                            <button
                                type="button"
                                onClick={handleBatchUpdateDate}
                                disabled={selectedIds.size === 0 || busy}
                                style={{
                                    flex: 1, padding: '7px 0', borderRadius: 8, border: 'none',
                                    fontSize: 12, fontWeight: 700, color: 'white',
                                    background: selectedIds.size > 0 && !busy ? '#7c3aed' : '#d4d4d4',
                                    cursor: selectedIds.size > 0 && !busy ? 'pointer' : 'not-allowed',
                                }}
                            >
                                {updatingDates ? t('auto_d70d4250') : t('auto_cc3c0fd3').split('{size}').join(String(selectedIds.size))}
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setBatchDateOpen(false);
                                    setBatchDateDraft(EMPTY_PARTIAL_DATE_DRAFT);
                                }}
                                disabled={busy}
                                style={{
                                    padding: '7px 12px', borderRadius: 8,
                                    border: '1px solid #d1d5db', background: 'white',
                                    fontSize: 12, fontWeight: 600, color: '#6b7280',
                                    cursor: busy ? 'not-allowed' : 'pointer',
                                }}
                            >{t('auto_5d581564')}</button>
                        </div>
                    </div>
                )}
            </div>
        );
    };

    // ─── 全部记忆视图 ────────────────────────────────

    if (view === 'all') {
        const sorted = [...allNodes].sort((a, b) => {
            const dir = allSortDir === 'desc' ? -1 : 1;
            if (allSortBy === 'time') return dir * (a.createdAt - b.createdAt);
            return dir * (a.importance - b.importance);
        });

        return (
            <div
                key="all"
                ref={listScrollRef}
                data-mp-scroll-view="all"
                onScroll={e => { scrollPositionsRef.current.all = e.currentTarget.scrollTop; }}
                style={{ paddingLeft: 16, paddingRight: 16, paddingBottom: 16, paddingTop: SAFE_PAD_TOP, maxHeight: '100%', overflowY: 'auto' }}
            >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                    <BackButton onClick={() => { resetSelectionState(false); setView('palace'); }} aria-label={t('auto_d1468ee0')} className={MP_BACK_CLS} />
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span style={{ fontSize: 12, color: '#9ca3af' }}>{tx('{length} 条记忆', { length: allNodes.length })}</span>
                        {allNodes.length > 0 && (
                            <span
                                onClick={() => resetSelectionState(!selectMode)}
                                style={{ fontSize: 12, color: selectMode ? '#7c3aed' : '#6b7280', cursor: 'pointer', fontWeight: 600 }}
                            >
                                {selectMode ? t('auto_f02e9439') : t('auto_70b20820')}
                            </span>
                        )}
                    </div>
                </div>

                <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Icon name="list" size={18} />
                    <span>{t('auto_bf055ca2')}</span>
                </div>

                {/* 排序控制 */}
                <div style={{ display: 'flex', gap: 6, marginBottom: 14, flexWrap: 'wrap', alignItems: 'center' }}>
                    <span style={{ fontSize: 11, color: '#6b7280' }}>{t('auto_510b0096')}</span>
                    {(['time', 'importance'] as const).map(s => (
                        <button
                            key={s}
                            onClick={() => setAllSortBy(s)}
                            style={{
                                padding: '3px 10px', borderRadius: 6, fontSize: 11, fontWeight: 600,
                                border: allSortBy === s ? '2px solid #7c3aed' : '1px solid #d4d4d4',
                                background: allSortBy === s ? '#f3f0ff' : 'white',
                                color: allSortBy === s ? '#7c3aed' : '#6b7280',
                                cursor: 'pointer',
                            }}
                        >
                            {s === 'time' ? t('auto_89b4aa63') : t('auto_77260619')}
                        </button>
                    ))}
                    <button
                        onClick={() => setAllSortDir(d => d === 'desc' ? 'asc' : 'desc')}
                        style={{
                            padding: '3px 10px', borderRadius: 6, fontSize: 11, fontWeight: 600,
                            border: '1px solid #d4d4d4', background: 'white', color: '#6b7280',
                            cursor: 'pointer',
                        }}
                    >
                        {allSortDir === 'desc' ? t('auto_1f482fd3') : t('auto_873dcc36')}
                    </button>
                </div>

                {renderSelectionToolbar(sorted)}

                {sorted.length === 0 ? (
                    <div style={{ textAlign: 'center', color: '#9ca3af', padding: 40, fontSize: 13 }}>{t('auto_7b3807d1')}</div>
                ) : (
                    sorted.map((node: MemoryNode) => (
                        <div
                            key={node.id}
                            onClick={() => selectMode ? toggleSelect(node.id) : openMemory(node, 'all')}
                            style={{
                                padding: 12, borderRadius: 10, marginBottom: 8,
                                border: `1px solid ${selectMode && selectedIds.has(node.id) ? '#7c3aed' : '#e5e7eb'}`,
                                cursor: 'pointer',
                                backgroundColor: selectMode && selectedIds.has(node.id) ? '#f5f3ff' : '#fafafa',
                            }}
                        >
                            {selectMode && (
                                <div style={{ float: 'right', marginLeft: 8, color: selectedIds.has(node.id) ? '#7c3aed' : '#9ca3af', display: 'inline-flex' }}>
                                    <Icon name={selectedIds.has(node.id) ? 'square-check' : 'square'} size={16} />
                                </div>
                            )}
                            <div style={{ fontSize: 13, lineHeight: 1.5 }}><MemoryTimeText node={node} enabled={memoryPalaceConfig.relativeTimeAnnotations === true} /></div>
                            <div style={{ fontSize: 11, color: '#9ca3af', marginTop: 6, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                                    <RoomIcon room={node.room} size={12} style={{ color: ROOM_COLORS[node.room] }} />
                                    {getRoomLabel(node.room, userProfile?.name)}
                                </span>
                                <span>{tx('重要性: {importance}', { importance: node.importance })}</span>
                                <span>{node.mood}</span>
                                <span>{new Date(node.createdAt).toLocaleDateString('zh-CN')}</span>
                                <span>{tx('访问 {accessCount} 次', { accessCount: node.accessCount })}</span>
                            </div>
                            {node.tags.length > 0 && (
                                <div style={{ marginTop: 4, display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                                    {node.tags.map((t: string) => (
                                        <span key={t} style={{
                                            fontSize: 10, padding: '1px 6px', borderRadius: 4,
                                            backgroundColor: '#f3f0ff', color: '#7c3aed',
                                        }}>{t}</span>
                                    ))}
                                </div>
                            )}
                        </div>
                    ))
                )}
            </div>
        );
    }

    // ─── 事件盒列表视图 ────────────────────────────────

    if (view === 'boxes') {
        return (
            <div
                key="boxes"
                ref={listScrollRef}
                data-mp-scroll-view="boxes"
                onScroll={e => { scrollPositionsRef.current.boxes = e.currentTarget.scrollTop; }}
                style={{ paddingLeft: 16, paddingRight: 16, paddingBottom: 16, paddingTop: SAFE_PAD_TOP, maxHeight: '100%', overflowY: 'auto' }}
            >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                    <BackButton onClick={() => { setView('palace'); }} aria-label={t('auto_d1468ee0')} className={MP_BACK_CLS} />
                    <div style={{ fontSize: 12, color: '#9ca3af' }}>{tx('{length} 个事件盒', { length: allBoxes.length })}</div>
                </div>

                <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 6, display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Icon name="box" size={18} />
                    <span>{t('auto_361c74a6')}</span>
                </div>
                <div style={{ fontSize: 11, color: '#9ca3af', marginBottom: 14 }}>{t('auto_a8e0fa55')}</div>

                {allBoxes.length === 0 ? (
                    <div style={{ textAlign: 'center', color: '#9ca3af', padding: 40, fontSize: 13 }}>{t('auto_5d5e9b48')}</div>
                ) : (
                    allBoxes.map(box => {
                        const expanded = expandedBoxId === box.id;
                        const members = boxMembers[box.id];
                        return (
                            <div
                                key={box.id}
                                style={{
                                    borderRadius: 12, marginBottom: 10,
                                    border: '1px solid #c7d2fe',
                                    background: expanded ? '#f5f7ff' : '#fafbff',
                                    overflow: 'hidden',
                                }}
                            >
                                <div
                                    onClick={() => toggleBoxExpand(box)}
                                    style={{ padding: 12, cursor: 'pointer' }}
                                >
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                        <div style={{ fontSize: 14, fontWeight: 700, color: '#3730a3', flex: 1, display: 'flex', alignItems: 'center', gap: 6 }}>
                                            <Icon name="box" size={14} />
                                            <span>{box.name || t('auto_35563060')}</span>
                                            {box.sealed && <span style={{ fontSize: 10, marginLeft: 4, padding: '1px 6px', borderRadius: 4, background: '#fef3c7', color: '#92400e' }}>{t('auto_cc5e3b75')}</span>}
                                        </div>
                                        <button
                                            onClick={(e) => { e.stopPropagation(); editingBoxId === box.id ? cancelEditBoxMeta() : startEditBoxMeta(box); }}
                                            title={t('auto_50a7122c')}
                                            style={{
                                                display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                                                width: 24, height: 24, borderRadius: 6, flexShrink: 0,
                                                border: '1px solid #c7d2fe',
                                                background: editingBoxId === box.id ? '#e0e7ff' : '#fff',
                                                color: '#6366f1', cursor: 'pointer', padding: 0,
                                            }}
                                        >
                                            <Icon name="pencil" size={12} />
                                        </button>
                                        <div style={{ fontSize: 11, color: '#6366f1' }}>{expanded ? '▲' : '▼'}</div>
                                    </div>
                                    {box.tags.length > 0 && (
                                        <div style={{ marginTop: 6, display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                                            {box.tags.slice(0, 6).map(t => (
                                                <span key={t} style={{
                                                    fontSize: 10, padding: '1px 6px', borderRadius: 4,
                                                    backgroundColor: '#e0e7ff', color: '#4338ca',
                                                }}>{t}</span>
                                            ))}
                                        </div>
                                    )}
                                    <div style={{ fontSize: 10, color: '#6b7280', marginTop: 6, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                                        <span>{tx('近期 {length}', { length: box.liveMemoryIds.length })}</span>
                                        <span>{tx('已合入总结 {length}', { length: box.archivedMemoryIds.length })}</span>
                                        {box.compressionCount > 0 && <span>{tx('压缩 {compressionCount} 次', { compressionCount: box.compressionCount })}</span>}
                                        <span>{tx('更新')}{' '}{new Date(box.updatedAt).toLocaleDateString('zh-CN')}</span>
                                    </div>
                                </div>

                                {editingBoxId === box.id && (
                                    <div style={{ padding: '0 12px 12px', borderTop: '1px solid #e0e7ff' }}>
                                        <div style={{ fontSize: 10, color: '#6b7280', margin: '10px 0 8px', lineHeight: 1.5 }}>{t('auto_37b79b9e')}</div>
                                        <label style={{ fontSize: 11, fontWeight: 600, color: '#4338ca' }}>{t('auto_bc1341d0')}</label>
                                        <input
                                            value={boxNameDraft}
                                            onChange={e => setBoxNameDraft(e.target.value)}
                                            placeholder={t('auto_da8be469')}
                                            maxLength={40}
                                            style={{
                                                width: '100%', boxSizing: 'border-box', marginTop: 4, marginBottom: 10,
                                                padding: '6px 8px', borderRadius: 6, border: '1px solid #c7d2fe',
                                                fontSize: 13, outline: 'none',
                                            }}
                                        />
                                        <label style={{ fontSize: 11, fontWeight: 600, color: '#4338ca' }}>{t('auto_33bc2b07')}</label>
                                        <input
                                            value={boxTagsDraft}
                                            onChange={e => setBoxTagsDraft(e.target.value)}
                                            placeholder={t('auto_4599a37f')}
                                            style={{
                                                width: '100%', boxSizing: 'border-box', marginTop: 4, marginBottom: 10,
                                                padding: '6px 8px', borderRadius: 6, border: '1px solid #c7d2fe',
                                                fontSize: 13, outline: 'none',
                                            }}
                                        />
                                        <div style={{ display: 'flex', gap: 8 }}>
                                            <button
                                                onClick={() => handleSaveBoxMeta(box)}
                                                disabled={savingBox}
                                                style={{
                                                    display: 'inline-flex', alignItems: 'center', gap: 4,
                                                    fontSize: 12, padding: '5px 12px', borderRadius: 6, border: 'none',
                                                    background: '#6366f1', color: '#fff',
                                                    cursor: savingBox ? 'default' : 'pointer', opacity: savingBox ? 0.6 : 1,
                                                }}
                                            >
                                                <Icon name="check" size={12} />
                                                <span>{savingBox ? t('auto_6644f061') : t('save')}</span>
                                            </button>
                                            <button
                                                onClick={cancelEditBoxMeta}
                                                disabled={savingBox}
                                                style={{
                                                    display: 'inline-flex', alignItems: 'center', gap: 4,
                                                    fontSize: 12, padding: '5px 12px', borderRadius: 6,
                                                    border: '1px solid #d1d5db', background: '#fff', color: '#6b7280',
                                                    cursor: savingBox ? 'default' : 'pointer',
                                                }}
                                            >
                                                <Icon name="x" size={12} />
                                                <span>{t('cancel')}</span>
                                            </button>
                                        </div>
                                    </div>
                                )}

                                {expanded && members && (
                                    <div style={{ padding: '0 12px 12px', borderTop: '1px solid #e0e7ff' }}>
                                        {(members.live.length > 0 || members.archived.length > 0) && (
                                            <div style={{
                                                marginTop: 10, padding: '9px 10px', borderRadius: 8,
                                                border: '1px solid #c7d2fe', background: '#eef2ff',
                                                display: 'flex', alignItems: 'center', gap: 10,
                                            }}>
                                                <div style={{ flex: 1, minWidth: 0, fontSize: 10, lineHeight: 1.45, color: '#6366f1' }}>{tx('从全部 {p} 条原始记忆重做总结，并重新生成语义向量', { p: members.live.length + members.archived.length })}</div>
                                                <button
                                                    onClick={(e) => { e.stopPropagation(); handleRegenerateBoxSummary(box); }}
                                                    disabled={regeneratingBoxId !== null}
                                                    title={t('auto_7a38f184')}
                                                    style={{
                                                        display: 'inline-flex', alignItems: 'center', gap: 4,
                                                        flexShrink: 0, padding: '5px 9px', borderRadius: 7,
                                                        border: '1px solid #a5b4fc', background: '#fff',
                                                        color: '#4f46e5', fontSize: 10, fontWeight: 700,
                                                        cursor: regeneratingBoxId !== null ? 'wait' : 'pointer',
                                                        opacity: regeneratingBoxId !== null && regeneratingBoxId !== box.id ? 0.5 : 1,
                                                    }}
                                                >
                                                    <Icon name="refresh" size={11} />
                                                    <span>{regeneratingBoxId === box.id ? t('auto_7710a504') : t('auto_dc49b7de')}</span>
                                                </button>
                                            </div>
                                        )}
                                        {members.summary && (
                                            <div
                                                onClick={() => openMemory(members.summary!, 'boxes')}
                                                style={{
                                                    marginTop: 10, padding: 10, borderRadius: 8,
                                                    border: '1px solid #fcd34d', background: '#fef3c7',
                                                    cursor: 'pointer',
                                                }}
                                            >
                                                <div style={{ fontSize: 10, color: '#92400e', marginBottom: 4, display: 'flex', alignItems: 'center', gap: 4 }}>
                                                    <Icon name="sparkle" size={11} />
                                                    <span>{t('auto_88aaf085')}</span>
                                                </div>
                                                <div style={{ fontSize: 12, lineHeight: 1.5, color: '#1f2937' }}>
                                                    {members.summary.content.length > 120 ? members.summary.content.slice(0, 120) + '...' : members.summary.content}
                                                </div>
                                            </div>
                                        )}

                                        {members.live.length > 0 && (
                                            <>
                                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 10, marginBottom: 4 }}>
                                                    <div style={{ fontSize: 10, fontWeight: 600, color: '#6366f1', display: 'flex', alignItems: 'center', gap: 4 }}>
                                                        <Icon name="box" size={11} />
                                                        <span>{tx('近期片段（{length}）', { length: members.live.length })}</span>
                                                        {members.live.length >= 15 && (
                                                            <span style={{ marginLeft: 4, fontSize: 9, color: '#b91c1c', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                                                                <Icon name="warning" size={10} />
                                                                <span>{t('auto_9c2f23c6')}</span>
                                                            </span>
                                                        )}
                                                    </div>
                                                    <button
                                                        onClick={(e) => { e.stopPropagation(); handleUnbindAllLive(box); }}
                                                        style={{
                                                            fontSize: 10, padding: '3px 8px', borderRadius: 6,
                                                            border: '1px solid #fecaca', background: '#fef2f2', color: '#b91c1c',
                                                            cursor: 'pointer',
                                                        }}
                                                        title={t('auto_8224f3bc')}
                                                    >{t('auto_2ef6b5db')}</button>
                                                </div>
                                                {members.live.map(n => (
                                                    <div
                                                        key={n.id}
                                                        onClick={() => openMemory(n, 'boxes')}
                                                        style={{
                                                            padding: 8, borderRadius: 8, marginBottom: 4,
                                                            border: '1px solid #e0e7ff', background: 'white',
                                                            cursor: 'pointer',
                                                        }}
                                                    >
                                                        <div style={{ fontSize: 12, lineHeight: 1.5, color: '#1f2937' }}>
                                                            <MemoryTimeText node={n} enabled={memoryPalaceConfig.relativeTimeAnnotations === true} maxLength={80} />
                                                        </div>
                                                        <div style={{ fontSize: 10, color: '#9ca3af', marginTop: 3, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                                            <RoomIcon room={n.room} size={11} style={{ color: ROOM_COLORS[n.room] }} />
                                                            <span>{getRoomLabel(n.room, userProfile?.name)} · {new Date(n.createdAt).toLocaleDateString('zh-CN')}</span>
                                                        </div>
                                                    </div>
                                                ))}
                                            </>
                                        )}

                                        {members.archived.length > 0 && (
                                            <>
                                                <div style={{ fontSize: 10, fontWeight: 600, color: '#9ca3af', marginTop: 10, marginBottom: 4, display: 'flex', alignItems: 'center', gap: 4 }}>
                                                    <Icon name="moon" size={11} />
                                                    <span>{tx('已归档（{length}）', { length: members.archived.length })}</span>
                                                </div>
                                                {members.archived.map(n => (
                                                    <div
                                                        key={n.id}
                                                        onClick={() => openMemory(n, 'boxes')}
                                                        style={{
                                                            padding: 8, borderRadius: 8, marginBottom: 4,
                                                            border: '1px solid #e5e7eb', background: '#f9fafb',
                                                            cursor: 'pointer', opacity: 0.75,
                                                            position: 'relative',
                                                        }}
                                                    >
                                                        <div style={{ fontSize: 12, lineHeight: 1.5, color: '#4b5563', paddingRight: 56 }}>
                                                            <MemoryTimeText node={n} enabled={memoryPalaceConfig.relativeTimeAnnotations === true} maxLength={80} />
                                                        </div>
                                                        <div style={{ fontSize: 10, color: '#9ca3af', marginTop: 3, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                                            <RoomIcon room={n.room} size={11} style={{ color: ROOM_COLORS[n.room] }} />
                                                            <span>{getRoomLabel(n.room, userProfile?.name)} · {new Date(n.createdAt).toLocaleDateString('zh-CN')}</span>
                                                        </div>
                                                        <button
                                                            onClick={(e) => { e.stopPropagation(); handleReviveArchived(box, n); }}
                                                            title={t('auto_2e5da5ff')}
                                                            style={{
                                                                position: 'absolute', top: 6, right: 6,
                                                                fontSize: 10, padding: '3px 8px', borderRadius: 6,
                                                                border: '1px solid #bbf7d0', background: '#f0fdf4', color: '#15803d',
                                                                fontWeight: 600, cursor: 'pointer',
                                                            }}
                                                        >
                                                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                                                                <Icon name="sparkle" size={10} />
                                                                <span>{t('auto_ad6906d7')}</span>
                                                            </span>
                                                        </button>
                                                    </div>
                                                ))}
                                            </>
                                        )}

                                        {!members.summary && members.live.length === 0 && members.archived.length === 0 && (
                                            <div style={{ fontSize: 11, color: '#c4c4c4', textAlign: 'center', padding: '12px 0' }}>{t('auto_2bbbe2e7')}</div>
                                        )}
                                    </div>
                                )}
                            </div>
                        );
                    })
                )}
            </div>
        );
    }

    // ─── 房间详情视图 ────────────────────────────────

    if (view === 'room' && selectedRoom) {
        const roomLabel = getRoomLabel(selectedRoom, userProfile?.name);
        const roomColor = ROOM_COLORS[selectedRoom];

        return (
            <div
                key={`room:${selectedRoom}`}
                ref={listScrollRef}
                data-mp-scroll-view="room"
                onScroll={e => { scrollPositionsRef.current.room = e.currentTarget.scrollTop; }}
                style={{ paddingLeft: 16, paddingRight: 16, paddingBottom: 16, paddingTop: SAFE_PAD_TOP, maxHeight: '100%', overflowY: 'auto' }}
            >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                    <BackButton onClick={() => { setView('palace'); setSelectedRoom(null); resetSelectionState(false); }} aria-label={t('auto_d1468ee0')} className={MP_BACK_CLS} />
                    {roomNodes.length > 0 && (
                        <div
                            onClick={() => resetSelectionState(!selectMode)}
                            style={{ fontSize: 12, color: selectMode ? '#7c3aed' : '#6b7280', cursor: 'pointer', fontWeight: 600 }}
                        >
                            {selectMode ? t('auto_f02e9439') : t('auto_70b20820')}
                        </div>
                    )}
                </div>

                <div style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ color: roomColor, display: 'inline-flex' }}><RoomIcon room={selectedRoom} size={26} /></span>
                    <span style={{ fontSize: 18, fontWeight: 700, color: roomColor }}>{roomLabel}</span>
                    <span style={{ fontSize: 12, color: '#9ca3af' }}>{tx('{length} 条记忆', { length: roomNodes.length })}</span>
                </div>

                {renderSelectionToolbar(roomNodes)}

                {roomNodes.length === 0 ? (
                    <div style={{ textAlign: 'center', color: '#9ca3af', padding: 40, fontSize: 13 }}>{t('auto_b00a3a38')}</div>
                ) : (
                    roomNodes.map((node: MemoryNode) => (
                        <div
                            key={node.id}
                            onClick={() => selectMode ? toggleSelect(node.id) : openMemory(node)}
                            style={{
                                padding: 12, borderRadius: 10, marginBottom: 8,
                                border: `1px solid ${selectMode && selectedIds.has(node.id) ? '#7c3aed' : '#e5e7eb'}`,
                                cursor: 'pointer',
                                backgroundColor: selectMode && selectedIds.has(node.id) ? '#f5f3ff' : '#fafafa',
                            }}
                        >
                            {selectMode && (
                                <div style={{ float: 'right', marginLeft: 8, color: selectedIds.has(node.id) ? '#7c3aed' : '#9ca3af', display: 'inline-flex' }}>
                                    <Icon name={selectedIds.has(node.id) ? 'square-check' : 'square'} size={16} />
                                </div>
                            )}
                            <div style={{ fontSize: 13, lineHeight: 1.5 }}><MemoryTimeText node={node} enabled={memoryPalaceConfig.relativeTimeAnnotations === true} /></div>
                            <div style={{ fontSize: 11, color: '#9ca3af', marginTop: 6, display: 'flex', gap: 8 }}>
                                <span>{tx('重要性: {importance}', { importance: node.importance })}</span>
                                <span>{node.mood}</span>
                                <span>{new Date(node.createdAt).toLocaleDateString('zh-CN')}</span>
                                <span>{tx('访问 {accessCount} 次', { accessCount: node.accessCount })}</span>
                            </div>
                            {node.tags.length > 0 && (
                                <div style={{ marginTop: 4, display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                                    {node.tags.map((t: string) => (
                                        <span key={t} style={{
                                            fontSize: 10, padding: '1px 6px', borderRadius: 4,
                                            backgroundColor: `${roomColor}22`, color: roomColor,
                                        }}>{t}</span>
                                    ))}
                                </div>
                            )}
                        </div>
                    ))
                )}
            </div>
        );
    }

    // ─── 单条记忆详情 ────────────────────────────────

    if (view === 'memory' && selectedNode) {
        const roomColor = ROOM_COLORS[editing ? editRoom : selectedNode.room];
        const MOODS = ['happy', 'sad', 'angry', 'anxious', 'tender', 'peaceful', 'excited', 'nostalgic', 'frustrated', 'hopeful', 'lonely', 'grateful'];

        return (
            <div
                key={`memory:${selectedNode.id}`}
                data-mp-scroll-view="memory"
                style={{ paddingLeft: 16, paddingRight: 16, paddingBottom: 16, paddingTop: SAFE_PAD_TOP, maxHeight: '100%', overflowY: 'auto' }}
            >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                    <BackButton
                        onClick={() => { setView(prevView); setSelectedNode(null); setEditing(false); }}
                        aria-label={`返回${prevView === 'palace' ? '记忆宫殿' : prevView === 'all' ? '全部记忆' : prevView === 'boxes' ? '事件盒' : getRoomLabel(selectedRoom || selectedNode.room, userProfile?.name)}`}
                        className={MP_BACK_CLS}
                    />
                    {!editing && (
                        <div
                            onClick={() => setEditing(true)}
                            style={{ fontSize: 12, color: '#3b82f6', cursor: 'pointer', fontWeight: 600 }}
                        >{t('auto_a7f814c0')}</div>
                    )}
                </div>

                <div style={{
                    padding: 16, borderRadius: 12,
                    border: `1px solid ${roomColor}44`,
                    backgroundColor: `${roomColor}08`,
                }}>
                    {editing ? (
                        /* ─── 编辑模式 ─── */
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                            <div>
                                <label className={labelClass}>{t('auto_163aec91')}</label>
                                <MemoryContentEditor node={selectedNode} value={editContent} onChange={setEditContent}
                                    enabled={memoryPalaceConfig.relativeTimeAnnotations === true} className={inputClass} />
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                                <div>
                                    <label className={labelClass}>{t('auto_dab2ced9')}</label>
                                    <select
                                        value={editRoom}
                                        onChange={e => setEditRoom(e.target.value as MemoryRoom)}
                                        className={inputClass}
                                        style={{ fontFamily: 'inherit' }}
                                    >
                                        {(Object.keys(ROOM_CONFIGS) as MemoryRoom[]).map(r => (
                                            <option key={r} value={r}>{getRoomLabel(r, userProfile?.name)}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className={labelClass}>{t('auto_6e8e0c3e')}</label>
                                    <select
                                        value={editMood}
                                        onChange={e => setEditMood(e.target.value)}
                                        className={inputClass}
                                        style={{ fontFamily: 'inherit' }}
                                    >
                                        {MOODS.map(m => <option key={m} value={m}>{m}</option>)}
                                    </select>
                                </div>
                            </div>
                            <div>
                                <label className={labelClass}>{t('auto_dffbc379')}</label>
                                <PartialDateFields
                                    value={editDateDraft}
                                    onChange={setEditDateDraft}
                                    placeholders={getSharedDatePlaceholders([selectedNode])}
                                    disabled={saving}
                                    ariaPrefix={tx('单条记忆')}
                                />
                            </div>
                            <div>
                                <label className={labelClass}>{tx('重要性: {editImportance}', { editImportance })}</label>
                                <input
                                    type="range" min="1" max="10" step="1"
                                    value={editImportance}
                                    onChange={e => setEditImportance(parseInt(e.target.value))}
                                    style={{ width: '100%' }}
                                />
                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: '#9ca3af' }}>
                                    <span>1</span>
                                    <span style={{ color: roomColor, fontWeight: 600 }}>{'★'.repeat(editImportance)}{'☆'.repeat(10 - editImportance)}</span>
                                    <span>10</span>
                                </div>
                            </div>
                            <div>
                                <label className={labelClass}>{t('auto_7836a339')}</label>
                                <input
                                    value={editTags}
                                    onChange={e => setEditTags(e.target.value)}
                                    className={inputClass}
                                    placeholder={t('auto_5219a8c9')}
                                />
                            </div>
                            <div style={{ display: 'flex', gap: 8 }}>
                                <button
                                    onClick={handleSaveEdit}
                                    disabled={saving || !editContent.trim()}
                                    style={{
                                        flex: 1, padding: '10px 0', borderRadius: 10, border: 'none',
                                        fontSize: 13, fontWeight: 700, color: 'white',
                                        background: saving ? '#d4d4d4' : '#3b82f6',
                                        cursor: saving ? 'not-allowed' : 'pointer',
                                    }}
                                >
                                    {saving ? t('auto_d70d4250') : t('auto_60b4ae90')}
                                </button>
                                <button
                                    onClick={() => {
                                        setEditing(false);
                                        setEditContent(selectedNode.content);
                                        setEditImportance(selectedNode.importance);
                                        setEditMood(selectedNode.mood);
                                        setEditRoom(selectedNode.room);
                                        setEditTags(selectedNode.tags.join(', '));
                                        setEditDateDraft(EMPTY_PARTIAL_DATE_DRAFT);
                                    }}
                                    style={{
                                        padding: '10px 16px', borderRadius: 10, border: '1px solid #e5e7eb',
                                        fontSize: 13, fontWeight: 600, color: '#6b7280', background: 'white',
                                        cursor: 'pointer',
                                    }}
                                >{t('cancel')}</button>
                            </div>
                        </div>
                    ) : (
                        /* ─── 查看模式 ─── */
                        <>
                            <div style={{ fontSize: 15, lineHeight: 1.6, marginBottom: 12 }}><MemoryTimeText node={selectedNode} enabled={memoryPalaceConfig.relativeTimeAnnotations === true} /></div>

                            <div style={{ fontSize: 12, color: '#6b7280', lineHeight: 1.8 }}>
                                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                                    <RoomIcon room={selectedNode.room} size={14} style={{ color: ROOM_COLORS[selectedNode.room] }} />
                                    <span>{getRoomLabel(selectedNode.room, userProfile?.name)}</span>
                                </div>
                                <div>{tx('重要性: {p}{p2}', { p: '★'.repeat(selectedNode.importance), p2: '☆'.repeat(10 - selectedNode.importance) })}</div>
                                <div>{tx('情绪: {mood}', { mood: selectedNode.mood })}</div>
                                <div>{tx('创建:')}{' '}{new Date(selectedNode.createdAt).toLocaleString('zh-CN')}</div>
                                <div>{tx('最后访问:')}{' '}{new Date(selectedNode.lastAccessedAt).toLocaleString('zh-CN')}</div>
                                <div>{tx('访问次数: {accessCount}', { accessCount: selectedNode.accessCount })}</div>
                                {currentBox && <div>{tx('事件盒:')}{' '}{currentBox.name || t('auto_35563060')}</div>}
                                <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                                    <span>{t('auto_cb23e703')}</span>
                                    <span style={{ color: selectedNode.embedded ? '#16a34a' : '#dc2626', display: 'inline-flex' }}>
                                        <Icon name={selectedNode.embedded ? 'check' : 'x'} size={12} />
                                    </span>
                                </div>
                            </div>

                            {selectedNode.tags.length > 0 && (
                                <div style={{ marginTop: 10, display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                                    {selectedNode.tags.map((t: string) => (
                                        <span key={t} style={{
                                            fontSize: 11, padding: '2px 8px', borderRadius: 6,
                                            backgroundColor: `${roomColor}22`, color: roomColor,
                                        }}>{t}</span>
                                    ))}
                                </div>
                            )}

                            {/* 关联事件 */}
                            <div style={{ marginTop: 14 }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                                    <div style={{ fontSize: 11, fontWeight: 700, color: '#6b7280', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                                        <Icon name="link" size={12} />
                                        <span>{tx('关联事件')}{linkedMemories.length > 0 ? `（${linkedMemories.length}）` : ''}</span>
                                    </div>
                                    <button
                                        onClick={() => { setShowLinkSearch(!showLinkSearch); setLinkSearchQuery(''); setLinkSearchResults([]); }}
                                        style={{
                                            fontSize: 10, fontWeight: 600, padding: '3px 10px', borderRadius: 6,
                                            border: '1px solid #e0e7ff', background: showLinkSearch ? '#e0e7ff' : 'white',
                                            color: '#6366f1', cursor: 'pointer',
                                        }}
                                    >
                                        {showLinkSearch ? t('cancel') : t('auto_a2e16da3')}
                                    </button>
                                </div>

                                {/* 搜索添加关联 */}
                                {showLinkSearch && (
                                    <div style={{ marginBottom: 10, padding: 10, borderRadius: 10, border: '1px solid #e0e7ff', background: '#faf9ff' }}>
                                        <input
                                            type="text"
                                            value={linkSearchQuery}
                                            onChange={async (e) => {
                                                const q = e.target.value;
                                                setLinkSearchQuery(q);
                                                if (q.trim().length < 2) { setLinkSearchResults([]); return; }
                                                // 在当前角色的所有记忆中搜索关键词
                                                const allNodes = await MemoryNodeDB.getByCharId(char!.id);
                                                const filtered = allNodes
                                                    .filter(n => n.id !== selectedNode.id && !n.archived && (
                                                        n.content.includes(q.trim()) ||
                                                        n.tags.some(t => t.includes(q.trim()))
                                                    ))
                                                    .sort((a, b) => b.importance - a.importance)
                                                    .slice(0, 8);
                                                setLinkSearchResults(filtered);
                                            }}
                                            placeholder={t('auto_c7a09e33')}
                                            className={inputClass}
                                            style={{ fontSize: 12, marginBottom: 6 }}
                                        />
                                        {linkSearchResults.map(node => {
                                            const alreadyLinked = linkedMemories.some(l => l.node.id === node.id);
                                            return (
                                                <div key={node.id} style={{
                                                    padding: '8px 10px', borderRadius: 8, marginBottom: 4,
                                                    border: '1px solid #e5e7eb', background: 'white',
                                                    display: 'flex', alignItems: 'flex-start', gap: 8,
                                                    opacity: alreadyLinked ? 0.5 : 1,
                                                }}>
                                                    <div style={{ flex: 1 }}>
                                                        <div style={{ fontSize: 11, lineHeight: 1.5, color: '#1f2937' }}>
                                                            <MemoryTimeText node={node} enabled={memoryPalaceConfig.relativeTimeAnnotations === true} maxLength={60} />
                                                        </div>
                                                        <div style={{ fontSize: 10, color: '#9ca3af', marginTop: 2, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                                            <RoomIcon room={node.room} size={11} style={{ color: ROOM_COLORS[node.room] }} />
                                                            <span>{getRoomLabel(node.room, userProfile?.name)} · {new Date(node.createdAt).toLocaleDateString('zh-CN')}</span>
                                                        </div>
                                                    </div>
                                                    <button
                                                        disabled={alreadyLinked}
                                                        onClick={async () => {
                                                            // 新版：绑入 EventBox（取代旧的 causal MemoryLink 单边关联）
                                                            const box = await manuallyBindMemories(char!.id, selectedNode.id, node.id);
                                                            if (box) {
                                                                trackEvent('手动关联两条记忆');
                                                                // 重新加载兄弟列表，展示最新 box 状态
                                                                await loadLinkedMemories(selectedNode.id);
                                                            }
                                                        }}
                                                        style={{
                                                            flexShrink: 0, padding: '4px 10px', borderRadius: 6,
                                                            border: 'none', fontSize: 10, fontWeight: 600,
                                                            color: 'white', background: alreadyLinked ? '#d4d4d4' : '#6366f1',
                                                            cursor: alreadyLinked ? 'not-allowed' : 'pointer',
                                                        }}
                                                    >
                                                        {alreadyLinked ? t('auto_1efeec44') : t('auto_1b4582f6')}
                                                    </button>
                                                </div>
                                            );
                                        })}
                                        {linkSearchQuery.trim().length >= 2 && linkSearchResults.length === 0 && (
                                            <div style={{ fontSize: 11, color: '#9ca3af', textAlign: 'center', padding: 8 }}>{t('auto_a065e87e')}</div>
                                        )}
                                    </div>
                                )}

                                {loadingLinks && (
                                    <div style={{ fontSize: 12, color: '#9ca3af' }}>{t('loading')}</div>
                                )}

                                {currentBox && (
                                    <div style={{
                                        padding: '8px 10px', borderRadius: 8, marginBottom: 8,
                                        border: '1px solid #c7d2fe', background: '#eef2ff',
                                        fontSize: 11, lineHeight: 1.5, color: '#3730a3',
                                    }}>
                                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                                            <Icon name="box" size={12} />
                                            <span>{t('auto_0eab9452')}<b>{currentBox.name || t('auto_35563060')}</b></span>
                                        </span>
                                        {currentBox.tags.length > 0 && (
                                            <span style={{ color: '#6366f1', fontSize: 10 }}> 〈{currentBox.tags.slice(0, 4).join(' · ')}〉</span>
                                        )}
                                        <span style={{ color: '#6b7280', fontSize: 10 }}>{tx('{p}· 近期 {length} · 已合入总结 {length2}', { p: ' ', length: currentBox.liveMemoryIds.length, length2: currentBox.archivedMemoryIds.length })}{currentBox.compressionCount > 0 && t('auto_c59cb966').split('{compressionCount}').join(String(currentBox.compressionCount))}
                                        </span>
                                    </div>
                                )}

                                {linkedMemories.map(({ id, relation, node: linkedNode }) => {
                                    const isSummary = relation === 'box_summary';
                                    const isArchived = relation === 'box_archived';
                                    const isLegacy = relation === 'legacy_causal';
                                    const bg = isSummary ? '#fef3c7' : isArchived ? '#f5f5f5' : '#f5f3ff';
                                    const border = isSummary ? '#fcd34d' : isArchived ? '#e5e7eb' : '#e0e7ff';
                                    const relationIcon = isSummary ? 'sparkle'
                                        : isArchived ? 'moon'
                                        : isLegacy ? 'link'
                                        : 'box';
                                    const relationText = isSummary ? '整合回忆'
                                        : isArchived ? '已合入总结'
                                        : isLegacy ? '早期关联'
                                        : '同盒近期片段';
                                    return (
                                        <div key={id} style={{
                                            padding: '10px 12px', borderRadius: 10, marginBottom: 6,
                                            border: `1px solid ${border}`, background: bg,
                                            display: 'flex', alignItems: 'flex-start', gap: 8,
                                            opacity: isArchived ? 0.75 : 1,
                                        }}>
                                            <div style={{ flex: 1, cursor: 'pointer' }} onClick={() => openMemory(linkedNode, prevView)}>
                                                <div style={{ fontSize: 10, color: '#6b7280', marginBottom: 4, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                                    <Icon name={relationIcon} size={11} />
                                                    <span>{relationText}</span>
                                                </div>
                                                <div style={{ fontSize: 12, lineHeight: 1.5, color: '#1f2937' }}>
                                                    <MemoryTimeText node={linkedNode} enabled={memoryPalaceConfig.relativeTimeAnnotations === true} maxLength={80} />
                                                </div>
                                                <div style={{ fontSize: 10, color: '#9ca3af', marginTop: 4, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                                    <RoomIcon room={linkedNode.room} size={11} style={{ color: ROOM_COLORS[linkedNode.room] }} />
                                                    <span>{getRoomLabel(linkedNode.room, userProfile?.name)} · {new Date(linkedNode.createdAt).toLocaleDateString('zh-CN')}</span>
                                                </div>
                                            </div>
                                            <button
                                                onClick={async () => {
                                                    if (isLegacy) {
                                                        // 遗留 causal link 删除
                                                        const confirmed = await requestConfirm({
                                                            title: tx('解除早期关联？'),
                                                            message: tx('确定解除这条早期关联吗？（不会删除记忆本身）'),
                                                            confirmText: tx('解除'),
                                                            variant: 'warning',
                                                        });
                                                        if (confirmed) {
                                                            await MemoryLinkDB.delete(id);
                                                            setLinkedMemories(prev => prev.filter(l => l.id !== id));
                                                        }
                                                    } else if (isSummary) {
                                                        addToast(t('auto_0c7cf678'), 'info');
                                                    } else {
                                                        const confirmed = await requestConfirm({
                                                            title: tx('移出事件盒？'),
                                                            message: tx('确定把这条记忆移出事件盒吗？（记忆本身不删，会变回普通独立记忆）'),
                                                            confirmText: tx('移出'),
                                                            variant: 'warning',
                                                        });
                                                        if (confirmed) {
                                                            await removeMemoryFromBox(linkedNode.id);
                                                            await loadLinkedMemories(selectedNode!.id);
                                                        }
                                                    }
                                                }}
                                                style={{
                                                    flexShrink: 0, padding: '4px 8px', borderRadius: 6,
                                                    border: '1px solid #e5e7eb', background: 'white',
                                                    fontSize: 10, color: '#9ca3af', cursor: 'pointer',
                                                }}
                                            >
                                                {isSummary ? t('auto_f7acefd2') : t('auto_0d01c5a3')}
                                            </button>
                                        </div>
                                    );
                                })}

                                {!loadingLinks && linkedMemories.length === 0 && !showLinkSearch && (
                                    <div style={{ fontSize: 11, color: '#c4c4c4', textAlign: 'center', padding: '8px 0' }}>{t('auto_f37746d0')}</div>
                                )}
                            </div>

                            {/* 删除按钮 */}
                            <button
                                onClick={async () => {
                                    const confirmed = await requestConfirm({
                                        title: tx('删除这条记忆？'),
                                        message: tx('确定删除这条记忆吗？（删除后无法恢复）'),
                                        confirmText: '删除',
                                        variant: 'danger',
                                    });
                                    if (confirmed) {
                                        void handleDeleteSingle(selectedNode.id);
                                    }
                                }}
                                disabled={deleting}
                                style={{
                                    marginTop: 16, width: '100%', padding: '10px 0',
                                    borderRadius: 10, border: '1px solid #fecaca',
                                    fontSize: 12, fontWeight: 600,
                                    color: '#dc2626', background: '#fef2f2',
                                    cursor: deleting ? 'not-allowed' : 'pointer',
                                }}
                            >
                                {deleting ? t('auto_6f941d67') : (
                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                                        <Icon name="trash" size={13} />
                                        <span>{t('auto_e9589b83')}</span>
                                    </span>
                                )}
                            </button>
                        </>
                    )}
                </div>
            </div>
        );
    }

    return null;
    };

    return (
        <>
            {renderView()}
            {confirmDialog}
        </>
    );
}
import { useAppShortcut } from '../utils/appShortcutLaunch';
import { AppID as ShortcutAppID } from '../types';
import { useLanguage } from '../context/LanguageContext';
import { tx } from '../context/LanguageContext';
