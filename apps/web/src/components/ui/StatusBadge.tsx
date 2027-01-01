import {
  moneyStatusTone,
  orderStatusLabel,
  orderStatusTone,
  paymentStatusLabel,
  refundStatusLabel,
  segmentStatusLabel,
  segmentStatusTone,
  withdrawalStatusLabel,
  type StatusTone,
} from "@penjaga-hati/utils";

/**
 * Badge status dari kamus bersama packages/utils (PR-27, Bagian 5.3
 * dan 5.4). Teks label Bahasa Indonesia selalu tampil, warna hanya
 * pasangan token nada. Status internal tidak pernah tampil mentah.
 */
const TONE_CLASS: Record<StatusTone, string> = {
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger",
  success: "bg-success-soft text-success",
  brand: "bg-brand-soft text-brand-strong",
  neutral: "border border-line bg-page text-muted",
};

export function StatusBadge({ label, tone }: { label: string; tone: StatusTone }) {
  return (
    <span
      className={`inline-flex min-h-[28px] max-w-full items-center gap-1.5 rounded-full px-3 py-1 text-left text-[13px] leading-tight font-bold ${TONE_CLASS[tone]}`}
    >
      <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-current" />
      {label}
    </span>
  );
}

export function OrderStatusBadge({ status }: { status: string | null | undefined }) {
  return <StatusBadge label={orderStatusLabel(status)} tone={orderStatusTone(status)} />;
}

export function SegmentStatusBadge({ status }: { status: string | null | undefined }) {
  return <StatusBadge label={segmentStatusLabel(status)} tone={segmentStatusTone(status)} />;
}

export function PaymentStatusBadge({ status }: { status: string | null | undefined }) {
  return <StatusBadge label={paymentStatusLabel(status)} tone={moneyStatusTone(status)} />;
}

export function RefundStatusBadge({ status }: { status: string | null | undefined }) {
  return <StatusBadge label={refundStatusLabel(status)} tone={moneyStatusTone(status)} />;
}

export function WithdrawalStatusBadge({ status }: { status: string | null | undefined }) {
  return <StatusBadge label={withdrawalStatusLabel(status)} tone={moneyStatusTone(status)} />;
}
