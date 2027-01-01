import { segmentStatusLabel } from "@penjaga-hati/utils";

/**
 * Bilah segmen shift Arah B: satu sel per segmen, jam dan nama mitra
 * di dalam sel, status selalu label teks. Warna sel: aktif/ditawarkan
 * hijau terang teks putih, selesai hijau lembut, menunggu permukaan
 * bergaris, bermasalah merah lembut. Tanpa data karangan: nama kosong
 * tampil "Belum ada mitra".
 */
export type SegmentBarItem = {
  id: string;
  startsAt: string;
  endsAt: string;
  mitraName?: string | null;
  status?: string | null;
};

function jam(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Jakarta",
  })
    .format(d)
    .replace(":", ".");
}

function cellClass(status?: string | null) {
  switch (status) {
    case "berlangsung":
    case "ditawarkan":
    case "diterima":
    case "berangkat":
    case "tiba":
    case "serah_terima":
      return "bg-brand text-white";
    case "selesai":
      return "bg-brand-soft text-brand-strong";
    case "tidak_datang":
    case "batal":
      return "bg-danger-soft text-danger";
    default:
      return "border border-line bg-surface text-ink";
  }
}

export function SegmentBar({ segments }: { segments: SegmentBarItem[] }) {
  if (segments.length === 0) return null;
  return (
    <ol
      aria-label="Segmen shift"
      className="segment-bar"
      style={{
        gridTemplateColumns: `repeat(${Math.min(segments.length, 3)}, minmax(0, 1fr))`,
      }}
    >
      {segments.map((seg) => (
        <li key={seg.id} className={`segment-cell ${cellClass(seg.status)}`}>
          <p className="text-base font-extrabold leading-tight">
            {jam(seg.startsAt)}–{jam(seg.endsAt)}
          </p>
          <p className="truncate text-sm font-semibold">
            {seg.mitraName?.trim() ? seg.mitraName : "Belum ada mitra"}
          </p>
          <p className="text-[13px] font-medium opacity-90">
            {segmentStatusLabel(seg.status)}
          </p>
        </li>
      ))}
    </ol>
  );
}
