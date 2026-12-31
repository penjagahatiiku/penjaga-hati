"use server";

import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";

export async function getMitraHistoryAction() {
  try {
    const supabase = await createClient();
    
    // 1. Dapatkan user session
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return { success: false, error: "Silakan login kembali." };
    }

    const adminClient = createAdminClient();

    // 2. Ambil data mitra berdasarkan user_id
    const { data: mitra, error: mitraErr } = await adminClient
      .from('mitras')
      .select('id')
      .eq('user_id', user.id)
      .single();

    if (mitraErr || !mitra) {
      return { success: false, error: "Profil mitra tidak ditemukan." };
    }

    // 3. Ambil completed orders untuk mitra ini
    const { data: orders, error: ordersError } = await adminClient
      .from('orders')
      .select(`
        id,
        patient_name,
        patient_age,
        created_at,
        status,
        order_number,
        mitra_earnings,
        hospitals:hospital_id (name),
        service_packages:package_id (name, duration_hours),
        reviews (rating, comment, reviewer_role)
      `)
      .eq('mitra_id', mitra.id)
      .eq('status', 'completed')
      .order('created_at', { ascending: false });

    if (ordersError) throw ordersError;

    // 4. Ambil all reviews untuk mitra ini (untuk kalkulasi rating)
    const { data: reviews, error: reviewsError } = await adminClient
      .from('reviews')
      .select('rating')
      .eq('mitra_id', mitra.id)
      .eq('reviewer_role', 'user');

    if (reviewsError) throw reviewsError;

    // Segmen selesai milik mitra ini: total jam dan hak per pesanan
    // dari segmen, bukan tebakan paket (PR-30).
    const orderIds = (orders ?? []).map((order) => order.id);
    const { data: segments } = orderIds.length
      ? await adminClient
          .from('order_segments')
          .select('order_id, segment_index, status, starts_at, ends_at, mitra_earning, customer_price_share')
          .eq('mitra_id', mitra.id)
          .in('order_id', orderIds)
          .order('segment_index', { ascending: true })
      : { data: [] };
    const withSegments = (orders ?? []).map((order) => ({
      ...order,
      segments: (segments ?? []).filter((seg) => seg.order_id === order.id),
    }));

    return { 
      success: true, 
      orders: withSegments, 
      reviews: reviews || [] 
    };
  } catch (err) {
    console.error("Fetch Mitra History Action Error:", err);
    return { success: false, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") || "Gagal mengambil riwayat pendampingan." };
  }
}

