
import {
  IkonBagikanTautan,
  IkonBendera,
} from "./IkonDetail.jsx";

const kelasIkon =
  "flex h-9 w-9 items-center justify-center rounded-full transition hover:bg-neutral-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest";

export default function AksiIkon({
  onBagikan,
  onLapor,
  milikSendiri,
}) {
  return (
    <div className="flex items-center gap-2">
      {/* Tombol Bagikan */}
      <button
        type="button"
        onClick={onBagikan}
        aria-label="Bagikan barang"
        title="Bagikan"
        className={`${kelasIkon} text-neutral-800`}
      >
        <IkonBagikanTautan />
      </button>

      {/* Tombol Laporkan tanpa bingkai */}
      {!milikSendiri && (
        <button
          type="button"
          onClick={onLapor}
          aria-label="Laporkan barang"
          title="Laporkan"
          className="flex items-center gap-2 rounded-full px-3 py-2 text-sm font-semibold text-red-600 transition hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500"
        >
          <IkonBendera />
          <span>Laporkan</span>
        </button>
      )}
    </div>
  );
}
