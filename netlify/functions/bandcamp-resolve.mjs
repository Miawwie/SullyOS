export default async (req, context) => {
  const raw = new URL(req.url).searchParams.get("url");
  if (!raw) return Response.json({ error: "URL album diperlukan." }, { status: 400 });
  let albumUrl;
  try { albumUrl = new URL(raw); } catch { return Response.json({ error: "URL tidak valid." }, { status: 400 }); }
  const host = albumUrl.hostname.toLowerCase();
  if (albumUrl.protocol !== "https:" || !(host === "bandcamp.com" || host.endsWith(".bandcamp.com")) || !/^\/(album|track)\//.test(albumUrl.pathname)) {
    return Response.json({ error: "Masukkan link album atau lagu Bandcamp." }, { status: 400 });
  }
  try {
    const upstream = await fetch(albumUrl.toString(), {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; SullyOS/1.0)" },
      signal: AbortSignal.timeout(12000)
    });
    if (!upstream.ok) return Response.json({ error: \`Bandcamp merespons HTTP \${upstream.status}.\` }, { status: 502 });
    const html = await upstream.text();
    const metaTags = html.match(/<meta\b[^>]*>/gi) || [];
    let playerUrl = "";
    for (const tag of metaTags) {
      const property = tag.match(/(?:property|name)=["']og:video["']/i);
      const content = tag.match(/content=["']([^"']+)["']/i);
      if (property && content) { playerUrl = content[1].replace(/&amp;/g, "&").replace(/&#x2F;/gi, "/"); break; }
    }
    if (!playerUrl) {
      const idMatch = html.match(/<!--\s*album id\s+(\d+)\s*-->/i) || html.match(/["']album_id["']\s*:\s*(\d+)/i);
      if (idMatch) playerUrl = \`https://bandcamp.com/EmbeddedPlayer/album=\${idMatch[1]}/size=large/bgcol=ffffff/linkcol=0687f5/tracklist=true/transparent=true/\`;
    }
    let parsedPlayer;
    try { parsedPlayer = new URL(playerUrl); } catch {}
    if (!parsedPlayer || parsedPlayer.hostname !== "bandcamp.com" || !parsedPlayer.pathname.startsWith("/EmbeddedPlayer/")) {
      return Response.json({ error: "ID/player album tidak ditemukan. Pastikan link album bisa dibuka publik." }, { status: 422 });
    }
    return Response.json({ playerUrl: parsedPlayer.toString() }, { headers: { "Cache-Control": "public, max-age=300" } });
  } catch (error) {
    return Response.json({ error: error?.name === "TimeoutError" ? "Bandcamp terlalu lama merespons." : "Gagal mengambil halaman Bandcamp." }, { status: 502 });
  }
};