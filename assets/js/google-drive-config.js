/* Pengaturan simpan ke Google Drive pada generator Ruang Guru.
   Isi clientId dengan OAuth Client ID (jenis "Web application") dari Google Cloud Console.
   Client ID bersifat publik dan aman ditulis di sini. Langkah lengkap: docs/GOOGLE-DRIVE.md */
window.MathSMPDrive = {
  clientId: "943748458271-u1t95uibdb2tkfeue8pgck0i4hnb8hhq.apps.googleusercontent.com",
  // Opsional: API key (dibatasi ke situs ini) untuk pemilih folder Google Picker agar pengguna bisa memilih
  // folder Drive mana pun. Kosong = daftar hanya memuat folder yang dibuat lewat MathSMP. Lihat docs/GOOGLE-DRIVE.md.
  apiKey: ""
};
