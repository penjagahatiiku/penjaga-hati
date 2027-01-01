import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/States";

export type NotificationPreferences = {
  notifications_email: boolean;
  notifications_whatsapp: boolean;
};

/**
 * Tab notifikasi (PR-29, Bagian 6.2): pilihan diubah lalu tombol
 * "Simpan Pengaturan" yang benar-benar menyimpan ke server,
 * keadaan tersimpan tampil di halaman.
 *
 * Kejujuran klaim (audit UI 31 Des T3): belum ada kode pengirim
 * email/WhatsApp untuk pembaruan pesanan, jadi tab ini menyatakan
 * notifikasi belum aktif dan pilihan hanya tersimpan untuk nanti.
 * Status pesanan yang nyata ada pada detail pesanan.
 */
export default function NotificationsTab({
  preferences,
  onChangePreference,
  onSave,
  isSaving,
  saveSuccess,
  saveError,
}: {
  preferences: NotificationPreferences;
  onChangePreference: (key: keyof NotificationPreferences, value: boolean) => void;
  onSave: () => Promise<void>;
  isSaving: boolean;
  saveSuccess: boolean;
  saveError: string;
}) {
  const options: { key: keyof NotificationPreferences; label: string; description: string }[] = [
    {
      key: "notifications_email",
      label: "Notifikasi email",
      description: "Bila layanan ini aktif nanti, pembaruan status pesanan dikirim ke email akun Anda.",
    },
    {
      key: "notifications_whatsapp",
      label: "Notifikasi WhatsApp",
      description: "Bila layanan ini aktif nanti, pembaruan pesanan dikirim ke nomor WhatsApp profil Anda.",
    },
  ];

  return (
    <section aria-labelledby="notifikasi-judul" className="min-w-0 rounded-hero border border-line bg-surface px-5 py-6 sm:px-8">
      <h2 id="notifikasi-judul" className="text-xl font-extrabold text-ink">
        Notifikasi
      </h2>
      <p className="mt-2 text-base leading-relaxed text-muted">
        Pilih saluran pembaruan pesanan, lalu simpan pengaturan.
      </p>
      <div className="mt-4">
        <Notice tone="warning">
          Notifikasi email dan WhatsApp belum aktif, jadi belum ada pesan yang dikirim ke Anda.
          Pilihan di bawah hanya tersimpan untuk saat layanan ini dinyalakan. Untuk sekarang,
          pantau status pesanan pada detail pesanan Anda.
        </Notice>
      </div>

      {saveSuccess ? (
        <div className="mt-4">
          <Notice tone="success">Pengaturan notifikasi tersimpan.</Notice>
        </div>
      ) : null}
      {saveError ? (
        <div className="mt-4">
          <Notice tone="danger">{saveError}</Notice>
        </div>
      ) : null}

      <div className="mt-6 flex flex-col gap-4">
        {options.map((option) => (
          <label
            key={option.key}
            className="flex min-h-[56px] min-w-0 cursor-pointer items-start gap-3 rounded-tile border border-line bg-brand-tint px-4 py-4 hover:bg-brand-soft"
          >
            <input
              type="checkbox"
              checked={preferences[option.key]}
              onChange={(event) => onChangePreference(option.key, event.target.checked)}
              className="mt-1 h-6 w-6 shrink-0 accent-brand"
            />
            <span>
              <span className="block text-base font-extrabold text-ink">{option.label}</span>
              <span className="mt-1 block text-base leading-relaxed text-muted">
                {option.description}
              </span>
              <span className="mt-1 block text-base font-semibold text-brand-strong">
                {preferences[option.key]
                  ? "Dipilih, menunggu layanan notifikasi aktif"
                  : "Tidak dipilih"}
              </span>
            </span>
          </label>
        ))}
      </div>

      <div className="mt-8 border-t border-line pt-6">
        <Button onClick={onSave} disabled={isSaving} className="w-full sm:w-auto">
          {isSaving ? "Menyimpan pengaturan..." : "Simpan Pengaturan"}
        </Button>
      </div>
    </section>
  );
}
