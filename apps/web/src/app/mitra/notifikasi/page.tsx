"use client";

/**
 * Notifikasi mitra (PR-30, Bagian 6.3): hanya yang masih relevan,
 * tawaran yang sudah bergerak ditandai selesai, bukan menunggu
 * konfirmasi selamanya.
 */
import { useCallback, useEffect, useState } from "react";
import { getMitraNotificationsAction } from "./actions";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/States";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatTanggalJamWib } from "@/lib/format";

type Notif = {
  id: number;
  title: string;
  body: string;
  data: { order_id?: string } | null;
  created_at: string;
  order_status?: string | null;
};

function isOfferNotif(notif: Notif): boolean {
  return /tawaran|pesanan baru|tugas baru/i.test(`${notif.title} ${notif.body}`);
}

export default function MitraNotifikasiPage() {
  const [items, setItems] = useState<Notif[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await getMitraNotificationsAction(50);
    if (res.success) {
      setItems(res.data as Notif[]);
      setError(null);
    } else {
      setError("Notifikasi gagal dimuat. Coba lagi beberapa saat.");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- muat data eksternal saat halaman dibuka
    void load();
  }, [load]);

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-[28px] font-bold leading-[1.25] text-ink">Notifikasi</h1>
        <p className="mt-1 text-base text-muted">Tawaran, perubahan status tugas, dan pengingat untuk Anda.</p>
      </div>
      {loading ? (
        <LoadingState label="Memuat notifikasi" />
      ) : error ? (
        <ErrorState title="Notifikasi gagal dimuat" description={error} onRetry={() => void load()} />
      ) : items.length === 0 ? (
        <EmptyState
          title="Belum ada notifikasi"
          description="Tawaran tugas dan perubahan status akan tampil di sini."
          action={<ButtonLink href="/mitra/dashboard" variant="secondary">Kembali ke Beranda</ButtonLink>}
        />
      ) : (
        <div className="flex flex-col gap-3">
          {items.map((notif) => {
            const orderId = notif.data?.order_id;
            const offerDone = isOfferNotif(notif) && notif.order_status && notif.order_status !== "waiting_mitra";
            return (
              <article key={notif.id} className="rounded-card border border-line bg-surface p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-bold text-ink">{notif.title}</h2>
                  {offerDone ? <StatusBadge label="Tawaran Selesai" tone="neutral" /> : null}
                  {isOfferNotif(notif) && notif.order_status === "waiting_mitra" ? (
                    <StatusBadge label="Menunggu Keputusan Anda" tone="warning" />
                  ) : null}
                </div>
                <p className="mt-1 text-base leading-relaxed text-muted">{notif.body}</p>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-sm text-muted">{formatTanggalJamWib(notif.created_at)}</span>
                  {orderId ? (
                    <ButtonLink href={`/mitra/pesanan/${orderId}`} variant="secondary">Lihat Tugas</ButtonLink>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
