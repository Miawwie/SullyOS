// Langkah 4 — pemeriksaan konsistensi (exit code 1 bila ada kesalahan keras).
//   node scripts/i18n/verify.mjs
import fs from 'node:fs';
import ts from 'typescript';
import { listFiles, loadDict, parseFile, rel, HAS_CJK, placeholders as ph } from './core.mjs';

const dict = loadDict();
const L = dict.langs;
let errors = 0, warns = 0;
const err = (m) => { errors++; console.log('✗ ' + m); };
const warn = (m) => { warns++; console.log('! ' + m); };
const ok = (m) => console.log('✓ ' + m);

for (const lang of ['id', 'en', 'zh']) if (!L[lang]) err(`bahasa "${lang}" tidak ada di translations`);
if (errors) process.exit(1);

// 1. kamus: key sama di 3 bahasa, tanpa duplikat, tanpa nilai kosong
for (const lang of ['id', 'en', 'zh']) {
  const seen = new Set();
  for (const k of L[lang].keyList) { if (seen.has(k)) err(`key ganda "${k}" di ${lang}`); seen.add(k); }
}
const ids = new Set(L.id.entries.keys());
for (const lang of ['en', 'zh']) {
  for (const k of ids) if (!L[lang].entries.has(k)) err(`key "${k}" hilang di ${lang}`);
  for (const k of L[lang].entries.keys()) if (!ids.has(k)) err(`key "${k}" ada di ${lang} tetapi tidak di id`);
}
for (const lang of ['id', 'en', 'zh']) for (const [k, v] of L[lang].entries) if (v == null || String(v).trim() === '') err(`nilai kosong "${k}" di ${lang}`);
let phBad = 0;
for (const k of ids) {
  const a = ph(L.id.entries.get(k)), b = ph(L.en.entries.get(k)), c = ph(L.zh.entries.get(k));
  if (a !== b || a !== c) { phBad++; if (phBad <= 20) err(`placeholder berbeda "${k}": id[${a}] en[${b}] zh[${c}]`); }
}
if (phBad > 20) err(`...dan ${phBad - 20} key lain dengan placeholder berbeda`);
if (!errors) ok(`kamus: ${ids.size} key, identik di id / en / zh`);

// 2. id/en tidak boleh berisi Mandarin (fallback tidak sengaja)
let cjkLeak = 0;
for (const lang of ['id', 'en']) for (const [k, v] of L[lang].entries) if (v && HAS_CJK.test(v) && !/「|」/.test(L.zh.entries.get(k) || '')) { cjkLeak++; if (cjkLeak <= 10) warn(`"${k}" di ${lang} masih berisi Mandarin: ${v.slice(0, 40)}`); }
if (cjkLeak > 10) warn(`...dan ${cjkLeak - 10} lainnya`);
if (!cjkLeak) ok('tidak ada teks Mandarin di kamus id / en');

// 3. t('key') dan tx('中文') di kode
const files = listFiles(null);
const usedT = new Map(), usedTx = new Map();
const zhSet = new Set([...L.zh.entries.values()].filter(Boolean));
for (const f of files) {
  const { sf } = parseFile(f);
  const walk = (n) => {
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.arguments[0] && (ts.isStringLiteral(n.arguments[0]) || ts.isNoSubstitutionTemplateLiteral(n.arguments[0]))) {
      const name = n.expression.text, v = n.arguments[0].text, at = `${rel(f)}:${sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1}`;
      if (name === 't') { if (!usedT.has(v)) usedT.set(v, at); }
      else if (name === 'tx' || name === 'i18nTx') { if (!usedTx.has(v)) usedTx.set(v, at); }
    }
    ts.forEachChild(n, walk);
  };
  walk(sf);
}
let missingT = 0;
for (const [k, at] of usedT) if (!ids.has(k)) { missingT++; if (missingT <= 20) err(`t('${k}') dipakai tetapi tidak ada di kamus (${at})`); }
if (!missingT) ok(`${usedT.size} key t('...') dipakai, semuanya terdefinisi`);
let missingTx = 0;
for (const [zh, at] of usedTx) if (!zhSet.has(zh)) { missingTx++; if (missingTx <= 10) warn(`tx() belum ada terjemahannya: "${zh.slice(0, 30)}" (${at})`); }
if (missingTx > 10) warn(`...dan ${missingTx - 10} teks tx() lain belum diterjemahkan → jalankan translate.mjs`);
if (!missingTx) ok(`${usedTx.size} teks tx('...') dipakai, semuanya ada di kamus`);

// 4. runtime & provider
const ctxText = fs.readFileSync(dict.file, 'utf8');
if (!ctxText.includes('@i18n-runtime:begin')) err('runtime tx() belum terpasang → node scripts/i18n/install-runtime.mjs'); else ok('runtime tx() terpasang');
if (/(^|\n)\s*(const|function)\s+tx\b/.test(ctxText.replace(/@i18n-runtime:begin[\s\S]*?@i18n-runtime:end/, ''))) warn('ada deklarasi `tx` lain di LanguageContext.tsx');
const providers = files.filter((f) => /<LanguageProvider[\s>]/.test(fs.readFileSync(f, 'utf8')));
if (providers.length === 0) err('<LanguageProvider> tidak dirender di mana pun (cek appEntry.tsx / App.tsx)');
else if (providers.length > 1) warn('LanguageProvider muncul di beberapa file: ' + providers.map(rel).join(', '));
else ok(`LanguageProvider dipasang di ${rel(providers[0])}`);

console.log(`\n${errors} kesalahan, ${warns} peringatan.`);
console.log(errors ? 'Perbaiki dulu.' : 'Lanjut: pnpm exec tsc --noEmit && pnpm build');
process.exit(errors ? 1 : 0);
