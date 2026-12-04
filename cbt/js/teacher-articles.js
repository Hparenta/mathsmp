import { auth, db } from "./firebase-config.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import {
  collection, doc, addDoc, updateDoc, deleteDoc, getDocs, serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";
import { RUBRIK, esc, formatTanggal, fotoAman } from "../../assets/js/artikel-format.js";

const API_BASE = "https://backend.herdiantoparenta2.workers.dev";
const BATAS_FOTO = 600000; // dokumen Firestore dibatasi sekitar 1 MB

const $ = (id) => document.getElementById(id);
let user = null;
let artikel = [];
let editId = null;
let foto = "";

function pesan(text, error = false) {
  $("message").textContent = text;
  $("message").style.color = error ? "#b91c1c" : "#15803d";
  $("message").scrollIntoView({ block: "nearest" });
}

function jelaskan(error) {
  return error.code === "permission-denied"
    ? "Akses ditolak. Aturan Firestore untuk artikel belum dipasang (lihat docs/ARTIKEL.md)."
    : error.message;
}

function setFoto(value) {
  foto = value;
  $("preview").hidden = $("hapusFoto").hidden = !value;
  if (value) $("preview").src = value;
  else { $("preview").removeAttribute("src"); $("foto").value = ""; }
}

/* Foto diperkecil di browser agar muat disimpan bersama artikel. */
async function perkecil(file) {
  const bitmap = await createImageBitmap(file);
  for (const [sisi, mutu] of [[1280, 0.8], [1024, 0.7], [800, 0.6]]) {
    const skala = Math.min(1, sisi / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * skala);
    canvas.height = Math.round(bitmap.height * skala);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const data = canvas.toDataURL("image/jpeg", mutu);
    if (data.length <= BATAS_FOTO) return data;
  }
  throw new Error("Foto terlalu besar. Pilih foto lain.");
}

function kosongkan() {
  editId = null;
  $("form").reset();
  setFoto("");
  const now = new Date();
  $("tanggal").value = new Date(now - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function tampilDaftar() {
  $("list").innerHTML = artikel.length ? artikel.map((a) =>
    `<div class="item"><strong>${esc(a.judul)}</strong><br><small>${esc(RUBRIK[a.rubrik])} · ${esc(formatTanggal(a.tanggal))} · ${a.status === "terbit" ? "Terbit" : "Draf"}</small><br>` +
    `<button type="button" data-edit="${esc(a.id)}">Ubah</button><button type="button" class="merah" data-hapus="${esc(a.id)}">Hapus</button></div>`
  ).join("") : "<p>Belum ada tulisan.</p>";
}

async function muat() {
  const snap = await getDocs(collection(db, "articles"));
  artikel = snap.docs.map((d) => ({ ...d.data(), id: d.id }))
    .sort((a, b) => String(b.tanggal).localeCompare(String(a.tanggal)));
  tampilDaftar();
}

/* Mengapit tulisan yang diblok dengan tanda format, baris demi baris. */
document.querySelectorAll("[data-tanda]").forEach((btn) => btn.addEventListener("click", () => {
  const box = $("isi");
  const tanda = btn.dataset.tanda;
  const { selectionStart: awal, selectionEnd: akhir } = box;
  const pilih = box.value.slice(awal, akhir);
  const hasil = pilih.split("\n").map((baris) => {
    const [, depan, isi, belakang] = baris.match(/^(\s*(?:## |- |\d+\. )?\s*)(.*?)(\s*)$/);
    return isi ? depan + tanda + isi + tanda + belakang : baris;
  }).join("\n");
  const baru = pilih ? hasil : tanda + tanda;
  box.focus();
  if (box.value.length - pilih.length + baru.length > box.maxLength) {
    pesan("Isi tulisan sudah mencapai batas panjang.", true);
    return;
  }
  box.setRangeText(baru, awal, akhir, pilih ? "select" : "end");
  if (!pilih) box.setSelectionRange(awal + tanda.length, awal + tanda.length);
}));

$("foto").addEventListener("change", async () => {
  const file = $("foto").files[0];
  if (!file) return;
  try {
    setFoto(await perkecil(file));
    $("izin").checked = false;
  } catch (error) {
    setFoto("");
    pesan(error.message, true);
  }
});
$("hapusFoto").addEventListener("click", () => setFoto(""));
$("baru").addEventListener("click", kosongkan);

$("form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const status = event.submitter?.dataset.status || "draf";
  if (status === "terbit" && !$("izin").checked) {
    pesan("Centang pernyataan privasi sebelum menerbitkan.", true);
    return;
  }
  const data = { status, foto, updatedAt: serverTimestamp() };
  ["rubrik", "judul", "tanggal", "penulis", "ringkasan", "isi"].forEach((k) => { data[k] = $(k).value.trim(); });
  const buttons = $("form").querySelectorAll("button");
  buttons.forEach((b) => { b.disabled = true; });
  try {
    if (editId) await updateDoc(doc(db, "articles", editId), data);
    else await addDoc(collection(db, "articles"), { ...data, authorUid: user.uid, createdAt: serverTimestamp() });
    kosongkan();
    await muat();
    pesan(status === "terbit" ? "Tulisan sudah terbit." : "Draf tersimpan.");
  } catch (error) {
    pesan(jelaskan(error), true);
  } finally {
    buttons.forEach((b) => { b.disabled = false; });
  }
});

$("list").addEventListener("click", async (event) => {
  const { edit, hapus } = event.target.dataset;
  const a = artikel.find((x) => x.id === (edit || hapus));
  if (!a) return;
  if (edit) {
    kosongkan();
    editId = a.id;
    ["rubrik", "judul", "tanggal", "penulis", "ringkasan", "isi"].forEach((k) => { $(k).value = a[k] || ""; });
    setFoto(fotoAman(a.foto));
    $("form").scrollIntoView();
  } else if (confirm(`Hapus "${a.judul}"?`)) {
    try {
      await deleteDoc(doc(db, "articles", a.id));
      if (editId === a.id) kosongkan();
      await muat();
      pesan("Tulisan dihapus.");
    } catch (error) {
      pesan(jelaskan(error), true);
    }
  }
});

onAuthStateChanged(auth, async (current) => {
  if (!current) { location.replace("teacher-login.html"); return; }
  try {
    const response = await fetch(`${API_BASE}/api/auth/me`, {
      headers: { Authorization: `Bearer ${await current.getIdToken()}` },
      cache: "no-store"
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || result.user?.role !== "teacher" || result.user?.isActive !== true) {
      throw new Error("Akses ditolak. Halaman ini hanya untuk guru aktif.");
    }
    user = current;
    $("content").hidden = false;
    kosongkan();
    $("penulis").defaultValue = result.user.displayName || "";
    $("penulis").value = $("penulis").defaultValue;
    pesan("");
    await muat();
  } catch (error) {
    pesan(jelaskan(error), true);
  }
});
