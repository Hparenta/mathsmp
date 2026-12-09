/* Artikel yang disimpan sebagai berkas (cara A).
   Salin satu objek, ganti isinya, lalu unggah. Panduan: docs/ARTIKEL.md
   Format isi: baris kosong = paragraf baru, "## " = subjudul, "- " = butir daftar. */
window.ARTIKEL_BERKAS = [
  {
    id: "al-khawarizmi",
    rubrik: "tokoh",
    judul: "Al-Khawarizmi dan Lahirnya Aljabar",
    tanggal: "2026-12-04",
    penulis: "Herdianto Parenta, S.Pd.",
    ringkasan: "Mengenal ilmuwan yang karyanya memberi nama pada aljabar, lalu mencoba gagasannya pada jual beli kopi.",
    isi: `## Tujuan pembelajaran
Setelah membaca, kamu dapat menjelaskan sumbangan Al-Khawarizmi dan menggunakan persamaan linear satu variabel untuk menyelesaikan masalah sehari-hari.

## Siapa Al-Khawarizmi?
Muhammad bin Musa Al-Khawarizmi hidup sekitar tahun 780 sampai 850 Masehi. Ia bekerja di Bagdad, di pusat ilmu yang dikenal sebagai Baitul Hikmah.

## Apa sumbangannya?
- Menulis buku tentang al-jabr wal-muqabalah. Kata "aljabar" berasal dari kata al-jabr.
- Menjelaskan langkah yang teratur untuk menyelesaikan persamaan.
- Membantu memperkenalkan cara berhitung dengan angka Hindu-Arab.
- Namanya dalam bahasa Latin menjadi asal kata "algoritma".

## Contoh di sekitar kita
Soal berikut memakai harga contoh. Ibu menjual beberapa kilogram kopi dengan harga Rp40.000 per kilogram. Setelah membayar ongkos angkut Rp20.000, uangnya tersisa Rp300.000. Berapa kilogram kopi yang dijual?

Langkah 1: misalkan banyak kopi yang dijual x kilogram.

Langkah 2: susun persamaan 40.000x - 20.000 = 300.000.

Langkah 3: tambahkan 20.000 pada kedua ruas, sehingga 40.000x = 320.000.

Langkah 4: bagi kedua ruas dengan 40.000, sehingga x = 8.

Langkah 5: periksa kembali, 8 x 40.000 - 20.000 = 300.000. Jadi, kopi yang dijual 8 kilogram.

## Ayo mencoba
Bersama kelompokmu, buat satu soal tentang jual beli kakao, kemiri, atau cengkih. Tukarkan dengan kelompok lain, lalu selesaikan.

## Cek pemahaman
- Dari kata apa istilah "aljabar" berasal?
- Selesaikan: 5x + 15 = 60.
- Tuliskan satu kegiatan di rumahmu yang bisa dinyatakan dengan persamaan.`
  },
  {
    id: "euclid-algoritma-fpb",
    rubrik: "tokoh",
    judul: "Euclid dan Algoritma Mencari FPB: Cara Cepat Berusia Sekitar 2.300 Tahun",
    tanggal: "2026-12-09",
    penulis: "Herdianto Parenta, S.Pd.",
    ringkasan: "Kenali Euclid dan algoritmanya, lalu pakai untuk mencari FPB dengan cepat lewat contoh kopi dan kakao dari pasar Tabang.",
    isi: `## Tujuan pembelajaran
Setelah membaca, kamu dapat menjelaskan siapa Euclid dan apa sumbangannya, menentukan FPB dua bilangan dengan algoritma Euclid, serta memakainya untuk menyelesaikan masalah sehari-hari.

## Mari mulai dari sebuah pertanyaan
Seorang pedagang di pasar Tabang membawa 84 kilogram kopi dan 60 kilogram kakao. Ia ingin mengemas keduanya ke dalam karung yang isinya sama berat, tanpa sisa, dan setiap karung hanya berisi satu jenis. Agar karungnya sedikit, ia ingin isi tiap karung sebesar mungkin. Angka pada soal ini hanya contoh.

Berapa kilogram isi tiap karung? Jawabannya adalah FPB (Faktor Persekutuan Terbesar) dari 84 dan 60. Artikel ini mengajakmu mencari FPB dengan cara yang sudah dipakai orang sekitar 2.300 tahun. Materi FPB juga ada di Bab 1 buku Matematika SMP Kelas VII (Susanto dkk., 2022).

## Siapa Euclid?
Euclid (bahasa Yunaninya Eukleides) adalah matematikawan Yunani yang mengajar di kota Aleksandria, Mesir, sekitar tahun 300 SM. Hanya sedikit hal pasti yang kita ketahui tentang hidupnya, bahkan tahun lahir dan wafatnya hanya perkiraan (O'Connor & Robertson, 1999). Jangan tertukar dengan filsuf bernama Euclid dari Megara yang hidup sekitar seratus tahun sebelumnya. Mereka dua orang yang berbeda.

Karya Euclid yang paling terkenal adalah buku *Elements* yang terdiri atas 13 jilid. Jilid 1 sampai 6 membahas geometri bidang, jilid 7 sampai 9 membahas bilangan, jilid 10 membahas bilangan irasional, dan jilid 11 sampai 13 membahas geometri ruang (O'Connor & Robertson, 1999). Terjemahan klasiknya dalam bahasa Inggris yang banyak dirujuk ahli adalah karya Heath (1956).

Cara mencari FPB yang akan kita pelajari tertulis pada jilid 7, Proposisi 1 dan 2 (Joyce, t.t.). Itulah sebabnya ia disebut algoritma Euclid.

## Benarkah Euclid yang menemukannya?
Belum tentu. Sebagian sejarawan menduga cara ini sudah dikenal sebelum Euclid, karena banyak isi *Elements* merupakan hasil pemikiran matematikawan sebelumnya yang disusun Euclid dengan rapi (O'Connor & Robertson, 1999; Zhang, 2009). Yang pasti, Euclid menuliskannya secara tertib sehingga sampai kepada kita. Donald Knuth (1997), ilmuwan komputer, menyebut algoritma ini sebagai salah satu algoritma tertua yang masih dipakai sampai sekarang.

## Apa itu algoritma?
Algoritma adalah langkah-langkah yang teratur untuk menyelesaikan suatu masalah. Kata ini berasal dari nama Al-Khawarizmi, ilmuwan yang sudah kita bahas pada artikel sebelumnya. Algoritma Euclid adalah resep untuk mencari FPB: langkahnya jelas, bisa diulang, dan pasti berhenti.

## Langkah-langkah algoritma Euclid
- Langkah 1: bagilah bilangan yang lebih besar dengan bilangan yang lebih kecil, lalu catat sisanya.
- Langkah 2: jika sisanya 0, berhenti. FPB-nya adalah pembagi pada langkah itu.
- Langkah 3: jika sisanya bukan 0, pembagi tadi menjadi bilangan yang dibagi, dan sisanya menjadi pembagi yang baru. Ulangi dari langkah 1.

## Contoh 1: kopi dan kakao di pasar Tabang
Kita cari FPB dari 84 dan 60.

84 ÷ 60 = 1 sisa 24
60 ÷ 24 = 2 sisa 12
24 ÷ 12 = 2 sisa 0

Sisanya sudah 0, jadi kita berhenti. Pembagi terakhir adalah 12, sehingga FPB(84, 60) = 12.

Jadi, setiap karung berisi 12 kilogram. Banyak karung kopi 84 ÷ 12 = 7 dan banyak karung kakao 60 ÷ 12 = 5, sehingga seluruhnya ada 12 karung.

## Contoh 2: cara asli memakai pengurangan
Euclid memakai pengurangan berulang, bukan pembagian (Joyce, t.t.). Bilangan yang lebih kecil dikurangkan dari bilangan yang lebih besar, lalu hal yang sama diulang sampai berakhir pada 0.

Misalkan dua tali rafia panjangnya 30 meter dan 18 meter. Keduanya akan dipotong menjadi potongan sama panjang, sepanjang mungkin, tanpa sisa.

30 − 18 = 12
18 − 12 = 6
12 − 6 = 6
6 − 6 = 0

Pengurangan terakhir yang menghasilkan 0 memakai bilangan 6, jadi FPB(30, 18) = 6. Setiap potongan panjangnya 6 meter.

Sekarang bandingkan dengan cara pembagian.

30 ÷ 18 = 1 sisa 12
18 ÷ 12 = 1 sisa 6
12 ÷ 6 = 2 sisa 0

Hasilnya sama, yaitu 6. Pembagian hanyalah pengurangan berulang yang dipercepat. Misalnya 12 ÷ 6 = 2 menggantikan dua kali pengurangan 12 − 6 dan 6 − 6.

## Contoh 3: bilangan yang lebih besar
Cari FPB(1.092, 756). Dengan faktorisasi prima, kita harus menguraikan kedua bilangan.

1.092 = 2 × 2 × 3 × 7 × 13
756 = 2 × 2 × 3 × 3 × 3 × 7

Faktor yang sama adalah 2 × 2 × 3 × 7 = 84. Dengan algoritma Euclid, kita cukup membagi tiga kali.

1.092 ÷ 756 = 1 sisa 336
756 ÷ 336 = 2 sisa 84
336 ÷ 84 = 4 sisa 0

Hasilnya sama, yaitu FPB = 84. Semakin besar bilangannya, semakin terasa bahwa algoritma Euclid lebih ringkas karena kita tidak perlu mencari faktor primanya.

## Mengapa cara ini berhasil?
Kembali ke Contoh 1. Selisih 84 dan 60 adalah 24. Mari bandingkan faktor persekutuannya.

- Faktor persekutuan 84 dan 60: 1, 2, 3, 4, 6, 12.
- Faktor persekutuan 60 dan 24: 1, 2, 3, 4, 6, 12.

Daftarnya sama persis, dan ini bukan kebetulan. Bilangan yang membagi 84 dan 60 pasti membagi selisihnya, yaitu 24. Sebaliknya, bilangan yang membagi 60 dan 24 pasti membagi jumlahnya, yaitu 84. Karena kedua pasangan punya faktor persekutuan yang sama, FPB-nya juga sama. Jadi kita boleh mengganti pasangan (84, 60) dengan pasangan yang lebih kecil (60, 24) tanpa mengubah FPB. Ulangi sampai sisanya 0. Pembuktian lengkapnya dapat kamu pelajari di jenjang yang lebih tinggi (Burton, 2011).

## Cara melihatnya dengan gambar
Bayangkan papan kayu berukuran 84 cm × 60 cm yang akan dipotong menjadi ubin persegi sama besar, tanpa sisa. Berapa sisi terbesar ubin itu?

- Potong satu persegi 60 cm × 60 cm. Tersisa papan 24 cm × 60 cm.
- Dari sisa itu, potong dua persegi 24 cm × 24 cm. Tersisa papan 12 cm × 24 cm.
- Potong dua persegi 12 cm × 12 cm. Papan habis.

Sisi ubin terbesar adalah 12 cm, sama dengan FPB(84, 60). Perhatikan bahwa banyak persegi pada tiap tahap (1, 2, dan 2) sama dengan hasil bagi pada Contoh 1.

## Dipakai untuk apa?
- Menyederhanakan pecahan. Karena FPB(84, 60) = 12, pecahan 84/60 disederhanakan dengan membagi pembilang dan penyebut dengan 12, hasilnya 7/5.
- Membagi barang ke dalam kelompok yang sama banyak, seperti kopi dan kakao tadi.
- Ilmu komputer. Algoritma ini dan pengembangannya dipakai dalam program komputer, antara lain pada pengolahan pecahan dan sistem sandi (Knuth, 1997; Burton, 2011).

## Ayo mencoba
Kegiatan 1, Pita Euclid (berpasangan). Siapkan dua pita kertas yang panjangnya 42 cm dan 30 cm. Tebak dulu: berapa panjang potongan terbesar yang bisa mengukur kedua pita tanpa sisa? Lalu buktikan. Letakkan pita 30 cm di atas pita 42 cm, potong sisa pita panjang, lalu ukur pita 30 cm dengan potongan sisa itu. Teruskan sampai tidak ada sisa. Cocokkan hasilmu dengan hitungan algoritma Euclid.

Kegiatan 2, Soal buatan kelompok. Buatlah satu soal cerita tentang kemiri, cengkih, atau kakao yang penyelesaiannya memakai FPB. Tukarkan dengan kelompok lain, lalu selesaikan dengan algoritma Euclid.

Kegiatan 3, Adu cepat. Satu temanmu mencari FPB(924, 660) dengan faktorisasi prima, kamu dengan algoritma Euclid. Catat banyak langkah dan waktu yang dibutuhkan, lalu bandingkan.

## Cek pemahaman
- Kapan algoritma Euclid berhenti?
- Tentukan FPB(48, 36) dengan algoritma Euclid.
- Tentukan FPB(210, 126), lalu sederhanakan pecahan 210/126.
- Seorang pedagang punya 150 butir kemiri dan 90 buah kakao. Keduanya akan dimasukkan ke kantong yang isinya sama banyak, dan setiap kantong hanya berisi satu jenis. Berapa isi terbanyak tiap kantong, dan berapa kantong seluruhnya?
- Refleksi: menurutmu, mengapa algoritma Euclid lebih menguntungkan daripada faktorisasi prima untuk bilangan yang sangat besar? Tuliskan dalam dua kalimat.

## Periksa jawabanmu
Kerjakan dulu sebelum membaca bagian ini.

- Berhenti saat sisa pembagiannya 0.
- 48 ÷ 36 = 1 sisa 12, lalu 36 ÷ 12 = 3 sisa 0. FPB = 12.
- 210 ÷ 126 = 1 sisa 84, 126 ÷ 84 = 1 sisa 42, 84 ÷ 42 = 2 sisa 0. FPB = 42, sehingga 210/126 = 5/3.
- 150 ÷ 90 = 1 sisa 60, 90 ÷ 60 = 1 sisa 30, 60 ÷ 30 = 2 sisa 0. FPB = 30, jadi tiap kantong berisi 30 butir. Ada 5 kantong kemiri dan 3 kantong kakao, seluruhnya 8 kantong.
- Adu cepat: FPB(924, 660) = 132.
- Refleksi: jawaban bebas. Gagasan utamanya, algoritma Euclid hanya memakai pembagian berulang sehingga jumlah langkahnya sedikit, sedangkan faktorisasi prima makin sulit pada bilangan besar.

## Daftar Pustaka
- Burton, D. M. (2011). *Elementary number theory* (7th ed.). McGraw-Hill.
- Heath, T. L. (1956). *The thirteen books of Euclid's Elements* (2nd ed., Vol. 2). Dover Publications.
- Joyce, D. E. (t.t.). *Euclid's Elements, Book VII, Proposition 2*. Clark University. https://mathcs.clarku.edu/~djoyce/elements/bookVII/propVII2.html
- Knuth, D. E. (1997). *The art of computer programming, Vol. 2: Seminumerical algorithms* (3rd ed.). Addison-Wesley.
- O'Connor, J. J., & Robertson, E. F. (1999). *Euclid of Alexandria*. MacTutor History of Mathematics Archive, University of St Andrews. https://mathshistory.st-andrews.ac.uk/Biographies/Euclid
- Susanto, D., Sihombing, S., Radjawane, M. M., Wardani, A. K., Kurniawan, T., Candra, Y., & Mulyani, S. (2022). *Matematika untuk SMP/MTs Kelas VII* (T. Hartini, Ed.; Cet. 1). Pusat Perbukuan, Badan Standar, Kurikulum, dan Asesmen Pendidikan, Kemendikbudristek. https://static.buku.kemdikbud.go.id/content/pdf/bukuteks/kurikulum21/Matematika-BS-KLS-VII.pdf
- Zhang, S. (2009). *Euclid's number-theoretical work* [Pracetak]. arXiv:0902.2465. https://arxiv.org/pdf/0902.2465`
  }
];
