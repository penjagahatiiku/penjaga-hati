"use client";

/**
 * Kerangka admin (PR-31, Bagian 6.4). Navigasi berlabel persis
 * rencana, tidak ada menu menuju 404: Antrean, Verifikasi
 * Pembayaran, Pesanan, Mitra, Pengguna, Rumah Sakit, Paket,
 * Ulasan, Sengketa, Laporan, Pengaturan, Log Aktivitas.
 */
import { ReactNode, useEffect, useState } from "react";
import { adminFetch } from "@/utils/admin/api";
import RoleGuard from "@/components/auth/RoleGuard";
import StaffShell from "@/components/admin/StaffShell";

export default function AdminLayout({ children }: { children: ReactNode }) {
  const [stats, setStats] = useState({ pendingOrders: 0, pendingPayments: 0, pendingMitra: 0, exhaustedSegments: 0 });

  useEffect(() => {
    let alive = true;
    (async () => {
      const res = await adminFetch<{ pendingOrders: number; pendingPayments: number; pendingMitra: number; exhaustedSegments?: number }>(
        "/api/admin/orders/stats",
      );
      if (alive && res.success && res.data) {
        setStats({
          pendingOrders: res.data.pendingOrders,
          pendingPayments: res.data.pendingPayments,
          pendingMitra: res.data.pendingMitra,
          exhaustedSegments: res.data.exhaustedSegments ?? 0,
        });
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const antrean = stats.exhaustedSegments + stats.pendingPayments;
  const items = [
    { href: "/admin/dashboard", label: antrean > 0 ? `Dashboard (${antrean} mendesak)` : "Dashboard", shortLabel: "Dashboard" },
    {
      href: "/admin/verifikasi",
      label: stats.pendingPayments > 0 ? `Verifikasi Pembayaran (${stats.pendingPayments})` : "Verifikasi Pembayaran",
      shortLabel: "Verifikasi",
    },
    {
      href: "/admin/pesanan",
      label: stats.exhaustedSegments > 0 ? `Pesanan (${stats.exhaustedSegments} segmen tanpa mitra)` : "Pesanan",
      shortLabel: "Pesanan",
    },
    { href: "/admin/mitra", label: stats.pendingMitra > 0 ? `Mitra (${stats.pendingMitra} menunggu)` : "Mitra", shortLabel: "Mitra" },
    { href: "/admin/pengguna", label: "Pengguna" },
    { href: "/admin/hospitals", label: "Rumah Sakit" },
    { href: "/admin/packages", label: "Paket" },
    { href: "/admin/reviews", label: "Ulasan" },
    { href: "/admin/sengketa", label: "Keluhan" },
    { href: "/admin/laporan", label: "Laporan" },
    { href: "/admin/settings", label: "Pengaturan" },
    { href: "/admin/audit", label: "Log Aktivitas" },
  ];

  return (
    <StaffShell title="Panel Admin" homeHref="/admin/dashboard" items={items}>
      <RoleGuard allowedRoles={["admin", "owner", "keuangan"]} fallbackUrl="/user/dashboard">
        {children}
      </RoleGuard>
    </StaffShell>
  );
}
