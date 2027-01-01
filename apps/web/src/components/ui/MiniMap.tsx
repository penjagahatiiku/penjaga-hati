/**
 * Peta mini OpenStreetMap untuk memverifikasi titik koordinat
 * (RS, GPS mitra) sekilas. Tanpa API key; iframe lazy agar daftar
 * panjang tidak memuat semua peta sekaligus. CSP mengizinkan
 * frame-src openstreetmap.org.
 */
export default function MiniMap({
  latitude,
  longitude,
  label,
  heightClass = "h-40",
}: {
  latitude: number | null | undefined;
  longitude: number | null | undefined;
  label: string;
  heightClass?: string;
}) {
  if (latitude == null || longitude == null || !Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return (
      <div
        className={`flex ${heightClass} items-center justify-center rounded-tile border border-dashed border-line bg-page px-3 text-center text-sm text-muted`}
      >
        Koordinat belum ada, peta tidak dapat ditampilkan.
      </div>
    );
  }
  const delta = 0.004;
  const bbox = [longitude - delta, latitude - delta, longitude + delta, latitude + delta].join("%2C");
  const src = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${latitude}%2C${longitude}`;
  const href = `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=16/${latitude}/${longitude}`;
  return (
    <div className="overflow-hidden rounded-tile border border-line">
      <iframe
        title={`Peta mini ${label}`}
        src={src}
        loading="lazy"
        className={`${heightClass} w-full border-0`}
      />
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="block bg-surface px-3 py-2 text-sm font-semibold text-brand-strong hover:underline"
      >
        Buka peta besar ({latitude}, {longitude})
      </a>
    </div>
  );
}
