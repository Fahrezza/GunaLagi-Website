
import { Link } from "react-router-dom";
import GatedLink from "../GatedLink.jsx";

const tombol =
  "flex h-10 w-full items-center justify-center rounded-lg text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest";

export default function KartuAksi({
  barang,
  donasi,
  milikSendiri,
  sudahMengajukan = false,
  pemeriksaanPermintaanGagal = false,
}) {
  if (milikSendiri) {
    return (
      <section className="rounded-xl border border-neutral-300 bg-neutral-100 p-3 shadow-sm">
        <p className="text-sm font-semibold text-forest">
          Ini barang milikmu
        </p>

        <p className="mt-1 text-xs text-neutral-600">
          Kamu tidak dapat mengajukan permintaan untuk barangmu sendiri.
          Cek permintaan yang masuk dari pengguna lain.
        </p>

        <Link
          to="/permintaan"
          className={`${tombol} mt-3 bg-forest text-white hover:bg-neutral-900`}
        >
          Lihat Permintaan Masuk
        </Link>
      </section>
    );
  }

  const warna = donasi
    ? "bg-lime-brand text-neutral-950 hover:bg-lime-brand-dark"
    : "bg-forest text-white hover:bg-neutral-900";

  const tujuanPesan = `/pesan?barang=${barang.id}`;

  const tujuanAjukan = donasi
    ? `/barang/${barang.id}/minta`
    : `/barang/${barang.id}/barter`;

  return (
    <section className="space-y-2 rounded-xl border border-neutral-300 bg-neutral-100 p-3 shadow-sm">
      {sudahMengajukan ? (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-3">
          <p className="text-sm font-semibold text-amber-900">
            Kamu sudah pernah mengajukan permintaan
          </p>

          <p className="mt-1 text-xs text-amber-800">
            Kamu tidak dapat mengajukan permintaan ulang untuk
            barang ini. Riwayat percakapan sebelumnya tetap bisa
            diakses.
          </p>
        </div>
      ) : pemeriksaanPermintaanGagal ? (
        <div className="rounded-lg border border-red-300 bg-red-50 p-3">
          <p className="text-sm font-semibold text-red-800">
            Tidak dapat memeriksa riwayat permintaan
          </p>

          <p className="mt-1 text-xs text-red-700">
            Pengajuan sementara dinonaktifkan. Silakan muat
            ulang halaman.
          </p>
        </div>
      ) : (
        <GatedLink
          to={tujuanAjukan}
          perluLogin
          className={`${tombol} ${warna}`}
        >
          {donasi ? "Ajukan Permintaan" : "Ajukan Pertukaran"}
        </GatedLink>
      )}

      <GatedLink
        to={tujuanPesan}
        perluLogin
        className={`${tombol} border border-neutral-500 bg-white text-neutral-950 hover:bg-neutral-100`}
      >
        Hubungi Pemilik
      </GatedLink>
    </section>
  );
}
