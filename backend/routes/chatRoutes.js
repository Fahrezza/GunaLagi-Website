
const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const chatController = require("../controllers/chatController");

// Semua endpoint chat wajib menggunakan JWT
router.use(authMiddleware);

// Mengambil daftar percakapan
router.get("/percakapan", chatController.getPercakapan);

// Mengambil riwayat pesan berdasarkan ID percakapan
router.get("/percakapan/:id/pesan", chatController.getPesan);

// Mengirim pesan
router.post("/percakapan/:id/pesan", chatController.kirimPesan);

module.exports = router;
