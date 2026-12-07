import { getBarang, getBarangByIdAPI } from "./barangService.js";
import { contohBarang } from "../data/contohBarang.js";
import { contohDetail } from "../data/contohDetail.js";

const HARI = 24 * 60 * 60 * 1000;

function lengkapi(b) {
  const d = contohDetail[b.id];
  if (d) {
    return {
      fotoList: b.foto ? [b.foto] : [],
      ...b,
      kategoriBarang: b.kategoriBarang || d.kategoriBarang,
      kondisi: b.kondisi || d.kondisi,
      catatan: b.catatan || d.catatan,
      tertarik: d.tertarik,
      pemilikBergabung: d.pemilikBergabung,
      dibuat: b.dibuat || new Date(Date.now() - d.hariLalu * HARI).toISOString(),
    };
  }
  return {
    tertarik: 0,
    catatan: "",
    fotoList: b.foto ? [b.foto] : [],
    ...b,
  };
}

export async function getBarangById(id) {
  // ID contoh lama tetap dapat dibuka selama data contoh masih dipakai.
  const contoh = contohBarang.find((b) => b.id === id);
  if (contoh) return lengkapi(contoh);
  const barang = await getBarangByIdAPI(id);
  return lengkapi(barang);
}

export async function getBarangSerupa(barang, batas = 3) {
  const asli = await getBarang();
  const sumber = asli.map(lengkapi).filter((b) => b.id !== barang.id);
  const sama = sumber.filter((b) => b.kategoriBarang && b.kategoriBarang === barang.kategoriBarang);
  const lain = sumber.filter((b) => !sama.includes(b));
  return [...sama, ...lain].slice(0, batas);
}