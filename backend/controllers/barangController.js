
const db = require("../config/database");
const fs = require("fs");
const path = require("path");

const UPLOAD_ROOT = path.join(__dirname, "..", "uploads", "barang");

function hapusFile(files = []) {
  for (const file of files) {
    fs.unlink(file.path, () => {});
  }
}

function validasiBarang(body) {
  const { nama, kategori, deskripsi, catatan, kondisi, cara } = body;

  if (typeof nama !== "string" || !nama.trim()) {
    return "Nama barang wajib diisi";
  }

  if (nama.trim().length > 150) {
    return "Nama barang maksimal 150 karakter";
  }

  if (!["pakaian", "elektronik", "perabotan", "buku"].includes(kategori)) {
    return "Kategori barang tidak valid";
  }

  if (!["seperti-baru", "baik", "cukup-baik"].includes(kondisi)) {
    return "Kondisi barang tidak valid";
  }

  if (!["donasi", "barter"].includes(cara)) {
    return "Cara redistribusi tidak valid";
  }

  if (deskripsi && String(deskripsi).length > 5000) {
    return "Deskripsi terlalu panjang";
  }

  if (catatan && String(catatan).length > 5000) {
    return "Catatan terlalu panjang";
  }

  return null;
}

async function lampirkanFoto(rows) {
  if (!rows.length) return [];

  const ids = rows.map((row) => row.id);
  const placeholders = ids.map(() => "?").join(",");

  const [fotoRows] = await db.execute(
    `SELECT barang_id, foto, urutan
     FROM foto_barang
     WHERE barang_id IN (${placeholders})
     ORDER BY urutan ASC, id ASC`,
    ids
  );

  const map = new Map();

  for (const row of fotoRows) {
    if (!map.has(String(row.barang_id))) {
      map.set(String(row.barang_id), []);
    }

    map.get(String(row.barang_id)).push(row.foto);
  }

  return rows.map((row) => {
    const fotoList = map.get(String(row.id)) || [];

    return {
      ...row,
      fotoList,
      foto: fotoList[0] || "",
    };
  });
}

exports.getSemuaBarang = async (req, res) => {
  try {
    const [rows] = await db.execute(
      `SELECT
          b.id,
          b.user_id AS userId,
          b.nama,
          b.kategori AS kategoriBarang,
          b.deskripsi,
          b.catatan,
          b.kondisi,
          b.cara,
          b.status,
          b.created_at AS dibuat,
          u.nama AS pemilik,
          u.email AS pemilikEmail,
          u.foto_profil AS fotoProfil,
          u.kota AS kota,
          u.provinsi AS provinsi
       FROM barang b
       JOIN users u ON u.id = b.user_id
       WHERE b.status = 'tersedia'
       ORDER BY b.created_at DESC`
    );

    const data = await lampirkanFoto(rows);

    return res.json({ barang: data });
  } catch (error) {
    console.error("getSemuaBarang:", error.message);

    return res.status(500).json({
      message: "Gagal mengambil daftar barang",
    });
  }
};

exports.getBarangById = async (req, res) => {
  try {
    const [rows] = await db.execute(
      `SELECT
          b.id,
          b.user_id AS userId,
          b.nama,
          b.kategori AS kategoriBarang,
          b.deskripsi,
          b.catatan,
          b.kondisi,
          b.cara,
          b.status,
          b.created_at AS dibuat,
          u.nama AS pemilik,
          u.email AS pemilikEmail,
          u.foto_profil AS fotoProfil,
          u.kota AS kota,
          u.provinsi AS provinsi
       FROM barang b
       JOIN users u ON u.id = b.user_id
       WHERE b.id = ?
       LIMIT 1`,
      [req.params.id]
    );

    if (!rows.length) {
      return res.status(404).json({
        message: "Barang tidak ditemukan",
      });
    }

    const [barang] = await lampirkanFoto(rows);

    return res.json({ barang });
  } catch (error) {
    console.error("getBarangById:", error.message);

    return res.status(500).json({
      message: "Gagal mengambil detail barang",
    });
  }
};

exports.tambahBarang = async (req, res) => {
  const files = req.files || [];
  const invalid = validasiBarang(req.body);

  if (invalid) {
    hapusFile(files);
    return res.status(400).json({ message: invalid });
  }

  if (!files.length) {
    return res.status(400).json({
      message: "Unggah minimal satu foto barang",
    });
  }

  let connection;

  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    const { nama, kategori, deskripsi, catatan, kondisi, cara } = req.body;

    const [result] = await connection.execute(
      `INSERT INTO barang
        (user_id, nama, kategori, deskripsi, catatan, kondisi, cara)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        nama.trim(),
        kategori,
        deskripsi || "",
        catatan || "",
        kondisi,
        cara,
      ]
    );

    for (let i = 0; i < files.length; i++) {
      const relativePath = `/uploads/barang/${files[i].filename}`;

      await connection.execute(
        `INSERT INTO foto_barang (barang_id, foto, urutan)
         VALUES (?, ?, ?)`,
        [result.insertId, relativePath, i]
      );
    }

    await connection.commit();

    return res.status(201).json({
      message: "Barang berhasil dibagikan",
      id: result.insertId,
    });
  } catch (error) {
    if (connection) await connection.rollback();

    hapusFile(files);

    console.error("tambahBarang:", error.message);

    return res.status(500).json({
      message: "Gagal menyimpan barang",
    });
  } finally {
    if (connection) connection.release();
  }
};

exports.getBarangSaya = async (req, res) => {
  try {
    const [rows] = await db.execute(
      `SELECT
          b.id,
          b.user_id AS userId,
          b.nama,
          b.kategori AS kategoriBarang,
          b.deskripsi,
          b.catatan,
          b.kondisi,
          b.cara,
          b.status,
          b.created_at AS dibuat,
          u.nama AS pemilik,
          u.email AS pemilikEmail,
          u.foto_profil AS fotoProfil,
          u.kota AS kota,
          u.provinsi AS provinsi
       FROM barang b
       JOIN users u ON u.id = b.user_id
       WHERE b.user_id = ?
       ORDER BY b.created_at DESC`,
      [req.user.id]
    );
    console.log("HASIL QUERY GET SEMUA BARANG:");
console.log(rows);

    return res.json({
      barang: await lampirkanFoto(rows),
    });
  } catch (error) {
    console.error("getBarangSaya:", error.message);

    return res.status(500).json({
      message: "Gagal mengambil barang milikmu",
    });
  }
};

