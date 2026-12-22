"use server";

import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";
import { revalidatePath } from "next/cache";

// checkAndAutoCompleteOrders dipindah ke `@/utils/server/auto-complete`
// (server-only internal; dulu ter-export dari file 'use server' ini).

export async function assignMitraAction(orderId: string, mitraId: string) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return { success: false, error: "Not authenticated" };
    }

    const adminClient = createAdminClient();

    // Verify admin role
    const { data: adminUser } = await adminClient
      .from('users')
      .select('role')
      .eq('id', user.id)
      .single();

    if (adminUser?.role !== 'admin' && adminUser?.role !== 'owner') {
      return { success: false, error: "Unauthorized" };
    }

    // Get old order data for audit
    const { data: oldOrder } = await adminClient
      .from('orders')
      .select('mitra_id, status')
      .eq('id', orderId)
      .single();

    if (!oldOrder) return { success: false, error: "Pesanan tidak ditemukan" };
    const TERMINAL = ['completed', 'cancelled', 'rejected'];
    if (TERMINAL.includes(oldOrder.status) || ['in_progress', 'in_transit', 'arrived', 'service_done'].includes(oldOrder.status)) {
      return { success: false, error: "Pesanan sudah berjalan/selesai dan tidak dapat diubah mitranya." };
    }

    const { data: mitra } = await adminClient
      .from('mitras')
      .select('id, is_verified, is_available')
      .eq('id', mitraId)
      .maybeSingle();
    if (!mitra) return { success: false, error: "Mitra tidak ditemukan." };
    if (!mitra.is_verified || !mitra.is_available) return { success: false, error: "Mitra belum aktif/terverifikasi." };

    // Alur uang: jangan menugaskan mitra sebelum pembayaran diverifikasi.
    const { count: verifiedPayments } = await adminClient
      .from('payments')
      .select('id', { count: 'exact', head: true })
      .eq('order_id', orderId)
      .eq('status', 'verified');
    if (!verifiedPayments) return { success: false, error: "Pembayaran belum diverifikasi, mitra belum dapat ditugaskan." };

    // Update order: assign mitra and set status to 'waiting_mitra'
    const { data: updatedRows, error } = await adminClient
      .from('orders')
      .update({ 
        mitra_id: mitraId, 
        status: 'waiting_mitra'
      })
      .eq('id', orderId)
      .eq('status', oldOrder.status)
      .select('id');
    if (!error && (!updatedRows || updatedRows.length === 0)) {
      return { success: false, error: "Status pesanan berubah. Muat ulang lalu coba lagi." };
    }

    if (error) throw error;

    // Log to audit trail
    await adminClient.from('admin_activity_log').insert({
      admin_id: user.id,
      action: 'assign_mitra',
      resource_type: 'order',
      resource_id: orderId,
      old_values: { mitra_id: oldOrder?.mitra_id, status: oldOrder?.status },
      new_values: { mitra_id: mitraId, status: 'waiting_mitra' }
    });

    // Log to order timeline
    await adminClient.from('order_timeline').insert({
      order_id: orderId,
      event_type: 'mitra_assigned',
      status_before: oldOrder?.status,
      status_after: 'waiting_mitra',
      details: { mitra_id: mitraId },
      triggered_by: 'admin',
      created_by: user.id
    });

    revalidatePath(`/admin/pesanan/${orderId}`);
    revalidatePath('/admin/pesanan');
    revalidatePath('/admin/dashboard');
    return { success: true };
  } catch (err) {
    console.error("Assign Mitra Error:", err);
    return { success: false, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") || "Gagal menetapkan mitra." };
  }
}

export async function updateOrderStatusAction(orderId: string, status: string) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return { success: false, error: "Not authenticated" };
    }

    const adminClient = createAdminClient();

    // Verify admin role
    const { data: adminUser } = await adminClient
      .from('users')
      .select('role')
      .eq('id', user.id)
      .single();

    if (adminUser?.role !== 'admin' && adminUser?.role !== 'owner') {
      return { success: false, error: "Unauthorized" };
    }

    // Get old order data for audit & checks
    const { data: oldOrder } = await adminClient
      .from('orders')
      .select('status, mitra_id, total_amount, start_datetime, package_id')
      .eq('id', orderId)
      .single();

    if (!oldOrder) {
      return { success: false, error: "Pesanan tidak ditemukan" };
    }

    // Enforce logic: Admin can only mark order as completed if it is currently 'service_done'
    if (!['completed', 'cancelled'].includes(status)) {
      return { success: false, error: "Status tidak diizinkan." };
    }
    if (status === 'cancelled' && ['completed', 'cancelled'].includes(oldOrder.status)) {
      return { success: false, error: "Pesanan sudah selesai/dibatalkan." };
    }
    if (status === 'completed' && oldOrder.status !== 'service_done') {
      return { success: false, error: "Pesanan hanya dapat diselesaikan jika mitra sudah menandainya selesai terlebih dahulu." };
    }

    if (status === 'completed') {
      // Penyelesaian wajib lewat RPC: mengubah status + menambah saldo mitra
      // secara atomik (sama seperti cron auto-complete). Update langsung dulu
      // akan membuat RPC menolak karena status sudah 'completed'.
      const { error: rpcError } = await adminClient.rpc('complete_order_transaction', {
        p_order_id: orderId,
      });
      if (rpcError) throw rpcError;
    } else {
      // Cancel: CAS status lama + cek baris. Tanpa ini, cancel konkuren dengan
      // RPC complete bisa menimpa `completed` (saldo sudah kredit, status cancelled).
      const { data: cancelledRows, error } = await adminClient
        .from('orders')
        .update({ status })
        .eq('id', orderId)
        .eq('status', oldOrder.status)
        .select('id');

      if (error) throw error;
      if (!cancelledRows?.length) {
        return { success: false, error: "Status pesanan sudah berubah, coba lagi." };
      }
    }

    // total_orders_completed di-increment atomik di dalam RPC complete_order_transaction.

    // Catat pembatalan + refund pending (proses manual via Midtrans).
    // Rumus final: belum jalan -> persen setting (live 100); sedang jalan
    // (in_progress/service_done) -> prorata jam tersisa dari expected completion.
    if (status === 'cancelled') {
      const { data: setting } = await adminClient
        .from('system_settings')
        .select('setting_value')
        .eq('setting_key', 'cancellation_refund_percentage')
        .maybeSingle();
      const pct = Math.min(100, Math.max(0, Number(setting?.setting_value ?? 100) || 0));
      const totalAmount = Number(oldOrder.total_amount ?? 0);
      let refundAmount = Math.round(totalAmount * (pct / 100) * 100) / 100;
      if (['in_progress', 'service_done'].includes(oldOrder.status)) {
        const { data: fullOrder } = await adminClient
          .from('orders')
          .select('created_at, expected_completion_time')
          .eq('id', orderId)
          .single();
        const startMs = fullOrder?.created_at ? new Date(fullOrder.created_at).getTime() : NaN;
        const endMs = fullOrder?.expected_completion_time ? new Date(fullOrder.expected_completion_time).getTime() : NaN;
        if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs > startMs) {
          const remainingRatio = Math.min(1, Math.max(0, (endMs - Date.now()) / (endMs - startMs)));
          const prorata = Math.round(totalAmount * remainingRatio * 100) / 100;
          refundAmount = Math.min(refundAmount, prorata);
        }
      }
      // Kompensasi jam pertama (ADR-0001): batal <24 jam sebelum jadwal
      // mulai dikurangi harga 1 jam paket, tidak boleh di bawah 0.
      const startMs = oldOrder.start_datetime ? new Date(oldOrder.start_datetime).getTime() : NaN;
      if (Number.isFinite(startMs) && startMs - Date.now() < 24 * 60 * 60 * 1000 && oldOrder.package_id) {
        const { data: pkg } = await adminClient
          .from('service_packages')
          .select('price_per_unit')
          .eq('id', oldOrder.package_id)
          .maybeSingle();
        const firstHour = Number(pkg?.price_per_unit ?? 0);
        if (firstHour > 0) refundAmount = Math.max(0, refundAmount - firstHour);
      }
      await adminClient.from('order_cancellations').upsert({
        order_id: orderId,
        cancelled_by: 'admin',
        reason: `Dibatalkan admin (status sebelumnya: ${oldOrder.status})`,
        refund_status: 'pending',
        refund_amount: refundAmount,
        cancelled_at: new Date().toISOString(),
      }, { onConflict: 'order_id' });
    }

    // Log to audit trail
    await adminClient.from('admin_activity_log').insert({
      admin_id: user.id,
      action: 'update_order_status',
      resource_type: 'order',
      resource_id: orderId,
      old_values: { status: oldOrder?.status },
      new_values: { status }
    });

    // Log to order timeline
    await adminClient.from('order_timeline').insert({
      order_id: orderId,
      event_type: status === 'completed' ? 'completed' : 'admin_status_change',
      status_before: oldOrder?.status,
      status_after: status,
      details: status === 'completed' ? { confirmation_by: 'admin' } : null,
      triggered_by: 'admin',
      created_by: user.id
    });

    revalidatePath(`/admin/pesanan/${orderId}`);
    revalidatePath('/admin/pesanan');
    revalidatePath('/admin/dashboard');
    return { success: true };
  } catch (err) {
    console.error("Update Order Status Error:", err);
    return { success: false, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") || "Gagal memperbarui status pesanan." };
  }
}

export async function fetchAdminOrdersAction(limit: number = 50, offset: number = 0) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return { success: false, error: "Not authenticated" };
    }

    const adminClient = createAdminClient();

    // Verify admin role
    const { data: adminUser } = await adminClient
      .from('users')
      .select('role')
      .eq('id', user.id)
      .single();

    if (adminUser?.role !== 'admin' && adminUser?.role !== 'owner') {
      return { success: false, error: "Unauthorized" };
    }

    const safeLimit = Math.min(Math.max(limit, 1), 200)
    const safeOffset = Math.max(offset, 0)

    const { data, count, error } = await adminClient
      .from('orders')
      .select(`
        id,
        order_number,
        patient_name,
        patient_age,
        patient_condition,
        status,
        created_at,
        total_amount,
        users:user_id (full_name, phone),
        mitras:mitra_id (id, user_id, users!mitras_user_id_fkey(full_name)),
        hospitals:hospital_id (name),
        payments (id, status, method, amount, proof_of_transfer_url, created_at)
      `, { count: 'exact' })
      .order('created_at', { ascending: false })
      .range(safeOffset, safeOffset + safeLimit - 1);

    if (error) throw error;

    return { success: true, data, total: count ?? 0, limit: safeLimit, offset: safeOffset };
  } catch (err) {
    console.error("Fetch Admin Orders Error:", err);
    return { success: false, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") || "Gagal mengambil data pesanan." };
  }
}

export async function fetchAdminOrderDetailAction(orderId: string) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return { success: false, error: "Not authenticated" };
    }

    const adminClient = createAdminClient();

    // Verify admin role
    const { data: adminUser } = await adminClient
      .from('users')
      .select('role')
      .eq('id', user.id)
      .single();

    if (adminUser?.role !== 'admin' && adminUser?.role !== 'owner') {
      return { success: false, error: "Unauthorized" };
    }

    const { data, error } = await adminClient
      .from('orders')
      .select(`
        id,
        order_number,
        patient_name,
        patient_age,
        patient_condition,
        status,
        created_at,
        user_id,
        mitra_id,
        total_amount,
        mitra_earnings,
        users:user_id (full_name, phone, email),
        mitras:mitra_id (id, user_id, users!mitras_user_id_fkey(full_name, phone)),
        hospitals:hospital_id (name, address),
        service_packages:package_id (name, description, duration_hours, base_price),
        payments (id, status, amount, proof_of_transfer_url, verified_by:verified_by_admin_id, created_at, bank_name_from, bank_account_name_from, reference_number)
      `)
      .eq('id', orderId)
      .single();

    if (error) throw error;

    return { success: true, data };
  } catch (err) {
    console.error("Fetch Admin Order Detail Error:", err);
    return { success: false, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") || "Gagal mengambil detail pesanan." };
  }
}

export async function fetchAvailableMitrasAction() {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return { success: false, error: "Not authenticated" };
    }

    const adminClient = createAdminClient();

    // Verify admin role
    const { data: adminUser } = await adminClient
      .from('users')
      .select('role')
      .eq('id', user.id)
      .single();

    if (adminUser?.role !== 'admin' && adminUser?.role !== 'owner') {
      return { success: false, error: "Unauthorized" };
    }

    const { data, error } = await adminClient
      .from('mitras')
      .select('id, user_id, users!mitras_user_id_fkey(full_name, phone)')
      .eq('is_verified', true)
      .eq('is_available', true);

    if (error) throw error;

    return { success: true, data: data };
  } catch (err) {
    console.error("Fetch Available Mitras Error:", err);
    return { success: false, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") || "Gagal mengambil data mitra." };
  }
}

export async function getAdminSidebarStatsAction() {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return { success: false, error: "Not authenticated" };
    }

    const adminClient = createAdminClient();

    // Verify admin role
    const { data: adminUser } = await adminClient
      .from('users')
      .select('role')
      .eq('id', user.id)
      .single();

    if (adminUser?.role !== 'admin' && adminUser?.role !== 'owner') {
      return { success: false, error: "Unauthorized" };
    }

    // Fetch only unviewed pending/waiting orders
    const { count: pendingOrdersCount, error: err1 } = await adminClient
      .from('orders')
      .select('*', { count: 'exact', head: true })
      .eq('admin_viewed', false)
      .in('status', ['pending_payment', 'waiting_mitra']);

    if (err1) throw err1;

    // Fetch payments that need verification AND have uploaded transfer proof.
    // Samakan definisi dengan halaman verifikasi: pending + submitted.
    const { count: pendingPaymentsCount, error: err2 } = await adminClient
      .from('payments')
      .select('*', { count: 'exact', head: true })
      .in('status', ['pending', 'submitted'])
      .not('proof_of_transfer_url', 'is', null);

    if (err2) throw err2;

    const { count: pendingMitraCount, error: err3 } = await adminClient
      .from('mitras')
      .select('*', { count: 'exact', head: true })
      .eq('is_verified', false);

    if (err3) throw err3;

    const { count: pendingWithdrawalsCount, error: err4 } = await adminClient
      .from('mitra_withdrawals')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'pending');

    if (err4) throw err4;

    return {
      success: true,
      data: {
        pendingOrders: pendingOrdersCount || 0,
        pendingPayments: pendingPaymentsCount || 0,
        pendingMitra: pendingMitraCount || 0,
        pendingWithdrawals: pendingWithdrawalsCount || 0
      }
    };
  } catch (err) {
    console.error("Get Admin Sidebar Stats Error:", err);
    return { success: false, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") || "Gagal mengambil statistik sidebar." };
  }
}

export async function getAdminDashboardDataAction() {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return { success: false, error: "Not authenticated" };
    }

    const adminClient = createAdminClient();

    // Verify admin role
    const { data: adminUser } = await adminClient
      .from('users')
      .select('role')
      .eq('id', user.id)
      .single();

    if (adminUser?.role !== 'admin' && adminUser?.role !== 'owner') {
      return { success: false, error: "Unauthorized" };
    }

    // Statistik via satu RPC agregasi (dulu: 4 query sekuensial + semua baris
    // payments verified ditarik untuk dijumlah di JS). Recent orders paralel.
    // ponytail: fallback query lama dipertahankan satu rilis bila RPC belum
    // terapan di environment tertentu; hapus setelah semua env punya RPC.
    const [statsRes, recentRes] = await Promise.all([
      adminClient.rpc('get_admin_dashboard_stats'),
      adminClient
        .from('orders')
        .select(`
          id,
          status,
          patient_name,
          created_at,
          actual_completion_time,
          users:user_id (full_name, email)
        `)
        .order('created_at', { ascending: false })
        .limit(5),
    ]);

    if (recentRes.error) throw recentRes.error;

    let stats: {
      totalRevenue: number; newOrders: number; activeMitras: number; pendingVerification: number;
    };

    const rpcStats = statsRes.data as {
      totalRevenue?: number; newOrders?: number; activeMitras?: number; pendingVerification?: number;
    } | null;

    if (!statsRes.error && rpcStats) {
      stats = {
        totalRevenue: Number(rpcStats.totalRevenue ?? 0),
        newOrders: Number(rpcStats.newOrders ?? 0),
        activeMitras: Number(rpcStats.activeMitras ?? 0),
        pendingVerification: Number(rpcStats.pendingVerification ?? 0),
      };
    } else {
      // Fallback: hitung paralel (bukan sekuensial seperti dulu).
      const [payRes, ordRes, mitraRes, pendRes] = await Promise.all([
        adminClient.from('payments').select('amount').eq('status', 'verified'),
        adminClient.from('orders').select('id', { count: 'exact', head: true }).in('status', ['pending_payment', 'waiting_mitra']),
        adminClient.from('users').select('id', { count: 'exact', head: true }).eq('role', 'mitra'),
        adminClient.from('payments').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
      ]);
      if (payRes.error) throw payRes.error;
      if (ordRes.error) throw ordRes.error;
      if (mitraRes.error) throw mitraRes.error;
      if (pendRes.error) throw pendRes.error;
      stats = {
        totalRevenue: payRes.data?.reduce((sum, p) => sum + Number(p.amount), 0) || 0,
        newOrders: ordRes.count || 0,
        activeMitras: mitraRes.count || 0,
        pendingVerification: pendRes.count || 0,
      };
    }

    return {
      success: true,
      data: {
        stats,
        recentOrders: recentRes.data || []
      }
    };
  } catch (err) {
    console.error("Get Admin Dashboard Data Error:", err);
    return { success: false, error: "Gagal mengambil data dashboard." };
  }
}

export async function markOrderAsViewedAction(orderId: string) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return { success: false, error: "Not authenticated" };
    }

    const adminClient = createAdminClient();

    // Verify admin/owner role
    const { data: adminUser } = await adminClient
      .from('users')
      .select('role')
      .eq('id', user.id)
      .single();

    if (adminUser?.role !== 'admin' && adminUser?.role !== 'owner') {
      return { success: false, error: "Unauthorized" };
    }

    const { data: viewedRows, error } = await adminClient
      .from('orders')
      .update({ admin_viewed: true })
      .eq('id', orderId)
      .select('id');

    if (error) throw error;
    if (!viewedRows?.length) {
      return { success: false, error: "Pesanan tidak ditemukan." };
    }

    return { success: true };
  } catch (err) {
    console.error("Mark Order As Viewed Error:", err);
    return { success: false, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") || "Gagal menandai pesanan dibaca." };
  }
}

