
const db = require("../config/database");

// Membaca data tawaran JSON dengan aman
function parseTawaran(value) {
  if (!value) return null;

  if (typeof value === "object") {
    return value;
  }

  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

// ======================================================
// 1. MENAMBAHKAN PERMINTAAN BARTER / DONASI
// ======================================================

exports.tambahPermintaan = async (req, res) => {
  let connection;

  try {
    const {
      barangId,
      jenis,
      pesan,
      tawaran,
      caraPengambilan,
    } = req.body;

    const pengajuId = req.user.id;

    if (!barangId || !["barter", "donasi"].includes(jenis)) {
      return res.status(400).json({
        message: "Data permintaan tidak valid",
      });
    }

    // Validasi cara pengambilan
    if (!["ambil_sendiri", "diantar"].includes(caraPengambilan)) {
      return res.status(400).json({
        message: "Cara pengambilan tidak valid",
      });
    }

    if (jenis === "barter") {
      if (!tawaran || !tawaran.nama || !tawaran.kondisi) {
        return res.status(400).json({
          message: "Data barang tawaran barter belum lengkap",
        });
      }
    }

    if (
      jenis === "donasi" &&
      (!pesan || pesan.trim().length < 10)
    ) {
      return res.status(400).json({
        message: "Alasan permintaan donasi minimal 10 karakter",
      });
    }

    connection = await db.getConnection();
    await connection.beginTransaction();

    // Ambil dan kunci barang
    const [barangRows] = await connection.execute(
      `SELECT id, user_id, cara, status
       FROM barang
       WHERE id = ?
       LIMIT 1
       FOR UPDATE`,
      [barangId]
    );

    if (barangRows.length === 0) {
      await connection.rollback();

      return res.status(404).json({
        message: "Barang tidak ditemukan",
      });
    }

    const barang = barangRows[0];

    if (Number(barang.user_id) === Number(pengajuId)) {
      await connection.rollback();

      return res.status(400).json({
        message: "Kamu tidak bisa meminta barang milik sendiri",
      });
    }

    if (barang.status !== "tersedia") {
      await connection.rollback();

      return res.status(400).json({
        message: "Barang sudah tidak tersedia",
      });
    }

    if (barang.cara !== jenis) {
      await connection.rollback();

      return res.status(400).json({
        message: "Jenis permintaan tidak sesuai dengan barang",
      });
    }

    // ==================================================
    // CEGAH PERMINTAAN ULANG UNTUK BARANG YANG SAMA
    // ==================================================

    const [permintaanSebelumnya] = await connection.execute(
      `SELECT id, status
       FROM permintaan
       WHERE barang_id = ?
         AND pengaju_id = ?
       LIMIT 1`,
      [barangId, pengajuId]
    );

    if (permintaanSebelumnya.length > 0) {
      await connection.rollback();

      const statusSebelumnya = permintaanSebelumnya[0].status;

      let pesanError;

      if (statusSebelumnya === "menunggu") {
        pesanError =
          "Kamu masih memiliki permintaan yang menunggu untuk barang ini.";
      } else if (statusSebelumnya === "diterima") {
        pesanError =
          "Kamu sudah pernah mendapatkan persetujuan untuk barang ini.";
      } else {
        pesanError =
          "Kamu sudah pernah mengajukan permintaan untuk barang ini dan permintaan tersebut ditolak.";
      }

      return res.status(400).json({
        message: pesanError,
      });
    }

    const tawaranJSON =
      jenis === "barter" ? JSON.stringify(tawaran) : null;

    // Simpan permintaan beserta cara pengambilan
    const [hasilPermintaan] = await connection.execute(
      `INSERT INTO permintaan
       (
         barang_id,
         pemilik_id,
         pengaju_id,
         jenis,
         pesan,
         tawaran,
         cara_pengambilan
       )
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        barangId,
        barang.user_id,
        pengajuId,
        jenis,
        pesan || "",
        tawaranJSON,
        caraPengambilan,
      ]
    );

    // Ambil ID permintaan yang baru dibuat
    const permintaanId = hasilPermintaan.insertId;

    // ==================================================
    // GUNAKAN PERCAKAPAN YANG SUDAH ADA
    // ATAU BUAT PERCAKAPAN BARU
    // ==================================================

    const [percakapanSebelumnya] = await connection.execute(
      `SELECT id, permintaan_id
       FROM percakapan
       WHERE barang_id = ?
         AND pemilik_id = ?
         AND pengaju_id = ?
       LIMIT 1
       FOR UPDATE`,
      [barangId, barang.user_id, pengajuId]
    );

    let percakapanId;

    if (percakapanSebelumnya.length > 0) {
      const percakapan = percakapanSebelumnya[0];

      percakapanId = percakapan.id;

      // Hubungkan percakapan langsung dengan permintaan baru
      if (percakapan.permintaan_id == null) {
        await connection.execute(
          `UPDATE percakapan
           SET permintaan_id = ?
           WHERE id = ?
             AND permintaan_id IS NULL`,
          [permintaanId, percakapanId]
        );
      }
    } else {
      // Buat percakapan baru jika belum tersedia
      const [hasilPercakapan] = await connection.execute(
        `INSERT INTO percakapan
         (
           permintaan_id,
           barang_id,
           pemilik_id,
           pengaju_id
         )
         VALUES (?, ?, ?, ?)`,
        [
          permintaanId,
          barangId,
          barang.user_id,
          pengajuId,
        ]
      );

      percakapanId = hasilPercakapan.insertId;
    }

    await connection.commit();

    return res.status(201).json({
      message: "Permintaan berhasil dikirim",
      permintaanId,
      percakapanId,
    });

  } catch (error) {
    if (connection) await connection.rollback();

    console.error("tambahPermintaan:", error);

    return res.status(500).json({
      message: "Gagal mengirim permintaan",
    });

  } finally {
    if (connection) connection.release();
  }
};

// ======================================================
// 2. MENGAMBIL PERMINTAAN MASUK DAN TERKIRIM
// ======================================================

exports.getPermintaan = async (req, res) => {
  try {
    const userId = req.user.id;

    const [rows] = await db.execute(
      `SELECT
         p.id,
         p.barang_id,
         p.pemilik_id,
         p.pengaju_id,
         p.jenis,
         p.pesan,
         p.tawaran,
         p.cara_pengambilan,
         p.status,
         p.created_at AS dibuat,
         p.updated_at AS diprosesPada,

         b.nama AS namaBarang,
         b.kategori AS kategoriBarang,

         (
           SELECT fb.foto
           FROM foto_barang fb
           WHERE fb.barang_id = b.id
           ORDER BY fb.urutan ASC, fb.id ASC
           LIMIT 1
         ) AS fotoBarang,

         u.id AS lawanId,
         u.nama AS lawanNama,
         u.email AS lawanEmail,
         u.kota AS lawanKota,
         u.foto_profil AS lawanFoto

       FROM permintaan p

       INNER JOIN barang b
         ON b.id = p.barang_id

       INNER JOIN users u
         ON u.id = CASE
           WHEN p.pemilik_id = ? THEN p.pengaju_id
           ELSE p.pemilik_id
         END

       WHERE p.pemilik_id = ?
          OR p.pengaju_id = ?

       ORDER BY p.created_at DESC`,
      [userId, userId, userId]
    );

    const permintaan = rows.map((row) => ({
      id: row.id,

      arah:
        Number(row.pemilik_id) === Number(userId)
          ? "masuk"
          : "terkirim",

      status: row.status,
      jenis: row.jenis,
      dibuat: row.dibuat,

      diprosesPada:
        row.status !== "menunggu"
          ? row.diprosesPada
          : null,

      barang: {
        id: row.barang_id,
        nama: row.namaBarang,
        kategori: row.kategoriBarang,
        foto: row.fotoBarang || "",
      },

      lawan: {
        id: row.lawanId,
        nama: row.lawanNama,
        email: row.lawanEmail,
        kota: row.lawanKota,
        foto: row.lawanFoto || "",
      },

      pesan: row.pesan || "",
      tawaran: parseTawaran(row.tawaran),

      caraPengambilan: row.cara_pengambilan,
    }));

    return res.json({
      permintaan,
    });

  } catch (error) {
    console.error("getPermintaan:", error);

    return res.status(500).json({
      message: "Gagal mengambil daftar permintaan",
    });
  }
};

// ======================================================
// 3. MENERIMA / MENOLAK PERMINTAAN
// ======================================================

exports.ubahStatus = async (req, res) => {
  let connection;

  try {
    const { id } = req.params;
    const { status } = req.body;
    const userId = req.user.id;

    if (!["diterima", "ditolak"].includes(status)) {
      return res.status(400).json({
        message: "Status tidak valid",
      });
    }

    connection = await db.getConnection();

    await connection.beginTransaction();

    // Ambil permintaan dan kunci barang terkait
    const [rows] = await connection.execute(
      `SELECT
         p.id,
         p.barang_id,
         p.status,
         b.status AS status_barang
       FROM permintaan p
       INNER JOIN barang b
         ON b.id = p.barang_id
       WHERE p.id = ?
         AND p.pemilik_id = ?
       LIMIT 1
       FOR UPDATE`,
      [id, userId]
    );

    if (rows.length === 0) {
      await connection.rollback();

      return res.status(404).json({
        message: "Permintaan tidak ditemukan",
      });
    }

    const permintaan = rows[0];

    if (permintaan.status !== "menunggu") {
      await connection.rollback();

      return res.status(400).json({
        message: "Permintaan sudah diproses",
      });
    }

    if (status === "diterima") {
      if (permintaan.status_barang !== "tersedia") {
        await connection.rollback();

        return res.status(400).json({
          message: "Barang sudah tidak tersedia",
        });
      }

      // Pastikan tidak ada permintaan lain yang sudah diterima
      const [permintaanLain] = await connection.execute(
        `SELECT id
         FROM permintaan
         WHERE barang_id = ?
           AND id != ?
           AND status = 'diterima'
         LIMIT 1
         FOR UPDATE`,
        [permintaan.barang_id, id]
      );

      if (permintaanLain.length > 0) {
        await connection.rollback();

        return res.status(400).json({
          message: "Barang sudah diterima melalui permintaan lain",
        });
      }
    }

    // Update status permintaan
    await connection.execute(
      `UPDATE permintaan
       SET status = ?
       WHERE id = ?`,
      [status, id]
    );

    if (status === "diterima") {
      // Sembunyikan hanya barang yang diminta
      const [hasilUpdate] = await connection.execute(
        `UPDATE barang
         SET status = 'disembunyikan'
         WHERE id = ?
           AND status = 'tersedia'`,
        [permintaan.barang_id]
      );

      if (hasilUpdate.affectedRows !== 1) {
        throw new Error("Gagal menyembunyikan barang");
      }

      // Tolak otomatis permintaan lain untuk barang yang sama
      await connection.execute(
        `UPDATE permintaan
         SET status = 'ditolak'
         WHERE barang_id = ?
           AND id != ?
           AND status = 'menunggu'`,
        [permintaan.barang_id, id]
      );
    }

    await connection.commit();

    return res.status(200).json({
      message:
        status === "diterima"
          ? "Permintaan berhasil diterima dan barang disembunyikan"
          : "Permintaan berhasil ditolak",
    });

  } catch (error) {
    if (connection) await connection.rollback();

    console.error("ubahStatus:", error);

    return res.status(500).json({
      message: "Gagal memperbarui status permintaan",
    });

  } finally {
    if (connection) connection.release();
  }
};

// ======================================================
// 4. MENGAMBIL RIWAYAT TRANSAKSI
// ======================================================

exports.getRiwayat = async (req, res) => {
  try {
    const userId = req.user.id;

    const [rows] = await db.execute(
      `SELECT
         p.id,
         p.barang_id,
         p.pemilik_id,
         p.pengaju_id,
         p.cara_pengambilan,
         p.created_at AS dibuat,
         p.updated_at AS diprosesPada,

         b.nama AS namaBarang,

         (
           SELECT fb.foto
           FROM foto_barang fb
           WHERE fb.barang_id = b.id
           ORDER BY fb.urutan ASC, fb.id ASC
           LIMIT 1
         ) AS fotoBarang,

         u.nama AS namaLawan,
         u.foto_profil AS fotoLawan

       FROM permintaan p

       INNER JOIN barang b
         ON b.id = p.barang_id

       INNER JOIN users u
         ON u.id = CASE
           WHEN p.pemilik_id = ? THEN p.pengaju_id
           ELSE p.pemilik_id
         END

       WHERE (p.pemilik_id = ? OR p.pengaju_id = ?)
         AND p.status = 'diterima'

       ORDER BY p.updated_at DESC`,
      [userId, userId, userId]
    );

    const riwayat = rows.map((row) => ({
      id: row.id,

      arah:
        Number(row.pemilik_id) === Number(userId)
          ? "masuk"
          : "terkirim",

      namaBarang: row.namaBarang,
      fotoBarang: row.fotoBarang || "",
      namaLawan: row.namaLawan,
      fotoLawan: row.fotoLawan || "",
      dibuat: row.dibuat,
      diprosesPada: row.diprosesPada,

      caraPengambilan: row.cara_pengambilan,
    }));

    return res.json({
      riwayat,
    });

  } catch (error) {
    console.error("getRiwayat:", error);

    return res.status(500).json({
      message: "Gagal mengambil riwayat transaksi",
    });
  }
};
