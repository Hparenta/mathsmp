# MathSMP — Portal Belajar Matematika SMP

Website statis untuk materi, latihan, kuis, persiapan TKA, dan alat bantu guru. Proyek ini disiapkan untuk GitHub Pages.

## Struktur folder

```text
MathSMP/
├── index.html                 # Beranda utama GitHub Pages
├── pages/
│   ├── materi/                # Halaman materi kelas VII–IX
│   ├── latihan/               # Latihan soal dan kuis harian
│   ├── tka/                   # Portal, bank soal, dan tryout TKA
│   └── ruang-guru/            # ATP, arsip dokumen perangkat, dan empat generator guru
├── assets/
│   ├── css/                   # Seluruh stylesheet
│   ├── js/                    # Mesin aplikasi dan integrasi AI (Gemini, Groq, OpenRouter)
│   └── pdf/matematika/        # Modul/bahan PDF
├── data/
│   ├── atp/matematika/        # Data ATP dan workbook sumber
│   ├── perangkat/             # Arsip dokumen perangkat (IKTP/KKTP, RPM, LKPD, soal) dan daftarnya
│   └── bank-soal/
│       ├── kuis-harian/matematika/
│       └── tka/matematika/    # Bank TKA terpisah dari kuis harian
└── docs/                      # Petunjuk dan dokumentasi proyek
```

## Menjalankan lokal

Buka `index.html` melalui browser. Untuk pengujian fitur yang memerlukan API lintas-origin, gunakan GitHub Pages atau server lokal statis, bukan membuka file melalui `file://` jika browser memblokir permintaan jaringan.

## Deploy ke GitHub Pages

1. Unggah isi folder proyek ini ke root repository (bukan folder induknya).
2. Pastikan `index.html` berada di root repository.
3. Pada Settings → Pages, pilih branch `main` dan folder `/(root)`.
4. Tunggu deployment selesai, lalu buka URL GitHub Pages.

## AI gratis (BYOK) — Gemini, Groq, OpenRouter

Generator Ruang Guru memakai API Key milik masing-masing guru. Pilih penyedia pada panel "Hubungkan AI":

| Penyedia | Cara mengambil API Key | Catatan |
|---|---|---|
| Google Gemini (disarankan) | https://aistudio.google.com/api-keys | Memakai endpoint `generateContent`. Hanya model yang tercantum gratis pada tabel harga resmi; bila satu model penuh, model gratis lain dicoba otomatis. |
| Groq | https://console.groq.com/keys | Sangat cepat; batas token per menit kecil, buat ±10 soal per permintaan. |
| OpenRouter | https://openrouter.ai/keys | Pilih model berakhiran `:free`; daftar model gratis dimuat otomatis. 20 permintaan/menit, 50/hari. |

API ChatGPT (OpenAI) dan Claude (Anthropic) berbayar sehingga tidak disertakan sebagai pilihan gratis.

Kunci tidak disimpan di file proyek. Secara default kunci disimpan selama sesi tab; opsi "Ingat perangkat ini" menyimpannya di localStorage browser pada perangkat pribadi. Jangan pernah memasukkan API Key ke GitHub.

Daftar model dan kuota gratis dapat berubah. Jika model bawaan berhenti gratis, ubah daftar `PROVIDERS` di `assets/js/gemini-ai.js` atau ketik Model ID baru langsung pada kolom "Model ID" di panel. Periksa kuota, harga, dan ketentuan privasi terbaru di situs resmi penyedia. Hindari mengirim data pribadi atau data sensitif peserta didik.

## Data ATP, dokumen perangkat, dan bank soal

- ATP utama Matematika (v9: TP, IKTP, KKTP, pengalaman belajar) ada di `data/atp/matematika/`. `atp-data.js` dibuat otomatis dari workbook dengan `python3 tools/konversi_atp_xlsx.py SUMBER.xlsx data/atp/matematika/atp-data.js`; untuk versi baru, ganti workbook publik (tanpa nama dan NIP penandatangan) lalu jalankan skrip itu.
- Dokumen perangkat yang diterbitkan pengelola (IKTP dan KKTP, RPM atau modul ajar, LKPD, soal) disimpan di `data/perangkat/` dan didaftarkan di `data/perangkat/perangkat-data.js`. Halaman `pages/ruang-guru/perangkat.html` menampilkannya bersama ATP. Cara menambah dokumen ada di `data/perangkat/README.md`.
- Bank kuis harian berada di `data/bank-soal/kuis-harian/matematika/`.
- Bank TKA berada di `data/bank-soal/tka/matematika/` dan tidak dicampur dengan bank kuis harian.
- File soal tetap berupa JavaScript agar bisa dibaca oleh halaman statis. Edit dengan hati-hati dan uji setelah perubahan.
