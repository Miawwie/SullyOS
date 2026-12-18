// Step 1 — read-only audit. Writes i18n-audit/report.md and inventory.json
//   node scripts/i18n/audit.mjs [--only=apps,components/Foo.tsx]
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs, listFiles, loadDict, ensureOutDir, OUT_DIR } from './lib.mjs';
import { analyzeFile } from './analyze.mjs';

const args = parseArgs();
const dict = loadDict();
const files = listFiles(args.only);
const rows = [];
const inventory = [];
let total = 0, auto = 0, manual = 0;
const reasons = new Map();

for (const f of files) {
  const r = analyzeFile(f, dict);
  if (!r.cjkTotal) continue;
  total += r.cjkTotal;
  auto += r.replaced.length;
  manual += r.manual.length;
  rows.push({ file: r.file, found: r.cjkTotal, auto: r.replaced.length, manual: r.manual.length });
  for (const m of r.manual) reasons.set(m.reason, (reasons.get(m.reason) || 0) + 1);
  inventory.push(...r.replaced.map((x) => ({ ...x, status: 'auto' })), ...r.manual.map((x) => ({ ...x, status: 'manual' })));
}

rows.sort((a, b) => b.found - a.found);
ensureOutDir();
fs.writeFileSync(path.join(OUT_DIR, 'inventory.json'), JSON.stringify(inventory, null, 2));
const md = [
  '# i18n audit', '',
  `Files scanned: ${files.length}`,
  `Files containing Chinese text: ${rows.length}`,
  `Chinese text occurrences found: ${total}`,
  `Can be replaced automatically (apply.mjs): ${auto}`,
  `Need manual work: ${manual}`, '',
  '## Manual work by reason', '',
  ...[...reasons.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => `- ${v} × ${k}`), '',
  '## Per file', '', '| File | Found | Auto | Manual |', '|---|---:|---:|---:|',
  ...rows.map((r) => `| ${r.file} | ${r.found} | ${r.auto} | ${r.manual} |`),
].join('\n');
fs.writeFileSync(path.join(OUT_DIR, 'report.md'), md);
console.log(md.split('\n').slice(0, 14).join('\n'));
console.log(`\nFull report: i18n-audit/report.md   Inventory: i18n-audit/inventory.json`);
