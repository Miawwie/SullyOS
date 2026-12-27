export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method Not Allowed' });

  const accessKey = String(req.headers.authorization || '').replace(/^Bearer\\s+/i, '').trim();
  const query = typeof req.body?.query === 'string' ? req.body.query.trim().slice(0, 120) : '';
  const category = typeof req.body?.category === 'string' ? req.body.category.trim().slice(0, 80) : '';
  if (!query) return res.status(400).json({ error: 'Nama produk wajib diisi.' });
  const searchQuery = [query, category].filter(Boolean).join(' ');

  if (accessKey) {
    try {
      const url = new URL('https://api.unsplash.com/search/photos');
      url.searchParams.set('query', searchQuery);
      url.searchParams.set('per_page', '8');
      url.searchParams.set('orientation', 'squarish');
      const response = await fetch(url.toString(), {
        headers: { Authorization: 'Client-ID ' + accessKey, 'Accept-Version': 'v1' }
      });
      if (response.ok) {
        const data: any = await response.json();
        const photo = Array.isArray(data.results) ? data.results.find((item: any) => item?.urls?.regular && item?.links?.html) : null;
        if (photo) {
          const attributionUrl = String(photo.links.html) + '?utm_source=Tokomi&utm_medium=referral';
          const photographer = String(photo.user?.name || 'Unsplash contributor');
          return res.status(200).json({
            imageUrl: String(photo.urls.regular),
            sourceUrl: String(photo.links.html),
            imageSource: 'Unsplash',
            imageCredit: 'Photo by ' + photographer + ' on Unsplash',
            attributionUrl
          });
        }
      }
    } catch (error) {
      console.warn('[Tokomi] Unsplash lookup failed; trying Wikimedia Commons', error);
    }
  }

  try {
    const url = new URL('https://commons.wikimedia.org/w/api.php');
    url.searchParams.set('action', 'query');
    url.searchParams.set('generator', 'search');
    url.searchParams.set('gsrsearch', searchQuery);
    url.searchParams.set('gsrnamespace', '6');
    url.searchParams.set('gsrlimit', '8');
    url.searchParams.set('prop', 'imageinfo');
    url.searchParams.set('iiprop', 'url|extmetadata');
    url.searchParams.set('iiurlwidth', '900');
    url.searchParams.set('format', 'json');
    const response = await fetch(url.toString(), { headers: { 'Api-User-Agent': 'Tokomi/1.0' } });
    if (!response.ok) throw new Error('Wikimedia Commons returned ' + response.status);
    const data: any = await response.json();
    const pages = Object.values(data?.query?.pages || {}) as any[];
    const page = pages.find((item: any) => item?.imageinfo?.[0]?.thumburl || item?.imageinfo?.[0]?.url);
    if (page) {
      const info = page.imageinfo[0];
      const metadata = info.extmetadata || {};
      const strip = (value: any) => String(value?.value || '').replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&#039;/g, "'").trim();
      const artist = strip(metadata.Artist) || strip(metadata.Credit) || 'Wikimedia Commons contributor';
      const license = strip(metadata.LicenseShortName) || 'License details on source page';
      const sourceUrl = 'https://commons.wikimedia.org/?curid=' + page.pageid;
      return res.status(200).json({
        imageUrl: String(info.thumburl || info.url),
        sourceUrl,
        imageSource: 'Wikimedia Commons',
        imageCredit: artist + ' · ' + license,
        attributionUrl: sourceUrl
      });
    }
  } catch (error) {
    console.warn('[Tokomi] Wikimedia Commons lookup failed', error);
  }

  return res.status(200).json({ imageUrl: '', sourceUrl: '', imageSource: '', imageCredit: '', attributionUrl: '' });
}
