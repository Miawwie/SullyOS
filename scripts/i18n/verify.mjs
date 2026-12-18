// Step 4 — consistency checks (exit code 1 on any hard error).
//   node scripts/i18n/verify.mjs
import fs from 'node:fs';
import ts from 'typescript';
import { listFiles, loadDict, parseFile, rel } from './lib.mjs';
import { analyzeFile } from './analyze.mjs';

const dict = loadDict();
const L = dict.langs;
let errors = 0;
const err = (m) => { errors++; console.log('✗ ' + m); };
const ok = (m) => console.log('✓ ' + m);

for (const lang of ['id', 'en', 'zh']) if (!L[lang]) err(`language "${lang}" missing from translations`);
if (errors) process.exit(1);

// 1. same keys in all languages, no duplicates, no empty values
for (const lang of ['id', 'en', 'zh']) {
  const seen = new Set();
  for (const k of L[lang].keyList) { if (seen.has(k)) err(`duplicate key "${k}" in ${lang}`); seen.add(k); }
}
const ids = new Set(L.id.entries.keys());
for (const lang of ['en', 'zh']) {
  for (const k of ids) if (!L[lang].entries.has(k)) err(`key "${k}" missing in ${lang}`);
  for (const k of L[lang].entries.keys()) if (!ids.has(k)) err(`key "${k}" exists in ${lang} but not in id`);
}
for (const lang of ['id', 'en', 'zh']) {
  for (const [k, v] of L[lang].entries) if (v == null || String(v).trim() === '') err(`empty value for "${k}" in ${lang}`);
}
// 2. placeholder parity
const ph = (s) => (String(s).match(/\{[A-Za-z0-9_]+\}/g) || []).sort().join(',');
for (const k of ids) {
  const a = ph(L.id.entries.get(k)), b = ph(L.en.entries.get(k)), c = ph(L.zh.entries.get(k));
  if (a !== b || a !== c) err(`placeholders differ for "${k}": id[${a}] en[${b}] zh[${c}]`);
}
if (!errors) ok(`dictionary: ${ids.size} keys, identical in id / en / zh`);

// 3. every t('key') used in code exists
const files = listFiles(null);
const used = new Map();
for (const f of files) {
  const { sf } = parseFile(f);
  const walk = (n) => {
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 't' &&
        n.arguments[0] && (ts.isStringLiteral(n.arguments[0]) || ts.isNoSubstitutionTemplateLiteral(n.arguments[0]))) {
      const k = n.arguments[0].text;
      if (!used.has(k)) used.set(k, []);
      used.get(k).push(`${rel(f)}:${sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1}`);
    }
    ts.forEachChild(n, walk);
  };
  walk(sf);
}
let missing = 0;
for (const [k, where] of used) if (!ids.has(k)) { missing++; err(`t('${k}') used but not defined (${where[0]})`); }
if (!missing) ok(`${used.size} distinct t('...') keys used in code, all defined`);

// 4. provider mounted
const providers = files.filter((f) => /<LanguageProvider[\s>]/.test(fs.readFileSync(f, 'utf8')));
if (providers.length === 0) err('<LanguageProvider> is not rendered anywhere (check appEntry.tsx / App.tsx)');
else if (providers.length > 1) console.log('! LanguageProvider appears in several files: ' + providers.map(rel).join(', '));
else ok(`LanguageProvider mounted in ${rel(providers[0])}`);

// 5. remaining Chinese
let left = 0;
for (const f of files) left += analyzeFile(f, dict).cjkTotal;
console.log(`${left ? '!' : '✓'} remaining Chinese occurrences in scanned code: ${left} (see i18n-audit/manual.md)`);
console.log(errors ? `\n${errors} problem(s).` : '\nAll checks passed. Now run: pnpm exec tsc --noEmit && pnpm build');
process.exit(errors ? 1 : 0);
