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
