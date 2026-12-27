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
const storage = (): Storage | null => {
  if (typeof window === 'undefined') return null;
  try { return rawSpaceStorage ? createSpaceStorage(rawSpaceStorage, SESSION_SPACE_ID) : window.localStorage; }
  catch { return window.localStorage; }
};
export const readTokomiOrders = (): TokomiOrderRecord[] => {
  try { const raw = storage()?.getItem('tokomi:orders'); return raw ? JSON.parse(raw) : []; }
  catch { return []; }
};
export const writeTokomiOrders = (orders: TokomiOrderRecord[]) => {
  try { storage()?.setItem('tokomi:orders', JSON.stringify(orders)); } catch {}
};
export const advanceTokomiOrderTimers = (orders: TokomiOrderRecord[], now = Date.now()): TokomiOrderRecord[] => {
  let changed = false;
  const updated = orders.map(order => {
    if (!order.nextStatusAt || now < order.nextStatusAt) return order;
    changed = true;
    if (order.status === 'Dikemas') return { ...order, status: 'Dikirim', nextStatusAt: now + (20 + Math.floor(Math.random() * 11)) * 60_000 };
    if (order.status === 'Dikirim') return { ...order, status: 'Sudah diterima', nextStatusAt: undefined };
    return order;
  });
  if (changed) writeTokomiOrders(updated);
  return updated;
};
