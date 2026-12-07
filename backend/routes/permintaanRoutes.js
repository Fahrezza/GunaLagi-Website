
const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const controller = require("../controllers/permintaanController");

// Semua endpoint permintaan wajib login
router.use(authMiddleware);

router.get("/", controller.getPermintaan);
router.get("/riwayat", controller.getRiwayat);
router.post("/", controller.tambahPermintaan);
router.patch("/:id/status", controller.ubahStatus);

module.exports = router;
