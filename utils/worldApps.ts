// Nonton Bareng & Koran Harian: penyimpanan, prompt, dan pembaca jawaban model. Fungsi murni kecuali storage.
import type { CharacterProfile } from '../types';
import { createSpaceStorage, rawSpaceStorage, SESSION_SPACE_ID } from './userSpaces';

export type WatchComment = { name: string; text: string };
export type PaperArticle = { section: string; title: string; body: string };
export type Edition = { id: string; createdAt: number; name: string; headline: string; articles: PaperArticle[]; ads: string[] };

const PAPER_KEY = 'koran:edisi';
export const PAPER_LIMIT = 30;

const storage = (): Storage => {
    try { return rawSpaceStorage ? createSpaceStorage(rawSpaceStorage, SESSION_SPACE_ID) : window.localStorage; }
    catch { return window.localStorage; } // penyimpanan ruang tidak tersedia, pakai yang biasa
};

export const readEditions = (): Edition[] => {
    try {
        const value = JSON.parse(storage().getItem(PAPER_KEY) || '[]');
        return Array.isArray(value) ? value : [];
    } catch (error) {
        console.warn('[koran] gagal membaca edisi tersimpan', { key: PAPER_KEY, error });
        return [];
    }
};

/** Gagal menyimpan dilempar ke pemanggil supaya pengguna tahu edisinya belum tersimpan. */
export const writeEditions = (editions: Edition[]) => {
    storage().setItem(PAPER_KEY, JSON.stringify(editions.slice(0, PAPER_LIMIT)));
};

export const personaOf = (char: CharacterProfile, max: number) =>
    [char.description, char.systemPrompt].filter(Boolean).join('\n').slice(0, max) || '(tanpa deskripsi)';

const stripFences = (raw: string) => String(raw || '').replace(/```[a-zA-Z]*/g, '').trim();

const parseBetween = (text: string, open: string, close: string): unknown => {
    const first = text.indexOf(open);
    const last = text.lastIndexOf(close);
    if (first === -1 || last <= first) return null;
    try { return JSON.parse(text.slice(first, last + 1)); }
    catch { return null; } // bukan JSON utuh, pemanggil punya cadangan
};

/** Komentar nonton: JSON array, cadangannya baris "Nama: teks"; hanya nama yang diundang yang diterima. */
export const parseWatchComments = (raw: string, names: readonly string[]): WatchComment[] => {
    const text = stripFences(raw);
    const parsed = parseBetween(text, '[', ']');
    const rows: WatchComment[] = Array.isArray(parsed)
        ? parsed.map(item => ({ name: String(item?.name ?? '').trim(), text: String(item?.text ?? '').trim() }))
        : text.split('\n').map(line => {
            const name = names.find(n => line.trim().startsWith(`${n}:`) || line.trim().startsWith(`${n}：`));
            return { name: name || '', text: name ? line.trim().slice(name.length + 1).trim() : '' };
        });
    const valid = rows.filter(row => row.text && names.includes(row.name));
    // Satu karakter saja: jawaban polos tanpa format tetap dipakai
    if (!valid.length && names.length === 1 && text && !Array.isArray(parsed) && !text.startsWith('[') && !text.startsWith('{')) {
        return [{ name: names[0], text }];
    }
    return valid;
};

export const parseEdition = (raw: string, now = Date.now()): Edition => {
    const data = parseBetween(stripFences(raw), '{', '}') as any;
    const articles: PaperArticle[] = (Array.isArray(data?.articles) ? data.articles : [])
        .map((a: any) => ({ section: String(a?.section || 'Kabar').trim(), title: String(a?.title || '').trim(), body: String(a?.body || '').trim() }))
        .filter((a: PaperArticle) => a.title && a.body);
    if (!articles.length) throw new Error('Model tidak mengirim koran yang bisa dibaca');
    return {
        id: `krn-${now.toString(36)}`,
        createdAt: now,
        name: String(data.name || 'Koran Harian').trim(),
        headline: String(data.headline || articles[0].title).trim(),
        articles: articles.slice(0, 8),
        ads: (Array.isArray(data.ads) ? data.ads : []).map((x: unknown) => String(x).trim()).filter(Boolean).slice(0, 4),
    };
};
