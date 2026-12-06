import { useEffect, useState } from "react";
import { contohBarang } from "../data/contohBarang.js";
import { getBarang, getBarangLokal } from "../services/barangService.js";
import { USE_API } from "../services/api.js";

const pilih = (asli) => (asli.length > 0 ? asli : contohBarang);

export function useBarang() {
  const [state, setState] = useState(() =>
    USE_API ? { barang: [], memuat: true } : { barang: pilih(getBarangLokal()), memuat: false }
  );

  useEffect(() => {
    if (!USE_API) return;
    let batal = false;
    getBarang()
      .then((d) => { if (!batal) setState({ barang: pilih(d), memuat: false }); })
      .catch(() => { if (!batal) setState({ barang: contohBarang, memuat: false }); });
    return () => { batal = true; };
  }, []);

  return state;
}
