# Prompt untuk agent (Copilot agent / Claude Code) — menyelesaikan sisa i18n

Proyek: Sully OS (React + TypeScript + Tailwind). Sistem multibahasa (id default, en, zh) sudah ada di
`context/LanguageContext.tsx` (satu file kamus, `useLanguage()`, `t()`, localStorage `sully_os_language`).
Codemod sudah mengubah sebagian besar teks. Tugasmu: selesaikan item di `i18n-audit/manual.md`.

Aturan:
1. Teks JSX biasa -> `{t('key')}`; atribut -> `title={t('key')}`, `placeholder={t('key')}`, dst.
2. `<SettingsSection>`: JANGAN ubah `title`; tambahkan `displayTitle={t('key')}`. Fallback `displayTitle ?? title` harus tetap.
3. Teks bercampur variabel (`共 {n} 项`): buat satu key dengan placeholder `{n}` di ketiga bahasa, lalu
   `t('key').split('{n}').join(String(n))`.
4. Konstanta/array di luar komponen: ubah menjadi `labelKey: 'namaKey'` (atau sejenis) dan panggil `t(item.labelKey)` di komponen.
   Jangan ubah `id`, `name`, `value`, key penyimpanan, payload API, prompt AI, data pengguna, atau perbandingan logika.
5. Tambahkan key baru ke ketiga bahasa sekaligus (id, en, zh Simplified). Terjemahan natural, istilah konsisten
   (Pengaturan/Settings/设置, Simpan/Save/保存, Batal/Cancel/取消, Cadangkan/Backup/备份, Pulihkan/Restore/恢复, Hapus/Delete/删除, Cari/Search/搜索).
   Nama produk, model AI, protokol, istilah teknis tetap.
6. JANGAN mengubah logika, alur, API, nama variabel/fungsi, class Tailwind, layout, atau fitur. Tidak ada refactor lain.
7. Jangan memakai `any`/`as any`. Setelah selesai jalankan: `node scripts/i18n/verify.mjs`, `pnpm exec tsc --noEmit`, `pnpm build`.
8. Laporkan: file yang diubah, jumlah teks diintegrasikan, key baru, teks yang sengaja tidak diterjemahkan beserta alasannya.
