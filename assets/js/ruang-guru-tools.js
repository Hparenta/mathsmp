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
  if (!form || !preview || !["soal", "modul", "lkpd"].includes(type)) return;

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
      ? rows.map(row => `<tr><td class="rg-mod-time">${row.time ? esc(row.time) : "—"}</td><td>${row.chip ? `<span class="rg-mod-chip">${esc(row.chip)}</span> ` : ""}${esc(row.text)}</td></tr>`).join("")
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

  function dimensionTable() {
    const planned = lines(get("dimensionPlan")).map(line => {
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

  function buildLKPDDocument() {
    const taskCount = Math.max(1, Math.min(20, Number.parseInt(get("taskCount"), 10) || 5));
    const taskType = get("taskType") || "Jawaban singkat";
    const generatedTasks = Array.isArray(aiContent?.tasks) ? aiContent.tasks : null;
    const tasks = generatedTasks
      ? generatedTasks.map((task, i) => `<tr><td style="width:38px">${i + 1}</td><td>${esc(task)}</td><td>[Ruang jawaban peserta didik]</td></tr>`).join("")
      : Array.from({length: taskCount}, (_, i) => `<tr><td style="width:38px">${i + 1}</td><td>[Tuliskan pertanyaan atau tugas ${i + 1}]</td><td>[Ruang jawaban peserta didik]</td></tr>`).join("");
    const steps = get("activity") ? `<ol>${get("activity").split(/\n+/).map(x => x.trim()).filter(Boolean).map(x => `<li>${esc(x)}</li>`).join("")}</ol>` : '<p class="rg-output-empty">[Tambahkan langkah kegiatan, satu langkah per baris]</p>';
    return `<h1>LEMBAR KERJA PESERTA DIDIK (LKPD)</h1><p class="rg-doc-subtitle">${fallback(get("subject") || "Mata Pelajaran")} · ${fallback(get("topic"))}</p>${metaTable([["Satuan Pendidikan", get("school")], ["Nama Guru", get("teacher")], ["Kelas / Semester", `${get("className") || "…"} / ${get("semester") || "…"}`], ["Alokasi Waktu", get("allocation")], ["Bentuk Kerja", get("grouping")], ["Dimensi Profil Lulusan", get("dimensions")]])}${section("A. Capaian Pembelajaran (CP)", paragraphs(get("cp")))}${section("B. Acuan Tujuan Pembelajaran (TP)", paragraphs(get("mainObjective")))}${section("C. Tujuan Kegiatan / Tujuan Pembelajaran Khusus (TPK)", paragraphs(get("objective")))}${section("D. Alat, Bahan, dan Sumber Belajar", paragraphs(get("materials")))}${section("E. Informasi / Stimulus", paragraphs(get("stimulus")))}${section("F. Petunjuk Pengerjaan", paragraphs(get("instructions")))}${section("G. Langkah Kegiatan", steps)}${section("H. Tugas dan Pertanyaan", `<p class="rg-doc-small">Bentuk respons: ${esc(taskType)}</p><table><thead><tr><th>No.</th><th>Tugas / Pertanyaan</th><th>Jawaban / Hasil Kerja</th></tr></thead><tbody>${tasks}</tbody></table>`)}${section("I. Kesimpulan", '<p>[Tuliskan kesimpulan berdasarkan hasil kegiatan.]</p><div class="rg-doc-answer-space"></div>')}${section("J. Refleksi Peserta Didik", paragraphs(get("reflection")))}<p class="rg-doc-small" style="margin-top:25px">MathSMP · Lembar kerja dapat disesuaikan dengan kebutuhan pembelajaran</p>`;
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
    showToast.timer = window.setTimeout(() => toast.classList.remove("show"), 2600);
  }

  function enableActions(enabled) {
    [wordButton, printButton, copyButton].forEach(button => { button.disabled = !enabled; });
  }

  function renderDocument(message) {
    let markup = "";
    if (type === "soal") markup = buildQuestionDocument();
    if (type === "modul") markup = buildModuleDocument();
    if (type === "lkpd") markup = buildLKPDDocument();
    preview.className = "rg-document-wrap";
    preview.innerHTML = `<article class="rg-document" contenteditable="true" spellcheck="true" aria-label="Dokumen hasil generator. Klik teks untuk menyunting.">${markup}</article>`;
    enableActions(true);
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

  function validateAIResult(result) {
    if (!result || typeof result !== "object") throw new Error("Hasil AI tidak lengkap.");
    if (type === "modul") {
      const required = Object.keys(window.MathSMPGemini.schemaFor("modul").properties);
      const missing = required.filter(key => typeof result[key] !== "string" || !result[key].trim());
      if (missing.length) throw new Error(`Hasil modul belum lengkap pada bagian: ${missing.join(", ")}. Silakan generate ulang.`);
      return result;
    }
    if (type === "lkpd") {
      const expected = Math.max(1, Math.min(20, Number.parseInt(get("taskCount"), 10) || 5));
      const fields = ["materials", "stimulus", "instructions", "activity", "reflection"];
      const missing = fields.filter(key => typeof result[key] !== "string" || !result[key].trim());
      if (missing.length) throw new Error(`Hasil LKPD belum lengkap pada bagian: ${missing.join(", ")}.`);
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
        maxOutputTokens: type === "soal" || type === "modul" ? 12000 : 9000,
        timeoutMs: 180000
      });
      const checked = validateAIResult(result);
      applyAIResult(checked);
      renderDocument(mode === "revise" ? "Revisi AI selesai. Periksa isi, fakta, dan kesesuaian dengan mata pelajaran sebelum digunakan." : "Draf AI selesai dibuat. Periksa seluruh isi, fakta, asesmen, dan kesesuaian dengan CP/TP/ATP sebelum digunakan.");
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

  function downloadWord() {
    const documentNode = preview.querySelector(".rg-document");
    if (!documentNode) return;
    const title = documentNode.querySelector("h1")?.textContent || "Dokumen MathSMP";
    const bodyHTML = documentNode.innerHTML;
    const style = `body{font-family:Arial,sans-serif;font-size:11pt;line-height:1.5;color:#17233b}h1{text-align:center;font-size:16pt;color:#14294d}h2{font-size:12pt;color:#14294d;margin-top:18px}h3{font-size:11pt;margin-top:13px}table{border-collapse:collapse;width:100%;margin:7px 0}td,th{border:1px solid #9aa8ba;padding:6px;vertical-align:top;text-align:left}th{background:#eef2f8}.rg-doc-meta{border:0}.rg-doc-meta td{border:0;padding:3px 5px}.rg-doc-subtitle{text-align:center}.rg-doc-question{margin:12px 0}.rg-doc-options{margin-left:24px}.rg-doc-answer-space{height:45px;border-bottom:1px dotted #999}.rg-mod-banner{border:0;background:#14294d}.rg-mod-banner td{border:0;background:#14294d;color:#ffffff;padding:14px 18px}.rg-mod-banner h1{color:#ffffff;margin:4px 0}.rg-mod-banner p{color:#dbe6f7;margin:2px 0;text-align:center}.rg-mod-kicker{color:#9fc0ff;font-size:8.5pt;text-align:center;letter-spacing:1px}.rg-mod-table th{background:#e6eefb;color:#14294d}.rg-mod-table thead th{background:#1f4fa3;color:#ffffff}.rg-mod-time{width:80px;text-align:center}.rg-mod-chip{background:#e6eefb;color:#1f4fa3;font-weight:bold;font-size:9pt}.rg-mod-total td{background:#f3f6fb;font-weight:bold}.rg-sign,.rg-sign td{border:0}.rg-sign td{width:50%;text-align:center;padding:4px}.rg-sign p{margin:0}`;
    const file = `<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8"><title>${esc(title)}</title><style>${style}</style></head><body>${bodyHTML}</body></html>`;
    const blob = new Blob(["\ufeff", file], {type: "application/msword;charset=utf-8"});
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${safeFileName(title)}.doc`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1200);
    showToast("Dokumen Word-compatible berhasil diunduh.");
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
