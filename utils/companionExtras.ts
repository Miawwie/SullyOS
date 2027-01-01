/** Alarm suara karakter dan meter kedekatan. */
import { createSpaceStorage, rawSpaceStorage, SESSION_SPACE_ID } from './userSpaces';

const storage = (): Storage | null => {
    if (typeof window === 'undefined') return null;
    try { return rawSpaceStorage ? createSpaceStorage(rawSpaceStorage, SESSION_SPACE_ID) : window.localStorage; }
    catch { return window.localStorage; }
};
const read = <T,>(key: string): Record<string, T> => {
    try { const value = JSON.parse(storage()?.getItem('tokomi:' + key) || '{}'); return value && typeof value === 'object' ? value : {}; }
    catch { return {}; }
};
const write = <T,>(key: string, id: string, value: T | null) => {
    const all = read<T>(key);
    if (value === null) delete all[id]; else all[id] = value;
    try { storage()?.setItem('tokomi:' + key, JSON.stringify(all)); } catch { /* penyimpanan penuh atau diblokir */ }
};

export interface CharAlarm {
    /** HH:MM jam perangkat. */
    time: string;
    /** Tugas push di Worker; kosong kalau hanya berbunyi saat aplikasi dibuka. */
    taskUuid?: string;
    lastFired?: string;
}
export const readAlarms = () => read<CharAlarm>('alarms');
export const writeAlarm = (charId: string, alarm: CharAlarm | null) => write('alarms', charId, alarm);

/** Alarm masih dibunyikan kalau aplikasi dibuka paling lambat segini setelah jamnya. */
export const ALARM_WINDOW_MS = 30 * 60_000;

export const alarmTimeOn = (time: string, day: Date): number => {
    const [hour, minute] = time.split(':').map(Number);
    return new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, minute).getTime();
};

/** Tanggal (YYYY-MM-DD) alarm yang harus berdering sekarang, atau null. Termasuk alarm menjelang tengah malam. */
export const dueAlarmDay = (alarm: CharAlarm, now: number, dayKey: (date: Date) => string): string | null => {
    for (const back of [0, 1]) {
        const day = new Date(now);
        day.setDate(day.getDate() - back);
        const passed = now - alarmTimeOn(alarm.time, day);
        if (passed >= 0 && passed <= ALARM_WINDOW_MS) {
            const key = dayKey(day);
            return alarm.lastFired === key ? null : key;
        }
    }
    return null;
};

export const BOND_LEVELS = [
    { min: 0, name: 'Kenalan', perk: 'Bersikap wajar dan masih saling mengenal.' },
    { min: 100, name: 'Teman ngobrol', perk: 'Boleh memakai nama panggilan santai dan sedikit bercanda.' },
    { min: 300, name: 'Akrab', perk: 'Punya panggilan khusus untuk pengguna dan lebih terbuka bercerita.' },
    { min: 700, name: 'Dekat banget', perk: 'Boleh memakai panggilan sayang yang cocok dengan kepribadianmu dan mengungkit hal kecil yang pernah diceritakan.' },
    { min: 1500, name: 'Tak terpisahkan', perk: 'Punya lelucon dan kebiasaan berdua yang sesekali kamu bawa sendiri.' },
] as const;

export const bondLevel = (points: number): number => BOND_LEVELS.reduce((level, item, index) => points >= item.min ? index : level, 0);

/** Poin dari riwayat: tiap hari ngobrol 10 poin, ditambah 1 per pesan (maksimal 20 sehari). */
export const bondPoints = (messages: { role: string; timestamp: number }[]): number => {
    const days = new Map<string, number>();
    for (const message of messages) {
        if (message.role !== 'user') continue;
        const key = new Date(message.timestamp).toDateString();
        days.set(key, (days.get(key) ?? 0) + 1);
    }
    return [...days.values()].reduce((sum, count) => sum + 10 + Math.min(count, 20), 0);
};

export const readBonds = () => read<{ points: number }>('bond');
export const writeBond = (charId: string, value: { points: number } | null) => write('bond', charId, value);

export const buildBondPrompt = (charId: string): string => {
    const bond = readBonds()[charId];
    if (!bond) return '';
    const level = bondLevel(bond.points);
    return `\n\n### Kedekatan kalian: level ${level + 1} (${BOND_LEVELS[level].name})\n${BOND_LEVELS[level].perk}\nSesuaikan dengan hubungan di pengaturan karaktermu (keluarga, teman, pasangan); jangan memaksakan romantis, dan jangan menyebut level ini kecuali ditanya.\n`;
};
