// Shared helpers for the Sully OS i18n toolkit.
// Uses only the `typescript` package that the repo already has.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import ts from 'typescript';

export const ROOT = process.cwd();
export const OUT_DIR = path.join(ROOT, 'i18n-audit');
export const DICT_FILE = path.join(ROOT, 'context', 'LanguageContext.tsx');
export const HAS_CJK = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/;

// Top-level folders that are not app UI (backend, build, docs, native shells...).
// Override with --only=apps,components,... to scan anything explicitly.
const IGNORE_TOP = new Set([
  'node_modules', 'dist', 'build', '.git', '.github', '.claude', 'ios', 'android', 'native',
  'test', 'tests', 'docs', 'notes', 'plans', 'output', 'experiments', 'prototypes', 'art',
  'assets', 'public', 'legal', 'cloudflare', 'netlify', 'worker', 'server', 'api', 'infra',
  'tools', 'scripts', 'skills', 'icons', 'i18n-audit', 'presets', '更新日志',
]);
const SKIP_FILE = [
  /\.d\.ts$/, /\.(test|spec)\.[tj]sx?$/, /(^|[\\/])context[\\/]LanguageContext\.tsx$/,
  /(^|[\\/])(vite|vitest)\.config\./, /(^|[\\/])test-setup\./, /(^|[\\/])vite-env\./,
];

export function parseArgs(argv = process.argv.slice(2)) {
  const o = { _: [] };
  for (const a of argv) {
    const m = a.match(/^--([^=]+)(?:=(.*))?$/);
    if (m) o[m[1]] = m[2] === undefined ? true : m[2];
    else o._.push(a);
  }
  return o;
}

export const rel = (f) => path.relative(ROOT, f).split(path.sep).join('/');

export function listFiles(only) {
  const out = new Set();
  const exts = /\.(tsx?|jsx?)$/;
  const walk = (dir, top) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) {
        if (e.name === 'node_modules' || e.name === '.git') continue;
        if (top && IGNORE_TOP.has(e.name)) continue;
        walk(full, false);
      } else if (exts.test(e.name) && !SKIP_FILE.some((r) => r.test(full))) {
        out.add(full);
      }
    }
  };
  if (only && only !== true) {
    for (const p of String(only).split(',').map((s) => s.trim()).filter(Boolean)) {
      const full = path.resolve(ROOT, p);
      if (!fs.existsSync(full)) { console.warn(`! path not found: ${p}`); continue; }
      if (fs.statSync(full).isDirectory()) walk(full, false);
      else if (!SKIP_FILE.some((r) => r.test(full))) out.add(full);
    }
  } else {
    walk(ROOT, true);
  }
  return [...out].sort();
}

export function parseFile(file) {
  const text = fs.readFileSync(file, 'utf8');
  const kind = /\.tsx$/.test(file) ? ts.ScriptKind.TSX
    : /\.jsx$/.test(file) ? ts.ScriptKind.JSX
    : /\.js$/.test(file) ? ts.ScriptKind.JS : ts.ScriptKind.TS;
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, kind);
  return { sf, text };
}

// Same whitespace rules React/Babel use for JSX text.
export function jsxCollapse(raw) {
  const lines = raw.split(/\r\n|\n|\r/);
  let last = -1;
  lines.forEach((l, i) => { if (/[^ \t]/.test(l)) last = i; });
  let out = '';
  lines.forEach((line, i) => {
    let l = line.replace(/\t/g, ' ');
    if (i !== 0) l = l.replace(/^ +/, '');
    if (i !== lines.length - 1) l = l.replace(/ +$/, '');
    if (l) { if (i !== last) l += ' '; out += l; }
  });
  return out;
}

export function applyEdits(text, edits) {
  const sorted = [...edits].sort((a, b) => b.start - a.start || b.end - a.end);
  let out = text;
  let lastStart = Infinity;
  for (const e of sorted) {
    if (e.end > lastStart) throw new Error('Overlapping edits at ' + e.start);
    out = out.slice(0, e.start) + e.text + out.slice(e.end);
    lastStart = e.start;
  }
  return out;
}

export const sq = (s) => "'" + s.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\r?\n/g, '\\n') + "'";

export function loadDict() {
  const text = fs.readFileSync(DICT_FILE, 'utf8');
  const sf = ts.createSourceFile(DICT_FILE, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  let obj = null;
  const visit = (n) => {
    if (ts.isVariableDeclaration(n) && n.name.getText(sf) === 'translations' && n.initializer) {
      let init = n.initializer;
      while (ts.isAsExpression(init) || ts.isParenthesizedExpression(init) ||
             (ts.isSatisfiesExpression && ts.isSatisfiesExpression(init))) init = init.expression;
      if (ts.isObjectLiteralExpression(init)) obj = init;
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  if (!obj) throw new Error('Cannot find `const translations = {...}` in context/LanguageContext.tsx');
  const langs = {};
  for (const p of obj.properties) {
    if (!ts.isPropertyAssignment(p) || !ts.isObjectLiteralExpression(p.initializer)) continue;
    const lang = p.name.getText(sf).replace(/['"]/g, '');
    const entries = new Map();
    const keyList = [];
    for (const q of p.initializer.properties) {
      if (!ts.isPropertyAssignment(q)) continue;
      const k = ts.isIdentifier(q.name) || ts.isStringLiteral(q.name) ? q.name.text : q.name.getText(sf);
      const v = ts.isStringLiteral(q.initializer) || ts.isNoSubstitutionTemplateLiteral(q.initializer)
        ? q.initializer.text : null;
      keyList.push(k);
      entries.set(k, v);
    }
    langs[lang] = { node: p.initializer, entries, keyList };
  }
  const reverseZh = new Map();
  if (langs.zh) for (const [k, v] of langs.zh.entries) if (v != null && !reverseZh.has(v)) reverseZh.set(v, k);
  return { text, sf, langs, reverseZh };
}

export function keyFor(zh, dict) {
  return dict.reverseZh.get(zh) ?? 'auto_' + crypto.createHash('sha1').update(zh).digest('hex').slice(0, 8);
}

export function ensureOutDir() { fs.mkdirSync(OUT_DIR, { recursive: true }); }

export function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
}
