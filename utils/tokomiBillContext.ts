/** Isi kartu Tokomi Bill sebagai teks riwayat chat, supaya model (provider apa pun) melihat rinciannya. */
export function formatTokomiBillForContext(message: string, bill: any): string {
    if (!bill) return message;
    const items = (Array.isArray(bill.items) ? bill.items : [])
        .filter((entry: any) => entry?.product)
        .map((entry: any) => `- ${entry.product.name} x${entry.qty} @ Rp${entry.product.price}${entry.product.store ? ` (toko: ${entry.product.store})` : ''}`);
    return [
        `[Kartu Tokomi "Pay For Me": ${bill.payer} diminta membayar pesanan ${bill.id}; penerima: ${bill.recipient}]`,
        ...items,
        `Total: Rp${bill.total}`,
        bill.note ? `Catatan: ${bill.note}` : '',
        `Pesan: ${message}`,
    ].filter(Boolean).join('\n');
}
