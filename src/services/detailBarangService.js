import { getBarang } from "./barangService.js";
import { contohBarang } from "../data/contohBarang.js";
import { contohDetail } from "../data/contohDetail.js";
import { api, USE_API } from "./api.js";
import { petakanBarang } from "./pemetaanBarang.js";

const HARI = 24 * 60 * 60 * 1000;

// Melengkapi data barang agar halaman detail selalu punya semua field-nya.
function lengkapi(b) {
  const d = contohDetail[b.id];
  if (d) {
    return {
      fotoList: b.foto ? [b.foto] : [],
      ...b,
      kategoriBarang: d.kategoriBarang,
      kondisi: d.kondisi,
      catatan: d.catatan,
      tertarik: d.tertarik,
      pemilikBergabung: d.pemilikBergabung,
      dibuat: new Date(Date.now() - d.hariLalu * HARI).toISOString(),
    };
  }
  return { tertarik: 0, catatan: "", fotoList: b.foto ? [b.foto] : [], ...b };
}

// Semua fungsi async supaya mudah beralih antara localStorage dan server.
export async function getBarangById(id) {
  if (USE_API) {
    try {
      return petakanBarang(await api(`/barang/${encodeURIComponent(id)}`));
    } catch {
      // Barang contoh tidak ada di database, tetap bisa dibuka lewat id-nya.
      const contoh = contohBarang.find((b) => String(b.id) === String(id));
      return contoh ? lengkapi(contoh) : null;
    }
  }
  const asli = (await getBarang()).find((b) => String(b.id) === String(id));
  if (asli) return lengkapi(asli);
  const contoh = contohBarang.find((b) => String(b.id) === String(id));
  return contoh ? lengkapi(contoh) : null;
}

// Barang dengan kategori yang sama didahulukan, sisanya diisi barang lain.
export async function getBarangSerupa(barang, batas = 3) {
  const asli = await getBarang().catch(() => []);
  const sumber = (asli.length > 0 ? asli : contohBarang)
    .map(lengkapi)
    .filter((b) => String(b.id) !== String(barang.id));
  const sama = sumber.filter((b) => b.kategoriBarang && b.kategoriBarang === barang.kategoriBarang);
  const lain = sumber.filter((b) => !sama.includes(b));
  return [...sama, ...lain].slice(0, batas);
}
