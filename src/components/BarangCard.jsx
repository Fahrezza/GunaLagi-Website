
import { Link } from "react-router-dom";

const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const SERVER_URL = API_URL.replace(/\/api\/?$/, "");

function urlFotoProfil(foto) {
  if (!foto) return "";

  if (foto.startsWith("http://") || foto.startsWith("https://")) {
    return foto;
  }

  return `${SERVER_URL}${foto.startsWith("/") ? "" : "/"}${foto}`;
}

export default function BarangCard({ barang, hover = false }) {
  const {
    id,
    pemilik,
    fotoProfil,
    foto_profil,
    kota,
    provinsi,
    nama,
    kategori,
    deskripsi,
    foto,
  } = barang;

  const sumberFotoProfil = urlFotoProfil(
    fotoProfil || foto_profil
  );

  // Mengambil kota dan provinsi dari data barang.
  const lokasiKota =
    kota || barang.pemilikKota || barang.pemilik_kota || "";

  const lokasiProvinsi =
    provinsi ||
    barang.pemilikProvinsi ||
    barang.pemilik_provinsi ||
    "";

  const lokasi = [lokasiKota, lokasiProvinsi]
    .filter(Boolean)
    .join(", ");

  const inisial =
    pemilik?.trim()?.charAt(0)?.toUpperCase() || "?";

  return (
    <Link
      to={`/barang/${id}`}
      aria-label={`Lihat detail ${nama}`}
      className="group flex min-w-0 flex-col overflow-hidden rounded-lg border border-neutral-300 bg-white p-2.5 shadow-sm transition-all duration-200 ease-out hover:-translate-y-1 hover:border-neutral-400 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest sm:p-3"
    >
      <div className="mb-2 flex items-center gap-2">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-full bg-neutral-200 text-[10px] font-semibold text-neutral-600">
          {sumberFotoProfil ? (
            <img
              src={sumberFotoProfil}
              alt=""
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={(e) => {
                e.currentTarget.style.display = "none";
              }}
              className="h-full w-full object-cover"
            />
          ) : (
            inisial
          )}
        </span>

        <div className="min-w-0 leading-tight">
          <p className="truncate text-sm font-semibold text-neutral-900">
            {pemilik}
          </p>

          <p className="truncate text-[11px] text-neutral-500">
            {lokasi || "Lokasi belum diisi"}
          </p>
        </div>
      </div>

      {foto ? (
        <div className="relative aspect-4/3 w-full overflow-hidden rounded-md bg-neutral-200">
          <img
            src={foto}
            alt=""
            aria-hidden="true"
            loading="lazy"
            className="absolute inset-0 size-full scale-110 object-cover blur-xl"
          />

          <img
            src={foto}
            alt={nama}
            loading="lazy"
            onError={(e) => {
              e.currentTarget.style.visibility = "hidden";
            }}
            className="relative size-full object-contain"
          />
        </div>
      ) : (
        <div
          className="aspect-4/3 w-full rounded-md bg-neutral-200"
          aria-hidden="true"
        />
      )}

      <div className="flex flex-1 flex-col">
        <h3 className="text-sm font-semibold text-neutral-900">
          {nama}
        </h3>

        <p className="text-[11px] text-neutral-500">
          {kategori}
        </p>

        <p className="mt-2 line-clamp-3 min-h-[3lh] text-xs leading-relaxed text-neutral-600">
          {deskripsi}
        </p>
      </div>
    </Link>
  );
}
