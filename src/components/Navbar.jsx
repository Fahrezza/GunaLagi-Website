import { useEffect, useState } from "react";
import { Link, NavLink, useNavigate, useSearchParams } from "react-router-dom";
import ActionButton from "./ActionButton.jsx";
import ProfileMenu from "./ProfileMenu.jsx";
import { IkonCari, IkonPlus } from "./Ikon.jsx";
import { getSession } from "../services/authService.js";
import { getJumlahBelumDibaca } from "../services/pesanService.js";
import { USE_API } from "../services/api.js";
import { getSocket } from "../services/socket.js";

const kelasMenu = ({ isActive }) =>
  isActive
    ? "text-sm font-semibold text-neutral-950"
    : "text-sm text-neutral-600 underline-offset-4 transition hover:text-neutral-900 hover:underline";

// Jumlah pesan belum dibaca untuk lencana menu Pesan.
// Mode API: diperbarui lewat event socket "baru", polling hanya cadangan.
function useBelumDibaca(aktif) {
  const [jumlah, setJumlah] = useState(0);

  useEffect(() => {
    if (!aktif) return;
    let batal = false;
    const muat = () =>
      getJumlahBelumDibaca()
        .then((n) => {
          if (!batal) setJumlah(n);
        })
        .catch(() => {});

    muat();
    const timer = setInterval(muat, USE_API ? 15000 : 3000);
    window.addEventListener("storage", muat);
    const socket = USE_API ? getSocket() : null;
    socket?.on("baru", muat);

    return () => {
      batal = true;
      clearInterval(timer);
      window.removeEventListener("storage", muat);
      socket?.off("baru", muat);
    };
  }, [aktif]);

  return jumlah;
}

function KolomCari({ awal, tujuan }) {
  const navigate = useNavigate();
  const [kata, setKata] = useState(awal);

  const cari = (e) => {
    e.preventDefault();
    const k = kata.trim();
    navigate(k ? `${tujuan}?cari=${encodeURIComponent(k)}` : tujuan);
  };

  return (
    <form onSubmit={cari} role="search" className="order-last w-full md:order-0 md:w-72">
      <label htmlFor="cari-barang" className="sr-only">Cari barang</label>
      <div className="relative">
        <IkonCari width={14} height={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-neutral-500" />
        <input
          id="cari-barang"
          type="text"
          value={kata}
          onChange={(e) => setKata(e.target.value)}
          placeholder="Cari barang yang anda butuhkan"
          className="w-full rounded-md border border-neutral-300 bg-white py-1.5 pl-8 pr-3 text-xs outline-none focus:ring-2 focus:ring-lime-brand"
        />
      </div>
    </form>
  );
}

export default function Navbar() {
  const [params] = useSearchParams();
  const [user] = useState(getSession);
  const awal = params.get("cari") ?? "";
  const belumDibaca = useBelumDibaca(user);

  // Sudah login: Beranda mengarah ke /beranda. Belum login: ke Beranda publik.
  const berandaPath = user ? "/beranda" : "/";
  const menu = user
    ? [
        { to: "/beranda", label: "Beranda" },
        { to: "/jelajahi", label: "Jelajahi" },
        { to: "/pesan", label: "Pesan" },
      ]
    : [
        { to: "/", label: "Beranda" },
        { to: "/jelajahi", label: "Jelajahi" },
      ];

  return (
    <header className="sticky top-0 z-20 border-b border-neutral-200 bg-white">
      <div className="mx-auto flex w-full max-w-480 flex-wrap items-center gap-x-6 gap-y-3 px-5 py-3 sm:px-[4%] lg:px-[5%]">
        <Link to={berandaPath} className="font-display text-lg font-bold">
          Guna<span className="text-lime-600">Lagi</span>
        </Link>

        <KolomCari key={awal} awal={awal} tujuan={berandaPath} />

        <nav className="flex items-center gap-6 md:ml-6 md:gap-12 lg:ml-10 lg:gap-16" aria-label="Menu utama">
          {menu.map((m) => (
            <NavLink key={m.label} to={m.to} end className={kelasMenu}>
              <span className="relative inline-block">
                {m.label}
                {m.to === "/pesan" && belumDibaca > 0 && (
                  <span
                    aria-label={`${belumDibaca} pesan belum dibaca`}
                    className="absolute -right-4 -top-2 grid min-w-4 place-items-center rounded-full bg-lime-brand px-1 text-[10px] font-bold leading-4 text-neutral-950"
                  >
                    {belumDibaca > 99 ? "99+" : belumDibaca}
                  </span>
                )}
              </span>
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-4">
          {user ? (
            <>
              <ActionButton to="/bagikan" size="sm">
                <IkonPlus width={14} height={14} className="mr-1.5" />
                Bagikan Barang
              </ActionButton>
              <ProfileMenu user={user} />
            </>
          ) : (
            <>
              <Link to="/login" className="text-xs font-semibold underline-offset-4 hover:underline">
                Log In
              </Link>
              <ActionButton to="/beranda" perluLogin size="sm">Mulai Sekarang</ActionButton>
            </>
          )}
        </div>
      </div>
    </header>
  );
}