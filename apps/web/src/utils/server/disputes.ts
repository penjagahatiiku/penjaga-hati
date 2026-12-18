"use server";

import { createClient as createServerClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";

/**
 * Buat laporan sengketa dari user/mitra pemilik pesanan.
 * Dipakai ReportProblemButton (halaman detail pesanan user & mitra).
 */
const DISPUTE_ROLES = ["user", "mitra"] as const;

export async function createDisputeAction(orderId: string, reason: string, description?: string) {
  try {
    const supabase = await createServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { success: false, error: "Belum login" };

    const admin = createAdminClient();
    const { data: me } = await admin.from("users").select("role").eq("id", user.id).maybeSingle();
    const role = me?.role;
    if (!role || !(DISPUTE_ROLES as readonly string[]).includes(role)) return { success: false, error: "Role tidak diizinkan" };

    const { data: order } = await admin.from("orders").select("user_id, mitra_id").eq("id", orderId).maybeSingle();
    if (!order) return { success: false, error: "Pesanan tidak ditemukan" };

    let owns = false;
    if (role === "user") owns = order.user_id === user.id;
    else {
      const { data: mitra } = await admin.from("mitras").select("id").eq("user_id", user.id).maybeSingle();
      owns = !!mitra && order.mitra_id === mitra.id;
    }
    if (!owns) return { success: false, error: "Bukan pesanan Anda" };

    const cleanReason = reason.trim();
    if (cleanReason.length < 3 || cleanReason.length > 100) return { success: false, error: "Alasan laporan tidak valid" };

    const { data: existingOpen } = await admin
      .from("order_disputes")
      .select("id")
      .eq("order_id", orderId)
      .eq("status", "open")
      .maybeSingle();
    if (existingOpen) return { success: false, error: "Laporan untuk pesanan ini sudah terbuka dan sedang ditindaklanjuti admin." };

    const { error } = await admin.from("order_disputes").insert({
      order_id: orderId,
      raised_by: user.id,
      raised_by_role: role,
      reason: cleanReason,
      description: description?.trim() ? description.trim() : null,
      status: "open",
    });
    if (error) throw error;

    return { success: true };
  } catch (err) {
    return { success: false, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") || "Gagal membuat laporan" };
  }
}
