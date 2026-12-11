/*
 * MathSMP BYOK — AI gratis untuk Ruang Guru (Google Gemini, Groq, OpenRouter)
 *
 * Guru memakai API Key milik sendiri. Permintaan dikirim langsung dari browser ke
 * penyedia yang dipilih; kunci tidak pernah ditulis ke sumber website/GitHub.
 * Secara default kunci hanya disimpan di sessionStorage. Dengan opt-in eksplisit,
 * kunci dapat diingat di localStorage pada perangkat pribadi yang tepercaya.
 *
 * Catatan teknis:
 * - Gemini memakai endpoint stabil models/{model}:generateContent (bukan Interactions API beta)
 *   dan hanya menawarkan model yang tercantum gratis pada tabel harga resmi Google.
 * - Jika satu model penuh/ditolak (404, 429, 5xx), model gratis berikutnya dicoba otomatis.
 * - Groq dan OpenRouter memakai format OpenAI-compatible (chat/completions).
 * - Nama global lama window.MathSMPGemini dipertahankan agar ruang-guru-tools.js tetap bekerja.
 */
(() => {
  "use strict";

  const PROVIDER_STORE = "mathsmp_ai_provider";
  const DEFAULT_PROVIDER = "gemini";
  const MAX_MODEL_ATTEMPTS = 4;

  const PROVIDERS = {
    gemini: {
      id: "gemini",
      kind: "gemini",
      name: "Google Gemini",
      label: "Google Gemini (disarankan)",
      keyLabel: "Gemini API Key",
      placeholder: "Tempel API Key Gemini di sini",
      keyUrl: "https://aistudio.google.com/api-keys",
      keyLinkText: "Buat API Key di Google AI Studio ↗",
      maxTokens: 16384,
      // Model yang tercantum "Free of charge" pada tabel harga resmi Gemini API.
      models: [
        { id: "gemini-3.5-flash", label: "Gemini 3.5 Flash — gratis (utama)" },
        { id: "gemini-3.1-flash-lite", label: "Gemini 3.1 Flash-Lite — gratis (ringan)" },
        { id: "gemini-2.5-flash", label: "Gemini 2.5 Flash — gratis" },
        { id: "gemini-2.5-flash-lite", label: "Gemini 2.5 Flash-Lite — gratis" }
      ],
      steps: [
        'Buka <a href="https://aistudio.google.com/api-keys" target="_blank" rel="noopener noreferrer">aistudio.google.com/api-keys</a> dan masuk dengan akun Google (Gmail).',
        'Klik <strong>Create API key</strong>. Bila diminta memilih proyek, pilih proyek yang ada atau buat proyek baru (nama bebas).',
        'Salin kunci yang muncul (klik ikon salin), lalu tempel pada kolom <strong>API Key</strong> di atas.',
        'Klik <strong>Uji koneksi</strong>. Jangan mengaktifkan billing/Paid Tier bila ingin tetap gratis.'
      ],
      note: "Kuota gratis Gemini dihitung per model dan per proyek, lalu direset tiap tengah malam waktu Pasifik. Jika satu model habis kuotanya, MathSMP otomatis mencoba model gratis lain pada daftar.",
      privacy: 'Google menyatakan konten pada Free Tier dapat dipakai untuk meningkatkan produknya. Periksa <a href="https://ai.google.dev/gemini-api/docs/pricing" target="_blank" rel="noopener noreferrer">harga dan ketentuan resmi Gemini API</a> serta penggunaan di AI Studio. Jangan mengaktifkan Paid Tier/billing bila ingin tetap gratis.',
      quotaHint: "Kuota harian Gemini direset tiap tengah malam waktu Pasifik (sekitar sore hari WITA). Coba lagi nanti atau ganti penyedia ke Groq/OpenRouter."
    },
    groq: {
      id: "groq",
      kind: "openai",
      name: "Groq",
      label: "Groq (sangat cepat)",
      keyLabel: "Groq API Key",
      placeholder: "Tempel API Key Groq (diawali gsk_)",
      keyUrl: "https://console.groq.com/keys",
      keyLinkText: "Buat API Key di Groq Console ↗",
      endpoint: "https://api.groq.com/openai/v1/chat/completions",
      maxTokensField: "max_completion_tokens",
      // Batas token per menit pada paket gratis Groq kecil, jadi keluaran dibatasi.
      maxTokens: 4500,
      models: [
        { id: "llama-3.3-70b-versatile", label: "Llama 3.3 70B — gratis" },
        { id: "openai/gpt-oss-120b", label: "GPT-OSS 120B — gratis" },
        { id: "openai/gpt-oss-20b", label: "GPT-OSS 20B — gratis (ringan)" }
      ],
      steps: [
        'Buka <a href="https://console.groq.com/keys" target="_blank" rel="noopener noreferrer">console.groq.com/keys</a> lalu daftar atau masuk (Google, GitHub, atau email).',
        'Klik <strong>Create API Key</strong>, beri nama bebas (misalnya <em>mathsmp</em>), lalu klik <strong>Submit</strong>.',
        'Salin kunci yang diawali <code>gsk_</code> — kunci hanya ditampilkan sekali. Tempel pada kolom <strong>API Key</strong> di atas.',
        'Klik <strong>Uji koneksi</strong>.'
      ],
      note: "Groq sangat cepat, tetapi batas token per menit pada paket gratis kecil. Buat sekitar 10 soal atau kurang untuk satu permintaan. Modul ajar yang lengkap dan naskah soal panjang lebih aman dibuat dengan Gemini; jika hasil terpotong atau muncul pesan batas, kurangi jumlah soal/tugas.",
      privacy: 'Kuota gratis Groq terbatas dan dapat berubah; lihat <a href="https://console.groq.com/docs/rate-limits" target="_blank" rel="noopener noreferrer">Rate Limits Groq</a>. Periksa kebijakan data Groq sebelum mengirim materi.',
      quotaHint: "Batas permintaan/token Groq tercapai. Tunggu satu menit, kurangi jumlah soal, atau coba lagi besok."
    },
    openrouter: {
      id: "openrouter",
      kind: "openai",
      name: "OpenRouter",
      label: "OpenRouter (banyak model gratis)",
      keyLabel: "OpenRouter API Key",
      placeholder: "Tempel API Key OpenRouter (diawali sk-or-)",
      keyUrl: "https://openrouter.ai/keys",
      keyLinkText: "Buat API Key di OpenRouter ↗",
      endpoint: "https://openrouter.ai/api/v1/chat/completions",
      modelsEndpoint: "https://openrouter.ai/api/v1/models",
      maxTokensField: "max_tokens",
      maxTokens: 8000,
      // Cadangan jika daftar model gratis terbaru tidak dapat dimuat.
      models: [
        { id: "meta-llama/llama-3.3-70b-instruct:free", label: "Llama 3.3 70B Instruct — gratis" },
        { id: "openai/gpt-oss-120b:free", label: "GPT-OSS 120B — gratis" }
      ],
      steps: [
        'Buka <a href="https://openrouter.ai/" target="_blank" rel="noopener noreferrer">openrouter.ai</a> lalu daftar atau masuk (Google atau GitHub).',
        'Buka <a href="https://openrouter.ai/keys" target="_blank" rel="noopener noreferrer">openrouter.ai/keys</a>, klik <strong>Create API Key</strong>, beri nama bebas, lalu klik <strong>Create</strong>.',
        'Salin kunci yang diawali <code>sk-or-</code> dan tempel pada kolom <strong>API Key</strong> di atas.',
        'Pilih model yang berakhiran <code>:free</code>, lalu klik <strong>Uji koneksi</strong>. Bila muncul pesan tentang kebijakan data (data policy), buka <a href="https://openrouter.ai/settings/privacy" target="_blank" rel="noopener noreferrer">openrouter.ai/settings/privacy</a> dan izinkan penggunaan model gratis.'
      ],
      note: "Model gratis OpenRouter dibatasi 20 permintaan per menit dan 50 permintaan per hari (menjadi 1.000 per hari bila akun pernah top-up kredit minimal 10; top-up tidak wajib). Daftar model gratis dimuat otomatis dan dapat berubah.",
      privacy: 'Model gratis OpenRouter dijalankan oleh penyedia pihak ketiga; prompt dapat dicatat atau dipakai sesuai kebijakan model tersebut. Periksa <a href="https://openrouter.ai/settings/privacy" target="_blank" rel="noopener noreferrer">pengaturan privasi OpenRouter</a>.',
      quotaHint: "Batas model gratis OpenRouter tercapai (20 permintaan/menit, 50/hari). Tunggu sebentar, coba model lain, atau ganti penyedia."
    }
  };

  const byId = id => document.getElementById(id);
  let keyInput, modelInput, modelSelect, connectButton, disconnectButton, toggleButton,
    rememberCheckbox, statusNode, providerSelect, guideNode;
  let providerId = DEFAULT_PROVIDER;

  /* ---------- Penyimpanan ---------- */
  function readFrom(storageName, key) {
    try { return window[storageName].getItem(key) || ""; }
    catch (_) { return ""; }
  }
  function writeTo(storageName, key, value) {
    try { window[storageName].setItem(key, value); return true; }
    catch (_) { return false; }
  }
  function removeFrom(storageName, key) {
    try { window[storageName].removeItem(key); } catch (_) { /* penyimpanan tidak tersedia */ }
  }
  const readSession = key => readFrom("sessionStorage", key);
  const writeSession = (key, value) => writeTo("sessionStorage", key, value);
  const removeSession = key => removeFrom("sessionStorage", key);
  const readDevice = key => readFrom("localStorage", key);
  const writeDevice = (key, value) => writeTo("localStorage", key, value);
  const removeDevice = key => removeFrom("localStorage", key);

  const provider = () => PROVIDERS[providerId] || PROVIDERS[DEFAULT_PROVIDER];

  // Nama penyimpanan Gemini sengaja sama dengan versi lama agar kunci tersimpan tetap terbaca.
  function storeNames(id = providerId) {
    return {
      keySession: `mathsmp_${id}_api_key_session`,
      keyDevice: `mathsmp_${id}_api_key_device`,
      modelSession: `mathsmp_${id}_model_session`,
      modelDevice: `mathsmp_${id}_model_device`
    };
  }

  function cleanKey(value) {
    return String(value || "")
      .replace(/[\s​-‍﻿]+/g, "")
      .replace(/^["'“”‘’`]+|["'“”‘’`]+$/g, "");
  }

  function storedKey(id = providerId) {
    const names = storeNames(id);
    return cleanKey(readDevice(names.keyDevice) || readSession(names.keySession));
  }

  function currentKey() {
    return cleanKey(keyInput?.value) || storedKey();
  }

  function modelIds(p = provider()) {
    return p.models.map(model => model.id);
  }

  function currentModel() {
    const typed = String(modelInput?.value || "").trim();
    return typed || String(modelSelect?.value || "").trim() || provider().models[0].id;
  }

  function saveCredentials(key, model) {
    const names = storeNames();
    const knownModel = modelIds().includes(model);
    if (rememberCheckbox?.checked) {
      const keySaved = writeDevice(names.keyDevice, key);
      const modelSaved = knownModel ? writeDevice(names.modelDevice, model) : true;
      if (keySaved && modelSaved) {
        removeSession(names.keySession);
        removeSession(names.modelSession);
        return "perangkat";
      }
      // Jika penyimpanan persisten tidak tersedia, simpan untuk tab ini saja.
      writeSession(names.keySession, key);
      if (knownModel) writeSession(names.modelSession, model);
      return "sesi";
    }
    removeDevice(names.keyDevice);
    removeDevice(names.modelDevice);
    const keySaved = writeSession(names.keySession, key);
    if (knownModel) writeSession(names.modelSession, model);
    return keySaved ? "sesi" : "form";
  }

  function setStatus(message, state = "info") {
    if (!statusNode) return;
    statusNode.textContent = message;
    statusNode.dataset.state = state;
  }

  /* ---------- Validasi kunci ---------- */
  function detectKeyProvider(key) {
    if (/^AIza/.test(key)) return "gemini";
    if (/^gsk_/.test(key)) return "groq";
    if (/^sk-or-/.test(key)) return "openrouter";
    if (/^sk-ant-/.test(key)) return "anthropic";
    if (/^sk-/.test(key)) return "openai";
    return "";
  }

  function keyProblem(key, p = provider()) {
    if (!/^[\x21-\x7E]+$/.test(key)) {
      return "API Key mengandung karakter yang tidak valid (misalnya spasi, tanda kutip, atau titik tiga). Salin ulang kunci dari halaman penyedia dengan tombol salin (Copy).";
    }
    const detected = detectKeyProvider(key);
    if (detected === "openai" || detected === "anthropic") {
      return "Kunci ini milik OpenAI (ChatGPT) atau Anthropic (Claude). API keduanya berbayar sehingga tidak dapat dipakai gratis di sini. Gunakan kunci Gemini, Groq, atau OpenRouter.";
    }
    if (detected && detected !== p.id) {
      return `Kunci ini tampaknya milik ${PROVIDERS[detected].name}, bukan ${p.name}. Ubah pilihan Penyedia AI atau tempel kunci yang sesuai.`;
    }
    return "";
  }

  /* ---------- Pesan error ---------- */
  function shorten(text, limit = 240) {
    const value = String(text || "").replace(/\s+/g, " ").trim();
    return value.length > limit ? `${value.slice(0, limit)}…` : value;
  }

  function rawErrorMessage(payload) {
    const error = payload?.error;
    let message = typeof error === "string" ? error : (error?.message || payload?.message || "");
    const upstream = error?.metadata?.raw;
    if (typeof upstream === "string" && upstream && !message.includes(upstream)) message = `${message} ${upstream}`;
    return String(message || "").trim();
  }

  function readableApiError(p, payload, status) {
    const message = rawErrorMessage(payload);
    const lower = message.toLowerCase();
    const detail = message ? ` Detail dari ${p.name}: ${shorten(message)}` : "";

    if (status === 0) {
      return `Tidak dapat menghubungi ${p.name}. Periksa koneksi internet, matikan pemblokir iklan/VPN yang memutus permintaan, dan buka situs melalui HTTPS (misalnya hparentaedu.web.id), bukan file lokal.`;
    }
    if (/leaked/.test(lower)) {
      return `${p.name} menonaktifkan kunci ini karena terdeteksi bocor/dipublikasikan. Buat API Key baru dan jangan menempelkannya di tempat umum.`;
    }
    if (/location is not supported|not available in your (country|region)/.test(lower)) {
      return `${p.name} tidak tersedia untuk lokasi akses saat ini.${detail}`;
    }
    if ((status === 400 || status === 401) && /api key|api_key|key not valid|invalid api|invalid_api_key|incorrect api key|user not found|no auth/.test(lower)) {
      return `API Key ${p.name} tidak valid. Salin ulang kunci dari halaman penyedia tanpa tanda kutip atau spasi tambahan.${detail}`;
    }
    if (status === 400) return `Permintaan ditolak ${p.name}.${detail || " Periksa model dan isian formulir."}`;
    if (status === 401 || status === 403) {
      return `Akses ditolak ${p.name}. Pastikan API Key benar, masih aktif, dan belum dibatasi/dicabut.${detail}`;
    }
    if (status === 402) return `Saldo atau kuota gratis ${p.name} tidak mencukupi untuk model ini. Pilih model bertanda gratis.${detail}`;
    if (status === 404) {
      const hint = p.id === "openrouter"
        ? " Jika pesannya menyebut kebijakan data (data policy), buka openrouter.ai/settings/privacy dan izinkan model gratis."
        : " Model ini mungkin tidak tersedia untuk akun Anda; pilih model lain pada daftar.";
      return `Model atau layanan tidak ditemukan di ${p.name}.${hint}${detail}`;
    }
    if (status === 413) {
      return `Permintaan terlalu besar untuk batas token ${p.name}. Kurangi jumlah soal/tugas atau panjang arahan tambahan.${detail}`;
    }
    if (status === 429) return `Kuota gratis ${p.name} habis atau permintaan terlalu cepat. ${p.quotaHint}${detail}`;
    if (status >= 500) return `Layanan ${p.name} sedang sibuk atau bermasalah (HTTP ${status}). Coba lagi beberapa saat kemudian.${detail}`;
    return `${p.name} (HTTP ${status}).${detail || " Permintaan gagal."}`;
  }

  function makeError(message, extra = {}) {
    return Object.assign(new Error(message), extra);
  }

  async function request(p, url, options, timeoutMs = 120000) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, { ...options, signal: controller.signal, cache: "no-store" });
      let body = {};
      try { body = await response.json(); } catch (_) { body = {}; }
      if (!response.ok) {
        throw makeError(readableApiError(p, body, response.status), {
          status: response.status,
          rawMessage: rawErrorMessage(body)
        });
      }
      return body;
    } catch (error) {
      if (error?.name === "AbortError") {
        throw makeError("Permintaan melewati batas waktu. Coba lagi, kurangi jumlah soal/tugas, atau pilih model yang lebih ringan.", { kind: "timeout" });
      }
      if (error instanceof TypeError) throw makeError(readableApiError(p, {}, 0), { status: 0, kind: "network" });
      throw error;
    } finally {
      window.clearTimeout(timer);
    }
  }

  /* ---------- Skema → petunjuk teks (untuk penyedia tanpa skema ketat) ---------- */
  function schemaSkeleton(schema, depth = 0) {
    const pad = "  ".repeat(depth);
    if (!schema || typeof schema !== "object") return '""';
    if (schema.type === "object") {
      const rows = Object.entries(schema.properties || {})
        .map(([key, value]) => `${pad}  "${key}": ${schemaSkeleton(value, depth + 1)}`);
      return `{\n${rows.join(",\n")}\n${pad}}`;
    }
    if (schema.type === "array") {
      return `[\n${pad}  ${schemaSkeleton(schema.items, depth + 1)},\n${pad}  ...\n${pad}]`;
    }
    if (Array.isArray(schema.enum)) return JSON.stringify(schema.enum.join(" | "));
    return JSON.stringify(`<${schema.description || "teks"}>`);
  }

  function withFormatInstruction(prompt, schema) {
    if (!schema) return prompt;
    return `${prompt}\n\nFORMAT KELUARAN (wajib): balas HANYA dengan satu objek JSON yang valid, tanpa teks lain dan tanpa pagar kode Markdown, mengikuti bentuk berikut. Teks dalam tanda < > hanyalah petunjuk isi, bukan data.\n${schemaSkeleton(schema)}`;
  }

  /* ---------- Pemanggilan per penyedia ---------- */
  function extractGeminiText(data) {
    const blocked = data?.promptFeedback?.blockReason;
    if (blocked) {
      throw makeError(`Permintaan diblokir oleh filter keamanan Gemini (${blocked}). Ubah isi atau arahan tambahan lalu coba lagi.`, { kind: "blocked" });
    }
    const candidate = data?.candidates?.[0];
    const parts = Array.isArray(candidate?.content?.parts) ? candidate.content.parts : [];
    const text = parts.filter(part => typeof part?.text === "string" && !part.thought).map(part => part.text).join("").trim();
    if (candidate?.finishReason === "MAX_TOKENS") {
      throw makeError("Keluaran terpotong karena melewati batas token. Kurangi jumlah soal/tugas atau panjang arahan, lalu coba lagi.", { kind: "truncated" });
    }
    if (!text) {
      const reason = candidate?.finishReason ? ` (alasan: ${candidate.finishReason})` : "";
      throw makeError(`Gemini tidak mengembalikan teks${reason}. Coba lagi atau pilih model lain.`, { kind: "empty" });
    }
    return text;
  }

  async function geminiRequest(p, model, prompt, schema, options, key, useSchema) {
    const generationConfig = {
      temperature: options.temperature ?? 0.35,
      maxOutputTokens: Math.min(options.maxOutputTokens ?? p.maxTokens, p.maxTokens)
    };
    if (schema) {
      generationConfig.responseMimeType = "application/json";
      if (useSchema) generationConfig.responseJsonSchema = schema;
    }
    const data = await request(p, `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig
      })
    }, options.timeoutMs || 180000);
    return extractGeminiText(data);
  }

  function extractOpenAIText(p, data) {
    const choice = data?.choices?.[0];
    if (!choice && data?.error) throw makeError(readableApiError(p, data, 500), { status: 500 });
    const content = choice?.message?.content;
    const text = (Array.isArray(content)
      ? content.map(part => (typeof part === "string" ? part : part?.text || "")).join("")
      : String(content || "")).trim();
    if (choice?.finish_reason === "length") {
      throw makeError("Keluaran terpotong karena melewati batas token. Kurangi jumlah soal/tugas atau panjang arahan, lalu coba lagi.", { kind: "truncated" });
    }
    if (!text) throw makeError(`${p.name} tidak mengembalikan teks. Coba lagi atau pilih model lain.`, { kind: "empty" });
    return text;
  }

  async function openAIRequest(p, model, prompt, schema, options, key, useOptional) {
    const body = {
      model,
      messages: [
        { role: "system", content: "Anda adalah asisten perancang pembelajaran. Balas hanya dengan satu objek JSON yang valid sesuai format yang diminta." },
        { role: "user", content: prompt }
      ],
      temperature: options.temperature ?? 0.35,
      [p.maxTokensField]: Math.min(options.maxOutputTokens ?? p.maxTokens, p.maxTokens)
    };
    if (useOptional) {
      if (schema) body.response_format = { type: "json_object" };
      if (p.id === "groq" && /^openai\/gpt-oss/.test(model)) body.reasoning_effort = "low";
    }
    const data = await request(p, p.endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify(body)
    }, options.timeoutMs || 180000);
    return extractOpenAIText(p, data);
  }

  // Jika parameter opsional (skema/format JSON) ditolak dengan HTTP 400, ulangi sekali tanpa parameter itu.
  async function runOnce(model, prompt, schema, options, key) {
    const p = provider();
    const send = optional => (p.kind === "gemini"
      ? geminiRequest(p, model, prompt, schema, options, key, optional)
      : openAIRequest(p, model, prompt, schema, options, key, optional));
    try {
      return await send(true);
    } catch (error) {
      const optionalRejected = error?.status === 400
        && !/api key|api_key|key not valid|invalid api|incorrect api key/i.test(error.rawMessage || "");
      if (optionalRejected && (schema || (p.id === "groq" && /^openai\/gpt-oss/.test(model)))) return send(false);
      throw error;
    }
  }

  const FALLBACK_STATUSES = [402, 404, 429, 500, 502, 503, 504];
  const canTryNext = error => FALLBACK_STATUSES.includes(error?.status) || error?.kind === "format" || error?.kind === "empty";

  function modelCandidates() {
    const first = currentModel();
    const rest = modelIds().filter(id => id !== first);
    return [first, ...rest].slice(0, MAX_MODEL_ATTEMPTS);
  }

  // Menjalankan task(model) dengan model utama lalu model gratis cadangan bila terkena batas/gangguan.
  async function withFallback(task) {
    const failed = [];
    let lastError = null;
    for (const model of modelCandidates()) {
      try {
        const value = await task(model);
        return { value, model, failed };
      } catch (error) {
        lastError = error;
        failed.push({ model, error });
        if (!canTryNext(error)) throw error;
      }
    }
    if (failed.length > 1 && lastError) {
      lastError.message = `${lastError.message} (Model yang sudah dicoba: ${failed.map(item => item.model).join(", ")}.)`;
    }
    throw lastError || new Error("Semua model gratis gagal dipakai.");
  }

  function adoptModel(model) {
    if (modelInput) modelInput.value = model;
    syncModelSelect();
  }

  /* ---------- Tampilan panel ---------- */
  function syncModelSelect() {
    if (!modelSelect || !modelInput) return;
    const value = String(modelInput.value || "").trim();
    modelSelect.value = modelIds().includes(value) ? value : "__custom";
  }

  function populateModels(selectedId) {
    const p = provider();
    if (modelSelect) {
      modelSelect.innerHTML = "";
      p.models.forEach(model => {
        const option = document.createElement("option");
        option.value = model.id;
        option.textContent = model.label;
        modelSelect.appendChild(option);
      });
      const custom = document.createElement("option");
      custom.value = "__custom";
      custom.textContent = "Model lain (ketik pada Model ID)";
      modelSelect.appendChild(custom);
    }
    if (modelInput) {
      modelInput.value = selectedId && (modelIds(p).includes(selectedId) || selectedId === modelInput.value)
        ? selectedId
        : p.models[0].id;
    }
    syncModelSelect();
  }

  function renderGuide() {
    const p = provider();
    const link = byId("aiKeyLink");
    if (link) { link.href = p.keyUrl; link.textContent = p.keyLinkText; }
    const label = byId("aiKeyLabel");
    if (label) label.textContent = p.keyLabel;
    if (keyInput) keyInput.placeholder = p.placeholder;
    if (connectButton) connectButton.textContent = `Uji koneksi ${p.name}`;
    const steps = byId("aiKeySteps");
    if (steps) steps.innerHTML = p.steps.map(step => `<li>${step}</li>`).join("");
    const note = byId("aiProviderNote");
    if (note) note.textContent = p.note;
    const guideTitle = byId("aiGuideTitle");
    if (guideTitle) guideTitle.textContent = `Cara mendapatkan API Key ${p.name} (gratis)`;
    const privacy = byId("aiProviderPrivacy");
    if (privacy) privacy.innerHTML = p.privacy;
  }

  function panelHTML() {
    const options = Object.values(PROVIDERS)
      .map(item => `<option value="${item.id}">${item.label}</option>`).join("");
    return `
  <div class="rg-ai-setup-head">
    <div><span class="rg-ai-kicker">✦ AI GRATIS · API KEY MILIK SENDIRI</span><h2 id="geminiSetupTitle">Hubungkan AI</h2><p>Pilih penyedia AI gratis, tempel API Key milik Anda, lalu uji koneksi. Panduan mengambil API Key ada di bawah kolom isian.</p></div>
    <a class="rg-ai-key-link" id="aiKeyLink" href="https://aistudio.google.com/api-keys" target="_blank" rel="noopener noreferrer">Buat API Key ↗</a>
  </div>
  <div class="rg-ai-config-grid rg-ai-free-grid">
    <div class="rg-ai-config-field"><label for="aiProvider">Penyedia AI</label><select id="aiProvider">${options}</select></div>
    <div class="rg-ai-config-field rg-ai-key-field"><label for="geminiApiKey" id="aiKeyLabel">API Key</label><div class="rg-ai-key-control"><input id="geminiApiKey" type="password" autocomplete="off" spellcheck="false" placeholder="Tempel API Key Anda di sini"><button type="button" id="geminiToggleKey" class="rg-ai-quiet-btn">Lihat</button></div></div>
    <div class="rg-ai-config-field"><label for="geminiModelSelect">Model (gratis)</label><select id="geminiModelSelect"></select></div>
    <div class="rg-ai-config-field"><label for="geminiModel">Model ID</label><input id="geminiModel" autocomplete="off" spellcheck="false"></div>
  </div>
  <details class="rg-ai-guide" id="aiKeyGuide">
    <summary id="aiGuideTitle">Cara mendapatkan API Key (gratis)</summary>
    <div class="rg-ai-guide-body">
      <ol id="aiKeySteps"></ol>
      <p class="rg-ai-guide-note" id="aiProviderNote"></p>
      <p class="rg-ai-guide-note">Cara memasukkan kunci: tempel pada kolom <strong>API Key</strong>, klik <strong>Uji koneksi</strong>, tunggu pesan hijau “Terhubung”, lalu klik tombol <strong>Buat soal dengan AI</strong>. Model dapat diganti; Model ID boleh diketik manual bila penyedia menambah model gratis baru.</p>
    </div>
  </details>
  <div class="rg-ai-remember"><label for="geminiRememberKey"><input id="geminiRememberKey" type="checkbox"> <span><strong>Ingat perangkat ini</strong><small>Simpan API Key di browser perangkat pribadi agar tidak perlu memasukkannya lagi.</small></span></label></div>
  <div class="rg-ai-config-actions"><button type="button" class="rg-action-btn rg-action-primary" id="geminiConnect">Uji koneksi</button><button type="button" class="rg-action-btn rg-action-secondary" id="geminiDisconnect">Hapus kunci</button><span id="geminiStatus" class="rg-ai-status" data-state="info" role="status" aria-live="polite">Belum terhubung. Masukkan API Key, lalu uji koneksi.</span></div>
  <div class="rg-ai-privacy"><strong>Keamanan, biaya, dan privasi — baca sebelum menghubungkan:</strong>
    <ul>
      <li>Kunci diketik langsung di browser Anda dan dikirim hanya ke penyedia yang dipilih melalui HTTPS. Kunci tidak ditulis ke file website atau GitHub.</li>
      <li>Secara default kunci disimpan hanya pada sesi tab. Jika “Ingat perangkat ini” dicentang, kunci disimpan di <code>localStorage</code> browser dalam bentuk yang dapat dibaca oleh skrip pada origin yang sama dan orang yang menguasai profil browser/Developer Tools. Gunakan hanya pada komputer pribadi yang terlindungi; jangan aktifkan pada komputer sekolah/umum atau perangkat bersama. Tombol Hapus kunci menghapus kunci penyedia yang sedang dipilih pada browser ini.</li>
      <li>API Key adalah kredensial pribadi. Jangan bagikan, tempelkan ke chat, atau masukkan ke file GitHub. Jika diduga bocor, hapus/nonaktifkan kunci tersebut di situs penyedia dan buat yang baru.</li>
      <li id="aiProviderPrivacy"></li>
      <li>Jangan kirim nama/NISN, nilai, data pribadi siswa, dokumen rahasia sekolah, atau informasi sensitif lainnya.</li>
      <li>API ChatGPT (OpenAI) dan Claude (Anthropic) berbayar dan butuh saldo, sehingga tidak termasuk pilihan gratis. Langganan ChatGPT/Claude pada aplikasi tidak menyediakan API Key.</li>
      <li>Hasil AI adalah draf. Guru tetap harus memeriksa kesesuaian kurikulum, fakta, kunci jawaban, pembahasan, dan kelayakan aktivitas sebelum digunakan.</li>
    </ul>
  </div>`;
  }

  function renderPanel() {
    const section = document.querySelector("section.rg-ai-setup");
    if (!section) return false;
    section.innerHTML = panelHTML();
    keyInput = byId("geminiApiKey");
    modelInput = byId("geminiModel");
    modelSelect = byId("geminiModelSelect");
    connectButton = byId("geminiConnect");
    disconnectButton = byId("geminiDisconnect");
    toggleButton = byId("geminiToggleKey");
    rememberCheckbox = byId("geminiRememberKey");
    statusNode = byId("geminiStatus");
    providerSelect = byId("aiProvider");
    guideNode = byId("aiKeyGuide");
    return true;
  }

  /* ---------- Daftar model gratis OpenRouter (dimuat otomatis) ---------- */
  async function refreshOpenRouterModels() {
    const p = PROVIDERS.openrouter;
    if (p.liveLoaded || !p.modelsEndpoint) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch(p.modelsEndpoint, { signal: controller.signal, cache: "no-store" });
      if (!response.ok) return;
      const json = await response.json();
      const preferred = /gpt-oss|llama-3\.3|gemma|qwen3|mistral|deepseek/i;
      const excluded = /coder|vision|-vl|image|audio|embed|guard|safeguard|lyria|nano/i;
      const list = (Array.isArray(json?.data) ? json.data : [])
        .filter(model => typeof model?.id === "string" && /:free$/.test(model.id) && !excluded.test(model.id)
          && (model.context_length || 0) >= 16000
          && (!model.architecture?.output_modalities || model.architecture.output_modalities.includes("text")))
        .sort((a, b) => (preferred.test(b.id) - preferred.test(a.id)) || ((b.context_length || 0) - (a.context_length || 0)))
        .slice(0, 8)
        .map(model => ({ id: model.id, label: String(model.name || model.id).replace(/\s*\(free\)\s*$/i, "") + " — gratis" }));
      if (list.length < 2) return;
      p.models = list;
      p.liveLoaded = true;
      if (providerId === "openrouter") {
        const keep = String(modelInput?.value || "").trim();
        populateModels(list.some(model => model.id === keep) ? keep : list[0].id);
      }
    } catch (_) {
      /* tetap memakai daftar cadangan */
    } finally {
      window.clearTimeout(timer);
    }
  }

  function loadProvider(id, announce = false) {
    providerId = PROVIDERS[id] ? id : DEFAULT_PROVIDER;
    if (providerSelect) providerSelect.value = providerId;
    if (!writeDevice(PROVIDER_STORE, providerId)) writeSession(PROVIDER_STORE, providerId);
    const p = provider();
    const names = storeNames();
    const deviceKey = cleanKey(readDevice(names.keyDevice));
    const sessionKey = cleanKey(readSession(names.keySession));
    const savedModel = readDevice(names.modelDevice) || readSession(names.modelSession);
    renderGuide();
    populateModels(savedModel);
    if (keyInput) { keyInput.value = deviceKey || sessionKey || ""; keyInput.type = "password"; }
    if (toggleButton) toggleButton.textContent = "Lihat";
    if (rememberCheckbox) rememberCheckbox.checked = Boolean(deviceKey);
    if (guideNode) guideNode.open = !(deviceKey || sessionKey);
    if (deviceKey) {
      setStatus(`API Key ${p.name} tersimpan pada perangkat ini. Klik Uji koneksi untuk memastikan kunci masih berlaku.`, "info");
    } else if (sessionKey) {
      setStatus(`API Key ${p.name} sesi ditemukan. Kunci akan hilang ketika sesi tab berakhir.`, "info");
    } else {
      setStatus(announce
        ? `Penyedia diganti ke ${p.name}. Ikuti panduan di bawah untuk mengambil API Key, lalu uji koneksi.`
        : `Belum terhubung. Ikuti panduan di bawah untuk mengambil API Key ${p.name}, lalu klik Uji koneksi.`, "info");
    }
    if (p.id === "openrouter") refreshOpenRouterModels();
  }

  /* ---------- Uji koneksi ---------- */
  async function testConnection() {
    const p = provider();
    const key = currentKey();
    if (!key) {
      setStatus(`Masukkan API Key ${p.name} terlebih dahulu.`, "error");
      keyInput?.focus();
      return false;
    }
    const problem = keyProblem(key, p);
    if (problem) {
      setStatus(problem, "error");
      keyInput?.focus();
      return false;
    }
    if (connectButton) {
      connectButton.disabled = true;
      connectButton.textContent = "Menguji koneksi…";
    }
    setStatus(`Menguji API Key pada ${p.name}…`, "loading");
    try {
      const { value, model, failed } = await withFallback(async candidate => {
        const text = await runOnce(candidate, "Balas hanya dengan satu kata: OK", null, {
          temperature: 0,
          maxOutputTokens: 1024,
          timeoutMs: 45000
        }, key);
        if (!text) throw makeError("Model tidak menghasilkan respons uji.", { kind: "empty" });
        return text;
      });
      if (!value) throw new Error("API Key diterima tetapi model tidak menghasilkan respons uji.");
      if (failed.length) adoptModel(model);

      const storageMode = saveCredentials(key, model);
      const storageMessage = storageMode === "perangkat"
        ? "Kunci berhasil disimpan pada perangkat ini."
        : storageMode === "sesi"
          ? "Kunci tersimpan untuk sesi tab ini saja."
          : "Penyimpanan browser tidak tersedia; kunci hanya digunakan dari kolom saat halaman terbuka.";
      const switched = failed.length ? ` (${failed[0].model} tidak dapat dipakai saat ini, jadi dipakai ${model}.)` : "";
      setStatus(`Terhubung ke ${p.name} · ${model}. Uji respons berhasil.${switched} ${storageMessage}`, "success");
      return true;
    } catch (error) {
      setStatus(error.message || `Koneksi ${p.name} gagal.`, "error");
      return false;
    } finally {
      if (connectButton) {
        connectButton.disabled = false;
        connectButton.textContent = `Uji koneksi ${p.name}`;
      }
    }
  }

  const stringProperty = description => ({ type: "string", description });
  const objectSchema = properties => ({
    type: "object",
    properties,
    required: Object.keys(properties)
  });

  // Bagian modul ajar yang diisi AI. Urutan sama dengan skema di schemaFor("modul").
  const MODUL_FIELDS = ["prior", "dimensionPlan", "understanding", "trigger", "model", "partnership", "environment", "digital", "resources", "pertemuan", "assessmentInitial", "assessmentFormative", "assessmentSummative", "rubric", "differentiation", "reflection"];

  function schemaFor(generatorType) {
    if (generatorType === "modul") {
      return objectSchema({
        prior: stringProperty("Identifikasi murid: kesiapan atau pengetahuan awal, minat, dan kebutuhan belajar. Satu butir per baris."),
        dimensionPlan: stringProperty("Penguatan Dimensi Profil Lulusan. Satu dimensi per baris dengan format 'Nama dimensi | wujud perilaku atau bukti yang dapat diamati dalam kegiatan'."),
        understanding: stringProperty("Pemahaman bermakna: gagasan inti yang dipahami murid dan manfaatnya bagi kehidupan sehari-hari."),
        trigger: stringProperty("Pertanyaan pemantik yang kontekstual, terbuka, dan menumbuhkan rasa ingin tahu. Satu pertanyaan per baris."),
        model: stringProperty("Praktik pedagogis: nama model/strategi/metode, alasan pemilihan sesuai TP, pengelompokan murid, dan fase-fase sintaksnya bila model memiliki sintaks."),
        partnership: stringProperty("Kemitraan pembelajaran yang realistis (orang tua, masyarakat atau sumber lokal, sesama guru, komunitas). Jika tidak relevan, tulis satu kalimat alasan."),
        environment: stringProperty("Lingkungan pembelajaran: fisik, psikologis atau budaya kelas yang aman-nyaman-inklusif, dan virtual bila digunakan. Satu butir per baris."),
        digital: stringProperty("Pemanfaatan digital yang sesuai ketersediaan sarana, dengan alternatif luring. Jika tidak digunakan, tulis satu kalimat alasan."),
        resources: stringProperty("Sumber, media, alat, dan bahan belajar. Satu butir per baris."),
        pertemuan: {
          type: "array",
          description: "Rencana pembelajaran per pertemuan, tepat sebanyak jumlah pertemuan yang diminta, berurutan dari pertemuan 1.",
          items: objectSchema({
            focus: stringProperty("Judul atau fokus pertemuan ini, maksimal 14 kata."),
            iktpRefs: stringProperty("Nomor IKTP yang dicapai pada pertemuan ini, dipisahkan koma, misalnya '1, 2'. Setiap IKTP harus muncul di sedikitnya satu pertemuan, urut naik menurut nomor pertemuan."),
            opening: stringProperty("Kegiatan awal pertemuan ini, 2 sampai 4 baris berurutan, dengan cara membuka yang berbeda dari pertemuan lain: pengondisian dan kesepakatan belajar; apersepsi kontekstual dengan stimulus konkret (pertemuan lanjutan: pengulangan singkat hasil pertemuan sebelumnya); asesmen awal atau cek pemahaman dengan contoh pertanyaan lengkap; pertanyaan pemantik dan tujuan pertemuan dalam bahasa murid. Satu kegiatan satu baris utuh dengan format 'durasi | [Label pengalaman · prinsip] Guru: ... Murid: ...'. Setiap bagian Guru dan Murid 2 sampai 4 kalimat dengan contoh kalimat pertanyaan, data, gambar, atau benda yang dipakai."),
            core: stringProperty("Kegiatan inti pertemuan ini: satu baris untuk setiap fase sintaks model (lihat aturan BEBERAPA PERTEMUAN) (pecah menjadi dua baris bila satu fase terlalu padat), berurutan Memahami, Mengaplikasi, lalu Merefleksi proses kerja. Satu kegiatan satu baris utuh dengan format 'durasi | [Fase sintaks · Pengalaman · prinsip] Guru: ... Murid: ... Bukti belajar: ...'. Guru: tindakan konkret (apa yang dibagikan atau ditampilkan, contoh pertanyaan pemandu lengkap, bantuan bertahap, antisipasi miskonsepsi). Murid: langkah kerja berurutan, pembagian peran, dan hasil yang dibuat. Bukti belajar: produk atau hasil yang dapat diamati. Setiap baris 4 sampai 7 kalimat dengan data, angka, atau bahan yang nyata."),
            closing: stringProperty("Kegiatan penutup pertemuan ini, 2 sampai 4 baris: murid menyimpulkan dengan pertanyaan pemandu guru; refleksi dengan pertanyaan konkret lengkap; asesmen singkat dengan contoh soal dan kunci, memakai teknik yang berbeda dari pertemuan lain; umpan balik, tindak lanjut, dan informasi pertemuan berikutnya. Satu kegiatan satu baris utuh dengan format 'durasi | [Merefleksi · prinsip] Guru: ... Murid: ...'.")
          })
        },
        assessmentInitial: stringProperty("Asesmen awal di awal pembelajaran untuk mengetahui titik awal belajar murid: teknik, contoh instrumen/pertanyaan, dan tindak lanjut. Satu butir per baris."),
        assessmentFormative: stringProperty("Asesmen formatif selama proses, 3 sampai 5 butir. Setiap butir menyebut instrumen konkret (daftar cek observasi, lembar umpan balik sejawat, kuis permainan, unjuk kerja, penilaian diri) beserta contoh indikator atau pertanyaannya, cara umpan balik diberikan, dan bukti belajar yang dikumpulkan. Satu butir per baris."),
        assessmentSummative: stringProperty("Asesmen sumatif: bentuk, contoh tugas atau soal, dan kriteria ketercapaian tujuan pembelajaran. Satu butir per baris."),
        rubric: stringProperty("Rubrik 4 level. Jika KKTP dari ATP diberikan pada data isian, salin persis. Jika tidak, satu kriteria per baris dengan format 'Kriteria | deskripsi Baru berkembang | deskripsi Layak | deskripsi Cakap | deskripsi Mahir'. Tanpa baris judul."),
        differentiation: stringProperty("Diferensiasi (konten/proses/produk), dukungan, remedial, dan pengayaan berdasarkan hasil asesmen. Satu butir per baris."),
        reflection: stringProperty("Pertanyaan refleksi untuk guru dan untuk murid. Satu pertanyaan per baris, diawali 'Guru:' atau 'Murid:'.")
      });
    }
    if (generatorType === "lkpd") {
      return objectSchema({
        title: stringProperty("Judul LKPD yang menarik dan kontekstual, maksimal 12 kata."),
        studentGoal: stringProperty("Tujuan belajar dalam bahasa murid, diawali 'Aku dapat ...'. Satu tujuan per baris, 2 sampai 4 baris."),
        moduleLink: stringProperty("Keterkaitan dengan modul ajar: pengalaman belajar (Memahami, Mengaplikasi, Merefleksi) dan fase sintaks model yang didukung LKPD ini, satu sampai dua kalimat."),
        materials: stringProperty("Alat, bahan, media, dan sumber belajar. Satu butir per baris."),
        stimulus: stringProperty("Stimulus kontekstual yang memadai (situasi, data, teks, atau tabel) agar tugas dapat dijawab. Boleh beberapa paragraf pendek."),
        illustrations: {
          type: "array",
          description: "Nol sampai dua ilustrasi SVG sederhana yang benar-benar membantu memahami stimulus atau tugas. Kosongkan array bila gambar tidak diperlukan.",
          items: objectSchema({
            caption: stringProperty("Keterangan gambar satu kalimat, misalnya 'Gambar 1. Denah kebun Pak Yohanes'."),
            svg: stringProperty("Kode SVG utuh: <svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 400 240\">...</svg>. Hanya bentuk dasar, tanpa skrip dan tanpa gambar eksternal.")
          })
        },
        instructions: stringProperty("Petunjuk pengerjaan yang jelas untuk murid SMP. Satu butir per baris."),
        activity: stringProperty("Langkah kegiatan berurutan, satu langkah per baris dengan format '[Label pengalaman atau fase sintaks] perintah kepada murid', misalnya '[Memahami] Amati gambar 1 dan tuliskan dua hal yang kamu temukan.'"),
        tasks: { type: "array", items: stringProperty("Satu tugas atau pertanyaan yang dapat dikerjakan. Boleh diawali label '[Memahami]', '[Mengaplikasi]', atau '[Merefleksi]'.") },
        challenge: stringProperty("Tantangan pengayaan opsional yang lebih menuntut penalaran, satu sampai dua kalimat. Boleh kosong."),
        selfAssessment: stringProperty("Penilaian diri murid: pernyataan 'Aku ...' yang dapat dijawab belum, mulai, atau sudah. Satu pernyataan per baris, 3 sampai 5 baris."),
        rubric: stringProperty("Rubrik asesmen formatif 4 level. Satu kriteria per baris dengan format 'Kriteria | Baru berkembang | Layak | Cakap | Mahir'. Tanpa baris judul."),
        reflection: stringProperty("Pertanyaan refleksi murid. Satu pertanyaan per baris."),
        answerKey: stringProperty("Kunci jawaban dan pedoman jawaban untuk guru, satu baris per tugas, berformat 'Nomor. jawaban atau ciri jawaban yang diharapkan'. Hanya untuk guru.")
      });
    }
    if (generatorType === "iktp") {
      return objectSchema({
        dimensionPlan: stringProperty("Penguatan Dimensi Profil Lulusan. Satu dimensi per baris dengan format 'Nama dimensi | wujud perilaku yang dapat diamati pada pembelajaran materi ini'."),
        iktp: {
          type: "array",
          items: objectSchema({
            indicator: stringProperty("Rumusan satu IKTP diawali 'Murid dapat ...' atau 'Murid mampu ...' dengan satu kata kerja operasional yang dapat diamati atau diukur, spesifik pada konteks materi."),
            meeting: { type: "integer", description: "Nomor pertemuan tempat IKTP ini dicapai, dari 1 sampai jumlah pertemuan; urut naik sesuai nomor IKTP." },
            level: { type: "string", enum: ["C1", "C2", "C3", "C4", "C5", "C6"], description: "Level kognitif Taksonomi Bloom revisi yang dituntut IKTP." },
            complexity: { type: "string", enum: ["Dasar", "Menengah", "Tinggi"], description: "Tingkat kompleksitas IKTP; menentukan ambang rentang nilai KKTP." },
            evidence: stringProperty("Bukti belajar dan teknik asesmen yang dipakai untuk memeriksa IKTP ini, satu kalimat pendek.")
          })
        },
        pg: {
          type: "array",
          items: objectSchema({
            question: stringProperty("Soal pilihan ganda sumatif yang lengkap dan mandiri, termasuk stimulus atau data yang diperlukan."),
            options: { type: "array", items: stringProperty("Satu pilihan jawaban; harus tepat empat pilihan.") },
            answer: stringProperty("Kunci jawaban berupa satu huruf A, B, C, atau D."),
            iktpRefs: stringProperty("Nomor IKTP yang diukur butir ini, dipisahkan koma, misalnya '1' atau '2, 3'."),
            explanation: stringProperty("Pembahasan singkat dan miskonsepsi yang diwakili pengecoh.")
          })
        },
        essay: {
          type: "array",
          items: objectSchema({
            question: stringProperty("Soal uraian sumatif yang lengkap dan mandiri, termasuk stimulus atau data yang diperlukan."),
            answer: stringProperty("Jawaban akhir atau pokok jawaban yang dinilai."),
            rubric: stringProperty("Pedoman penskoran: satu kriteria per baris beserta skornya, dengan format 'kriteria = skor'."),
            score: { type: "integer", description: "Skor maksimal butir uraian (3 sampai 6), sama dengan jumlah skor pada rubric." },
            iktpRefs: stringProperty("Nomor IKTP yang diukur butir ini, dipisahkan koma, misalnya '3' atau '4, 5, 6'.")
          })
        },
        followUp: stringProperty("Tindak lanjut berdasarkan kategori capaian, tepat empat baris dengan format 'Kategori | tindak lanjut konkret' untuk Baru Berkembang, Layak, Cakap, dan Mahir.")
      });
    }
    return objectSchema({
      questions: {
        type: "array",
        items: objectSchema({
          type: { type: "string", enum: ["pg", "isian", "uraian"] },
          indicator: stringProperty("Indikator soal: kemampuan spesifik dari TP/IKTP yang diukur, satu kalimat."),
          level: { type: "string", enum: ["C1", "C2", "C3", "C4", "C5", "C6"], description: "Level kognitif Taksonomi Bloom revisi (Anderson dan Krathwohl)." },
          question: stringProperty("Pernyataan soal secara lengkap dan mandiri, termasuk stimulus atau data yang diperlukan."),
          options: { type: "array", items: stringProperty("Satu pilihan jawaban. Untuk pilihan ganda harus tepat empat pilihan.") },
          answer: stringProperty("Untuk PG gunakan huruf A, B, C, atau D; untuk isian/uraian tulis jawaban akhir."),
          score: { type: "integer", description: "Skor maksimal butir: PG 1, isian 2, uraian sesuai jumlah langkah (3 sampai 6)." },
          rubric: stringProperty("Pedoman penskoran. PG: 'Benar = 1, salah = 0'. Isian: jawaban benar dan variasi yang diterima. Uraian: kriteria per langkah beserta skornya (jumlah sama dengan skor maksimal), satu kriteria per baris."),
          explanation: stringProperty("Pembahasan runtut sekaligus umpan balik edukatif; untuk PG jelaskan miskonsepsi yang diwakili pengecoh.")
        })
      }
    });
  }

  function buildPrompt(generatorType, data, mode, previousText = "", revision = "") {
    const subject = String(data.subject || "").trim() || "Mata pelajaran belum ditentukan";
    const isMath = /matematika|mathematics|math\b/i.test(subject);
    const context = {
      sekolah: data.school || "Tidak disebutkan",
      guru: data.teacher || "Tidak disebutkan",
      mata_pelajaran: subject,
      kelas: data.className || "Tidak disebutkan",
      fase: data.phase || "Tidak disebutkan",
      semester: data.semester || "Tidak disebutkan",
      materi: data.topic || "Belum dipilih",
      capaian_pembelajaran_CP: data.cp || "Tidak diberikan; jangan mengarang atau mengatasnamakan CP resmi",
      tujuan_pembelajaran_TP: data.mainObjective || "Tidak tersedia",
      IKTP: String(generatorType === "modul" ? data.iktp : data.objective || "").trim() || "Tidak tersedia",
      dimensi_profil_lulusan: data.dimensions || "Tidak ditentukan",
      alokasi_waktu: data.allocation || "Tidak ditentukan",
      referensi_ATP: data.atpReference || "Tidak menggunakan ATP terintegrasi; gunakan CP/TP/IKTP yang diisi guru",
      arahan_tambahan: data.aiInstruction || "Tidak ada"
    };
    if (generatorType === "modul") {
      const sel = data.atpSelection && typeof data.atpSelection === "object" ? data.atpSelection : null;
      const meetings = Math.max(1, Math.min(8, Number.parseInt(data.meetings, 10) || 1));
      const jp = Math.max(1, Math.min(6, Number.parseInt(data.jpPerMeeting, 10) || 2));
      context.jumlah_pertemuan = meetings;
      context.JP_per_pertemuan = jp;
      context.durasi_per_pertemuan_menit = jp * 40;
      if (sel) {
        context.kode_TP_pada_ATP = sel.kode || "";
        context.teknik_asesmen_pada_ATP = sel.teknik || "";
        context.KKTP_rubrik_pada_ATP = sel.kktpRubric || "";
        context.pengalaman_belajar_saran_ATP = sel.pengalaman || "";
        context.sumatif_lingkup_materi_UH = sel.uh ? `${sel.uh.jp || 2} JP, dijadwalkan terpisah setelah seluruh TP pada pokok bahasan` : "";
      }
    }

    const common = [
      "Anda adalah asisten perancang pembelajaran lintas mata pelajaran untuk pendidikan SMP/MTs Indonesia. Anda harus mengikuti mata pelajaran yang dipilih guru, bukan menganggap semua permintaan sebagai Matematika.",
      `MATA PELAJARAN YANG HARUS DIIKUTI: ${subject}. Semua konsep, istilah, stimulus, aktivitas, soal, asesmen, dan rubrik harus sesuai dengan disiplin ilmu ini. Jangan mengubah mata pelajaran atau menyisipkan materi Matematika kecuali memang relevan dengan mata pelajaran yang dipilih.`,
      "Tulis seluruh keluaran dalam Bahasa Indonesia yang baik, jelas, spesifik, sesuai tingkat kelas, dapat dilaksanakan guru SMP, dan tidak bertele-tele.",
      "Gunakan CP, TP, IKTP, dan referensi ATP yang diberikan guru sebagai acuan. Pertahankan redaksi tujuan yang berasal dari dokumen guru; jangan mengganti atau mengklaimnya sebagai dokumen resmi lain.",
      "Jika guru tidak memberikan CP/TP/IKTP atau ATP, jangan mengarang kutipan CP resmi, nomor regulasi, atau sumber. Susun draf berdasarkan materi dan arahan yang tersedia, serta jangan menyatakan bahwa rumusan buatan AI adalah CP resmi.",
      "Pilih pendekatan, aktivitas, stimulus, bentuk respons, dan bukti belajar yang sesuai dengan karakteristik mata pelajaran. Jangan memaksakan perhitungan matematika pada mata pelajaran lain. Pertimbangkan praktik, eksperimen, diskusi, membaca, menulis, pengamatan, karya, gerak, atau analisis sumber hanya jika relevan dan realistis.",
      "Jaga kesesuaian tingkat kesulitan dengan kelas yang dipilih. Aktivitas harus realistis dengan sumber daya sekolah yang wajar; jangan mengasumsikan laboratorium, internet stabil, atau perangkat setiap siswa tersedia.",
      isMath
        ? "Untuk materi Matematika, periksa ulang setiap perhitungan, bilangan, operasi, satuan, kunci, dan pembahasan secara mandiri."
        : "Untuk mata pelajaran selain Matematika, periksa ketepatan konsep, istilah, fakta, penalaran, dan kesesuaian jawaban dengan materi. Jangan mengarang kutipan atau sumber. Jika ada fakta yang bergantung pada sumber tertentu tetapi sumber tidak diberikan, hindari menyajikannya sebagai kutipan atau kepastian resmi.",
      "Hindari soal ambigu atau lebih dari satu jawaban benar jika tidak diminta. Jangan menyertakan data pribadi peserta didik. Jangan mengembalikan Markdown fence; jawaban harus mengikuti skema JSON yang diminta."
    ].join("\n");

    if (generatorType === "modul") {
      const current = Object.fromEntries(MODUL_FIELDS.filter(key => key !== "pertemuan").map(key => [key, data[key] || ""]));
      const modeText = mode === "revise"
        ? `TUGAS REVISI: Perbaiki dokumen sesuai instruksi berikut: ${revision}. Pertahankan bagian yang sudah baik, perbaiki hanya yang perlu, tetap patuhi seluruh PEDOMAN di bawah, dan kembalikan semua field lengkap agar dokumen dapat dibangun ulang.\nDOKUMEN SAAT INI:\n${previousText}`
        : "TUGAS: Susun modul ajar yang substantif dan siap dipakai guru, bukan kerangka atau daftar judul. Isi semua bagian dengan kegiatan konkret, urutan waktu yang masuk akal sesuai alokasi, contoh kontekstual dari kehidupan sehari-hari murid, aktivitas murid yang aktif, satu gagasan pembelajaran inovatif yang realistis untuk sekolah, serta asesmen sederhana yang benar-benar dapat dilaksanakan.";
      const guide = [
        "PEDOMAN PEMBELAJARAN MENDALAM (rujukan: Panduan Pembelajaran dan Asesmen Kemendikdasmen dan standar proses terbaru). Terapkan pada langkah nyata, bukan sekadar menyebut istilahnya:",
        "1. TIGA PRINSIP. Berkesadaran: murid menyadari tujuan dan alasan belajar, termotivasi dari dalam, serta mampu mengatur dan merefleksikan belajarnya (contoh: tujuan disampaikan dengan bahasa murid, pertanyaan pemantik, penilaian diri). Bermakna: konsep dikaitkan dengan pengalaman dan konteks nyata murid sehingga dapat diterapkan di luar kelas. Menggembirakan: suasana positif, aman, menantang tetapi terjangkau, ada pilihan, kolaborasi, permainan edukatif, atau karya, serta menghargai bakat dan minat. Tulis prinsip yang dominan pada label tiap kegiatan.",
        "2. TIGA PENGALAMAN BELAJAR yang berurutan. Memahami: membangun pemahaman konsep melalui pemantik, pengamatan, eksplorasi, atau diskusi. Mengaplikasi: menerapkan pemahaman pada masalah, tugas, atau karya kontekstual secara individu atau kelompok. Merefleksi: menilai proses dan hasil belajar, mengaitkan dengan pengalaman, menerima umpan balik, dan merencanakan tindak lanjut. Kegiatan awal berisi pengondisian, apersepsi, asesmen awal, pertanyaan pemantik, dan penyampaian tujuan. Kegiatan inti wajib memuat Memahami, lalu Mengaplikasi, lalu Merefleksi proses kerja. Kegiatan penutup berisi Merefleksi: simpulan oleh murid, refleksi, umpan balik, dan tindak lanjut.",
        "3. EMPAT UNSUR KERANGKA. Praktik pedagogis: pilih model, strategi, atau metode yang sesuai TP dan karakteristik materi. Jika guru telah mengisi model atau pendekatan, gunakan itu. Bila modelnya memiliki sintaks (misalnya Problem Based Learning, Project Based Learning, Discovery Learning, Inquiry, atau Cooperative Learning), ikuti sintaksnya secara tegas dan berurutan, dan tulis nama fase sintaks pada label tiap langkah inti bersama pengalaman belajarnya (misalnya '[Fase 1 Orientasi pada masalah · Memahami]'), dengan urutan fase yang tidak boleh dilompati. Kemitraan pembelajaran: orang tua, masyarakat atau sumber lokal, sesama guru, atau komunitas, hanya yang realistis. Lingkungan pembelajaran: tata ruang atau lokasi belajar, budaya kelas yang aman, nyaman, dan inklusif, serta ruang virtual bila ada. Pemanfaatan digital: sesuaikan dengan sarana yang tersedia dan sediakan alternatif luring. Unsur kemitraan dan digital boleh singkat atau dijelaskan tidak diperlukan, tetapi tidak boleh dikosongkan.",
        "4. DIMENSI PROFIL LULUSAN ada delapan: keimanan dan ketakwaan kepada Tuhan YME, kewargaan, penalaran kritis, kreativitas, kolaborasi, kemandirian, kesehatan, dan komunikasi. Gunakan dimensi yang dipilih guru; jika kosong, pilih 2 sampai 3 yang paling relevan. Pada field dimensionPlan, jelaskan wujud penguatan yang dapat diamati untuk tiap dimensi dan jangan mengklaim semua dimensi. Jangan memakai istilah 'Profil Pelajar Pancasila'.",
        "5. ASESMEN (selaras Panduan Pembelajaran dan Asesmen). Pembelajaran dan asesmen adalah satu kesatuan. Prinsip: berkeadilan (tidak bias), objektif (berdasarkan kriteria yang jelas), dan edukatif (hasil dipakai sebagai umpan balik). Asesmen awal dilakukan di awal pembelajaran untuk memahami titik awal belajar murid; sertakan contoh pertanyaan atau instrumen singkat beserta tindak lanjutnya bila kesiapan murid rendah atau tinggi. Asesmen formatif dilakukan selama proses (observasi, unjuk kerja, penilaian diri, penilaian sejawat, pertanyaan) untuk memberi umpan balik; bersifat berisiko rendah dan tidak dipakai langsung sebagai nilai rapor. Asesmen sumatif membandingkan capaian murid dengan kriteria ketercapaian tujuan pembelajaran; jika alokasi waktu hanya mencukupi sebagian materi, sumatif boleh dijadwalkan pada pertemuan berikutnya dan harus ditulis jelas. Gunakan teknik_asesmen_pada_ATP (AoL, AfL, AaL) bila tersedia sebagai dasar asesmen formatif dan sumatif; Sumatif Lingkup Materi (UH) dilaksanakan terpisah setelah seluruh TP pada pokok bahasan. Rubrik memakai empat level: Baru berkembang, Layak, Cakap, Mahir; bila KKTP_rubrik_pada_ATP tersedia, salin persis ke field rubric (Skor 3 Cakap adalah batas tuntas minimal) dan selaraskan asesmen dengan kriteria tersebut; bila tidak tersedia, buat deskripsi tiap level yang spesifik dan dapat diamati. Tuliskan kriteria ketercapaian dengan jelas.",
        "6. DIFERENSIASI, REMEDIAL, DAN PENGAYAAN harus konkret (konten, proses, atau produk) dan dihubungkan dengan hasil asesmen awal atau formatif.",
        "7. KETENTUAN PENULISAN. Gunakan istilah 'murid' (bukan 'siswa' atau 'peserta didik'). Satu jam pelajaran SMP/MTs adalah 40 menit; jumlah durasi kegiatan awal, inti, dan penutup pada SETIAP pertemuan harus sama dengan durasi_per_pertemuan_menit pada konteks (jika tidak tersedia, gunakan 2 jam pelajaran, yaitu 80 menit). Utamakan konteks kehidupan sehari-hari murid dan lingkungan sekitar sekolah; gunakan konteks lokal yang disebut guru pada arahan tambahan. Jangan mengarang CP resmi, nomor regulasi, atau kutipan sumber.",
        "8. KEDALAMAN KEGIATAN (wajib). Hindari kalimat umum seperti 'guru menyapa murid, mengecek kesiapan, menyampaikan tujuan' tanpa isi. Tiap bagian 'Guru:' menuliskan tindakan nyata: apa yang dibagikan, ditampilkan, atau didemonstrasikan; pertanyaan pemandu yang ditulis lengkap dengan tanda kutip; bantuan bertahap (scaffolding) bagi murid yang kesulitan; serta miskonsepsi yang diantisipasi. Tiap bagian 'Murid:' menuliskan langkah kerja berurutan, pembagian peran dalam kelompok, dan hasil yang dibuat. Kegiatan awal wajib memuat apersepsi kontekstual dengan stimulus konkret (data, gambar, benda, atau cerita pendek yang dituliskan isinya), asesmen awal dengan contoh pertanyaan diagnostik yang ditulis lengkap, serta pertanyaan pemantik. Kegiatan inti wajib memuat satu baris untuk setiap fase sintaks, termasuk fase refleksi dengan pertanyaan reflektif yang ditulis lengkap dan umpan balik antarkelompok yang terstruktur dengan cara yang berganti antarpertemuan, serta menyebut asesmen formatif yang dilakukan (observasi dengan daftar cek, unjuk kerja, penilaian sejawat, atau penilaian diri). Kegiatan penutup wajib memuat simpulan oleh murid, refleksi dengan pertanyaan konkret, asesmen singkat dengan contoh soal yang ditulis lengkap beserta kuncinya, dan tindak lanjut. Sebut diferensiasi pada baris yang relevan (dukungan bagi murid yang butuh bantuan dan tantangan bagi murid yang cepat).",
        "9. KELAYAKAN WAKTU DAN KONTEKS. Perkirakan waktu secara realistis: kegiatan menggambar, mengukur, atau membuat produk membutuhkan waktu lebih panjang daripada kegiatan berdiskusi, dan murid SMP yang baru belajar alat ukur memerlukan waktu tambahan. Bila satu fase terlalu padat, pecah menjadi dua baris atau jadikan sebagian tugas lanjutan, jangan memadatkannya. Jumlah durasi tiap pertemuan tetap sama dengan durasi_per_pertemuan_menit. Stimulus dan data harus spesifik dan berasal dari konteks lokal (nama komoditas, tempat, kegiatan, angka yang masuk akal), bukan data generik. Bila nama satuan pendidikan atau arahan tambahan menunjukkan daerah tertentu, gunakan komoditas, pasar, mata pencaharian, dan lingkungan khas daerah itu. Periksa bahwa semua angka pada stimulus konsisten dengan perhitungan pada kegiatan.",
        "10. FORMAT KELUARAN. Setiap field berupa string; pisahkan butir dengan baris baru. Jangan memakai Markdown, nomor, atau simbol daftar pada awal baris. Untuk opening, core, dan closing pada setiap pertemuan, setiap kegiatan adalah SATU baris utuh (tanpa baris baru di dalamnya) berformat persis: 'durasi | [Label] Guru: ... Murid: ...', dan pada kegiatan inti ditambah 'Bukti belajar: ...' di akhir. Contoh: '10 menit | [Berkesadaran · Apersepsi] Guru: ... Murid: ...' atau '20 menit | [Fase 2 Eksplorasi · Mengaplikasi · Menggembirakan] Guru: ... Murid: ... Bukti belajar: ...'. Label berisi pengalaman belajar, prinsip, dan/atau nama fase sintaks. Penanda 'Guru:', 'Murid:', dan 'Bukti belajar:' ditulis persis seperti itu karena dipakai untuk menata tabel. Untuk dimensionPlan, format 'Nama dimensi | wujud penguatan'. Untuk rubric, setiap baris memiliki tepat lima kolom dipisahkan ' | ' (kriteria, Baru berkembang, Layak, Cakap, Mahir) tanpa baris judul. Tanda '|' hanya boleh dipakai sebagai pemisah kolom tersebut. Isi semua " + MODUL_FIELDS.length + " field dalam JSON: " + MODUL_FIELDS.join(", ") + ". Field pertemuan adalah array objek (focus, iktpRefs, opening, core, closing) sebanyak jumlah_pertemuan.",
        "11. BEBERAPA PERTEMUAN (wajib). Buat TEPAT sebanyak jumlah_pertemuan objek pada field pertemuan, berurutan dari pertemuan 1. Bagi seluruh IKTP ke pertemuan secara berurutan dari yang sederhana ke yang kompleks: setiap IKTP harus tercapai pada sedikitnya satu pertemuan, dan tiap pertemuan menuliskan nomor IKTP-nya pada iktpRefs (nomor mengikuti urutan IKTP pada konteks). Jika hanya satu pertemuan, semua IKTP dicapai pada pertemuan itu. Setiap pertemuan memiliki kegiatan awal, inti, dan penutup lengkap serta alur Memahami, Mengaplikasi, Merefleksi sendiri; pertemuan lanjutan diawali dengan penguatan singkat hasil pertemuan sebelumnya dan ditutup dengan informasi pertemuan berikutnya. SINTAKS: bila model memiliki sintaks (Problem Based Learning, Discovery Learning, Inquiry, Cooperative Learning, dan sejenisnya), SETIAP pertemuan memuat SATU SIKLUS LENGKAP seluruh fase secara berurutan dengan masalah atau tugas sesuai IKTP pertemuan itu; jangan mencicil fase antarpertemuan. Pengecualian hanya Project Based Learning: fasenya boleh dibagi berurutan ke seluruh pertemuan karena satu proyek berlanjut. Tuliskan nama fase pada label setiap baris kegiatan inti, dan pastikan isi kegiatan benar-benar sesuai nama fasenya. Guru tidak boleh memberikan rumus atau jawaban sebelum murid menyelidiki. Asesmen sumatif TP dilaksanakan pada pertemuan terakhir atau dijadwalkan jelas pada asesmen sumatif.",
        "12. VARIASI AGAR TIDAK MONOTON (wajib, tanpa mengubah komponen modul, TP, IKTP, model pilihan guru, tiga prinsip, dan tiga pengalaman belajar). Murid tidak boleh bisa menebak pola belajar dari pertemuan sebelumnya. Antarpertemuan, bedakan: cara membuka (misalnya teka-teki, benda nyata, cerita pendek, permainan cepat, pengamatan di halaman sekolah, tantangan tebak pola), strategi atau metode kerja di dalam model (misalnya eksplorasi benda, jigsaw, pos belajar, galeri karya, bermain peran, kompetisi kelompok yang ramah), bentuk hasil karya, cara menutup, dan teknik asesmen singkat (misalnya kuis lisan berantai, menjelaskan kepada pasangan, jempol atau kartu warna disertai alasan, membuat soal untuk teman, jurnal satu kalimat, tiket keluar). Tiket keluar paling banyak SATU kali dalam seluruh modul. Pada setiap pertemuan, tulis diferensiasi nyata (konten, proses, atau produk) dengan memberi murid pilihan. Sebut variasi metode ini pada field model. Variasi tetap harus muat dalam waktu dan sarana yang tersedia.",
        "13. KELENGKAPAN. Setiap baris kegiatan wajib memuat 'Guru:' dan 'Murid:'. Setiap LKPD atau tugas yang disebut harus menuliskan data, angka, atau gambar yang dideskripsikan sehingga langsung dapat dikerjakan, beserta kuncinya. Jumlah soal yang disebut harus sama dengan yang ditulis."
      ].join("\n");
      const strict = [
        "PERINGATAN KERAS (wajib dipatuhi, ini modul MATEMATIKA):",
        `A. HITUNG WAKTU. Pada SETIAP pertemuan, jumlah menit seluruh baris opening, core, dan closing harus tepat ${context.durasi_per_pertemuan_menit} menit. Pembagian waktunya bebas, sesuaikan dengan kebutuhan kegiatan. Jumlahkan kembali setiap pertemuan sebelum menjawab dan perbaiki bila selisih.`,
        "B. TANPA SALAH KETIK. Sebelum menjawab, baca ulang seluruh teks kata demi kata dan perbaiki ejaan, huruf yang hilang atau tertukar, serta tanda baca sesuai PUEBI/EYD dan KBBI."
      ].join("\n");
      return `${strict}\n\n${common}\n\nJENIS DOKUMEN: MODUL AJAR ${subject.toUpperCase()} UNTUK SMP/MTs BERPENDEKATAN PEMBELAJARAN MENDALAM.\nKONTEKS ATP DAN FORMULIR:\n${JSON.stringify(context, null, 2)}\n\nDATA ISIAN SAAT INI:\n${JSON.stringify(current, null, 2)}\n\n${modeText}\n\n${guide}\n\nCatatan tambahan: jangan mengisi atau mengarang CP resmi. Kegiatan harus sesuai karakteristik mata pelajaran ${subject}.`;
    }

    if (generatorType === "lkpd") {
      const fields = ["materials", "stimulus", "instructions", "activity", "reflection"];
      const current = Object.fromEntries(fields.map(key => [key, data[key] || ""]));
      const taskCount = Math.max(1, Math.min(20, Number.parseInt(data.taskCount, 10) || 5));
      const moduleText = String(data.moduleContext || "").trim();
      const modeText = mode === "revise"
        ? `TUGAS REVISI: Revisi LKPD sesuai instruksi: ${revision}. Pertahankan isi yang masih baik, tetap patuhi seluruh PEDOMAN di bawah, dan kembalikan semua field serta tepat ${taskCount} tugas.\nDOKUMEN SAAT INI:\n${previousText}`
        : `TUGAS: Buat LKPD yang menarik, modern, dan siap pakai, bukan template kosong. Murid harus aktif menemukan dan membangun pemahaman sendiri melalui stimulus, aktivitas, dan tugas bertahap, bukan sekadar menjawab soal.`;
      const guide = [
        "PEDOMAN LKPD PEMBELAJARAN MENDALAM (selaras Panduan Pembelajaran dan Asesmen Kemendikdasmen dan modul ajar guru):",
        "1. SINKRON DENGAN MODUL AJAR. " + (moduleText ? "Guru memberikan ringkasan modul ajar di bawah. LKPD wajib memakai TP/IKTP, model dan sintaks, pertanyaan pemantik, konteks, dan kriteria asesmen yang sama; jangan membuat tujuan atau konteks baru yang bertentangan. Urutan langkah LKPD harus mengikuti fase sintaks pada modul, dan field moduleLink menyebut fase atau pengalaman yang didukung." : "Tidak ada ringkasan modul. Gunakan TP/IKTP yang diberikan, dan tentukan kegiatan sebagai bagian dari rangkaian Memahami, Mengaplikasi, Merefleksi. Field moduleLink menyebut bagian rangkaian itu."),
        "2. TIGA PRINSIP. Berkesadaran: murid tahu tujuan belajar (studentGoal bahasa murid), ada penilaian diri, dan merefleksikan belajarnya. Bermakna: stimulus dan tugas berasal dari situasi nyata yang dekat dengan murid dan dapat dipakai di luar kelas. Menggembirakan: judul menarik, tantangan terjangkau, kolaborasi, pilihan, atau permainan edukatif, dan umpan balik yang menyemangati.",
        "3. TIGA PENGALAMAN BELAJAR berurutan dalam activity dan tasks. Memahami: mengamati stimulus, menemukan pola atau konsep, menjawab pertanyaan pemantik. Mengaplikasi: menerapkan pada masalah atau karya kontekstual. Merefleksi: menilai proses dan hasil, serta merencanakan tindak lanjut. Tugas meningkat bertahap dari pemahaman ke penerapan lalu penalaran; tiap tugas diberi label pengalaman di awal kalimat dalam kurung siku. Murid menemukan konsep melalui kegiatan; jangan memberi rumus atau jawaban jadi sebelum murid mencoba.",
        "4. DIMENSI PROFIL LULUSAN (keimanan dan ketakwaan kepada Tuhan YME, kewargaan, penalaran kritis, kreativitas, kolaborasi, kemandirian, kesehatan, komunikasi): rancang kegiatan yang memunculkan dimensi yang dipilih guru dan masukkan dalam rubrik; jangan memakai istilah 'Profil Pelajar Pancasila'.",
        "5. ASESMEN FORMATIF (PPA): LKPD adalah asesmen formatif berisiko rendah, bukan nilai rapor. Sediakan penilaian diri (selfAssessment), rubrik empat level Baru berkembang, Layak, Cakap, Mahir dengan deskripsi spesifik dan dapat diamati, serta kunci atau pedoman jawaban untuk guru (answerKey) yang tidak ditampilkan pada lembar murid. Rumusan bebas bias dan inklusif.",
        "6. ILUSTRASI. Buat 0 sampai 2 ilustrasi SVG hanya bila gambar membantu pemahaman, misalnya denah, diagram, bangun datar atau ruang, grafik sederhana, alur proses, atau skema. Syarat: viewBox '0 0 400 240'; hanya elemen svg, g, rect, circle, ellipse, line, polyline, polygon, path, text, tspan, defs, linearGradient, stop; tanpa skrip, tanpa image, tanpa tautan eksternal, tanpa atribut on*; label teks berbahasa Indonesia dan berukuran 12 sampai 16; warna lembut dan kontras cukup (biru #1f4fa3, hijau #2f8f5b, oranye #e08a1e, abu #64748b, latar #f4f8ff); proporsi, sudut, dan ukuran harus konsisten dengan angka pada stimulus dan tugas; jangan menampilkan jawaban pada gambar; ukuran kode di bawah 3500 karakter per gambar. Rujuk gambar dalam stimulus atau tugas ('lihat Gambar 1'). Jika gambar tidak diperlukan, kembalikan illustrations sebagai array kosong.",
        "7. KETENTUAN PENULISAN. Sapa murid dengan 'kamu', gunakan kata 'murid' bila perlu, kalimat pendek dan jelas. Setiap tugas harus dapat dikerjakan hanya dari stimulus, gambar, data, dan materi yang disediakan dalam waktu alokasi. Sediakan petunjuk bertahap (hint) lewat langkah kegiatan bila tugas sulit. Jangan mengarang CP resmi atau sumber.",
        "8. FORMAT. Semua field string, butir dipisahkan baris baru tanpa Markdown, nomor, atau simbol daftar di awal baris. Format activity dan rubric seperti pada deskripsi skema. Tanda '|' hanya sebagai pemisah kolom rubrik. Isi semua field; challenge boleh string kosong; illustrations boleh array kosong."
      ].join("\n");
      return `${common}\n\nJENIS DOKUMEN: LKPD ${subject.toUpperCase()} UNTUK SMP/MTs BERPENDEKATAN PEMBELAJARAN MENDALAM.\nKONTEKS ATP DAN FORMULIR:\n${JSON.stringify(context, null, 2)}\nBENTUK KERJA: ${data.grouping || "Individu"}.\nBENTUK RESPONS: ${data.taskType || "Jawaban singkat"}.\nJUMLAH TUGAS: ${taskCount}.\n${moduleText ? "RINGKASAN MODUL AJAR YANG HARUS DISINKRONKAN:\n" + moduleText.slice(0, 6000) + "\n" : ""}ISIAN SAAT INI:\n${JSON.stringify(current, null, 2)}\n\n${modeText}\n\n${guide}\n\nSYARAT KHUSUS:\n- tasks berupa array tepat ${taskCount} elemen.\n- Jangan menampilkan kunci jawaban pada tugas, stimulus, atau gambar.\n- Pastikan konsep sesuai mata pelajaran ${subject}.`;
    }

    if (generatorType === "iktp") {
      const bounded = (value, min, max, fallbackValue) => {
        const number = Number.parseInt(value, 10);
        return Number.isFinite(number) ? Math.max(min, Math.min(max, number)) : fallbackValue;
      };
      const iktpCount = bounded(data.iktpCount, 3, 10, 6);
      const meetings = bounded(data.meetings, 1, 10, 2);
      const jpPerMeeting = bounded(data.jpPerMeeting, 1, 6, 2);
      const pgCount = bounded(data.pgCount, 0, 10, 3);
      const essayCount = bounded(data.essayCount, 0, 10, 3);
      const modeText = mode === "revise"
        ? `TUGAS REVISI: Perbaiki dokumen IKTP dan KKTP sesuai instruksi berikut: ${revision}. Pertahankan bagian yang sudah baik, tetap patuhi seluruh PEDOMAN di bawah, pertahankan jumlah IKTP, butir PG, dan butir uraian, dan kembalikan semua field lengkap agar dokumen dapat dibangun ulang.\nDOKUMEN SAAT INI:\n${previousText}`
        : `TUGAS: Susun draf IKTP (Indikator Ketercapaian Tujuan Pembelajaran), data kompleksitas untuk KKTP (Kriteria Ketercapaian Tujuan Pembelajaran), dan instrumen asesmen sumatif yang siap ditinjau guru. Semua bagian harus substantif, spesifik pada materi, dan selaras satu sama lain.`;
      const guide = [
        "PEDOMAN IKTP DAN KKTP (selaras Panduan Pembelajaran dan Asesmen Kemendikdasmen):",
        `1. IKTP. IKTP menjabarkan TP (dan IKTP acuan dari ATP bila diberikan guru) menjadi indikator yang teramati dan terukur, disusun dari yang sederhana ke yang kompleks. Buat TEPAT ${iktpCount} IKTP. Setiap IKTP diawali 'Murid dapat ...' atau 'Murid mampu ...' dengan SATU kata kerja operasional (misalnya menentukan, menggambar, membandingkan, menjelaskan, menyelesaikan, menganalisis) dan menyebut objek serta konteks materi yang spesifik. Jangan menyalin TPK mentah-mentah, jangan membuat dua kemampuan berbeda dalam satu IKTP, dan jangan memakai kata kerja tidak terukur seperti 'memahami' atau 'mengetahui'. Rumusan IKTP harus tercakup dalam TP dan TPK yang diberikan guru.`,
        `2. SEBARAN PERTEMUAN. Materi dipelajari dalam ${meetings} pertemuan dengan alokasi ${jpPerMeeting} JP per pertemuan (1 JP = 40 menit). Isi field meeting dengan nomor pertemuan 1 sampai ${meetings}. Nomor pertemuan tidak boleh menurun sesuai urutan IKTP, setiap pertemuan memuat sedikitnya satu IKTP, dan jumlah IKTP per pertemuan harus wajar untuk ${jpPerMeeting} JP.`,
        "3. LEVEL DAN KOMPLEKSITAS. Isi level C1 sampai C6 sesuai tuntutan berpikir pada kata kerja IKTP. Isi complexity dengan Dasar (prosedur atau konsep tunggal), Menengah (menghubungkan beberapa konsep atau langkah), atau Tinggi (menerapkan pada masalah kontekstual, menalar, atau mengevaluasi). Variasikan kompleksitas; IKTP yang berada di akhir rangkaian umumnya Menengah atau Tinggi. Rentang nilai KKTP akan ditetapkan otomatis dari kompleksitas ini, jadi pilih dengan cermat. Jangan menulis rentang angka KKTP sendiri.",
        `4. INSTRUMEN SUMATIF. Buat TEPAT ${pgCount} soal pilihan ganda dan TEPAT ${essayCount} soal uraian. Setiap IKTP wajib diukur oleh sedikitnya satu butir; bila jumlah butir lebih sedikit daripada jumlah IKTP, buat butir yang memetakan lebih dari satu IKTP secara wajar (misalnya satu soal uraian bertahap yang mencakup beberapa IKTP). Isi iktpRefs dengan nomor IKTP yang benar-benar diukur butir itu, dipisahkan koma (misalnya '2, 3'). Stimulus soal harus lengkap dan mandiri: data, tabel, atau deskripsi gambar ditulis isinya sehingga soal dapat dijawab hanya dari informasi yang diberikan. Variasikan level kognitif dan jangan mengulang soal yang sama dengan angka berbeda.`,
        "5. KAIDAH BUTIR. Pilihan ganda: tepat empat opsi (A sampai D) yang homogen, panjang relatif seimbang, pengecoh berasal dari miskonsepsi yang umum, opsi angka diurutkan, tanpa 'semua jawaban benar' atau 'semua jawaban salah', dan kunci tersebar merata pada A, B, C, D. Uraian: skor 3 sampai 6 sesuai jumlah langkah; rubric berisi satu kriteria per baris berformat 'kriteria = skor' dan jumlah skornya sama dengan field score. Bahasa baku, bebas bias SARA, gender, status ekonomi, dan wilayah; tanpa data pribadi murid.",
        "6. DIMENSI PROFIL LULUSAN ada delapan: keimanan dan ketakwaan kepada Tuhan YME, kewargaan, penalaran kritis, kreativitas, kolaborasi, kemandirian, kesehatan, dan komunikasi. Gunakan dimensi yang dipilih guru pada konteks; jika kosong, pilih 2 sampai 3 yang paling relevan. Pada dimensionPlan, jelaskan wujud perilaku yang dapat diamati untuk tiap dimensi dan jangan mengklaim semua dimensi. Jangan memakai istilah 'Profil Pelajar Pancasila'.",
        "7. KATEGORI CAPAIAN dan TINDAK LANJUT. Asesmen sumatif membandingkan capaian murid dengan kriteria ketercapaian tujuan pembelajaran. Kategori capaian empat level: Baru Berkembang, Layak, Cakap, Mahir. Field followUp memuat tepat empat baris 'Kategori | tindak lanjut' yang konkret dan dapat dilakukan guru (pendampingan, penguatan, penerapan lanjut, pengayaan), tanpa memberi label yang merendahkan murid.",
        "8. KETENTUAN PENULISAN. Gunakan istilah 'murid'. Utamakan konteks kehidupan sehari-hari murid dan lingkungan sekitar sekolah; bila nama satuan pendidikan atau arahan tambahan menunjukkan daerah tertentu, gunakan komoditas, pasar, kerajinan, tempat, dan budaya khas daerah itu dengan angka yang masuk akal. Kerjakan ulang setiap perhitungan secara mandiri sebelum menetapkan kunci dan pedoman penskoran. Jangan mengarang CP resmi, nomor regulasi, atau kutipan sumber.",
        `9. FORMAT KELUARAN. Semua field berupa string kecuali iktp, pg, dan essay yang berupa array objek. Jangan memakai Markdown, nomor, atau simbol daftar pada awal baris. Tanda '|' hanya boleh dipakai sebagai pemisah kolom pada dimensionPlan dan followUp. Array iktp harus tepat ${iktpCount} elemen, array pg tepat ${pgCount} elemen, dan array essay tepat ${essayCount} elemen. Bila jumlah suatu array 0, kembalikan array kosong.`
      ].join("\n");
      return `${common}\n\nJENIS DOKUMEN: IKTP DAN KKTP ${subject.toUpperCase()} UNTUK SMP/MTs BERPENDEKATAN PEMBELAJARAN MENDALAM.\nKONTEKS ATP DAN FORMULIR:\n${JSON.stringify(context, null, 2)}\nJUMLAH IKTP: ${iktpCount}.\nJUMLAH PERTEMUAN: ${meetings} (${jpPerMeeting} JP per pertemuan).\nINSTRUMEN SUMATIF: ${pgCount} pilihan ganda dan ${essayCount} uraian.\n\n${modeText}\n\n${guide}`;
    }

    const requestedCount = Math.max(1, Math.min(40, Number.parseInt(data.questionCount, 10) || 10));
    const questionType = data.questionType || "pg";
    const typeText = { pg: "pilihan ganda", isian: "isian singkat", uraian: "uraian", campuran: "campuran PG, isian singkat, dan uraian" }[questionType] || "pilihan ganda";
    const kindMap = {
      formatif: "ASESMEN FORMATIF: dilakukan selama pembelajaran untuk memantau kemajuan dan memberi umpan balik; berisiko rendah dan tidak dipakai langsung sebagai nilai rapor. Fokuskan butir pada diagnosis pemahaman dan miskonsepsi, dengan pembahasan yang menjadi umpan balik.",
      sumatif_lingkup: "ASESMEN SUMATIF LINGKUP MATERI: menilai ketercapaian tujuan pembelajaran setelah satu lingkup materi, lalu dibandingkan dengan kriteria ketercapaian. Seluruh TP/IKTP yang diberikan harus terwakili secara proporsional.",
      sumatif_semester: "ASESMEN SUMATIF AKHIR SEMESTER: menilai ketercapaian beberapa tujuan pembelajaran selama semester. Cakupan harus luas dan seimbang antar TP/IKTP; jangan memusatkan butir pada satu subtopik."
    };
    const kindText = kindMap[data.assessmentKind] || kindMap.formatif;
    const modeText = mode === "revise"
      ? `TUGAS REVISI: Revisi naskah soal mengikuti instruksi: ${revision}. Pertahankan jumlah soal tepat ${requestedCount} dan bentuk ${typeText}, serta tetap patuhi seluruh kaidah penilaian di bawah. Gunakan dokumen saat ini sebagai dasar, tetapi perbaiki soal yang diminta.\nDOKUMEN SAAT INI:\n${previousText}`
      : `TUGAS: Buat tepat ${requestedCount} butir soal tipe ${typeText}, lengkap dengan indikator, level kognitif, kunci, pedoman penskoran, dan pembahasan, siap digunakan sebagai draf asesmen kelas.`;
    const mathSpecific = isMath
      ? "- Untuk soal Matematika, kerjakan ulang setiap perhitungan sebelum menetapkan kunci, pedoman penskoran, dan pembahasan. Tampilkan satuan dan langkah penyelesaian yang diperlukan."
      : "- Untuk mata pelajaran selain Matematika, gunakan istilah dan konsep yang tepat sesuai disiplin ilmu; pastikan kunci benar dan pembahasan menjelaskan alasan berdasarkan informasi pada soal atau pengetahuan mapel yang mapan.";
    const rules = [
      "KAIDAH ASESMEN (selaras Panduan Pembelajaran dan Asesmen Kemendikdasmen):",
      "- Keselarasan dengan tujuan: setiap butir mengukur TP/IKTP yang diberikan. Isi field indicator dengan indikator soal, yaitu kemampuan spesifik yang diukur, satu kalimat. Jangan membuat butir yang tidak terkait TP/IKTP.",
      "- Level kognitif: isi field level dengan C1 sampai C6 menurut Taksonomi Bloom revisi (Anderson dan Krathwohl). Variasikan level; jangan hanya C1 dan C2. Sebagai pedoman, usahakan sekitar sepertiga butir berada pada C4 atau lebih tinggi bila sesuai TP dan kelas; untuk asesmen formatif boleh lebih banyak C1 sampai C3 untuk memetakan pemahaman. Level harus benar-benar sesuai tuntutan berpikir pada soal.",
      "- Bermakna dan kontekstual: gunakan stimulus dari kehidupan sehari-hari murid (data, teks, situasi, tabel, atau deskripsi gambar) yang lengkap dan mandiri sehingga soal dapat dijawab hanya dari informasi pada soal dan penguasaan materi. Hindari soal hafalan murni. Variasikan konteks; jangan mengulang soal yang sama dengan angka atau kata berbeda.",
      "- Prinsip berkeadilan: bebas bias SARA, gender, status ekonomi, dan wilayah; jangan memakai konteks atau istilah yang hanya dipahami kelompok tertentu atau memerlukan barang khusus; bahasa baku, jelas, inklusif, sesuai kelas; tanpa data pribadi.",
      "- Prinsip objektif: setiap soal memiliki satu kunci yang dapat diverifikasi. Isi field rubric dengan pedoman penskoran yang rinci sehingga dua penilai berbeda memberi skor yang sama, dan field score dengan bilangan bulat. PG: skor 1, rubric 'Benar = 1, salah = 0'. Isian singkat: skor 2, rubric berisi jawaban benar beserta variasi yang diterima. Uraian: skor 3 sampai 6 sesuai jumlah langkah, rubric berisi kriteria per langkah beserta skornya (satu kriteria per baris, jumlah skor sama dengan score).",
      "- Prinsip edukatif: field explanation berisi pembahasan runtut yang berfungsi sebagai umpan balik; untuk PG, jelaskan miskonsepsi yang diwakili pengecoh dan gunakan bahasa yang mendukung pola pikir bertumbuh.",
      "- Kaidah penulisan butir: pokok soal jelas, ringkas, hanya memuat satu masalah, dan tidak memberi petunjuk jawaban. Hindari kalimat negatif ganda. Untuk pilihan ganda, setiap soal memiliki tepat empat opsi A-D yang homogen, panjang relatif seimbang, dan logis; pengecoh berasal dari kesalahan atau miskonsepsi yang umum; opsi berupa angka diurutkan; jangan memakai 'semua jawaban benar', 'semua jawaban salah', atau 'tidak ada jawaban benar'; sebarkan posisi kunci A, B, C, dan D secara acak dan merata. Untuk isian singkat, jawaban harus tunggal dan tidak ambigu."
    ].join("\n");
    return `${common}\n\nJENIS DOKUMEN: NASKAH SOAL ${subject.toUpperCase()} SMP/MTs.\nJENIS ASESMEN: ${kindText}\nKONTEKS ATP DAN FORMULIR:\n${JSON.stringify(context, null, 2)}\nJUMLAH SOAL: ${requestedCount}.\nBENTUK SOAL: ${typeText}.\nPETUNJUK PENGERJAAN: ${data.instruction || "Bacalah setiap soal dengan teliti."}\n\n${modeText}\n\n${rules}\n\nSYARAT KHUSUS:\n- Untuk isian/uraian, options harus array kosong dan answer berisi jawaban final atau pokok jawaban yang dinilai. Untuk PG, field answer harus berupa huruf A, B, C, atau D.\n- Untuk bentuk campuran, distribusikan jenis pg/isian/uraian secara seimbang sedekat mungkin sambil tetap berjumlah tepat ${requestedCount}.\n${mathSpecific}\n- Hindari menyebut soal ini sebagai soal TKA. Ini adalah naskah asesmen kelas reguler kecuali guru menyatakan lain.\n- Kembalikan array questions tepat ${requestedCount} elemen dengan field type, indicator, level, question, options, answer, score, rubric, explanation.`;
  }


  function parseJsonText(text) {
    const cleaned = String(text).trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
    try { return JSON.parse(cleaned); }
    catch (_) {
      const first = cleaned.indexOf("{");
      const last = cleaned.lastIndexOf("}");
      if (first >= 0 && last > first) {
        try { return JSON.parse(cleaned.slice(first, last + 1)); } catch (__) { /* jatuh ke galat di bawah */ }
      }
      throw makeError("Respons AI tidak mengikuti format JSON. Silakan ulangi atau pilih model lain.", { kind: "format" });
    }
  }

  async function generate(prompt, schema, options = {}) {
    const p = provider();
    const key = currentKey();
    if (!key) throw new Error(`Masukkan API Key ${p.name} dan uji koneksi terlebih dahulu.`);
    const problem = keyProblem(key, p);
    if (problem) throw new Error(problem);
    if (!currentModel()) throw new Error("Pilih atau masukkan Model ID terlebih dahulu.");

    const fullPrompt = withFormatInstruction(prompt, schema);
    const { value, model, failed } = await withFallback(async candidate => {
      const text = await runOnce(candidate, fullPrompt, schema, options, key);
      const result = parseJsonText(text);
      if (!result || typeof result !== "object" || Array.isArray(result)) {
        throw makeError("Hasil AI kosong atau bukan objek JSON.", { kind: "format" });
      }
      return result;
    });
    if (failed.length) {
      adoptModel(model);
      setStatus(`${failed[0].model} tidak dapat dipakai saat ini; otomatis memakai ${model}.`, "info");
    }
    return value;
  }

  function clearKey() {
    const names = storeNames();
    removeSession(names.keySession);
    removeSession(names.modelSession);
    removeDevice(names.keyDevice);
    removeDevice(names.modelDevice);
    if (keyInput) keyInput.value = "";
    if (rememberCheckbox) rememberCheckbox.checked = false;
    populateModels();
    if (guideNode) guideNode.open = true;
    setStatus(`API Key ${provider().name} dihapus dari sesi dan penyimpanan perangkat MathSMP pada browser ini.`, "info");
  }

  function init() {
    if (!renderPanel()) return;
    const stored = readDevice(PROVIDER_STORE) || readSession(PROVIDER_STORE);
    loadProvider(PROVIDERS[stored] ? stored : DEFAULT_PROVIDER);

    providerSelect.addEventListener("change", () => loadProvider(providerSelect.value, true));

    toggleButton.addEventListener("click", () => {
      const showing = keyInput.type === "text";
      keyInput.type = showing ? "password" : "text";
      toggleButton.textContent = showing ? "Lihat" : "Sembunyikan";
    });
    connectButton.addEventListener("click", testConnection);
    disconnectButton.addEventListener("click", clearKey);

    modelSelect.addEventListener("change", () => {
      if (modelSelect.value === "__custom") {
        modelInput.focus();
        modelInput.select();
      } else {
        modelInput.value = modelSelect.value;
      }
    });
    modelInput.addEventListener("input", syncModelSelect);

    rememberCheckbox.addEventListener("change", () => {
      const names = storeNames();
      if (!rememberCheckbox.checked) {
        const current = currentKey();
        removeDevice(names.keyDevice);
        removeDevice(names.modelDevice);
        if (current) writeSession(names.keySession, current);
        setStatus("Ingat perangkat dimatikan. Kunci persisten dihapus; sesi tab ini tetap dapat digunakan sampai ditutup.", "info");
      } else {
        setStatus("Setelah uji koneksi berhasil, API Key akan disimpan pada browser perangkat ini.", "info");
      }
    });

    keyInput.addEventListener("input", () => {
      const typed = keyInput.value;
      const detected = detectKeyProvider(cleanKey(typed));
      if (PROVIDERS[detected] && detected !== providerId) {
        // Kunci yang ditempel jelas milik penyedia lain: ganti penyedia otomatis dan pertahankan kunci yang diketik.
        loadProvider(detected, true);
        keyInput.value = typed;
        setStatus(`Kunci terdeteksi sebagai kunci ${PROVIDERS[detected].name}; penyedia diganti otomatis. Klik Uji koneksi untuk memeriksanya.`, "info");
        return;
      }
      setStatus("API Key berubah atau baru dimasukkan. Klik Uji koneksi untuk memeriksanya.", "info");
    });
  }

  window.MathSMPGemini = {
    generate,
    buildPrompt,
    schemaFor,
    testConnection,
    getModel: currentModel,
    getProvider: () => providerId
  };
  window.MathSMPAI = window.MathSMPGemini;

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
