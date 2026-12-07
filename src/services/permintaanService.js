
import { getToken } from "./authService.js";

const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const API_ORIGIN = API_URL.replace(/\/api\/?$/, "");

function urlFoto(foto) {
  if (!foto || typeof foto !== "string") return "";

  if (
    foto.startsWith("data:") ||
    foto.startsWith("http://") ||
    foto.startsWith("https://")
  ) {
    return foto;
  }

  return `${API_ORIGIN}${foto.startsWith("/") ? "" : "/"}${foto}`;
}

async function request(endpoint, options = {}) {
  const token = getToken();

  if (!token || token === "mock-token") {
    throw new Error("Sesi login tidak valid. Silakan login kembali.");
  }

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "Terjadi kesalahan pada server");
  }

  return data;
}

// Mengambil permintaan masuk dan terkirim
export async function getPermintaan() {
  const data = await request("/permintaan");

  return (data.permintaan || []).map((p) => ({
    ...p,
    barang: {
      ...p.barang,
      foto: urlFoto(p.barang?.foto),
    },
    lawan: {
      ...p.lawan,
      foto: urlFoto(p.lawan?.foto),
    },
    tawaran: p.tawaran
      ? {
          ...p.tawaran,
          foto: urlFoto(p.tawaran.foto),
        }
      : null,
  }));
}

// Mengubah status permintaan
export async function ubahStatus(id, status) {
  return request(`/permintaan/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

// Mengirim permintaan barter
export async function kirimRequestBarter({ barang, tawaran }) {
  return request("/permintaan", {
    method: "POST",
    body: JSON.stringify({
      barangId: barang.id,
      jenis: "barter",
      pesan: tawaran.catatan?.trim() || "Tidak ada catatan.",
      tawaran: {
        nama: tawaran.nama,
        foto: tawaran.foto,
        kondisi: tawaran.kondisi,
        deskripsi: "-",
      },
      caraPengambilan: tawaran.caraPengambilan,
    }),
  });
}

// Mengirim permintaan donasi
export async function kirimPermintaanDonasi({ barang, permintaan }) {
  const tambahan = [
    permintaan.catatan &&
      `Catatan: ${permintaan.catatan}`,
  ].filter(Boolean);

  const pesan = [
    permintaan.alasan,
    ...tambahan,
  ].join("\n\n");

  return request("/permintaan", {
    method: "POST",
    body: JSON.stringify({
      barangId: barang.id,
      jenis: "donasi",
      pesan,
      tawaran: null,
      caraPengambilan: permintaan.caraPengambilan,
    }),
  });
}

// Mengambil riwayat permintaan yang diterima
export async function getRiwayat() {
  const data = await request("/permintaan/riwayat");

  return (data.riwayat || []).map((r) => ({
    ...r,
    fotoBarang: urlFoto(r.fotoBarang),
    fotoLawan: urlFoto(r.fotoLawan),
  }));
}
