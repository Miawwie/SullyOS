/** Pesanan yang sudah sampai dan belum pernah dibuka/ditutup notifikasinya, terbaru dulu. */
export function listNewArrivals<T extends { id: string; status: string; deliveredAt?: number }>(orders: T[], seen: string[]): T[] {
  return orders
    .filter(order => order.status === 'Sudah Diterima' && order.deliveredAt && !seen.includes(order.id))
    .sort((a, b) => b.deliveredAt! - a.deliveredAt!);
}

export function formatArrivalAge(deliveredAt: number, now: number): string {
  const minutes = Math.floor(Math.max(0, now - deliveredAt) / 60_000);
  if (minutes < 1) return 'baru saja';
  if (minutes < 60) return `${minutes} menit yg lalu`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)} jam yg lalu`;
  return `${Math.floor(minutes / (24 * 60))} hari yg lalu`;
}

/** Paket untuk karakter yang sudah sampai tapi belum diumumkan di chatnya. */
export function listUnpostedDeliveries<T extends { id: string; status: string; deliveredAt?: number; recipientId?: string }>(orders: T[], posted: string[]): T[] {
  return orders.filter(order => order.status === 'Sudah Diterima' && order.deliveredAt && order.recipientId && !posted.includes(order.id));
}
