// Cari teks Mandarin baru, terjemahkan dengan Gemini, simpan ke extra2.json.
// Pakai: GEMINI_API_KEY=XXX node my-i18n/translate-neww.mjs 
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const key = process.env.GEMINI_API_KEY;
const model = process.env.GEMINI_MODEL || 'gemini-flash-lite-latest';
const read = (f) => JSON.parse(fs.readFileSync(new URL(f, import.meta.url)));
const dict = read('./dictionary.json');
const extra = read('./extra.json');
const extra2 = read('./extra2.json');
const CJK = /[\u3400-\u9fff]/, found = new Set();
const ROOTS = ['apps', 'components', 'context', 'hooks', 'App.tsx', 'constants.tsx'];

function scan(p) {
  if (!fs.existsSync(p)) return;
  if (fs.statSync(p).isDirectory()) return fs.readdirSync(p).forEach((n) => scan(path.join(p, n)));
  if (!/\.(tsx?|jsx?)$/.test(p) || /\.test\./.test(p)) return;

  const source = fs.readFileSync(p, 'utf8');
  const scriptKind = /\.jsx?$/.test(p) ? ts.ScriptKind.JSX : ts.ScriptKind.TSX;
  const visit = (node) => {
    if (ts.isStringLiteral(node) || ts.isJsxText(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      const t = node.text.trim().replace(/\s+/g, ' ');
      // teks panjang dilewati: biasanya prompt AI, bukan tampilan
      if (CJK.test(t) && t.length <= 120 && !dict[t] && !extra[t] && !extra2[t]) found.add(t);
    } else if (ts.isTemplateExpression(node)) {
      const parts = [node.head.text, ...node.templateSpans.map((span) => span.literal.text)];
      const skipped = new Set();

      for (const part of parts) {
        const t = part.trim().replace(/\s+/g, ' ');
        if (CJK.test(t) && t.length <= 120 && !dict[t] && !extra[t] && !extra2[t]) found.add(t);
      }
    }
    ts.forEachChild(node, visit);
  };

  visit(ts.createSourceFile(p, source, ts.ScriptTarget.Latest, true, scriptKind));
}

ROOTS.forEach(scan);
const list = [...found];
console.log(`${list.length} teks baru`);
if (!list.length) process.exit(0);
if (!key) { console.log('Isi GEMINI_API_KEY untuk menerjemahkan.'); process.exit(1); }

const getPlaceholders = (value) => value.match(/\{[^{}]+\}/g) || [];

const skipped = new Set();
for (let i = 0; i < list.length; i += 40) {
  const batch = list.slice(i, i + 40);
  const delays = [5000, 10000, 20000];
  let res;
  let ok = false;

  for (let attempt = 0; attempt <= delays.length; attempt++) {
    try {
      res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          contents: [{ parts: [{ text: 'Translate these Chinese UI strings. Keep {placeholders}. Return a JSON array, same order and length, each item [indonesian, english].\n' + JSON.stringify(batch) }] }],
          generationConfig: { responseMimeType: 'application/json' },
        }),
      });
    } catch (e) {
      console.log('Koneksi gagal:', e.message, '(jalankan lagi nanti, progres tersimpan)');
      break;
    }

    if (res.ok) {
      ok = true;
      break;
    }

    if ((res.status === 503 || res.status === 429) && attempt < delays.length) {
      console.log(`Retry ${attempt + 1}/${delays.length} (${res.status}) dalam ${delays[attempt] / 1000}s...`);
      await new Promise((r) => setTimeout(r, delays[attempt]));
      continue;
    }

    break;
  }

  if (!ok) {
    console.log('Berhenti:', res?.status ?? 'network error', '(jalankan lagi nanti, progres tersimpan)');
    break;
  }

  try {
    const out = JSON.parse((await res.json()).candidates[0].content.parts[0].text);
    if (!Array.isArray(out) || out.length !== batch.length) throw new Error('jumlah hasil tidak cocok');

    batch.forEach((source, j) => {
      const pair = out[j];
      if (
        !Array.isArray(pair) ||
        pair.length !== 2 ||
        pair.some((value) => typeof value !== 'string' || !value.trim())
      ) {
        console.log(`Terjemahan dilewati (format tidak valid): ${source}`);
        return;
      }

      const expected = getPlaceholders(source);
      const idPlaceholders = getPlaceholders(pair[0]);
      const enPlaceholders = getPlaceholders(pair[1]);
      if (
        JSON.stringify(expected) !== JSON.stringify(idPlaceholders) ||
        JSON.stringify(expected) !== JSON.stringify(enPlaceholders)
      ) {
        console.log(`Terjemahan dilewati (placeholder berubah): ${source}`);
        return;
      }

      extra2[source] = pair;
    });
  } catch (e) {
    batch.forEach((item) => skipped.add(item));
    console.log('Satu kelompok dilewati:', e.message);
  }

  fs.writeFileSync(new URL('./extra2.json', import.meta.url), JSON.stringify(extra2, null, 1));
  console.log(`${Math.min(i + 40, list.length)}/${list.length}`);
  await new Promise((r) => setTimeout(r, 6000));
}

const _srcList = typeof list !== 'undefined' ? list : [];
const remaining = [...new Set([..._srcList.filter((item) => !extra2[item]), ...skipped])];
fs.writeFileSync(
  new URL('./untranslated.bak.json', import.meta.url),
  JSON.stringify(remaining, null, 2) + '\n',
  'utf8'
);
console.log(`Backup belum diterjemahkan: ${remaining.length} item -> my-i18n/untranslated.bak.json`);
