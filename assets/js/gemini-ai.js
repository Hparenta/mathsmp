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
      note: "Groq sangat cepat, tetapi batas token per menit pada paket gratis kecil. Buat sekitar 10 soal atau kurang untuk satu permintaan; jika hasil terpotong atau muncul pesan batas, kurangi jumlah soal/tugas.",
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

  function schemaFor(generatorType) {
    if (generatorType === "modul") {
      return objectSchema({
        prior: stringProperty("Kompetensi awal dan prasyarat belajar."),
        understanding: stringProperty("Pemahaman bermakna."),
        trigger: stringProperty("Pertanyaan pemantik yang kontekstual."),
        model: stringProperty("Model, pendekatan, metode, dan strategi pembelajaran."),
        opening: stringProperty("Kegiatan pendahuluan terperinci."),
        core: stringProperty("Kegiatan inti terperinci, runtut, berpusat pada peserta didik dan disertai aktivitas guru serta peserta didik."),
        closing: stringProperty("Kegiatan penutup, simpulan, refleksi, umpan balik, dan tindak lanjut."),
        assessment: stringProperty("Asesmen diagnostik, formatif, sumatif, teknik, instrumen, dan kriteria/rubrik."),
        differentiation: stringProperty("Diferensiasi, dukungan, remedial, dan pengayaan."),
        reflection: stringProperty("Pertanyaan refleksi untuk guru dan peserta didik.")
      });
    }
    if (generatorType === "lkpd") {
      return objectSchema({
        materials: stringProperty("Alat, bahan, media, dan sumber belajar."),
        stimulus: stringProperty("Stimulus kontekstual yang memadai, termasuk data atau situasi yang diperlukan untuk menjawab tugas."),
        instructions: stringProperty("Petunjuk pengerjaan yang jelas untuk peserta didik SMP."),
        activity: stringProperty("Langkah kegiatan berurutan; satu langkah per baris."),
        tasks: { type: "array", items: stringProperty("Pertanyaan atau tugas LKPD yang dapat dikerjakan berdasarkan stimulus dan tujuan." ) },
        reflection: stringProperty("Pertanyaan refleksi peserta didik.")
      });
    }
    return objectSchema({
      questions: {
        type: "array",
        items: objectSchema({
          type: { type: "string", enum: ["pg", "isian", "uraian"] },
          question: stringProperty("Pernyataan soal secara lengkap dan mandiri."),
          options: { type: "array", items: stringProperty("Satu pilihan jawaban. Untuk pilihan ganda harus tepat empat pilihan.") },
          answer: stringProperty("Untuk PG gunakan huruf A, B, C, atau D; untuk isian/uraian tulis jawaban akhir."),
          explanation: stringProperty("Pembahasan atau alasan jawaban yang benar, dengan langkah hitung jika diperlukan.")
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
      tujuan_pembelajaran_khusus_TPK: data.objective || "Tidak tersedia",
      dimensi_profil_lulusan: data.dimensions || "Tidak ditentukan",
      alokasi_waktu: data.allocation || "Tidak ditentukan",
      referensi_ATP: data.atpReference || "Tidak menggunakan ATP terintegrasi; gunakan CP/TP/TPK yang diisi guru",
      arahan_tambahan: data.aiInstruction || "Tidak ada"
    };

    const common = [
      "Anda adalah asisten perancang pembelajaran lintas mata pelajaran untuk pendidikan SMP/MTs Indonesia. Anda harus mengikuti mata pelajaran yang dipilih guru, bukan menganggap semua permintaan sebagai Matematika.",
      `MATA PELAJARAN YANG HARUS DIIKUTI: ${subject}. Semua konsep, istilah, stimulus, aktivitas, soal, asesmen, dan rubrik harus sesuai dengan disiplin ilmu ini. Jangan mengubah mata pelajaran atau menyisipkan materi Matematika kecuali memang relevan dengan mata pelajaran yang dipilih.`,
      "Tulis seluruh keluaran dalam Bahasa Indonesia yang baik, jelas, spesifik, sesuai tingkat kelas, dapat dilaksanakan guru SMP, dan tidak bertele-tele.",
      "Gunakan CP, TP, TPK, dan referensi ATP yang diberikan guru sebagai acuan. Pertahankan redaksi tujuan yang berasal dari dokumen guru; jangan mengganti atau mengklaimnya sebagai dokumen resmi lain.",
      "Jika guru tidak memberikan CP/TP/TPK atau ATP, jangan mengarang kutipan CP resmi, nomor regulasi, atau sumber. Susun draf berdasarkan materi dan arahan yang tersedia, serta jangan menyatakan bahwa rumusan buatan AI adalah CP resmi.",
      "Pilih pendekatan, aktivitas, stimulus, bentuk respons, dan bukti belajar yang sesuai dengan karakteristik mata pelajaran. Jangan memaksakan perhitungan matematika pada mata pelajaran lain. Pertimbangkan praktik, eksperimen, diskusi, membaca, menulis, pengamatan, karya, gerak, atau analisis sumber hanya jika relevan dan realistis.",
      "Jaga kesesuaian tingkat kesulitan dengan kelas yang dipilih. Aktivitas harus realistis dengan sumber daya sekolah yang wajar; jangan mengasumsikan laboratorium, internet stabil, atau perangkat setiap siswa tersedia.",
      isMath
        ? "Untuk materi Matematika, periksa ulang setiap perhitungan, bilangan, operasi, satuan, kunci, dan pembahasan secara mandiri."
        : "Untuk mata pelajaran selain Matematika, periksa ketepatan konsep, istilah, fakta, penalaran, dan kesesuaian jawaban dengan materi. Jangan mengarang kutipan atau sumber. Jika ada fakta yang bergantung pada sumber tertentu tetapi sumber tidak diberikan, hindari menyajikannya sebagai kutipan atau kepastian resmi.",
      "Hindari soal ambigu atau lebih dari satu jawaban benar jika tidak diminta. Jangan menyertakan data pribadi peserta didik. Jangan mengembalikan Markdown fence; jawaban harus mengikuti skema JSON yang diminta."
    ].join("\n");

    if (generatorType === "modul") {
      const fields = ["prior", "understanding", "trigger", "model", "opening", "core", "closing", "assessment", "differentiation", "reflection"];
      const current = Object.fromEntries(fields.map(key => [key, data[key] || ""]));
      const modeText = mode === "revise"
        ? `TUGAS REVISI: Perbaiki dokumen sesuai instruksi berikut: ${revision}. Pertahankan bagian yang sudah baik dari dokumen saat ini, perbaiki hanya yang perlu, dan kembalikan semua field lengkap agar dokumen dapat dibangun ulang.\nDOKUMEN SAAT INI:\n${previousText}`
        : "TUGAS: Susun draf modul ajar yang substantif, bukan sekadar kerangka atau daftar judul. Isi semua bagian dengan kegiatan konkret, urutan waktu yang masuk akal sesuai alokasi, pertanyaan/tugas, asesmen yang benar-benar dapat digunakan, kriteria keberhasilan, serta diferensiasi yang operasional.";
      return `${common}\n\nJENIS DOKUMEN: MODUL AJAR ${subject.toUpperCase()} UNTUK SMP/MTs.\nKONTEKS ATP DAN FORMULIR:\n${JSON.stringify(context, null, 2)}\n\nDATA ISIAN SAAT INI:\n${JSON.stringify(current, null, 2)}\n\n${modeText}\n\nSYARAT KHUSUS:\n- Jangan mengisi atau mengarang CP resmi. Gunakan CP hanya jika guru telah memberikannya; jika tidak tersedia, jangan membuat bagian CP baru seolah-olah resmi.\n- Kegiatan inti harus berurutan, menyebut aktivitas guru dan peserta didik, serta sesuai dengan karakteristik mata pelajaran ${subject}.\n- Terapkan pengalaman belajar yang bermakna, berkesadaran, dan menggembirakan secara wajar; jangan sekadar menempelkan istilah tersebut.\n- Sertakan estimasi waktu tiap tahap jika alokasi tersedia dan pastikan totalnya masuk akal.\n- Asesmen harus memiliki contoh instrumen, indikator, kriteria keberhasilan, atau rubrik yang sesuai dengan kompetensi yang diukur.\n- Diferensiasi harus konkret untuk kebutuhan dukungan dan pengayaan.\n- Isi semua 10 field dalam JSON; gunakan string dengan pemisah baris untuk butir berurutan.`;
    }

    if (generatorType === "lkpd") {
      const fields = ["materials", "stimulus", "instructions", "activity", "reflection"];
      const current = Object.fromEntries(fields.map(key => [key, data[key] || ""]));
      const taskCount = Math.max(1, Math.min(20, Number.parseInt(data.taskCount, 10) || 5));
      const modeText = mode === "revise"
        ? `TUGAS REVISI: Revisi LKPD sesuai instruksi: ${revision}. Pertahankan isi dokumen yang masih relevan. Kembalikan semua field dan tepat ${taskCount} tugas.\nDOKUMEN SAAT INI:\n${previousText}`
        : `TUGAS: Buat LKPD siap pakai, bukan template kosong. Buat stimulus mandiri yang cukup, petunjuk yang jelas, langkah kegiatan aktif dan kolaboratif, serta tepat ${taskCount} pertanyaan/tugas yang meningkat dari pemahaman ke penalaran/penerapan sesuai mata pelajaran.`;
      return `${common}\n\nJENIS DOKUMEN: LKPD ${subject.toUpperCase()} UNTUK SMP/MTs.\nKONTEKS ATP DAN FORMULIR:\n${JSON.stringify(context, null, 2)}\nBENTUK KERJA: ${data.grouping || "Individu"}.\nBENTUK RESPONS: ${data.taskType || "Jawaban singkat"}.\nJUMLAH TUGAS: ${taskCount}.\nISIAN SAAT INI:\n${JSON.stringify(current, null, 2)}\n\n${modeText}\n\nSYARAT KHUSUS:\n- Setiap tugas harus dapat dikerjakan berdasarkan stimulus, data, sumber, dan materi yang disediakan.\n- Pastikan stimulus dan instruksi cocok dengan karakteristik mata pelajaran; jangan memakai konteks hitungan jika tidak relevan.\n- Gunakan situasi nyata yang dekat dengan peserta didik tanpa memaksakan konteks lokal.\n- Jangan menampilkan kunci jawaban pada lembar siswa.\n- Kembalikan materials, stimulus, instructions, activity, tasks, reflection. Activity berupa satu string dengan tiap langkah pada baris baru; tasks berupa array tepat ${taskCount} elemen.`;
    }

    const requestedCount = Math.max(1, Math.min(40, Number.parseInt(data.questionCount, 10) || 10));
    const questionType = data.questionType || "pg";
    const typeText = { pg: "pilihan ganda", isian: "isian singkat", uraian: "uraian", campuran: "campuran PG, isian singkat, dan uraian" }[questionType] || "pilihan ganda";
    const modeText = mode === "revise"
      ? `TUGAS REVISI: Revisi naskah soal mengikuti instruksi: ${revision}. Pertahankan jumlah soal tepat ${requestedCount} dan bentuk ${typeText}. Gunakan dokumen saat ini sebagai dasar, tetapi perbaiki soal yang diminta.\nDOKUMEN SAAT INI:\n${previousText}`
      : `TUGAS: Buat tepat ${requestedCount} butir soal tipe ${typeText}, lengkap dan siap digunakan sebagai draf evaluasi kelas.`;
    const mathSpecific = isMath
      ? "- Untuk soal Matematika, kerjakan ulang setiap perhitungan sebelum menetapkan kunci dan pembahasan. Tampilkan satuan dan langkah penyelesaian yang diperlukan."
      : "- Untuk mata pelajaran selain Matematika, gunakan istilah dan konsep yang tepat sesuai disiplin ilmu; pastikan kunci benar dan pembahasan menjelaskan alasan berdasarkan informasi pada soal atau pengetahuan mapel yang mapan.";
    return `${common}\n\nJENIS DOKUMEN: NASKAH SOAL ${subject.toUpperCase()} SMP/MTs.\nKONTEKS ATP DAN FORMULIR:\n${JSON.stringify(context, null, 2)}\nJUMLAH SOAL: ${requestedCount}.\nBENTUK SOAL: ${typeText}.\nPETUNJUK PENGERJAAN: ${data.instruction || "Bacalah setiap soal dengan teliti."}\n\n${modeText}\n\nSYARAT KHUSUS:\n- Semua butir harus mengukur TP/TPK atau tujuan yang dipilih dan sesuai dengan mata pelajaran ${subject}. Variasikan konteks dan proses berpikir; jangan mengulang soal yang sama dengan angka atau kata berbeda.\n- Untuk pilihan ganda, setiap soal harus memiliki tepat empat opsi A-D yang masuk akal, hanya satu jawaban benar, dan distraktor harus sejenis serta tidak ambigu. Field answer harus berupa huruf A, B, C, atau D.\n- Untuk isian/uraian, options harus array kosong dan answer berisi jawaban final atau pokok jawaban yang dinilai.\n- Untuk bentuk campuran, distribusikan jenis pg/isian/uraian secara seimbang sedekat mungkin sambil tetap berjumlah tepat ${requestedCount}.\n${mathSpecific}\n- Sertakan pembahasan atau alasan kunci yang jelas, bukan hanya mengulang jawaban.\n- Hindari menyebut soal ini sebagai soal TKA. Ini adalah naskah kuis/evaluasi reguler kecuali guru menyatakan lain.\n- Kembalikan array questions tepat ${requestedCount} elemen dengan field type, question, options, answer, explanation.`;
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
