require("dotenv").config();

const express = require("express");
const cors = require("cors");
const path = require("path");
const db = require("./config/database");
const authRoutes = require("./routes/authRoutes");
const barangRoutes = require("./routes/barangRoutes");
const profilRoutes = require("./routes/profilRoutes");
const permintaanRoutes = require("./routes/permintaanRoutes");

const app = express();

app.use(cors({
  origin: process.env.CLIENT_URL || "http://localhost:5173",
}));
app.use(express.json());
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

app.get("/", (_req, res) => {
  res.json({ message: "GunaLagi API berjalan!" });
});

app.use("/api/auth", authRoutes);
app.use("/api/barang", barangRoutes);
app.use("/api/profil", profilRoutes);
app.use("/api/permintaan", permintaanRoutes);

app.use((err, _req, res, _next) => {
  console.error("API error:", err.message);
  res.status(500).json({ message: "Terjadi kesalahan pada server" });
});

app.use((_req, res) => {
  res.status(404).json({ message: "Endpoint tidak ditemukan" });
});

const PORT = process.env.PORT || 5000;
const startServer = async () => {
  try {
    if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET belum diatur");
    await db.query("SELECT 1");
    console.log("MySQL berhasil terhubung!");
    app.listen(PORT, () => console.log(`GunaLagi API berjalan di http://localhost:${PORT}`));
  } catch (error) {
    console.error("Gagal menjalankan server:", error.message);
    process.exit(1);
  }
};
startServer();