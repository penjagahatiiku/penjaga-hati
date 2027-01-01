import { createAdminClient } from "@/utils/supabase/admin";
import { redirect } from "next/navigation";
import { requireOwner } from "@/utils/auth/admin";
import OrdersTable from "./OrdersTable";
import { ErrorState } from "@/components/ui/States";
import { buttonClass } from "@/components/ui/Button";

export const revalidate = 0;

export default async function OwnerOrdersPage() {
  const auth = await requireOwner();
  if ("error" in auth) redirect(auth.error === "Unauthorized" ? "/user/dashboard" : "/auth/login");
  const ownerId = auth.userId;

  const adminClient = createAdminClient();

  // 2. Fetch Orders
  const { data: orders, error: ordersError } = await adminClient
    .from("orders")
    .select(`
      id,
      patient_name,
      patient_age,
      patient_condition,
      status,
      created_at,
      total_amount,
      mitra_id,
      users:user_id (id, full_name, email, phone),
      mitras:mitra_id (id, user_id, users!mitras_user_id_fkey(full_name, phone)),
      hospitals:hospital_id (name, address),
      service_packages:package_id (name, base_price),
      payments (id, status, amount, method, proof_of_transfer_url, created_at)
    `)
    .order("created_at", { ascending: false });

  if (ordersError) {
    console.error("Gagal mengambil data pesanan:", ordersError);
  }

  // 3. Fetch Verified Mitras for assignment dropdown
  const { data: mitras, error: mitrasError } = await adminClient
    .from("mitras")
    .select(`
      id,
      users!mitras_user_id_fkey (
        full_name
      )
    `)
    .eq("is_verified", true);

  if (mitrasError) {
    console.error("Gagal mengambil data mitra terverifikasi:", mitrasError);
  }

  return (
    <div className="p-6 lg:p-8 flex flex-col gap-8 max-w-7xl mx-auto">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-extrabold text-ink tracking-tight">Pesanan</h1>
        <p className="text-muted text-sm mt-1">
          Pantau status layanan pendampingan, tetapkan mitra pendamping, dan selesaikan atau batalkan pesanan pelanggan. Muat ulang halaman untuk data terbaru.
        </p>
      </div>

      {/* Orders Table Client Component */}
      {ordersError || mitrasError ? (
        <ErrorState
          title="Daftar pesanan gagal dimuat"
          description="Data pesanan atau daftar mitra tidak bisa diambil dari server, jadi daftar ini belum tentu kosong. Muat ulang halaman sebelum mengubah status pesanan mana pun."
          action={
            <a href="/owner/pesanan" className={buttonClass("secondary")}>
              Muat Ulang
            </a>
          }
        />
      ) : (
      <OrdersTable
        initialOrders={orders || []}
        availableMitras={mitras || []}
        ownerId={ownerId}
        readOnly={true}
      />
      )}
    </div>
  );
}
