
import { getSession, getToken } from "./authService.js";

const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const API_ORIGIN = API_URL.replace(/\/api\/?$/, "");

const SOCKET_USER_LAWAN = "__lawan__";

// ======================================================
// FORMAT URL FOTO
// ======================================================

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

// ======================================================
// REQUEST API
// ======================================================

async function request(endpoint, options = {}) {
  const token = getToken();

  if (!token) {
    throw new Error("Sesi login tidak ditemukan. Silakan login kembali.");
  }

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "Terjadi kesalahan pada server");
  }

  return data;
}

// ======================================================
// IDENTITAS PENGGUNA
// ======================================================

function penggunaSaya() {
  const sesi = getSession();

  if (!sesi) {
    throw new Error("Belum login");
  }

  return sesi;
}

// ======================================================
// MAPPING DATA BACKEND KE FORMAT KOMPONEN CHAT
// ======================================================

function formatPercakapan(row, emailSaya) {
  const pesanTerakhir = row.pesanTerakhir;

  return {
    id: String(row.id),
    permintaanId: row.permintaanId,

    barang: {
      id: row.barang?.id,
      nama: row.barang?.nama || "Barang",
      foto: urlFoto(row.barang?.foto),
      cara: row.jenis || "",
    },

    lawan: {
      id: row.lawan?.id,
      nama: row.lawan?.nama || "Pengguna",
      foto: urlFoto(row.lawan?.foto),
      kota: row.lawan?.kota || "",
    },

    pesan: [],

    terakhir: pesanTerakhir
      ? {
          id: pesanTerakhir.id,
          dari:
            Number(pesanTerakhir.pengirimId) ===
            Number(penggunaSaya().id)
              ? emailSaya
              : SOCKET_USER_LAWAN,
          teks: pesanTerakhir.isi,
          waktu: pesanTerakhir.dibuat,
        }
      : null,

    belumDibaca: Number(row.jumlahBelumDibaca || 0),
  };
}

function formatPesan(row, emailSaya) {
  return {
    id: String(row.id),
    dari: row.milikSaya ? emailSaya : SOCKET_USER_LAWAN,
    teks: row.isi,
    waktu: row.dibuat,
  };
}

// ======================================================
// 1. MENGAMBIL DAFTAR PERCAKAPAN
// ======================================================

export async function getPercakapan() {
  const sesi = penggunaSaya();

  const data = await request("/chat/percakapan");

  const percakapan = Array.isArray(data.percakapan)
    ? data.percakapan
    : [];

  return percakapan.map((row) =>
    formatPercakapan(row, sesi.email)
  );
}

// ======================================================
// 2. MENGAMBIL DETAIL PERCAKAPAN BERDASARKAN ID
// ======================================================

export async function getPercakapanById(id) {
  if (!id) return null;

  const sesi = penggunaSaya();

  const daftar = await getPercakapan();

  const percakapan = daftar.find(
    (item) => String(item.id) === String(id)
  );

  if (!percakapan) {
    return null;
  }

  const data = await request(
    `/chat/percakapan/${encodeURIComponent(id)}/pesan`
  );

  const pesan = Array.isArray(data.pesan)
    ? data.pesan.map((item) =>
        formatPesan(item, sesi.email)
      )
    : [];

  return {
    ...percakapan,
    pesan,
  };
}

// ======================================================
// 3. MENGAMBIL RIWAYAT PESAN
// ======================================================

export async function getPesan(id) {
  if (!id) {
    throw new Error("ID percakapan tidak valid");
  }

  const sesi = penggunaSaya();

  const data = await request(
    `/chat/percakapan/${encodeURIComponent(id)}/pesan`
  );

  return Array.isArray(data.pesan)
    ? data.pesan.map((item) =>
        formatPesan(item, sesi.email)
      )
    : [];
}

// ======================================================
// 4. MENGIRIM PESAN
// ======================================================

export async function kirimPesan(id, teks) {
  if (!id) {
    throw new Error("Percakapan tidak ditemukan");
  }

  if (!teks || !teks.trim()) {
    throw new Error("Pesan tidak boleh kosong");
  }

  const data = await request(
    `/chat/percakapan/${encodeURIComponent(id)}/pesan`,
    {
      method: "POST",
      body: JSON.stringify({
        isi: teks.trim(),
      }),
    }
  );

  const sesi = penggunaSaya();

  return {
    id: String(data.pesan.id),
    dari: sesi.email,
    teks: data.pesan.isi,
    waktu: data.pesan.dibuat,
  };
}

// ======================================================
// 5. MENANDAI PESAN SUDAH DIBACA
// ======================================================

export async function tandaiDibaca(id) {
  if (!id) return;

  await getPesan(id);
}

// ======================================================
// 6. MENGHITUNG PESAN BELUM DIBACA
// ======================================================

export async function getJumlahBelumDibaca() {
  const daftar = await getPercakapan();

  return daftar.reduce(
    (total, percakapan) =>
      total + Number(percakapan.belumDibaca || 0),
    0
  );
}

// ======================================================
// 7. MEMBUKA PERCAKAPAN DARI HALAMAN BARANG
// ======================================================

export async function bukaPercakapanBarang(barangId) {
  if (!barangId) return null;

  const sesi = penggunaSaya();

  const daftar = await getPercakapan();

  const percakapan = daftar.find(
    (item) => String(item.barang.id) === String(barangId)
  );

  if (percakapan) {
    return {
      id: percakapan.id,
      sendiri: false,
    };
  }

  return {
    id: null,
    sendiri: false,
    belumAda: true,
    pesan:
      "Belum ada percakapan. Kirim permintaan barter atau donasi terlebih dahulu.",
    penggunaId: sesi.id,
  };
}
