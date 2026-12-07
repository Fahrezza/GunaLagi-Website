
const multer = require("multer");
const path = require("path");
const fs = require("fs");

const folderUpload = path.join(__dirname, "../uploads/profil");

if (!fs.existsSync(folderUpload)) {
  fs.mkdirSync(folderUpload, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, folderUpload);
  },

  filename: (req, file, cb) => {
    const ekstensi = path.extname(file.originalname).toLowerCase();
    const namaFile = `profil-${req.user.id}-${Date.now()}${ekstensi}`;

    cb(null, namaFile);
  },
});

const fileFilter = (_req, file, cb) => {
  const tipeDiizinkan = ["image/jpeg", "image/png", "image/webp"];

  if (tipeDiizinkan.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error("Format foto harus JPG, PNG, atau WEBP"));
  }
};

const uploadProfil = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 2 * 1024 * 1024,
  },
});

module.exports = uploadProfil;
