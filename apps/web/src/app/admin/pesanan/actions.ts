"use server";

import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";
import { revalidatePath } from "next/cache";
import { computeCancellationRefund } from "@/utils/server/refund";
import { hasSegmentConflict } from "@/utils/server/segmentConflict";
import { parseOfferTimeoutMinutes, offerExpiresAt, OFFER_TIMEOUT_SETTING_KEY } from "@/utils/server/offer";
import { requireAdmin } from "@/utils/auth/admin";
import { runSegmentDispatch, runExhaustedEscalation } from "@/utils/server/segmentDispatch";
import { EXHAUSTED_REASON_LABEL } from "@/utils/server/escalation";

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
    // Bentrok segmen ditolak server (PR-15). Admin mengambil alih hanya
    // segmen yang belum diterima mitra (menunggu/ditawarkan, termasuk
    // exhausted PR-17); segmen diterima/berjalan tidak ditimpa.
    const { data: targetSegments } = await adminClient.from('order_segments')
      .select('id, starts_at, ends_at, dispatch_exhausted_at').eq('order_id', orderId)
      .in('status', ['menunggu_mitra', 'ditawarkan']);
    if (targetSegments?.length) {
      const { data: mitraSegments } = await adminClient.from('order_segments')
        .select('starts_at, ends_at').eq('mitra_id', mitraId).neq('order_id', orderId)
        .in('status', ['ditawarkan','diterima','berangkat','tiba','berlangsung','serah_terima']);
      if (hasSegmentConflict(targetSegments, mitraSegments ?? []))
        return { success: false, error: "Mitra bentrok jadwal segmen dengan pesanan lain." };
    }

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

    const takeoverExhausted = (targetSegments ?? []).filter((seg) => seg.dispatch_exhausted_at);
    // Tawaran manual admin kedaluwarsa dengan batas yang sama seperti
    // dispatch otomatis (order_acceptance_timeout_minutes, PR-18).
    const { data: timeoutSetting } = await adminClient
      .from('system_settings').select('setting_value')
      .eq('setting_key', OFFER_TIMEOUT_SETTING_KEY).maybeSingle();
    const offerTimeoutMinutes = parseOfferTimeoutMinutes(timeoutSetting?.setting_value);
    const offeredAt = new Date();
    if (targetSegments?.length) {
      await adminClient.from('order_segments')
        .update({ mitra_id: mitraId, assignment_source: 'admin', status: 'ditawarkan',
          offered_at: offeredAt.toISOString(),
          offer_expires_at: offerExpiresAt(offeredAt, offerTimeoutMinutes).toISOString(),
          updated_at: offeredAt.toISOString(),
          dispatch_exhausted_at: null, dispatch_next_retry_at: null,
          dispatch_last_reason: null, dispatch_notified_at: null,
          dispatch_escalation_level: 0, dispatch_last_escalated_at: null })
        .eq('order_id', orderId).in('status', ['menunggu_mitra', 'ditawarkan']);
    }
    // Tawaran manual juga dikirim push dan WA; kegagalan tercatat (PR-18).
    const { data: mitraContact } = await adminClient
      .from('mitras')
      .select('user_id, users!mitras_user_id_fkey(full_name, phone)')
      .eq('id', mitraId).maybeSingle();
    const mitraUser = Array.isArray(mitraContact?.users) ? mitraContact.users[0] : mitraContact?.users;
    let pushQueued = false;
    if (mitraContact?.user_id) {
      const { error: pushErr } = await adminClient.from('push_outbox').insert({
        user_id: mitraContact.user_id,
        title: 'Pesanan baru ditawarkan ke Anda',
        body: `Admin menawarkan pesanan ke Anda. Terima atau tolak dalam ${offerTimeoutMinutes} menit; menolak tidak dikenai strike.`,
        data: { order_id: orderId, recipient: 'mitra', source: 'manual_admin' },
      });
      pushQueued = !pushErr;
    }
    let waSent = false;
    let waError: string | null = mitraUser?.phone ? null : 'nomor WA mitra tidak ada';
    if (mitraUser?.phone) {
      const { sendWhatsAppNotification } = await import('@/utils/whatsapp');
      const waResult = await sendWhatsAppNotification(
        mitraUser.phone,
        `*Penjaga Hati*\nAdmin menawarkan pesanan ke Anda. Buka aplikasi untuk menerima atau menolak dalam ${offerTimeoutMinutes} menit. Menolak tawaran tidak dikenai strike.`,
      );
      waSent = waResult.success;
      waError = waResult.success ? null : (waResult.error ?? 'WA gagal terkirim');
    }
    await adminClient.from('order_timeline').insert({
      order_id: orderId,
      event_type: 'mitra_assigned',
      status_before: oldOrder?.status,
      status_after: 'waiting_mitra',
      details: { mitra_id: mitraId, assignment_source: 'manual_admin', assigned_by: user.id, assigned_at: new Date().toISOString(),
        segment_ids: (targetSegments ?? []).map((seg) => seg.id),
        segment_status: 'ditawarkan',
        offer_expires_at: offerExpiresAt(offeredAt, offerTimeoutMinutes).toISOString(),
        push_queued: pushQueued, wa_sent: waSent, wa_error: waError,
        takeover_exhausted_segment_ids: takeoverExhausted.map((seg) => seg.id),
        note: takeoverExhausted.length
          ? 'Admin mengambil alih segmen yang pencarian otomatisnya habis dan menugaskan mitra manual.'
          : 'Admin menugaskan mitra manual.' },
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

    // Catat pembatalan + refund pending (proses manual via transfer bank).
    // Rumus satu sumber di utils/server/refund.ts (basis terverifikasi,
    // prorata bila jalan, kompensasi jam pertama bila <24 jam belum jalan).
    if (status === 'cancelled') {
      const refundAmount = await computeCancellationRefund(adminClient, { ...oldOrder, id: orderId });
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
        mitras:mitra_id (id, user_id, latitude, longitude, location_accuracy_meters, location_updated_at, users!mitras_user_id_fkey(full_name, phone)),
        hospitals:hospital_id (name, address, latitude, longitude),
        service_packages:package_id (name, description, duration_hours, base_price),
        payments (id, status, amount, proof_of_transfer_url, verified_by:verified_by_admin_id, created_at, bank_name_from, bank_account_name_from, reference_number)
      `)
      .eq('id', orderId)
      .single();

    if (error) throw error;

    // Status perjalanan per segmen dari timeline segmen (PR-19).
    const [{ data: segments }, { data: timeline }, { data: cancellation }] = await Promise.all([
      adminClient.from('order_segments')
        .select('id, segment_index, status, mitra_id, starts_at, ends_at, assignment_source, mitra_earning, dispatch_attempts, dispatch_exhausted_at, dispatch_last_reason, mitras:mitra_id (users!mitras_user_id_fkey (full_name))')
        .eq('order_id', orderId).order('segment_index', { ascending: true }),
      adminClient.from('order_timeline')
        .select('event_type, created_at, details')
        .eq('order_id', orderId).order('created_at', { ascending: true }),
      adminClient.from('order_cancellations')
        .select('refund_status, refund_amount, refund_proof_path, cancelled_at, reason')
        .eq('order_id', orderId)
        .order('cancelled_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

    return { success: true, data: { ...data, segments: segments ?? [], timeline: timeline ?? [], cancellation: cancellation ?? null } };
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

    // Antrean exhausted (PR-17): badge segmen belum ada mitra.
    const { count: exhaustedSegmentsCount, error: err5 } = await adminClient
      .from('order_segments')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'menunggu_mitra')
      .is('mitra_id', null)
      .not('dispatch_exhausted_at', 'is', null);
    if (err5) throw err5;

    return {
      success: true,
      data: {
        pendingOrders: pendingOrdersCount || 0,
        pendingPayments: pendingPaymentsCount || 0,
        pendingMitra: pendingMitraCount || 0,
        pendingWithdrawals: pendingWithdrawalsCount || 0,
        exhaustedSegments: exhaustedSegmentsCount || 0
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

    const { data: acSetting } = await adminClient
      .from('system_settings')
      .select('setting_value')
      .eq('setting_key', 'auto_complete_after_hours')
      .maybeSingle();
    const autoCompleteAfterHours = Math.max(1, parseInt(acSetting?.setting_value ?? '5', 10) || 5);

    // Antrean exhausted (PR-17) tampil pertama di dashboard admin.
    const { count: exhaustedSegments } = await adminClient
      .from('order_segments')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'menunggu_mitra')
      .is('mitra_id', null)
      .not('dispatch_exhausted_at', 'is', null);

    return {
      success: true,
      data: {
        stats,
        recentOrders: recentRes.data || [],
        autoCompleteAfterHours,
        exhaustedSegments: exhaustedSegments || 0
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


/** PR-12: admin/owner menandai refund processed dengan bukti transfer. */
export async function markRefundProcessedAction(orderId: string, proofPath: string) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { success: false, error: "Not authenticated" };
    const adminClient = createAdminClient();
    const { data: adminUser } = await adminClient.from('users').select('role').eq('id', user.id).single();
    if (adminUser?.role !== 'admin' && adminUser?.role !== 'owner') return { success: false, error: "Unauthorized" };
    if (!proofPath?.trim()) return { success: false, error: "Bukti transfer refund wajib diisi." };
    const { data, error } = await adminClient.rpc('process_refund_transaction', {
      p_order_id: orderId, p_actor_id: user.id, p_proof_path: proofPath.trim(),
    });
    if (error) return { success: false, error: error.message };
    revalidatePath('/admin/pesanan'); revalidatePath('/owner/keuangan');
    return { success: true, data };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Gagal memproses refund." };
  }
}

/**
 * Coba dispatch lagi untuk segmen exhausted (mis. sesudah koordinat RS
 * diisi). Admin/owner/keuangan. State exhausted/retry/alasan lama
 * direset dulu agar alasan basi tidak tampil, lalu dispatch immediate
 * order terkait; hasil segar per segmen dikembalikan ke UI.
 */
export async function retryDispatchAction(orderId: string, segmentId?: string) {
  try {
    const auth = await requireAdmin('keuangan');
    if ('error' in auth) return { success: false, error: auth.error };
    const adminClient = createAdminClient();

    const { data: order } = await adminClient
      .from('orders').select('id, status').eq('id', orderId).maybeSingle();
    if (!order) return { success: false, error: 'Pesanan tidak ditemukan.' };
    if (['cancelled', 'completed', 'rejected'].includes(order.status)) {
      return { success: false, error: 'Pesanan sudah selesai/dibatalkan.' };
    }
    const { count: verifiedPayments } = await adminClient
      .from('payments').select('id', { count: 'exact', head: true })
      .eq('order_id', orderId).eq('status', 'verified');
    if (!verifiedPayments) {
      return { success: false, error: 'Pembayaran belum terverifikasi, dispatch belum dapat dicoba.' };
    }

    let resetQuery = adminClient.from('order_segments')
      .update({
        dispatch_exhausted_at: null,
        dispatch_next_retry_at: null,
        dispatch_last_reason: null,
        dispatch_notified_at: null,
        dispatch_escalation_level: 0,
        dispatch_last_escalated_at: null,
        updated_at: new Date().toISOString(),
      })
      .eq('order_id', orderId)
      .eq('status', 'menunggu_mitra')
      .is('mitra_id', null)
      .not('dispatch_exhausted_at', 'is', null);
    if (segmentId) resetQuery = resetQuery.eq('id', segmentId);
    const { data: resetRows, error: resetError } = await resetQuery.select('id, segment_index');
    if (resetError) throw resetError;
    if (!resetRows?.length) {
      return { success: false, error: 'Tidak ada segmen exhausted yang dapat dicoba lagi.' };
    }

    await adminClient.from('order_timeline').insert({
      order_id: orderId,
      event_type: 'dispatch_retry',
      status_before: order.status,
      status_after: order.status,
      details: {
        segment_ids: resetRows.map((s) => s.id),
        note: 'Admin mencoba dispatch lagi sesudah segmen exhausted.',
      },
      triggered_by: 'admin',
      created_by: auth.userId,
    });

    await runSegmentDispatch(adminClient, { orderId, immediate: true });
    await runExhaustedEscalation(adminClient);

    const { data: fresh } = await adminClient.from('order_segments')
      .select('id, segment_index, status, mitra_id, dispatch_attempts, dispatch_exhausted_at, dispatch_last_reason')
      .eq('order_id', orderId)
      .order('segment_index', { ascending: true });
    const segments = (fresh ?? []).map((seg) => ({
      ...seg,
      reasonLabel: seg.dispatch_exhausted_at
        ? (EXHAUSTED_REASON_LABEL[seg.dispatch_last_reason ?? ''] ??
          'Pencarian otomatis tidak menemukan kandidat')
        : null,
    }));
    const offered = segments.filter((s) => s.status === 'ditawarkan').length;
    const exhausted = segments.filter((s) => s.dispatch_exhausted_at).length;

    revalidatePath('/admin/pesanan');
    revalidatePath(`/admin/pesanan/${orderId}`);
    revalidatePath('/admin/dashboard');
    return {
      success: true,
      data: { segments, offered, exhausted },
      message: offered > 0
        ? `Dispatch dicoba lagi: ${offered} segmen ditawarkan ke mitra.`
        : `Dispatch dicoba lagi, belum ada kandidat layak. ${exhausted} segmen kembali ke antrean admin dengan alasan terbaru.`,
    };
  } catch (err) {
    console.error('Retry Dispatch Error:', err);
    return { success: false, error: 'Dispatch gagal dicoba lagi. Muat ulang lalu coba lagi.' };
  }
}
