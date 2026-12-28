export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method Not Allowed' });

  const accessKey = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
  const query = typeof req.body?.query === 'string' ? req.body.query.trim().slice(0, 120) : '';
  const category = typeof req.body?.category === 'string' ? req.body.category.trim().slice(0, 80) : '';
  const excluded = new Set<string>(Array.isArray(req.body?.exclude)
    ? req.body.exclude.filter((value: unknown) => typeof value === 'string').slice(0, 500)
    : []);
  if (!query) return res.status(400).json({ error: 'Nama produk wajib diisi.' });
  const searchQuery = [query, category].filter(Boolean).join(' ');

  const hashImageUrl = (value: string) => {
    let a = 2166136261, b = 0x12345678;
    for (let i = 0; i < value.length; i++) {
      const code = value.charCodeAt(i);
      a = Math.imul(a ^ code, 16777619);
      b = Math.imul(b ^ code, 16777619);
    }
    return (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0');
  };

  const chooseRandom = <T,>(items: T[]): T | null => items.length
    ? items[Math.floor(Math.random() * items.length)]
    : null;

  // Bing Images is attempted first. It does not require an API key, but its
  // public HTML response can change or be rate-limited; fallbacks remain available.
  try {
    const url = new URL('https://www.bing.com/images/search');
    url.searchParams.set('q', searchQuery);
    url.searchParams.set('form', 'HDRSC3');
    url.searchParams.set('first', '1');
    const response = await fetch(url.toString(), {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml'
      }
    });
    if (response.ok) {
      const html = await response.text();
      const decode = (value: string) => value
        .replace(/&quot;/g, '"').replace(/&#34;/g, '"').replace(/&#39;/g, "'")
        .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
      const candidates: Array<{ imageUrl: string; sourceUrl: string }> = [];
      const matches = html.matchAll(/(?:^|\s)m="([^"]+)"/g);
      for (const match of matches) {
        try {
          const metadata = JSON.parse(decode(match[1]));
          const imageUrl = String(metadata?.murl || '');
          const sourceUrl = String(metadata?.purl || '');
          if (!/^https:\/\//i.test(imageUrl) || excluded.has(hashImageUrl(imageUrl))) continue;
          if (/\.(?:svg|gif)(?:[?#]|$)/i.test(imageUrl)) continue;
          if (!candidates.some(item => hashImageUrl(item.imageUrl) === hashImageUrl(imageUrl))) candidates.push({ imageUrl, sourceUrl });
        } catch {
          // Ignore malformed image metadata and continue through Bing results.
        }
      }
      const selected = chooseRandom(candidates);
      if (selected) {
        return res.status(200).json({
          imageUrl: selected.imageUrl,
          sourceUrl: selected.sourceUrl || 'https://www.bing.com/images/search?q=' + encodeURIComponent(searchQuery),
          imageSource: 'Bing Images',
          imageCredit: 'Image result from Bing Images',
          attributionUrl: selected.sourceUrl || 'https://www.bing.com/images/search?q=' + encodeURIComponent(searchQuery)
        });
      }
    }
  } catch (error) {
    console.warn('[Tokomi] Bing Images lookup failed; trying fallback sources', error);
  }

  if (accessKey) {
    try {
      const url = new URL('https://api.unsplash.com/search/photos');
      url.searchParams.set('query', searchQuery);
      url.searchParams.set('per_page', '30');
      url.searchParams.set('orientation', 'squarish');
      const response = await fetch(url.toString(), {
        headers: { Authorization: 'Client-ID ' + accessKey, 'Accept-Version': 'v1' }
      });
      if (response.ok) {
        type UnsplashPhoto = { urls: { regular: string }; links: { html: string }; user?: { name?: string } };
        const data = await response.json() as { results?: Array<{ urls?: { regular?: string }; links?: { html?: string }; user?: { name?: string } }> };
        const photos = Array.isArray(data.results) ? data.results.filter((item): item is UnsplashPhoto =>
          typeof item?.urls?.regular === 'string' && typeof item?.links?.html === 'string'
          && !excluded.has(hashImageUrl(item.urls.regular))
        ) : [];
        const photo = chooseRandom<UnsplashPhoto>(photos);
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
    url.searchParams.set('gsrlimit', '30');
    url.searchParams.set('prop', 'imageinfo');
    url.searchParams.set('iiprop', 'url|extmetadata');
    url.searchParams.set('iiurlwidth', '900');
    url.searchParams.set('format', 'json');
    const response = await fetch(url.toString(), { headers: { 'Api-User-Agent': 'Tokomi/1.0' } });
    if (!response.ok) throw new Error('Wikimedia Commons returned ' + response.status);
    const data: any = await response.json();
    const pages = (Object.values(data?.query?.pages || {}) as any[]).filter((item: any) => {
      const imageUrl = String(item?.imageinfo?.[0]?.thumburl || item?.imageinfo?.[0]?.url || '');
      return imageUrl && !excluded.has(hashImageUrl(imageUrl));
    });
    const page = chooseRandom(pages);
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
