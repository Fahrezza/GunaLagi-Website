
const db = require("../config/database");

// ======================================================
// 1. MEMBUKA ATAU MEMBUAT PERCAKAPAN DARI BARANG
// ======================================================

exports.bukaPercakapanBarang = async (req, res) => {
  let connection;

  try {
    const userId = req.user.id;
    const { barangId } = req.body;

    if (
      !barangId ||
      !Number.isInteger(Number(barangId)) ||
      Number(barangId) <= 0
    ) {
      return res.status(400).json({
        message: "ID barang tidak valid",
      });
    }

    connection = await db.getConnection();
    await connection.beginTransaction();

    // Ambil dan kunci data barang.
    const [barangRows] = await connection.execute(
      `SELECT id, user_id, status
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
    const pemilikId = barang.user_id;

    // Pengguna tidak boleh menghubungi dirinya sendiri.
    if (Number(pemilikId) === Number(userId)) {
      await connection.rollback();

      return res.status(400).json({
        message: "Kamu tidak bisa menghubungi diri sendiri",
      });
    }

    // Cari percakapan yang sudah tersedia.
    const [percakapanRows] = await connection.execute(
      `SELECT id
       FROM percakapan
       WHERE barang_id = ?
         AND pemilik_id = ?
         AND pengaju_id = ?
       LIMIT 1`,
      [barangId, pemilikId, userId]
    );

    // Jika percakapan sudah ada, gunakan kembali.
    if (percakapanRows.length > 0) {
      const percakapanId = percakapanRows[0].id;

      await connection.commit();

      return res.status(200).json({
        message: "Percakapan berhasil dibuka",
        percakapanId,
        baru: false,
      });
    }

    // Percakapan baru hanya boleh dibuat
    // jika barang masih tersedia.
    if (barang.status !== "tersedia") {
      await connection.rollback();

      return res.status(400).json({
        message: "Barang sudah tidak tersedia",
      });
    }

    // Buat percakapan tanpa permintaan barter/donasi.
    // Unique index mencegah percakapan duplikat.
    const [hasil] = await connection.execute(
      `INSERT INTO percakapan
        (permintaan_id, barang_id, pemilik_id, pengaju_id)
       VALUES (NULL, ?, ?, ?)
       ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id)`,
      [barangId, pemilikId, userId]
    );

    const percakapanId = hasil.insertId;

    await connection.commit();

    return res.status(201).json({
      message: "Percakapan berhasil dibuat",
      percakapanId,
      baru: true,
    });

  } catch (error) {
    if (connection) {
      await connection.rollback();
    }

    console.error("bukaPercakapanBarang:", error);

    return res.status(500).json({
      message: "Gagal membuka percakapan",
    });

  } finally {
    if (connection) {
      connection.release();
    }
  }
};


// ======================================================
// 2. MENGAMBIL DAFTAR PERCAKAPAN
// ======================================================

exports.getPercakapan = async (req, res) => {
  try {
    const userId = req.user.id;

    const [rows] = await db.execute(
      `SELECT
          c.id,
          c.permintaan_id,
          c.pemilik_id,
          c.pengaju_id,
          c.created_at,
          c.updated_at,

          COALESCE(p.jenis, b.cara) AS jenis,
          p.status AS status_permintaan,

          b.id AS barang_id,
          b.nama AS nama_barang,

          (
            SELECT fb.foto
            FROM foto_barang fb
            WHERE fb.barang_id = b.id
            ORDER BY fb.urutan ASC, fb.id ASC
            LIMIT 1
          ) AS foto_barang,

          lawan.id AS lawan_id,
          lawan.nama AS lawan_nama,
          lawan.foto_profil AS lawan_foto,
          lawan.kota AS lawan_kota,

          pesan_terakhir.id AS pesan_terakhir_id,
          pesan_terakhir.isi AS pesan_terakhir,
          pesan_terakhir.pengirim_id AS pesan_terakhir_pengirim,
          pesan_terakhir.created_at AS pesan_terakhir_pada,

          (
            SELECT COUNT(*)
            FROM pesan ps
            WHERE ps.percakapan_id = c.id
              AND ps.pengirim_id != ?
              AND ps.dibaca_at IS NULL
          ) AS jumlah_belum_dibaca

       FROM percakapan c

       LEFT JOIN permintaan p
         ON p.id = c.permintaan_id

       INNER JOIN barang b
         ON b.id = c.barang_id

       INNER JOIN users lawan
         ON lawan.id = CASE
           WHEN c.pemilik_id = ? THEN c.pengaju_id
           ELSE c.pemilik_id
         END

       LEFT JOIN pesan pesan_terakhir
         ON pesan_terakhir.id = (
           SELECT MAX(ps2.id)
           FROM pesan ps2
           WHERE ps2.percakapan_id = c.id
         )

       WHERE c.pemilik_id = ?
          OR c.pengaju_id = ?

       ORDER BY COALESCE(
         pesan_terakhir.created_at,
         c.updated_at
       ) DESC`,
      [userId, userId, userId, userId]
    );

    const percakapan = rows.map((row) => ({
      id: row.id,
      permintaanId: row.permintaan_id,

      dibuat: row.created_at,
      diperbarui: row.updated_at,

      jenis: row.jenis,
      statusPermintaan: row.status_permintaan,

      barang: {
        id: row.barang_id,
        nama: row.nama_barang,
        foto: row.foto_barang || "",
      },

      lawan: {
        id: row.lawan_id,
        nama: row.lawan_nama,
        foto: row.lawan_foto || "",
        kota: row.lawan_kota || "",
      },

      pesanTerakhir: row.pesan_terakhir
        ? {
            id: row.pesan_terakhir_id,
            isi: row.pesan_terakhir,
            pengirimId: row.pesan_terakhir_pengirim,
            dibuat: row.pesan_terakhir_pada,
          }
        : null,

      jumlahBelumDibaca: Number(row.jumlah_belum_dibaca),
    }));

    return res.status(200).json({
      percakapan,
    });

  } catch (error) {
    console.error("getPercakapan:", error);

    return res.status(500).json({
      message: "Gagal mengambil daftar percakapan",
    });
  }
};


// ======================================================
// 3. MENGAMBIL RIWAYAT PESAN
// ======================================================

exports.getPesan = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;

    // Pastikan pengguna merupakan anggota percakapan.
    const [percakapanRows] = await db.execute(
      `SELECT id
       FROM percakapan
       WHERE id = ?
         AND (pemilik_id = ? OR pengaju_id = ?)
       LIMIT 1`,
      [id, userId, userId]
    );

    if (percakapanRows.length === 0) {
      return res.status(404).json({
        message: "Percakapan tidak ditemukan",
      });
    }

    // Tandai pesan dari pengguna lain sebagai sudah dibaca.
    await db.execute(
      `UPDATE pesan
       SET dibaca_at = CURRENT_TIMESTAMP
       WHERE percakapan_id = ?
         AND pengirim_id != ?
         AND dibaca_at IS NULL`,
      [id, userId]
    );

    // Ambil seluruh riwayat pesan.
    const [rows] = await db.execute(
      `SELECT
          ps.id,
          ps.percakapan_id,
          ps.pengirim_id,
          ps.isi,
          ps.dibaca_at,
          ps.created_at,

          u.nama AS nama_pengirim,
          u.foto_profil AS foto_pengirim

       FROM pesan ps

       INNER JOIN users u
         ON u.id = ps.pengirim_id

       WHERE ps.percakapan_id = ?

       ORDER BY ps.created_at ASC, ps.id ASC`,
      [id]
    );

    const pesan = rows.map((row) => ({
      id: row.id,
      percakapanId: row.percakapan_id,
      pengirimId: row.pengirim_id,
      namaPengirim: row.nama_pengirim,
      fotoPengirim: row.foto_pengirim || "",
      isi: row.isi,
      dibacaPada: row.dibaca_at,
      dibuat: row.created_at,
      milikSaya: Number(row.pengirim_id) === Number(userId),
    }));

    return res.status(200).json({
      percakapanId: Number(id),
      pesan,
    });

  } catch (error) {
    console.error("getPesan:", error);

    return res.status(500).json({
      message: "Gagal mengambil riwayat pesan",
    });
  }
};


// ======================================================
// 4. MENGIRIM PESAN
// ======================================================

exports.kirimPesan = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;
    const { isi } = req.body;

    // Validasi isi pesan.
    if (!isi || typeof isi !== "string" || !isi.trim()) {
      return res.status(400).json({
        message: "Pesan tidak boleh kosong",
      });
    }

    const isiBersih = isi.trim();

    if (isiBersih.length > 5000) {
      return res.status(400).json({
        message: "Pesan maksimal 5000 karakter",
      });
    }

    // Pastikan pengguna merupakan anggota percakapan.
    const [percakapanRows] = await db.execute(
      `SELECT id
       FROM percakapan
       WHERE id = ?
         AND (pemilik_id = ? OR pengaju_id = ?)
       LIMIT 1`,
      [id, userId, userId]
    );

    if (percakapanRows.length === 0) {
      return res.status(404).json({
        message: "Percakapan tidak ditemukan",
      });
    }

    // Simpan pesan ke database.
    const [hasil] = await db.execute(
      `INSERT INTO pesan
        (percakapan_id, pengirim_id, isi)
       VALUES (?, ?, ?)`,
      [id, userId, isiBersih]
    );

    // Perbarui waktu aktivitas percakapan.
    await db.execute(
      `UPDATE percakapan
       SET updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [id]
    );

    // Ambil pesan yang baru saja disimpan.
    const [pesanRows] = await db.execute(
      `SELECT
          ps.id,
          ps.percakapan_id,
          ps.pengirim_id,
          ps.isi,
          ps.dibaca_at,
          ps.created_at,

          u.nama AS nama_pengirim,
          u.foto_profil AS foto_pengirim

       FROM pesan ps

       INNER JOIN users u
         ON u.id = ps.pengirim_id

       WHERE ps.id = ?
       LIMIT 1`,
      [hasil.insertId]
    );

    const row = pesanRows[0];

    const pesanBaru = {
      id: row.id,
      percakapanId: row.percakapan_id,
      pengirimId: row.pengirim_id,
      namaPengirim: row.nama_pengirim,
      fotoPengirim: row.foto_pengirim || "",
      isi: row.isi,
      dibacaPada: row.dibaca_at,
      dibuat: row.created_at,
    };

    // Kirim pesan ke anggota room melalui Socket.IO.
    const io = req.app.get("io");

    if (io) {
      io.to(`percakapan:${id}`).emit("pesan_baru", pesanBaru);
    }

    return res.status(201).json({
      message: "Pesan berhasil dikirim",
      pesan: {
        ...pesanBaru,
        milikSaya: true,
      },
    });

  } catch (error) {
    console.error("kirimPesan:", error);

    return res.status(500).json({
      message: "Gagal mengirim pesan",
    });
  }
};
