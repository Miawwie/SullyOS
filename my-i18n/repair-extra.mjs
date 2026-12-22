/*
cp my-i18n/extra.json my-i18n/extra.backup.json
GEMINI_API_KEY=XXX node my-i18n/repair-extra.mjs
node --input-type=module -e "import fs from 'node:fs'; const d=JSON.parse(fs.readFileSync('my-i18n/extra.json')); const c=/[\u3400-\u9fff]/; const bad=Object.entries(d).filter(([k,v])=>Array.isArray(v)&&c.test(v[0])); console.log('Masih bermasalah:',bad.length); console.log(bad.slice(0,10));"
periksa gagal
node -e "const d=require('./my-i18n/repair-failed.json'); console.log('Total gagal:',d.length); console.log(d)"
*/

import fs from 'node:fs';

const key = process.env.GEMINI_API_KEY;
const model = process.env.GEMINI_MODEL || 'gemini-flash-lite-latest';

const file = new URL('./extra.json', import.meta.url);
const extra = JSON.parse(fs.readFileSync(file, 'utf8'));

const CJK = /[\u3400-\u9fff]/;
const placeholders = (s) => s.match(/\{[^{}]+\}/g) || [];

if (!key) {
  console.error('GEMINI_API_KEY belum diisi.');
  process.exit(1);
}

// Ambil hanya entri yang terjemahan Indonesianya masih mengandung Mandarin.
const entries = Object.entries(extra).filter(([source, pair]) =>
  Array.isArray(pair) &&
  pair.length === 2 &&
  typeof pair[0] === 'string' &&
  CJK.test(pair[0])
);

console.log(`Ditemukan ${entries.length} entri yang perlu diperbaiki.`);

if (!entries.length) {
  console.log('Semua terjemahan Indonesia sudah bersih.');
  process.exit(0);
}

const delays = [5000, 10000, 20000];
const failedEntries = [];
let repaired = 0;
let failed = 0;

for (let i = 0; i < entries.length; i += 20) {
  const batch = entries.slice(i, i + 20);
  let res;
  let success = false;

  for (let attempt = 0; attempt <= delays.length; attempt++) {
    try {
      res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': key
          },
          body: JSON.stringify({
            contents: [{
              parts: [{
                text:
                  'Terjemahkan setiap teks berikut dari bahasa Mandarin ke Bahasa Indonesia yang alami dan sesuai konteks UI aplikasi. ' +
                  'Jangan sisakan karakter Mandarin. Pertahankan nama produk, istilah teknis, dan placeholder seperti {name}. ' +
                  'Kembalikan JSON array berisi string terjemahan saja, dengan urutan dan jumlah yang sama.\n' +
                  JSON.stringify(batch.map(([source]) => source))
              }]
            }],
            generationConfig: {
              responseMimeType: 'application/json'
            }
          })
        }
      );
    } catch (e) {
      console.log('Koneksi gagal:', e.message);
      break;
    }

    if (res.ok) {
      success = true;
      break;
    }

    if (
      (res.status === 429 || res.status === 503) &&
      attempt < delays.length
    ) {
      console.log(
        `Retry ${attempt + 1}/3: HTTP ${res.status}, tunggu ${delays[attempt] / 1000}s`
      );
      await new Promise(r => setTimeout(r, delays[attempt]));
      continue;
    }

    break;
  }

  if (!success) {
    failed += batch.length;
    const reason = `HTTP ${res?.status ?? 'network error'}`;
    for (const [source, pair] of batch) {
      failedEntries.push({ key: source, original: pair[0], reason });
    }
    console.log(`Batch gagal: ${reason}`);
    continue;
  }

  try {
    const data = await res.json();
    const output = JSON.parse(
      data.candidates[0].content.parts[0].text
    );

    if (!Array.isArray(output) || output.length !== batch.length) {
      throw new Error('Jumlah hasil tidak sesuai.');
    }

    batch.forEach(([source, oldPair], j) => {
      const translated = output[j];

      if (
        typeof translated !== 'string' ||
        !translated.trim() ||
        CJK.test(translated)
      ) {
        failed++;
        failedEntries.push({
          key: source,
          original: oldPair[0],
          reason: 'Hasil kosong, bukan string, atau masih mengandung Mandarin'
        });
        return;
      }

      if (
        JSON.stringify(placeholders(source)) !==
        JSON.stringify(placeholders(translated))
      ) {
        failed++;
        failedEntries.push({
          key: source,
          original: oldPair[0],
          reason: 'Placeholder tidak cocok'
        });
        return;
      }

      // Hanya kolom Indonesia yang diperbarui.
      extra[source] = [translated.trim(), oldPair[1]];
      repaired++;
    });

  } catch (e) {
    failed += batch.length;
    for (const [source, pair] of batch) {
      failedEntries.push({
        key: source,
        original: pair[0],
        reason: `Gagal memproses respons: ${e.message}`
      });
    }
    console.log('Batch dilewati:', e.message);
  }

  // Simpan progres setiap batch agar tidak hilang jika proses terhenti.
  fs.writeFileSync(file, JSON.stringify(extra, null, 1));

  console.log(
    `Progres: ${Math.min(i + 20, entries.length)}/${entries.length} | Berhasil: ${repaired} | Gagal: ${failed}`
  );

  await new Promise(r => setTimeout(r, 3000));
}

console.log('\nSelesai.');
console.log(`Berhasil diperbaiki: ${repaired}`);
console.log(`Belum diperbaiki: ${failed}`);
console.log('Jalankan ulang script jika masih ada entri yang gagal.');


// Simpan laporan kegagalan agar bisa diperiksa dan diproses ulang.
fs.writeFileSync(
  new URL("./repair-failed.json", import.meta.url),
  JSON.stringify(failedEntries, null, 2),
  "utf8"
);
console.log(`Daftar kegagalan disimpan: ${failedEntries.length} entri`);
