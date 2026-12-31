import { NextResponse } from 'next/server';
import { createAdminClient } from '@/utils/supabase/admin';
import { createClient } from '@/utils/supabase/server';
import { paymentProofPath } from '@/utils/payments/proof';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STAFF_ROLES = ['admin', 'owner', 'keuangan'];

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!UUID_PATTERN.test(id)) return new Response('ID pembayaran tidak valid', { status: 400 });

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return new Response('Unauthorized', { status: 401 });

  const adminClient = createAdminClient();
  const { data: profile } = await adminClient
    .from('users')
    .select('role')
    .eq('id', user.id)
    .single();

  const { data: payment } = await adminClient
    .from('payments')
    .select('id, order_id, proof_of_transfer_url')
    .eq('id', id)
    .single();

  if (!payment?.order_id) return new Response('Pembayaran tidak ditemukan', { status: 404 });

  const { data: order } = await adminClient
    .from('orders')
    .select('user_id')
    .eq('id', payment.order_id)
    .single();

  const isStaff = STAFF_ROLES.includes(profile?.role ?? '');
  if (!order || (!isStaff && order.user_id !== user.id)) {
    return new Response('Forbidden', { status: 403 });
  }

  const supabaseHost = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).hostname;
  const objectPath = paymentProofPath(payment.proof_of_transfer_url, supabaseHost);
  if (!objectPath) return new Response('Bukti transfer tidak ditemukan', { status: 404 });

  const { data: signed, error } = await adminClient.storage
    .from('payment_proofs')
    .createSignedUrl(objectPath, 60);

  if (error || !signed?.signedUrl) {
    return new Response('Bukti transfer tidak dapat dibuka', { status: 502 });
  }

  const response = NextResponse.redirect(signed.signedUrl);
  // Signed URL hanya hidup 60 detik: redirect tidak boleh di-cache,
  // kalau tidak refresh sesudah semenit membuka URL kedaluwarsa.
  // Setiap muat membuat signed URL segar.
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
}
