#!/usr/bin/env node
// doctor-fix.mjs — memperbaiki temuan A1/A2 dari DOCTOR.md:
// membungkus argumen render terpisah dengan <LanguageProvider>. Hanya itu.
// Pakai:  node scripts/i18n/doctor-fix.mjs            (simulasi, tidak menulis)
//         node scripts/i18n/doctor-fix.mjs --write    (terapkan)
//         --doc=i18n-audit/DOCTOR.md  --include-warn=false (lewati A2)
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const args = Object.fromEntries(process.argv.slice(2).map(a => {
  const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? true];
}));
const ROOT = process.cwd();
const WRITE = !!args.write;
const DOC = path.resolve(ROOT, args.doc || 'i18n-audit/DOCTOR.md');
const WITH_WARN = args['include-warn'] !== 'false';
const CTX = 'context/LanguageContext';

let ts;
for (const base of [path.join(ROOT, 'package.json'), '/opt/npm-tools/package.json']) {
  try { ts = createRequire(base)('typescript'); break; } catch {}
}
if (!ts) { console.error('Paket "typescript" tidak ditemukan. Jalankan pnpm install dulu.'); process.exit(2); }
if (!fs.existsSync(DOC)) { console.error('DOCTOR.md tidak ada: ' + DOC + '\nJalankan dulu: node scripts/i18n/doctor.mjs'); process.exit(2); }

// 1. baca temuan
const targets = new Map(); // file -> Set(line)
for (const line of fs.readFileSync(DOC, 'utf8').split('\n')) {
  const m = line.match(/^- \*\*(A1|A2)-[\w-]+\*\* `([^`:]+):(\d+)`/);
  if (!m) continue;
  if (m[1] === 'A2' && !WITH_WARN) continue;
  if (!targets.has(m[2])) targets.set(m[2], new Set());
  targets.get(m[2]).add(+m[3]);
}

const RENDER_FN = new Set(['renderToStaticMarkup', 'renderToString', 'renderToPipeableStream']);
const isJsx = n => ts.isJsxElement(n) || ts.isJsxSelfClosingElement(n) || ts.isJsxFragment(n);
const report = { fixed: [], skipped: [], failed: [] };

for (const [rel, lines] of targets) {
  const file = path.join(ROOT, rel);
  if (!fs.existsSync(file)) { report.failed.push([rel, 'file tidak ada']); continue; }
  const src = fs.readFileSync(file, 'utf8');
  const kind = rel.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const sf = ts.createSourceFile(rel, src, ts.ScriptTarget.Latest, true, kind);
  const lineOf = pos => sf.getLineAndCharacterOfPosition(pos).line + 1;

  // kumpulkan semua panggilan render
  const calls = [];
  (function walk(n) {
    if (ts.isCallExpression(n) && n.arguments.length) {
      const e = n.expression; let name = null;
      if (ts.isIdentifier(e)) name = e.text;
      else if (ts.isPropertyAccessExpression(e)) name = e.name.text;
      if (name && (RENDER_FN.has(name) || name === 'render' || name === 'hydrateRoot')) calls.push({ n, name });
    }
    ts.forEachChild(n, walk);
  })(sf);

  const edits = []; const used = new Set();
  for (const line of lines) {
    const cands = calls.filter(c => !used.has(c.n) && lineOf(c.n.getStart()) <= line && line <= lineOf(c.n.end));
    if (!cands.length) { report.failed.push([`${rel}:${line}`, 'panggilan render tidak ditemukan di baris itu']); continue; }
    cands.sort((a, b) => (a.n.end - a.n.getStart()) - (b.n.end - b.n.getStart()));
    const { n, name } = cands[0]; used.add(n);
    const arg = name === 'hydrateRoot' ? n.arguments[1] : n.arguments[0];
    if (!arg) { report.failed.push([`${rel}:${line}`, 'argumen tidak ada']); continue; }
    const text = src.slice(arg.getStart(), arg.end);
    if (/\bLanguageProvider\b/.test(text)) { report.skipped.push([`${rel}:${line}`, 'sudah dibungkus LanguageProvider']); continue; }
    const wrapped = isJsx(arg)
      ? `<LanguageProvider>${text}</LanguageProvider>`
      : `<LanguageProvider>{${text}}</LanguageProvider>`;
    edits.push({ s: arg.getStart(), e: arg.end, t: wrapped });
  }
  if (!edits.length) continue;

  // import
  let out = src;
  edits.sort((a, b) => b.s - a.s).forEach(x => { out = out.slice(0, x.s) + x.t + out.slice(x.e); });
  const hasImport = sf.statements.some(s => ts.isImportDeclaration(s) && s.importClause?.namedBindings
    && ts.isNamedImports(s.importClause.namedBindings)
    && s.importClause.namedBindings.elements.some(el => el.name.text === 'LanguageProvider'));
  if (!hasImport) {
    let relp = path.relative(path.dirname(file), path.join(ROOT, CTX)).split(path.sep).join('/');
    if (!relp.startsWith('.')) relp = './' + relp;
    const existing = sf.statements.find(s => ts.isImportDeclaration(s)
      && /(^|\/)LanguageContext$/.test(s.moduleSpecifier.text) && s.importClause?.namedBindings
      && ts.isNamedImports(s.importClause.namedBindings));
    if (existing) {
      const nb = existing.importClause.namedBindings;
      const pos = nb.elements.end; // sebelum '}'
      const last = nb.elements[nb.elements.length - 1];
      const at = last ? last.end : nb.getStart() + 1;
      // sisipkan setelah elemen terakhir (offset berubah, hitung ulang dari akhir teks)
      const shift = edits.filter(x => x.s < at).reduce((a, x) => a + x.t.length - (x.e - x.s), 0);
      out = out.slice(0, at + shift) + (last ? ', LanguageProvider' : ' LanguageProvider ') + out.slice(at + shift);
    } else {
      const imps = sf.statements.filter(ts.isImportDeclaration);
      const line = `import { LanguageProvider } from '${relp}';\n`;
      if (imps.length) {
        const endPos = imps[imps.length - 1].end;
        const shift = edits.filter(x => x.s < endPos).reduce((a, x) => a + x.t.length - (x.e - x.s), 0);
        out = out.slice(0, endPos + shift) + '\n' + line.trimEnd() + out.slice(endPos + shift);
      } else out = line + out;
    }
  }

  // cek sintaks hasil
  const chk = ts.transpileModule(out, { reportDiagnostics: true, fileName: rel, compilerOptions: { jsx: ts.JsxEmit.Preserve, target: ts.ScriptTarget.ESNext } });
  if (chk.diagnostics?.length) { report.failed.push([rel, 'hasil error sintaks — tidak ditulis']); continue; }
  if (WRITE) fs.writeFileSync(file, out);
  report.fixed.push([rel, edits.length]);
}

console.log(`\n${WRITE ? 'DITERAPKAN' : 'SIMULASI (belum menulis, tambahkan --write)'}`);
console.log(`Diperbaiki: ${report.fixed.length} file`);
report.fixed.forEach(([f, c]) => console.log(`  + ${f} (${c} render)`));
if (report.skipped.length) { console.log(`Dilewati: ${report.skipped.length}`); report.skipped.forEach(([f, r]) => console.log(`  - ${f}: ${r}`)); }
if (report.failed.length) { console.log(`GAGAL/manual: ${report.failed.length}`); report.failed.forEach(([f, r]) => console.log(`  ! ${f}: ${r}`)); }
console.log('\nLangkah berikut: node scripts/i18n/doctor.mjs  &&  pnpm build');
process.exit(report.failed.length ? 1 : 0);
