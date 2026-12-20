// Langkah 3 — menerjemahkan key baru (i18n-audit/new-keys.json) ke id + en dan memasukkannya ke context/LanguageContext.tsx.
// Gratis: pakai Gemini API (kunci gratis dari https://aistudio.google.com/apikey) ATAU chat AI gratis (jalur manual).
//
// Jalur A — Gemini API (otomatis, bisa dihentikan & dilanjutkan kapan saja):
//   export GEMINI_API_KEY=...                       # (opsional) GEMINI_MODEL=gemini-flash-lite-latest
//   node scripts/i18n/translate.mjs                 # terjemahkan semua yang tertunda
//   node scripts/i18n/translate.mjs --limit=300     # hanya 300 string (uji coba)
//   node scripts/i18n/translate.mjs --rpm=8         # permintaan per menit (turunkan bila sering kena 429)
//
// Jalur B — chat AI gratis (tanpa API key):
//   node scripts/i18n/translate.mjs --export=120    # buat i18n-audit/chunks/chunk-001.json ... + PROMPT.txt
//   (tempel PROMPT.txt + isi satu chunk ke chat AI, simpan jawabannya sebagai i18n-audit/chunks-done/chunk-001.json)
//   node scripts/i18n/translate.mjs --import=i18n-audit/chunks-done
//
// Hasil tervalidasi (placeholder {x} identik, tanpa teks Mandarin di id/en) disimpan di i18n-audit/translations.json
// lalu DITAMBAHKAN ke tiga kamus. Tidak ada entri lama yang diubah.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs, loadDict, insertKeys, OUT_DIR, readJson, writeJson, HAS_CJK, placeholders as ph, ensureOutDir } from './core.mjs';

const args = parseArgs();
const MODEL = process.env.GEMINI_MODEL || 'gemini-flash-lite-latest';
const RPM = Number(args.rpm || 10);
const MAX_ITEMS = Number(args.items || 40);
const MAX_CHARS = Number(args.chars || 3500);
const CACHE = path.join(OUT_DIR, 'translations.json');

const RULES = `Terjemahkan teks antarmuka (UI), dialog, dan narasi aplikasi "Sully OS" dari Mandarin Sederhana ke Bahasa Indonesia (id) dan Inggris (en).
Aturan:
- Natural, sesuai konteks aplikasi (companion/sim/chat karakter). Jangan harfiah kata per kata.
- Pertahankan persis: setiap {placeholder}, emoji, tanda baca khas, baris baru (\\n), tanda kutip 「」, HTML/markup.
- Nama produk, nama model AI, protokol, istilah teknis (API, URL, token, JSON, Live2D, VRM, MCP) tetap.
- Nama karakter/tempat milik cerita biarkan (boleh pinyin/aslinya) dan konsisten.
- Istilah konsisten: 设置=Pengaturan/Settings, 保存=Simpan/Save, 取消=Batal/Cancel, 备份=Cadangkan/Backup, 恢复=Pulihkan/Restore, 删除=Hapus/Delete, 搜索=Cari/Search, 角色=Karakter/Character.
- Panjang wajar untuk tombol dan label.
Masukan: objek JSON {"key": "中文"}. Keluaran: HANYA objek JSON {"key": {"id": "...", "en": "..."}} dengan key yang sama persis. Tanpa pagar markdown.`;

const dict = loadDict();
const newKeys = readJson(path.join(OUT_DIR, 'new-keys.json'), {});
let cache = readJson(CACHE, {});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function valid(key, zh, t) {
  if (!t || typeof t.id !== 'string' || typeof t.en !== 'string') return 'format';
  if (!t.id.trim() || !t.en.trim()) return 'kosong';
  if (ph(t.id) !== ph(zh) || ph(t.en) !== ph(zh)) return 'placeholder berbeda';
  const stripPlaceholders = (s) => s.replace(/\{[^{}]*\}/g, '');
  if (!args['allow-cjk'] && (HAS_CJK.test(stripPlaceholders(t.id)) || HAS_CJK.test(stripPlaceholders(t.en))) && !/「|」/.test(zh)) return 'masih ada teks Mandarin';
  return null;
}

// ---------------------------------------------------------------- jalur B: ekspor / impor
if (args.export) {
  const size = Number(args.export) || 120;
  const pending = Object.entries(newKeys).filter(([k]) => !dict.langs.id.entries.has(k) && !cache[k]);
  const dir = path.join(OUT_DIR, 'chunks');
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  let n = 0;
  for (let i = 0; i < pending.length; i += size) {
    n++;
    writeJson(path.join(dir, `chunk-${String(n).padStart(3, '0')}.json`), Object.fromEntries(pending.slice(i, i + size)));
  }
  fs.writeFileSync(path.join(dir, 'PROMPT.txt'), RULES + '\n\nIsi chunk menyusul di bawah ini. Balas hanya JSON.\n');
  console.log(`${pending.length} string → ${n} chunk di i18n-audit/chunks/. Tempel PROMPT.txt lalu isi satu chunk ke chat AI.`);
  console.log('Simpan jawaban di i18n-audit/chunks-done/chunk-001.json dst., lalu: node scripts/i18n/translate.mjs --import=i18n-audit/chunks-done');
  process.exit(0);
}
if (args.import) {
  const dir = path.resolve(args.import);
  let got = 0, bad = 0;
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) {
    let j;
    try { j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8').replace(/^```(?:json)?/i, '').replace(/```\s*$/, '')); } catch { console.warn(`! ${f}: bukan JSON valid`); continue; }
    for (const [k, t] of Object.entries(j)) {
      const zh = newKeys[k];
      if (zh == null) continue;
      const why = valid(k, zh, t);
      if (why) { bad++; console.warn(`! ${f} ${k}: ${why}`); continue; }
      cache[k] = { id: t.id, en: t.en }; got++;
    }
  }
  writeJson(CACHE, cache);
  console.log(`Diimpor ${got} terjemahan (${bad} ditolak).`);
}

// ---------------------------------------------------------------- jalur A: Gemini
async function callApi(batch) {
  const body = {
    systemInstruction: { parts: [{ text: RULES }] },
    contents: [{ role: 'user', parts: [{ text: JSON.stringify(Object.fromEntries(batch)) }] }],
    generationConfig: { maxOutputTokens: 8192, responseMimeType: 'application/json', temperature: 0.2 },
  };
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY }, body: JSON.stringify(body),
  });
  if (!res.ok) { const t = await res.text(); const e = new Error(`API ${res.status}: ${t.slice(0, 400)}`); e.status = res.status; e.body = t; throw e; }
  const data = await res.json();
  const txt = (data.candidates?.[0]?.content?.parts || []).map((c) => c.text || '').join('').trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  return JSON.parse(txt);
}

let lastCall = 0, quotaDone = false;
async function paced(batch) {
  for (let attempt = 1; attempt <= 6; attempt++) {
    const wait = lastCall + 60000 / RPM - Date.now();
    if (wait > 0) await sleep(wait);
    lastCall = Date.now();
    try { return await callApi(batch); } catch (e) {
      if (e.status === 429) {
        if (/PerDay|per day|daily/i.test(e.body || '')) { quotaDone = true; throw e; }
        const m = (e.body || '').match(/retry(?:Delay)?"?[^0-9]{0,12}(\d+(?:\.\d+)?)\s*s/i);
        const delay = (m ? Math.ceil(Number(m[1])) + 2 : 15 * attempt) * 1000;
        console.warn(`  429 (batas per menit) — tunggu ${Math.round(delay / 1000)} dtk`);
        await sleep(delay); continue;
      }
      if (e.status >= 500 || e instanceof SyntaxError) { await sleep(3000 * attempt); continue; }
      throw e;
    }
  }
  throw new Error('gagal setelah 6 percobaan');
}

async function translateBatch(batch, depth = 0) {
  let part;
  try { part = await paced(batch); } catch (e) {
    if (quotaDone) throw e;
    if (batch.length > 1 && depth < 3) { const mid = Math.ceil(batch.length / 2); await translateBatch(batch.slice(0, mid), depth + 1); await translateBatch(batch.slice(mid), depth + 1); return; }
    console.warn(`  lewati "${batch[0][0]}": ${e.message.slice(0, 120)}`); return;
  }
  const retry = [];
  for (const [k, zh] of batch) {
    const t = part[k];
    const why = valid(k, zh, t);
    if (why) { retry.push([k, zh, why]); continue; }
    cache[k] = { id: t.id, en: t.en };
  }
  if (retry.length && depth < 2) {
    console.warn(`  ${retry.length} ditolak (${[...new Set(retry.map((r) => r[2]))].join(', ')}), coba ulang`);
    await translateBatch(retry.map(([k, zh]) => [k, zh]), depth + 1);
  } else if (retry.length) for (const [k, zh, why] of retry) console.warn(`  GAGAL ${k} (${why}): ${zh.slice(0, 40)}`);
}

if (!args.import) {
  let pending = Object.entries(newKeys).filter(([k]) => !dict.langs.id.entries.has(k) && !cache[k]);
  if (args.limit) pending = pending.slice(0, Number(args.limit));
  if (!pending.length) console.log('Tidak ada key baru yang perlu diterjemahkan.');
  else if (!process.env.GEMINI_API_KEY) {
    ensureOutDir();
    console.log(`${pending.length} string menunggu, tetapi GEMINI_API_KEY belum diatur.`);
    console.log('• Kunci gratis: https://aistudio.google.com/apikey  →  export GEMINI_API_KEY=...');
    console.log('• Atau jalur manual: node scripts/i18n/translate.mjs --export=120');
  } else {
    const batches = [];
    let cur = [], chars = 0;
    for (const e of pending) {
      if (cur.length && (cur.length >= MAX_ITEMS || chars + e[1].length > MAX_CHARS)) { batches.push(cur); cur = []; chars = 0; }
      cur.push(e); chars += e[1].length;
    }
    if (cur.length) batches.push(cur);
    console.log(`${pending.length} string, ${batches.length} permintaan, model ${MODEL}, ${RPM}/menit (≈ ${Math.ceil(batches.length / RPM)} menit)`);
    let done = 0;
    try {
      for (const b of batches) {
        await translateBatch(b);
        done += b.length;
        writeJson(CACHE, cache); // checkpoint tiap batch
        console.log(`  ${Math.min(done, pending.length)}/${pending.length}`);
      }
    } catch (e) {
      console.warn(`\nBerhenti: ${e.message.slice(0, 200)}`);
      if (quotaDone) console.warn('Kuota harian habis. Progres tersimpan — jalankan lagi besok (atau pakai jalur manual --export).');
    }
    writeJson(CACHE, cache);
  }
}

// ---------------------------------------------------------------- masukkan ke kamus (hanya menambah)
const add = { id: [], en: [], zh: [] };
let skipped = 0;
for (const [key, zh] of Object.entries(newKeys)) {
  if (dict.langs.id.entries.has(key)) continue;
  const t = cache[key];
  if (!t) { skipped++; continue; }
  add.id.push([key, t.id]); add.en.push([key, t.en]); add.zh.push([key, zh]);
}
if (add.id.length) {
  fs.writeFileSync(dict.file, insertKeys(dict, add));
  console.log(`✓ ${add.id.length} key ditambahkan ke tiga kamus di context/LanguageContext.tsx`);
} else console.log('Tidak ada key yang siap dimasukkan ke kamus.');
if (skipped) console.log(`${skipped} key belum diterjemahkan — jalankan ulang perintah ini (progres tersimpan).`);
console.log('Berikutnya: node scripts/i18n/verify.mjs');
