# Toolkit i18n SullyOS v2 — tanpa agent, tanpa langganan

Semua dijalankan di terminal Codespaces. Tidak perlu Claude/Copilot berbayar.
Teks Mandarin asli TIDAK dihapus: kode menjadi `tx('中文')`, dan `zh` selalu persis teks asli.

## 0. Pasang (sekali)
Di Codespaces, branch `Full-3-language`:
```bash
git pull
# hapus toolkit lama (sudah kamu izinkan) — file baru menimpa yang namanya sama
cd scripts/i18n
git rm -q lib.mjs analyze.mjs apply.mjs audit.mjs translateClaude.mjs AGENT_PROMPT.md README.md P 2>/dev/null
cd ../..
```
Lalu upload isi folder `scripts/i18n/` dari zip ini ke `scripts/i18n/` (timpa translate.mjs & verify.mjs).
Commit: `git add -A && git commit -m "i18n toolkit v2"`.

## 1. Pasang pembaca terjemahan (sekali)
```bash
node scripts/i18n/install-runtime.mjs --default=id --patch-reload
```
Menambah `tx()`, `getCurrentLanguage()`, `aiLanguageDirective()` di akhir `LanguageContext.tsx` (hanya menambah).
`--patch-reload` membuat halaman reload setelah ganti bahasa supaya teks konstanta ikut berganti.

## 2. Kerjakan per tahap (1 → 4, lalu 7)
```bash
node scripts/i18n/wrap.mjs --group=1            # dry-run: lihat dulu
node scripts/i18n/wrap.mjs --group=2 --write

node scripts/i18n/translate.mjs                 # terjemahkan key baru (lihat bagian 3)
node scripts/i18n/verify.mjs
node scripts/i18n/guard.mjs                     # harus 0 pelanggaran
pnpm exec tsc --noEmit
git add -A && git commit -m "i18n tahap 1"
```
Ulangi untuk `--group=2`, `3`, `4`, `7`. Satu tahap per commit; kalau ada yang rusak: `git revert`.
Untuk satu file saja: `wrap.mjs --only=apps/Settings.tsx --write`.

Tahap 5 (VRWorld / SIM / SAR / cerita): `node scripts/i18n/wrap.mjs --group=5 --narrative` (dry-run dulu!).
Ini hanya membungkus properti yang jelas teks tampilan (label, title, description, text, dll.). File data cerita besar
(`cafeShiftScenes.ts`, `caian.ts`, `aiven.ts`, dst.) yang bentuknya bukan itu akan tersisa di `i18n-audit/wrap-leftover.json`.
Jangan dipaksakan; kerjakan belakangan per file kecil.

Tahap 6 (prompt AI): prompt TIDAK diterjemahkan. Hanya kalimat instruksi bahasa:
```bash
node scripts/i18n/ai-language.mjs               # lihat daftar
node scripts/i18n/ai-language.mjs --write
```
Untuk zh hasilnya identik dengan sebelumnya; untuk id/en AI diminta membalas dalam bahasa itu.

## 3. Terjemahan gratis
**Gemini gratis (otomatis):** kunci di https://aistudio.google.com/apikey
```bash
export GEMINI_API_KEY=...
node scripts/i18n/translate.mjs --limit=200     # coba dulu
node scripts/i18n/translate.mjs                 # sisanya; aman dihentikan & dilanjutkan
```
Progres disimpan di `i18n-audit/translations.json`. Kena batas harian? Lanjutkan besok, atau pakai jalur manual:

**Chat AI gratis (manual):**
```bash
node scripts/i18n/translate.mjs --export=120    # → i18n-audit/chunks/chunk-001.json ... + PROMPT.txt
```
Tempel PROMPT.txt + isi satu chunk ke chat AI mana pun, simpan jawabannya (JSON) di `i18n-audit/chunks-done/chunk-001.json`, dst.
```bash
node scripts/i18n/translate.mjs --import=i18n-audit/chunks-done
```
Hasil divalidasi otomatis (placeholder `{x}` harus sama, tidak boleh ada Mandarin di id/en).

## 4. Akhir
```bash
pnpm build
node scripts/i18n/report.mjs --base=master --run   # → i18n-audit/REPORT.md
```
Lalu uji manual di browser: ganti 3 bahasa, buka Home, Settings, tiap aplikasi, dialog, percakapan.

## Yang SENGAJA tidak diubah
- File inti (db, API, backup, MCP, push, OSContext, appEntry, types, constants) dan file developer/analitik.
- Teks yang dipakai sebagai logika di MANA PUN di repo (perbandingan `===`, `case`, key objek, `includes`, id/value) — termasuk teks yang sama dipakai juga sebagai label.
  Contoh: `{ id:'外观', label:'外观' }` tetap Mandarin; ubah manual jadi id Latin + label via tx().
- Prompt AI, penggabungan string (`'a' + x`), template kompleks → masuk `i18n-audit/wrap-leftover.json` untuk ditinjau manual.

## Batasan jujur
- Belum diuji pada repo SullyOS asli (hanya proyek tiruan). Jalankan dry-run dulu dan periksa `git diff`.
- Teks tx() di luar komponen dievaluasi saat modul dimuat; itu sebabnya `--patch-reload` dipakai.
- Setelah selesai, jangan klaim 100%: lihat angka "sisa" di REPORT.md.
