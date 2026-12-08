
import { io } from "socket.io-client";
import { getToken } from "./authService.js";

const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const SOCKET_URL = API_URL.replace(/\/api\/?$/, "");

let socket = null;

// ======================================================
// 1. MEMBUAT KONEKSI SOCKET
// ======================================================

export function connectSocket() {
  const token = getToken();

  if (!token) {
    throw new Error("Token login tidak ditemukan");
  }

  // Gunakan koneksi yang sudah tersedia.
  if (socket) {
    if (socket.auth?.token !== token) {
      socket.disconnect();
      socket = null;
    } else {
      if (!socket.connected) {
        socket.connect();
      }

      return socket;
    }
  }

  socket = io(SOCKET_URL, {
    autoConnect: false,

    auth: {
      token,
    },

    reconnection: true,
    reconnectionAttempts: 5,
    reconnectionDelay: 1000,
  });

  socket.connect();

  return socket;
}

// ======================================================
// 2. MENGAMBIL INSTANCE SOCKET
// ======================================================

export function getSocket() {
  return socket;
}

// ======================================================
// 3. BERGABUNG KE ROOM PERCAKAPAN
// ======================================================

export function gabungPercakapan(percakapanId) {
  return new Promise((resolve, reject) => {
    if (!socket || !socket.connected) {
      reject(new Error("Socket belum terhubung"));
      return;
    }

    socket.emit(
      "gabung_percakapan",
      Number(percakapanId),
      (hasil) => {
        if (hasil?.success) {
          resolve(hasil);
        } else {
          reject(
            new Error(
              hasil?.message || "Gagal bergabung ke percakapan"
            )
          );
        }
      }
    );
  });
}

// ======================================================
// 4. KELUAR DARI ROOM PERCAKAPAN
// ======================================================

export function keluarPercakapan(percakapanId) {
  if (!socket || !socket.connected) return;

  socket.emit(
    "keluar_percakapan",
    Number(percakapanId)
  );
}

// ======================================================
// 5. MENDENGARKAN PESAN BARU
// ======================================================

export function onPesanBaru(callback) {
  if (!socket) {
    throw new Error("Socket belum dibuat");
  }

  socket.on("pesan_baru", callback);

  return () => {
    socket.off("pesan_baru", callback);
  };
}

// ======================================================
// 6. MEMUTUSKAN KONEKSI
// ======================================================

export function disconnectSocket() {
  if (!socket) return;

  socket.disconnect();
  socket = null;
}
