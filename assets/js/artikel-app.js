import { RUBRIK, esc, formatTanggal, formatIsi, fotoAman } from './artikel-format.js';

const berkas = window.ARTIKEL_BERKAS || [];

/* Artikel dari dashboard guru. Jika gagal dimuat, artikel berkas tetap tampil. */
async function muatDariDashboard() {
  const [{ db }, fs] = await Promise.all([
    import('../../cbt/js/firebase-config.js'),
    import('https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js')
  ]);
  const snap = await fs.getDocs(fs.query(fs.collection(db, 'articles'), fs.where('status', '==', 'terbit')));
  return snap.docs.map((d) => ({ ...d.data(), id: 'd-' + d.id }));
}

const urut = (items) => items.slice().sort((a, b) => String(b.tanggal).localeCompare(String(a.tanggal)));

function tampilDaftar(items) {
  const list = document.getElementById('artikelList');
  const aktif = document.querySelector('[data-rubrik][aria-pressed="true"]').dataset.rubrik;
  const pilih = urut(items).filter((a) => !aktif || a.rubrik === aktif);
  list.innerHTML = pilih.length ? pilih.map((a) => {
    const foto = fotoAman(a.foto);
    return `<a class="art-card" href="baca.html?id=${encodeURIComponent(a.id)}">` +
      (foto ? `<img src="${foto}" alt="">` : '') +
      `<div><span class="art-tag">${esc(RUBRIK[a.rubrik] || 'Artikel')}</span><h2>${esc(a.judul)}</h2>` +
      `<p>${esc(a.ringkasan)}</p><small>${esc(formatTanggal(a.tanggal))} · ${esc(a.penulis)}</small></div></a>`;
  }).join('') : '<p class="art-empty">Belum ada tulisan pada rubrik ini.</p>';
}

function tampilArtikel(items, selesai) {
  const box = document.getElementById('artikelBaca');
  const id = new URLSearchParams(location.search).get('id');
  const a = items.find((x) => x.id === id);
  if (!a) {
    box.innerHTML = selesai ? '<p class="art-empty">Artikel tidak ditemukan.</p>' : '<p class="art-empty">Memuat artikel…</p>';
    return;
  }
  const foto = fotoAman(a.foto);
  document.title = a.judul + ' — MathSMP';
  box.innerHTML = `<span class="art-tag">${esc(RUBRIK[a.rubrik] || 'Artikel')}</span><h1>${esc(a.judul)}</h1>` +
    `<p class="art-meta">${esc(formatTanggal(a.tanggal))} · ${esc(a.penulis)}</p>` +
    (foto ? `<img class="art-foto" src="${foto}" alt="Foto ${esc(a.judul)}">` : '') + formatIsi(a.isi);
}

let semua = berkas.slice();
let selesai = false;
const render = () => document.getElementById('artikelList') ? tampilDaftar(semua) : tampilArtikel(semua, selesai);

document.querySelectorAll('[data-rubrik]').forEach((btn) => btn.addEventListener('click', () => {
  document.querySelectorAll('[data-rubrik]').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
  render();
}));

render();
muatDariDashboard()
  .then((items) => { semua = berkas.concat(items); })
  .catch((error) => console.warn('Artikel dashboard belum dapat dimuat:', error))
  .finally(() => { selesai = true; render(); });
