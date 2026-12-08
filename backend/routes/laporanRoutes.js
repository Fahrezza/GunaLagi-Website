
const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const controller = require("../controllers/laporanController");

router.post("/", authMiddleware, controller.kirimLaporan);

module.exports = router;
