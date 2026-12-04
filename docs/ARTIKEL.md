# Artikel dan Kegiatan Sekolah

Halaman `pages/artikel/artikel.html` menggabungkan tulisan dari dua sumber.

## Cara A: berkas di GitHub

Tambahkan satu objek di `data/artikel/artikel-data.js`. `id` harus unik, `rubrik` berisi
`tokoh` atau `kegiatan`. Untuk foto, unggah ke `assets/images/artikel/` (nama tanpa spasi),
lalu isi `foto: "../../assets/images/artikel/nama-foto.jpg"`.

## Cara B: dashboard guru

Masuk lewat `cbt/teacher-login.html`, lalu buka **Tulis Artikel**.

### Pasang aturan Firestore (sekali saja)

Firebase Console → proyek `cbtmathsmp` → Firestore Database → Rules.
**Tambahkan** blok berikut di dalam `match /databases/{database}/documents { ... }`.
Jangan menghapus aturan yang sudah ada karena dipakai CBT. Simpan salinannya dulu, lalu klik Publish.

```
function isArticleTeacher() {
  return request.auth != null
    && get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'teacher'
    && get(/databases/$(database)/documents/users/$(request.auth.uid)).data.isActive == true;
}

match /articles/{articleId} {
  allow read: if resource.data.status == 'terbit' || isArticleTeacher();
  allow create, update: if isArticleTeacher();
  allow delete: if isArticleTeacher();
}
```

Pastikan juga aturan `users` tidak mengizinkan siswa mengubah `role` miliknya sendiri.

Semua guru aktif dapat mengubah dan menghapus semua tulisan.

## Format tulisan

- `**tebal**`, `*miring*`, `__garis bawah__` (di dashboard tersedia tombol B, I, U)
- `## ` di awal baris = subjudul, `- ` = butir daftar, baris kosong = paragraf baru

## Privasi

Web ini dapat dibaca siapa saja. Muat foto siswa hanya dengan izin orang tua/wali,
tanpa nama lengkap, NIS/NISN, alamat, atau nomor telepon.
