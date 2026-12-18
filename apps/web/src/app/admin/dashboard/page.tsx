import { getAdminDashboardDataAction } from "@/app/admin/pesanan/actions";
import DashboardClient from "./DashboardClient";

// Server Component: data dashboard dirender di server bersama HTML pertama.
// Sebelumnya halaman client penuh: spinner "Memuat Dashboard..." sampai
// RoleGuard verify + action waterfall selesai di browser.
export default async function AdminDashboardPage() {
  const res = await getAdminDashboardDataAction();

  if (!res.success || !res.data) {
    return (
      <div className="flex flex-col flex-1 items-center justify-center h-full p-8 text-center">
        <p className="text-gray-500 font-medium">Gagal memuat dashboard.</p>
        <p className="text-gray-400 text-sm mt-2">{res.error || "Terjadi kesalahan pada server."}</p>
      </div>
    );
  }

  return <DashboardClient initialData={res.data} />;
}
