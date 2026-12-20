// Penjaga non-destruktif — jalankan setelah SETIAP tahap, sebelum commit.
//   node scripts/i18n/guard.mjs                 # bandingkan working tree dengan HEAD
//   node scripts/i18n/guard.mjs --base=master   # bandingkan dengan branch/commit lain
//   node scripts/i18n/guard.mjs --allow=utils/db.ts   # izinkan file inti tertentu
// Exit code 1 bila ada pelanggaran keras.
import { execFileSync } from 'node:child_process';
import { parseArgs, loadDict, HAS_CJK, classify } from './core.mjs';

const args = parseArgs();
const base = args.base || 'HEAD';
const allow = new Set(String(args.allow || '').split(',').map((s) => s.trim()).filter(Boolean));
const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1024 * 1024 * 1024 });
let errors = 0, warns = 0;
const err = (m) => { errors++; console.log('✗ ' + m); };
const warn = (m) => { warns++; console.log('! ' + m); };
const ok = (m) => console.log('✓ ' + m);

const files = git('diff', '--name-only', base).split('\n').map((s) => s.trim()).filter(Boolean);
if (!files.length) { console.log('Tidak ada perubahan terhadap ' + base); process.exit(0); }
console.log(`${files.length} file berubah terhadap ${base}\n`);

// 1. file inti / build / non-UI
for (const f of files) {
  if (classify(f).category === 'core-protected' && !allow.has(f)) err(`file inti DILINDUNGI berubah: ${f} (periksa manual lalu --allow=${f})`);
  if (/^(api|server|worker|cloudflare|netlify|infra|ios|native)\//.test(f)) err(`folder non-UI berubah: ${f}`);
  if (/(^|\/)(package\.json|pnpm-lock\.yaml|vite\.config\.ts|tsconfig\.json|capacitor\.config\.json|wrangler[\w.]*\.jsonc|vercel\.json|netlify\.toml)$/.test(f)) err(`file konfigurasi build berubah: ${f}`);
}

// 2. teks Mandarin tidak boleh hilang dari kode kecuali ada di kamus zh
const dict = loadDict();
const zhBlob = [...dict.langs.zh.entries.values()].filter(Boolean).join('\n');
const runs = (s) => s.match(/[\u3400-\u9fff\uf900-\ufaff][\u3400-\u9fff\uf900-\ufaff0-9A-Za-z，。！？、：；（）《》“”‘’…·—\s]*/g) || [];
let lost = 0;
const patchOf = (f) => { try { return git('diff', '-U0', base, '--', f); } catch { return ''; } };
for (const f of files) {
  if (!/\.(tsx?|jsx?)$/.test(f) || f === 'context/LanguageContext.tsx') continue;
  const rem = [], add = [];
  for (const l of patchOf(f).split('\n')) {
    if (l.startsWith('---') || l.startsWith('+++')) continue;
    if (l.startsWith('-')) rem.push(l.slice(1)); else if (l.startsWith('+')) add.push(l.slice(1));
  }
  const addBlob = add.join('\n');
  const missing = [];
  for (const l of rem) {
    if (!HAS_CJK.test(l) || /^\s*(\/\/|\/\*|\*)/.test(l)) continue;
    for (const r0 of runs(l)) {
      const r = r0.trim();
      if (!r || addBlob.includes(r) || zhBlob.includes(r)) continue;
      const core = r.replace(/[^\u3400-\u9fff]/g, '').slice(0, 6);
      if (core.length >= 2 && (zhBlob.includes(core) || addBlob.includes(core))) continue;
      missing.push(r);
    }
  }
  if (missing.length) { lost += missing.length; err(`${f}: ${missing.length} teks Mandarin hilang dari kode & tidak ada di kamus zh → "${missing[0].slice(0, 30)}"`); }
}
if (!lost) ok('semua teks Mandarin yang dihapus dari kode masih ada (di kode atau kamus zh)');

// 3. LanguageContext.tsx hanya boleh bertambah
if (files.includes('context/LanguageContext.tsx')) {
  const rem = [], add = [];
  for (const l of patchOf('context/LanguageContext.tsx').split('\n')) {
    if (l.startsWith('---') || l.startsWith('+++')) continue;
    if (l.startsWith('-')) rem.push(l.slice(1).replace(/,\s*$/, '').trim()); else if (l.startsWith('+')) add.push(l.slice(1).replace(/,\s*$/, '').trim());
  }
  const addSet = new Set(add);
  const gone = rem.filter((l) => l && !addSet.has(l));
  if (gone.length) err(`LanguageContext.tsx: ${gone.length} baris dihapus/diubah (harus non-destruktif). Contoh: ${gone[0].slice(0, 90)}`);
  else ok('LanguageContext.tsx: hanya penambahan');
}

// 4. heuristik: identifier hilang, any, menyentuh storage/jaringan/Gemini
const DECL = /\b(?:function|class|interface|type|enum)\s+([A-Za-z_$][\w$]*)|\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*[=:]/;
for (const f of files) {
  if (!/\.(tsx?|jsx?)$/.test(f) || f === 'context/LanguageContext.tsx') continue;
  const rem = [], add = [];
  for (const l of patchOf(f).split('\n')) {
    if (l.startsWith('---') || l.startsWith('+++')) continue;
    if (l.startsWith('-')) rem.push(l.slice(1)); else if (l.startsWith('+')) add.push(l.slice(1));
  }
  const addBlob = add.join('\n');
  for (const l of rem) {
    const m = l.match(DECL); const name = m && (m[1] || m[2]);
    if (name && !new RegExp('\\b' + name.replace(/\$/g, '\\$') + '\\b').test(addBlob)) { warn(`${f}: deklarasi \`${name}\` hilang dari diff (rename/hapus?)`); break; }
  }
  if (add.some((l) => /\bas any\b|:\s*any\b/.test(l)) && !rem.some((l) => /\bas any\b|:\s*any\b/.test(l))) warn(`${f}: menambah \`any\``);
  if (add.some((l) => /localStorage\.(set|remove)Item|indexedDB|fetch\(|axios|GoogleGenerativeAI|gemini/i.test(l)) && !rem.some((l) => /localStorage|indexedDB|fetch\(|gemini/i.test(l)))
    warn(`${f}: baris tambahan menyentuh storage/jaringan/Gemini — pastikan bukan perubahan logika`);
}

console.log(`\n${errors} pelanggaran, ${warns} peringatan.`);
console.log(errors ? 'JANGAN commit dulu. Perbaiki lalu jalankan ulang.' : 'Lanjut: node scripts/i18n/verify.mjs && pnpm exec tsc --noEmit');
process.exit(errors ? 1 : 0);
