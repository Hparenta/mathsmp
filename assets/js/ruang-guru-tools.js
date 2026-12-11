(() => {
  "use strict";
  const type = document.body.dataset.generator;
  const form = document.getElementById("generatorForm");
  const preview = document.getElementById("documentPreview");
  const wordButton = document.getElementById("downloadWord");
  const printButton = document.getElementById("printPdf");
  const copyButton = document.getElementById("copyText");
  const aiGenerateButton = document.getElementById("aiGenerate");
  const aiReviseButton = document.getElementById("aiRevise");
  const aiRevisionPrompt = document.getElementById("aiRevisionPrompt");
  const toast = document.getElementById("toast");
  if (!form || !preview || !["soal", "modul", "lkpd", "iktp"].includes(type)) return;

  // Isi AI hanya hidup di memori halaman; dokumen tidak otomatis diterbitkan ke bank soal.
  let aiContent = null;

  const atpSelect = document.getElementById("atpReference");
  // Data TP terpilih dari ATP (IKTP, KKTP, asesmen) untuk konteks AI.
  let atpSelection = null;
  const atpRecords = Array.isArray(window.daftarATP) ? window.daftarATP : [];
  const get = id => {
    const node = document.getElementById(id);
    if (!node) return "";
    if (node.type === "checkbox") return node.checked;
    return String(node.value || "").trim();
  };
  const esc = value => String(value ?? "").replace(/[&<>\"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]));
  const fallback = value => value ? esc(value) : '<span class="rg-output-empty">[Belum diisi — klik untuk melengkapi]</span>';
  const paragraphs = value => {
    if (!value) return '<p class="rg-output-empty">[Belum diisi — klik untuk melengkapi]</p>';
    return String(value).split(/\n+/).map(line => line.trim()).filter(Boolean).map(line => `<p>${esc(line)}</p>`).join("");
  };
  const metaTable = rows => `<table class="rg-doc-meta"><tbody>${rows.map(([label, value]) => `<tr><td style="width:155px"><strong>${esc(label)}</strong></td><td>: ${fallback(value)}</td></tr>`).join("")}</tbody></table>`;
  const section = (title, content) => `<section class="rg-doc-section"><h2>${esc(title)}</h2>${content || '<p class="rg-output-empty">[Lengkapi bagian ini]</p>'}</section>`;
  const safeFileName = value => (String(value || "MathSMP-Dokumen").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9_-]+/gi, "-").replace(/^-+|-+$/g, "").slice(0, 65) || "MathSMP-Dokumen");

  /* ---------- Pembantu tampilan dokumen ---------- */
  const MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
  const longDate = value => {
    const match = String(value || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match) return String(value || "");
    return `${Number(match[3])} ${MONTHS[Number(match[2]) - 1] || ""} ${match[1]}`;
  };
  const lines = value => String(value || "").split(/\n+/).map(line => line.trim()).filter(Boolean);
  const stripBullet = line => line.replace(/^(?:[-•*–]|\d+[.)])\s+/, "");
  const emptyNote = '<p class="rg-output-empty">[Belum diisi — klik untuk melengkapi]</p>';
  const brLines = value => lines(value).map(esc).join("<br>");

  // Satu baris menjadi paragraf; beberapa baris menjadi daftar butir.
  const cellList = value => {
    const rows = lines(value).map(stripBullet);
    if (!rows.length) return emptyNote;
    if (rows.length === 1) return `<p>${esc(rows[0])}</p>`;
    return `<ul class="rg-mod-list">${rows.map(row => `<li>${esc(row)}</li>`).join("")}</ul>`;
  };

  const kvTable = (rows, head) => `<table class="rg-mod-table rg-mod-kv">${head ? `<thead><tr><th>${esc(head[0])}</th><th>${esc(head[1])}</th></tr></thead>` : ""}<tbody>${rows.map(([label, html]) => `<tr><th scope="row">${esc(label)}</th><td>${html}</td></tr>`).join("")}</tbody></table>`;
  const modSection = (title, content) => `<section class="rg-doc-section rg-mod-section"><h2>${esc(title)}</h2>${content}</section>`;

  // Memecah uraian kegiatan menjadi bagian 'Guru:', 'Murid:', dan 'Bukti belajar:' agar mudah dibaca.
  const SEGMENT_MARK = /(?:^|\s)(Guru|Murid|Bukti belajar):\s*/g;
  function segmentHtml(text) {
    const marks = [...text.matchAll(SEGMENT_MARK)];
    if (!marks.length) return esc(text);
    const parts = [];
    const lead = text.slice(0, marks[0].index).trim();
    if (lead) parts.push(`<div class="rg-mod-seg">${esc(lead)}</div>`);
    marks.forEach((mark, i) => {
      const start = mark.index + mark[0].length;
      const end = i + 1 < marks.length ? marks[i + 1].index : text.length;
      parts.push(`<div class="rg-mod-seg"><strong>${esc(mark[1])}:</strong> ${esc(text.slice(start, end).trim())}</div>`);
    });
    return parts.join("");
  }

  function activityTable(label, value) {
    const rows = lines(value).map(line => {
      const bar = line.indexOf("|");
      const hasTime = bar > 0 && bar <= 30;
      const time = hasTime ? line.slice(0, bar).trim() : "";
      let text = hasTime ? line.slice(bar + 1).trim() : line;
      const chip = text.match(/^\[([^\]]{2,80})\]\s*/);
      if (chip) text = text.slice(chip[0].length);
      return { time, chip: chip ? chip[1] : "", text };
    });
    const parsed = rows.map(row => row.time.match(/^(\d+)\s*(?:menit|mnt)?$/i));
    const minutes = rows.length && parsed.every(Boolean) ? parsed.reduce((sum, match) => sum + Number.parseInt(match[1], 10), 0) : null;
    const body = rows.length
      ? rows.map(row => `<tr><td class="rg-mod-time">${row.time ? esc(row.time) : "—"}</td><td>${row.chip ? `<div class="rg-mod-seg"><span class="rg-mod-chip">${esc(row.chip)}</span></div>` : ""}${segmentHtml(row.text)}</td></tr>`).join("")
      : `<tr><td class="rg-mod-time">—</td><td><span class="rg-output-empty">[Belum diisi — klik untuk melengkapi]</span></td></tr>`;
    const total = minutes === null ? "" : `<tr class="rg-mod-total"><td>Jumlah</td><td>${minutes} menit</td></tr>`;
    return {
      minutes,
      html: `<h3 class="rg-mod-h3">${esc(label)}</h3><table class="rg-mod-table rg-mod-steps"><thead><tr><th class="rg-mod-time">Waktu</th><th>Kegiatan Pembelajaran (guru dan murid)</th></tr></thead><tbody>${body}${total}</tbody></table>`
    };
  }

  function rubricTable(value) {
    const head = ["Kriteria", "Baru Berkembang", "Layak", "Cakap", "Mahir"];
    const body = lines(value)
      .map(line => line.split("|").map(cell => cell.trim()))
      .filter(cells => !/^kriteria$/i.test(cells[0] || ""))
      .map(cells => head.map((_, index) => cells[index] || ""));
    if (!body.length) body.push(head.map(() => ""));
    const cell = (text, index) => (index === 0
      ? `<th scope="row">${text ? esc(text) : "&nbsp;"}</th>`
      : `<td>${text ? esc(text) : "&nbsp;"}</td>`);
    return `<div class="rg-mod-scroll"><table class="rg-mod-table rg-mod-rubric"><thead><tr>${head.map(item => `<th>${esc(item)}</th>`).join("")}</tr></thead><tbody>${body.map(cells => `<tr>${cells.map(cell).join("")}</tr>`).join("")}</tbody></table></div>`;
  }

  function dimensionTable(plan) {
    const planned = lines(plan !== undefined ? plan : get("dimensionPlan")).map(line => {
      const bar = line.indexOf("|");
      return bar > 0 ? [line.slice(0, bar).trim(), line.slice(bar + 1).trim()] : [stripBullet(line), ""];
    });
    const chosen = get("dimensions").split(/[,;\n]+/).map(item => item.trim()).filter(Boolean).map(item => [item, ""]);
    const rows = planned.length ? planned : chosen;
    if (!rows.length) return kvTable([["Dimensi Profil Lulusan", emptyNote]]);
    return kvTable(rows.map(([name, detail]) => [name, detail ? `<p>${esc(detail)}</p>` : '<p class="rg-output-empty">[Jelaskan wujud penguatan yang teramati]</p>']), ["Dimensi Profil Lulusan", "Wujud penguatan yang teramati"]);
  }

  function signatureBlock() {
    const blank = "……………………………";
    const school = get("school");
    const placeDate = `${get("signPlace") || "………………"}, ${longDate(get("signDate")) || "………………"}`;
    const column = (top, role, name, nip) => `<td class="rg-sign-col"><p>${esc(top)}</p><p><strong>${esc(role)}</strong></p><p class="rg-sign-space">&nbsp;<br>&nbsp;<br>&nbsp;</p><p class="rg-sign-name">${esc(name || blank)}</p><p>NIP. ${esc(nip || "……………………")}</p></td>`;
    return `<table class="rg-sign"><tbody><tr>${column("Mengetahui,", `Kepala ${school || "Sekolah"}`, get("principalName"), get("principalNip"))}${column(placeDate, `Guru ${get("subject") || "Mata Pelajaran"}`, get("teacher"), get("teacherNip"))}</tr></tbody></table>`;
  }

  function buildQuestionDocument() {
    const count = Math.max(1, Math.min(40, Number.parseInt(get("questionCount"), 10) || 10));
    const typeLabel = {pg: "Pilihan Ganda", isian: "Isian Singkat", uraian: "Uraian", campuran: "Campuran"}[get("questionType")] || "Pilihan Ganda";
    const kind = get("assessmentKind") || "formatif";
    const kindLabel = {formatif: "Asesmen Formatif", sumatif_lingkup: "Asesmen Sumatif Lingkup Materi", sumatif_semester: "Asesmen Sumatif Akhir Semester"}[kind] || "Asesmen Formatif";
    const kindNote = kind === "formatif"
      ? "Hasil asesmen formatif dipakai untuk umpan balik dan perbaikan pembelajaran; tidak dipakai langsung sebagai nilai rapor."
      : "Hasil asesmen sumatif dibandingkan dengan kriteria ketercapaian tujuan pembelajaran yang ditetapkan guru.";
    const questionBlock = (number, kindOfQuestion) => {
      if (kindOfQuestion === "pg") return `<div class="rg-doc-question"><p><strong>${number}.</strong> [Tuliskan pernyataan atau soal di sini]</p><ol class="rg-doc-options" type="A"><li>[Pilihan A]</li><li>[Pilihan B]</li><li>[Pilihan C]</li><li>[Pilihan D]</li></ol></div>`;
      if (kindOfQuestion === "isian") return `<div class="rg-doc-question"><p><strong>${number}.</strong> [Tuliskan soal isian singkat di sini]</p><p>Jawaban: ........................................................................................................</p></div>`;
      return `<div class="rg-doc-question"><p><strong>${number}.</strong> [Tuliskan soal uraian di sini]</p><div class="rg-doc-answer-space"></div><div class="rg-doc-answer-space"></div></div>`;
    };
    const generatedQuestions = Array.isArray(aiContent?.questions) ? aiContent.questions : null;
    const blocks = generatedQuestions
      ? generatedQuestions.map((item, index) => {
          const itemKind = item.type || "pg";
          const itemLabel = { pg: "Pilihan Ganda", isian: "Isian Singkat", uraian: "Uraian" }[itemKind] || "Soal";
          let detail = "";
          if (itemKind === "pg") {
            detail = `<ol class="rg-doc-options" type="A">${(item.options || []).map(option => `<li>${esc(option)}</li>`).join("")}</ol>`;
          } else if (itemKind === "isian") {
            detail = '<p>Jawaban: ........................................................................................................</p>';
          } else {
            detail = '<div class="rg-doc-answer-space"></div><div class="rg-doc-answer-space"></div>';
          }
          return `<div class="rg-doc-question"><p><strong>${index + 1}.</strong> <span class="rg-doc-small">[${esc(itemLabel)}]</span> ${esc(item.question)}</p>${detail}</div>`;
        }).join("")
      : Array.from({length: count}, (_, index) => {
          let itemKind = get("questionType");
          if (itemKind === "campuran") itemKind = ["pg", "isian", "uraian"][index % 3];
          return questionBlock(index + 1, itemKind);
        }).join("");
    const school = get("school");
    const includeKey = get("includeKey");
    const formLabel = item => ({ pg: "Pilihan Ganda", isian: "Isian Singkat", uraian: "Uraian" }[item.type] || "—");
    const maxScore = generatedQuestions ? generatedQuestions.reduce((sum, item) => sum + (Number(item.score) || 0), 0) : null;

    const blueprintRows = generatedQuestions
      ? generatedQuestions.map((item, i) => `<tr><td>${i + 1}</td><td>${item.indicator ? esc(item.indicator) : "—"}</td><td>${esc(item.level || "—")}</td><td>${esc(formLabel(item))}</td><td>${esc(item.score)}</td></tr>`).join("")
      : Array.from({length: count}, (_, i) => `<tr><td>${i + 1}</td><td>[Indikator soal / TP yang diukur]</td><td>[C1–C6]</td><td>[Bentuk]</td><td>[Skor]</td></tr>`).join("");
    const keyRows = generatedQuestions
      ? generatedQuestions.map((item, i) => `<tr><td>${i + 1}</td><td>${esc(item.answer || "")}</td><td>${item.rubric ? brLines(item.rubric) : "—"}</td><td>${esc(item.score)}</td><td>${esc(item.explanation || "")}</td></tr>`).join("")
      : Array.from({length: count}, (_, i) => `<tr><td>${i + 1}</td><td>[Isi kunci]</td><td>[Pedoman penskoran]</td><td>[Skor]</td><td>[Tuliskan pembahasan]</td></tr>`).join("");
    const categoryRows = [["Baru Berkembang", "Pendampingan intensif dan pembelajaran ulang konsep dasar"], ["Layak", "Penguatan melalui latihan terbimbing"], ["Cakap", "Lanjut ke tujuan berikutnya dengan latihan penerapan"], ["Mahir", "Pengayaan dan tantangan yang lebih kompleks"]]
      .map(([name, action]) => `<tr><th scope="row">${name}</th><td>[… – …]</td><td>${action}</td></tr>`).join("");
    const keyPage = includeKey ? `<div style="page-break-before:always"></div>
<h2>PERANGKAT PENILAIAN (UNTUK GURU)</h2>
<p class="rg-doc-small">${generatedQuestions ? "Kisi-kisi, kunci, pedoman penskoran, dan pembahasan merupakan draf AI; guru wajib memeriksa kembali sebelum digunakan." : "Lengkapi kisi-kisi, kunci, pedoman penskoran, dan pembahasan setelah butir soal selesai ditinjau."}</p>
<h3 class="rg-mod-h3">1. Kisi-kisi Soal</h3>
<table class="rg-mod-table"><thead><tr><th style="width:44px">No.</th><th>Indikator soal / tujuan pembelajaran yang diukur</th><th style="width:70px">Level</th><th style="width:110px">Bentuk</th><th style="width:52px">Skor</th></tr></thead><tbody>${blueprintRows}</tbody></table>
<h3 class="rg-mod-h3">2. Kunci Jawaban, Pedoman Penskoran, dan Pembahasan</h3>
<table class="rg-mod-table"><thead><tr><th style="width:44px">No.</th><th style="width:105px">Kunci / jawaban</th><th>Pedoman penskoran</th><th style="width:52px">Skor</th><th>Pembahasan dan umpan balik</th></tr></thead><tbody>${keyRows}</tbody></table>
<h3 class="rg-mod-h3">3. Pengolahan Nilai</h3>
${kvTable([["Jenis asesmen", `<p>${esc(kindLabel)}</p>`], ["Skor maksimal", `<p>${maxScore === null ? "[Jumlahkan skor seluruh butir]" : maxScore}</p>`], ["Rumus nilai", "<p>Nilai = (skor perolehan ÷ skor maksimal) × 100</p>"], ["Kriteria ketercapaian", "<p>[Tetapkan sesuai tujuan pembelajaran dan kesepakatan satuan pendidikan]</p>"], ["Catatan", `<p>${esc(kindNote)}</p>`]])}
<table class="rg-mod-table"><thead><tr><th>Kategori capaian</th><th>Rentang nilai (ditetapkan guru)</th><th>Tindak lanjut</th></tr></thead><tbody>${categoryRows}</tbody></table>` : "";
    return `<h1>NASKAH SOAL ${esc((get("subject") || "MATA PELAJARAN").toUpperCase())}</h1><p class="rg-doc-subtitle">${fallback(school)}${school ? "<br>" : ""}Tahun Pelajaran: [Isi tahun pelajaran]</p>${metaTable([["Mata Pelajaran", get("subject") || "Mata Pelajaran"],["Jenis Asesmen", kindLabel],["Kelas / Semester", `${get("className") || "…"} / ${get("semester") || "…"}`],["Materi", get("topic")],["Dimensi Profil Lulusan", get("dimensions")],["Nama", "........................................................"],["Hari / Tanggal", "........................................................"],["Alokasi Waktu", "........................................................"]])}${section("Capaian Pembelajaran (CP)", paragraphs(get("cp")))}${section("Tujuan Pembelajaran (TP)", paragraphs(get("mainObjective")))}${section("IKTP / Tujuan yang Diukur", paragraphs(get("objective")))}${section("Petunjuk Pengerjaan", paragraphs(get("instruction")))}<h2>SOAL (${esc(typeLabel.toUpperCase())})</h2>${blocks}${keyPage}<p class="rg-doc-small" style="margin-top:24px;text-align:center">MathSMP · Dokumen disusun dan ditinjau oleh guru</p>`;
  }

  /* ---------- Modul ajar: beberapa pertemuan ---------- */
  const MEETING_MAX = 8;
  const meetingTotal = () => boundedInt(get("meetings"), 1, MEETING_MAX, 1);
  const jpPerMeetingValue = () => boundedInt(get("jpPerMeeting"), 1, 6, 2);
  const iktpList = () => lines(get("iktp")).map(stripBullet).map(line => line.replace(/^IKTP\s*\d+\s*[:.)-]\s*/i, ""));

  function updateAllocation() {
    const field = document.getElementById("allocation");
    if (!field || type !== "modul") return;
    const n = meetingTotal();
    const jp = jpPerMeetingValue();
    field.value = `${n} pertemuan × ${jp} JP (${jp * 40} menit per pertemuan; total ${n * jp} JP)`;
  }

  function renderMeetingBlocks() {
    const box = document.getElementById("meetingBlocks");
    if (!box) return;
    const n = meetingTotal();
    const minutes = jpPerMeetingValue() * 40;
    while (box.children.length > n) box.lastElementChild.remove();
    for (let i = box.children.length + 1; i <= n; i += 1) {
      const block = document.createElement("div");
      block.className = "rg-meeting";
      block.dataset.meeting = String(i);
      block.innerHTML = `<h3>Pertemuan ${i}</h3>
<div class="rg-field"><label for="meetingFocus_${i}">Fokus / judul pertemuan ${i}</label><input id="meetingFocus_${i}" placeholder="Contoh: Mengenal himpunan dan cara menyajikannya"></div>
<div class="rg-field"><label for="meetingIktp_${i}">IKTP yang dicapai pada pertemuan ${i}</label><input id="meetingIktp_${i}" placeholder="Nomor IKTP, contoh: 1, 2"></div>
<div class="rg-field"><label for="opening_${i}">Kegiatan awal (pertemuan ${i})</label><textarea id="opening_${i}" placeholder="Contoh: 10 menit | [Berkesadaran] Guru: ... Murid: ..."></textarea></div>
<div class="rg-field"><label for="core_${i}">Kegiatan inti (pertemuan ${i}) — Memahami → Mengaplikasi → Merefleksi</label><textarea id="core_${i}" placeholder="Contoh: 25 menit | [Fase 1 · Memahami · Bermakna] Guru: ... Murid: ... Bukti belajar: ..."></textarea></div>
<div class="rg-field"><label for="closing_${i}">Kegiatan penutup (pertemuan ${i})</label><textarea id="closing_${i}" placeholder="Contoh: 10 menit | [Merefleksi · Berkesadaran] Guru: ... Murid: ..."></textarea></div>`;
      box.appendChild(block);
    }
    box.querySelectorAll("h3").forEach(node => {
      const i = node.parentElement.dataset.meeting;
      node.textContent = `Pertemuan ${i} · ${minutes} menit`;
    });
  }

  function buildModuleDocument() {
    const subject = get("subject") || "Mata Pelajaran";
    const n = meetingTotal();
    const jp = jpPerMeetingValue();
    const minutes = jp * 40;
    const allocation = get("allocation") || `${n} pertemuan × ${jp} JP`;
    const iktps = iktpList();
    const idRow = (labelA, valueA, labelB, valueB) => `<tr><th scope="row">${esc(labelA)}</th><td>${fallback(valueA)}</td><th scope="row">${esc(labelB)}</th><td>${fallback(valueB)}</td></tr>`;
    const identity = `<table class="rg-mod-table rg-mod-id"><tbody>${idRow("Satuan Pendidikan", get("school"), "Mata Pelajaran", subject)}${idRow("Penyusun", get("teacher"), "Fase / Kelas", `${get("phase") || "…"} / ${get("className") || "…"}`)}${idRow("Semester", get("semester"), "Alokasi Waktu", allocation)}<tr><th scope="row">Materi</th><td colspan="3">${fallback(get("topic"))}</td></tr></tbody></table>`;

    const banner = `<table class="rg-mod-banner"><tbody><tr><td><div class="rg-mod-kicker">PEMBELAJARAN MENDALAM · BERKESADARAN · BERMAKNA · MENGGEMBIRAKAN</div><h1>MODUL AJAR</h1><p>${esc(subject)} · Fase ${esc(get("phase") || "…")} · Kelas ${esc(get("className") || "…")}</p></td></tr></tbody></table>`;

    const iktpHtml = iktps.length
      ? `<table class="rg-mod-table rg-mod-iktp"><thead><tr><th style="width:62px">No.</th><th>Indikator</th><th style="width:96px">Pertemuan</th></tr></thead><tbody>${iktps.map((text, index) => {
          const meets = [];
          for (let m = 1; m <= n; m += 1) if (parseRefs(get(`meetingIktp_${m}`), iktps.length).includes(index + 1)) meets.push(m);
          return `<tr><td class="rg-ik-c">IKTP ${index + 1}</td><td>${esc(text)}</td><td class="rg-ik-c">${meets.length ? meets.join(", ") : "—"}</td></tr>`;
        }).join("")}</tbody></table>`
      : emptyNote;

    const identification = modSection("A. Identifikasi", kvTable([["Kesiapan, minat, dan kebutuhan belajar murid", cellList(get("prior"))]], ["Komponen", "Uraian"]) + dimensionTable());
    const design = modSection("B. Desain Pembelajaran", kvTable([
      ["Capaian Pembelajaran (CP)", cellList(get("cp"))],
      ["Tujuan Pembelajaran (TP)", cellList(get("mainObjective"))],
      ["IKTP dan sebarannya pada pertemuan", iktpHtml],
      ["Jumlah Pertemuan", `<p>${n} pertemuan × ${jp} JP (${minutes} menit per pertemuan)</p>`],
      ["Pemahaman Bermakna", cellList(get("understanding"))],
      ["Pertanyaan Pemantik", cellList(get("trigger"))],
      ["Praktik Pedagogis", cellList(get("model"))],
      ["Kemitraan Pembelajaran", cellList(get("partnership"))],
      ["Lingkungan Pembelajaran", cellList(get("environment"))],
      ["Pemanfaatan Digital", cellList(get("digital"))],
      ["Sumber dan Media Belajar", cellList(get("resources"))]
    ], ["Komponen", "Uraian"]));

    const meetingHtml = Array.from({ length: n }, (_, index) => {
      const i = index + 1;
      const opening = activityTable("Kegiatan Awal", get(`opening_${i}`));
      const core = activityTable("Kegiatan Inti", get(`core_${i}`));
      const closing = activityTable("Kegiatan Penutup", get(`closing_${i}`));
      const parts = [opening.minutes, core.minutes, closing.minutes];
      const total = parts.every(value => value !== null) ? parts.reduce((sum, value) => sum + value, 0) : null;
      const match = total === null ? "" : (total === minutes ? " Sesuai dengan durasi pertemuan." : ` Perhatian: durasi pertemuan ${minutes} menit; sesuaikan waktu kegiatan.`);
      const timeNote = total === null ? "" : `<p class="rg-doc-small">Jumlah waktu pertemuan ${i}: <strong>${total} menit</strong>.${match}</p>`;
      const refs = parseRefs(get(`meetingIktp_${i}`), iktps.length || 99);
      const focus = get(`meetingFocus_${i}`);
      const iktpNote = refs.length ? `<p class="rg-doc-small">IKTP yang dicapai: ${refs.map(number => `<strong>IKTP ${number}</strong>${iktps[number - 1] ? ` (${esc(iktps[number - 1])})` : ""}`).join("; ")}</p>` : `<p class="rg-doc-small">IKTP yang dicapai: <span class="rg-output-empty">[Isi nomor IKTP]</span></p>`;
      return `<h3 class="rg-mod-h3 rg-mod-meeting">Pertemuan ${i}${focus ? ` — ${esc(focus)}` : ""} <small>(${jp} JP · ${minutes} menit)</small></h3>${iktpNote}${opening.html}${core.html}${closing.html}${timeNote}`;
    }).join("");
    const experience = modSection("C. Pengalaman Belajar (Langkah-Langkah Pembelajaran)", `<p class="rg-doc-small">Urutan pengalaman belajar: <strong>Memahami → Mengaplikasi → Merefleksi</strong>. Prinsip yang diwujudkan: <strong>Berkesadaran</strong>, <strong>Bermakna</strong>, <strong>Menggembirakan</strong>.</p>${meetingHtml}`);
    const assessment = modSection("D. Asesmen", `${kvTable([
      ["Asesmen Awal (di awal pembelajaran)", cellList(get("assessmentInitial"))],
      ["Asesmen Formatif (selama proses)", cellList(get("assessmentFormative"))],
      ["Asesmen Sumatif", cellList(get("assessmentSummative"))]
    ], ["Jenis asesmen", "Teknik, instrumen, dan kriteria ketercapaian"])}<h3 class="rg-mod-h3">Rubrik Penilaian (KKTP)</h3>${rubricTable(get("rubric"))}<p class="rg-doc-small">Skor 3 (Cakap) merupakan batas tuntas minimal; skor 4 (Mahir) menjadi dasar pengayaan. Asesmen formatif digunakan untuk umpan balik dan tidak dipakai langsung sebagai nilai rapor.</p>`);
    const support = modSection("E. Diferensiasi, Remedial, dan Pengayaan", kvTable([["Dukungan belajar", cellList(get("differentiation"))]]));
    const reflection = modSection("F. Refleksi", kvTable([["Refleksi guru dan murid", cellList(get("reflection"))]]));

    return `${banner}${identity}${identification}${design}${experience}${assessment}${support}${reflection}${signatureBlock()}<p class="rg-doc-small rg-mod-foot">Catatan: gunakan CP resmi sesuai mata pelajaran dan fase. Draf ini perlu ditinjau guru sebelum digunakan di kelas.</p>`;
  }

  /* ---------- Ilustrasi SVG: sanitasi ketat ---------- */
  const SVG_TAGS = new Set(["svg", "g", "rect", "circle", "ellipse", "line", "polyline", "polygon", "path", "text", "tspan", "defs", "lineargradient", "stop", "title", "desc"]);
  const SVG_ATTRS = new Set(["viewbox", "xmlns", "x", "y", "x1", "y1", "x2", "y2", "cx", "cy", "r", "rx", "ry", "width", "height", "d", "points", "fill", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin", "stroke-dasharray", "opacity", "fill-opacity", "stroke-opacity", "transform", "text-anchor", "dominant-baseline", "font-size", "font-weight", "font-family", "font-style", "id", "offset", "stop-color", "stop-opacity", "gradientunits", "x1", "dx", "dy", "letter-spacing"]);
  function sanitizeSvg(markup) {
    try {
      const doc = new DOMParser().parseFromString(String(markup || "").trim(), "image/svg+xml");
      const root = doc.documentElement;
      if (!root || root.nodeName.toLowerCase() !== "svg" || doc.querySelector("parsererror")) return "";
      const walk = node => {
        Array.from(node.children).forEach(child => {
          if (!SVG_TAGS.has(child.localName.toLowerCase())) { child.remove(); return; }
          Array.from(child.attributes).forEach(attr => {
            const name = attr.name.toLowerCase();
            if (!SVG_ATTRS.has(name) || /url\s*\(\s*(?!#)|javascript:|data:|https?:|@import/i.test(attr.value)) child.removeAttribute(attr.name);
          });
          walk(child);
        });
      };
      walk(root);
      Array.from(root.attributes).forEach(attr => { if (!SVG_ATTRS.has(attr.name.toLowerCase())) root.removeAttribute(attr.name); });
      root.setAttribute("xmlns", "http://www.w3.org/2000/svg");
      if (!root.getAttribute("viewBox")) root.setAttribute("viewBox", "0 0 400 240");
      root.removeAttribute("width");
      root.removeAttribute("height");
      root.setAttribute("role", "img");
      const out = new XMLSerializer().serializeToString(root);
      return out.length > 12000 ? "" : out;
    } catch (error) {
      return "";
    }
  }

  function figureBlock(item, index) {
    return `<figure class="rg-figure"><div class="rg-figure-art">${item.svg}</div><figcaption>${esc(item.caption || `Gambar ${index + 1}`)}</figcaption></figure>`;
  }

  function lkpdTaskLabel(text) {
    const chip = String(text || "").match(/^\[([^\]]{2,60})\]\s*/);
    return chip ? { chip: chip[1], text: text.slice(chip[0].length) } : { chip: "", text };
  }

  function buildLKPDDocument() {
    const ai = aiContent && typeof aiContent === "object" ? aiContent : null;
    const taskCount = Math.max(1, Math.min(20, Number.parseInt(get("taskCount"), 10) || 5));
    const taskType = get("taskType") || "Jawaban singkat";
    const subject = get("subject") || "Mata Pelajaran";
    const taskHeight = { "Jawaban singkat": 54, "Uraian / penjelasan": 110, "Tabel pengamatan": 130, Campuran: 90 }[taskType] || 80;
    const tasks = ai && Array.isArray(ai.tasks) ? ai.tasks : Array.from({length: taskCount}, (_, i) => `[Tuliskan pertanyaan atau tugas ${i + 1}]`);
    const taskRows = tasks.map((task, i) => {
      const item = lkpdTaskLabel(task);
      return `<tr><td class="rg-lk-no">${i + 1}</td><td>${item.chip ? `<span class="rg-mod-chip">${esc(item.chip)}</span> ` : ""}${esc(item.text)}</td><td class="rg-lk-answer" style="height:${taskHeight}px">&nbsp;</td></tr>`;
    }).join("");

    const goals = lines(ai?.studentGoal || get("objective")).map(stripBullet);
    const goalBox = `<div class="rg-lk-goal"><strong>🎯 Tujuanku hari ini</strong>${goals.length ? `<ul>${goals.map(item => `<li>${esc(item)}</li>`).join("")}</ul>` : emptyNote}</div>`;
    const title = ai?.title || get("topic") || "Lembar Kerja Murid";
    const banner = `<table class="rg-mod-banner rg-lk-banner"><tbody><tr><td><div class="rg-mod-kicker">LKPD · PEMBELAJARAN MENDALAM · MEMAHAMI → MENGAPLIKASI → MEREFLEKSI</div><h1>${esc(title)}</h1><p>${esc(subject)} · Kelas ${esc(get("className") || "…")} · Semester ${esc(get("semester") || "…")}</p></td></tr></tbody></table>`;
    const idRow = (a, b, c, d) => `<tr><th scope="row">${a}</th><td>${b}</td><th scope="row">${c}</th><td>${d}</td></tr>`;
    const dots = "…………………………………";
    const identity = `<table class="rg-mod-table rg-mod-id"><tbody>${idRow("Nama / Kelompok", dots, "Kelas", esc(get("className") || dots))}${idRow("Hari / Tanggal", dots, "Alokasi Waktu", fallback(get("allocation")))}${idRow("Materi", fallback(get("topic")), "Bentuk Kerja", fallback(get("grouping")))}</tbody></table>`;

    const figures = ai && Array.isArray(ai.illustrations) ? ai.illustrations.filter(item => item && item.svg) : [];
    const figureHtml = figures.map(figureBlock).join("");
    const stimulus = `${cellList(ai?.stimulus || get("stimulus"))}${figureHtml}`;

    const stepRows = lines(get("activity")).map((line, i) => {
      const chip = line.match(/^\[([^\]]{2,80})\]\s*/);
      const text = stripBullet(chip ? line.slice(chip[0].length) : line);
      return `<tr><td class="rg-lk-no">${i + 1}</td><td>${chip ? `<span class="rg-mod-chip">${esc(chip[1])}</span> ` : ""}${esc(text)}</td></tr>`;
    }).join("");
    const steps = stepRows ? `<table class="rg-mod-table rg-mod-steps"><thead><tr><th class="rg-lk-no">No.</th><th>Langkah kegiatan</th></tr></thead><tbody>${stepRows}</tbody></table>` : emptyNote;

    const assessLines = lines(ai?.selfAssessment || "Aku memahami tujuan belajar hari ini\nAku dapat menjelaskan hasil kerjaku kepada teman\nAku ikut berperan dalam kerja kelompok").map(stripBullet);
    const selfTable = `<table class="rg-mod-table rg-lk-self"><thead><tr><th>Pernyataan penilaian diri</th><th class="rg-lk-tick">Belum</th><th class="rg-lk-tick">Mulai</th><th class="rg-lk-tick">Sudah</th></tr></thead><tbody>${assessLines.map(item => `<tr><td>${esc(item)}</td><td class="rg-lk-tick">☐</td><td class="rg-lk-tick">☐</td><td class="rg-lk-tick">☐</td></tr>`).join("")}</tbody></table>`;

    const challenge = ai?.challenge && ai.challenge.trim() ? modSection("Tantangan Pengayaan ⭐", `<div class="rg-lk-challenge">${cellList(ai.challenge)}<div class="rg-doc-answer-space"></div></div>`) : "";
    const reflectRows = lines(get("reflection")).map(stripBullet);
    const reflection = `<ol class="rg-lk-reflect">${(reflectRows.length ? reflectRows : ["Apa yang paling kupahami hari ini?", "Bagian mana yang masih membingungkan?"]).map(item => `<li>${esc(item)}<div class="rg-doc-answer-space"></div></li>`).join("")}</ol>`;

    const link = ai?.moduleLink ? `<p class="rg-doc-small">Keterkaitan dengan modul ajar: ${esc(ai.moduleLink)}</p>` : "";
    const teacherKey = ai && (ai.answerKey || ai.rubric) ? `<div style="page-break-before:always"></div><h2>CATATAN UNTUK GURU</h2><p class="rg-doc-small">Halaman ini tidak dibagikan kepada murid. Periksa kembali kunci dan rubrik sebelum digunakan.</p>
<h3 class="rg-mod-h3">Kunci / Pedoman Jawaban</h3>${kvTable(lines(ai.answerKey).map((line, i) => { const m = line.match(/^(\d+)[.)]\s*(.*)$/); return [`Tugas ${m ? m[1] : i + 1}`, `<p>${esc(m ? m[2] : line)}</p>`]; }).concat(lines(ai.answerKey).length ? [] : [["Kunci", emptyNote]]), ["Nomor", "Jawaban yang diharapkan"])}
<h3 class="rg-mod-h3">Rubrik Asesmen Formatif</h3>${rubricTable(ai.rubric)}<p class="rg-doc-small">LKPD merupakan asesmen formatif untuk umpan balik dan tidak dipakai langsung sebagai nilai rapor.</p>` : "";

    return `${banner}${identity}${link}${goalBox}${modSection("A. Stimulus dan Informasi", stimulus)}${modSection("B. Alat, Bahan, dan Sumber Belajar", cellList(get("materials")))}${modSection("C. Petunjuk Pengerjaan", cellList(get("instructions")))}${modSection("D. Langkah Kegiatan", steps)}${modSection("E. Tugas dan Pertanyaan", `<p class="rg-doc-small">Bentuk respons: ${esc(taskType)}</p><table class="rg-mod-table rg-lk-tasks"><thead><tr><th class="rg-lk-no">No.</th><th>Tugas / Pertanyaan</th><th class="rg-lk-ans-h">Jawaban / Hasil Kerja</th></tr></thead><tbody>${taskRows}</tbody></table>`)}${challenge}${modSection("F. Refleksi dan Penilaian Diri", `${selfTable}${reflection}`)}${teacherKey}<p class="rg-doc-small rg-mod-foot">MathSMP · LKPD dapat disesuaikan dengan kebutuhan pembelajaran</p>`;
  }

  /* ---------- IKTP dan KKTP ---------- */
  // Ambang awal kategori Layak, Cakap, dan Mahir menurut kompleksitas IKTP.
  // Makin kompleks IKTP, makin rendah ambangnya. Semua angka dapat disunting guru pada pratinjau.
  const KKTP_THRESHOLDS = { Dasar: [60, 75, 90], Menengah: [55, 70, 85], Tinggi: [50, 65, 80] };
  const boundedInt = (value, min, max, fallbackValue) => {
    const number = Number.parseInt(value, 10);
    return Number.isFinite(number) ? Math.max(min, Math.min(max, number)) : fallbackValue;
  };
  const kktpIntervals = complexity => {
    const [layak, cakap, mahir] = KKTP_THRESHOLDS[complexity] || KKTP_THRESHOLDS.Menengah;
    return [`0 – ${layak - 1}`, `${layak} – ${cakap - 1}`, `${cakap} – ${mahir - 1}`, `${mahir} – 100`];
  };
  const parseRefs = (value, max) => Array.from(new Set(Array.from(String(value || "").matchAll(/\d+/g), match => Number(match[0])).filter(number => number >= 1 && number <= max))).sort((a, b) => a - b);
  const iktpCounts = () => ({
    count: boundedInt(get("iktpCount"), 3, 10, 6),
    meetings: boundedInt(get("meetings"), 1, 10, 2),
    jp: boundedInt(get("jpPerMeeting"), 1, 6, 2),
    pg: boundedInt(get("pgCount"), 0, 10, 3),
    essay: boundedInt(get("essayCount"), 0, 10, 3)
  });

  function buildIKTPDocument() {
    const ai = aiContent && typeof aiContent === "object" ? aiContent : null;
    const subject = get("subject") || "Mata Pelajaran";
    const { count, meetings, jp, pg: pgCount, essay: essayCount } = iktpCounts();
    const complexityOf = index => (index < count / 3 ? "Dasar" : index < (2 * count) / 3 ? "Menengah" : "Tinggi");
    const blank = text => `<span class="rg-output-empty">${esc(text)}</span>`;

    const indicators = ai ? ai.iktp : Array.from({ length: count }, (_, index) => ({
      indicator: "",
      meeting: Math.min(meetings, Math.floor((index * meetings) / count) + 1),
      level: "",
      complexity: complexityOf(index),
      evidence: ""
    }));
    const pgItems = ai ? ai.pg : Array.from({ length: pgCount }, () => null);
    const essayItems = ai ? ai.essay : Array.from({ length: essayCount }, () => null);

    const banner = `<table class="rg-mod-banner rg-ik-banner"><tbody><tr><td><div class="rg-mod-kicker">IKTP · KKTP · ASESMEN SUMATIF · PEMBELAJARAN MENDALAM</div><h1>IKTP DAN KKTP</h1><p>${esc(subject)} · Fase ${esc(get("phase") || "…")} · Kelas ${esc(get("className") || "…")}</p></td></tr></tbody></table>`;
    const idRow = (labelA, valueA, labelB, valueB) => `<tr><th scope="row">${esc(labelA)}</th><td>${fallback(valueA)}</td><th scope="row">${esc(labelB)}</th><td>${fallback(valueB)}</td></tr>`;
    const identity = `<table class="rg-mod-table rg-mod-id"><tbody>${idRow("Satuan Pendidikan", get("school"), "Mata Pelajaran", subject)}${idRow("Penyusun", get("teacher"), "Fase / Kelas", `${get("phase") || "…"} / ${get("className") || "…"}`)}${idRow("Semester", get("semester"), "Alokasi Waktu", `${meetings} pertemuan × ${jp} JP (${meetings * jp} JP)`)}<tr><th scope="row">Materi</th><td colspan="3">${fallback(get("topic"))}</td></tr></tbody></table>`;

    const goals = modSection("A. Tujuan Pembelajaran dan Dimensi Profil Lulusan", kvTable([
      ["Capaian Pembelajaran (CP)", cellList(get("cp"))],
      ["Tujuan Pembelajaran (TP)", cellList(get("mainObjective"))],
      ["IKTP acuan dari ATP / guru", cellList(get("objective"))]
    ], ["Komponen", "Uraian"]) + dimensionTable(ai ? ai.dimensionPlan : undefined));

    const iktpRows = indicators.map((item, index) => `<tr><td class="rg-ik-c">${index + 1}</td><td>${item.indicator ? esc(item.indicator) : blank(`[Tuliskan IKTP ${index + 1}: Murid dapat … (satu kata kerja operasional)]`)}</td><td class="rg-ik-c">${esc(item.meeting)}</td><td class="rg-ik-c">${item.level ? esc(item.level) : blank("[C1–C6]")}</td><td class="rg-ik-c">${esc(item.complexity)}</td><td>${item.evidence ? esc(item.evidence) : blank("[Bukti belajar / teknik asesmen]")}</td></tr>`).join("");
    const iktpSection = modSection("B. Indikator Ketercapaian Tujuan Pembelajaran (IKTP)", `<p class="rg-doc-small">Jumlah IKTP: <strong>${count}</strong>, dicapai dalam ${meetings} pertemuan. Indikator disusun dari yang sederhana ke yang kompleks.</p><div class="rg-mod-scroll"><table class="rg-mod-table rg-ik-table"><thead><tr><th class="rg-ik-c" style="width:44px">No.</th><th>Indikator Ketercapaian Tujuan Pembelajaran</th><th class="rg-ik-c" style="width:74px">Pertemuan</th><th class="rg-ik-c" style="width:58px">Level</th><th class="rg-ik-c" style="width:86px">Kompleksitas</th><th style="width:25%">Bukti belajar / teknik asesmen</th></tr></thead><tbody>${iktpRows}</tbody></table></div>`);

    const kktpRows = indicators.map((item, index) => `<tr><td class="rg-ik-c">IKTP ${index + 1}</td><td class="rg-ik-c">${esc(item.complexity)}</td>${kktpIntervals(item.complexity).map(range => `<td class="rg-ik-c">${esc(range)}</td>`).join("")}</tr>`).join("");
    const kktpSection = modSection("C. Kriteria Ketercapaian Tujuan Pembelajaran (KKTP)", `<p class="rg-doc-small">Kriteria disusun dalam bentuk rentang nilai dengan empat kategori capaian. Ambang kategori lebih rendah untuk IKTP yang lebih kompleks. Rentang di bawah ini adalah usulan awal; guru dan satuan pendidikan menetapkan angka akhirnya.</p><div class="rg-mod-scroll"><table class="rg-mod-table rg-ik-table rg-kktp-table"><thead><tr><th class="rg-ik-c">IKTP</th><th class="rg-ik-c">Kompleksitas</th><th class="rg-ik-c">Baru Berkembang</th><th class="rg-ik-c">Layak</th><th class="rg-ik-c">Cakap</th><th class="rg-ik-c">Mahir</th></tr></thead><tbody>${kktpRows}</tbody></table></div>`);

    const questionBlocks = [];
    const pgHtml = pgItems.map((item, index) => item
      ? `<div class="rg-doc-question"><p><strong>${index + 1}.</strong> ${esc(item.question)}</p><ol class="rg-doc-options" type="A">${item.options.map(option => `<li>${esc(option)}</li>`).join("")}</ol></div>`
      : `<div class="rg-doc-question"><p><strong>${index + 1}.</strong> ${blank("[Tuliskan soal pilihan ganda di sini]")}</p><ol class="rg-doc-options" type="A"><li>[Pilihan A]</li><li>[Pilihan B]</li><li>[Pilihan C]</li><li>[Pilihan D]</li></ol></div>`).join("");
    const essayHtml = essayItems.map((item, index) => `<div class="rg-doc-question"><p><strong>${index + 1}.</strong> ${item ? esc(item.question) : blank("[Tuliskan soal uraian di sini]")}</p><div class="rg-doc-answer-space"></div><div class="rg-doc-answer-space"></div></div>`).join("");
    if (pgCount) questionBlocks.push(`<h3 class="rg-mod-h3">Bagian I. Pilihan Ganda</h3><p class="rg-doc-small">Pilih satu jawaban yang paling tepat.</p>${pgHtml}`);
    if (essayCount) questionBlocks.push(`<h3 class="rg-mod-h3">Bagian II. Uraian</h3><p class="rg-doc-small">Tuliskan langkah penyelesaian dengan lengkap.</p>${essayHtml}`);
    const instrument = `<div style="page-break-before:always"></div><h2>INSTRUMEN ASESMEN SUMATIF</h2>${metaTable([["Materi", get("topic")], ["Nama", "........................................................"], ["Kelas / Hari, Tanggal", "........................................................"]])}${questionBlocks.join("") || '<p class="rg-output-empty">[Instrumen tidak dibuat: jumlah butir 0]</p>'}`;

    const columns = [
      ...pgItems.map((item, index) => ({ label: `PG ${index + 1}`, refs: item ? parseRefs(item.iktpRefs, count) : [] })),
      ...essayItems.map((item, index) => ({ label: `U ${index + 1}`, refs: item ? parseRefs(item.iktpRefs, count) : [] }))
    ];
    const matrix = columns.length
      ? `<h3 class="rg-mod-h3">1. Pemetaan Butir terhadap IKTP</h3><p class="rg-doc-small">${ai ? "Setiap IKTP sebaiknya diukur sedikitnya oleh satu butir; satu butir boleh memetakan lebih dari satu IKTP." : "Beri tanda ✓ pada butir yang mengukur IKTP terkait (klik sel untuk mengisi)."}</p><div class="rg-mod-scroll"><table class="rg-mod-table rg-ik-table rg-ik-matrix"><thead><tr><th class="rg-ik-c">IKTP</th>${columns.map(column => `<th class="rg-ik-c">${esc(column.label)}</th>`).join("")}<th class="rg-ik-c">Jumlah butir</th></tr></thead><tbody>${indicators.map((_, index) => {
          const marks = columns.map(column => column.refs.includes(index + 1));
          const total = marks.filter(Boolean).length;
          return `<tr><td class="rg-ik-c">IKTP ${index + 1}</td>${marks.map(mark => `<td class="rg-ik-c">${mark ? "✓" : "&nbsp;"}</td>`).join("")}<td class="rg-ik-c">${ai ? total : "&nbsp;"}</td></tr>`;
        }).join("")}</tbody></table></div>`
      : "";

    const pgKeyRows = pgItems.map((item, index) => `<tr><td class="rg-ik-c">PG ${index + 1}</td><td class="rg-ik-c">${item ? esc(item.answer) : "[Kunci]"}</td><td>Benar = 1, salah = 0</td><td class="rg-ik-c">1</td><td>${item ? esc(item.explanation || "") : "[Pembahasan]"}</td></tr>`);
    const essayKeyRows = essayItems.map((item, index) => `<tr><td class="rg-ik-c">U ${index + 1}</td><td>${item ? esc(item.answer) : "[Jawaban]"}</td><td>${item ? brLines(item.rubric) : "[Pedoman penskoran: kriteria = skor]"}</td><td class="rg-ik-c">${item ? esc(item.score) : "[Skor]"}</td><td>—</td></tr>`);
    const keyRows = pgKeyRows.concat(essayKeyRows).join("");
    const maxScore = ai ? pgItems.length + essayItems.reduce((sum, item) => sum + (Number(item.score) || 0), 0) : null;
    const keyTable = keyRows
      ? `<h3 class="rg-mod-h3">2. Kunci Jawaban dan Pedoman Penskoran</h3><div class="rg-mod-scroll"><table class="rg-mod-table rg-ik-table"><thead><tr><th class="rg-ik-c" style="width:58px">Butir</th><th style="width:20%">Kunci / jawaban</th><th>Pedoman penskoran</th><th class="rg-ik-c" style="width:52px">Skor</th><th>Pembahasan</th></tr></thead><tbody>${keyRows}</tbody></table></div>`
      : "";

    const scoring = `<h3 class="rg-mod-h3">3. Pengolahan Nilai</h3>${kvTable([
      ["Skor maksimal", `<p>${maxScore === null ? "[Jumlahkan skor seluruh butir]" : maxScore}</p>`],
      ["Rumus nilai", "<p>Nilai = (skor perolehan ÷ skor maksimal) × 100</p>"],
      ["Penentuan kategori", "<p>Bandingkan nilai murid dengan rentang pada tabel KKTP. Untuk memeriksa ketercapaian tiap IKTP, gunakan butir yang memetakan IKTP tersebut pada tabel pemetaan.</p>"],
      ["Catatan", "<p>Hasil asesmen sumatif dibandingkan dengan kriteria ketercapaian tujuan pembelajaran dan dipakai untuk menentukan tindak lanjut belajar murid.</p>"]
    ])}`;

    const defaultFollowUp = [["Baru Berkembang", "Pendampingan intensif dan pembelajaran ulang konsep dasar"], ["Layak", "Penguatan melalui latihan terbimbing"], ["Cakap", "Lanjut ke tujuan berikutnya dengan latihan penerapan"], ["Mahir", "Pengayaan dan tantangan yang lebih kompleks"]];
    const followRows = ai
      ? lines(ai.followUp).map(line => { const bar = line.indexOf("|"); return bar > 0 ? [line.slice(0, bar).trim(), line.slice(bar + 1).trim()] : [stripBullet(line), ""]; })
      : defaultFollowUp;
    const followUp = `<h3 class="rg-mod-h3">4. Tindak Lanjut Berdasarkan Kategori Capaian</h3><table class="rg-mod-table"><thead><tr><th>Kategori capaian</th><th>Tindak lanjut</th></tr></thead><tbody>${followRows.map(([name, action]) => `<tr><th scope="row">${esc(name)}</th><td>${action ? esc(action) : blank("[Tuliskan tindak lanjut]")}</td></tr>`).join("")}</tbody></table>`;

    const teacherPart = `<div style="page-break-before:always"></div><h2>PERANGKAT PENILAIAN (UNTUK GURU)</h2><p class="rg-doc-small">${ai ? "Pemetaan, kunci, pedoman penskoran, dan pembahasan merupakan draf AI; guru wajib memeriksa kembali sebelum digunakan." : "Lengkapi pemetaan, kunci, dan pedoman penskoran setelah butir soal selesai ditinjau."}</p>${matrix}${keyTable}${scoring}${followUp}`;

    return `${banner}${identity}${goals}${iktpSection}${kktpSection}${instrument}${teacherPart}${signatureBlock()}<p class="rg-doc-small rg-mod-foot">Catatan: gunakan CP resmi sesuai mata pelajaran dan fase. Draf ini perlu ditinjau guru sebelum digunakan di kelas.</p>`;
  }

  function setupAtpReference() {
    if (!atpSelect) return;
    const topicSelect = document.getElementById("atpTopicSelect");
    const subtopicSelect = document.getElementById("atpSubtopicSelect");
    const classField = document.getElementById("className");
    const semesterField = document.getElementById("semester");
    const subjectField = document.getElementById("subject");
    const topicField = document.getElementById("topic");
    const mainObjectiveField = document.getElementById("mainObjective");
    const objectiveField = document.getElementById("objective");
    const iktpField = document.getElementById("iktp");
    const rubricField = document.getElementById("rubric");
    const dimensionsField = document.getElementById("dimensions");
    const allocationField = document.getElementById("allocation");
    const phaseField = document.getElementById("phase");
    const usable = atpRecords.filter(item => item && item.id && item.judul && Array.isArray(item.pokokBahasan));
    let availableRecords = [];

    const normalize = value => String(value || "").toLocaleLowerCase("id-ID").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
    const subjectOfRecord = item => item.mataPelajaran || item.mapel || item.subject || item.judul || "";
    const matchesSubject = item => {
      const selectedSubject = normalize(subjectField?.value || "");
      const recordSubject = normalize(subjectOfRecord(item));
      if (!selectedSubject || !recordSubject) return false;
      // Memudahkan variasi penulisan seperti "Matematika SMP" atau "Math".
      if (/matematika|mathematics|math\b/.test(selectedSubject)) return /matematika|mathematics|math\b/.test(recordSubject);
      // Untuk record ATP tanpa metadata mapel tersendiri, nama judul dipakai sebagai petunjuk.
      return recordSubject.includes(selectedSubject) || selectedSubject.includes(recordSubject);
    };
    const activeRecord = () => availableRecords.find(item => item.id === atpSelect.value) || null;
    const resetSelect = (node, placeholder) => {
      if (!node) return;
      node.innerHTML = "";
      const option = document.createElement("option");
      option.value = "";
      option.textContent = placeholder;
      node.appendChild(option);
    };
    const semesterNumber = () => {
      if (!semesterField) return 1;
      const value = String(semesterField.value).toLowerCase();
      return value === "2" || value.includes("genap") ? 2 : 1;
    };
    let currentTopics = [];
    let currentSubtopics = [];
    let rubricFromATP = false;

    // Hapus isian yang berasal dari ATP agar tidak terbawa ke pilihan lain.
    function clearATPFields() {
      atpSelection = null;
      [topicField, mainObjectiveField, objectiveField, iktpField, dimensionsField].forEach(node => { if (node) node.value = ""; });
      if (type !== "modul" && allocationField) allocationField.value = "";
      if (rubricField && rubricFromATP) rubricField.value = "";
      rubricFromATP = false;
    }

    function updateTopics() {
      const record = activeRecord();
      resetSelect(topicSelect, record ? "Pilih pokok bahasan…" : "Pilih referensi ATP terlebih dahulu");
      resetSelect(subtopicSelect, "Pilih pokok bahasan terlebih dahulu");
      if (topicSelect) topicSelect.disabled = !record;
      if (subtopicSelect) subtopicSelect.disabled = true;
      currentTopics = [];
      currentSubtopics = [];
      if (!record) return;
      clearATPFields();
      const klass = classField ? classField.value : "";
      const sem = semesterNumber();
      currentTopics = record.pokokBahasan.filter(topic => topic.kelas === klass && Number(topic.semester) === sem);
      currentTopics.forEach((topic, index) => {
        const option = document.createElement("option");
        option.value = String(index);
        option.textContent = `${topic.no === "Proyek" ? "★ Proyek" : topic.no + "."} ${topic.materi} (${topic.jpTotal || "—"} JP)`;
        topicSelect.appendChild(option);
      });
      if (!currentTopics.length) {
        resetSelect(topicSelect, "Tidak ada pokok bahasan untuk pilihan ini");
        if (topicSelect) topicSelect.disabled = true;
      }
    }

    function updateSubtopics() {
      const index = Number.parseInt(topicSelect?.value, 10);
      const topic = Number.isInteger(index) ? currentTopics[index] : null;
      resetSelect(subtopicSelect, topic ? "Pilih tujuan pembelajaran (TP)…" : "Pilih pokok bahasan terlebih dahulu");
      currentSubtopics = topic && Array.isArray(topic.subPokokBahasan) ? topic.subPokokBahasan : [];
      if (subtopicSelect) subtopicSelect.disabled = !topic || !currentSubtopics.length;
      clearATPFields();
      if (!topic) return;
      if (topicField) topicField.value = topic.materi || "";
      currentSubtopics.forEach((sub, subIndex) => {
        const option = document.createElement("option");
        option.value = String(subIndex);
        option.textContent = `${sub.kode ? `${sub.kode} · ` : ""}${sub.materi}${sub.jpTotal ? ` (${sub.jpTotal} JP)` : ""}`;
        subtopicSelect.appendChild(option);
      });
    }

    function applySubtopic() {
      const index = Number.parseInt(subtopicSelect?.value, 10);
      const sub = Number.isInteger(index) ? currentSubtopics[index] : null;
      const topicIndex = Number.parseInt(topicSelect?.value, 10);
      const topic = Number.isInteger(topicIndex) ? currentTopics[topicIndex] : null;
      if (!sub || !topic) return;
      if (topicField) topicField.value = `${topic.materi} — ${sub.materi}`;
      // ATP v9: subpokok bahasan = TP. Semua generator memakai TP + IKTP yang sama.
      const tpText = sub.tp || sub.tujuan || "";
      const iktpText = (sub.iktp || []).join("\n");
      if (mainObjectiveField) mainObjectiveField.value = tpText;
      if (iktpField) iktpField.value = iktpText;
      else if (objectiveField) objectiveField.value = iktpText;
      if (dimensionsField) dimensionsField.value = sub.dimensi || "";
      const kktpRubric = (sub.kktp || []).map(row => [row.kriteria, row.skor1, row.skor2, row.skor3, row.skor4].map(cell => String(cell || "").replace(/\s*\|\s*/g, "/").trim()).join(" | ")).join("\n");
      if (rubricField && kktpRubric) { rubricField.value = kktpRubric; rubricFromATP = true; }
      atpSelection = { kode: sub.kode, tp: tpText, iktp: sub.iktp || [], kktpRubric, aol: sub.aol || "", afl: sub.afl || "", aal: sub.aal || "", teknik: sub.teknikAsesmen || "", jpTP: sub.jpTPK, pengalaman: topic.pengalamanBelajar || null, uh: topic.uh || null, tujuanUnit: topic.tujuanUnit || "" };
      // Jumlah pertemuan disarankan dari JP TP (guru tetap dapat mengubahnya).
      const meetingsField = document.getElementById("meetings");
      const jpPerMeetingField = document.getElementById("jpPerMeeting");
      if (meetingsField && jpPerMeetingField && Number(sub.jpTPK) > 0) {
        const perMeeting = boundedInt(jpPerMeetingField.value, 1, 6, 2);
        const maxMeetings = boundedInt(meetingsField.max, 1, 10, 10);
        meetingsField.value = String(Math.max(1, Math.min(maxMeetings, Math.ceil(Number(sub.jpTPK) / perMeeting))));
      }
      if (type === "modul") { updateAllocation(); renderMeetingBlocks(); }
      else if (allocationField) allocationField.value = sub.jpTPK ? `${sub.jpTPK} JP` : "";
      showToast("TP dan IKTP dari ATP diterapkan" + (rubricField && kktpRubric ? ", rubrik diisi dari KKTP" : "") + ". Periksa kembali sebelum membuat dokumen.");
    }

    function refreshATPOptions(clearIncompatibleSelection = false) {
      const previousRecord = activeRecord();
      const previousId = atpSelect.value;
      availableRecords = usable.filter(matchesSubject);
      atpSelect.innerHTML = "";
      const placeholder = document.createElement("option");
      placeholder.value = "";
      const subjectName = (subjectField?.value || "mata pelajaran ini").trim();
      placeholder.textContent = availableRecords.length
        ? "Belum memilih ATP / isi manual"
        : `Belum ada ATP untuk ${subjectName || "mata pelajaran ini"} — isi CP, TP, dan IKTP manual`;
      atpSelect.appendChild(placeholder);
      availableRecords.forEach(item => {
        const option = document.createElement("option");
        option.value = item.id;
        option.textContent = `${item.judul} — Kelas ${item.kelas || "VII–IX"}`;
        atpSelect.appendChild(option);
      });
      atpSelect.disabled = availableRecords.length === 0;
      const stillAvailable = availableRecords.some(item => item.id === previousId);
      atpSelect.value = stillAvailable ? previousId : "";
      if (clearIncompatibleSelection && previousRecord && !stillAvailable) {
        // Jangan biarkan TP/IKTP dari ATP Matematika terbawa ke mata pelajaran lain.
        clearATPFields();
      }
      updateTopics();
    }

    atpSelect.addEventListener("change", () => {
      const record = activeRecord();
      if (record && phaseField) phaseField.value = record.fase || "D";
      updateTopics();
      if (!record) showToast("Mode manual dipilih. Isi CP, TP, IKTP, dan materi sesuai mata pelajaran.");
    });
    if (classField) classField.addEventListener("change", updateTopics);
    if (semesterField) semesterField.addEventListener("change", updateTopics);
    if (topicSelect) topicSelect.addEventListener("change", updateSubtopics);
    if (subtopicSelect) subtopicSelect.addEventListener("change", applySubtopic);
    if (subjectField) subjectField.addEventListener("change", () => refreshATPOptions(true));
    form.addEventListener("reset", () => window.setTimeout(() => {
      if (atpSelect) atpSelect.value = "";
      atpSelection = null;
      rubricFromATP = false;
      refreshATPOptions(false);
    }, 0));

    refreshATPOptions(false);
  }

  function showToast(message) {
    toast.textContent = message;
    toast.classList.add("show");
    window.clearTimeout(showToast.timer);
    showToast.timer = window.setTimeout(() => toast.classList.remove("show"), Math.max(2600, message.length * 55));
  }

  function enableActions(enabled) {
    [wordButton, printButton, copyButton, document.getElementById("saveDrive")].forEach(button => { if (button) button.disabled = !enabled; });
  }

  function renderDocument(message) {
    let markup = "";
    if (type === "soal") markup = buildQuestionDocument();
    if (type === "modul") markup = buildModuleDocument();
    if (type === "lkpd") markup = buildLKPDDocument();
    if (type === "iktp") markup = buildIKTPDocument();
    preview.className = "rg-document-wrap";
    preview.innerHTML = `<article class="rg-document" contenteditable="true" spellcheck="true" aria-label="Dokumen hasil generator. Klik teks untuk menyunting.">${markup}</article>`;
    enableActions(true);
    if (document.getElementById("driveStatus")) driveStatus("");
    if (type === "modul") saveModuleSummary();
    if (aiReviseButton) aiReviseButton.disabled = false;
    if (message) showToast(message);
    if (window.innerWidth < 900) preview.scrollIntoView({behavior: "smooth", block: "start"});
  }

  function generate(event) {
    event.preventDefault();
    if (!form.reportValidity()) return;
    aiContent = null;
    renderDocument("Kerangka manual berhasil dibuat. Klik area pratinjau untuk mengedit, atau minta AI mengembangkan draf ini.");
  }

  function collectFormData() {
    const result = {};
    form.querySelectorAll("input[id], textarea[id], select[id]").forEach(node => {
      if (node.type === "checkbox") result[node.id] = node.checked;
      else result[node.id] = String(node.value || "").trim();
    });
    return result;
  }

  function setFieldValue(id, value) {
    const node = document.getElementById(id);
    if (node && typeof value === "string") node.value = value;
  }

  /* ---------- Sinkronisasi modul ajar → LKPD ---------- */
  const MODULE_STORE = "mathsmp_last_modul";
  function saveModuleSummary() {
    try {
      const keys = ["subject", "className", "semester", "topic", "cp", "mainObjective", "iktp", "dimensions", "allocation", "model", "trigger", "understanding", "dimensionPlan", "assessmentFormative", "rubric"];
      const summary = {};
      keys.forEach(key => { summary[key] = get(key); });
      summary.objective = summary.iktp; // LKPD memakai IKTP sebagai tujuan kegiatan
      summary.core = Array.from({ length: meetingTotal() }, (_, index) => `Pertemuan ${index + 1}: ${get(`core_${index + 1}`)}`).filter(line => !/:\s*$/.test(line)).join("\n");
      window.localStorage.setItem(MODULE_STORE, JSON.stringify(summary));
    } catch (error) { /* penyimpanan boleh gagal */ }
  }
  function moduleSummaryText(m) {
    const part = (label, value) => (value ? `${label}: ${value}` : "");
    return [part("Materi", m.topic), part("Tujuan Pembelajaran (TP)", m.mainObjective), part("IKTP", m.iktp || m.objective), part("Dimensi Profil Lulusan", m.dimensions), part("Praktik pedagogis / model dan sintaks", m.model), part("Pemahaman bermakna", m.understanding), part("Pertanyaan pemantik", m.trigger), part("Penguatan dimensi", m.dimensionPlan), part("Kegiatan inti pada modul (per pertemuan)", m.core), part("Asesmen formatif", m.assessmentFormative), part("Rubrik", m.rubric)].filter(Boolean).join("\n");
  }
  function loadModuleIntoForm() {
    let m = null;
    try { m = JSON.parse(window.localStorage.getItem(MODULE_STORE) || "null"); } catch (error) { m = null; }
    if (!m || !m.topic) {
      showToast("Belum ada modul ajar yang tersimpan di browser ini. Buat modul ajar terlebih dahulu, atau tempel ringkasan modul secara manual.");
      return;
    }
    ["subject", "className", "semester", "topic", "cp", "mainObjective", "objective", "dimensions"].forEach(key => { if (m[key]) setFieldValue(key, m[key]); });
    setFieldValue("moduleContext", moduleSummaryText(m));
    showToast("Ringkasan modul ajar dimuat. LKPD akan disinkronkan dengan modul tersebut.");
  }
  const loadModuleButton = document.getElementById("loadModul");
  if (loadModuleButton) loadModuleButton.addEventListener("click", loadModuleIntoForm);

  // Menyesuaikan menit tiap baris ("10 menit | ...") agar jumlahnya tepat sama dengan target, tanpa memanggil AI lagi.
  function fitMinutes(text, target) {
    const rows = String(text).split("\n").filter(line => line.trim());
    const parsed = rows.map(line => line.match(/^\s*(\d+)\s*(?:menit|mnt)?\s*\|(.*)$/i));
    if (!rows.length || !parsed.every(Boolean)) return text;
    const old = parsed.map(match => Number(match[1]));
    const total = old.reduce((sum, value) => sum + value, 0);
    if (total === target || !total || rows.length > target) return text;
    // Pakai kelipatan 5 menit bila memungkinkan.
    const step = target % 5 === 0 && rows.length * 5 <= target ? 5 : 1;
    const ideal = old.map(value => value * target / total / step);
    const units = ideal.map(value => Math.max(1, Math.floor(value)));
    let rest = target / step - units.reduce((sum, value) => sum + value, 0);
    while (rest !== 0) {
      const direction = Math.sign(rest);
      let pick = -1;
      units.forEach((value, i) => {
        if (direction < 0 && value <= 1) return;
        if (pick < 0 || (ideal[i] - value) * direction > (ideal[pick] - units[pick]) * direction) pick = i;
      });
      units[pick] += direction;
      rest -= direction;
    }
    return parsed.map((match, i) => `${units[i] * step} menit |${match[2]}`).join("\n");
  }

  // Membetulkan salah ketik dan kata tidak baku yang sering muncul pada hasil AI.
  const TYPO_FIXES = {
    konkrit: "konkret", praktek: "praktik", analisa: "analisis", menganalisa: "menganalisis", resiko: "risiko",
    aktifitas: "aktivitas", efektifitas: "efektivitas", kreatifitas: "kreativitas", obyek: "objek", subyek: "subjek",
    sekedar: "sekadar", merubah: "mengubah", pertentu: "tertentu", mendaptkannya: "mendapatkannya",
    menimpulkan: "menyimpulkan", kriterian: "kriteria"
  };
  const TYPO_PATTERN = new RegExp(`\\b(${Object.keys(TYPO_FIXES).join("|")})\\b`, "gi");

  function fixTypos(value) {
    if (Array.isArray(value)) return value.map(fixTypos);
    if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, fixTypos(item)]));
    if (typeof value !== "string") return value;
    return value.replace(TYPO_PATTERN, word => {
      const fixed = TYPO_FIXES[word.toLowerCase()];
      return word[0] === word[0].toUpperCase() ? fixed[0].toUpperCase() + fixed.slice(1) : fixed;
    });
  }

  function validateAIResult(result) {
    if (!result || typeof result !== "object") throw new Error("Hasil AI tidak lengkap.");
    if (type === "modul") {
      const required = Object.keys(window.MathSMPGemini.schemaFor("modul").properties).filter(key => key !== "pertemuan");
      const missing = required.filter(key => typeof result[key] !== "string" || !result[key].trim());
      if (missing.length) throw new Error(`Hasil modul belum lengkap pada bagian: ${missing.join(", ")}. Silakan generate ulang.`);
      const total = meetingTotal();
      const iktpCount = iktpList().length;
      if (!Array.isArray(result.pertemuan) || result.pertemuan.length !== total) {
        throw new Error(`AI harus menghasilkan tepat ${total} pertemuan. Hasil belum sesuai; silakan generate ulang.`);
      }
      const covered = new Set();
      result.pertemuan.forEach((item, index) => {
        ["opening", "core", "closing"].forEach(key => {
          if (!item || typeof item[key] !== "string" || !item[key].trim()) throw new Error(`Pertemuan ${index + 1} belum memiliki bagian ${key === "opening" ? "kegiatan awal" : key === "core" ? "kegiatan inti" : "kegiatan penutup"}. Silakan generate ulang.`);
        });
        item.focus = typeof item.focus === "string" ? item.focus.trim() : "";
        item.iktpRefs = typeof item.iktpRefs === "string" ? item.iktpRefs : String(item.iktpRefs || "");
        parseRefs(item.iktpRefs, iktpCount || 99).forEach(number => covered.add(number));
      });
      const duration = jpPerMeetingValue() * 40;
      const parts = ["opening", "core", "closing"];
      result.pertemuan.forEach(item => {
        // Hanya diubah bila total satu pertemuan tidak pas; pembagian dari AI dipertahankan secara proporsional.
        const rows = parts.map(key => item[key].split("\n").filter(line => line.trim()));
        const before = rows.flat().join("\n");
        const fitted = fitMinutes(before, duration);
        if (fitted === before) return;
        const lines = fitted.split("\n");
        parts.forEach((key, i) => { item[key] = lines.splice(0, rows[i].length).join("\n"); });
        result.retimed = true;
      });
      result.uncovered = Array.from({ length: iktpCount }, (_, index) => index + 1).filter(number => !covered.has(number));
      return result;
    }
    if (type === "iktp") {
      const { count, meetings, pg: pgCount, essay: essayCount } = iktpCounts();
      ["dimensionPlan", "followUp"].forEach(key => { if (typeof result[key] !== "string") result[key] = ""; });
      if (!Array.isArray(result.iktp) || result.iktp.length !== count) {
        throw new Error(`AI harus menghasilkan tepat ${count} IKTP. Hasil belum sesuai; silakan generate ulang.`);
      }
      let previousMeeting = 1;
      result.iktp.forEach((item, index) => {
        if (!item || typeof item.indicator !== "string" || !item.indicator.trim()) throw new Error(`IKTP nomor ${index + 1} belum memiliki rumusan indikator.`);
        item.indicator = item.indicator.trim();
        // Nomor pertemuan dijaga tetap berada dalam rentang dan tidak menurun.
        item.meeting = Math.max(previousMeeting, boundedInt(item.meeting, 1, meetings, previousMeeting));
        previousMeeting = item.meeting;
        const level = String(item.level || "").trim().toUpperCase().match(/^C([1-6])/);
        item.level = level ? `C${level[1]}` : "";
        item.complexity = Object.prototype.hasOwnProperty.call(KKTP_THRESHOLDS, item.complexity) ? item.complexity : "Menengah";
        item.evidence = typeof item.evidence === "string" ? item.evidence.trim() : "";
      });
      result.pg = Array.isArray(result.pg) ? result.pg : [];
      result.essay = Array.isArray(result.essay) ? result.essay : [];
      if (result.pg.length !== pgCount) throw new Error(`AI harus menghasilkan tepat ${pgCount} soal pilihan ganda. Hasil belum sesuai; silakan generate ulang.`);
      if (result.essay.length !== essayCount) throw new Error(`AI harus menghasilkan tepat ${essayCount} soal uraian. Hasil belum sesuai; silakan generate ulang.`);
      result.pg.forEach((item, index) => {
        if (!item || typeof item.question !== "string" || !item.question.trim() || typeof item.answer !== "string" || !item.answer.trim()) {
          throw new Error(`Soal pilihan ganda nomor ${index + 1} belum memiliki soal atau kunci yang lengkap.`);
        }
        if (!Array.isArray(item.options) || item.options.length !== 4 || item.options.some(option => typeof option !== "string" || !option.trim())) {
          throw new Error(`Soal pilihan ganda nomor ${index + 1} harus memiliki tepat empat opsi.`);
        }
        const answer = item.answer.trim().match(/^([A-D])(?:[.)\s:]|$)/i);
        if (!answer) throw new Error(`Kunci soal pilihan ganda nomor ${index + 1} harus berupa A, B, C, atau D.`);
        item.answer = answer[1].toUpperCase();
        item.iktpRefs = typeof item.iktpRefs === "string" ? item.iktpRefs : String(item.iktpRefs || "");
        item.explanation = typeof item.explanation === "string" ? item.explanation.trim() : "";
      });
      result.essay.forEach((item, index) => {
        if (!item || typeof item.question !== "string" || !item.question.trim() || typeof item.answer !== "string" || !item.answer.trim()) {
          throw new Error(`Soal uraian nomor ${index + 1} belum memiliki soal atau jawaban yang lengkap.`);
        }
        item.rubric = typeof item.rubric === "string" ? item.rubric.trim() : "";
        item.score = boundedInt(item.score, 1, 10, 4);
        item.iktpRefs = typeof item.iktpRefs === "string" ? item.iktpRefs : String(item.iktpRefs || "");
      });
      const covered = new Set();
      result.pg.concat(result.essay).forEach(item => parseRefs(item.iktpRefs, count).forEach(number => covered.add(number)));
      result.uncovered = Array.from({ length: count }, (_, index) => index + 1).filter(number => !covered.has(number));
      return result;
    }
    if (type === "lkpd") {
      const expected = Math.max(1, Math.min(20, Number.parseInt(get("taskCount"), 10) || 5));
      const fields = ["materials", "stimulus", "instructions", "activity", "reflection", "studentGoal", "rubric", "answerKey"];
      const missing = fields.filter(key => typeof result[key] !== "string" || !result[key].trim());
      if (missing.length) throw new Error(`Hasil LKPD belum lengkap pada bagian: ${missing.join(", ")}. Silakan generate ulang.`);
      ["title", "moduleLink", "challenge", "selfAssessment"].forEach(key => { if (typeof result[key] !== "string") result[key] = ""; });
      result.illustrations = (Array.isArray(result.illustrations) ? result.illustrations : []).slice(0, 2)
        .map(item => ({ caption: String(item?.caption || "").trim(), svg: sanitizeSvg(item?.svg) }))
        .filter(item => item.svg);
      if (!Array.isArray(result.tasks) || result.tasks.length !== expected || result.tasks.some(task => typeof task !== "string" || !task.trim())) {
        throw new Error(`AI harus menghasilkan tepat ${expected} tugas LKPD. Hasil belum sesuai; silakan generate ulang.`);
      }
      return result;
    }

    const expected = Math.max(1, Math.min(40, Number.parseInt(get("questionCount"), 10) || 10));
    if (!Array.isArray(result.questions) || result.questions.length !== expected) {
      throw new Error(`AI harus menghasilkan tepat ${expected} soal. Hasil belum sesuai; silakan generate ulang.`);
    }
    const requestedType = get("questionType");
    result.questions.forEach((item, index) => {
      if (!item || typeof item.question !== "string" || !item.question.trim() || typeof item.answer !== "string" || !item.answer.trim() || typeof item.explanation !== "string" || !item.explanation.trim()) {
        throw new Error(`Soal nomor ${index + 1} belum memiliki soal, kunci, atau pembahasan yang lengkap.`);
      }
      if (!["pg", "isian", "uraian"].includes(item.type)) throw new Error(`Jenis soal nomor ${index + 1} tidak dikenali.`);
      if (requestedType !== "campuran" && item.type !== requestedType) throw new Error(`Bentuk soal nomor ${index + 1} tidak sesuai pilihan guru.`);
      if (item.type === "pg") {
        if (!Array.isArray(item.options) || item.options.length !== 4 || item.options.some(option => typeof option !== "string" || !option.trim())) {
          throw new Error(`Soal pilihan ganda nomor ${index + 1} harus memiliki tepat empat opsi.`);
        }
        const answer = item.answer.trim().match(/^([A-D])(?:[.)\s:]|$)/i);
        if (!answer) throw new Error(`Kunci soal pilihan ganda nomor ${index + 1} harus berupa A, B, C, atau D.`);
        item.answer = answer[1].toUpperCase();
      } else {
        item.options = [];
      }
      const level = String(item.level || "").trim().toUpperCase().match(/^C([1-6])/);
      item.level = level ? `C${level[1]}` : "";
      item.indicator = typeof item.indicator === "string" ? item.indicator.trim() : "";
      const score = Number.parseInt(item.score, 10);
      item.score = Number.isFinite(score) && score > 0 ? score : ({ pg: 1, isian: 2, uraian: 4 }[item.type] || 1);
      item.rubric = typeof item.rubric === "string" ? item.rubric.trim() : "";
    });
    return result;
  }

  function applyAIResult(result) {
    if (type === "modul") {
      Object.keys(window.MathSMPGemini.schemaFor("modul").properties).filter(key => key !== "pertemuan").forEach(key => setFieldValue(key, result[key]));
      renderMeetingBlocks();
      result.pertemuan.forEach((item, index) => {
        const i = index + 1;
        setFieldValue(`meetingFocus_${i}`, item.focus);
        setFieldValue(`meetingIktp_${i}`, item.iktpRefs);
        setFieldValue(`opening_${i}`, item.opening);
        setFieldValue(`core_${i}`, item.core);
        setFieldValue(`closing_${i}`, item.closing);
      });
      // Rubrik mengikuti KKTP pada ATP bila tersedia (bukan karangan AI).
      if (atpSelection && atpSelection.kktpRubric) setFieldValue("rubric", atpSelection.kktpRubric);
      // CP sengaja tidak disentuh: workbook ATP sumber tidak menyediakan kolom CP.
    } else if (type === "lkpd") {
      ["materials", "stimulus", "instructions", "activity", "reflection"].forEach(key => setFieldValue(key, result[key]));
    }
    aiContent = result;
  }

  async function runAI(mode) {
    if (!form.reportValidity()) return;
    if (!window.MathSMPGemini) {
      showToast("Modul AI belum dimuat. Muat ulang halaman (Ctrl+F5) dan periksa file gemini-ai.js.");
      return;
    }
    if (mode === "revise" && !preview.querySelector(".rg-document")) {
      showToast("Buat dokumen terlebih dahulu sebelum meminta revisi AI.");
      return;
    }
    const button = mode === "revise" ? aiReviseButton : aiGenerateButton;
    const originalLabel = button?.textContent || "Buat dengan AI";
    if (mode === "revise" && !String(aiRevisionPrompt?.value || "").trim()) {
      showToast("Tuliskan arahan revisi terlebih dahulu.");
      aiRevisionPrompt?.focus();
      return;
    }
    if (button) {
      button.disabled = true;
      button.textContent = mode === "revise" ? "AI sedang merevisi…" : "AI sedang menyusun…";
    }
    let previousText = "";
    if (mode === "revise") {
      // Blok tanda tangan tidak dikirim ke AI.
      const signNodes = Array.from(preview.querySelectorAll(".rg-sign"));
      const previous = signNodes.map(node => node.style.display);
      signNodes.forEach(node => { node.style.display = "none"; });
      const docNode = preview.querySelector(".rg-document");
      previousText = typeof docNode?.innerText === "string" ? docNode.innerText : "";
      if (!previousText && docNode) {
        const copy = docNode.cloneNode(true);
        copy.querySelectorAll(".rg-sign").forEach(node => node.remove());
        previousText = copy.textContent || "";
      }
      previousText = previousText.slice(0, 24000);
      signNodes.forEach((node, index) => { node.style.display = previous[index]; });
    }
    try {
      const data = collectFormData();
      if (atpSelection) data.atpSelection = atpSelection;
      const prompt = window.MathSMPGemini.buildPrompt(type, data, mode, previousText, aiRevisionPrompt?.value || "");
      const result = await window.MathSMPGemini.generate(prompt, window.MathSMPGemini.schemaFor(type), {
        maxOutputTokens: 12000,
        timeoutMs: 180000
      });
      const checked = validateAIResult(fixTypos(result));
      applyAIResult(checked);
      const uncoveredNote = checked.uncovered && checked.uncovered.length
        ? (type === "modul"
          ? ` Perhatian: IKTP ${checked.uncovered.join(", ")} belum dimuat pada pertemuan mana pun; minta revisi AI atau lengkapi pertemuannya.`
          : ` Perhatian: IKTP ${checked.uncovered.join(", ")} belum diukur oleh butir mana pun; minta revisi AI atau lengkapi butirnya.`)
        : "";
      renderDocument((mode === "revise" ? "Revisi AI selesai. Periksa isi, fakta, dan kesesuaian dengan mata pelajaran sebelum digunakan." : "Draf AI selesai dibuat. Periksa seluruh isi, fakta, asesmen, dan kesesuaian dengan CP/TP/ATP sebelum digunakan.") + uncoveredNote + (checked.retimed ? " Menit kegiatan disesuaikan otomatis agar pas; periksa kembali pembagiannya." : ""));
      if (aiRevisionPrompt) aiRevisionPrompt.value = "";
    } catch (error) {
      showToast(error.message || "AI gagal membuat dokumen. Coba lagi.");
    } finally {
      if (button) {
        button.disabled = false;
        button.textContent = originalLabel;
      }
    }
  }

  function svgToPngDataUrl(svgNode) {
    return new Promise(resolve => {
      try {
        const clone = svgNode.cloneNode(true);
        clone.setAttribute("width", "800");
        clone.setAttribute("height", "480");
        const blob = new Blob([new XMLSerializer().serializeToString(clone)], { type: "image/svg+xml;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const image = new Image();
        image.onload = () => {
          try {
            const canvas = document.createElement("canvas");
            canvas.width = 800;
            canvas.height = 480;
            const context = canvas.getContext("2d");
            context.fillStyle = "#ffffff";
            context.fillRect(0, 0, 800, 480);
            context.drawImage(image, 0, 0, 800, 480);
            URL.revokeObjectURL(url);
            resolve(canvas.toDataURL("image/png"));
          } catch (error) { URL.revokeObjectURL(url); resolve(""); }
        };
        image.onerror = () => { URL.revokeObjectURL(url); resolve(""); };
        image.src = url;
      } catch (error) { resolve(""); }
    });
  }

  // Menyusun dokumen HTML bergaya Word dari pratinjau (dipakai untuk unduh Word dan simpan ke Google Drive).
  async function buildWordFile() {
    const documentNode = preview.querySelector(".rg-document");
    if (!documentNode) return null;
    const title = documentNode.querySelector("h1")?.textContent || "Dokumen MathSMP";
    const copy = documentNode.cloneNode(true);
    // Word tidak menampilkan SVG inline, jadi gambar diubah menjadi PNG.
    const originals = Array.from(documentNode.querySelectorAll(".rg-figure-art svg"));
    const targets = Array.from(copy.querySelectorAll(".rg-figure-art svg"));
    for (let i = 0; i < targets.length; i += 1) {
      const png = originals[i] ? await svgToPngDataUrl(originals[i]) : "";
      if (png) {
        const img = document.createElement("img");
        img.src = png;
        img.width = 420;
        img.height = 252;
        img.alt = "Ilustrasi";
        targets[i].replaceWith(img);
      } else {
        targets[i].remove();
      }
    }
    const bodyHTML = copy.innerHTML;
    const style = `body{font-family:Arial,sans-serif;font-size:11pt;line-height:1.5;color:#17233b}h1{text-align:center;font-size:16pt;color:#14294d}h2{font-size:12pt;color:#14294d;margin-top:18px}h3{font-size:11pt;margin-top:13px}table{border-collapse:collapse;width:100%;margin:7px 0}td,th{border:1px solid #9aa8ba;padding:6px;vertical-align:top;text-align:left}th{background:#eef2f8}.rg-doc-meta{border:0}.rg-doc-meta td{border:0;padding:3px 5px}.rg-doc-subtitle{text-align:center}.rg-doc-question{margin:12px 0}.rg-doc-options{margin-left:24px}.rg-doc-answer-space{height:45px;border-bottom:1px dotted #999}.rg-mod-banner{border:0;background:#14294d}.rg-mod-banner td{border:0;background:#14294d;color:#ffffff;padding:14px 18px}.rg-mod-banner h1{color:#ffffff;margin:4px 0}.rg-mod-banner p{color:#dbe6f7;margin:2px 0;text-align:center}.rg-mod-kicker{color:#9fc0ff;font-size:8.5pt;text-align:center;letter-spacing:1px}.rg-mod-table th{background:#e6eefb;color:#14294d}.rg-mod-table thead th{background:#1f4fa3;color:#ffffff}.rg-mod-time{width:80px;text-align:center}.rg-mod-chip{background:#e6eefb;color:#1f4fa3;font-weight:bold;font-size:9pt}.rg-mod-total td{background:#f3f6fb;font-weight:bold}.rg-sign,.rg-sign td{border:0}.rg-sign td{width:50%;text-align:center;padding:4px}.rg-sign p{margin:0}.rg-lk-goal{border:1px solid #9bd3b4;background:#effaf3;padding:8px 12px;margin:10px 0}.rg-lk-challenge{border:1px solid #f1c27d;background:#fff7e9;padding:8px 12px}.rg-lk-no,.rg-lk-tick{width:44px;text-align:center}.rg-figure{text-align:center;margin:10px 0}.rg-figure figcaption{font-size:9pt;color:#40516b}`;
    // Modul Ajar dan IKTP/KKTP memakai kertas folio (F4, 21,5 × 33 cm); jenis dokumen lain tetap memakai pengaturan bawaan.
    const folio = type === "iktp" || type === "modul";
    const modulStyle = type === "modul" ? "p,li,td,th,.rg-mod-seg{font-size:11pt}p,li,td,.rg-mod-seg{text-align:justify;text-justify:inter-word}.rg-mod-time,.rg-ik-c,.rg-sign td,.rg-sign p,.rg-mod-banner p{text-align:center}.rg-mod-rubric td,.rg-mod-id td{text-align:left}.rg-mod-kicker{font-size:8.5pt}.rg-mod-chip{font-size:9pt}" : "";
    const extraStyle = `.rg-ik-c{text-align:center}.rg-ik-banner h1{letter-spacing:2px}.rg-output-empty{color:#8a6d1d}${folio ? "@page WordSection1{size:21.5cm 33cm;margin:2cm}div.WordSection1{page:WordSection1}" : ""}`;
    const htmlOpen = folio ? '<html lang="id" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">' : '<html lang="id">';
    const file = `<!DOCTYPE html>${htmlOpen}<head><meta charset="UTF-8"><title>${esc(title)}</title><style>${style}${extraStyle}${modulStyle}</style></head><body>${folio ? `<div class="WordSection1">${bodyHTML}</div>` : bodyHTML}</body></html>`;
    return { title, file, figures: targets.length };
  }

  async function downloadWord() {
    const built = await buildWordFile();
    if (!built) return;
    const { title, file, figures } = built;
    const blob = new Blob(["﻿", file], {type: "application/msword;charset=utf-8"});
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${safeFileName(title)}.doc`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1200);
    showToast(figures ? "Dokumen Word diunduh. Jika gambar tidak tampil di Word, gunakan Cetak / PDF." : "Dokumen Word-compatible berhasil diunduh.");
  }


  /* ---------- Simpan ke Google Drive ---------- */
  // Memakai Google Identity Services + Drive API (cakupan drive.file: hanya berkas yang dibuat oleh MathSMP).
  // Client ID diisi pada assets/js/google-drive-config.js (lihat docs/GOOGLE-DRIVE.md).
  const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file";
  let driveToken = { value: "", expires: 0 };
  let driveScriptPromise = null;

  function loadGoogleIdentity() {
    if (window.google?.accounts?.oauth2) return Promise.resolve();
    if (!driveScriptPromise) {
      driveScriptPromise = new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = "https://accounts.google.com/gsi/client";
        script.async = true;
        script.onload = () => resolve();
        script.onerror = () => { driveScriptPromise = null; reject(new Error("Layanan Google tidak dapat dimuat. Periksa koneksi internet lalu coba lagi.")); };
        document.head.appendChild(script);
      });
    }
    return driveScriptPromise;
  }

  async function getDriveToken(clientId) {
    if (driveToken.value && Date.now() < driveToken.expires - 30000) return driveToken.value;
    await loadGoogleIdentity();
    return new Promise((resolve, reject) => {
      const client = window.google.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope: DRIVE_SCOPE,
        callback: response => {
          if (response.error || !response.access_token) {
            reject(new Error(response.error === "access_denied" || response.error === "popup_closed_by_user" ? "Izin Google Drive tidak diberikan. Dokumen belum disimpan." : `Gagal masuk ke Google (${response.error || "tanpa token"}).`));
            return;
          }
          driveToken = { value: response.access_token, expires: Date.now() + Number(response.expires_in || 3000) * 1000 };
          resolve(driveToken.value);
        },
        error_callback: error => reject(new Error(error?.type === "popup_closed" ? "Jendela masuk Google ditutup. Dokumen belum disimpan." : "Gagal membuka jendela masuk Google. Izinkan pop-up untuk situs ini."))
      });
      client.requestAccessToken({ prompt: driveToken.value ? "" : "select_account" });
    });
  }

  function driveStatus(html) {
    let node = document.getElementById("driveStatus");
    if (!node) {
      node = document.createElement("div");
      node.id = "driveStatus";
      node.className = "rg-drive-status";
      node.setAttribute("role", "status");
      const bar = preview.parentElement?.querySelector(".rg-preview-toolbar");
      (bar || preview).insertAdjacentElement(bar ? "afterend" : "beforebegin", node);
    }
    node.innerHTML = html;
    node.hidden = !html;
  }

  async function driveApi(token, path, options = {}) {
    const response = await fetch(`https://www.googleapis.com/drive/v3/${path}`, { ...options, headers: { Authorization: `Bearer ${token}`, ...(options.headers || {}) } });
    if (response.status === 401) driveToken = { value: "", expires: 0 };
    if (!response.ok) {
      const detail = await response.json().catch(() => ({}));
      const error = new Error(response.status === 403 && /disabled|not been used/i.test(detail?.error?.message || "")
        ? "Google Drive API belum diaktifkan pada proyek Google Cloud. Hubungi pengelola situs."
        : `Permintaan ke Google Drive gagal (${response.status}). Coba lagi.`);
      error.status = response.status;
      throw error;
    }
    return response.json();
  }

  // Dengan cakupan drive.file, daftar folder hanya memuat folder yang dibuat oleh MathSMP.
  async function listAppFolders(token) {
    try {
      const q = encodeURIComponent("mimeType='application/vnd.google-apps.folder' and trashed=false");
      const data = await driveApi(token, `files?q=${q}&fields=files(id,name)&orderBy=name&pageSize=100`);
      return Array.isArray(data.files) ? data.files : [];
    } catch (error) {
      return [];
    }
  }

  function loadGooglePicker() {
    if (window.google?.picker) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const start = () => window.gapi.load("picker", { callback: resolve, onerror: () => reject(new Error("Pemilih folder Google tidak dapat dimuat.")) });
      if (window.gapi?.load) { start(); return; }
      const script = document.createElement("script");
      script.src = "https://apis.google.com/js/api.js";
      script.async = true;
      script.onload = start;
      script.onerror = () => reject(new Error("Pemilih folder Google tidak dapat dimuat."));
      document.head.appendChild(script);
    });
  }

  async function pickDriveFolder(token) {
    await loadGooglePicker();
    return new Promise(resolve => {
      const view = new window.google.picker.DocsView(window.google.picker.ViewId.FOLDERS).setSelectFolderEnabled(true).setIncludeFolders(true).setMimeTypes("application/vnd.google-apps.folder");
      const picker = new window.google.picker.PickerBuilder()
        .setDeveloperKey(String(window.MathSMPDrive.apiKey))
        .setAppId(String(window.MathSMPDrive.clientId).split("-")[0])
        .setOAuthToken(token)
        .setLocale("id")
        .setTitle("Pilih folder tujuan")
        .addView(view)
        .setCallback(data => {
          const action = data[window.google.picker.Response.ACTION];
          if (action === window.google.picker.Action.PICKED) {
            const doc = data[window.google.picker.Response.DOCUMENTS][0];
            resolve({ id: doc[window.google.picker.Document.ID], name: doc[window.google.picker.Document.NAME] });
          } else if (action === window.google.picker.Action.CANCEL) resolve(null);
        })
        .build();
      picker.setVisible(true);
    });
  }

  function readSavedFolder() {
    try { return localStorage.getItem("mathsmpDriveFolder") || ""; } catch (error) { return ""; }
  }
  function writeSavedFolder(value) {
    try { localStorage.setItem("mathsmpDriveFolder", value); } catch (error) { /* penyimpanan browser boleh tidak tersedia */ }
  }

  // Jendela pilihan nama dokumen dan folder tujuan. Mengembalikan { name, folderId, newFolderName } atau null bila dibatalkan.
  function askDriveDestination({ title, folders, token }) {
    return new Promise(resolve => {
      const hasPicker = Boolean(String(window.MathSMPDrive?.apiKey || "").trim());
      const overlay = document.createElement("div");
      overlay.className = "rg-drive-overlay";
      overlay.innerHTML = `<div class="rg-drive-dialog" role="dialog" aria-modal="true" aria-labelledby="driveDlgTitle">
<h2 id="driveDlgTitle">Simpan ke Google Drive</h2>
<p class="rg-drive-sub">Dokumen disimpan sebagai Google Dokumen di Drive akun yang Anda pilih.</p>
<div class="rg-field"><label for="driveName">Nama dokumen</label><input id="driveName" maxlength="150" autocomplete="off"></div>
<div class="rg-field"><label for="driveFolder">Folder tujuan</label><select id="driveFolder"></select></div>
<div class="rg-field" id="driveNewWrap" hidden><label for="driveNewName">Nama folder baru</label><input id="driveNewName" maxlength="100" value="MathSMP" autocomplete="off"></div>
${hasPicker ? '<button type="button" class="rg-small-btn rg-drive-pick" id="drivePick">Pilih folder lain di Drive saya…</button>' : '<p class="rg-hint">Daftar hanya memuat folder yang dibuat lewat MathSMP. Pilih “Folder baru” untuk membuat folder.</p>'}
<div class="rg-drive-actions"><button type="button" class="rg-small-btn" id="driveCancel">Batal</button><button type="button" class="rg-small-btn rg-btn-drive" id="driveOk">Simpan</button></div></div>`;
      document.body.appendChild(overlay);
      const nameInput = overlay.querySelector("#driveName");
      const select = overlay.querySelector("#driveFolder");
      const newWrap = overlay.querySelector("#driveNewWrap");
      const newName = overlay.querySelector("#driveNewName");
      nameInput.value = title;
      const addOption = (value, label) => { const o = document.createElement("option"); o.value = value; o.textContent = label; select.appendChild(o); return o; };
      addOption("root", "Drive Saya (folder utama)");
      folders.forEach(folder => addOption(folder.id, `📁 ${folder.name}`));
      addOption("__new", "+ Folder baru…");
      const saved = readSavedFolder();
      if (saved && Array.from(select.options).some(option => option.value === saved)) select.value = saved;
      else if (folders.length) select.value = folders[0].id;
      const syncNew = () => { newWrap.hidden = select.value !== "__new"; };
      select.addEventListener("change", syncNew);
      syncNew();
      const previousFocus = document.activeElement;
      const close = result => { document.removeEventListener("keydown", onKey, true); overlay.remove(); if (previousFocus?.focus) previousFocus.focus(); resolve(result); };
      const confirm = () => {
        const name = nameInput.value.trim();
        if (!name) { nameInput.focus(); nameInput.setAttribute("aria-invalid", "true"); return; }
        if (select.value === "__new" && !newName.value.trim()) { newName.focus(); return; }
        close({ name, folderId: select.value === "__new" ? "" : select.value, newFolderName: select.value === "__new" ? newName.value.trim() : "", folderLabel: select.options[select.selectedIndex].textContent.replace(/^📁\s*/, "") });
      };
      function onKey(event) {
        if (event.key === "Escape") { event.preventDefault(); close(null); }
        else if (event.key === "Enter" && event.target.tagName === "INPUT") { event.preventDefault(); confirm(); }
        else if (event.key === "Tab") {
          const items = Array.from(overlay.querySelectorAll("input:not([hidden]), select, button")).filter(node => !node.closest("[hidden]"));
          const first = items[0]; const last = items[items.length - 1];
          if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
          else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
        }
      }
      document.addEventListener("keydown", onKey, true);
      overlay.addEventListener("mousedown", event => { if (event.target === overlay) close(null); });
      overlay.querySelector("#driveCancel").addEventListener("click", () => close(null));
      overlay.querySelector("#driveOk").addEventListener("click", confirm);
      overlay.querySelector("#drivePick")?.addEventListener("click", async () => {
        try {
          const picked = await pickDriveFolder(token);
          if (!picked) return;
          let option = Array.from(select.options).find(item => item.value === picked.id);
          if (!option) { option = addOption(picked.id, `📁 ${picked.name}`); select.insertBefore(option, select.querySelector('option[value="__new"]')); }
          select.value = picked.id; syncNew();
        } catch (error) { showToast(error.message || "Pemilih folder gagal dibuka."); }
      });
      nameInput.focus();
      nameInput.select();
    });
  }

  async function saveToDrive() {
    const clientId = String(window.MathSMPDrive?.clientId || "").trim();
    if (!clientId) {
      showToast("Fitur Google Drive belum diaktifkan oleh pengelola situs (Client ID belum diisi). Sementara, gunakan Unduh Word lalu unggah ke Drive.");
      return;
    }
    const button = document.getElementById("saveDrive");
    const label = button?.querySelector("span");
    const original = label?.textContent || "Simpan ke Drive";
    const setBusy = text => { if (button) button.disabled = true; if (label) label.textContent = text; };
    try {
      setBusy("Menghubungkan…");
      // Jendela masuk Google harus dibuka langsung dari klik, sebelum pekerjaan lain.
      const token = await getDriveToken(clientId);
      const [built, folders] = await Promise.all([buildWordFile(), listAppFolders(token)]);
      if (!built) return;
      if (label) label.textContent = original;
      const choice = await askDriveDestination({ title: built.title, folders, token });
      if (!choice) { showToast("Penyimpanan ke Google Drive dibatalkan."); return; }
      setBusy("Menyimpan…");
      let folderId = choice.folderId;
      let folderLabel = choice.folderLabel;
      if (choice.newFolderName) {
        const created = await driveApi(token, "files?fields=id,name", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: choice.newFolderName, mimeType: "application/vnd.google-apps.folder" }) });
        folderId = created.id;
        folderLabel = created.name || choice.newFolderName;
      }
      writeSavedFolder(folderId || "root");
      const metadata = { name: choice.name, mimeType: "application/vnd.google-apps.document" };
      if (folderId && folderId !== "root") metadata.parents = [folderId];
      const boundary = `mathsmp${Date.now().toString(36)}`;
      const body = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n--${boundary}\r\nContent-Type: text/html; charset=UTF-8\r\n\r\n${built.file}\r\n--${boundary}--`;
      const response = await fetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": `multipart/related; boundary=${boundary}` },
        body
      });
      if (response.status === 401) driveToken = { value: "", expires: 0 };
      if (!response.ok) {
        const detail = await response.json().catch(() => ({}));
        throw new Error(response.status === 404 ? "Folder tujuan tidak ditemukan. Pilih folder lain."
          : response.status === 403 && /disabled|not been used/i.test(detail?.error?.message || "") ? "Google Drive API belum diaktifkan pada proyek Google Cloud. Hubungi pengelola situs."
          : `Gagal menyimpan ke Google Drive (${response.status}). Coba lagi.`);
      }
      const saved = await response.json();
      const link = saved.webViewLink || `https://docs.google.com/document/d/${encodeURIComponent(saved.id)}/edit`;
      driveStatus(`✓ Tersimpan di Google Drive: <strong>${esc(saved.name || choice.name)}</strong> pada folder <strong>${esc(folderLabel)}</strong>. <a href="${esc(link)}" target="_blank" rel="noopener">Buka dokumen</a>`);
      showToast("Dokumen disimpan sebagai Google Dokumen di Drive Anda." + (built.figures ? " Gambar ilustrasi mungkin tidak ikut; periksa dokumennya." : ""));
    } catch (error) {
      showToast(error.message || "Gagal menyimpan ke Google Drive.");
    } finally {
      if (label) label.textContent = original;
      if (button) button.disabled = !preview.querySelector(".rg-document");
    }
  }

  (function addDriveButton() {
    if (!wordButton || !wordButton.parentElement) return;
    const button = document.createElement("button");
    button.className = "rg-small-btn rg-btn-drive";
    button.id = "saveDrive";
    button.type = "button";
    button.disabled = true;
    button.innerHTML = '<svg class="rg-ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M8.2 3h7.6l6.2 10.7-3.8 6.6H6.4L2.2 13 8.2 3zm.9 2L4.5 13l2.3 4.1h10.4l-1.9-3.3h-7.3L7.3 8.2 9.1 5z"/></svg><span>Simpan ke Drive</span>';
    wordButton.insertAdjacentElement("afterend", button);
    button.addEventListener("click", saveToDrive);
  })();

  async function copyDocumentText() {
    const doc = preview.querySelector(".rg-document");
    if (!doc) return;
    const text = doc.innerText || doc.textContent || "";
    try {
      if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(text);
      else {
        const temp = document.createElement("textarea");
        temp.value = text; temp.style.position = "fixed"; temp.style.opacity = "0";
        document.body.appendChild(temp); temp.select();
        const ok = document.execCommand("copy"); temp.remove();
        if (!ok) throw new Error("copy-command-failed");
      }
      showToast("Teks dokumen berhasil disalin.");
    } catch (_) {
      showToast("Penyalinan otomatis diblokir browser. Pilih teks dokumen lalu salin secara manual.");
    }
  }

  setupAtpReference();
  if (type === "modul") {
    ["meetings", "jpPerMeeting"].forEach(id => document.getElementById(id)?.addEventListener("input", () => { updateAllocation(); renderMeetingBlocks(); }));
    updateAllocation();
    renderMeetingBlocks();
  }
  form.addEventListener("submit", generate);
  form.addEventListener("reset", () => window.setTimeout(() => {
    aiContent = null;
    if (type === "modul") { updateAllocation(); renderMeetingBlocks(); }
    preview.className = "rg-document-placeholder";
    preview.innerHTML = `<div><span>▧</span><strong>Dokumen belum dibuat</strong><p>Isi formulir, lalu buat kembali kerangka dokumen.</p></div>`;
    enableActions(false);
    if (document.getElementById("driveStatus")) driveStatus("");
    if (aiReviseButton) aiReviseButton.disabled = true;
  }, 0));
  aiGenerateButton?.addEventListener("click", () => runAI("generate"));
  aiReviseButton?.addEventListener("click", () => runAI("revise"));
  // Pratinjau Modul Ajar berukuran kertas F4; diperkecil proporsional bila panel lebih sempit.
  if (type === "modul" && window.ResizeObserver) {
    const paperWidth = 215 * 96 / 25.4;
    new ResizeObserver(() => {
      const box = getComputedStyle(preview);
      const room = preview.clientWidth - parseFloat(box.paddingLeft) - parseFloat(box.paddingRight);
      if (room > 0) preview.style.setProperty("--rg-zoom", Math.min(1, room / paperWidth).toFixed(3));
    }).observe(preview);
  }

  wordButton.addEventListener("click", downloadWord);
  printButton.addEventListener("click", () => window.print());
  copyButton.addEventListener("click", copyDocumentText);
  enableActions(false);
})();
