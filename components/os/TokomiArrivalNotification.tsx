import React, { useEffect, useState } from 'react';
import { X } from '@phosphor-icons/react';
import { useOS } from '../../context/OSContext';
import { AppID } from '../../types';
import { DB } from '../../utils/db';
import { advanceTokomiOrderTimers, readPostedArrivals, readSeenArrivals, readTokomiOrders, writePostedArrivals, writeSeenArrivals, TokomiOrderRecord } from '../../utils/tokomiPayForMe';
import { formatArrivalAge, listNewArrivals, listUnpostedDeliveries } from '../../utils/tokomiArrival';

// Ditandai sebelum disimpan supaya pengecekan berikutnya tidak mengirim kartu yang sama dua kali.
const postDelivery = async (order: TokomiOrderRecord) => {
  writePostedArrivals([...readPostedArrivals(), order.id]);
  const items = order.items?.length ? order.items : [{ product: order.product, qty: order.qty }];
  const content = `Paket sudah sampai: ${items.map(item => item.product?.name).filter(Boolean).join(', ')}`;
  const tokomiBill = { kind: 'arrival', id: order.id, items, total: order.total, payer: order.payer, recipient: order.recipient, status: order.status, createdAt: order.deliveredAt };
  try {
    await DB.saveMessage({ charId: order.recipientId!, role: 'user', type: 'tokomi_bill', content, timestamp: order.deliveredAt!, metadata: { source: 'tokomi', tokomiBill } });
    window.dispatchEvent(new CustomEvent('tokomi:chat-updated', { detail: { charId: order.recipientId } }));
    // Event terpisah: hanya TokomiBillWorker yang membalas, supaya tidak ada balasan ganda saat chatnya sedang terbuka.
    window.dispatchEvent(new CustomEvent('tokomi:arrival-reaction', { detail: { orderId: `${order.id}:arrival`, bill: tokomiBill, characterId: order.recipientId } }));
  } catch (error) {
    writePostedArrivals(readPostedArrivals().filter(id => id !== order.id));
    console.error('[Tokomi] gagal menyimpan notifikasi paket ke chat', error);
  }
};

/** Notifikasi paket sampai: dihitung dari data pesanan lokal, tanpa API. Tetap ada sampai dibuka atau ditutup. */
export default function TokomiArrivalNotification() {
  const { openApp } = useOS();
  const [arrivals, setArrivals] = useState<TokomiOrderRecord[]>([]);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const check = () => {
      const time = Date.now();
      const orders = advanceTokomiOrderTimers(readTokomiOrders(), time);
      setNow(time);
      listUnpostedDeliveries(orders, readPostedArrivals()).forEach(order => void postDelivery(order));
      setArrivals(listNewArrivals(orders, readSeenArrivals()));
    };
    check();
    const timer = window.setInterval(check, 5000);
    document.addEventListener('visibilitychange', check);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', check); };
  }, []);

  const dismiss = (id: string) => {
    writeSeenArrivals([...readSeenArrivals(), id]);
    setArrivals(current => current.filter(order => order.id !== id));
  };

  if (!arrivals.length) return null;
  return (
    <div className="absolute left-3 right-3 top-[calc(var(--safe-area-top,0px)+42px)] z-[67] mx-auto flex max-w-[420px] flex-col gap-2">
      {arrivals.slice(0, 3).map(order => {
        const items = order.items?.length ? order.items : [{ product: order.product, qty: order.qty }];
        const names = items.map((item: any) => item.product?.name).filter(Boolean).join(', ');
        return (
          <aside key={order.id} role="status" className="relative rounded-[22px] border border-white/20 bg-[#2c2c2e]/70 text-white shadow-lg backdrop-blur-2xl backdrop-saturate-150">
            <button
              type="button"
              className="flex w-full items-center gap-3 p-3 pr-9 text-left"
              onClick={() => { dismiss(order.id); openApp(AppID.Tokomi); }}
            >
              {order.product?.image && <img src={order.product.image} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover" />}
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-semibold">Pesanan anda sudah sampai</span>
                <span className="mt-0.5 block text-xs leading-snug text-white/75 line-clamp-2">{names}</span>
                <span className="mt-1 block text-right text-[10px] text-white/50">{formatArrivalAge(order.deliveredAt!, now)}</span>
              </span>
            </button>
            <button type="button" aria-label="Tutup notifikasi" onClick={() => dismiss(order.id)} className="absolute right-2 top-2 p-1 text-white/50">
              <X size={14} />
            </button>
          </aside>
        );
      })}
    </div>
  );
}
