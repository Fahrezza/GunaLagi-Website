
import { getToken } from "./authService.js";

const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const SERVER_URL = API_URL.replace(/\/api\/?$/, "");

async function request(endpoint, options = {}) {
  const response = await fetch(`${API_URL}${endpoint}`, options);

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "Terjadi kesalahan pada server");
  }

  return data;
}

function normalisasiURLFoto(foto) {
  if (!foto) return "";

  if (foto.startsWith("http://") || foto.startsWith("https://")) {
    return foto;
  }

  return `${SERVER_URL}${foto.startsWith("/") ? "" : "/"}${foto}`;
}

function normalisasiBarang(item) {
  const fotoList = (item.fotoList || []).map(normalisasiURLFoto);

  const caraLabel =
    item.cara === "donasi" ? "Donasi" : "Barter / Tukar";

  return {
    ...item,
    id: String(item.id),

    kategori: caraLabel,

    fotoList,
    foto: fotoList[0] || "",

    // Data pemilik barang
    pemilik: item.pemilik || "",
    fotoProfil: normalisasiURLFoto(
      item.fotoProfil || item.foto_profil
    ),

    kota: item.kota || "",
    provinsi: item.provinsi || "",

    tertarik: Number(item.tertarik || 0),
  };
}

export async function getBarang() {
  const data = await request("/barang");

  return (data.barang || []).map(normalisasiBarang);
}

export async function getBarangByIdAPI(id) {
  const data = await request(`/barang/${encodeURIComponent(id)}`);

  return normalisasiBarang(data.barang);
}

export async function getBarangSayaAPI() {
  const token = getToken();

  if (!token) {
    throw new Error("Silakan login terlebih dahulu");
  }

  const data = await request("/barang/saya", {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  return (data.barang || []).map(normalisasiBarang);
}

export async function tambahBarang(data) {
  const token = getToken();

  if (!token || token === "mock-token") {
    throw new Error(
      "Fitur membagikan barang memerlukan akun backend. Login menggunakan akun yang tersimpan di MySQL."
    );
  }

  const formData = new FormData();

  formData.append("nama", data.nama);
  formData.append("kategori", data.kategoriBarang);
  formData.append("deskripsi", data.deskripsi || "");
  formData.append("catatan", data.catatan || "");
  formData.append("kondisi", data.kondisi);
  formData.append("cara", data.cara);

  data.foto.forEach((file) => {
    formData.append("foto", file);
  });

  const result = await request("/barang", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: formData,
  });

  return result;
}

export const getBarangSaya = getBarangSayaAPI;
