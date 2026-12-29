import type { Message } from '../types';
import { getCalendarDayDifference, getLocalDateKey } from './localDate';

export const CHAT_TIME_SEGMENT_GAP_MS = 5 * 60 * 1000;

type GroupingMessage = Pick<Message, 'role' | 'timestamp'> & Partial<Pick<Message, 'charId'>>;

/**
 * 消息气泡上的收发时间使用绝对时间差，和角色时区无关。
 * compareSender：群聊里多个成员连着发言 role 都是 assistant，要再按 charId 切组。
 */
export function startsNewMessageGroup(previous: GroupingMessage | null, current: GroupingMessage, options?: { compareSender?: boolean }): boolean {
    return !previous || previous.role !== current.role
        || (!!options?.compareSender && previous.charId !== current.charId)
        || Math.abs(current.timestamp - previous.timestamp) >= CHAT_TIME_SEGMENT_GAP_MS;
}

/**
 * 微信式顶部时间条分段：只按相邻消息的绝对时间差（≥ 5 分钟）切分，不因双方轮流发言切碎对话段。
 */
export function startsNewTimeSegment(previous: Pick<Message, 'timestamp'> | null, current: Pick<Message, 'timestamp'>, byDay = false): boolean {
    if (byDay && previous) return getLocalDateKey(new Date(previous.timestamp)) !== getLocalDateKey(new Date(current.timestamp));
    return !previous || Math.abs(current.timestamp - previous.timestamp) >= CHAT_TIME_SEGMENT_GAP_MS;
}

/**
 * 计算整串消息里哪些条目需要在顶部渲染独立时间条。
 * 系统提示（role === 'system'）自带独立版式，本身不挂对话时间条，也不吞掉其后首条对话的时间条。
 */
export function computeTimeSegmentStarts(messages: ReadonlyArray<Pick<Message, 'role' | 'timestamp'>>, byDay = false): boolean[] {
    const starts: boolean[] = new Array(messages.length).fill(false);
    let lastNonSystem: Pick<Message, 'role' | 'timestamp'> | null = null;
    for (let i = 0; i < messages.length; i++) {
        const msg = messages[i];
        if (msg.role === 'system') continue;
        starts[i] = startsNewTimeSegment(lastNonSystem, msg, byDay);
        lastNonSystem = msg;
    }
    return starts;
}

/** 界面上的消息收发时间代表用户自己的时间，统一使用设备本地时区（见 docs/character-timezone.md）。 */
export function formatChatTimestamp(timestamp: number): string {
    const d = new Date(timestamp);
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
}

/**
 * Locale tanggal mengikuti bahasa browser/perangkat, bukan timezone karakter.
 * navigator.languages diprioritaskan karena index.html SullyOS memakai lang zh-CN
 * sebagai bahasa sumber, sementara pengguna dapat memakai bahasa perangkat lain.
 */
export function getChatDateLocale(): string {
    if (typeof navigator !== 'undefined') {
        const preferredLocale = navigator.languages?.[0] || navigator.language;
        if (preferredLocale) return preferredLocale;
    }
    if (typeof document !== 'undefined' && document.documentElement.lang) {
        return document.documentElement.lang;
    }
    return 'id-ID';
}

function getChatDayLabel(kind: 'today' | 'yesterday', locale: string): string {
    const language = locale.toLowerCase().split('-')[0];
    const labels: Record<string, Record<'today' | 'yesterday', string>> = {
        id: { today: 'Hari Ini', yesterday: 'Kemarin' },
        en: { today: 'Today', yesterday: 'Yesterday' },
        zh: { today: '今天', yesterday: '昨天' },
    };
    return (labels[language] || labels.id)[kind];
}

/** Format label tanggal chat sesuai locale browser/perangkat dan kalender lokal pengguna. */
export function formatChatDayDivider(timestamp: number, now: Date = new Date()): string {
    const date = new Date(timestamp);
    const dateKey = getLocalDateKey(date);
    const todayKey = getLocalDateKey(now);
    const locale = getChatDateLocale();

    if (dateKey === todayKey) return getChatDayLabel('today', locale);
    if (getCalendarDayDifference(dateKey, todayKey) === 1) return getChatDayLabel('yesterday', locale);

    return new Intl.DateTimeFormat(locale, {
        day: 'numeric',
        month: 'long',
        ...(date.getFullYear() !== now.getFullYear() ? { year: 'numeric' as const } : {}),
    }).format(date);
}

/**
 * 顶部时间分隔条文案：今天显示 HH:mm，昨天显示本地化标签 + HH:mm，其余日期按 locale 格式化。
 * 统一按用户设备本地日历日判断，不混入角色自定义时区。
 */
export function formatChatTimeDivider(timestamp: number, now: Date = new Date()): string {
    const timePart = formatChatTimestamp(timestamp);
    const dayLabel = formatChatDayDivider(timestamp, now);
    const locale = getChatDateLocale();
    const today = getChatDayLabel('today', locale);
    return dayLabel === today ? timePart : `${dayLabel} ${timePart}`;
}
