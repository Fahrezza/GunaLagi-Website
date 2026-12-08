
const db = require("../config/database");

exports.kirimLaporan = async (req, res) => {
  try {
    const { barangId, alasan, keterangan } = req.body;
    const pelaporId = req.user.id;

    const idBarang = Number(barangId);

    if (!Number.isSafeInteger(idBarang) || idBarang <= 0) {
      return res.status(400).json({
        message: "ID barang tidak valid.",
      });
    }

    if (
      typeof alasan !== "string" ||
      !alasan.trim() ||
      alasan.trim().length > 100
    ) {
      return res.status(400).json({
        message: "Alasan laporan wajib dipilih.",
      });
    }

    if (
      keterangan != null &&
      (typeof keterangan !== "string" || keterangan.length > 500)
    ) {
      return res.status(400).json({
        message: "Keterangan maksimal 500 karakter.",
      });
    }

    // Pastikan barang tersedia di database.
    const [barangRows] = await db.execute(
      `SELECT id, user_id
       FROM barang
       WHERE id = ?
       LIMIT 1`,
      [idBarang]
    );

    if (barangRows.length === 0) {
      return res.status(404).json({
        message: "Barang yang dilaporkan tidak ditemukan.",
      });
    }

    // Pengguna tidak boleh melaporkan barang miliknya sendiri.
    if (String(barangRows[0].user_id) === String(pelaporId)) {
      return res.status(403).json({
        message: "Kamu tidak dapat melaporkan barang milik sendiri.",
      });
    }

    const [hasil] = await db.execute(
      `INSERT INTO laporan_barang
        (barang_id, pelapor_id, alasan, keterangan)
       VALUES (?, ?, ?, ?)`,
      [
        idBarang,
        pelaporId,
        alasan.trim(),
        keterangan?.trim() || null,
      ]
    );

    return res.status(201).json({
      message: "Laporan berhasil dikirim.",
      laporan: {
        id: hasil.insertId,
        barangId: idBarang,
        alasan: alasan.trim(),
        status: "menunggu",
      },
    });
  } catch (error) {
    console.error("kirimLaporan:", error);

    return res.status(500).json({
      message: "Gagal mengirim laporan.",
    });
  }
};
