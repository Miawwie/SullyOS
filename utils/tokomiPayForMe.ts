import { createSpaceStorage, rawSpaceStorage, SESSION_SPACE_ID } from './userSpaces';

export interface TokomiOrderRecord {
  id: string;
  product: any;
  qty: number;
  total: number;
  status: string;
  payer: string;
  recipient: string;
  message: string;
  nextStatusAt?: number;
}
export interface TokomiReturnRecord {
  id: string;
  orderId: string;
  productName: string;
  amount: number;
  reason: string;
  status: 'Menunggu Persetujuan' | 'Disetujui' | 'Penjemputan Paket' | 'Pengembalian Uang' | 'Selesai';
  createdAt: number;
  nextStatusAt?: number;
  refundedAt?: number;
}
export interface TokomiReviewRecord {
  id: string;
  orderId: string;
  productId: number;
  productName: string;
  store: string;
  rating: number;
  comment: string;
  createdAt: number;
}
const storage = (): Storage | null => {
  if (typeof window === 'undefined') return null;
  try { return rawSpaceStorage ? createSpaceStorage(rawSpaceStorage, SESSION_SPACE_ID) : window.localStorage; }
  catch { return window.localStorage; }
};
const readList = <T,>(key: string): T[] => {
  try { const raw = storage()?.getItem('tokomi:' + key); const value = raw ? JSON.parse(raw) : []; return Array.isArray(value) ? value : []; }
  catch { return []; }
};
const writeList = <T,>(key: string, value: T[]) => {
  try { storage()?.setItem('tokomi:' + key, JSON.stringify(value)); } catch {}
};
const randomMinutes = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1));
export const readTokomiOrders = (): TokomiOrderRecord[] => readList<TokomiOrderRecord>('orders');
export const writeTokomiOrders = (orders: TokomiOrderRecord[]) => writeList('orders', orders);
export const readTokomiReturns = (): TokomiReturnRecord[] => readList<TokomiReturnRecord>('returns');
export const writeTokomiReturns = (returns: TokomiReturnRecord[]) => writeList('returns', returns);
export const readTokomiReviews = (): TokomiReviewRecord[] => readList<TokomiReviewRecord>('reviews');
export const writeTokomiReviews = (reviews: TokomiReviewRecord[]) => writeList('reviews', reviews);

export const advanceTokomiOrderTimers = (orders: TokomiOrderRecord[], now = Date.now()): TokomiOrderRecord[] => {
  let changed = false;
  const updated = orders.map(order => {
    let status = order.status;
    let nextStatusAt = order.nextStatusAt;
    while (nextStatusAt && nextStatusAt <= now) {
      if (status === 'Dikemas') {
        status = 'Dikirim';
        nextStatusAt += randomMinutes(10, 20) * 60_000;
      } else if (status === 'Dikirim') {
        status = 'Sudah Diterima';
        nextStatusAt = undefined;
      } else break;
    }
    if (status === order.status && nextStatusAt === order.nextStatusAt) return order;
    changed = true;
    return { ...order, status, nextStatusAt };
  });
  if (changed) writeTokomiOrders(updated);
  return updated;
};

export const advanceTokomiReturnTimers = (returns: TokomiReturnRecord[], now = Date.now()): TokomiReturnRecord[] => {
  let changed = false;
  const updated = returns.map(record => {
    let status = record.status;
    let nextStatusAt = record.nextStatusAt;
    while (nextStatusAt && nextStatusAt <= now) {
      if (status === 'Menunggu Persetujuan') status = 'Disetujui';
      else if (status === 'Disetujui') status = 'Penjemputan Paket';
      else if (status === 'Penjemputan Paket') status = 'Pengembalian Uang';
      else break;
      nextStatusAt += randomMinutes(1, 5) * 60_000;
    }
    if (status === record.status && nextStatusAt === record.nextStatusAt) return record;
    changed = true;
    return { ...record, status, nextStatusAt };
  });
  if (changed) writeTokomiReturns(updated);
  return updated;
};
