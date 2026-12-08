
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import Navbar from "../components/Navbar.jsx";
import DaftarPercakapan from "../components/pesan/DaftarPercakapan.jsx";
import JendelaChat from "../components/pesan/JendelaChat.jsx";

import { getSession } from "../services/authService.js";

import {
  bukaPercakapanBarang,
  getPercakapan,
  getPercakapanById,
  kirimPesan,
  tandaiDibaca,
} from "../services/pesanService.js";

import {
  connectSocket,
  gabungPercakapan,
  keluarPercakapan,
  onPesanBaru,
  disconnectSocket,
  getSocket,
} from "../services/socketService.js";

export default function Pesan() {
  const [params, setParams] = useSearchParams();

  const barangParam = params.get("barang");
  const cParam = params.get("c");
  const dengan = params.get("dengan");
  const namaParam = params.get("nama");
  const kotaParam = params.get("kota");

  // Identitas pengguna.
  const [sesi] = useState(() => getSession());
  const [saya] = useState(() => sesi?.email ?? "");

  const [daftar, setDaftar] = useState([]);
  const [aktif, setAktif] = useState(null);
  const [cari, setCari] = useState("");
  const [memuat, setMemuat] = useState(true);
  const [info, setInfo] = useState("");

  const percakapanRef = useRef(null);
  const memuatRef = useRef(false);

  // ======================================================
  // 1. MEMUAT DAFTAR PERCAKAPAN
  // ======================================================

  const segarkan = useCallback(async () => {
    if (memuatRef.current) return;

    memuatRef.current = true;

    try {
      const daftarBaru = await getPercakapan();

      setDaftar(daftarBaru);

      if (cParam) {
        const percakapanBaru = await getPercakapanById(cParam);
        setAktif(percakapanBaru);
      } else {
        setAktif(null);
      }

      setInfo("");
    } finally {
      memuatRef.current = false;
      setMemuat(false);
    }
  }, [cParam]);

  // ======================================================
  // 2. MEMBUKA PERCAKAPAN DARI HALAMAN BARANG
  // ======================================================

  useEffect(() => {
    if (!barangParam) return;

    let batal = false;

    bukaPercakapanBarang(barangParam)
      .then((hasil) => {
        if (batal) return;

        if (!hasil) {
          setInfo("Barang tidak ditemukan.");
          return;
        }

        if (hasil.belumAda) {
          setInfo(
            hasil.pesan ||
              "Kirim permintaan barter atau donasi terlebih dahulu."
          );
          return;
        }

        if (hasil.sendiri) {
          setInfo("Ini barang milikmu.");
          return;
        }

        if (hasil.id) {
          setParams({ c: hasil.id }, { replace: true });
        }
      })
      .catch((error) => {
        console.error("Gagal membuka percakapan:", error);

        if (!batal) {
          setInfo("Gagal membuka percakapan. Coba lagi.");
        }
      });

    return () => {
      batal = true;
    };
  }, [barangParam, setParams]);

  // ======================================================
  // 3. MEMUAT DATA AWAL
  // ======================================================

  useEffect(() => {
    let batal = false;

    const muatData = async () => {
      setMemuat(true);

      try {
        const daftarBaru = await getPercakapan();

        if (batal) return;

        setDaftar(daftarBaru);

        if (cParam) {
          const percakapanBaru = await getPercakapanById(cParam);

          if (batal) return;

          setAktif(percakapanBaru);
        } else {
          setAktif(null);
        }

        setInfo("");
      } catch (error) {
        console.error("Gagal memuat percakapan:", error);

        if (!batal) {
          setInfo("Gagal memuat pesan. Coba muat ulang halaman.");
        }
      } finally {
        if (!batal) {
          setMemuat(false);
        }
      }
    };

    muatData();

    return () => {
      batal = true;
    };
  }, [cParam]);

  // ======================================================
  // 4. KONEKSI SOCKET.IO
  // ======================================================

  useEffect(() => {
    if (!sesi) return;

    let batal = false;
    let hapusListenerPesan = null;
    let socket = null;

    const mulaiSocket = () => {
      try {
        socket = connectSocket();

        socket.on("connect", () => {
          console.log("Socket.IO terhubung:", socket.id);

          const id = percakapanRef.current;

          if (id) {
            gabungPercakapan(id).catch((error) => {
              console.error("Gagal bergabung ke room:", error.message);
            });
          }
        });

        socket.on("connect_error", (error) => {
          console.error("Socket.IO:", error.message);
        });

        hapusListenerPesan = onPesanBaru((pesanBaru) => {
          console.log("Pesan baru diterima:", pesanBaru);

          // Segarkan daftar dan isi percakapan aktif.
          segarkan().catch((error) => {
            console.error("Gagal memperbarui pesan:", error);
          });
        });
      } catch (error) {
        console.error("Gagal memulai Socket.IO:", error);
      }
    };

    mulaiSocket();

    return () => {
      batal = true;

      if (hapusListenerPesan) {
        hapusListenerPesan();
      }

      const socketAktif = getSocket();

      if (socketAktif) {
        const id = percakapanRef.current;

        if (id) {
          keluarPercakapan(id);
        }

        socketAktif.off("connect");
        socketAktif.off("connect_error");
      }

      disconnectSocket();
    };
  }, [sesi, segarkan]);

  // ======================================================
  // 5. BERGABUNG KE ROOM PERCAKAPAN
  // ======================================================

  useEffect(() => {
    const idSebelumnya = percakapanRef.current;
    const idSekarang = aktif?.id ?? null;

    if (idSebelumnya && String(idSebelumnya) !== String(idSekarang)) {
      keluarPercakapan(idSebelumnya);
    }

    percakapanRef.current = idSekarang;

    if (idSekarang) {
      const socket = getSocket();

      if (socket?.connected) {
        gabungPercakapan(idSekarang).catch((error) => {
          console.error("Gagal bergabung ke percakapan:", error.message);
        });
      }
    }
  }, [aktif?.id]);

  // ======================================================
  // 6. MENANDAI PESAN SUDAH DIBACA
  // ======================================================

  useEffect(() => {
    if (!aktif?.id || !aktif.belumDibaca) return;

    let batal = false;

    const tandai = async () => {
      try {
        await tandaiDibaca(aktif.id);

        if (!batal) {
          await segarkan();
        }
      } catch (error) {
        console.error("Gagal menandai pesan dibaca:", error);
      }
    };

    tandai();

    return () => {
      batal = true;
    };
  }, [aktif?.id, aktif?.belumDibaca, segarkan]);

  // ======================================================
  // 7. MENGIRIM PESAN
  // ======================================================

  const kirim = async (teks) => {
    if (!aktif?.id) return;

    try {
      await kirimPesan(aktif.id, teks);
      await segarkan();
    } catch (error) {
      console.error("Gagal mengirim pesan:", error);
      throw error;
    }
  };

  // ======================================================
  // 8. MEMILIH PERCAKAPAN
  // ======================================================

  const pilih = (id) => {
    setParams({ c: id });
  };

  const daftarTampil =
    aktif && !daftar.some((c) => String(c.id) === String(aktif.id))
      ? [aktif, ...daftar]
      : daftar;

  // ======================================================
  // 9. TAMPILAN
  // ======================================================

  return (
    <>
      <Navbar />

      <main className="mx-auto w-full max-w-360 px-5 pb-10 pt-8 sm:px-8 lg:px-12 xl:px-16">
        <h1 className="font-display text-3xl font-bold text-neutral-950">
          Pesan
        </h1>

        {info && (
          <p
            role="status"
            className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800"
          >
            {info}
          </p>
        )}

        <div className="mt-6 grid h-[calc(100dvh-14rem)] min-h-120 grid-cols-[20rem_1fr] overflow-hidden rounded-2xl border border-neutral-300 bg-white">
          <DaftarPercakapan
            daftar={daftarTampil}
            aktifId={aktif?.id}
            saya={saya}
            cari={cari}
            onCari={setCari}
            onPilih={pilih}
          />

          {memuat ? (
            <div className="grid place-items-center text-sm text-neutral-500">
              Memuat pesan...
            </div>
          ) : aktif ? (
            <JendelaChat
              key={aktif.id}
              percakapan={aktif}
              saya={saya}
              onKirim={kirim}
            />
          ) : (
            <div className="grid place-items-center px-6 text-center">
              <div>
                <p className="font-semibold text-forest">
                  {daftar.length === 0
                    ? "Belum ada percakapan"
                    : "Pilih percakapan"}
                </p>

                <p className="mt-1 text-sm text-neutral-500">
                  {daftar.length === 0
                    ? "Buka halaman barang lalu tekan Hubungi Pemilik untuk memulai."
                    : "Pilih salah satu percakapan di sebelah kiri."}
                </p>

                {daftar.length === 0 && (
                  <Link
                    to="/jelajahi"
                    className="mt-4 inline-flex rounded-lg bg-lime-brand px-4 py-2 text-sm font-semibold hover:bg-lime-brand-dark"
                  >
                    Jelajahi Barang
                  </Link>
                )}
              </div>
            </div>
          )}
        </div>
      </main>
    </>
  );
}
