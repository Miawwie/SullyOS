// Langkah 5 — membuat AI mengikuti bahasa pilihan pengguna, tanpa menerjemahkan prompt internal.
//   node scripts/i18n/ai-language.mjs            # dry-run: daftar kalimat instruksi bahasa di prompt
//   node scripts/i18n/ai-language.mjs --write    # tambahkan + aiLanguageDirective() setelah kalimat tsb
//
// Untuk zh, aiLanguageDirective() = '' sehingga prompt bawaan IDENTIK. Untuk id/en, arahan "abaikan instruksi bahasa sebelumnya"
// ditambahkan di akhir string yang memuat instruksi bahasa. Prompt tidak diterjemahkan, format/JSON tidak diubah.
// Hanya string yang cocok pola instruksi bahasa yang disentuh; sisanya dilaporkan di i18n-audit/ai-language.md.
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { parseArgs, listFiles, parseFile, applyEdits, rel, DICT_FILE, HAS_CJK, OUT_DIR, ensureOutDir, classify, syntaxErrors } from './core.mjs';

const args = parseArgs();
const write = !!args.write;
// instruksi bahasa balasan, mis. "请用中文回复", "使用简体中文", "用中文输出", "全程中文", "Reply in Chinese"
const LANG_RE = /((请|务必|必须|一律|全部|统一|只|仅)?(用|使用|以|采用)(简体)?(中文|汉语|普通话)(回复|回答|输出|作答|对话|表达|书写|撰写)?|(中文|汉语)(回复|回答|输出|作答|对话)|全程(使用)?中文|(reply|respond|answer|write|speak)\s+(in|with)\s+(simplified\s+)?chinese)/i;
const SELF_GUARD = /aiLanguageDirective\(\)/;

const report = ['# Instruksi bahasa AI', ''];
let total = 0, patched = 0;
const targets = listFiles(null).filter((f) => ['ai-prompt', 'narrative', 'ui'].includes(classify(rel(f)).category));
for (const f of targets) {
  const { sf, text } = parseFile(f);
  const edits = [];
  const found = [];
  const visit = (n) => {
    const isStr = ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n);
    const isTpl = ts.isTemplateExpression(n);
    if ((isStr || isTpl) && !ts.isImportDeclaration(n.parent) && !ts.isLiteralTypeNode(n.parent)) {
      const body = isStr ? n.text : n.head.text + n.templateSpans.map((s) => s.literal.text).join('');
      if ((HAS_CJK.test(body) || /chinese/i.test(body)) && LANG_RE.test(body) && body.length > 4) {
        const line = sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1;
        const outer = n.parent;
        const already = outer && ts.isBinaryExpression(outer) && SELF_GUARD.test(outer.getText(sf));
        total++;
        found.push({ line, len: body.length, sample: (body.match(LANG_RE) || [''])[0], already });
        if (!already && !ts.isTaggedTemplateExpression(n.parent) && !(ts.isPropertyAssignment(n.parent) && n.parent.name === n)) {
          edits.push({ start: n.getStart(sf), end: n.getStart(sf), text: '(' });
          edits.push({ start: n.getEnd(), end: n.getEnd(), text: ' + aiLanguageDirective())' });
        }
        return; // jangan turun ke anak (template span)
      }
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  if (!found.length) continue;
  report.push(`## ${rel(f)}`, '', ...found.map((x) => `- L${x.line}${x.already ? ' (sudah)' : ''} — "${x.sample}" (panjang string ${x.len})`), '');
  const todo = edits.length / 2;
  if (!todo) continue;
  let out = applyEdits(text, edits);
  if (!/\baiLanguageDirective\b[^;\n]*\}?\s*from/.test(text)) {
    let spec = path.relative(path.dirname(f), DICT_FILE.replace(/\.tsx$/, '')).split(path.sep).join('/');
    if (!spec.startsWith('.')) spec = './' + spec;
    const imports = sf.statements.filter(ts.isImportDeclaration);
    // sisipkan setelah import terakhir pada teks hasil edit (offset geser, jadi cari ulang)
    const re = /^import[\s\S]*?;\s*$/gm; let last = null, m;
    while ((m = re.exec(out))) last = m;
    const line = `import { aiLanguageDirective } from '${spec}';`;
    out = last && imports.length ? out.slice(0, last.index + last[0].length) + '\n' + line + out.slice(last.index + last[0].length) : line + '\n' + out;
  }
  if (syntaxErrors(f, out).length && !syntaxErrors(f, text).length) { console.warn(`! ${rel(f)}: hasil tidak valid, dilewati`); continue; }
  patched += todo;
  console.log(`${write ? 'TULIS' : 'akan ubah'}  ${rel(f)}  (${todo} instruksi bahasa)`);
  if (write) fs.writeFileSync(f, out);
}
ensureOutDir();
fs.writeFileSync(path.join(OUT_DIR, 'ai-language.md'), report.join('\n'));
console.log(`\nKalimat instruksi bahasa ditemukan: ${total} · ${write ? 'diubah' : 'akan diubah'}: ${patched}`);
console.log('Daftar lengkap: i18n-audit/ai-language.md. Periksa dengan git diff — hanya string berisi instruksi bahasa yang disentuh.');
console.log('Catatan: prompt yang tidak memuat instruksi bahasa eksplisit tidak ikut berubah; uji satu percakapan per bahasa.');
