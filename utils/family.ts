import type { APIConfig, CharacterProfile } from '../types';
import { DB } from './db';
import { MomentsDB } from './momentsDb';
import { extractContent, safeFetchJson } from './safeApi';
import { formatRecentChat } from './momentsLook';

export const STATS = { susu: 15, minum: 10, tidur: 8, popok: 12, main: 8 } as const; // turun per jam
export type Stat = keyof typeof STATS;
export type Memo = { t: number; text: string; photo?: string };
export type Family = {
    id: string; charId: string; start: number; name: string; craving?: string;
    baby?: { photo: string; age: number; stats: Record<Stat, number> };
    duty: 'aku' | 'ayah'; last: number; reminded: number; album: Memo[];
};
export type Store = { families: Family[]; active: string | null };

export const DAY = 86_400_000;
/** 1 hari nyata = 1 minggu kehamilan. */
export const weekOf = (f: Family) => Math.min(40, Math.floor((Date.now() - f.start) / DAY) + 1);
export const loadStore = async (): Promise<Store> => (await MomentsDB.getSetting<Store>('family')) ?? { families: [], active: null };

let queue: Promise<unknown> = Promise.resolve();
/** Semua perubahan antre di sini supaya watcher dan layar tidak saling menimpa. */
export const updateStore = (fn: (s: Store) => void): Promise<Store> => {
    const next = queue.then(async () => {
        const s = await loadStore();
        fn(s);
        await MomentsDB.saveSetting('family', s);
        window.dispatchEvent(new Event('family-changed'));
        return s;
    });
    queue = next.catch(() => undefined);
    return next;
};

/** Pesan dari ayah, nyambung ke obrolan, lalu disimpan di chat. */
export const fatherSays = async (char: CharacterProfile, userName: string, api: APIConfig, situation: string, toChat = true) => {
    const recent = await DB.getMessagesByCharId(char.id).catch(() => []);
    const persona = [char.description, char.systemPrompt].filter(Boolean).join('\n').slice(0, 2400);
    const data = await safeFetchJson(`${api.baseUrl.replace(/\/+$/, '')}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${api.apiKey || 'sk-none'}` },
        body: JSON.stringify({
            model: api.model, temperature: 0.9, max_tokens: 4000, stream: false,
            messages: [
                { role: 'system', content: `Kamu ${char.name}.\n${persona}\n\nIni permainan keluarga virtual bersama ${userName}. Obrolan terakhir:\n${formatRecentChat(recent, userName, char.name)}\n\nJawab sesuai sifatmu, singkat, dalam bahasa obrolan (default Bahasa Indonesia).` },
                { role: 'user', content: situation },
            ],
        }),
    }, 0, 0, { appId: 'family', appName: 'Rumah Kecil', charId: char.id, charName: char.name, purpose: 'Keluarga' });
    const text = extractContent(data)?.trim();
    if (!text) throw new Error('kosong');
    if (toChat) await DB.saveMessage({ charId: char.id, role: 'assistant', type: 'text', content: text });
    return text;
};

/** Kurangi kebutuhan bayi sesuai waktu; kembalikan keluarga yang ayahnya perlu kirim chat. */
export const tick = async () => {
    const remind: { f: Family; handled: boolean }[] = [];
    await updateStore(s => {
        const now = Date.now();
        for (const f of s.families) {
            const hours = (now - f.last) / 3_600_000;
            f.last = now;
            if (!f.baby) continue;
            const stats = f.baby.stats;
            for (const k of Object.keys(STATS) as Stat[]) stats[k] = Math.max(0, stats[k] - STATS[k] * hours);
            // Profil tidak aktif atau giliran ayah: ayah yang mengurus
            const handled = f.duty === 'ayah' || s.active !== f.id;
            const hungry = stats.susu < 35;
            if (hungry && now - f.reminded > 3 * 3_600_000) { f.reminded = now; remind.push({ f, handled }); }
            if (handled) for (const k of Object.keys(STATS) as Stat[]) if (stats[k] < 35) stats[k] = 90;
        }
    });
    return remind;
};
