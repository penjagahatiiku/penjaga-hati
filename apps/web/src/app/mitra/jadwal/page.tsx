import AvailabilityForm from "./AvailabilityForm";

/** Jadwal mitra (PR-30, Bagian 6.3): halaman nyata /mitra/jadwal. */
export default function MitraJadwalPage() {
  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-[28px] font-bold leading-[1.25] text-ink">Jadwal Saya</h1>
        <p className="mt-1 text-base text-muted">Hari dan jam Anda tersedia untuk menerima tawaran tugas.</p>
      </div>
      <AvailabilityForm />
    </div>
  );
}
