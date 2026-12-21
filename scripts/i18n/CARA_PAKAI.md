# doctor.mjs — pemindai error "useLanguage must be used within LanguageProvider"

Salin `scripts/i18n/doctor.mjs` ke repo, lalu dari akar repo:

```bash
node scripts/i18n/doctor.mjs                     # pindai semua; hasil juga di i18n-audit/DOCTOR.md
node scripts/i18n/doctor.mjs --only=components/chat,features   # laporkan folder tertentu saja
node scripts/i18n/doctor.mjs --strict            # peringatan pun dianggap gagal (untuk CI)
```

Jalankan setiap kali selesai satu tahap codemod (sebelum commit), dan sebelum deploy.

## Arti kode temuan
| Kode | Tingkat | Artinya | Tindakan |
|---|---|---|---|
| A1 | ERROR | `renderToStaticMarkup` / `createRoot().render` / `ReactDOM.render` merender komponen yang memakai `useLanguage` tanpa `<LanguageProvider>` (bug 聊天装扮) | bungkus dengan `<LanguageProvider>` |
| A2 | WARN | sama, tetapi komponen memakai `useLanguage` lewat rantai impor | cek apakah komponen itu benar-benar dirender; bila ya, bungkus |
| B1-B3 | WARN | `useLanguage()` di luar komponen/hook, di dalam callback, atau bersyarat | pindahkan ke tingkat atas komponen, atau pakai `tx()` untuk kode non-React |
| C1-C4 | ERROR/WARN/INFO | provider hilang, bersarang, tidak di root, atau ada root React lain | pastikan satu provider membungkus `<App/>` |
| D1-D5 | ERROR/WARN | konteks bahasa ganda, definisi `useLanguage` ganda, import dengan huruf besar-kecil salah | satukan ke `context/LanguageContext.tsx` |
| E1 | WARN | provider memakai `localStorage`/`window`/`document` tanpa `try/catch` | bungkus `try/catch` |

## Batasan
Analisis statis. Rantai impor dipakai sebagai pendekatan, jadi A2 bisa memberi peringatan palsu.
Tidak melihat kode yang tidak ada di repo. Setelah memperbaiki, tetap jalankan `pnpm build` dan buka fiturnya di browser.