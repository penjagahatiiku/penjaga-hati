/**
 * Pencatatan error terstruktur (PR-35): satu baris JSON per kejadian,
 * tanpa data pasien. Hanya kode kejadian, pesan teknis yang sudah
 * disaring, dan id korelasi opsional. Nama, telepon, diagnosa, dan
 * isi catatan tidak pernah masuk log lewat jalur ini.
 */
const SENSITIVE_KEYS = ['patient', 'phone', 'diagnosis', 'notes', 'name', 'email', 'token', 'password', 'secret']

export function sanitizeLogContext(context: Record<string, unknown>): Record<string, unknown> {
  const clean: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(context)) {
    if (SENSITIVE_KEYS.some((bad) => key.toLowerCase().includes(bad))) continue
    if (typeof value === 'string' && value.length > 200) {
      clean[key] = `${value.slice(0, 200)}...`
    } else if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' || value == null) {
      clean[key] = value
    }
  }
  return clean
}

export function logServerEvent(
  level: 'info' | 'warn' | 'error',
  event: string,
  context: Record<string, unknown> = {},
): void {
  const line = JSON.stringify({
    ts: new Date().toISOString(),
    level,
    event,
    ...sanitizeLogContext(context),
  })
  if (level === 'error') console.error(line)
  else if (level === 'warn') console.warn(line)
  else console.log(line)
}
