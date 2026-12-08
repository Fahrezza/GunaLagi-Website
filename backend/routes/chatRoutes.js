
const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const chatController = require("../controllers/chatController");

// Semua endpoint chat wajib menggunakan JWT.
router.use(authMiddleware);

// Membuka atau membuat percakapan dari halaman barang.
router.post(
  "/percakapan/buka",
  chatController.bukaPercakapanBarang
);

// Mengambil daftar percakapan.
router.get(
  "/percakapan",
  chatController.getPercakapan
);

// Mengambil riwayat pesan.
router.get(
  "/percakapan/:id/pesan",
  chatController.getPesan
);

// Mengirim pesan.
router.post(
  "/percakapan/:id/pesan",
  chatController.kirimPesan
);

module.exports = router;
