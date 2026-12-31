"use client";

import { useEffect, useState } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { Notice } from "@/components/ui/States";

/**
 * Pesan hasil auth dari ?error= / ?success= (audit UI 31 Des T5):
 * tampil persisten di dalam kartu dengan token danger/success yang
 * lolos kontras, bukan toast 4 detik yang mudah terlewat dan gagal
 * WCAG. Parameter dibersihkan dari URL agar refresh tidak
 * mengulang pesan, tetapi pesan tetap tampil sampai halaman berganti.
 * Nama komponen dipertahankan agar pemanggil tidak berubah.
 */
export default function AuthToaster() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [message, setMessage] = useState<{ tone: "danger" | "success"; text: string } | null>(
    null,
  );

  useEffect(() => {
    const error = searchParams.get("error");
    const success = searchParams.get("success");
    if (!error && !success) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- pesan sekali dari URL, lalu parameter dibersihkan
    setMessage(
      error ? { tone: "danger", text: error } : { tone: "success", text: success as string },
    );
    router.replace(pathname, { scroll: false });
  }, [searchParams, router, pathname]);

  if (!message) return null;

  return (
    <div role={message.tone === "danger" ? "alert" : "status"} className="mb-4">
      <Notice tone={message.tone}>{message.text}</Notice>
    </div>
  );
}
