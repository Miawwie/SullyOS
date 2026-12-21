// doctor.mjs — pemindai statis untuk error "useLanguage must be used within LanguageProvider" dan sejenisnya.
// Hanya MEMBACA repo. Hanya butuh paket `typescript` yang sudah ada di repo.
//
//   node scripts/i18n/doctor.mjs                 # pindai seluruh repo (folder aplikasi)
//   node scripts/i18n/doctor.mjs --strict        # anggap peringatan sebagai kegagalan (exit 1)
//   node scripts/i18n/doctor.mjs --only=components/chat,features   # batasi folder yang DILAPORKAN (graf tetap dari seluruh repo)
//   node scripts/i18n/doctor.mjs --json          # keluaran JSON
//
// Hasil lengkap ditulis ke i18n-audit/DOCTOR.md. Exit code 1 bila ada ERROR.
//
// Pemeriksaan:
//  A. RENDER TERPISAH  renderToStaticMarkup / renderToString / createRoot().render / hydrateRoot / ReactDOM.render
//     yang merender komponen berhook useLanguage tanpa <LanguageProvider>  (penyebab bug 聊天装扮)
//  B. HOOK SALAH TEMPAT  useLanguage() dipanggil di luar komponen/hook (modul, class, fungsi biasa, callback)
//  C. STRUKTUR PROVIDER  provider tidak ada / ganda / tidak membungkus root aplikasi
//  D. MODUL GANDA  lebih dari satu createContext/useLanguage, atau import LanguageContext dengan huruf besar-kecil berbeda
//  E. PROVIDER AMAN SERVER  provider mengakses localStorage/window/document saat render tanpa try/catch
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const ROOT = process.cwd();
const args = Object.fromEntries(process.argv.slice(2).map((a) => { const m = a.match(/^--([^=]+)(?:=(.*))?$/); return m ? [m[1], m[2] ?? true] : [a, true]; }));
const rel = (f) => path.relative(ROOT, f).split(path.sep).join('/');
const CTX_REL = 'context/LanguageContext.tsx';
const CTX_FILE = path.join(ROOT, CTX_REL);

const IGNORE_TOP = new Set(['node_modules', 'dist', 'build', '.git', '.github', '.claude', 'ios', 'android', 'native', 'docs', 'notes', 'plans',
  'output', 'experiments', 'prototypes', 'art', 'assets', 'public', 'legal', 'cloudflare', 'netlify', 'worker', 'server', 'api', 'infra', 'tools',
  'skills', 'icons', 'i18n-audit', 'presets', '更新日志', 'scripts']);
const EXT = ['.tsx', '.ts', '.jsx', '.js', '.mjs'];
const SKIP = [/\.d\.ts$/, /\.(test|spec)\.[tj]sx?$/];

// ---------------------------------------------------------------- daftar file & parse
const files = [];
(function walk(dir, top) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) { if (e.name === 'node_modules' || e.name === '.git') continue; if (top && IGNORE_TOP.has(e.name)) continue; walk(full, false); }
    else if (/\.(tsx?|jsx?|mjs)$/.test(e.name) && !SKIP.some((r) => r.test(e.name))) files.push(full);
  }
})(ROOT, true);
if (!files.length) { console.error('Tidak ada file kode. Jalankan dari akar repo.'); process.exit(2); }

const fileSet = new Set(files);
const info = new Map(); // file -> {sf, imports:[{spec,file}], names:Map(local->{file,imported}), usesHook, hookCalls:[]}

// tsconfig paths
let pathMaps = [];
try {
  const raw = ts.readConfigFile(path.join(ROOT, 'tsconfig.json'), ts.sys.readFile).config || {};
  const co = raw.compilerOptions || {};
  const baseUrl = path.resolve(ROOT, co.baseUrl || '.');
  for (const [k, v] of Object.entries(co.paths || {})) pathMaps.push({ prefix: k.replace(/\*$/, ''), wildcard: k.endsWith('*'), targets: v.map((x) => path.resolve(baseUrl, x.replace(/\*$/, ''))) });
} catch { /* tanpa tsconfig */ }

function resolveSpec(fromFile, spec) {
  spec = spec.split('?')[0];
  const cands = [];
  if (spec.startsWith('.')) cands.push(path.resolve(path.dirname(fromFile), spec));
  else for (const m of pathMaps) if (spec.startsWith(m.prefix) && (m.wildcard || spec === m.prefix)) for (const t of m.targets) cands.push(path.join(t, spec.slice(m.prefix.length)));
  for (const c of cands) {
    if (fileSet.has(c)) return c;
    for (const e of EXT) if (fileSet.has(c + e)) return c + e;
    for (const e of EXT) if (fileSet.has(path.join(c, 'index' + e))) return path.join(c, 'index' + e);
  }
  return null;
}

const kindOf = (f) => (/\.tsx$/.test(f) ? ts.ScriptKind.TSX : /\.jsx$/.test(f) ? ts.ScriptKind.JSX : /\.(js|mjs)$/.test(f) ? ts.ScriptKind.JS : ts.ScriptKind.TS);
const calleeName = (e) => (ts.isIdentifier(e) ? e.text : ts.isPropertyAccessExpression(e) ? e.name.text : '');

console.log(`Memindai ${files.length} file...`);
for (const f of files) {
  let text;
  try { text = fs.readFileSync(f, 'utf8'); } catch { continue; }
  const sf = ts.createSourceFile(f, text, ts.ScriptTarget.Latest, true, kindOf(f));
  const rec = { sf, imports: [], names: new Map(), usesHook: false, hookCalls: [] };
  const hookNames = new Set(['useLanguage']);
  for (const st of sf.statements) {
    if ((ts.isImportDeclaration(st) || ts.isExportDeclaration(st)) && st.moduleSpecifier && ts.isStringLiteral(st.moduleSpecifier)) {
      const spec = st.moduleSpecifier.text;
      const target = resolveSpec(f, spec);
      rec.imports.push({ spec, file: target });
      if (ts.isImportDeclaration(st) && st.importClause) {
        const ic = st.importClause;
        if (ic.name) rec.names.set(ic.name.text, { file: target, imported: 'default' });
        if (ic.namedBindings) {
          if (ts.isNamespaceImport(ic.namedBindings)) rec.names.set(ic.namedBindings.name.text, { file: target, imported: '*' });
          else for (const el of ic.namedBindings.elements) {
            rec.names.set(el.name.text, { file: target, imported: (el.propertyName || el.name).text });
            if ((el.propertyName || el.name).text === 'useLanguage') hookNames.add(el.name.text);
          }
        }
      }
    }
  }
  const visit = (n) => {
    if (ts.isCallExpression(n)) {
      if (ts.isIdentifier(n.expression) && hookNames.has(n.expression.text)) { rec.usesHook = true; rec.hookCalls.push(n); }
      else if (ts.isImportKeyword?.(n.expression) || n.expression.kind === ts.SyntaxKind.ImportKeyword) {
        const a = n.arguments[0];
        if (a && ts.isStringLiteral(a)) rec.imports.push({ spec: a.text, file: resolveSpec(f, a.text), dynamic: true });
      }
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  info.set(f, rec);
}
const ctxInfo = info.get(CTX_FILE);
if (ctxInfo) ctxInfo.usesHook = false; // definisi hook sendiri bukan "pemakai"

// ---------------------------------------------------------------- util graf
function chainToHook(start, maxDepth = 5) {
  // BFS impor dari `start` menuju file yang memanggil useLanguage; kembalikan rantai file.
  const prev = new Map([[start, null]]);
  let q = [start];
  for (let d = 0; d <= maxDepth && q.length; d++) {
    const next = [];
    for (const f of q) {
      if (info.get(f)?.usesHook) { const c = []; for (let x = f; x; x = prev.get(x)) c.unshift(rel(x)); return c; }
      for (const im of info.get(f)?.imports || []) if (im.file && !prev.has(im.file) && im.file !== CTX_FILE) { prev.set(im.file, f); next.push(im.file); }
    }
    q = next;
  }
  return null;
}

const findings = []; // {sev:'ERROR'|'WARN'|'INFO', code, file, line, msg, detail?}
const add = (sev, code, file, node, msg, detail) => {
  const f = path.isAbsolute(file) ? rel(file) : file;
  const sf = node?.getSourceFile?.();
  const line = node && sf ? sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1 : 0;
  findings.push({ sev, code, file: f, line, msg, detail });
};

// ---------------------------------------------------------------- A. render terpisah
const DETACHED = new Set(['renderToStaticMarkup', 'renderToString', 'renderToPipeableStream', 'renderToReadableStream', 'renderToStaticNodeStream', 'renderToNodeStream']);
function enclosingFn(n) { for (let p = n.parent; p; p = p.parent) if (ts.isFunctionLike(p) || ts.isClassLike(p)) return p; return null; }
function topFn(n) { let last = null; for (let p = n.parent; p; p = p.parent) if (ts.isFunctionLike(p)) last = p; return last; }
function tagRoots(node) {
  const tags = new Set();
  const v = (n) => {
    if (ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) {
      let t = n.tagName;
      while (ts.isPropertyAccessExpression(t)) t = t.expression;
      if (ts.isIdentifier(t) && /^[A-Z]/.test(t.text)) tags.add(t.text);
    }
    ts.forEachChild(n, v);
  };
  v(node);
  return tags;
}
const hasProviderJsx = (node) => /\bLanguageProvider\b/.test(node.getText());

function checkRender(file, call, argNode, kind, rec) {
  if (!argNode) return;
  if (hasProviderJsx(argNode)) return; // sudah dibungkus
  const scope = ts.isJsxElement(argNode) || ts.isJsxSelfClosingElement(argNode) || ts.isJsxFragment(argNode) || ts.isConditionalExpression(argNode) || ts.isParenthesizedExpression(argNode)
    ? argNode : (topFn(call) || rec.sf);
  const approx = scope !== argNode;
  const tags = tagRoots(scope);
  const direct = [], indirect = [];
  for (const tag of tags) {
    const imp = rec.names.get(tag);
    let target = imp?.file || null;
    if (!imp) { // komponen lokal: cek fungsi bernama tag di file ini
      let local = null;
      for (const st of rec.sf.statements) {
        if (ts.isFunctionDeclaration(st) && st.name?.text === tag) local = st;
        if (ts.isVariableStatement(st)) for (const d of st.declarationList.declarations) if (ts.isIdentifier(d.name) && d.name.text === tag) local = d.initializer || d;
      }
      if (local) {
        let uses = false;
        const v = (n) => { if (uses) return; if (rec.hookCalls.includes(n)) uses = true; ts.forEachChild(n, v); };
        v(local);
        if (uses) direct.push(`${tag} (lokal, di file ini)`);
      }
      continue;
    }
    if (!target) continue; // paket luar
    const trec = info.get(target);
    if (trec?.usesHook) direct.push(`${tag} ← ${rel(target)}`);
    else { const chain = chainToHook(target); if (chain) indirect.push(`${tag}: ${chain.join(' → ')}`); }
  }
  const where = `${kind}${approx ? ' (argumen bukan JSX literal; analisis seluruh fungsi pembungkus)' : ''}`;
  if (direct.length) add('ERROR', 'A1-detached-render', file, call, `${where} merender komponen berhook useLanguage TANPA <LanguageProvider> → error "useLanguage must be used within LanguageProvider" saat dijalankan.`,
    `Komponen: ${direct.join(', ')}\nSolusi: bungkus argumen: render(<LanguageProvider>{node}</LanguageProvider>) atau pakai helper renderStatic.`);
  else if (indirect.length) add('WARN', 'A2-detached-render-indirect', file, call, `${where} merender komponen yang (lewat rantai impor) memakai useLanguage dan tidak dibungkus <LanguageProvider>.`,
    `Rantai: ${indirect.slice(0, 4).join(' | ')}${indirect.length > 4 ? ' ...' : ''}\nJika komponen tsb benar-benar dirender di dalamnya, bungkus dengan <LanguageProvider>.`);
}

for (const [file, rec] of info) {
  const rootVars = new Set(); // variabel hasil createRoot/hydrateRoot
  const visit = (n) => {
    if (ts.isVariableDeclaration(n) && n.initializer && ts.isCallExpression(n.initializer) && /^(createRoot|hydrateRoot)$/.test(calleeName(n.initializer.expression)) && ts.isIdentifier(n.name)) rootVars.add(n.name.text);
    if (ts.isCallExpression(n)) {
      const name = calleeName(n.expression);
      if (DETACHED.has(name)) checkRender(file, n, n.arguments[0], name + '()', rec);
      else if (name === 'render' && ts.isPropertyAccessExpression(n.expression)) {
        const recv = n.expression.expression;
        const isRoot = (ts.isIdentifier(recv) && rootVars.has(recv.text)) || (ts.isCallExpression(recv) && /^(createRoot|hydrateRoot)$/.test(calleeName(recv.expression)));
        const isLegacy = ts.isIdentifier(recv) && /^ReactDOM$|^ReactDom$/.test(recv.text);
        if (isRoot) checkRender(file, n, n.arguments[0], 'createRoot().render()', rec);
        else if (isLegacy) checkRender(file, n, n.arguments[0], 'ReactDOM.render()', rec);
      } else if (name === 'hydrateRoot') checkRender(file, n, n.arguments[1], 'hydrateRoot()', rec);
    }
    ts.forEachChild(n, visit);
  };
  visit(rec.sf);
}

// ---------------------------------------------------------------- B. hook salah tempat
function fnKind(fn) {
  if (!fn) return { ok: false, why: 'di level modul (di luar fungsi)' };
  if (ts.isClassLike(fn)) return { ok: false, why: 'di dalam class' };
  const p = fn.parent;
  let name = '';
  if ((ts.isFunctionDeclaration(fn) || ts.isFunctionExpression(fn)) && fn.name) name = fn.name.text;
  else if (p && ts.isVariableDeclaration(p) && ts.isIdentifier(p.name)) name = p.name.text;
  else if (p && ts.isPropertyAssignment(p) && ts.isIdentifier(p.name)) name = p.name.text;
  else if (p && ts.isCallExpression(p) && /^(memo|forwardRef|useCallback|useMemo)$/.test(calleeName(p.expression))) return { ok: calleeName(p.expression) === 'memo' || calleeName(p.expression) === 'forwardRef', why: `di dalam callback ${calleeName(p.expression)}()` };
  else if (ts.isFunctionDeclaration(fn) && fn.modifiers?.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword)) return { ok: true };
  if (/^[A-Z]/.test(name) || /^use[A-Z0-9]/.test(name)) return { ok: true };
  if (!name) return { ok: false, why: 'di dalam fungsi anonim/callback' };
  return { ok: false, why: `di dalam fungsi "${name}" (bukan komponen/hook)` };
}
for (const [file, rec] of info) {
  for (const call of rec.hookCalls) {
    const fn = enclosingFn(call);
    const k = fnKind(fn);
    if (!k.ok) add('WARN', 'B1-hook-outside-component', file, call, `useLanguage() dipanggil ${k.why} → melanggar aturan hook; akan error bila fungsi ini dipanggil di luar render komponen.`, 'Solusi: pindahkan ke komponen/hook, atau pakai tx()/getCurrentLanguage() untuk kode non-React.');
    else {
      // di dalam komponen tapi tersarang dalam callback event/effect
      for (let p = call.parent; p && p !== fn; p = p.parent) {
        if (ts.isFunctionLike(p)) { add('WARN', 'B2-hook-in-callback', file, call, 'useLanguage() dipanggil di dalam callback/fungsi tersarang dalam komponen.', 'Hook harus dipanggil di tingkat atas komponen.'); break; }
        if (ts.isIfStatement(p) || ts.isConditionalExpression(p) || ts.isForStatement(p) || ts.isWhileStatement(p) || ts.isSwitchStatement(p)) { add('WARN', 'B3-hook-conditional', file, call, 'useLanguage() dipanggil bersyarat/di dalam loop.', 'Panggil di tingkat atas komponen.'); break; }
      }
    }
  }
}

// ---------------------------------------------------------------- C. struktur provider
const providerSites = [];
for (const [file, rec] of info) {
  if (file === CTX_FILE) continue;
  const v = (n) => {
    if ((ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) && n.tagName.getText() === 'LanguageProvider') providerSites.push({ file, node: n, rec });
    ts.forEachChild(n, v);
  };
  v(rec.sf);
}
// pemakaian di dalam provider yang sama (tersarang)
for (const s of providerSites) {
  for (let p = s.node.parent?.parent; p; p = p.parent) if (ts.isJsxElement(p) && p.openingElement.tagName.getText() === 'LanguageProvider') { add('WARN', 'C2-nested-provider', s.file, s.node, '<LanguageProvider> bersarang di dalam <LanguageProvider> lain → state bahasa terpisah (bahasa bisa tidak sinkron).'); break; }
}
const rootSites = providerSites.filter((s) => /(appEntry|main|index)\.tsx?$/.test(s.file));
if (!ctxInfo) add('ERROR', 'C0-no-context', CTX_REL, null, `${CTX_REL} tidak ditemukan.`);
else if (!providerSites.length) add('ERROR', 'C1-no-provider', CTX_REL, null, '<LanguageProvider> tidak dirender di mana pun.');
else {
  if (!rootSites.length) add('WARN', 'C3-provider-not-at-root', providerSites[0].file, providerSites[0].node, 'Provider tidak ditemukan di entry point (appEntry/main/index). Pastikan ia membungkus seluruh <App/>.');
  const roots = [...info].filter(([f, r]) => { let has = false; const v = (n) => { if (has) return; if (ts.isCallExpression(n) && /^(createRoot|hydrateRoot)$/.test(calleeName(n.expression))) has = true; ts.forEachChild(n, v); }; v(r.sf); return has; }).map(([f]) => rel(f));
  const extra = roots.filter((f) => !rootSites.some((s) => rel(s.file) === f));
  for (const f of extra) add('INFO', 'C4-extra-root', f, null, 'File ini membuat React root sendiri tanpa <LanguageProvider> langsung (cek apakah merender komponen berhook useLanguage; lihat A1/A2).');
}

// ---------------------------------------------------------------- D. modul ganda
for (const [file, rec] of info) {
  if (file === CTX_FILE) continue;
  const v = (n) => {
    if (ts.isCallExpression(n) && calleeName(n.expression) === 'createContext') {
      const d = n.parent;
      if (ts.isVariableDeclaration(d) && ts.isIdentifier(d.name) && /language|lang|i18n|locale/i.test(d.name.text)) add('WARN', 'D1-second-language-context', file, n, `createContext "${d.name.text}" kedua yang terkait bahasa → risiko dua sumber bahasa.`);
    }
    if ((ts.isFunctionDeclaration(n) && n.name?.text === 'useLanguage') || (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.name.text === 'useLanguage' && n.initializer)) add('ERROR', 'D2-duplicate-useLanguage', file, n, 'Definisi useLanguage ganda di luar context/LanguageContext.tsx.');
    ts.forEachChild(n, v);
  };
  v(rec.sf);
  for (const im of rec.imports) {
    const m = im.spec.match(/(^|\/)(languagecontext)(\.[tj]sx?)?$/i);
    if (!m) continue;
    if (m[2] !== 'LanguageContext') add('ERROR', 'D3-import-case', file, null, `Import "${im.spec}" memakai huruf besar-kecil berbeda → di Linux/Vercel menjadi modul kedua atau gagal dibangun.`);
    else if (im.file && im.file !== CTX_FILE) add('WARN', 'D4-import-other-file', file, null, `Import "${im.spec}" mengarah ke ${rel(im.file)}, bukan ${CTX_REL}.`);
  }
}
const otherCtxFiles = [...info.keys()].filter((f) => /LanguageContext\.[tj]sx?$/i.test(f) && f !== CTX_FILE);
for (const f of otherCtxFiles) add('WARN', 'D5-extra-context-file', f, null, 'File LanguageContext lain terdeteksi → bisa menggandakan sistem bahasa.');

// ---------------------------------------------------------------- E. provider aman server
if (ctxInfo) {
  const sf = ctxInfo.sf;
  const unsafe = /^(localStorage|sessionStorage|window|document|navigator)$/;
  const fnsWithUnsafe = [];
  const visit = (n) => {
    if (ts.isIdentifier(n) && unsafe.test(n.text) && !(ts.isPropertyAccessExpression(n.parent) && n.parent.name === n) && !(ts.isTypeOfExpression(n.parent))) {
      let inTry = false, inEffect = false, fn = null;
      for (let p = n.parent; p; p = p.parent) {
        if (ts.isTryStatement(p)) { const tb = p.tryBlock; if (n.pos >= tb.pos && n.end <= tb.end) inTry = true; }
        if (ts.isCallExpression(p) && /^(useEffect|useLayoutEffect)$/.test(calleeName(p.expression))) inEffect = true;
        if (!fn && ts.isFunctionLike(p)) fn = p;
        if (ts.isConditionalExpression(p) || ts.isBinaryExpression(p)) { /* typeof guard? */ }
      }
      const guarded = /typeof\s+(window|document|localStorage|navigator)\s*!==\s*['"]undefined['"]/.test(n.parent.getText(sf) + (fn ? fn.getText(sf) : ''));
      if (!inTry && !inEffect && !guarded && fn) fnsWithUnsafe.push({ n, fn });
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  const seen = new Set();
  for (const { n, fn } of fnsWithUnsafe) {
    const nm = (fn.name && fn.name.text) || (fn.parent && ts.isVariableDeclaration(fn.parent) && fn.parent.name.getText(sf)) || '(anonim)';
    if (seen.has(nm + n.text)) continue; seen.add(nm + n.text);
    add('WARN', 'E1-provider-not-ssr-safe', CTX_REL, n, `Fungsi "${nm}" memakai ${n.text} tanpa try/catch atau guard. Provider dirender juga di server (renderToStaticMarkup) dan di mode privat browser → bisa melempar error.`, 'Bungkus dengan try { ... } catch {} seperti getInitialLanguage.');
  }
}

// ---------------------------------------------------------------- laporan
let list = findings;
if (args.only && args.only !== true) { const pre = String(args.only).split(',').map((s) => s.trim().replace(/\/$/, '')).filter(Boolean); list = findings.filter((f) => pre.some((p) => f.file === p || f.file.startsWith(p + '/'))); }
const order = { ERROR: 0, WARN: 1, INFO: 2 };
list.sort((a, b) => order[a.sev] - order[b.sev] || a.code.localeCompare(b.code) || a.file.localeCompare(b.file) || a.line - b.line);
const cnt = (s) => list.filter((f) => f.sev === s).length;

if (args.json) { console.log(JSON.stringify(list, null, 2)); process.exit(cnt('ERROR') ? 1 : 0); }

const md = ['# DOCTOR — pemeriksaan LanguageProvider / useLanguage', '', `File dipindai: ${files.length} · ERROR ${cnt('ERROR')} · WARN ${cnt('WARN')} · INFO ${cnt('INFO')}`, ''];
const pr = (f) => `${f.sev === 'ERROR' ? '✗' : f.sev === 'WARN' ? '!' : 'i'} [${f.code}] ${f.file}${f.line ? ':' + f.line : ''}\n    ${f.msg}${f.detail ? '\n    ' + f.detail.replace(/\n/g, '\n    ') : ''}`;
for (const f of list) console.log(pr(f) + '\n');
for (const sev of ['ERROR', 'WARN', 'INFO']) {
  const g = list.filter((f) => f.sev === sev);
  if (!g.length) continue;
  md.push(`## ${sev} (${g.length})`, '');
  for (const f of g) md.push(`- **${f.code}** \`${f.file}${f.line ? ':' + f.line : ''}\` — ${f.msg}${f.detail ? '\n  ```\n  ' + f.detail.replace(/\n/g, '\n  ') + '\n  ```' : ''}`);
  md.push('');
}
if (!list.length) md.push('Tidak ada temuan. ✅', '');
md.push('## Batasan', '', '- Analisis statis: rantai impor dipakai sebagai pendekatan; komponen yang diimpor tetapi tidak benar-benar dirender dalam render terpisah bisa memberi WARN palsu.',
  '- Tidak mendeteksi render lewat pustaka luar atau string HTML/iframe yang dibuat dari kode yang tidak terlihat.', '- Setelah memperbaiki, tetap jalankan `pnpm build` dan buka fitur terkait di browser.', '');
fs.mkdirSync(path.join(ROOT, 'i18n-audit'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'i18n-audit', 'DOCTOR.md'), md.join('\n'));
console.log(`Ringkasan: ERROR ${cnt('ERROR')} · WARN ${cnt('WARN')} · INFO ${cnt('INFO')}  → i18n-audit/DOCTOR.md`);
if (cnt('ERROR')) console.log('Ada ERROR: perbaiki dulu (lihat kode A1 = render di luar provider).');
else if (!cnt('WARN')) console.log('Tidak ada masalah terdeteksi. ✅');
process.exit(cnt('ERROR') || (args.strict && cnt('WARN')) ? 1 : 0);