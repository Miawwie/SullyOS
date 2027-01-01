/** Wishlist karakter: barang yang karakter inginkan, disimpan seperti data Tokomi lainnya. */
import { createSpaceStorage, rawSpaceStorage, SESSION_SPACE_ID } from './userSpaces';
import { readTokomiOrders } from './tokomiPayForMe';

export interface WishItem {
    /** Dipakai juga sebagai id produk Tokomi saat dibelikan. */
    id: number;
    charId: string;
    name: string;
    price: number;
    createdAt: number;
}

const KEY = 'tokomi:wishlist';
const MAX_OPEN = 8;
export const WISHLIST_CHANGED_EVENT = 'sully:wishlist-changed';

const storage = (): Storage | null => {
    if (typeof window === 'undefined') return null;
    try { return rawSpaceStorage ? createSpaceStorage(rawSpaceStorage, SESSION_SPACE_ID) : window.localStorage; }
    catch { return window.localStorage; }
};

export const readWishes = (): WishItem[] => {
    try { const value = JSON.parse(storage()?.getItem(KEY) || '[]'); return Array.isArray(value) ? value : []; }
    catch { return []; }
};

const writeWishes = (items: WishItem[]) => {
    try { storage()?.setItem(KEY, JSON.stringify(items)); } catch { /* penyimpanan penuh atau diblokir */ }
    if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(WISHLIST_CHANGED_EVENT));
};

/** Sudah dibelikan = ada pesanan terbayar untuk karakter itu yang berisi barang ini. */
export const isWishFulfilled = (wish: WishItem): boolean => readTokomiOrders().some(order =>
    order.recipientId === wish.charId
    && order.status !== 'Belum bayar' && order.status !== 'Dibatalkan'
    && (order.items?.length ? order.items : [{ product: order.product }]).some(item => item.product?.id === wish.id));

export const parseWishPrice = (raw: unknown): number => {
    const value = Number(String(raw ?? '').replace(/[^0-9]/g, ''));
    return value >= 1000 && value <= 100_000_000 ? value : 50_000;
};

/** null kalau namanya kosong, sudah ada, atau daftarnya penuh. */
export const addWish = (charId: string, rawName: string, rawPrice: unknown): WishItem | null => {
    const name = rawName.replace(/[[\]|]/g, '').trim().slice(0, 60);
    if (!name) return null;
    const all = readWishes();
    const open = all.filter(item => item.charId === charId && !isWishFulfilled(item));
    if (open.length >= MAX_OPEN || open.some(item => item.name.toLowerCase() === name.toLowerCase())) return null;
    const wish: WishItem = { id: Date.now() + Math.floor(Math.random() * 1000), charId, name, price: parseWishPrice(rawPrice), createdAt: Date.now() };
    writeWishes([wish, ...all]);
    return wish;
};

export const removeWish = (id: number) => writeWishes(readWishes().filter(item => item.id !== id));

const WISH_TAG = /\[{1,2}\s*ACTION\s*[:：]\s*WISH\s*[|｜:]\s*([^\]|｜\r\n]{1,120})(?:[|｜]\s*([^\]\r\n]{0,40}))?\]{1,2}/giu;

/** Buang tag wishlist dari balasan; hanya satu barang per balasan yang dipakai. */
export const extractWishTags = (text: string): { cleanedText: string; wish: { name: string; price: string } | null } => {
    let wish: { name: string; price: string } | null = null;
    const cleaned = (text || '').replace(WISH_TAG, (_all, name: string, price: string | undefined) => {
        wish ??= { name: name.trim(), price: (price ?? '').trim() };
        return '';
    });
    return { cleanedText: cleaned === text ? text : cleaned.replace(/\n{3,}/g, '\n\n').trim(), wish };
};

export const buildWishlistPrompt = (charId: string): string => {
    const mine = readWishes().filter(item => item.charId === charId);
    const open = mine.filter(item => !isWishFulfilled(item)).slice(0, MAX_OPEN);
    const done = mine.filter(item => isWishFulfilled(item)).slice(0, 5);
    return [
        '\n\n### Wishlist kamu di Tokomi',
        open.length ? `Barang yang sedang kamu inginkan: ${open.map(item => `${item.name} (Rp${item.price})`).join('; ')}.` : 'Wishlist kamu masih kosong.',
        done.length ? `Sudah dibelikan pengguna: ${done.map(item => item.name).join('; ')}.` : '',
        'Sesekali saja, kalau cocok dengan obrolan, kamu boleh menyinggung atau mengode barang yang kamu mau. Jangan memaksa minta dibelikan.',
        'Kalau muncul keinginan baru yang jelas, tambahkan di baris terpisah di akhir balasan: [[ACTION:WISH | nama barang | harga dalam rupiah tanpa titik]]. Maksimal satu, dan jarang.',
    ].filter(Boolean).join('\n') + '\n';
};
