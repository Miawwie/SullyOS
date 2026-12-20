// Langkah 2 — codemod: membungkus teks Mandarin tampilan dengan tx('中文') TANPA menghapus teks Mandarin.
//   node scripts/i18n/wrap.mjs --group=1                 # dry-run tahap 1
//   node scripts/i18n/wrap.mjs --group=1 --write         # tulis perubahan
//   node scripts/i18n/wrap.mjs --only=apps/Settings.tsx --write
//   node scripts/i18n/wrap.mjs --group=5 --narrative --write   # juga data narasi/dialog (lebih berisiko)
//
// Aman karena:
//  - teks Mandarin asli tetap di kode (tx('中文')); zh selalu persis sama
//  - teks yang di MANA PUN di repo dipakai sebagai logika (perbandingan, case, key objek, includes, id/value/...) TIDAK dibungkus
//  - file inti / prompt AI / developer dilewati; hasil diperiksa sintaksnya sebelum ditulis
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import {
  parseArgs, listFiles, parseFile, jsxCollapse, applyEdits, sq, loadDict, keyFor, HAS_CJK, rel, DICT_FILE,
  OUT_DIR, readJson, writeJson, classify, SK, isFnLike, calleeName, syntaxErrors, CATEGORIES,
} from './core.mjs';

const args = parseArgs();
const write = !!args.write;
const narrative = !!args.narrative;
const group = args.group ? Number(args.group) : null;

const DISPLAY_CALLS = new Set(['alert', 'confirm', 'prompt', 'addToast', 'showToast', 'toast', 'notify', 'showMessage',
  'setError', 'setErrorMsg', 'setToast', 'setNotice', 'setStatus', 'setMessage', 'setHint', 'setTip', 'setLoadingText', 'setProgressText']);
const LOGIC_CALLS = new Set(['includes', 'indexOf', 'lastIndexOf', 'startsWith', 'endsWith', 'test', 'match', 'matchAll', 'search',
  'replace', 'replaceAll', 'split', 'join', 'localeCompare', 'has', 'get', 'set', 'delete', 'add', 'getItem', 'setItem', 'removeItem',
  'querySelector', 'querySelectorAll', 'RegExp', 'parse', 'parseInt', 'parseFloat', 'Number', 'concat', 'some', 'every', 'normalize']);
const CONSOLE = new Set(['log', 'warn', 'error', 'info', 'debug', 'trace']);
const DENY_ATTRS = new Set(['key', 'id', 'className', 'class', 'style', 'name', 'value', 'defaultValue', 'type', 'href', 'src', 'srcSet', 'to',
  'htmlFor', 'for', 'ref', 'role', 'rel', 'target', 'method', 'action', 'accept', 'autoComplete', 'inputMode', 'variant', 'kind', 'mode',
  'scope', 'slot', 'fill', 'stroke', 'd', 'viewBox', 'xmlns', 'transform', 'points', 'lang', 'locale', 'model', 'provider', 'field',
  'tab', 'tabId', 'page', 'view', 'layout', 'theme', 'sizes', 'media', 'crossOrigin', 'dir', 'wrap', 'step', 'pattern']);
const MACHINE_PROPS = new Set(['id', 'key', 'type', 'kind', 'role', 'value', 'slot', 'mode', 'status', 'category', 'tag', 'tags', 'action',
  'event', 'field', 'source', 'scope', 'target', 'variant', 'path', 'url', 'href', 'src', 'model', 'provider', 'lang', 'locale', 'group',
  'sort', 'filter', 'theme', 'style', 'className', 'class', 'name', 'content', 'prompt', 'system', 'systemPrompt', 'instruction',
  'instructions', 'template', 'regex', 'pattern', 'selector', 'storageKey', 'dbKey', 'table', 'store', 'channel', 'topic', 'method']);
const DISPLAY_PROPS = new Set(['label', 'title', 'subtitle', 'description', 'desc', 'placeholder', 'hint', 'tooltip', 'message', 'summary',
  'caption', 'heading', 'header', 'tip', 'tips', 'intro', 'detail', 'details', 'emptyText', 'confirmText', 'cancelText', 'okText',
  'buttonText', 'btnText', 'tagline', 'notice', 'warning', 'helpText', 'loadingText', 'successText', 'errorText', 'sub', 'eyebrow',
  'cta', 'badge', 'hintText', 'statusText', 'displayName', 'shortLabel', 'longLabel', 'text']);
// 'text' hanya dibungkus bila bukan blok payload {type:'text', text:...}
const hasTypeText = (obj) => obj.properties.some((p) => ts.isPropertyAssignment(p) && /^(type|kind)$/.test(p.name.getText()) && ts.isStringLiteral(p.initializer) && p.initializer.text === 'text');

const unwrapKinds = (p) => ts.isParenthesizedExpression(p) || ts.isAsExpression(p) || ts.isNonNullExpression(p) || (ts.isSatisfiesExpression?.(p) ?? false);
const COMPARE = new Set([SK.EqualsEqualsToken, SK.EqualsEqualsEqualsToken, SK.ExclamationEqualsToken, SK.ExclamationEqualsEqualsToken, SK.InKeyword, SK.InstanceOfKeyword]);

function propName(p) {
  const n = p.name;
  return ts.isIdentifier(n) || ts.isStringLiteral(n) || ts.isNumericLiteral(n) ? n.text : null;
}
function isAsConstArray(arr) {
  let p = arr.parent;
  while (p && (ts.isParenthesizedExpression(p) || ts.isNonNullExpression(p))) p = p.parent;
  return !!(p && ts.isAsExpression(p) && p.type.getText() === 'const');
}

// Klasifikasi satu literal string: {k:'skip'|'logic'|'other'|'cand', where?}
function classifyLit(n, level) {
  const p0 = n.parent;
  if (!p0) return { k: 'skip' };
  if (ts.isImportDeclaration(p0) || ts.isExportDeclaration(p0) || ts.isLiteralTypeNode(p0) || ts.isExternalModuleReference(p0) ||
      ts.isEnumMember(p0) || ts.isTaggedTemplateExpression(p0) || ts.isTypeReferenceNode(p0)) return { k: 'skip' };
  if (ts.isPropertyAssignment(p0) && p0.name === n) return { k: 'logic' };
  if (ts.isComputedPropertyName(p0)) return { k: 'logic' };
  if (ts.isCaseClause(p0) && p0.expression === n) return { k: 'logic' };
  if (ts.isElementAccessExpression(p0) && p0.argumentExpression === n) return { k: 'logic' };
  if (ts.isJsxAttribute(p0)) {
    const name = p0.name.getText();
    return DENY_ATTRS.has(name) || /^data-/.test(name) ? { k: 'logic' } : { k: 'cand', where: 'jsx-attr-direct' };
  }
  let cur = n, p = p0;
  while (p) {
    if (unwrapKinds(p)) { cur = p; p = p.parent; continue; }
    if (ts.isConditionalExpression(p)) { if (p.condition === cur) return { k: 'logic' }; cur = p; p = p.parent; continue; }
    if (ts.isBinaryExpression(p)) {
      const op = p.operatorToken.kind;
      if (COMPARE.has(op)) return { k: 'logic' };
      if (op === SK.AmpersandAmpersandToken) { if (p.left === cur) return { k: 'logic' }; cur = p; p = p.parent; continue; }
      if (op === SK.BarBarToken || op === SK.QuestionQuestionToken) { cur = p; p = p.parent; continue; }
      if (op === SK.EqualsToken && p.right === cur) return level === 'narrative' ? { k: 'cand', where: 'assign' } : { k: 'other' };
      if (op === SK.PlusToken) return { k: 'other' }; // penggabungan: tidak diubah otomatis
      return { k: 'logic' };
    }
    break;
  }
  if (!p) return { k: 'other' };
  if (ts.isJsxExpression(p)) {
    const pp = p.parent;
    if (ts.isJsxAttribute(pp)) {
      const name = pp.name.getText();
      return DENY_ATTRS.has(name) || /^data-/.test(name) ? { k: 'logic' } : { k: 'cand', where: 'jsx-attr-expr' };
    }
    if (ts.isJsxElement(pp) || ts.isJsxFragment(pp)) return { k: 'cand', where: 'jsx-child' };
    return { k: 'other' };
  }
  if (ts.isCallExpression(p) && p.arguments.includes(cur)) {
    const name = calleeName(p.expression);
    if (DISPLAY_CALLS.has(name)) return { k: 'cand', where: 'call' };
    if (ts.isPropertyAccessExpression(p.expression) && ts.isIdentifier(p.expression.expression) && p.expression.expression.text === 'console' && CONSOLE.has(name)) return { k: 'skip' };
    if (LOGIC_CALLS.has(name)) return { k: 'logic' };
    return { k: 'other' };
  }
  if (ts.isNewExpression(p) && p.arguments?.includes(cur)) {
    const name = calleeName(p.expression);
    if (name === 'RegExp') return { k: 'logic' };
    if (/Error$/.test(name)) return { k: 'skip' };
    return { k: 'other' };
  }
  if (ts.isPropertyAssignment(p) && p.initializer === cur) {
    const name = propName(p);
    if (!name) return { k: 'other' };
    if (MACHINE_PROPS.has(name)) return { k: 'logic' };
    if (name === 'text' && hasTypeText(p.parent)) return { k: 'other' };
    if (DISPLAY_PROPS.has(name) || level === 'narrative') return { k: 'cand', where: 'prop' };
    return { k: 'other' };
  }
  if (ts.isArrayLiteralExpression(p)) {
    if (isAsConstArray(p)) return { k: 'logic' };
    const ap = p.parent;
    if (ap && ts.isPropertyAccessExpression(ap) && ap.expression === p && LOGIC_CALLS.has(ap.name.text)) return { k: 'logic' };
    if (ap && ts.isNewExpression(ap) && /^(Set|Map|WeakSet|WeakMap)$/.test(calleeName(ap.expression))) return { k: 'logic' };
    return level === 'narrative' ? { k: 'cand', where: 'array' } : { k: 'other' };
  }
  if (level === 'narrative') {
    if (ts.isReturnStatement(p)) return { k: 'cand', where: 'return' };
    if (ts.isArrowFunction(p) && p.body === cur) return { k: 'cand', where: 'return' };
    if (ts.isVariableDeclaration(p) && p.initializer === cur) return { k: 'cand', where: 'init' };
  }
  return { k: 'other' };
}

// ------------------------------------------------------------------ komponen & hook
function compOf(node) {
  for (let p = node.parent; p; p = p.parent) {
    if (ts.isClassLike(p)) return null;
    if (isFnLike(p)) {
      const q = p.parent;
      let n = null;
      if ((ts.isFunctionDeclaration(p) || ts.isFunctionExpression(p)) && p.name) n = p.name.text;
      else if (q && ts.isVariableDeclaration(q) && ts.isIdentifier(q.name)) n = q.name.text;
      else if (q && ts.isCallExpression(q) && /^(memo|forwardRef)$/.test(calleeName(q.expression))) n = true;
      else if (ts.isFunctionDeclaration(p) && !p.name && p.modifiers?.some((m) => m.kind === SK.DefaultKeyword)) n = true;
      if (n === true || (typeof n === 'string' && /^[A-Z]/.test(n))) return p;
    }
  }
  return null;
}
const jsxCache = new WeakMap();
function containsJsx(fn) {
  if (jsxCache.has(fn)) return jsxCache.get(fn);
  let found = false;
  const v = (n) => { if (found) return; if (ts.isJsxElement(n) || ts.isJsxSelfClosingElement(n) || ts.isJsxFragment(n)) { found = true; return; } ts.forEachChild(n, v); };
  v(fn);
  jsxCache.set(fn, found);
  return found;
}
function callsUseLanguage(fn) {
  let f = false;
  const v = (n) => { if (f) return; if (ts.isCallExpression(n) && calleeName(n.expression) === 'useLanguage') { f = true; return; } ts.forEachChild(n, v); };
  v(fn.body);
  return f;
}

// ------------------------------------------------------------------ template & placeholder
function simpleExpr(e) {
  if (ts.isIdentifier(e) || ts.isNumericLiteral(e)) return true;
  if (ts.isStringLiteral(e)) return !HAS_CJK.test(e.text);
  if (ts.isParenthesizedExpression(e) || ts.isNonNullExpression(e)) return simpleExpr(e.expression);
  if (ts.isPropertyAccessExpression(e)) return simpleExpr(e.expression);
  if (ts.isElementAccessExpression(e)) return simpleExpr(e.expression) && simpleExpr(e.argumentExpression);
  if (ts.isCallExpression(e)) return simpleExpr(e.expression) && e.arguments.every(simpleExpr);
  if (ts.isPrefixUnaryExpression(e)) return simpleExpr(e.operand);
  if (ts.isBinaryExpression(e)) return [SK.PlusToken, SK.MinusToken, SK.AsteriskToken, SK.SlashToken, SK.PercentToken].includes(e.operatorToken.kind) && simpleExpr(e.left) && simpleExpr(e.right);
  return false;
}
function phName(ex, used) {
  const base0 = ts.isIdentifier(ex) ? ex.text : ts.isPropertyAccessExpression(ex) ? ex.name.text : 'p';
  const base = /^[A-Za-z_]\w*$/.test(base0) ? base0 : 'p';
  let c = base, i = 2;
  while (used.has(c)) c = base + i++;
  return c;
}
// Kembalikan {zh, vars:[{ph,src}]} atau null.
function templateInfo(n, sf) {
  if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) return { zh: n.text, vars: [] };
  const parts = [n.head.text, ...n.templateSpans.map((s) => s.literal.text)];
  if (parts.some((p) => /[{}]/.test(p))) return null;
  let zh = n.head.text;
  const vars = [], bySrc = new Map(), used = new Set();
  for (const sp of n.templateSpans) {
    const ex = sp.expression;
    if (!simpleExpr(ex)) return null;
    const src = ex.getText(sf);
    let ph = bySrc.get(src);
    if (!ph) { ph = phName(ex, used); used.add(ph); bySrc.set(src, ph); vars.push({ ph, src }); }
    zh += '{' + ph + '}' + sp.literal.text;
  }
  return { zh, vars };
}

// ------------------------------------------------------------------ PASS 1: teks yang dipakai sebagai logika di mana pun
function collectLogicStrings(files) {
  const logic = new Set();
  for (const f of files) {
    let sf;
    try { ({ sf } = parseFile(f)); } catch { continue; }
    const visit = (n) => {
      if ((ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) && HAS_CJK.test(n.text)) {
        if (classifyLit(n, 'narrative').k === 'logic') logic.add(n.text);
      } else if (ts.isJsxText(n) === false && ts.isCaseClause(n)) { /* ditangani lewat literal */ }
      ts.forEachChild(n, visit);
    };
    visit(sf);
  }
  return logic;
}

// ------------------------------------------------------------------ PASS 2: analisis satu file
function analyze(file, ctx, level) {
  const { sf, text } = parseFile(file);
  const relPath = rel(file);
  const cands = [];
  const stats = { logicSkipped: 0, left: 0 };
  const leftover = [];

  // alias tx
  let txName = 'tx';
  let hasTxImport = false, hasUseLangImport = false;
  const langImports = sf.statements.filter((s) => ts.isImportDeclaration(s) && /LanguageContext['"]?$/.test(s.moduleSpecifier.getText(sf).replace(/['"]/g, '')));
  for (const im of langImports) {
    const nb = im.importClause?.namedBindings;
    if (nb && ts.isNamedImports(nb)) for (const el of nb.elements) {
      const orig = (el.propertyName || el.name).text;
      if (orig === 'tx') { hasTxImport = true; txName = el.name.text; }
      if (orig === 'useLanguage' && el.name.text === 'useLanguage') hasUseLangImport = true;
    }
  }
  if (!hasTxImport) {
    let clash = false;
    const v = (n) => { if (clash) return; if (ts.isIdentifier(n) && n.text === 'tx') { clash = true; return; } ts.forEachChild(n, v); };
    v(sf);
    if (clash) txName = 'i18nTx';
  }

  const callOf = (zh, vars) => `${txName}(${sq(zh)}${vars.length ? ', { ' + vars.map((v) => (v.ph === v.src ? v.ph : `${v.ph}: ${v.src}`)).join(', ') + ' }' : ''})`;
  const push = (c) => cands.push(c);
  const logicHit = (zh) => ctx.logic.has(zh) ? (stats.logicSkipped++, true) : false;

  function handleRun(run) {
    // run = array kid (JsxText | JsxExpression sederhana)
    if (!run.some((k) => k.kind === SK.JsxText && HAS_CJK.test(text.slice(k.pos, k.end)))) return;
    let full = '';
    const vars = [], bySrc = new Map(), used = new Set();
    for (const k of run) {
      if (k.kind === SK.JsxText) {
        const raw = text.slice(k.pos, k.end);
        if (/&[a-zA-Z#0-9]+;/.test(raw)) { leftover.push({ line: sf.getLineAndCharacterOfPosition(k.pos).line + 1, why: 'entitas HTML', text: raw.trim().slice(0, 60) }); return; }
        full += jsxCollapse(raw);
      } else {
        const ex = k.expression;
        const src = ex.getText(sf);
        let ph = bySrc.get(src);
        if (!ph) { ph = phName(ex, used); used.add(ph); bySrc.set(src, ph); vars.push({ ph, src }); }
        full += '{' + ph + '}';
      }
    }
    const zh = full.trim();
    if (!zh || !HAS_CJK.test(zh)) return;
    if (!vars.length && logicHit(zh)) return;
    const lead = /^\s/.test(full) ? "{' '}" : '', trail = /\s$/.test(full) ? "{' '}" : '';
    push({ node: run[0], start: run[0].pos, end: run[run.length - 1].end, zh, text: `${lead}{${callOf(zh, vars)}}${trail}`, line: sf.getLineAndCharacterOfPosition(run[0].pos + (text.slice(run[0].pos).search(/\S/) || 0)).line + 1 });
  }

  function visit(n) {
    if (ts.isJsxElement(n) || ts.isJsxFragment(n)) {
      const tn = ts.isJsxElement(n) ? n.openingElement.tagName.getText(sf) : '';
      if (tn !== 'style' && tn !== 'script') {
        let run = [];
        const flush = () => { if (run.length) handleRun(run); run = []; };
        for (const k of n.children) {
          if (k.kind === SK.JsxText) run.push(k);
          else if (ts.isJsxExpression(k) && k.expression && simpleExpr(k.expression) && run.length) run.push(k);
          else if (ts.isJsxExpression(k) && k.expression && simpleExpr(k.expression) && !run.length) {
            // ekspresi sederhana di awal run: boleh bila diikuti teks Mandarin; kita tunda dengan membukanya
            run.push(k);
          } else flush();
        }
        flush();
      }
    }

    if (ts.isJsxAttribute(n) && n.initializer && ts.isStringLiteral(n.initializer) && HAS_CJK.test(n.initializer.text)) {
      const c = classifyLit(n.initializer, level);
      if (c.k === 'cand' && !/&[a-zA-Z#0-9]+;|\\/.test(n.initializer.text) && !logicHit(n.initializer.text)) {
        push({ node: n, start: n.initializer.getStart(sf), end: n.initializer.getEnd(), zh: n.initializer.text, text: `{${callOf(n.initializer.text, [])}}`, line: sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1 });
      } else if (c.k === 'logic') stats.logicSkipped++;
      else leftover.push({ line: sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1, why: 'atribut di luar aturan', text: n.initializer.text.slice(0, 60) });
      return;
    }

    if ((ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) || ts.isTemplateExpression(n)) && !ts.isJsxAttribute(n.parent)) {
      const hasCjk = ts.isTemplateExpression(n) ? HAS_CJK.test(n.head.text) || n.templateSpans.some((s) => HAS_CJK.test(s.literal.text)) : HAS_CJK.test(n.text);
      if (hasCjk) {
        const c = classifyLit(n, level);
        if (c.k === 'skip') return;
        const line = sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1;
        if (c.k === 'logic') { stats.logicSkipped++; return; }
        if (c.k !== 'cand') { leftover.push({ line, why: 'konteks tidak jelas / penggabungan', text: (ts.isTemplateExpression(n) ? n.head.text : n.text).slice(0, 60) }); return; }
        const info = templateInfo(n, sf);
        if (!info || (ts.isTemplateExpression(n) && n.templateSpans.some((s) => HAS_CJK.test(s.expression.getText(sf))))) { leftover.push({ line, why: 'template kompleks', text: (ts.isTemplateExpression(n) ? n.head.text : n.text).slice(0, 60) }); return; }
        if (!info.vars.length && logicHit(info.zh)) return;
        push({ node: n, start: n.getStart(sf), end: n.getEnd(), zh: info.zh, text: callOf(info.zh, info.vars), line });
        return;
      }
    }
    ts.forEachChild(n, visit);
  }
  visit(sf);

  // ----- komponen & hook langganan bahasa
  const edits = [];
  const compState = new Map();
  let needUseLangImport = false;
  const hookFor = (comp) => {
    if (compState.has(comp)) return;
    compState.set(comp, true);
    if (!containsJsx(comp) || !comp.body || callsUseLanguage(comp)) return;
    const body = comp.body;
    if (ts.isBlock(body)) edits.push({ start: body.getStart(sf) + 1, end: body.getStart(sf) + 1, text: '\n  useLanguage();' });
    else if (ts.isParenthesizedExpression(body) || ts.isJsxElement(body) || ts.isJsxSelfClosingElement(body) || ts.isJsxFragment(body)) {
      edits.push({ start: body.getStart(sf), end: body.getStart(sf), text: '{\n  useLanguage();\n  return ' });
      edits.push({ start: body.getEnd(), end: body.getEnd(), text: ';\n}' });
    } else return;
    needUseLangImport = true;
  };

  const wrapped = [];
  for (const c of cands) {
    edits.push({ start: c.start, end: c.end, text: c.text });
    wrapped.push({ file: relPath, line: c.line, zh: c.zh });
    const comp = compOf(c.node);
    if (comp) hookFor(comp);
  }

  if (cands.length && (!hasTxImport || (needUseLangImport && !hasUseLangImport))) {
    let spec = path.relative(path.dirname(file), DICT_FILE.replace(/\.tsx$/, '')).split(path.sep).join('/');
    if (!spec.startsWith('.')) spec = './' + spec;
    const names = [];
    if (!hasTxImport) names.push(txName === 'tx' ? 'tx' : `tx as ${txName}`);
    if (needUseLangImport && !hasUseLangImport) names.push('useLanguage');
    const imports = sf.statements.filter(ts.isImportDeclaration);
    const line = `import { ${names.join(', ')} } from '${spec}';`;
    if (imports.length) { const pos = imports[imports.length - 1].getEnd(); edits.push({ start: pos, end: pos, text: '\n' + line }); }
    else edits.push({ start: 0, end: 0, text: line + '\n' });
  }
  stats.left = leftover.length;
  return { file: relPath, text, edits, wrapped, leftover, stats };
}

// ------------------------------------------------------------------ main
const dict = loadDict();
const all = listFiles(null);
console.log(`Memindai ${all.length} file untuk teks yang dipakai sebagai logika...`);
const ctx = { logic: collectLogicStrings(all) };
console.log(`Teks Mandarin yang dipakai sebagai logika (tidak akan dibungkus): ${ctx.logic.size}\n`);

let targets = args.only ? listFiles(args.only) : all;
const skippedCat = {};
targets = targets.filter((f) => {
  const c = classify(rel(f));
  if (c.category === 'core-protected' || c.category === 'dev-only' || c.category === 'ai-prompt') { skippedCat[c.category] = (skippedCat[c.category] || 0) + 1; return false; }
  if (c.category === 'narrative' && !narrative && !args.only) { skippedCat.narrative = (skippedCat.narrative || 0) + 1; return false; }
  if (group && c.stage !== group) return false;
  return true;
});

const registry = new Map();
const newKeysFile = path.join(OUT_DIR, 'new-keys.json');
const newKeys = readJson(newKeysFile, {});
let changed = 0, total = 0, logicSkipped = 0, left = 0, bad = 0;
const leftoverAll = [];
for (const f of targets) {
  const level = classify(rel(f)).category === 'narrative' ? 'narrative' : 'ui';
  let r;
  try { r = analyze(f, ctx, level); } catch (e) { console.warn(`! gagal menganalisis ${rel(f)}: ${e.message}`); continue; }
  logicSkipped += r.stats.logicSkipped; left += r.leftover.length;
  for (const l of r.leftover) leftoverAll.push({ file: r.file, ...l });
  if (!r.edits.length) continue;
  let out;
  try { out = applyEdits(r.text, r.edits); } catch (e) { console.warn(`! ${r.file}: ${e.message}`); bad++; continue; }
  const errs = syntaxErrors(f, out);
  if (errs.length && !syntaxErrors(f, r.text).length) { console.warn(`! ${r.file}: hasil tidak valid secara sintaks, DILEWATI`); bad++; continue; }
  changed++; total += r.wrapped.length;
  for (const w of r.wrapped) { const key = keyFor(w.zh, dict, registry); if (!dict.langs.id.entries.has(key)) newKeys[key] = w.zh; }
  console.log(`${write ? 'TULIS' : 'akan ubah'}  ${r.file}  (${r.wrapped.length} dibungkus, ${r.leftover.length} tersisa)`);
  if (write) fs.writeFileSync(f, out);
}
if (write) writeJson(newKeysFile, newKeys);
writeJson(path.join(OUT_DIR, 'wrap-leftover.json'), leftoverAll);
console.log(`\n${write ? 'Diubah' : 'Akan diubah'}: ${changed} file, ${total} teks dibungkus tx().`);
console.log(`Dilewati karena dipakai sebagai logika: ${logicSkipped} · Tersisa (konteks tidak jelas): ${left} → i18n-audit/wrap-leftover.json`);
if (bad) console.log(`File bermasalah/dilewati: ${bad}`);
console.log('Dilewati menurut kategori:', JSON.stringify(Object.fromEntries(Object.entries(skippedCat).map(([k, v]) => [CATEGORIES[k] || k, v]))));
if (write) console.log(`Key baru menunggu terjemahan: ${Object.keys(newKeys).filter((k) => !dict.langs.id.entries.has(k)).length}\nBerikutnya: node scripts/i18n/translate.mjs`);
else console.log('Dry run saja. Tambahkan --write untuk menerapkan.');
