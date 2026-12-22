"use server";

import { createClient as createServerClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";
import { requireAdmin } from "@/utils/auth/admin";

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

/**
 * Daftar dispute untuk halaman admin. Tabel `order_disputes` tidak punya
 * policy client (deny-by-design), jadi pembacaan wajib lewat service_role
 * di sini setelah `requireAdmin`.
 */
export async function getDisputesAction() {
  try {
    const auth = await requireAdmin();
    if ("error" in auth) return { success: false, error: auth.error };

    const admin = createAdminClient();
    const { data, error } = await admin
      .from("order_disputes")
      .select("id, order_id, raised_by_role, reason, description, status, resolution, created_at, orders:order_id (order_number, status)")
      .order("created_at", { ascending: false });
    if (error) throw error;

    return { success: true, data: data ?? [] };
  } catch (err) {
    console.error("getDisputesAction error:", err);
    return { success: false, error: "Gagal memuat laporan sengketa." };
  }
}

/**
 * Putus laporan sengketa oleh admin (ADR-0001).
 * Hanya dispute `open` yang boleh diputus (CAS), catatan resolusi wajib.
 * Keputusan tidak mengubah status order secara diam-diam; refund berjalan
 * lewat jalur `order_cancellations` yang sudah ada bila admin memintanya.
 */
export async function resolveDisputeAction(
  disputeId: string,
  decision: "resolved" | "rejected",
  resolution: string,
) {
  try {
    const auth = await requireAdmin();
    if ("error" in auth) return { success: false, error: auth.error };
    if (decision !== "resolved" && decision !== "rejected") {
      return { success: false, error: "Keputusan tidak valid." };
    }

    const cleanResolution = resolution.trim();
    if (cleanResolution.length < 5 || cleanResolution.length > 1000) {
      return { success: false, error: "Catatan resolusi wajib diisi (5-1000 karakter)." };
    }

    const admin = createAdminClient();
    const { data: rows, error } = await admin
      .from("order_disputes")
      .update({
        status: decision,
        resolution: cleanResolution,
        resolved_by: auth.userId,
        resolved_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", disputeId)
      .eq("status", "open")
      .select("id, order_id");
    if (error) throw error;
    if (!rows?.length) return { success: false, error: "Laporan sudah diputus atau tidak ditemukan." };

    await admin.from("admin_activity_log").insert({
      admin_id: auth.userId,
      action: "resolve_dispute",
      resource_type: "order_dispute",
      resource_id: disputeId,
      new_values: { status: decision, resolution: cleanResolution, order_id: rows[0].order_id },
    });

    return { success: true };
  } catch (err) {
    console.error("resolveDisputeAction error:", err);
    return { success: false, error: "Gagal memutus laporan." };
  }
}
