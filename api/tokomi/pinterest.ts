export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method Not Allowed' });

  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
  const query = typeof req.body?.query === 'string' ? req.body.query.trim().slice(0, 160) : '';
  if (!token) return res.status(401).json({ error: 'Pinterest Access Token belum diisi.' });
  if (!query) return res.status(400).json({ error: 'Kata pencarian wajib diisi.' });

  try {
    const url = new URL('https://api.pinterest.com/v5/search/pins');
    url.searchParams.set('query', query);
    const upstream = await fetch(url.toString(), {
      headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' }
    });
    const raw = await upstream.text();
    let data: any;
    try { data = JSON.parse(raw); } catch { data = null; }
    if (!upstream.ok) {
      const detail = String(data?.message || data?.error?.message || raw || '').slice(0, 500);
      const hint = upstream.status === 401
        ? 'Token tidak valid atau kedaluwarsa.'
        : upstream.status === 403
          ? 'Token tidak memiliki izin. Pastikan scope pins:read dan boards:read tersedia.'
          : upstream.status === 429
            ? 'Pinterest membatasi permintaan. Coba lagi nanti.'
            : 'Pinterest API menolak permintaan.';
      return res.status(upstream.status).json({ error: hint, detail, status: upstream.status });
    }
    const items = Array.isArray(data?.items) ? data.items : [];
    const images = items.map((pin: any) => {
      const imageSet = pin?.media?.images || pin?.images || {};
      const selected = imageSet['1200x'] || imageSet['600x'] || imageSet['400x300'] || imageSet.original || Object.values(imageSet)[0] as any;
      const imageUrl = typeof selected === 'string' ? selected : selected?.url;
      if (typeof imageUrl !== 'string' || !/^https:\/\//i.test(imageUrl)) return null;
      const sourceUrl = pin?.id
        ? 'https://www.pinterest.com/pin/' + encodeURIComponent(String(pin.id)) + '/'
        : typeof pin?.url === 'string' ? pin.url : '';
      return { id: String(pin?.id || imageUrl), url: imageUrl, sourceUrl, altText: String(pin?.alt_text || pin?.title || pin?.description || 'Pinterest Pin') };
    }).filter(Boolean);
    return res.status(200).json({ images });
  } catch (error: any) {
    return res.status(502).json({ error: error?.message || 'Pinterest request failed.' });
  }
}
