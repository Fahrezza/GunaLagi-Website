
const db = require("../config/database");
const fs = require("fs");
const path = require("path");

// Mengambil profil pengguna
const getProfil = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT id, nama, username, email, kota, provinsi,
              foto_profil, created_at
       FROM users
       WHERE id = ?`,
      [req.user.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        message: "Pengguna tidak ditemukan",
      });
    }

    return res.json({ user: rows[0] });
  } catch (error) {
    console.error("Gagal mengambil profil:", error);
    return res.status(500).json({
      message: "Gagal mengambil profil",
    });
  }
};

// Memperbarui data profil
const updateProfil = async (req, res) => {
  try {
    const { nama, kota, provinsi } = req.body;

    if (!nama || nama.trim().length < 2) {
      return res.status(400).json({
        message: "Nama minimal 2 karakter",
      });
    }

    await db.query(
      `UPDATE users
       SET nama = ?, kota = ?, provinsi = ?
       WHERE id = ?`,
      [
        nama.trim(),
        kota?.trim() || null,
        provinsi?.trim() || null,
        req.user.id,
      ]
    );

    const [rows] = await db.query(
      `SELECT id, nama, username, email, kota, provinsi,
              foto_profil, created_at
       FROM users
       WHERE id = ?`,
      [req.user.id]
    );

    return res.json({
      message: "Profil berhasil diperbarui",
      user: rows[0],
    });
  } catch (error) {
    console.error("Gagal memperbarui profil:", error);
    return res.status(500).json({
      message: "Gagal memperbarui profil",
    });
  }
};

// Mengunggah foto profil
const uploadFotoProfil = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        message: "Foto belum dipilih",
      });
    }

    const fotoBaru = `/uploads/profil/${req.file.filename}`;

    const [rows] = await db.query(
      "SELECT foto_profil FROM users WHERE id = ?",
      [req.user.id]
    );

    if (rows.length === 0) {
      fs.unlinkSync(req.file.path);

      return res.status(404).json({
        message: "Pengguna tidak ditemukan",
      });
    }

    const fotoLama = rows[0].foto_profil;

    await db.query(
      "UPDATE users SET foto_profil = ? WHERE id = ?",
      [fotoBaru, req.user.id]
    );

    // Hapus foto lama jika berasal dari folder upload lokal
    if (fotoLama?.startsWith("/uploads/profil/")) {
      const namaFileLama = path.basename(fotoLama);
      const lokasiFotoLama = path.join(
        __dirname,
        "../uploads/profil",
        namaFileLama
      );

      if (
        fs.existsSync(lokasiFotoLama) &&
        lokasiFotoLama.startsWith(
          path.join(__dirname, "../uploads/profil") + path.sep
        )
      ) {
        fs.unlinkSync(lokasiFotoLama);
      }
    }

    return res.json({
      message: "Foto profil berhasil diperbarui",
      foto_profil: fotoBaru,
    });
  } catch (error) {
    // Bersihkan file baru jika proses database gagal
    if (req.file?.path && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }

    console.error("Gagal mengunggah foto profil:", error);

    return res.status(500).json({
      message: "Gagal mengunggah foto profil",
    });
  }
};

module.exports = {
  getProfil,
  updateProfil,
  uploadFotoProfil,
};
    