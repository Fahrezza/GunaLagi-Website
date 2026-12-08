
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const path = require("path");
const http = require("http");
const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");

const db = require("./config/database");

const authRoutes = require("./routes/authRoutes");
const barangRoutes = require("./routes/barangRoutes");
const profilRoutes = require("./routes/profilRoutes");
const permintaanRoutes = require("./routes/permintaanRoutes");
const chatRoutes = require("./routes/chatRoutes");
const laporanRoutes = require("./routes/laporanRoutes");

const app = express();
const httpServer = http.createServer(app);

const CLIENT_URL = process.env.CLIENT_URL || "http://localhost:5173";

// ======================================================
// 1. KONFIGURASI SOCKET.IO
// ======================================================

const io = new Server(httpServer, {
  cors: {
    origin: CLIENT_URL,
    methods: ["GET", "POST"],
  },
});

// Agar Socket.IO bisa diakses melalui controller
app.set("io", io);

// ======================================================
// 2. MIDDLEWARE EXPRESS
// ======================================================

app.use(
  cors({
    origin: CLIENT_URL,
  })
);

app.use(express.json());

app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// ======================================================
// 3. ROUTE UTAMA
// ======================================================

app.get("/", (_req, res) => {
  res.json({
    message: "GunaLagi API berjalan!",
  });
});

// ======================================================
// 4. API ROUTES
// ======================================================

app.use("/api/auth", authRoutes);
app.use("/api/barang", barangRoutes);
app.use("/api/profil", profilRoutes);
app.use("/api/permintaan", permintaanRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/laporan", laporanRoutes);

// ======================================================
// 5. AUTENTIKASI SOCKET.IO DENGAN JWT
// ======================================================

io.use((socket, next) => {
  try {
    const token = socket.handshake.auth?.token;

    if (!token) {
      return next(
        new Error("Token autentikasi tidak ditemukan")
      );
    }

    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET
    );

    socket.user = decoded;

    next();

  } catch (error) {
    console.error("Socket authentication:", error.message);

    next(
      new Error("Token tidak valid atau sudah kedaluwarsa")
    );
  }
});

// ======================================================
// 6. SOCKET.IO CONNECTION
// ======================================================

io.on("connection", (socket) => {
  const userId = socket.user.id;

  console.log(
    `User ${userId} terhubung ke Socket.IO`
  );

  // ------------------------------------------
  // BERGABUNG KE RUANG PERCAKAPAN
  // ------------------------------------------

  socket.on(
    "gabung_percakapan",
    async (percakapanId, callback) => {
      try {
        const id = Number(percakapanId);

        if (!Number.isSafeInteger(id) || id <= 0) {
          if (typeof callback === "function") {
            callback({
              success: false,
              message: "ID percakapan tidak valid",
            });
          }

          return;
        }

        // Pastikan user merupakan anggota percakapan
        const [rows] = await db.execute(
          `SELECT id
           FROM percakapan
           WHERE id = ?
             AND (
               pemilik_id = ?
               OR pengaju_id = ?
             )
           LIMIT 1`,
          [id, userId, userId]
        );

        if (rows.length === 0) {
          if (typeof callback === "function") {
            callback({
              success: false,
              message: "Kamu tidak memiliki akses ke percakapan ini",
            });
          }

          return;
        }

        // Masukkan socket ke room percakapan
        socket.join(`percakapan:${id}`);

        console.log(
          `User ${userId} bergabung ke percakapan ${id}`
        );

        if (typeof callback === "function") {
          callback({
            success: true,
            message: "Berhasil bergabung ke percakapan",
          });
        }

      } catch (error) {
        console.error(
          "gabung_percakapan:",
          error
        );

        if (typeof callback === "function") {
          callback({
            success: false,
            message: "Gagal bergabung ke percakapan",
          });
        }
      }
    }
  );

  // ------------------------------------------
  // KELUAR DARI RUANG PERCAKAPAN
  // ------------------------------------------

  socket.on(
    "keluar_percakapan",
    (percakapanId) => {
      const id = Number(percakapanId);

      if (!Number.isSafeInteger(id) || id <= 0) {
        return;
      }

      socket.leave(`percakapan:${id}`);

      console.log(
        `User ${userId} keluar dari percakapan ${id}`
      );
    }
  );

  // ------------------------------------------
  // DISCONNECT
  // ------------------------------------------

  socket.on("disconnect", (reason) => {
    console.log(
      `User ${userId} terputus dari Socket.IO: ${reason}`
    );
  });
});

// ======================================================
// 7. ERROR HANDLER
// ======================================================

app.use((err, _req, res, _next) => {
  console.error("API error:", err.message);

  res.status(500).json({
    message: "Terjadi kesalahan pada server",
  });
});

// ======================================================
// 8. 404 HANDLER
// ======================================================

app.use((_req, res) => {
  res.status(404).json({
    message: "Endpoint tidak ditemukan",
  });
});

// ======================================================
// 9. MENJALANKAN SERVER
// ======================================================

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    if (!process.env.JWT_SECRET) {
      throw new Error("JWT_SECRET belum diatur");
    }

    await db.query("SELECT 1");

    console.log("MySQL berhasil terhubung!");

    httpServer.listen(PORT, () => {
      console.log(
        `GunaLagi API berjalan di http://localhost:${PORT}`
      );

      console.log("Socket.IO siap menerima koneksi!");
    });

  } catch (error) {
    console.error(
      "Gagal menjalankan server:",
      error.message
    );

    process.exit(1);
  }
};

startServer();
