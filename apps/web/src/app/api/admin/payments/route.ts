import { NextResponse } from 'next/server';
import { requireAdmin } from '@/utils/auth/admin';
import { createAdminClient } from '@/utils/supabase/admin';

export async function GET() {
  const auth = await requireAdmin('keuangan');
  if ('error' in auth) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.error === 'Unauthorized' ? 403 : 401 });
  }

  try {
    const adminClient = createAdminClient();
    const { data, error } = await adminClient
      .from('payments')
      .select(`
        id,
        order_id,
        amount,
        method,
        status,
        proof_of_transfer_url,
        created_at,
        verified_at,
        bank_name_from,
        bank_account_name_from,
        reference_number,
        orders (
          id,
          order_number,
          patient_name,
          total_amount,
          users:user_id (full_name),
          service_packages:package_id (name)
        )
      `)
      .in('status', ['pending', 'submitted', 'verified', 'completed', 'rejected', 'failed'])
      .order('created_at', { ascending: false });

    if (error) throw error;

    const rows = data ?? [];
    // Flag rekonsiliasi: bukti/referensi/nominal+pengirim sama dipakai >1 pembayaran.
    const seen = new Map<string, number>();
    const dupKey = (p: (typeof rows)[number]) => {
      const ref = (p.reference_number || '').trim().toLowerCase();
      const proof = (p.proof_of_transfer_url || '').trim().toLowerCase();
      const sender = `${(p.bank_name_from || '').trim().toLowerCase()}|${(p.bank_account_name_from || '').trim().toLowerCase()}`;
      if (ref) return `ref:${ref}`;
      if (proof) return `proof:${proof}`;
      return sender !== '|' ? `amt:${p.amount}|${sender}` : `id:${p.id}`;
    };
    for (const p of rows) seen.set(dupKey(p), (seen.get(dupKey(p)) ?? 0) + 1);
    const flagged = rows.map((p) => ({ ...p, duplicate_flag: (seen.get(dupKey(p)) ?? 0) > 1 }));
    return NextResponse.json({ success: true, data: flagged });
  } catch (err) {
    console.error('GET /api/admin/payments failed:', err);
    return NextResponse.json({ success: false, error: 'Gagal mengambil data pembayaran.' }, { status: 500 });
  }
}
