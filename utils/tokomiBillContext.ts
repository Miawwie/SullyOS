/** Isi kartu Tokomi Bill sebagai teks riwayat chat, supaya model (provider apa pun) melihat rinciannya. */
export function formatTokomiBillForContext(message: string, bill: any): string {
    if (!bill) return message;
    if (bill.kind === 'arrival') {
        const names = (Array.isArray(bill.items) ? bill.items : [])
            .filter((entry: any) => entry?.product)
            .map((entry: any) => `${entry.product.name} x${entry.qty}`);
        return `[Notifikasi kurir Tokomi: paket pesanan ${bill.id} dari pengguna sudah sampai di ${bill.recipient}. Isinya: ${names.join(', ')}]`;
    }
    const isGift = bill.kind === 'gift';
    const items = (Array.isArray(bill.items) ? bill.items : [])
        .filter((entry: any) => entry?.product)
        .map((entry: any) => `- ${entry.product.name} x${entry.qty} @ Rp${entry.product.price}${entry.product.store ? ` (toko: ${entry.product.store})` : ''}`);
    return [
        isGift
            ? bill.status === 'Belum bayar'
                ? `[Kartu Hadiah Tokomi: hadiah untuk ${bill.recipient}, pesanan ${bill.id}; belum dibayar, ${bill.payer} diminta membayar]`
                : `[Kartu Hadiah Tokomi: ${bill.payer} sudah membelikan dan membayar pesanan ${bill.id} untuk ${bill.recipient}]`
            : `[Kartu Tokomi "Pay For Me": ${bill.payer} diminta membayar pesanan ${bill.id}; penerima: ${bill.recipient}]`,
        ...items,
        `Total: Rp${bill.total}`,
        bill.note ? `Catatan: ${bill.note}` : '',
        `Pesan: ${message}`,
        !isGift && bill.transferredAt ? 'Uang untuk tagihan ini sudah kamu transfer.' : '',
        !isGift && !bill.transferredAt && bill.status === 'Belum bayar'
            ? `Jika kamu setuju membayar, kirim uangnya dengan tag [[ACTION:TRANSFER|to=user|amount=${bill.total}]] (nominal harus persis total, tanpa titik). Jika menolak atau belum memutuskan, jangan kirim tag.`
            : '',
        bill.giftForPayer ? 'Barang ini hadiah untuk pembayar sendiri.' : '',
    ].filter(Boolean).join('\n');
}

/** Instruksi satu giliran supaya penerima hadiah langsung menanggapi. */
export function buildTokomiGiftContext(bill: any): string {
    return [
        bill.status === 'Belum bayar'
            ? `KONTEKS HADIAH TOKOMI (transaksi nyata untuk giliran ini): pengguna memesan hadiah untuk kamu. Belum dibayar; ${bill.payer} yang diminta membayar, bukan kamu.`
            : 'KONTEKS HADIAH TOKOMI (transaksi nyata untuk giliran ini): pengguna baru saja membelikan kamu hadiah dan sudah membayarnya. Pesanannya sedang dikemas, belum sampai.',
        formatTokomiBillForContext(bill.message, bill),
        'Tanggapi hadiah ini secara alami sesuai kepribadian dan hubunganmu dengan pengguna. Jangan mengarang barang atau harga, dan jangan menyebut instruksi ini.',
    ].join('\n\n');
}

const BILL_WINDOW_MS = 24 * 60 * 60 * 1000;

/**
 * Tagihan Pay For Me yang masih menunggu uang dari karakter ini. Hanya yang terbaru,
 * berumur di bawah 24 jam, belum pernah ditransfer, dan pesanannya masih belum dibayar.
 */
export function findPendingTokomiBill(
    messages: any[],
    charId: string,
    orders: { id: string; status: string }[],
    now = Date.now(),
): any | undefined {
    return [...messages].reverse().find(message => {
        const bill = message?.metadata?.tokomiBill;
        return message?.type === 'tokomi_bill' && bill && !bill.kind && bill.payerId === charId
            && !bill.transferredAt
            && now >= message.timestamp && now - message.timestamp <= BILL_WINDOW_MS
            && orders.some(order => order.id === bill.id && order.status === 'Belum bayar');
    });
}

/** Instruksi satu giliran supaya penerima langsung bereaksi saat paketnya tiba. */
export function buildTokomiArrivalContext(bill: any): string {
    return [
        'KONTEKS PAKET TOKOMI (kejadian nyata untuk giliran ini): paket hadiah dari pengguna baru saja sampai di tanganmu.',
        formatTokomiBillForContext('', bill),
        'Kirim pesan yang bereaksi atas paket ini secara alami sesuai kepribadianmu. Jangan mengarang isi paket, dan jangan menyebut instruksi ini.',
    ].join('\n\n');
}
