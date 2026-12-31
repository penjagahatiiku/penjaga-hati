import { createAdminClient } from "@/utils/supabase/admin";
import { getOwnerFinanceTotals } from "@/utils/server/ownerFinance";
import { redirect } from "next/navigation";
import { requireOwner } from "@/utils/auth/admin";
import KeuanganClient, { type WithdrawalRow, type PaymentRow } from "./KeuanganClient";
import { ErrorState } from "@/components/ui/States";
import { buttonClass } from "@/components/ui/Button";

export const revalidate = 0;

export default async function OwnerKeuanganPage() {
  const auth = await requireOwner();
  if ("error" in auth) redirect(auth.error === "Unauthorized" ? "/user/dashboard" : "/auth/login");
  const ownerId = auth.userId;

  const adminClient = createAdminClient();

  // Komisi snapshot + refund + liabilitas dari helper satu sumber.
  const { totalCommissions, totalRefundsProcessed, totalMitraLiability } = await getOwnerFinanceTotals(adminClient);

  // 3. Fetch withdrawals
  const { data: withdrawals, error: withdrawalsErr } = await adminClient
    .from("mitra_withdrawals")
    .select(`
      id,
      amount,
      bank_name,
      bank_account_number,
      bank_account_name,
      status,
      requested_at,
      completed_at,
      rejection_reason,
      mitras (
        id,
        users!mitras_user_id_fkey (
          full_name,
          email,
          phone
        )
      )
    `)
    .order("requested_at", { ascending: false });

  if (withdrawalsErr) {
    console.error("Gagal mengambil data penarikan:", withdrawalsErr);
  }

  // 4. Fetch payments
  const { data: payments, error: paymentsErr } = await adminClient
    .from("payments")
    .select(`
      id,
      amount,
      status,
      method,
      created_at,
      orders (
        users:user_id (
          full_name
        )
      )
    `)
    .order("created_at", { ascending: false });

  if (paymentsErr) {
    console.error("Gagal mengambil data pembayaran:", paymentsErr);
  }

  type SqlPayment = {
    id: string; amount: number | string | null; status: string | null; method: string | null; created_at: string | null;
    orders: { users: { full_name: string | null }[] | null } | { users: { full_name: string | null }[] | null }[] | null;
  };
  const mappedPayments: PaymentRow[] = ((payments || []) as unknown as SqlPayment[]).map((p) => {
    const ord = Array.isArray(p.orders) ? p.orders[0] : p.orders;
    const users = ord?.users;
    return { id: p.id, amount: p.amount, status: p.status, method: p.method, created_at: p.created_at, users: Array.isArray(users) ? users : users ? [users] : null };
  });

  return (
    <div className="p-6 lg:p-8 flex flex-col gap-8 max-w-7xl mx-auto">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-black text-brand-navy tracking-tight">Manajemen Keuangan</h1>
        <p className="text-muted text-sm mt-1">
          Pantau omzet platform, kelola pengajuan pencairan dana (withdrawals) mitra pendamping, dan pantau histori pembayaran pelanggan.
        </p>
      </div>

      {/* Keuangan Client view */}
      {withdrawalsErr || paymentsErr ? (
        <ErrorState
          title="Data keuangan gagal dimuat"
          description="Data penarikan atau pembayaran tidak bisa diambil dari server, jadi angka dan daftar di halaman ini belum tentu kosong atau nol. Muat ulang halaman sebelum menyetujui atau menolak penarikan mana pun."
          action={
            <a href="/owner/keuangan" className={buttonClass("secondary")}>
              Muat Ulang
            </a>
          }
        />
      ) : (
      <KeuanganClient
        withdrawals={(withdrawals || []) as unknown as WithdrawalRow[]}
        payments={mappedPayments}
        totalCommissions={totalCommissions}
        totalRefundsProcessed={totalRefundsProcessed}
        totalMitraLiability={totalMitraLiability}
        ownerId={ownerId}
      />
      )}
    </div>
  );
}


