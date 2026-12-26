export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method Not Allowed' });
  const token = String(req.headers.authorization || '').replace(/^Bearer\\s+/i, '').trim();
  const query = typeof req.body?.query === 'string' ? req.body.query.trim().slice(0, 160) : '';
  if (!token || !query) return res.status(400).json({ error: 'Token Pinterest dan kata pencarian wajib diisi.' });
  try {
    const upstream = await fetch('https://api.pinterest.com/v5/search/pins?query=' + encodeURIComponent(query) + '&page_size=10', { headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' } });
    const raw = await upstream.text();
    if (!upstream.ok) return res.status(upstream.status).json({ error: 'Pinterest API menolak permintaan.', detail: raw.slice(0, 500) });
    const data = JSON.parse(raw);
    const images = (Array.isArray(data.items) ? data.items : []).map((pin: any) => {
      const imageSet = pin?.media?.images || pin?.images || {};
      const selected = imageSet['1200x'] || imageSet.original || imageSet['600x'] || Object.values(imageSet)[0] as any;
      const url = typeof selected === 'string' ? selected : selected?.url;
      return url ? { url, sourceUrl: typeof pin.url === 'string' ? pin.url : '' } : null;
    }).filter(Boolean);
    return res.status(200).json({ images });
  } catch (error: any) { return res.status(502).json({ error: error?.message || 'Pinterest request failed' }); }
}
