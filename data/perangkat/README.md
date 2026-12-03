# Arsip Dokumen Perangkat

Folder ini menyimpan dokumen perangkat pembelajaran yang diterbitkan di halaman
**Ruang Guru → Dokumen Perangkat** (`pages/ruang-guru/perangkat.html`).

ATP tidak perlu didaftarkan di sini: halaman arsip membacanya otomatis dari
`data/atp/matematika/atp-data.js`, jadi isinya selalu sama dengan halaman ATP.

## Struktur folder

```text
data/perangkat/
├── iktp-kktp/   # IKTP dan KKTP
├── rpm/         # RPM / modul ajar
├── lkpd/        # LKPD
├── soal/        # naskah soal, kisi-kisi, perangkat penilaian
├── lainnya/     # dokumen pendukung lain
└── perangkat-data.js   # daftar dokumen yang tampil di website
```

## Menambah dokumen

1. Unggah berkas (misalnya `.docx`, `.xlsx`, atau `.pdf`) ke folder kategorinya.
   Gunakan nama berkas tanpa spasi, misalnya `IKTP-KKTP-Dilatasi-Kelas-IX.docx`.
2. Buka `perangkat-data.js` dan tambahkan satu objek pada array `dokumen`:

```js
{
  kategori: "iktp-kktp",
  judul: "IKTP dan KKTP Transformasi Geometri: Dilatasi",
  mapel: "Matematika",
  kelas: "IX",
  semester: "Ganjil",
  tahun: "2026/2027",
  format: "docx",
  file: "../../data/perangkat/iktp-kktp/IKTP-KKTP-Dilatasi-Kelas-IX.docx",
  keterangan: "3 pertemuan × 2 JP, 7 IKTP, instrumen sumatif 3 PG dan 3 uraian.",
  diperbarui: "2026-12-03"
}
```

3. Simpan dan unggah. Dokumen langsung muncul di halaman arsip dan dapat difilter
   berdasarkan kategori, kelas, dan mata pelajaran.

Nilai `kategori` harus salah satu id pada daftar `kategori` di `perangkat-data.js`
(`atp`, `iktp-kktp`, `rpm`, `lkpd`, `soal`, `lainnya`). Dokumen dengan kategori yang
tidak dikenal otomatis dimasukkan ke "Dokumen lainnya".

## Sebelum mengunggah

Repositori ini publik, jadi semua berkas di sini dapat dibaca siapa saja. Periksa dulu
bahwa dokumen tidak memuat data pribadi peserta didik, nomor identitas (NIP), atau
tanda tangan pada blok pengesahan yang tidak ingin dipublikasikan.
