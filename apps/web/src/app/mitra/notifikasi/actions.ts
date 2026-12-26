"use server";

import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";
import { revalidatePath } from "next/cache";

async function assertMitra() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Belum login" } as const;
  const admin = createAdminClient();
  const { data: mitra } = await admin.from("mitras").select("id").eq("user_id", user.id).maybeSingle();
  if (!mitra) return { error: "Bukan mitra" } as const;
  return { userId: user.id, mitraId: mitra.id, admin } as const;
}

export async function getMitraNotificationsAction(limit = 50) {
  try {
    const ctx = await assertMitra();
    if ("error" in ctx) return { success: false, error: ctx.error, data: [] };
    const safeLimit = Math.min(100, Math.max(1, limit));
    const { data, error } = await ctx.admin
      .from("push_outbox")
      .select("id, title, body, data, created_at")
      .eq("user_id", ctx.userId)
      .order("created_at", { ascending: false })
      .limit(safeLimit);
    if (error) throw error;
    // Tandai tawaran yang sudah selesai (PR-30): notifikasi tawaran
    // tidak tampil menunggu selamanya bila pesanan sudah bergerak.
    const rows = data ?? [];
    const orderIds = [...new Set(rows.map((row) => (row.data as { order_id?: string } | null)?.order_id).filter(Boolean))] as string[];
    const statusByOrder = new Map<string, string>();
    if (orderIds.length) {
      const { data: orderRows } = await ctx.admin.from("orders").select("id, status").in("id", orderIds);
      for (const row of orderRows ?? []) statusByOrder.set(row.id, row.status);
    }
    return {
      success: true,
      data: rows.map((row) => {
        const orderId = (row.data as { order_id?: string } | null)?.order_id;
        return { ...row, order_status: orderId ? (statusByOrder.get(orderId) ?? null) : null };
      }),
    };
  } catch (err) {
    return { success: false, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") || "Gagal memuat notifikasi", data: [] };
  }
}

export async function submitMitraReviewAction(orderId: string, rating: number, comment?: string) {
  try {
    const ctx = await assertMitra();
    if ("error" in ctx) return { success: false, error: ctx.error };
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { success: false, error: "Rating harus 1 sampai 5" };

    const { data: order } = await ctx.admin
      .from("orders")
      .select("id, mitra_id, user_id, status")
      .eq("id", orderId)
      .maybeSingle();
    if (!order) return { success: false, error: "Pesanan tidak ditemukan" };
    if (order.mitra_id !== ctx.mitraId) return { success: false, error: "Bukan pesanan Anda" };
    if (order.status !== "completed") return { success: false, error: "Penilaian hanya untuk pesanan selesai" };

    const { data: existing } = await ctx.admin
      .from("reviews")
      .select("id")
      .eq("order_id", orderId)
      .eq("reviewer_role", "mitra")
      .maybeSingle();
    if (existing) return { success: false, error: "Anda sudah menilai pesanan ini" };

    const { error } = await ctx.admin.from("reviews").insert({
      order_id: orderId,
      mitra_id: ctx.mitraId,
      user_id: ctx.userId,
      reviewer_role: "mitra",
      rating,
      comment: comment?.trim() ? comment.trim() : null,
      status: "published",
    });
    if (error) throw error;

    revalidatePath(`/mitra/pesanan/${orderId}`);
    return { success: true };
  } catch (err) {
    return { success: false, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") || "Gagal menyimpan penilaian" };
  }
}

export async function getMitraReviewForOrderAction(orderId: string) {
  try {
    const ctx = await assertMitra();
    if ("error" in ctx) return { success: false, error: ctx.error, data: null };
    const { data: owned } = await ctx.admin.from("orders").select("id").eq("id", orderId).eq("mitra_id", ctx.mitraId).maybeSingle();
    if (!owned) return { success: false, error: "Pesanan bukan milik Anda", data: null };
    const { data, error } = await ctx.admin
      .from("reviews")
      .select("id, rating, comment, created_at")
      .eq("order_id", orderId)
      .eq("reviewer_role", "mitra")
      .maybeSingle();
    if (error) throw error;
    return { success: true, data };
  } catch (err) {
    return { success: false, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") || "Gagal memuat penilaian", data: null };
  }
}



