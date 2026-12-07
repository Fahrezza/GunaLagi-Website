
const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const uploadProfil = require("../middleware/uploadProfil");

const {
  getProfil,
  updateProfil,
  uploadFotoProfil,
} = require("../controllers/profilController");

router.get("/", authMiddleware, getProfil);
router.put("/", authMiddleware, updateProfil);

router.post(
  "/foto",
  authMiddleware,
  uploadProfil.single("foto"),
  uploadFotoProfil
);

module.exports = router;
