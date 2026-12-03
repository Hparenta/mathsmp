(() => {
  "use strict";
  const record = Array.isArray(window.daftarATP) ? window.daftarATP[0] : null;
  const list = document.getElementById("atpList");
  const count = document.getElementById("atpCount");
  const search = document.getElementById("atpSearch");
  const grade = document.getElementById("atpClass");
  const semester = document.getElementById("atpSemester");
  const docCard = document.getElementById("atpDocumentCard");
  const stats = document.getElementById("atpStats");
  const recap = document.getElementById("atpRekap");
  if (!record || !list) {
    if (list) list.innerHTML = '<div class="rg-empty-state"><h3>Data ATP belum tersedia</h3><p>Tambahkan data ATP pada atp-data.js.</p></div>';
    return;
  }
  const topics = Array.isArray(record.pokokBahasan) ? record.pokokBahasan : [];
  const escapeHTML = value => String(value ?? "").replace(/[&<>\"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]));
  const semName = n => Number(n) === 1 ? "Ganjil" : "Genap";
  const lower = value => String(value ?? "").toLocaleLowerCase("id-ID");

  docCard.innerHTML = `<div class="rg-atp-document-main"><div class="rg-atp-document-icon">▤</div><div><span class="rg-kicker">ATP UTAMA${record.versi ? ` · ${escapeHTML(record.versi.toUpperCase())}` : ""}</span><h2>${escapeHTML(record.judul)}</h2><p>${escapeHTML(record.satuanPendidikan)} · ${escapeHTML(record.lokasi)}</p><div class="rg-atp-document-meta"><span>Fase ${escapeHTML(record.fase)}</span><span>Kelas VII–IX</span><span>TP ${escapeHTML(record.tahunAjaran)}</span></div></div></div><a class="rg-download-link rg-atp-xlsx-link" href="${escapeHTML(record.file)}" download>Unduh workbook ATP dan IKTP (.xlsx) <b>↓</b></a>`;

  stats.innerHTML = [
    [record.jumlahPokokBahasan || 0, "Pokok bahasan"],
    [record.jumlahTP || record.jumlahSubPokokBahasan || 0, "Tujuan pembelajaran (TP)"],
    [record.totalJPTatapMuka || "—", "JP tatap muka seluruh TP"],
    ["VII–IX", "Cakupan kelas"]
  ].map(([value, label]) => `<div class="rg-atp-stat"><strong>${escapeHTML(value)}</strong><span>${escapeHTML(label)}</span></div>`).join("");

  const tpText = tp => [tp.kode, tp.materi, tp.tp, (tp.iktp || []).join(" "), tp.dimensi].join(" ");

  function topicMatches(topic, query) {
    const subs = topic.subPokokBahasan || [];
    if (!query) return { matched: true, subtopics: subs };
    const mainText = lower([topic.materi, topic.tujuanUnit, topic.kelas, topic.no, topic.kode].join(" "));
    if (mainText.includes(query)) return { matched: true, subtopics: subs };
    const hit = subs.filter(sub => lower(tpText(sub)).includes(query));
    return { matched: hit.length > 0, subtopics: hit };
  }

  function kktpTable(tp) {
    const rows = (tp.kktp || []).map(row => `<tr><th scope="row">${escapeHTML(row.kriteria)}</th><td>${escapeHTML(row.skor1)}</td><td>${escapeHTML(row.skor2)}</td><td>${escapeHTML(row.skor3)}</td><td>${escapeHTML(row.skor4)}</td></tr>`).join("");
    if (!rows) return "";
    return `<details class="rg-atp-kktp"><summary>KKTP (rubrik skor 1–4)</summary><div class="rg-atp-scroll"><table><thead><tr><th>Kriteria</th><th>1 · Belum Berkembang</th><th>2 · Layak</th><th>3 · Cakap (tuntas)</th><th>4 · Mahir</th></tr></thead><tbody>${rows}</tbody></table></div></details>`;
  }

  function subtopicHTML(sub) {
    const iktp = (sub.iktp || []).map(item => `<li>${escapeHTML(item)}</li>`).join("");
    return `<article class="rg-atp-subtopic"><div class="rg-atp-subtopic-head"><strong><em class="rg-atp-code">${escapeHTML(sub.kode)}</em> ${escapeHTML(sub.materi)}</strong><span>${escapeHTML(sub.jpTPK ?? "—")} JP</span></div><div class="rg-atp-label">Tujuan Pembelajaran (TP)</div><p>${escapeHTML(sub.tp)}</p>${iktp ? `<div class="rg-atp-label">IKTP</div><ol class="rg-atp-iktp">${iktp}</ol>` : ""}${sub.teknikAsesmen ? `<div class="rg-atp-label">Teknik &amp; bentuk asesmen</div><p class="rg-atp-pre">${escapeHTML(sub.teknikAsesmen)}</p>` : ""}${kktpTable(sub)}<div class="rg-atp-subtopic-foot"><span>Dimensi: ${escapeHTML(sub.dimensi || "—")}</span></div></article>`;
  }

  function experienceHTML(topic) {
    const p = topic.pengalamanBelajar;
    if (!p) return "";
    const item = (label, value) => value ? `<div><b>${label}</b><p>${escapeHTML(value)}</p></div>` : "";
    return `<details class="rg-atp-kktp rg-atp-exp"><summary>Pengalaman belajar &amp; rencana asesmen (Pembelajaran Mendalam)</summary><div class="rg-atp-exp-grid">${item("Memahami", p.memahami)}${item("Mengaplikasi", p.mengaplikasi)}${item("Merefleksi", p.merefleksi)}${item("Asesmen awal (diagnostik)", p.asesmenAwal)}${item("Asesmen proses (AfL)", p.asesmenProses)}${item("Asesmen akhir (AoL) &amp; tugas refleksi (AaL)", p.asesmenAkhir)}${item("Pertanyaan refleksi", p.pertanyaanRefleksi)}</div></details>`;
  }

  function renderTopics() {
    const q = lower(search.value.trim());
    const selectedGrade = grade.value;
    const selectedSemester = semester.value;
    const filtered = topics.map(topic => ({ topic, match: topicMatches(topic, q) })).filter(({ topic, match }) =>
      match.matched && (!selectedGrade || topic.kelas === selectedGrade) && (!selectedSemester || String(topic.semester) === selectedSemester)
    );
    const shownTP = filtered.reduce((sum, item) => sum + item.match.subtopics.length, 0);
    count.textContent = `${filtered.length} pokok bahasan/proyek dan ${shownTP} TP ditampilkan dari ${topics.length} pokok bahasan/proyek.`;
    if (!filtered.length) {
      list.innerHTML = '<div class="rg-empty-state"><div class="rg-empty-icon">⌕</div><h3>Materi tidak ditemukan</h3><p>Ubah kata kunci atau filter kelas dan semester.</p></div>';
      return;
    }
    const groups = new Map();
    filtered.forEach(item => {
      const key = `${item.topic.kelas}|${item.topic.semester}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(item);
    });
    list.innerHTML = Array.from(groups.entries()).map(([key, items]) => {
      const [klass, sem] = key.split("|");
      return `<section class="rg-atp-semester-group"><div class="rg-atp-group-heading"><h3>${escapeHTML(`Kelas ${klass} · Semester ${semName(sem)}`)}</h3><span>${items.length} pokok bahasan/proyek</span></div><div class="rg-atp-topic-stack">${items.map(({ topic, match }) => {
        const uh = topic.uh && topic.uh.jp ? `<p class="rg-atp-uh">Sumatif Lingkup Materi (UH): ${escapeHTML(topic.uh.jp)} JP</p>` : "";
        const mark = topic.isProyek ? "★" : topic.no;
        return `<details class="rg-atp-topic" ${q ? "open" : ""}><summary><span class="rg-atp-topic-no">${escapeHTML(mark)}</span><span class="rg-atp-topic-title"><strong>${escapeHTML(topic.materi)}</strong><small>${escapeHTML(topic.jpTotal ?? "—")} JP · ${match.subtopics.length} TP</small></span><span class="rg-atp-topic-toggle">⌄</span></summary><div class="rg-atp-topic-content"><div class="rg-atp-tp"><span>Tujuan Unit/Bab</span><p>${escapeHTML(topic.tujuanUnit)}</p></div><div class="rg-atp-subtopic-list">${match.subtopics.map(subtopicHTML).join("")}</div>${uh}${experienceHTML(topic)}</div></details>`;
      }).join("")}</div></section>`;
    }).join("");
  }

  function renderRecap() {
    const rows = Array.isArray(record.rekapSemester) ? record.rekapSemester : [];
    const reserves = rows.filter(row => row.jenis === "cadangan");
    recap.innerHTML = rows.filter(row => row.jenis === "total").map(row => {
      const reserve = reserves.find(item => item.kelas === row.kelas && item.semester === row.semester);
      const detail = `${row.jpTP ?? "—"} JP TP + ${row.jpUH ?? "—"} JP UH${reserve ? ` · Cadangan ${reserve.totalJP} JP` : ""}`;
      return `<article class="rg-atp-recap-card"><span>Kelas ${escapeHTML(row.kelas)} · ${escapeHTML(semName(row.semester))}</span><strong>${escapeHTML(row.totalJP)} <small>JP</small></strong><p>${escapeHTML(detail)}</p></article>`;
    }).join("");
  }

  [search, grade, semester].forEach(control => control.addEventListener(control === search ? "input" : "change", renderTopics));
  renderTopics();
  renderRecap();
})();
