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
        orders (
          id,
          order_number,
          patient_name,
          users:user_id (full_name),
          service_packages:package_id (name)
        )
      `)
      .in('status', ['pending', 'submitted', 'verified', 'completed', 'rejected', 'failed'])
      .order('created_at', { ascending: false });

    if (error) throw error;
    return NextResponse.json({ success: true, data: data ?? [] });
  } catch (err) {
    console.error('GET /api/admin/payments failed:', err);
    return NextResponse.json({ success: false, error: 'Gagal mengambil data pembayaran.' }, { status: 500 });
  }
}
