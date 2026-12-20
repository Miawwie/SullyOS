// Laporan jujur: sisa teks Mandarin & status (bagian 12 master prompt) -> i18n-audit/REPORT.md
//   node scripts/i18n/report.mjs                        # tanpa build
//   node scripts/i18n/report.mjs --base=master --run    # juga jalankan verify, guard, tsc, build
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { parseArgs, listFiles, parseFile, loadDict, ensureOutDir, OUT_DIR, rel, HAS_CJK, classify, STAGES, CATEGORIES } from './core.mjs';

const args = parseArgs();
const base = args.base || 'master';
const dict = loadDict();
const L = dict.langs;

// hitung teks Mandarin tampilan yang BELUM dibungkus t()/tx()
function scan(file) {
  const { sf } = parseFile(file);
  let left = 0, wrapped = 0;
  const inWrap = (n) => { for (let p = n.parent; p; p = p.parent) { if (ts.isCallExpression(p) && ts.isIdentifier(p.expression) && /^(t|tx|i18nTx)$/.test(p.expression.text)) return true; if (ts.isFunctionLike(p)) break; } return false; };
  const v = (n) => {
    if (ts.isJsxText(n) && HAS_CJK.test(n.text)) left++;
    else if ((ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) && HAS_CJK.test(n.text)) { const p = n.parent; if (p && ts.isCallExpression(p) && ts.isIdentifier(p.expression) && /^(t|tx|i18nTx)$/.test(p.expression.text)) wrapped++; else if (!(ts.isImportDeclaration(p) || ts.isLiteralTypeNode(p))) left++; }
    else if (ts.isTemplateExpression(n) && (HAS_CJK.test(n.head.text) || n.templateSpans.some((s) => HAS_CJK.test(s.literal.text)))) left++;
    ts.forEachChild(n, v);
  };
  v(sf);
  return { left, wrapped };
}

const out = ['# Laporan i18n SullyOS', '', `Dibuat: ${new Date().toISOString()} · pembanding: \`${base}\``, ''];
let changed = [];
try { changed = execFileSync('git', ['diff', '--name-only', base], { encoding: 'utf8' }).split('\n').filter(Boolean); } catch { /* tanpa git */ }
out.push(`## 1. File yang diubah (${changed.length})`, '', ...changed.slice(0, 400).map((f) => `- ${f}`), changed.length > 400 ? `- ...dan ${changed.length - 400} lainnya` : '', '');

const perFile = [];
let totalWrapped = 0;
for (const f of listFiles(null)) { const s = scan(f); totalWrapped += s.wrapped; if (s.left) perFile.push({ file: rel(f), ...s }); }
const cat = {}, stg = {};
for (const p of perFile) { const c = classify(p.file); cat[c.category] = (cat[c.category] || 0) + p.left; if (c.stage) stg[c.stage] = (stg[c.stage] || 0) + p.left; }
out.push('## 2. Sisa teks Mandarin yang belum melewati t()/tx()', '', `Sudah dibungkus (tx/t): ${totalWrapped}`, '',
  '| Kategori | Sisa |', '|---|---:|', ...Object.entries(CATEGORIES).map(([k, v]) => `| ${v} | ${cat[k] || 0} |`), '',
  '| Tahap | Sisa |', '|---|---:|', ...Object.entries(STAGES).map(([n, s]) => `| ${n}. ${s} | ${stg[n] || 0} |`), '',
  'Sisa terbanyak:', '', ...perFile.sort((a, b) => b.left - a.left).slice(0, 40).map((p) => `- ${p.file}: ${p.left}`), '',
  '_Angka ini mencakup juga teks yang sengaja dibiarkan (logika, data mesin, prompt AI)._', '');

const prot = perFile.filter((p) => classify(p.file).category === 'core-protected');
out.push(`## 3. File sistem yang sengaja dilindungi (${prot.length} berisi Mandarin)`, '', ...prot.map((p) => `- ${p.file} (${p.left})`), '');

const ids = new Set(L.id.entries.keys());
const bad = [];
for (const lang of ['en', 'zh']) for (const k of ids) if (!L[lang].entries.has(k)) bad.push(`${k} (hilang di ${lang})`);
for (const lang of ['id', 'en', 'zh']) for (const [k, v] of L[lang].entries) if (v == null || !String(v).trim()) bad.push(`${k} (kosong di ${lang})`);
const newKeys = JSON.parse(fs.existsSync(path.join(OUT_DIR, 'new-keys.json')) ? fs.readFileSync(path.join(OUT_DIR, 'new-keys.json'), 'utf8') : '{}');
const waiting = Object.keys(newKeys).filter((k) => !ids.has(k)).length;
out.push(`## 4. Kamus`, '', `Total key: ${ids.size} · key bermasalah: ${bad.length} · key menunggu terjemahan: ${waiting}`, '', ...bad.slice(0, 100).map((k) => `- ${k}`), '');

out.push('## 5. Hasil pemeriksaan', '');
if (args.run) {
  const steps = [['verify', 'node', ['scripts/i18n/verify.mjs']], ['guard', 'node', ['scripts/i18n/guard.mjs', `--base=${base}`]], ['tsc', 'pnpm', ['exec', 'tsc', '--noEmit']], ['build', 'pnpm', ['build']]];
  for (const [name, cmd, a] of steps) {
    const r = spawnSync(cmd, a, { encoding: 'utf8', maxBuffer: 512 * 1024 * 1024 });
    out.push(`### ${name}: ${r.status === 0 ? '✅ lulus' : '❌ gagal (exit ' + r.status + ')'}`, '```', ((r.stdout || '') + (r.stderr || '')).trim().split('\n').slice(-10).join('\n'), '```', '');
  }
} else out.push('_Belum dijalankan. Pakai `--run`, atau manual: verify.mjs, guard.mjs, `pnpm exec tsc --noEmit`, `pnpm build`._', '');
out.push('## 6. Belum terverifikasi', '', '- Uji visual 3 bahasa di browser (Home, Settings, tiap aplikasi, dialog, notifikasi, percakapan) — wajib manual.', '- Perilaku AI mengikuti bahasa pilihan — uji satu percakapan per bahasa.', '- Jangan menyebut 100% selesai selama bagian 2 masih berisi teks tampilan.', '');
ensureOutDir();
fs.writeFileSync(path.join(OUT_DIR, 'REPORT.md'), out.join('\n'));
console.log(`Laporan: i18n-audit/REPORT.md · sisa Mandarin (belum t/tx): ${perFile.reduce((a, p) => a + p.left, 0)} · sudah tx/t: ${totalWrapped}`);
