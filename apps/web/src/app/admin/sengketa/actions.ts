"use server";

import { createClient as createServerClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/utils/auth/admin";

const ROLES = ["user", "mitra"] as const;

export async function createDisputeAction(orderId: string, reason: string, description?: string) {
  try {
    const supabase = await createServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { success: false, error: "Belum login" };

    const admin = createAdminClient();
    const { data: me } = await admin.from("users").select("role").eq("id", user.id).maybeSingle();
    const role = me?.role;
    if (!role || !(ROLES as readonly string[]).includes(role)) return { success: false, error: "Role tidak diizinkan" };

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

    revalidatePath("/admin/sengketa");
    return { success: true };
  } catch (err) {
    return { success: false, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") || "Gagal membuat laporan" };
  }
}

export async function resolveDisputeAction(disputeId: string, outcome: "resolved" | "rejected", resolution: string) {
  try {
    const auth = await requireAdmin();
    if ("error" in auth) return { success: false, error: auth.error };
    if (outcome !== "resolved" && outcome !== "rejected") return { success: false, error: "Keputusan tidak valid" };
    const clean = resolution.trim();
    if (clean.length < 5) return { success: false, error: "Catatan penyelesaian minimal 5 karakter" };

    const admin = createAdminClient();
    const { data: updatedRows, error } = await admin
      .from("order_disputes")
      .update({ status: outcome, resolution: clean, resolved_by: auth.userId, resolved_at: new Date().toISOString(), updated_at: new Date().toISOString() })
      .eq("id", disputeId)
      .eq("status", "open")
      .select("id");
    if (error) throw error;
    if (!updatedRows || updatedRows.length === 0) return { success: false, error: "Sengketa tidak ditemukan atau sudah diproses." };

    revalidatePath("/admin/sengketa");
    return { success: true };
  } catch (err) {
    return { success: false, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") || "Gagal menyelesaikan sengketa" };
  }
}

export async function getDisputesAction() {
  try {
    const auth = await requireAdmin();
    if ("error" in auth) return { success: false, error: auth.error, data: [] };

    const admin = createAdminClient();
    const { data, error } = await admin
      .from("order_disputes")
      .select("*, orders(order_no, status, total_amount)")
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw error;
    return { success: true, data: data ?? [] };
  } catch (err) {
    return { success: false, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") || "Gagal memuat sengketa", data: [] };
  }
}

