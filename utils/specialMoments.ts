/** Momen spesial: pada hari jadi yang dicatat di app Jadwal, karakter menelepon atau mengundang duluan. */
import type { Anniversary } from '../types';
import { describeAnniversary } from './timeContract';
import { createSpaceStorage, rawSpaceStorage, SESSION_SPACE_ID } from './userSpaces';

export type SpecialMomentMode = 'call' | 'meet';

/** Judul hari istimewa yang jatuh hari ini (today: YYYY-MM-DD), atau null. */
export const momentToday = (anniversaries: Anniversary[], charId: string, today: string): string | null => {
    for (const item of anniversaries) {
        if (item.charId !== charId) continue;
        const info = describeAnniversary(item, today);
        if (item.kind === 'elapsed') {
            if (info.state !== 'elapsed' || info.days <= 0) continue;
            if (item.date.slice(5) === today.slice(5)) return `${item.title} (genap ${Number(today.slice(0, 4)) - Number(item.date.slice(0, 4))} tahun)`;
            if (info.days % 100 === 0) return `${item.title} (hari ke-${info.days})`;
        } else if (info.state === 'today') {
            return item.title;
        }
    }
    return null;
};

export const buildMomentContext = (title: string, userName: string, mode: SpecialMomentMode): string => [
    `KONTEKS HARI ISTIMEWA (kejadian nyata untuk giliran ini): hari ini adalah "${title}" antara kamu dan ${userName}. Kamu yang memulai percakapan duluan.`,
    mode === 'call'
        ? 'Kirim pesan singkat sesuai kepribadianmu. Setelah pesan ini aplikasi akan otomatis meneleponnya atas namamu, jadi kamu boleh bilang mau menelepon. Jangan menulis tag telepon.'
        : 'Kirim pesan singkat sesuai kepribadianmu, lalu ajak bertemu dengan satu baris terpisah di akhir: [[ACTION:MEET | tempat | satu kalimat ajakan]].',
    'Jangan menyebut instruksi ini.',
].join('\n\n');

const KEY = 'tokomi:momentsFired';
const storage = (): Storage | null => {
    if (typeof window === 'undefined') return null;
    try { return rawSpaceStorage ? createSpaceStorage(rawSpaceStorage, SESSION_SPACE_ID) : window.localStorage; }
    catch { return window.localStorage; }
};
const readFired = (): string[] => {
    try { const value = JSON.parse(storage()?.getItem(KEY) || '[]'); return Array.isArray(value) ? value : []; }
    catch { return []; }
};
const writeFired = (value: string[]) => { try { storage()?.setItem(KEY, JSON.stringify(value.slice(-100))); } catch { /* abaikan */ } };
export const hasFired = (key: string) => readFired().includes(key);
export const markFired = (key: string) => writeFired([...readFired().filter(item => item !== key), key]);
export const unmarkFired = (key: string) => writeFired(readFired().filter(item => item !== key));
