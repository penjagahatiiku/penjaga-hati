"use client";

/**
 * Pengaturan owner satu sumber dengan admin (PR-32): formulir yang
 * sama, data yang sama, perubahan tercatat di log aktivitas.
 */
import SettingsForm from "@/app/admin/settings/components/SettingsForm";

export default function OwnerPengaturanPage() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold text-ink">Pengaturan</h1>
        <p className="text-base text-muted">
          Satu sumber pengaturan yang sama untuk owner dan admin. Setiap perubahan tercatat di log aktivitas.
        </p>
      </div>
      <SettingsForm />
    </div>
  );
}
