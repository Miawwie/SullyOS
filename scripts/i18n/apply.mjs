// Step 2 — codemod. Dry-run by default.
//   node scripts/i18n/apply.mjs                      (dry run, prints summary)
//   node scripts/i18n/apply.mjs --write              (modify files)
//   node scripts/i18n/apply.mjs --write --only=apps/Settings.tsx
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs, listFiles, loadDict, applyEdits, ensureOutDir, OUT_DIR, readJson } from './lib.mjs';
import { analyzeFile } from './analyze.mjs';

const args = parseArgs();
const write = !!args.write;
const dict = loadDict();
const files = listFiles(args.only);
const newKeysFile = path.join(OUT_DIR, 'new-keys.json');
const newKeys = readJson(newKeysFile, {});
const manualAll = [];
let changedFiles = 0, replacedTotal = 0;

for (const f of files) {
  const r = analyzeFile(f, dict);
  manualAll.push(...r.manual);
  if (!r.edits.length) continue;
  const out = applyEdits(r.text, r.edits);
  changedFiles++;
  replacedTotal += r.replaced.length;
  for (const x of r.replaced) if (!dict.langs.id.entries.has(x.key)) newKeys[x.key] = x.zh;
  console.log(`${write ? 'WRITE' : 'would change'}  ${r.file}  (${r.replaced.length} replaced, ${r.manual.length} manual)`);
  if (write) fs.writeFileSync(f, out);
}

ensureOutDir();
if (write) fs.writeFileSync(newKeysFile, JSON.stringify(newKeys, null, 2));
const byFile = new Map();
for (const m of manualAll) { if (!byFile.has(m.file)) byFile.set(m.file, []); byFile.get(m.file).push(m); }
const md = ['# Manual i18n work', '', 'Give this file to an AI agent (see scripts/i18n/AGENT_PROMPT.md) or fix by hand.', ''];
for (const [file, items] of byFile) {
  md.push(`## ${file} (${items.length})`, '');
  for (const m of items) md.push(`- L${m.line} [${m.reason}] \`${m.text.replace(/`/g, "'")}\``);
  md.push('');
}
fs.writeFileSync(path.join(OUT_DIR, 'manual.md'), md.join('\n'));

console.log(`\n${write ? 'Changed' : 'Would change'} ${changedFiles} files, ${replacedTotal} texts replaced.`);
console.log(`Manual items: ${manualAll.length}  → i18n-audit/manual.md`);
if (write) console.log(`New keys to translate: ${Object.keys(newKeys).length}  → next: node scripts/i18n/translate.mjs`);
else console.log('Dry run only. Re-run with --write to apply.');
