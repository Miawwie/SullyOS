// Step 3 — fill id/en/zh dictionaries for the keys created by apply.mjs.
//   export GEMINI_API_KEY=...        (optional GEMINI_MODEL=...)
//   node scripts/i18n/translate.mjs
// No API key? Run it once: it writes i18n-audit/to-translate.json. Get {key:{id,en}} translations
// from any AI chat, save as i18n-audit/translations.json and run:
//   node scripts/i18n/translate.mjs --from=i18n-audit/translations.json
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { parseArgs, loadDict, applyEdits, sq, DICT_FILE, OUT_DIR, ensureOutDir, readJson } from './lib.mjs';

const args = parseArgs();
const dict = loadDict();
const newKeys = readJson(path.join(OUT_DIR, 'new-keys.json'), {});
const pending = Object.entries(newKeys).filter(([k]) => !dict.langs.id.entries.has(k));
if (!pending.length) { console.log('Nothing to translate.'); process.exit(0); }

const ph = (s) => (String(s).match(/\{[A-Za-z0-9_]+\}/g) || []).sort().join(',');
const MODEL = process.env.GEMINI_MODEL || 'gemini-flash-lite-latest';

const PROMPT = `You translate UI strings of a React app called "Sully OS" from Simplified Chinese into Indonesian (id) and English (en).
Rules:
- Natural, professional UI language; no word-by-word literal translation.
- Keep product names, brand names, AI model names, protocol names and technical terms (API, URL, token, JSON...) as they are.
- Keep emoji, punctuation style, line breaks and every {placeholder} exactly as in the source.
- Consistent terms: Settings=Pengaturan/Settings, Save=Simpan/Save, Cancel=Batal/Cancel, Backup=Cadangkan/Backup, Restore=Pulihkan/Restore, Delete=Hapus/Delete, Search=Cari/Search.
- Keep length reasonable for buttons and labels.
Input: a JSON object {"key": "中文"}.
Output: ONLY a JSON object {"key": {"id": "...", "en": "..."}} with exactly the same keys. No markdown fences.`;

async function callApi(batch) {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
    body: JSON.stringify({ systemInstruction: { parts: [{ text: PROMPT }] }, contents: [{ role: 'user', parts: [{ text: JSON.stringify(Object.fromEntries(batch)) }] }], generationConfig: { maxOutputTokens: 8000, responseMimeType: 'application/json' } }),
  });
  if (!res.ok) throw new Error(`API ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = await res.json();
  const txt = data.candidates[0].content.parts.map((c) => c.text || '').join('').trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  return JSON.parse(txt);
}

let result = {};
if (args.from) {
  result = readJson(path.resolve(args.from), null);
  if (!result) { console.error('Cannot read ' + args.from); process.exit(1); }
} else if (process.env.GEMINI_API_KEY) {
  const size = 40;
  for (let i = 0; i < pending.length; i += size) {
    const batch = pending.slice(i, i + size);
    let part;
    for (let attempt = 1; attempt <= 3 && !part; attempt++) {
      try { part = await callApi(batch); } catch (e) { console.warn(`batch ${i / size + 1} attempt ${attempt}: ${e.message}`); }
    }
    if (part) Object.assign(result, part);
    console.log(`translated ${Math.min(i + size, pending.length)}/${pending.length}`);
  }
  ensureOutDir();
  fs.writeFileSync(path.join(OUT_DIR, 'translations.json'), JSON.stringify(result, null, 2));
} else {
  ensureOutDir();
  fs.writeFileSync(path.join(OUT_DIR, 'to-translate.json'), JSON.stringify(Object.fromEntries(pending), null, 2));
  console.log('No GEMINI_API_KEY set. Wrote i18n-audit/to-translate.json');
  console.log('Translate it (prompt is at the top of scripts/i18n/translate.mjs), save as i18n-audit/translations.json, then run with --from=i18n-audit/translations.json');
  process.exit(0);
}

// validate + collect
const add = { id: [], en: [], zh: [] };
let skipped = 0;
for (const [key, zh] of pending) {
  const t = result[key];
  if (!t || !t.id || !t.en || ph(t.id) !== ph(zh) || ph(t.en) !== ph(zh)) { skipped++; console.warn(`skip "${key}" (${zh.slice(0, 20)}): missing or placeholder mismatch`); continue; }
  add.id.push([key, t.id]); add.en.push([key, t.en]); add.zh.push([key, zh]);
}

// insert into the three dictionaries in LanguageContext.tsx
const edits = [];
for (const lang of ['id', 'en', 'zh']) {
  const obj = dict.langs[lang].node;
  if (!add[lang].length) continue;
  const props = obj.properties;
  if (props.length && !props.hasTrailingComma) edits.push({ start: props[props.length - 1].getEnd(), end: props[props.length - 1].getEnd(), text: ',' });
  const pos = obj.getEnd() - 1;
  edits.push({ start: pos, end: pos, text: '  ' + add[lang].map(([k, v]) => `${k}: ${sq(v)},`).join('\n    ') + '\n  ' });
}
fs.writeFileSync(DICT_FILE, applyEdits(dict.text, edits));
console.log(`Added ${add.id.length} keys to the 3 dictionaries in context/LanguageContext.tsx` + (skipped ? ` (${skipped} skipped — rerun to retry)` : ''));
console.log('Next: node scripts/i18n/verify.mjs');
