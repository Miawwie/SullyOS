import type { APIConfig, CharacterProfile, Message, PhoneEvidence } from '../types';
import { extractContent, safeFetchJson } from './safeApi';
import { formatRecentChat } from './momentsLook';

/** Karakter dianggap boleh posting lagi setelah jeda ini. */
const GAP_MS = 12 * 60 * 60_000;

/** Pilih satu karakter yang paling lama tidak posting (atau belum pernah). */
export const pickPoster = (characters: CharacterProfile[], now = Date.now()): CharacterProfile | undefined => {
    const lastPost = (c: CharacterProfile) => Math.max(0, ...(c.phoneState?.records ?? []).filter(r => r.type === 'social').map(r => r.timestamp));
    return characters
        .filter(c => now - lastPost(c) > GAP_MS)
        .sort((a, b) => lastPost(a) - lastPost(b))[0];
};

export const writeMomentPost = async (
    char: CharacterProfile,
    userName: string,
    api: APIConfig,
    recentChat: Message[],
): Promise<PhoneEvidence> => {
    const persona = [char.description, char.systemPrompt].filter(Boolean).join('\n').slice(0, 2400);
    const system = `Kamu ${char.name}. Setelanmu:\n${persona}\n\nObrolan terakhirmu dengan ${userName}:\n${formatRecentChat(recentChat, userName, char.name)}\n\nTulis SATU status Moments tentang harimu, sesuai sifatmu, 1-3 kalimat, seperti orang asli. Jangan bocorkan rahasia obrolan. Pakai bahasa obrolan (kalau belum ada, Bahasa Indonesia). Hanya isi status.`;
    const data = await safeFetchJson(`${api.baseUrl.replace(/\/+$/, '')}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${api.apiKey || 'sk-none'}` },
        body: JSON.stringify({
            model: api.model,
            messages: [{ role: 'system', content: system }, { role: 'user', content: 'Tulis statusmu.' }],
            temperature: 0.9,
            max_tokens: 4000,
            stream: false,
        }),
    }, 0, 0, { appId: 'moments', appName: 'Moments', charId: char.id, charName: char.name, purpose: 'Posting otomatis' });
    const text = extractContent(data)?.trim();
    if (!text) throw new Error('kosong');
    const now = Date.now();
    return { id: `auto-${now}`, type: 'social', title: '', detail: text, timestamp: now } as PhoneEvidence;
};
