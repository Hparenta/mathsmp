/* Daftar dokumen perangkat pembelajaran yang diterbitkan pengelola.
   ATP tidak perlu ditulis di sini: halaman Dokumen Perangkat membacanya otomatis dari data/atp/matematika/atp-data.js.

   Cara menambah dokumen (lihat juga data/perangkat/README.md):
   1. Unggah berkas ke folder kategorinya, misalnya data/perangkat/iktp-kktp/.
   2. Tambahkan satu objek ke array "dokumen" di bawah ini.

   Kolom objek dokumen:
     kategori   : salah satu id pada daftar "kategori" di bawah (wajib)
     judul      : judul yang tampil di kartu (wajib)
     mapel      : contoh "Matematika" atau "Informatika"
     kelas      : "VII", "VIII", "IX", atau rentang seperti "VII–IX"
     semester   : "Ganjil", "Genap", atau "Ganjil dan Genap" (boleh dikosongkan)
     tahun      : contoh "2026/2027" (boleh dikosongkan)
     format     : ekstensi berkas, contoh "docx", "xlsx", "pdf" (wajib)
     file       : jalur berkas dari folder pages/ruang-guru/, contoh "../../data/perangkat/iktp-kktp/IKTP-KKTP-Dilatasi-Kelas-IX.docx" (wajib)
     keterangan : satu atau dua kalimat penjelasan (boleh dikosongkan)
     diperbarui : tanggal dalam format "2026-12-03" (boleh dikosongkan)
*/
window.daftarPerangkat = {
  kategori: [
    { id: "atp", nama: "ATP", ikon: "▤", deskripsi: "Alur Tujuan Pembelajaran per fase dan kelas." },
    { id: "iktp-kktp", nama: "IKTP dan KKTP", ikon: "◫", deskripsi: "Indikator dan kriteria ketercapaian tujuan pembelajaran, termasuk instrumen sumatif." },
    { id: "rpm", nama: "RPM / Modul Ajar", ikon: "▧", deskripsi: "Rencana Pembelajaran Mendalam dan modul ajar per pokok bahasan." },
    { id: "lkpd", nama: "LKPD", ikon: "✎", deskripsi: "Lembar kerja peserta didik." },
    { id: "soal", nama: "Soal dan Asesmen", ikon: "☰", deskripsi: "Naskah soal, kisi-kisi, dan perangkat penilaian." },
    { id: "lainnya", nama: "Dokumen lainnya", ikon: "❖", deskripsi: "Dokumen pendukung perangkat pembelajaran." }
  ],
  dokumen: []
};
