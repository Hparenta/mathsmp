/* Fungsi bersama untuk halaman artikel. Semua teks di-escape sebelum ditampilkan. */
export const RUBRIK = { tokoh: 'Tokoh Matematika', kegiatan: 'Kegiatan Sekolah' };

export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' })[c]);
}

export function formatTanggal(value) {
  const d = new Date(value + 'T00:00:00');
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
}

/* **tebal**, *miring*, __garis bawah__. Teks di-escape dulu, baru diberi tag. */
export function formatBaris(text) {
  return esc(text)
    .replace(/\*\*\*(?=[^\s*])(.*?[^\s*])\*\*\*/g, '<strong><em>$1</em></strong>')
    .replace(/\*\*(?=[^\s*])(.*?[^\s*])\*\*/g, '<strong>$1</strong>')
    .replace(/(?<![*\w])\*(?=[^\s*])([^*]*?[^\s*])\*(?![*\w])/g, '<em>$1</em>')
    .replace(/(?<![_\w])__(?=[^\s_])(.*?[^\s_])__(?![_\w])/g, '<u>$1</u>');
}

export function formatIsi(text) {
  return String(text ?? '').replace(/\r/g, '').split(/\n\s*\n/).map((block) => {
    let html = '', list = [], para = [];
    const flush = () => {
      if (list.length) html += '<ul>' + list.map((x) => '<li>' + formatBaris(x) + '</li>').join('') + '</ul>';
      if (para.length) html += '<p>' + para.map(formatBaris).join('<br>') + '</p>';
      list = []; para = [];
    };
    block.split('\n').forEach((line) => {
      if (line.startsWith('## ')) { flush(); html += '<h2>' + formatBaris(line.slice(3)) + '</h2>'; }
      else if (line.startsWith('- ')) { if (para.length) flush(); list.push(line.slice(2)); }
      else if (line.trim()) { if (list.length) flush(); para.push(line); }
    });
    flush();
    return html;
  }).join('');
}

/* Foto hanya boleh berupa gambar tersemat (dari dashboard) atau berkas di folder artikel. */
export function fotoAman(src) {
  return /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(src || '') ||
    /^\.\.\/\.\.\/assets\/images\/artikel\/[\w.-]+$/.test(src || '') ? src : '';
}
