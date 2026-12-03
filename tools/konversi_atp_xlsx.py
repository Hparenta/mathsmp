#!/usr/bin/env python3
"""Mengonversi workbook ATP dan IKTP (format v9) menjadi data/atp/matematika/atp-data.js.

Pemakaian:
  python3 tools/konversi_atp_xlsx.py SUMBER.xlsx data/atp/matematika/atp-data.js [path-xlsx-publik-di-web]

Lembar yang dibaca: "ATP Matematika Fase D", "IKTP & KKTP (Rubrik)",
"Pengalaman Belajar & Asesmen". Baris TP pada lembar ATP dipasangkan dengan
baris IKTP menurut urutan (jumlahnya harus sama).
"""
import json, re, sys
import openpyxl

src, out = sys.argv[1], sys.argv[2]
web_file = sys.argv[3] if len(sys.argv) > 3 else "../../data/atp/matematika/ATP_dan_IKTP_Matematika_FaseD_Publik.xlsx"
wb = openpyxl.load_workbook(src, data_only=True)
atp, ik, pel = wb["ATP Matematika Fase D"], wb["IKTP & KKTP (Rubrik)"], wb["Pengalaman Belajar & Asesmen"]
s = lambda v: "" if v is None else str(v).strip()
num = lambda v: int(v) if isinstance(v, (int, float)) else None

# --- IKTP, KKTP ---
def parse_kriteria(cell):
    rows = []
    for line in s(cell).split("\n"):
        line = line.strip().lstrip("▪").strip()
        if not line:
            continue
        k, _, d = line.partition(": ")
        rows.append((k.strip(), d.strip()))
    return rows

tp_rows = []
for r in range(12, ik.max_row + 1):
    kode = s(ik.cell(r, 1).value)
    if not re.match(r"^PB-", kode):
        continue
    iktp = [re.sub(r"^IKTP\s*\d+\s*:\s*", "", l.strip()) for l in s(ik.cell(r, 7).value).split("\n") if l.strip()]
    teknik = s(ik.cell(r, 8).value)
    t = {m.group(1): m.group(2).strip() for m in (re.match(r"^(AoL|AfL|AaL):\s*(.*)$", l.strip()) for l in teknik.split("\n")) if m}
    cols = [parse_kriteria(ik.cell(r, c).value) for c in (9, 10, 11, 12)]
    n = len(cols[0])
    assert all(len(c) == n for c in cols), f"Jumlah kriteria KKTP tidak sama pada {kode}"
    kktp = [{"kriteria": cols[0][i][0], "skor1": cols[0][i][1], "skor2": cols[1][i][1], "skor3": cols[2][i][1], "skor4": cols[3][i][1]} for i in range(n)]
    tp_rows.append({"kode": kode, "kodeUnit": s(ik.cell(r, 2).value), "tp": s(ik.cell(r, 6).value), "iktp": iktp,
                    "teknikAsesmen": teknik, "aol": t.get("AoL", ""), "afl": t.get("AfL", ""), "aal": t.get("AaL", ""),
                    "kktp": kktp, "jpTP": num(ik.cell(r, 13).value)})

# --- Pengalaman belajar per pokok bahasan (kunci: nomor PB) ---
pengalaman = {}
for r in range(5, pel.max_row + 1):
    no = s(pel.cell(r, 1).value)
    if not no:
        continue
    pengalaman[no] = {"rujukan": s(pel.cell(r, 4).value), "memahami": s(pel.cell(r, 5).value), "mengaplikasi": s(pel.cell(r, 6).value),
                      "merefleksi": s(pel.cell(r, 7).value), "asesmenAwal": s(pel.cell(r, 8).value), "asesmenProses": s(pel.cell(r, 9).value),
                      "asesmenAkhir": s(pel.cell(r, 10).value), "pertanyaanRefleksi": s(pel.cell(r, 11).value)}

# --- ATP ---
topics, rekap, cur, idx = [], [], None, 0
for r in range(6, atp.max_row + 1):
    a, b, c, d, e, f, g, h, i, j, k = [atp.cell(r, x).value for x in range(1, 12)]
    a = s(a)
    if a == "∑":
        rekap.append({"jenis": "total", "judul": s(b), "kelas": s(j), "semester": int(k), "jpTP": num(f), "jpUH": num(g), "totalJP": num(h)})
        cur = None
        continue
    if a == "▸":
        rekap.append({"jenis": "cadangan", "judul": s(b), "kelas": s(j), "semester": int(k), "totalJP": num(h), "keterangan": s(c)})
        cur = None
        continue
    if a:
        pb_key = a
        isproyek = a == "★"
        kode = "PB-★" if isproyek else ("PB-P" if a == "P" else f"PB-{int(a):02d}")
        cur = {"no": "Proyek" if isproyek else a, "kode": kode, "materi": s(b), "tujuanUnit": s(c), "kelas": s(j), "semester": int(k),
               "isProyek": isproyek, "isPengayaan": a == "P", "pengalamanBelajar": pengalaman.get(a if not isproyek else "★"),
               "subPokokBahasan": [], "uh": None}
        topics.append(cur)
    if cur is None:
        continue
    if s(d).startswith("Sumatif Lingkup Materi"):
        cur["uh"] = {"jp": num(g), "keterangan": s(e)}
        continue
    row = tp_rows[idx]; idx += 1
    assert row["kode"].startswith(cur["kode"]), (row["kode"], cur["kode"])
    assert row["jpTP"] == num(f), (row["kode"], row["jpTP"], f)
    assert s(ik.cell(12 + idx - 1, 5).value) == s(d), row["kode"]
    cur["subPokokBahasan"].append({**row, "materi": s(d), "tujuan": row["tp"], "jpTPK": num(f), "jpUH": None, "jpTotal": num(f),
                                   "dimensi": s(i), "tpTeks": s(e)})
assert idx == len(tp_rows), "Jumlah TP pada lembar ATP dan IKTP berbeda"
for t in topics:
    jp = sum(x["jpTPK"] for x in t["subPokokBahasan"]); uh = (t["uh"] or {}).get("jp") or 0
    t["jpTP"], t["jpUH"], t["jpTotal"] = jp, uh, jp + uh
    t["tp"] = t["tujuanUnit"]  # nama lama dipertahankan agar generator lain tetap bekerja

pedoman = []
for r in range(6, 10):
    pedoman.append({"interval": s(ik.cell(r, 1).value), "kategori": s(ik.cell(r, 3).value), "status": s(ik.cell(r, 5).value), "tindakLanjut": s(ik.cell(r, 7).value)})

record = {
    "id": "atp-matematika-fase-d-v9",
    "judul": "ATP dan IKTP Matematika Fase D (v9) – Kurikulum Merdeka & Pembelajaran Mendalam",
    "versi": "v9",
    "kelas": "VII–IX", "cakupanKelas": ["VII", "VIII", "IX"], "fase": "D", "tahunAjaran": "2026/2027",
    "satuanPendidikan": "SMP Negeri 1 Tabang", "lokasi": "Kecamatan Tabang, Kabupaten Mamasa, Sulawesi Barat",
    "ringkasan": "ATP utama Matematika Fase D kelas VII, VIII, dan IX: tujuan unit/bab, tujuan pembelajaran (TP) per subpokok bahasan, IKTP, KKTP (rubrik skor 1–4), pengalaman belajar, asesmen, alokasi JP, dan dimensi profil lulusan.",
    "file": web_file,
    "jumlahPokokBahasan": len([t for t in topics if not t["isProyek"]]),
    "jumlahProyek": len([t for t in topics if t["isProyek"]]),
    "jumlahTP": len(tp_rows),
    "jumlahSubPokokBahasan": len(tp_rows),
    "totalJPTatapMuka": sum(x["jpTP"] for x in tp_rows),
    "catatanPenggunaan": [
        "Subpokok bahasan = Tujuan Pembelajaran (TP) yang dinilai; istilah TPK tidak dipakai lagi pada ATP v9.",
        "Tiap TP memiliki IKTP, teknik asesmen, dan KKTP (rubrik skor 1–4). JP Sumatif Lingkup Materi (UH) dicatat pada tingkat pokok bahasan.",
        "Workbook tidak memuat teks Capaian Pembelajaran (CP) per pokok bahasan secara terpisah pada lembar ATP; generator tidak mengisi CP otomatis.",
    ],
    "pedomanKKTP": pedoman,
    "aturanKetuntasan": s(ik["A10"].value),
    "pokokBahasan": topics,
    "rekapSemester": rekap,
}
with open(out, "w", encoding="utf-8") as fh:
    fh.write("/* Data ATP disusun dari workbook ATP dan IKTP Matematika Fase D v9 (tools/konversi_atp_xlsx.py). Jangan disunting manual. */\n")
    fh.write("window.daftarATP = " + json.dumps([record], ensure_ascii=False, indent=2) + ";\n")
print("TP:", len(tp_rows), "PB:", len(topics), "rekap:", len(rekap), "JP:", record["totalJPTatapMuka"])
