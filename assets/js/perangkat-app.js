(() => {
  "use strict";
  const root = document.getElementById("arsipList");
  if (!root) return;

  const config = window.daftarPerangkat || { kategori: [], dokumen: [] };
  const atpRecords = Array.isArray(window.daftarATP) ? window.daftarATP : [];
  const tabs = document.getElementById("arsipTabs");
  const count = document.getElementById("arsipCount");
  const search = document.getElementById("arsipSearch");
  const grade = document.getElementById("arsipClass");
  const subject = document.getElementById("arsipSubject");
  const stats = document.getElementById("arsipStats");

  const CLASS_ORDER = ["VII", "VIII", "IX"];
  const escapeHTML = value => String(value ?? "").replace(/[&<>\"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c]));
  const normalize = value => String(value ?? "").toLocaleLowerCase("id-ID");

  // "VII–IX" menjadi ["VII", "VIII", "IX"]; "IX" menjadi ["IX"]. Urutan VIII sebelum VII penting pada pencocokan.
  function classList(value) {
    if (Array.isArray(value)) return value.filter(item => CLASS_ORDER.includes(item));
    const found = Array.from(String(value || "").matchAll(/VIII|VII|IX/g), match => match[0]);
    if (found.length === 2 && /[–-]/.test(String(value))) {
      const from = CLASS_ORDER.indexOf(found[0]);
      const to = CLASS_ORDER.indexOf(found[1]);
      if (from >= 0 && to >= from) return CLASS_ORDER.slice(from, to + 1);
    }
    return Array.from(new Set(found));
  }

  // ATP dibaca otomatis dari data ATP agar katalog ini selalu sama dengan halaman ATP.
  const atpDocs = atpRecords.filter(record => record && record.file).map(record => ({
    kategori: "atp",
    judul: record.judul,
    mapel: /matematika/i.test(record.judul || "") ? "Matematika" : (record.mataPelajaran || record.mapel || ""),
    kelas: record.kelas || "VII–IX",
    semester: "Ganjil dan Genap",
    tahun: record.tahunAjaran || "",
    format: String(record.file).split(".").pop().toLowerCase(),
    file: record.file,
    tautan: "atp.html",
    tautanLabel: "Buka katalog ATP",
    keterangan: [record.satuanPendidikan, record.lokasi].filter(Boolean).join(" · ")
  }));
  const manualDocs = (Array.isArray(config.dokumen) ? config.dokumen : []).filter(item => item && item.judul && item.file && item.kategori);
  const docs = atpDocs.concat(manualDocs).map(item => ({ ...item, kelasList: classList(item.kelas) }));

  const categories = Array.isArray(config.kategori) ? config.kategori : [];
  const known = new Set(categories.map(item => item.id));
  // Dokumen dengan kategori yang belum terdaftar tetap tampil, di bawah "Dokumen lainnya".
  docs.forEach(item => { if (!known.has(item.kategori)) item.kategori = "lainnya"; });

  const subjects = Array.from(new Set(docs.map(item => item.mapel).filter(Boolean))).sort((a, b) => a.localeCompare(b, "id"));
  subject.innerHTML = '<option value="">Semua mata pelajaran</option>' + subjects.map(name => `<option value="${escapeHTML(name)}">${escapeHTML(name)}</option>`).join("");

  let activeCategory = "";

  function matchesFilters(item, includeCategory) {
    const q = normalize(search.value.trim());
    if (includeCategory && activeCategory && item.kategori !== activeCategory) return false;
    if (grade.value && !item.kelasList.includes(grade.value)) return false;
    if (subject.value && item.mapel !== subject.value) return false;
    if (q && !normalize([item.judul, item.mapel, item.keterangan, item.tahun, item.semester, item.kelas, item.format].join(" ")).includes(q)) return false;
    return true;
  }

  function formatDate(value) {
    const match = String(value || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match) return "";
    const months = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
    return `${Number(match[3])} ${months[Number(match[2]) - 1] || ""} ${match[1]}`;
  }

  function cardHTML(item) {
    const meta = [
      item.mapel ? `<span>${escapeHTML(item.mapel)}</span>` : "",
      item.kelas ? `<span>Kelas ${escapeHTML(item.kelas)}</span>` : "",
      item.semester ? `<span>${escapeHTML(item.semester)}</span>` : "",
      item.tahun ? `<span>${escapeHTML(item.tahun)}</span>` : "",
      `<span class="rg-arsip-format">${escapeHTML(String(item.format || "berkas").toUpperCase())}</span>`
    ].join("");
    const updated = formatDate(item.diperbarui);
    const note = [item.keterangan, updated ? `Diperbarui ${updated}.` : ""].filter(Boolean).join(" ");
    return `<article class="rg-arsip-card"><h4>${escapeHTML(item.judul)}</h4><div class="rg-arsip-meta">${meta}</div>${note ? `<p>${escapeHTML(note)}</p>` : ""}<div class="rg-arsip-actions"><a class="rg-arsip-download" href="${escapeHTML(item.file)}" download>Unduh <b>↓</b></a>${item.tautan ? `<a class="rg-arsip-open" href="${escapeHTML(item.tautan)}">${escapeHTML(item.tautanLabel || "Buka")} →</a>` : ""}</div></article>`;
  }

  function renderTabs() {
    const base = docs.filter(item => matchesFilters(item, false));
    const total = base.length;
    const tab = (id, label, number) => `<button type="button" class="rg-arsip-tab" data-cat="${escapeHTML(id)}" aria-pressed="${activeCategory === id}">${escapeHTML(label)} <b>${number}</b></button>`;
    tabs.innerHTML = tab("", "Semua", total) + categories.map(cat => tab(cat.id, cat.nama, base.filter(item => item.kategori === cat.id).length)).join("");
  }

  function render() {
    renderTabs();
    const filtering = Boolean(search.value.trim() || grade.value || subject.value);
    const shown = docs.filter(item => matchesFilters(item, true));
    count.textContent = `${shown.length} dokumen ditampilkan dari ${docs.length} dokumen.`;

    const visibleCategories = categories.filter(cat => !activeCategory || cat.id === activeCategory);
    const parts = visibleCategories.map(cat => {
      const items = shown.filter(item => item.kategori === cat.id);
      // Saat ada filter, kategori kosong disembunyikan; tanpa filter ditampilkan agar jelas apa yang akan tersedia.
      if (!items.length && filtering) return "";
      const body = items.length
        ? `<div class="rg-arsip-grid">${items.map(cardHTML).join("")}</div>`
        : `<div class="rg-arsip-empty">Belum ada berkas ${escapeHTML(cat.nama)} yang diterbitkan. Dokumen akan muncul di sini setelah pengelola menambahkannya.</div>`;
      return `<section class="rg-arsip-group" aria-labelledby="arsip-${escapeHTML(cat.id)}"><div class="rg-arsip-group-head"><div><h3 id="arsip-${escapeHTML(cat.id)}"><span>${escapeHTML(cat.ikon || "▤")}</span>${escapeHTML(cat.nama)}</h3><p>${escapeHTML(cat.deskripsi || "")}</p></div><span class="rg-muted">${items.length} dokumen</span></div>${body}</section>`;
    }).filter(Boolean);

    root.innerHTML = parts.length
      ? parts.join("")
      : '<div class="rg-empty-state"><div class="rg-empty-icon">⌕</div><h3>Dokumen tidak ditemukan</h3><p>Ubah kata kunci atau filter kelas dan mata pelajaran.</p></div>';
  }

  stats.innerHTML = [
    [docs.length, "Dokumen diterbitkan"],
    [new Set(docs.map(item => item.kategori)).size, "Kategori terisi"],
    [subjects.length || 0, "Mata pelajaran"],
    ["VII–IX", "Cakupan kelas"]
  ].map(([value, label]) => `<div class="rg-atp-stat"><strong>${escapeHTML(value)}</strong><span>${escapeHTML(label)}</span></div>`).join("");

  tabs.addEventListener("click", event => {
    const button = event.target.closest("[data-cat]");
    if (!button) return;
    activeCategory = button.dataset.cat;
    render();
  });
  [search, grade, subject].forEach(control => control.addEventListener(control === search ? "input" : "change", render));
  render();
})();
