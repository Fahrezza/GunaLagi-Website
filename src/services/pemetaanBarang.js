import { getSession } from "./authService.js";

// Mengubah JSON dari API ke bentuk yang dipakai halaman. Alamat sengaja tidak ikut.
export function petakanBarang(b) {
  const sesi = getSession();
  const milikSaya = sesi && String(b.pemilik_id) === String(sesi.id);
  const fotoList = Array.isArray(b.foto) ? b.foto : b.foto ? [b.foto] : [];
  return {
    id: String(b.id),
    nama: b.nama,
    deskripsi: b.deskripsi ?? "",
    catatan: b.catatan ?? "",
    kota: b.kota ?? "",
    kondisi: b.kondisi ?? "",
    status: b.status ?? "tersedia",
    cara: b.cara,
    kategori: b.cara === "donasi" ? "Donasi" : "Barter / Tukar",
    kategoriBarang: b.kategori_barang,
    fotoList,
    foto: fotoList[0] ?? "",
    pemilikId: String(b.pemilik_id),
    pemilikEmail: milikSaya ? sesi.email : `id:${b.pemilik_id}`,
    pemilik: b.pemilik_nama ?? "Pengguna",
    pemilikFoto: b.pemilik_foto ?? "",
    pemilikBergabung: b.pemilik_bergabung ?? null,
    tertarik: b.tertarik ?? 0,
    dibuat: b.dibuat ?? new Date().toISOString(),
  };
}
