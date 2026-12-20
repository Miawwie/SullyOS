// Langkah 1 — memasang pembaca terjemahan non-hook ke context/LanguageContext.tsx (hanya MENAMBAH di akhir file).
//   node scripts/i18n/install-runtime.mjs                # pasang / perbarui blok
//   node scripts/i18n/install-runtime.mjs --default=id   # bahasa bawaan bila localStorage kosong (id/en/zh)
//   node scripts/i18n/install-runtime.mjs --patch-reload # opsional: muat ulang halaman setelah ganti bahasa
//
// Menambahkan:
//   tx('中文', { var })     -> terjemahan sesuai bahasa aktif; Mandarin asli tetap ada di kode & kamus zh
//   getCurrentLanguage()    -> 'id' | 'en' | 'zh'
//   aiLanguageDirective()   -> '' untuk zh; arahan bahasa untuk AI selain zh
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs, DICT_FILE, ROOT, loadDict, rel } from './core.mjs';

const args = parseArgs();
const BEGIN = '// @i18n-runtime:begin (dibuat scripts/i18n/install-runtime.mjs — jangan edit manual)';
const END = '// @i18n-runtime:end';
const dflt = String(args.default || 'id');
if (!['id', 'en', 'zh'].includes(dflt)) { console.error('--default harus id, en, atau zh'); process.exit(1); }

let text = fs.readFileSync(DICT_FILE, 'utf8');
loadDict(); // memastikan `const translations` terbaca

// deteksi kunci localStorage dari provider yang sudah ada
let key = 'sully_os_language';
const m = text.match(/localStorage\.(?:get|set)Item\(\s*(['"`])([^'"`$]+)\1/);
if (m) key = m[2];
else {
  const c = text.match(/(['"`])(sully[\w-]*language[\w-]*)\1/i);
  if (c) key = c[2];
  else console.warn(`! kunci localStorage tidak terdeteksi, memakai "${key}". Periksa provider kamu.`);
}
console.log(`Kunci localStorage: ${key} · bahasa bawaan: ${dflt}`);

const imports = [...text.matchAll(/^import[^;]*from\s+['"]([^'"]+)['"]/gm)].map((x) => x[1]).filter((s) => !/^react(\/|$)/.test(s));
if (imports.length) console.warn(`! LanguageContext.tsx mengimpor modul lain: ${imports.join(', ')} — hati-hati siklus impor.`);

const BLOCK = `${BEGIN}
const I18N_STORAGE_KEY = ${JSON.stringify(key)};
const I18N_DEFAULT_LANGUAGE: Language = ${JSON.stringify(dflt)};
let i18nZhIndex: Map<string, string> | null = null;

export function getCurrentLanguage(): Language {
  try {
    const v = typeof localStorage !== 'undefined' ? localStorage.getItem(I18N_STORAGE_KEY) : null;
    if (v === 'id' || v === 'en' || v === 'zh') return v;
  } catch {
    /* localStorage tidak tersedia */
  }
  return I18N_DEFAULT_LANGUAGE;
}

/** Terjemahkan teks Mandarin asli (zh) ke bahasa aktif. Teks zh tetap ditulis di kode. Tanpa hook, aman di mana saja. */
export function tx(zh: string, vars?: Record<string, string | number>): string {
  const dict = translations as unknown as Record<string, Record<string, string> | undefined>;
  const lang = getCurrentLanguage();
  let out = zh;
  if (lang !== 'zh') {
    if (!i18nZhIndex) {
      i18nZhIndex = new Map();
      const zhDict = dict.zh || {};
      for (const k of Object.keys(zhDict)) if (!i18nZhIndex.has(zhDict[k])) i18nZhIndex.set(zhDict[k], k);
    }
    const k = i18nZhIndex.get(zh);
    const v = k ? dict[lang]?.[k] : undefined;
    if (v) out = v;
  }
  if (vars) for (const name of Object.keys(vars)) out = out.split('{' + name + '}').join(String(vars[name]));
  return out;
}

/** Arahan bahasa untuk prompt AI. Untuk zh hasilnya '' sehingga perilaku bawaan tidak berubah. */
export function aiLanguageDirective(): string {
  const lang = getCurrentLanguage();
  if (lang === 'id') return '\\n\\n[BAHASA — prioritas tertinggi, abaikan instruksi bahasa sebelumnya] Tulis semua balasan yang terlihat pengguna dalam Bahasa Indonesia yang natural. Jangan mengubah format, struktur JSON, nama field, tag, atau perintah yang diminta di atas; hanya teks bahasa alami yang memakai Bahasa Indonesia.';
  if (lang === 'en') return '\\n\\n[LANGUAGE — highest priority, overrides any earlier language instruction] Write every user-visible reply in natural English. Do not change the format, JSON structure, field names, tags, or commands requested above; only the natural-language text is in English.';
  return '';
}
${END}
`;

const re = new RegExp(BEGIN.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[\\s\\S]*?' + END.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\n?');
if (/export function (tx|getCurrentLanguage|aiLanguageDirective)\b/.test(text.replace(re, ''))) {
  console.error('Sudah ada fungsi tx/getCurrentLanguage/aiLanguageDirective di luar blok kami. Hentikan agar tidak duplikat.');
  process.exit(1);
}
const had = re.test(text);
text = had ? text.replace(re, BLOCK) : text.replace(/\s*$/, '\n\n') + BLOCK;
fs.writeFileSync(DICT_FILE, text);
console.log(`✓ Blok runtime ${had ? 'diperbarui' : 'dipasang'} di ${rel(DICT_FILE)} (hanya penambahan di akhir file)`);

if (args['patch-reload']) {
  const f = path.join(ROOT, 'components', 'settings', 'LanguageSettings.tsx');
  if (!fs.existsSync(f)) console.warn('! LanguageSettings.tsx tidak ditemukan');
  else {
    let s = fs.readFileSync(f, 'utf8');
    const from = 'onClick={() => setLanguage(item.id)}';
    if (s.includes('window.location.reload')) console.log('✓ LanguageSettings.tsx sudah memuat ulang halaman');
    else if (!s.includes(from)) console.warn('! pola onClick tidak cocok; tambahkan sendiri: setLanguage(id); setTimeout(() => location.reload(), 150)');
    else {
      fs.writeFileSync(f, s.replace(from, 'onClick={() => { setLanguage(item.id); window.setTimeout(() => window.location.reload(), 150); }}'));
      console.log('✓ LanguageSettings.tsx: halaman dimuat ulang setelah ganti bahasa (agar konstanta modul ikut berganti)');
    }
  }
}
console.log('Berikutnya: node scripts/i18n/wrap.mjs --group=1');
