# doctor-fix — cara pakai
1. Simpan `doctor-fix.mjs` ke `scripts/i18n/`.
2. Simulasi dulu (tidak mengubah apa pun):  `node scripts/i18n/doctor-fix.mjs`
3. Terapkan:  `node scripts/i18n/doctor-fix.mjs --write`
4. Cek hasil:  `git diff --stat`  lalu  `node scripts/i18n/doctor.mjs`lalu`NODE_OPTIONS="--max-old-space-size=4096" pnpm build`
Skrip membaca `i18n-audit/DOCTOR.md` dan hanya menyentuh temuan A1/A2: membungkus argumen render dengan `<LanguageProvider>` dan menambah import. Tidak mengubah logika lain.
Kalau ada yang "GAGAL/manual", kirim barisnya ke saya. Untuk batalkan: `git checkout -- .`
