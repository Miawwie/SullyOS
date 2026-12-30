export default async function handler(req: any, res: any) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed." });
  }

  const raw = typeof req.query?.url === "string" ? req.query.url : "";
  if (!raw) return res.status(400).json({ error: "URL album diperlukan." });

  let albumUrl: URL;
  try { albumUrl = new URL(raw); } catch {
    return res.status(400).json({ error: "URL tidak valid." });
  }

  const host = albumUrl.hostname.toLowerCase();
  if (albumUrl.protocol !== "https:" ||
      !(host === "bandcamp.com" || host.endsWith(".bandcamp.com")) ||
      !/^\/(album|track)\//.test(albumUrl.pathname)) {
    return res.status(400).json({ error: "Masukkan link album atau lagu Bandcamp." });
  }

  try {
    const upstream = await fetch(albumUrl.toString(), {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; SullyOS/1.0)" },
      signal: AbortSignal.timeout(12000)
    });
    if (!upstream.ok) {
      return res.status(502).json({ error: \`Bandcamp merespons HTTP \${upstream.status}.\` });
    }

    const html = await upstream.text();
    const metaTags = html.match(/<meta\b[^>]*>/gi) || [];
    let playerUrl = "";
    for (const tag of metaTags) {
      const property = tag.match(/(?:property|name)=["']og:video["']/i);
      const content = tag.match(/content=["']([^"']+)["']/i);
      if (property && content) {
        playerUrl = content[1].replace(/&amp;/g, "&").replace(/&#x2F;/gi, "/");
        break;
      }
    }

    if (!playerUrl) {
      const idMatch = html.match(/<!--\s*album id\s+(\d+)\s*-->/i) ||
        html.match(/["']album_id["']\s*:\s*(\d+)/i);
      if (idMatch) {
        playerUrl = \`https://bandcamp.com/EmbeddedPlayer/album=\${idMatch[1]}/size=large/bgcol=ffffff/linkcol=0687f5/tracklist=true/transparent=true/\`;
      }
    }

    let parsedPlayer: URL | null = null;
    try { parsedPlayer = new URL(playerUrl); } catch {}
    if (!parsedPlayer ||
        parsedPlayer.hostname !== "bandcamp.com" ||
        !parsedPlayer.pathname.startsWith("/EmbeddedPlayer/")) {
      return res.status(422).json({ error: "Player tidak ditemukan. Pastikan link album bisa dibuka publik." });
    }

    res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");
    return res.status(200).json({ playerUrl: parsedPlayer.toString() });
  } catch (error: any) {
    const message = error?.name === "TimeoutError"
      ? "Bandcamp terlalu lama merespons."
      : "Gagal mengambil halaman Bandcamp.";
    return res.status(502).json({ error: message });
  }
}