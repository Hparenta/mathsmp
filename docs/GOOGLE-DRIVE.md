# Mengaktifkan tombol "Simpan ke Drive"

Tombol ini ada di pratinjau semua generator Ruang Guru (soal, modul ajar, LKPD, IKTP/KKTP). Hasilnya disimpan sebagai
Google Dokumen di Drive pengguna yang sedang masuk. Situs hanya mendapat izin `drive.file`, yaitu hanya berkas yang
dibuatnya sendiri. Situs tidak bisa membaca berkas Drive lain.

Tombol baru berfungsi setelah Client ID diisi (sekali saja, gratis):

1. Buka https://console.cloud.google.com lalu buat proyek baru (misalnya "MathSMP").
2. Menu **APIs & Services > Library**, cari **Google Drive API**, klik **Enable**.
3. Menu **APIs & Services > OAuth consent screen** (Google Auth Platform): pilih **External**, isi nama aplikasi
   (MathSMP) dan email, simpan. Tambahkan cakupan `.../auth/drive.file` bila diminta. Status publikasi boleh
   **In production**; cakupan ini tidak memerlukan verifikasi Google. Selama masih **Testing**, hanya email yang
   didaftarkan sebagai Test user yang bisa memakai tombol.
4. Menu **Credentials > Create credentials > OAuth client ID**, jenis **Web application**.
   Pada **Authorized JavaScript origins** isi `https://hparentaedu.web.id` (dan `http://localhost:8000` bila ingin
   menguji lokal). Salin **Client ID** yang dihasilkan.
5. Tempel Client ID ke `assets/js/google-drive-config.js` pada `clientId`, lalu commit dan push.

Client ID bukan rahasia. Jangan membuat atau membagikan *Client secret*; alur ini tidak memakainya.

## Jendela pilihan nama dan folder

Setelah pengguna memilih akun Google, muncul jendela untuk mengisi **nama dokumen** dan memilih **folder tujuan**:
Drive Saya (folder utama), folder yang pernah dibuat lewat MathSMP, atau folder baru. Pilihan folder terakhir diingat
di browser pengguna.

Karena izin yang dipakai hanya `drive.file`, daftar folder tidak memuat folder lain milik pengguna. Agar pengguna bisa
menelusuri dan memilih folder Drive mana pun, aktifkan pemilih folder Google (opsional):

1. Di Google Cloud Console, aktifkan **Google Picker API** (APIs & Services > Library).
2. **Credentials > Create credentials > API key**. Pada *Application restrictions* pilih **Websites** dan isi
   `https://hparentaedu.web.id/*`. Pada *API restrictions* pilih **Google Picker API**.
3. Tempel API key ke `apiKey` di `assets/js/google-drive-config.js`. Tombol "Pilih folder lain di Drive saya…"
   akan muncul pada jendela. API key bersifat publik bila dibatasi seperti di atas.
