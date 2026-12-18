export const VERIFIED_PAYMENT_STATUSES = ['verified', 'completed'];
export const REJECTED_PAYMENT_STATUSES = ['rejected', 'failed', 'cancelled'];
export const PENDING_PAYMENT_STATUSES = ['pending', 'submitted'];
export const POST_PAYMENT_ORDER_STATUSES = [
  'waiting_mitra',
  'accepted',
  'in_transit',
  'arrived',
  'in_progress',
  'service_done',
  'completed',
];

type PaymentRow = { status: string | null };
/** Supabase relation: bisa object, array, atau kosong. */
type PaymentsRelation = PaymentRow | PaymentRow[] | null | undefined;

export function paymentStatus(payments: PaymentsRelation): string | null {
  const payment = Array.isArray(payments) ? payments[0] : payments;
  return payment?.status ?? null;
}

export function isVerifiedPaymentStatus(status: string | null | undefined): boolean {
  return VERIFIED_PAYMENT_STATUSES.includes(status ?? '');
}

export function isVerifiedPayment(payments: PaymentsRelation): boolean {
  return isVerifiedPaymentStatus(paymentStatus(payments));
}

export function isRejectedPaymentStatus(status: string | null | undefined): boolean {
  return REJECTED_PAYMENT_STATUSES.includes(status ?? '');
}

export function isRejectedPayment(payments: PaymentsRelation): boolean {
  return isRejectedPaymentStatus(paymentStatus(payments));
}

export function isAwaitingPaymentStatus(status: string | null | undefined): boolean {
  return PENDING_PAYMENT_STATUSES.includes(status ?? '');
}

export function isPostPaymentOrderStatus(status: string | null | undefined): boolean {
  return POST_PAYMENT_ORDER_STATUSES.includes(status ?? '');
}

/**
 * `proof_of_transfer_url` nilai lama bisa berupa public/signed URL, nilai baru hanya object path.
 * expectedHost mencegah URL eksternal dipakai untuk probing bucket lewat service_role.
 */
export function paymentProofPath(
  value: string | null | undefined,
  expectedHost?: string
): string | null {
  if (!value) return null;

  let raw = value;
  if (/^https?:\/\//i.test(value)) {
    let url: URL;
    try {
      url = new URL(value);
    } catch {
      return null;
    }
    if (expectedHost && url.hostname !== expectedHost) return null;
    raw = url.pathname;
  }

  const marker = '/payment_proofs/';
  const markerIndex = raw.indexOf(marker);
  if (markerIndex >= 0) raw = raw.slice(markerIndex + marker.length);
  raw = raw.split('?')[0].replace(/^\/+/, '');

  let decoded: string;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    return null;
  }

  if (!decoded || decoded.startsWith('/') || decoded.includes('..') || decoded.includes('\\')) {
    return null;
  }

  return decoded;
}
