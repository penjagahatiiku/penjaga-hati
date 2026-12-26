/**
 * Rate limit login sisi aplikasi, disimpan lokal di browser (PR-26).
 *
 * Ini lapisan tambahan di atas rate limit server per email yang sudah
 * ada di login action. Lapisan lokal mengunci form di perangkat ini
 * sesudah kegagalan berulang, jadi tebakan kata sandi dari satu
 * browser melambat walaupun alamat email diganti-ganti. Ia bukan
 * pengganti batas server karena data lokal bisa dihapus pengguna.
 */

export const LOGIN_MAX_FAILURES = 5
export const LOGIN_LOCK_MS = 15 * 60 * 1000
export const LOGIN_WINDOW_MS = 15 * 60 * 1000
export const LOGIN_RATE_LIMIT_KEY = 'penjaga-hati.login-rate-limit'

export interface LoginRateLimitState {
  failures: number[]
  lockedUntil: number | null
}

export const EMPTY_LOGIN_RATE_LIMIT: LoginRateLimitState = {
  failures: [],
  lockedUntil: null,
}

function prune(state: LoginRateLimitState, now: number): LoginRateLimitState {
  return {
    failures: state.failures.filter((at) => now - at < LOGIN_WINDOW_MS),
    lockedUntil:
      state.lockedUntil !== null && state.lockedUntil > now ? state.lockedUntil : null,
  }
}

export function recordLoginFailure(
  state: LoginRateLimitState,
  now: number
): LoginRateLimitState {
  const pruned = prune(state, now)
  if (pruned.lockedUntil !== null) return pruned
  const failures = [...pruned.failures, now]
  return {
    failures,
    lockedUntil: failures.length >= LOGIN_MAX_FAILURES ? now + LOGIN_LOCK_MS : null,
  }
}

export function loginLockRemainingSeconds(
  state: LoginRateLimitState,
  now: number
): number {
  if (state.lockedUntil === null || state.lockedUntil <= now) return 0
  return Math.ceil((state.lockedUntil - now) / 1000)
}

export function isLoginLocked(state: LoginRateLimitState, now: number): boolean {
  return loginLockRemainingSeconds(state, now) > 0
}

export function parseLoginRateLimit(raw: string | null): LoginRateLimitState {
  if (!raw) return { ...EMPTY_LOGIN_RATE_LIMIT }
  try {
    const parsed = JSON.parse(raw) as Partial<LoginRateLimitState>
    return {
      failures: Array.isArray(parsed.failures)
        ? parsed.failures.filter((n): n is number => typeof n === 'number')
        : [],
      lockedUntil: typeof parsed.lockedUntil === 'number' ? parsed.lockedUntil : null,
    }
  } catch {
    return { ...EMPTY_LOGIN_RATE_LIMIT }
  }
}
