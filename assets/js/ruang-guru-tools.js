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
    return `<h1>NASKAH SOAL ${esc((get("subject") || "MATA PELAJARAN").toUpperCase())}</h1><p class="rg-doc-subtitle">${fallback(school)}${school ? "<br>" : ""}Tahun Pelajaran: [Isi tahun pelajaran]</p>${metaTable([["Mata Pelajaran", get("subject") || "Mata Pelajaran"],["Jenis Asesmen", kindLabel],["Kelas / Semester", `${get("className") || "…"} / ${get("semester") || "…"}`],["Materi", get("topic")],["Dimensi Profil Lulusan", get("dimensions")],["Nama", "........................................................"],["Hari / Tanggal", "........................................................"],["Alokasi Waktu", "........................................................"]])}${section("Capaian Pembelajaran (CP)", paragraphs(get("cp")))}${section("Tujuan Pembelajaran (TP)", paragraphs(get("mainObjective")))}${section("Tujuan Pembelajaran Khusus (TPK) / Tujuan yang Diukur", paragraphs(get("objective")))}${section("Petunjuk Pengerjaan", paragraphs(get("instruction")))}<h2>SOAL (${esc(typeLabel.toUpperCase())})</h2>${blocks}${keyPage}<p class="rg-doc-small" style="margin-top:24px;text-align:center">MathSMP · Dokumen disusun dan ditinjau oleh guru</p>`;
  }

  function buildModuleDocument() {
    const subject = get("subject") || "Mata Pelajaran";
    const opening = activityTable("Kegiatan Awal", get("opening"));
    const core = activityTable("Kegiatan Inti", get("core"));
    const closing = activityTable("Kegiatan Penutup", get("closing"));
    const parts = [opening.minutes, core.minutes, closing.minutes];
    const total = parts.every(value => value !== null) ? parts.reduce((sum, value) => sum + value, 0) : null;
    const allocation = get("allocation");
    const timeNote = total === null ? "" : `<p class="rg-doc-small">Jumlah waktu seluruh kegiatan: <strong>${total} menit</strong>${allocation ? ` (alokasi waktu: ${esc(allocation)})` : ""}.</p>`;
    const idRow = (labelA, valueA, labelB, valueB) => `<tr><th scope="row">${esc(labelA)}</th><td>${fallback(valueA)}</td><th scope="row">${esc(labelB)}</th><td>${fallback(valueB)}</td></tr>`;
    const identity = `<table class="rg-mod-table rg-mod-id"><tbody>${idRow("Satuan Pendidikan", get("school"), "Mata Pelajaran", subject)}${idRow("Penyusun", get("teacher"), "Fase / Kelas", `${get("phase") || "…"} / ${get("className") || "…"}`)}${idRow("Semester", get("semester"), "Alokasi Waktu", allocation)}<tr><th scope="row">Materi</th><td colspan="3">${fallback(get("topic"))}</td></tr></tbody></table>`;

    const banner = `<table class="rg-mod-banner"><tbody><tr><td><div class="rg-mod-kicker">PEMBELAJARAN MENDALAM · BERKESADARAN · BERMAKNA · MENGGEMBIRAKAN</div><h1>MODUL AJAR</h1><p>${esc(subject)} · Fase ${esc(get("phase") || "…")} · Kelas ${esc(get("className") || "…")}</p></td></tr></tbody></table>`;

    const identification = modSection("A. Identifikasi", kvTable([["Kesiapan, minat, dan kebutuhan belajar murid", cellList(get("prior"))]], ["Komponen", "Uraian"]) + dimensionTable());
    const design = modSection("B. Desain Pembelajaran", kvTable([
      ["Capaian Pembelajaran (CP)", cellList(get("cp"))],
      ["Tujuan Pembelajaran (TP)", cellList(get("mainObjective"))],
      ["Tujuan Pembelajaran Khusus (TPK)", cellList(get("objective"))],
      ["Pemahaman Bermakna", cellList(get("understanding"))],
      ["Pertanyaan Pemantik", cellList(get("trigger"))],
      ["Praktik Pedagogis", cellList(get("model"))],
      ["Kemitraan Pembelajaran", cellList(get("partnership"))],
      ["Lingkungan Pembelajaran", cellList(get("environment"))],
      ["Pemanfaatan Digital", cellList(get("digital"))],
      ["Sumber dan Media Belajar", cellList(get("resources"))]
    ], ["Komponen", "Uraian"]));
    const experience = modSection("C. Pengalaman Belajar (Langkah-Langkah Pembelajaran)", `<p class="rg-doc-small">Urutan pengalaman belajar: <strong>Memahami → Mengaplikasi → Merefleksi</strong>. Prinsip yang diwujudkan: <strong>Berkesadaran</strong>, <strong>Bermakna</strong>, <strong>Menggembirakan</strong>.</p>${opening.html}${core.html}${closing.html}${timeNote}`);
    const assessment = modSection("D. Asesmen", `${kvTable([
      ["Asesmen Awal (di awal pembelajaran)", cellList(get("assessmentInitial"))],
      ["Asesmen Formatif (selama proses)", cellList(get("assessmentFormative"))],
      ["Asesmen Sumatif", cellList(get("assessmentSummative"))]
    ], ["Jenis asesmen", "Teknik, instrumen, dan kriteria ketercapaian"])}<h3 class="rg-mod-h3">Rubrik Penilaian</h3>${rubricTable(get("rubric"))}<p class="rg-doc-small">Asesmen formatif digunakan untuk umpan balik dan tidak dipakai langsung sebagai nilai rapor.</p>`);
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
      ["Tujuan Pembelajaran Khusus (TPK)", cellList(get("objective"))]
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

    function updateTopics() {
      const record = activeRecord();
      resetSelect(topicSelect, record ? "Pilih pokok bahasan…" : "Pilih referensi ATP terlebih dahulu");
      resetSelect(subtopicSelect, "Pilih pokok bahasan terlebih dahulu");
      if (topicSelect) topicSelect.disabled = !record;
      if (subtopicSelect) subtopicSelect.disabled = true;
      currentTopics = [];
      currentSubtopics = [];
      if (!record) return;
      if (topicField) topicField.value = "";
      if (mainObjectiveField) mainObjectiveField.value = "";
      if (objectiveField) objectiveField.value = "";
      if (dimensionsField) dimensionsField.value = "";
      if (allocationField) allocationField.value = "";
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
      resetSelect(subtopicSelect, topic ? "Pilih subpokok bahasan / TPK…" : "Pilih pokok bahasan terlebih dahulu");
      currentSubtopics = topic && Array.isArray(topic.subPokokBahasan) ? topic.subPokokBahasan : [];
      if (subtopicSelect) subtopicSelect.disabled = !topic || !currentSubtopics.length;
      if (!topic) return;
      if (topicField) topicField.value = topic.materi || "";
      if (mainObjectiveField) mainObjectiveField.value = topic.tp || "";
      if (objectiveField) objectiveField.value = "";
      if (dimensionsField) dimensionsField.value = "";
      if (allocationField) allocationField.value = "";
      currentSubtopics.forEach((sub, subIndex) => {
        const option = document.createElement("option");
        option.value = String(subIndex);
        option.textContent = `${sub.materi}${sub.jpTotal ? ` (${sub.jpTotal} JP)` : ""}`;
        subtopicSelect.appendChild(option);
      });
      if (!currentSubtopics.length && objectiveField) objectiveField.value = "";
    }

    function applySubtopic() {
      const index = Number.parseInt(subtopicSelect?.value, 10);
      const sub = Number.isInteger(index) ? currentSubtopics[index] : null;
      const topicIndex = Number.parseInt(topicSelect?.value, 10);
      const topic = Number.isInteger(topicIndex) ? currentTopics[topicIndex] : null;
      if (!sub || !topic) return;
      if (topicField) topicField.value = `${topic.materi} — ${sub.materi}`;
      if (objectiveField) objectiveField.value = sub.tujuan || "";
      if (dimensionsField) dimensionsField.value = sub.dimensi || "";
      if (allocationField) {
        const parts = [];
        if (sub.jpTPK) parts.push(`${sub.jpTPK} JP TPK`);
        if (sub.jpUH) parts.push(`${sub.jpUH} JP UH`);
        const total = sub.jpTotal || sub.jpTPK;
        allocationField.value = parts.length ? `${parts.join(" + ")}${total ? ` = ${total} JP total` : ""}` : (total ? `${total} JP` : "");
      }
      // Pada generator IKTP/KKTP, jumlah pertemuan disarankan dari JP TPK (guru tetap dapat mengubahnya).
      const meetingsField = document.getElementById("meetings");
      const jpPerMeetingField = document.getElementById("jpPerMeeting");
      if (meetingsField && jpPerMeetingField && Number(sub.jpTPK) > 0) {
        const perMeeting = boundedInt(jpPerMeetingField.value, 1, 6, 2);
        meetingsField.value = String(Math.max(1, Math.min(10, Math.ceil(Number(sub.jpTPK) / perMeeting))));
      }
      showToast("TP dan TPK dari ATP diterapkan. Periksa kembali sebelum membuat dokumen.");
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
        : `Belum ada ATP untuk ${subjectName || "mata pelajaran ini"} — isi CP, TP, dan TPK manual`;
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
        // Jangan biarkan TP/TPK dari ATP Matematika terbawa ke mata pelajaran lain.
        [topicField, mainObjectiveField, objectiveField, dimensionsField, allocationField].forEach(node => {
          if (node) node.value = "";
        });
      }
      updateTopics();
    }

    atpSelect.addEventListener("change", () => {
      const record = activeRecord();
      if (record && phaseField) phaseField.value = record.fase || "D";
      updateTopics();
      if (!record) showToast("Mode manual dipilih. Isi CP, TP, TPK, dan materi sesuai mata pelajaran.");
    });
    if (classField) classField.addEventListener("change", updateTopics);
    if (semesterField) semesterField.addEventListener("change", updateTopics);
    if (topicSelect) topicSelect.addEventListener("change", updateSubtopics);
    if (subtopicSelect) subtopicSelect.addEventListener("change", applySubtopic);
    if (subjectField) subjectField.addEventListener("change", () => refreshATPOptions(true));
    form.addEventListener("reset", () => window.setTimeout(() => {
      if (atpSelect) atpSelect.value = "";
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
    [wordButton, printButton, copyButton].forEach(button => { button.disabled = !enabled; });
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
      const keys = ["subject", "className", "semester", "topic", "cp", "mainObjective", "objective", "dimensions", "allocation", "model", "trigger", "understanding", "dimensionPlan", "core", "assessmentFormative", "rubric"];
      const summary = {};
      keys.forEach(key => { summary[key] = get(key); });
      window.localStorage.setItem(MODULE_STORE, JSON.stringify(summary));
    } catch (error) { /* penyimpanan boleh gagal */ }
  }
  function moduleSummaryText(m) {
    const part = (label, value) => (value ? `${label}: ${value}` : "");
    return [part("Materi", m.topic), part("Tujuan Pembelajaran (TP)", m.mainObjective), part("TPK", m.objective), part("Dimensi Profil Lulusan", m.dimensions), part("Praktik pedagogis / model dan sintaks", m.model), part("Pemahaman bermakna", m.understanding), part("Pertanyaan pemantik", m.trigger), part("Penguatan dimensi", m.dimensionPlan), part("Kegiatan inti pada modul", m.core), part("Asesmen formatif", m.assessmentFormative), part("Rubrik", m.rubric)].filter(Boolean).join("\n");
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

  function validateAIResult(result) {
    if (!result || typeof result !== "object") throw new Error("Hasil AI tidak lengkap.");
    if (type === "modul") {
      const required = Object.keys(window.MathSMPGemini.schemaFor("modul").properties);
      const missing = required.filter(key => typeof result[key] !== "string" || !result[key].trim());
      if (missing.length) throw new Error(`Hasil modul belum lengkap pada bagian: ${missing.join(", ")}. Silakan generate ulang.`);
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
      Object.keys(window.MathSMPGemini.schemaFor("modul").properties).forEach(key => setFieldValue(key, result[key]));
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
      const prompt = window.MathSMPGemini.buildPrompt(type, data, mode, previousText, aiRevisionPrompt?.value || "");
      const result = await window.MathSMPGemini.generate(prompt, window.MathSMPGemini.schemaFor(type), {
        maxOutputTokens: 12000,
        timeoutMs: 180000
      });
      const checked = validateAIResult(result);
      applyAIResult(checked);
      const uncoveredNote = type === "iktp" && checked.uncovered && checked.uncovered.length
        ? ` Perhatian: IKTP ${checked.uncovered.join(", ")} belum diukur oleh butir mana pun; minta revisi AI atau lengkapi butirnya.`
        : "";
      renderDocument((mode === "revise" ? "Revisi AI selesai. Periksa isi, fakta, dan kesesuaian dengan mata pelajaran sebelum digunakan." : "Draf AI selesai dibuat. Periksa seluruh isi, fakta, asesmen, dan kesesuaian dengan CP/TP/ATP sebelum digunakan.") + uncoveredNote);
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

  async function downloadWord() {
    const documentNode = preview.querySelector(".rg-document");
    if (!documentNode) return;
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
    // IKTP/KKTP dicetak pada kertas folio (F4, 21,5 × 33 cm); jenis dokumen lain tetap memakai pengaturan bawaan.
    const folio = type === "iktp";
    const extraStyle = `.rg-ik-c{text-align:center}.rg-ik-banner h1{letter-spacing:2px}.rg-output-empty{color:#8a6d1d}${folio ? "@page WordSection1{size:21.5cm 33cm;margin:2cm}div.WordSection1{page:WordSection1}" : ""}`;
    const htmlOpen = folio ? '<html lang="id" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">' : '<html lang="id">';
    const file = `<!DOCTYPE html>${htmlOpen}<head><meta charset="UTF-8"><title>${esc(title)}</title><style>${style}${extraStyle}</style></head><body>${folio ? `<div class="WordSection1">${bodyHTML}</div>` : bodyHTML}</body></html>`;
    const blob = new Blob(["﻿", file], {type: "application/msword;charset=utf-8"});
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${safeFileName(title)}.doc`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1200);
    showToast(targets.length ? "Dokumen Word diunduh. Jika gambar tidak tampil di Word, gunakan Cetak / PDF." : "Dokumen Word-compatible berhasil diunduh.");
  }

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
  form.addEventListener("submit", generate);
  form.addEventListener("reset", () => window.setTimeout(() => {
    aiContent = null;
    preview.className = "rg-document-placeholder";
    preview.innerHTML = `<div><span>▧</span><strong>Dokumen belum dibuat</strong><p>Isi formulir, lalu buat kembali kerangka dokumen.</p></div>`;
    enableActions(false);
    if (aiReviseButton) aiReviseButton.disabled = true;
  }, 0));
  aiGenerateButton?.addEventListener("click", () => runAI("generate"));
  aiReviseButton?.addEventListener("click", () => runAI("revise"));
  wordButton.addEventListener("click", downloadWord);
  printButton.addEventListener("click", () => window.print());
  copyButton.addEventListener("click", copyDocumentText);
  enableActions(false);
})();
