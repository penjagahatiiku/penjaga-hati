"use client";

/**
 * Kerangka owner (PR-32, Bagian 6.5). Navigasi berlabel persis
 * rencana: Ikhtisar, Keuangan dan Payout, Pesanan, Mitra,
 * Pengguna, Admin, Kritik dan Saran, Pengaturan. Menu AI
 * dimatikan: belum ada fitur AI yang dipakai dan penjelasan data
 * pasien belum ada, jadi route pengaturan AI dihapus.
 */
import { ReactNode } from "react";
import RoleGuard from "@/components/auth/RoleGuard";
import StaffShell from "@/components/admin/StaffShell";

export default function OwnerLayout({ children }: { children: ReactNode }) {
  const items = [
    { href: "/owner/dashboard", label: "Ikhtisar", shortLabel: "Ikhtisar" },
    { href: "/owner/keuangan", label: "Keuangan dan Payout", shortLabel: "Keuangan" },
    { href: "/owner/pesanan", label: "Pesanan", shortLabel: "Pesanan" },
    { href: "/owner/mitra", label: "Mitra", shortLabel: "Mitra" },
    { href: "/owner/pengguna", label: "Pengguna" },
    { href: "/owner/admins", label: "Admin" },
    { href: "/owner/kritik-saran", label: "Kritik dan Saran" },
    { href: "/owner/pengaturan", label: "Pengaturan" },
  ];

  return (
    <StaffShell title="Panel Owner" homeHref="/owner/dashboard" items={items}>
      <RoleGuard allowedRoles={["owner"]} fallbackUrl="/user/dashboard">
        {children}
      </RoleGuard>
    </StaffShell>
  );
}
