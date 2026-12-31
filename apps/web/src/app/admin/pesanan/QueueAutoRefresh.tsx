"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Segarkan antrean exhausted berkala agar umur/SLA tidak basi. */
export default function QueueAutoRefresh() {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => router.refresh(), 30_000);
    return () => clearInterval(timer);
  }, [router]);
  return null;
}
