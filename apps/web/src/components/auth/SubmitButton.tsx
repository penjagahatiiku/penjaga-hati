"use client";

import { useFormStatus } from "react-dom";
import { buttonClass } from "@/components/ui/Button";

/** Tombol kirim formulir server action, label kata kerja persis. */
export default function SubmitButton({
  label,
  loadingLabel = "Memproses...",
  className,
}: {
  label: string;
  loadingLabel?: string;
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={className || buttonClass("primary", "w-full")}>
      {pending ? loadingLabel : label}
    </button>
  );
}
