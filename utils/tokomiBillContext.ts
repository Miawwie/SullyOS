/** Isi kartu Tokomi Bill sebagai teks riwayat chat, supaya model (provider apa pun) melihat rinciannya. */
export function formatTokomiBillForContext(message: string, bill: any): string {
    if (!bill) return message;
    const isGift = bill.kind === 'gift';
    const items = (Array.isArray(bill.items) ? bill.items : [])
        .filter((entry: any) => entry?.product)
        .map((entry: any) => `- ${entry.product.name} x${entry.qty} @ Rp${entry.product.price}${entry.product.store ? ` (toko: ${entry.product.store})` : ''}`);
    return [
        isGift
            ? `[Kartu Hadiah Tokomi: ${bill.payer} sudah membelikan dan membayar pesanan ${bill.id} untuk ${bill.recipient}]`
            : `[Kartu Tokomi "Pay For Me": ${bill.payer} diminta membayar pesanan ${bill.id}; penerima: ${bill.recipient}]`,
        ...items,
        `Total: Rp${bill.total}`,
        bill.note ? `Catatan: ${bill.note}` : '',
        `Pesan: ${message}`,
    ].filter(Boolean).join('\n');
}

/** Instruksi satu giliran supaya penerima hadiah langsung menanggapi. */
export function buildTokomiGiftContext(bill: any): string {
    return [
        'KONTEKS HADIAH TOKOMI (transaksi nyata untuk giliran ini): pengguna baru saja membelikan kamu hadiah dan sudah membayarnya. Pesanannya sedang dikemas, belum sampai.',
        formatTokomiBillForContext(bill.message, bill),
        'Tanggapi hadiah ini secara alami sesuai kepribadian dan hubunganmu dengan pengguna. Jangan mengarang barang atau harga, dan jangan menyebut instruksi ini.',
    ].join('\n\n');
}
