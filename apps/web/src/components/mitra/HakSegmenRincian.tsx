import { formatRupiah } from "@/lib/format";

/**
 * Rincian hak mitra per segmen dari snapshot server
 * (customer_price_share dan mitra_earning). Persen diturunkan dari
 * snapshot itu sendiri — 85% mitra, 15% platform pada komisi saat
 * ini — agar tetap benar bila komisi berubah. Snapshot kosong atau
 * tidak masuk akal tampil "belum tercatat", bukan Rp0 karangan.
 */
export function rincianHakSegmen(
  customerPriceShare: number | null | undefined,
  mitraEarning: number | null | undefined,
) {
  const harga = Number(customerPriceShare);
  const hak = Number(mitraEarning);
  if (!Number.isFinite(harga) || !Number.isFinite(hak)) return null;
  if (harga <= 0 || hak <= 0 || hak > harga) return null;
  const persenMitra = Math.round((hak / harga) * 100);
  return {
    hargaSegmen: harga,
    hakMitra: hak,
    bagianPlatform: harga - hak,
    persenMitra,
    persenPlatform: 100 - persenMitra,
  };
}

export function HakSegmenRincian({
  customerPriceShare,
  mitraEarning,
  showTiming = false,
}: {
  customerPriceShare: number | null | undefined;
  mitraEarning: number | null | undefined;
  showTiming?: boolean;
}) {
  const rincian = rincianHakSegmen(customerPriceShare, mitraEarning);
  if (!rincian) {
    return (
      <span className="text-warning">
        Hak segmen belum tercatat di server, jadi nominalnya belum bisa ditampilkan.
      </span>
    );
  }
  return (
    <span>
      <span className="text-lg font-extrabold text-brand-strong">{formatRupiah(rincian.hakMitra)}</span>{" "}
      ({rincian.persenMitra}% dari harga segmen {formatRupiah(rincian.hargaSegmen)}; platform{" "}
      {rincian.persenPlatform}% = {formatRupiah(rincian.bagianPlatform)})
      {showTiming ? ". Hak masuk saldo sesudah shift selesai dan pesanan ditutup sesuai alur." : ""}
    </span>
  );
}
