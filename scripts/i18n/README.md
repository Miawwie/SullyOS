# Toolkit i18n Sully OS (id / en / zh)

Menerapkan seluruh isi master prompt secara otomatis: audit, codemod `t()` / `displayTitle`,
terjemahan 3 bahasa ke satu file `context/LanguageContext.tsx`, dan verifikasi.
Hanya memakai paket `typescript` yang sudah ada di repo (tanpa dependensi baru).

## Cara pakai di Codespaces

```bash
git checkout -b feat/i18n
pnpm install

# 1. Audit (hanya membaca) -> i18n-audit/report.md
node scripts/i18n/audit.mjs

# 2. Codemod. Dry-run dulu, lalu tulis
node scripts/i18n/apply.mjs
node scripts/i18n/apply.mjs --write
#    atau bertahap per file/folder:
node scripts/i18n/apply.mjs --write --only=apps/Settings.tsx,apps/Launcher.tsx

# 3. Terjemahkan key baru (id + en) ke LanguageContext.tsx
export ANTHROPIC_API_KEY=sk-ant-...      # opsional, lihat catatan di bawah
node scripts/i18n/translate.mjs

# 4. Verifikasi + build
node scripts/i18n/verify.mjs
pnpm exec tsc --noEmit
pnpm build
git diff            # review, lalu commit per tahap
```

Tanpa API key: `translate.mjs` membuat `i18n-audit/to-translate.json`. Terjemahkan lewat chat AI apa pun
(aturan ada di bagian atas `translate.mjs`), simpan hasilnya sebagai `i18n-audit/translations.json`
berformat `{"key":{"id":"...","en":"..."}}`, lalu jalankan
`node scripts/i18n/translate.mjs --from=i18n-audit/translations.json`.

## Yang diubah otomatis
- Teks JSX biasa (`<h1>`, `<p>`, `<button>`, `<label>`, ...) -> `{t('key')}`
- Atribut: `title`, `placeholder`, `aria-label`, `alt`, `label`, `description`, `subtitle`, `tooltip`, `hint`, dll.
- `<SettingsSection title="...">`: `title` asli DIPERTAHANKAN, ditambah `displayTitle={t('key')}`
- String di dalam ekspresi JSX (`{a || '未命名'}`, `{x ? '开' : '关'}`) dan argumen `alert/confirm/toast/setError/...`
- Template literal dengan variabel -> `t('key').split('{name}').join(String(name))`, placeholder `{name}` dijaga di 3 bahasa
- Hook `const { t } = useLanguage();` dan import ditambahkan otomatis ke komponen yang membutuhkan
- Teks yang sama selalu memakai key yang sama; key yang sudah ada di kamus dipakai ulang (misal `save`, `cancel`)

## Yang SENGAJA tidak diubah (masuk `i18n-audit/manual.md`)
- Konstanta/array/objek di luar komponen (`const TABS = [{label:'外观'}]`), data, prompt AI, perbandingan logika (`x === '设置'`)
- Teks JSX yang bercampur `{variabel}` (`共 {n} 项`) -> terjemahkan sebagai satu kalimat
- Komponen class, fungsi non-komponen, dan komponen yang sudah punya variabel bernama `t`
- Atribut di luar daftar aman (mis. `name`, `value`, `id`)

Untuk sisa manual, pakai `AGENT_PROMPT.md` bersama GitHub Copilot agent / Claude Code di Codespaces.

## Catatan
- Key otomatis berbentuk `auto_xxxxxxxx` (hash teks Mandarin). Boleh diganti nama dengan find-and-replace di semua file + `LanguageContext.tsx`.
- Hasil codemod belum diformat Prettier; komponen berbadan ekspresi diubah menjadi berbadan blok agar bisa memakai hook.
- `title`/`label` dipakai sebagai teks tampilan; jika ada yang ternyata dipakai sebagai identifier, periksa lewat `git diff`.
- `apply.mjs --only=...` menulis ulang `manual.md` hanya untuk bagian itu; jalankan tanpa `--only` untuk daftar lengkap.
- Dijalankan pada folder aplikasi saja (apps, components, context, features, hooks, utils, file root). Folder seperti `server`, `api`, `worker`, `scripts`, `docs` dilewati; gunakan `--only=` untuk memasukkannya.
