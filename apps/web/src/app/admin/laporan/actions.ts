"use server";

import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";

export async function getLaporanStatsAction(period: '7days' | 'this_month' | 'last_month' = '7days') {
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

    if (!['admin', 'owner', 'keuangan'].includes(adminUser?.role)) {
      return { success: false, error: "Unauthorized" };
    }

    // In a real large-scale app, we would use an RPC call or view to calculate this.
    // However, since we might not be able to create an RPC via Supabase CLI right now,
    // we'll do the counting on the server side which is still better than sending
    // all rows to the client browser.
    
    // Fetch total orders and statuses
    const { data: orders, error: ordersError } = await adminClient
      .from("orders")
      .select("status, created_at, total_amount");

    if (ordersError) throw ordersError;

    // Fetch verified payments for total revenue
    const { data: payments, error: paymentsError } = await adminClient
      .from("payments")
      .select("amount, created_at, verified_at")
      .eq("status", "verified");

    if (paymentsError) throw paymentsError;

    // Generate date range based on period (tanggal lokal, bukan UTC)
    const chartData = [];
    const today = new Date();
    let startDate: Date;
    let daysToGenerate: number;

    if (period === '7days') {
      daysToGenerate = 7;
      startDate = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6);
    } else if (period === 'this_month') {
      startDate = new Date(today.getFullYear(), today.getMonth(), 1);
      daysToGenerate = today.getDate(); // Up to today
    } else if (period === 'last_month') {
      startDate = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const lastDayOfLastMonth = new Date(today.getFullYear(), today.getMonth(), 0);
      daysToGenerate = lastDayOfLastMonth.getDate();
    } else {
      daysToGenerate = 7;
      startDate = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6);
    }

    // Kunci hari dalam waktu lokal (WIB dsb), bukan UTC.
    const dayKey = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const localDayKey = (iso: string | null) => (iso ? dayKey(new Date(iso)) : null);

    // Create chart data array
    for (let i = 0; i < daysToGenerate; i++) {
      const d = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + i);
      const key = dayKey(d);

      const dayOrders = orders.filter(o => localDayKey(o.created_at) === key);
      const dayPayments = payments.filter(p => localDayKey(p.created_at) === key);

      const dayRevenue = dayPayments.reduce((sum, p) => sum + Number(p.amount), 0);

      // Formatting date label based on period
      let label = d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
      if (period === 'this_month' || period === 'last_month') {
         label = d.getDate().toString(); // Just numbers for monthly to save space
      }

      chartData.push({
        date: label,
        pesanan: dayOrders.length,
        pendapatan: dayRevenue,
      });
    }

    // Filter overall stats by period as well
    const endOfPeriod = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + daysToGenerate);

    const isWithinPeriod = (dateStr: string) => {
       const d = new Date(dateStr);
       return d >= startDate && d < endOfPeriod;
    };

    const filteredOrders = orders.filter(o => o.created_at && isWithinPeriod(o.created_at));
    const filteredPayments = payments.filter(p => p.created_at && isWithinPeriod(p.created_at));

    const [{ data: cancellations }, { count: activeMitraCount }] = await Promise.all([
      adminClient.from("order_cancellations")
        .select("refund_amount, refund_status, cancelled_at")
        .eq("refund_status", "processed"),
      adminClient.from("mitras")
        .select("id", { count: "exact", head: true })
        .eq("is_verified", true).eq("is_available", true),
    ]);
    const refundTotal = (cancellations ?? [])
      .filter((c) => c.cancelled_at && isWithinPeriod(c.cancelled_at))
      .reduce((sum, c) => sum + Number(c.refund_amount ?? 0), 0);
    const ordersByStatus: Record<string, number> = {};
    for (const o of filteredOrders) ordersByStatus[o.status] = (ordersByStatus[o.status] ?? 0) + 1;
    const verifyDurations = filteredPayments
      .filter((pay) => pay.verified_at && pay.created_at)
      .map((pay) => (new Date(pay.verified_at as string).getTime() - new Date(pay.created_at as string).getTime()) / 60000)
      .filter((m) => m >= 0);
    const avgVerifyMinutes = verifyDurations.length
      ? Math.round(verifyDurations.reduce((a, b) => a + b, 0) / verifyDurations.length)
      : null;

    const totalOrders = filteredOrders.length;
    const completedOrders = filteredOrders.filter(o => o.status === "completed").length;
    const cancelledOrders = filteredOrders.filter(o => o.status === "cancelled").length;
    const totalRevenue = filteredPayments.reduce((sum, p) => sum + Number(p.amount), 0);

    return {
      success: true,
      data: {
        stats: {
          totalOrders,
          completedOrders,
          cancelledOrders,
          totalRevenue,
          refundTotal,
          activeMitraCount: activeMitraCount ?? 0,
          ordersByStatus,
          avgVerifyMinutes,
        },
        chartData
      }
    };
  } catch (error) {
    console.error("Failed to fetch laporan stats:", error);
    return { success: false, error: (error instanceof Error ? error.message : "Terjadi kesalahan.") };
  }
}


