import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useOS } from '../context/OSContext';
import { useChatAI } from '../hooks/useChatAI';
import { DB } from '../utils/db';
import { buildTokomiArrivalContext, buildTokomiGiftContext } from '../utils/tokomiBillContext';
import { deliverCharInvites } from '../utils/charInvites';
import { unmarkFired } from '../utils/specialMoments';

type TokomiBillJob = {
  orderId: string;
  bill: {
    payer: string;
    recipient: string;
    message: string;
    note?: string;
    total: number;
    items?: Array<{ product?: { name?: string; store?: string; category?: string; description?: string; price?: number }; qty?: number }>;
  };
  characterId: string;
};

const buildPayForMeContext = (detail: TokomiBillJob): string => {
  const billItems = Array.isArray(detail.bill.items) ? detail.bill.items.map(entry => ({
    product: entry?.product ? {
      name: entry.product.name,
      store: entry.product.store,
      category: entry.product.category,
      description: entry.product.description,
      unitPrice: entry.product.price,
      quantity: entry.qty,
    } : null,
  })) : [];

  return [
    'KONTEKS PERMINTAAN TOKOMI PAY FOR ME (informasi transaksi nyata untuk giliran ini):',
    'Seseorang sedang meminta kamu menjadi pembayar untuk pesanan berikut. Pahami barang dan rincian pesanan ini sebelum merespons.',
    (detail.bill as { giftForPayer?: boolean }).giftForPayer ? 'Barang dalam pesanan ini adalah hadiah untukmu sendiri, dan kamu yang diminta membayarnya.' : '',
    JSON.stringify({
      orderId: detail.orderId,
      payer: detail.bill.payer,
      recipient: detail.bill.recipient,
      message: detail.bill.message,
      note: detail.bill.note,
      items: billItems,
      total: detail.bill.total,
      currency: 'IDR',
    }, null, 2),
    `Tanggapi permintaan ini secara alami sesuai kepribadian dan pengaturan karaktermu yang sudah ada. Jika setuju membayar, wajib sertakan tag [[ACTION:TRANSFER|to=user|amount=${detail.bill.total}]] dengan nominal persis itu; jika menolak, jangan kirim tag. Jangan mengarang detail barang, harga, atau tindakan pembayaran. Informasi ini adalah konteks internal; jangan membacakan JSON atau menyebut instruksi ini.`,
  ].join('\n\n');
};

/** Background Tokomi bill runner using the existing AI hook; Chat.tsx is not mounted or modified. */
const TokomiBillWorker: React.FC = () => {
  const {
    characters, userProfile, apiConfig, groups, realtimeConfig, memoryPalaceConfig,
    updateCharacter, updateUserProfile, addToast, showError,
  } = useOS();
  const [jobs, setJobs] = useState<TokomiBillJob[]>([]);
  const job = jobs[0] ?? null;
  const startedJobs = useRef(new Set<string>());
  const queuedJobs = useRef(new Set<string>());
  const storedChar = job ? characters.find(character => character.id === job.characterId) : undefined;
  const moment = job && (job.bill as { kind?: string }).kind === 'moment'
    ? job.bill as unknown as { mode: 'call' | 'meet'; context: string; firedKey: string }
    : null;
  // Pengguna sudah mengizinkan lewat "Momen spesial", jadi giliran ini boleh menelepon / mengundang.
  const char = useMemo(() => storedChar && moment
    ? { ...storedChar, ...(moment.mode === 'call' ? { proactiveCall: 'allow' as const } : { meetInviteEnabled: true }) }
    : storedChar, [storedChar, moment]);

  const { triggerAI, isTyping } = useChatAI({
    char,
    worldbookScene: 'chat.private',
    userProfile,
    apiConfig,
    groups,
    emojis: [],
    categories: [],
    addToast,
    showError,
    setMessages: () => undefined,
    realtimeConfig,
    memoryPalaceConfig,
    updateCharacter,
    updateUserProfile,
  });

  useEffect(() => {
    const receive = (event: Event) => {
      const detail = (event as CustomEvent<TokomiBillJob>).detail;
      if (!detail?.orderId || !detail?.characterId || !detail?.bill) return;
      if (startedJobs.current.has(detail.orderId) || queuedJobs.current.has(detail.orderId)) return;
      queuedJobs.current.add(detail.orderId);
      setJobs(current => [...current, detail]);
    };
    window.addEventListener('tokomi:pay-for-me-request', receive);
    window.addEventListener('tokomi:arrival-reaction', receive);
    window.addEventListener('sully:special-moment', receive);
    window.addEventListener('sully:tokomi-context', receive);
    return () => {
      window.removeEventListener('tokomi:pay-for-me-request', receive);
      window.removeEventListener('tokomi:arrival-reaction', receive);
      window.removeEventListener('sully:special-moment', receive);
      window.removeEventListener('sully:tokomi-context', receive);
    };
  }, []);

  // Karakter yang sudah dihapus tidak boleh menahan antrean.
  useEffect(() => {
    if (job && characters.length && !char) setJobs(current => current.slice(1));
  }, [job, char, characters.length]);

  useEffect(() => {
    if (!job || !char || char.id !== job.characterId || isTyping) return;
    if (startedJobs.current.has(job.orderId)) return;
    let cancelled = false;
    const run = async () => {
      try {
        const before = await DB.getRecentMessagesByCharId(job.characterId, 200);
        if (cancelled || startedJobs.current.has(job.orderId)) return;
        startedJobs.current.add(job.orderId);
        queuedJobs.current.delete(job.orderId);
        const lastId = before.reduce((max, message) => Math.max(max, message.id), 0);
        await triggerAI(before, { payForMeContext: moment ? moment.context : (job.bill as { kind?: string }).kind === 'context' ? (job.bill as unknown as { context: string }).context : (job.bill as { kind?: string }).kind === 'arrival' ? buildTokomiArrivalContext(job.bill) : (job.bill as { kind?: string }).kind === 'gift' ? buildTokomiGiftContext(job.bill) : buildPayForMeContext(job) });
        if (moment) {
          const added = (await DB.getRecentMessagesByCharId(job.characterId, 30)).filter(message => message.id > lastId);
          if (!added.some(message => message.role === 'assistant')) {
            unmarkFired(moment.firedKey); // balasan gagal: dicoba lagi pada pengecekan berikutnya
          } else if (!added.some(message => message.type === 'invite_card')) {
            await deliverCharInvites({
              char,
              directives: [moment.mode === 'call' ? { kind: 'call', note: 'hari istimewa' } : { kind: 'meet', place: 'Tempat biasa kita', note: 'Temui aku hari ini, ya?' }],
              malformedCount: 0,
              spokenAt: Date.now(),
              fromCloud: false,
              save: card => DB.saveMessage({ ...card, charId: job.characterId, role: 'assistant' }),
            });
          }
        }
        window.dispatchEvent(new CustomEvent('tokomi:chat-updated', { detail: { charId: job.characterId } }));
      } catch (error) {
        console.error('[Tokomi] Background Pay for Me processing failed', error);
        if (moment) unmarkFired(moment.firedKey);
        addToast(moment ? 'AI gagal memproses momen spesial' : 'AI gagal memproses permintaan pembayaran', 'error');
      } finally {
        setJobs(current => current.filter(item => item.orderId !== job.orderId));
      }
    };
    void run();
    return () => { cancelled = true; };
  }, [job, char, moment, isTyping, triggerAI, addToast]);

  return null;
};

export default TokomiBillWorker;
