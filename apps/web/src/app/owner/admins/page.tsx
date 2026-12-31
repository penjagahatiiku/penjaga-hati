import { getAdminAccountsAction, getAdminPerformanceMetricsAction } from "../actions";
import AdminsManagementClient from "./AdminsManagementClient";
import { ErrorState } from "@/components/ui/States";
import { buttonClass } from "@/components/ui/Button";

export const revalidate = 0; // Fresh load for audit logs and admin statuses

export default async function OwnerAdminsPage() {
  // Fetch admins
  const adminsRes = await getAdminAccountsAction();
  
  // Fetch activity logs
  const logsRes = await getAdminPerformanceMetricsAction();

  if (!adminsRes.success || !logsRes.success) {
    return (
      <div className="p-6 lg:p-8 max-w-7xl mx-auto">
        <ErrorState
          title="Data administrasi gagal dimuat"
          description="Daftar admin atau log aktivitas tidak bisa diambil dari server, jadi halaman ini belum tentu kosong. Muat ulang halaman; pastikan Anda masuk sebagai owner."
          action={
            <a href="/owner/admins" className={buttonClass("secondary")}>
              Muat Ulang
            </a>
          }
        />
      </div>
    );
  }

  const admins = adminsRes.data || [];
  const logs = logsRes.data || [];

  return (
    <div className="p-6 lg:p-8 flex flex-col gap-8 max-w-7xl mx-auto">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-black text-brand-navy tracking-tight">Kelola &amp; Kinerja Staf Admin</h1>
        <p className="text-muted text-sm mt-1">
          Pantau kinerja operasional, verifikasi aktivitas, dan perbarui profil akses admin.
        </p>
      </div>

      {/* Main Client UI */}
      <AdminsManagementClient admins={admins} logs={logs} />
    </div>
  );
}
