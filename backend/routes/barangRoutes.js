const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const router = express.Router();
const authMiddleware = require("../middleware/authMiddleware");
const controller = require("../controllers/barangController");

const uploadDir = path.join(__dirname, "..", "uploads", "barang");
fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${Date.now()}-${require("crypto").randomUUID()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024, files: 5 },
  fileFilter: (_req, file, cb) => {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) {
      return cb(new Error("Format foto harus JPG, PNG, atau WEBP"));
    }
    cb(null, true);
  },
});

router.get("/", controller.getSemuaBarang);
router.get("/saya", authMiddleware, controller.getBarangSaya);
router.get("/:id", controller.getBarangById);
router.post("/", authMiddleware, (req, res, next) => {
  upload.array("foto", 5)(req, res, (err) => {
    if (err) {
      return res.status(400).json({
        message: err.code === "LIMIT_FILE_SIZE"
          ? "Ukuran setiap foto maksimal 10 MB"
          : err.message || "Foto gagal diunggah",
      });
    }
    next();
  });
}, controller.tambahBarang);

module.exports = router;