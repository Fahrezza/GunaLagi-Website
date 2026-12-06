import { getProfil } from "./authService";
import { getBarangById } from "./detailBarangService.js";
import { api, USE_API } from "./api.js";
import { getSocket } from "./socket.js";

const KEY = "pesan";

// Bentuk percakapan yang dikembalikan service (sama untuk localStorage dan API):
// { id, barang:{id,nama,foto,cara}, lawan:{nama,kota,foto}, pesan:[{id,dari,teks,waktu}], terakhir, belumDibaca }

function baca() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function tulis(data) {
  localStorage.setItem(KEY, JSON.stringify(data));
}

function saya() {
  const p = getProfil();
  if (!p) throw new Error("Belum login");
  return p;
}

// Identitas pada field "dari": email (localStorage) atau id (API).
export function getIdSaya() {
  const p = getProfil();
  if (!p) return "";
  return USE_API ? String(p.id) : p.email;
}

function lihat(c, email) {
  const lawan = c.peserta.find((x) => x.email !== email) ?? { email: "", nama: "Pengguna", kota: "", foto: "" };
  const batas = c.dibaca?.[email] ?? "";
  return {
    id: c.id,
    barang: c.barang,
    lawan,
    pesan: c.pesan,
    terakhir: c.pesan[c.pesan.length - 1] ?? null,
    belumDibaca: c.pesan.filter((m) => m.dari !== email && m.waktu > batas).length,
  };
}

const milikSaya = (c, email) => c.peserta.some((x) => x.email === email);

// Daftar percakapan yang sudah berisi pesan, terbaru di atas.
export async function getPercakapan() {
  if (USE_API) return api("/percakapan");

  const p = getProfil();
  if (!p) return [];
  return baca()
    .filter((c) => milikSaya(c, p.email) && c.pesan.length > 0)
    .map((c) => lihat(c, p.email))
    .sort((a, b) => b.terakhir.waktu.localeCompare(a.terakhir.waktu));
}

export async function getPercakapanById(id) {
  if (USE_API) {
    try {
      return await api(`/percakapan/${id}`);
    } catch {
      return null;
    }
  }

  const p = getProfil();
  if (!p) return null;
  const c = baca().find((x) => x.id === id && milikSaya(x, p.email));
  return c ? lihat(c, p.email) : null;
}

// Tanpa lawanAwal, lawannya pemilik barang (tombol Hubungi Pemilik).
// Dengan lawanAwal, lawannya orang itu (tombol Chat di Permintaan Masuk).
// Hasil: percakapan, { sendiri: true } kalau barang milik sendiri, atau null kalau barang tidak ada.
export async function bukaPercakapanBarang(barangId, lawanAwal = null) {
  if (USE_API) {
    try {
      return await api("/percakapan", {
        method: "POST",
        body: { barangId, denganId: lawanAwal?.email },
      });
    } catch {
      return null;
    }
  }

  const p = saya();
  const barang = await getBarangById(barangId);
  if (!barang) return null;

  const lawan = lawanAwal?.email
    ? lawanAwal
    : {
        email: barang.pemilikEmail || `contoh:${barang.pemilik}`,
        nama: barang.pemilik ?? "Pengguna",
        kota: barang.kota ?? "",
        foto: barang.pemilikFoto ?? "",
      };
  if (lawan.email === p.email) return { sendiri: true };

  const semua = baca();
  const ada = semua.find(
    (c) =>
      String(c.barang.id) === String(barang.id) &&
      milikSaya(c, p.email) &&
      milikSaya(c, lawan.email)
  );
  if (ada) return lihat(ada, p.email);

  const caraId = barang.cara ?? (barang.kategori === "Donasi" ? "donasi" : "barter");
  const baru = {
    id: crypto.randomUUID(),
    barang: { id: barang.id, nama: barang.nama, foto: barang.fotoList?.[0] ?? "", cara: caraId },
    peserta: [
      { email: p.email, nama: p.name, kota: p.kota ?? "", foto: p.picture ?? "" },
      { email: lawan.email, nama: lawan.nama, kota: lawan.kota ?? "", foto: lawan.foto ?? "" },
    ],
    pesan: [],
    dibaca: {},
    diubah: new Date().toISOString(),
  };
  // Percakapan kosong yang ditinggalkan dibersihkan supaya penyimpanan tidak menumpuk.
  tulis([...semua.filter((c) => c.pesan.length > 0), baru]);
  return lihat(baru, p.email);
}

export async function kirimPesan(id, teks) {
  const isi = String(teks ?? "").trim();
  if (!isi) throw new Error("Pesan kosong");

  if (USE_API) {
    await api(`/percakapan/${id}/pesan`, { method: "POST", body: { teks: isi } });
    return getPercakapanById(id);
  }

  const p = saya();
  const semua = baca();
  const c = semua.find((x) => x.id === id && milikSaya(x, p.email));
  if (!c) throw new Error("Percakapan tidak ditemukan");

  const waktu = new Date().toISOString();
  c.pesan.push({ id: crypto.randomUUID(), dari: p.email, teks: isi.slice(0, 1000), waktu });
  c.dibaca = { ...c.dibaca, [p.email]: waktu };
  c.diubah = waktu;
  tulis(semua);
  return lihat(c, p.email);
}

export async function tandaiDibaca(id) {
  if (USE_API) {
    await api(`/percakapan/${id}/dibaca`, { method: "POST" });
    return;
  }

  const p = saya();
  const semua = baca();
  const c = semua.find((x) => x.id === id && milikSaya(x, p.email));
  if (!c) return;
  c.dibaca = { ...c.dibaca, [p.email]: new Date().toISOString() };
  tulis(semua);
}

// Untuk lencana di Navbar.
export async function getJumlahBelumDibaca() {
  if (USE_API) {
    const r = await api("/percakapan/belum-dibaca");
    return r.jumlah ?? 0;
  }
  const daftar = await getPercakapan();
  return daftar.reduce((n, c) => n + c.belumDibaca, 0);
}

export function kirimLewatSocket(cid, teks) {
  const s = getSocket();
  if (!s.connected) return kirimPesan(cid, teks);
  return new Promise((resolve, reject) => {
    s.timeout(8000).emit("kirim", { cid, teks }, (err, res) => {
      if (err || !res?.ok) reject(new Error("Gagal mengirim"));
      else resolve(res.pesan);
    });
  });
}