import { getProfil, getSession } from "./authService.js";
import { kecilkanGambar } from "../utils/gambar.js";
import { CARA } from "../data/opsiBarang.js";
import { api, USE_API } from "./api.js";
import { petakanBarang } from "./pemetaanBarang.js";

const KEY = "barang";

// Versi sinkron dari localStorage. Dipakai di dalam service dan sebagai nilai awal hook.
export function getBarangLokal() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

// Semua barang yang dibagikan. Mode API: dari database.
export async function getBarang() {
  if (!USE_API) return getBarangLokal();
  const daftar = await api("/barang");
  return daftar.map(petakanBarang);
}

// data: { nama, kategoriBarang, deskripsi, catatan, kondisi, cara, alamat, foto: File[] }
export async function tambahBarang(data) {
  const user = getSession();

  let foto;
  try {
    foto = await Promise.all(data.foto.map((f) => kecilkanGambar(f)));
  } catch {
    throw new Error("Foto tidak dapat diproses. Coba gunakan foto JPG atau PNG lain.");
  }

  if (USE_API) {
    const r = await api("/barang", {
      method: "POST",
      body: {
        nama: data.nama,
        deskripsi: data.deskripsi,
        catatan: data.catatan,
        kategori_barang: data.kategoriBarang,
        cara: data.cara,
        kondisi: data.kondisi,
        kota: user?.kota ?? "",
        alamat: data.alamat?.trim() || null,
        foto,
      },
    });
    return { id: String(r.id) };
  }

  const cara = CARA.find((c) => c.id === data.cara);
  const baru = {
    id: crypto.randomUUID(),
    pemilik: user?.name ?? "Pengguna",
    pemilikEmail: user?.email ?? "",
    kota: user?.kota ?? "",
    nama: data.nama,
    // "kategori" dipakai BarangCard untuk label Donasi atau Barter / Tukar.
    kategori: cara?.label ?? "",
    kategoriBarang: data.kategoriBarang,
    kondisi: data.kondisi,
    cara: data.cara,
    deskripsi: data.deskripsi,
    catatan: data.catatan,
    alamat: data.alamat?.trim() || "",
    foto: foto[0] ?? "",
    fotoList: foto,
    dibuat: new Date().toISOString(),
  };

  try {
    localStorage.setItem(KEY, JSON.stringify([baru, ...getBarangLokal()]));
  } catch {
    throw new Error("Penyimpanan browser penuh. Kurangi jumlah foto atau hapus barang lama.");
  }
  return baru;
}

// Barang milik pengguna yang login.
export async function getBarangSaya() {
  const p = getProfil();
  if (!p) return [];
  if (USE_API) {
    const daftar = await api("/barang/saya");
    return daftar.map(petakanBarang).map((b) => ({ ...b, pemilik: p.name, kota: p.kota || b.kota }));
  }
  return getBarangLokal()
    .filter((b) => b.pemilikEmail === p.email)
    .map((b) => ({ ...b, pemilik: p.name, kota: p.kota || b.kota }));
}
