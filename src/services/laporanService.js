
import { getToken } from "./authService.js";

const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

// Mengirim laporan barang ke backend
export async function kirimLaporan({
  barangId,
  alasan,
  keterangan,
}) {
  const token = getToken();

  if (!token || token === "mock-token") {
    throw new Error(
      "Sesi login tidak valid. Silakan login kembali."
    );
  }

  const response = await fetch(`${API_URL}/laporan`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      barangId,
      alasan,
      keterangan: keterangan?.trim() || "",
    }),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.message || "Gagal mengirim laporan."
    );
  }

  return data.laporan;
}
