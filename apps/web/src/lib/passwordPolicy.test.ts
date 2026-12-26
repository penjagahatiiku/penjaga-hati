import { describe, expect, it } from 'vitest'
import {
  PASSWORD_MIN_LENGTH,
  validatePassword,
  validatePasswordConfirmation,
} from './passwordPolicy'
import {
  LOGIN_LOCK_MS,
  LOGIN_MAX_FAILURES,
  isLoginLocked,
  loginLockRemainingSeconds,
  parseLoginRateLimit,
  recordLoginFailure,
  EMPTY_LOGIN_RATE_LIMIT,
} from './loginRateLimit'

describe('kebijakan kata sandi PR-26', () => {
  it('menolak kata sandi pendek, tanpa huruf, atau tanpa angka', () => {
    expect(validatePassword('abc123')).toContain(String(PASSWORD_MIN_LENGTH))
    expect(validatePassword('1234567890')).toContain('huruf')
    expect(validatePassword('abcdefghij')).toContain('angka')
    expect(validatePassword('')).not.toBeNull()
  })

  it('menerima kata sandi yang memenuhi kebijakan', () => {
    expect(validatePassword('KataSandi123')).toBeNull()
  })

  it('konfirmasi harus sama persis', () => {
    expect(validatePasswordConfirmation('KataSandi123', 'KataSandi124')).toContain(
      'tidak sama'
    )
    expect(validatePasswordConfirmation('KataSandi123', 'KataSandi123')).toBeNull()
  })
})

describe('rate limit login lokal PR-26', () => {
  it('mengunci sesudah kegagalan berulang dalam jendela', () => {
    let state = { ...EMPTY_LOGIN_RATE_LIMIT }
    const now = 1_000_000
    for (let i = 0; i < LOGIN_MAX_FAILURES - 1; i++) {
      state = recordLoginFailure(state, now + i * 1000)
      expect(isLoginLocked(state, now + i * 1000)).toBe(false)
    }
    state = recordLoginFailure(state, now + 5000)
    expect(isLoginLocked(state, now + 5000)).toBe(true)
    expect(loginLockRemainingSeconds(state, now + 5000)).toBe(LOGIN_LOCK_MS / 1000)
    expect(isLoginLocked(state, now + 5000 + LOGIN_LOCK_MS + 1)).toBe(false)
  })

  it('kegagalan lama di luar jendela tidak ikut mengunci', () => {
    let state = { ...EMPTY_LOGIN_RATE_LIMIT }
    const now = 10_000_000
    for (let i = 0; i < LOGIN_MAX_FAILURES - 1; i++) {
      state = recordLoginFailure(state, now)
    }
    state = recordLoginFailure(state, now + 16 * 60 * 1000)
    expect(isLoginLocked(state, now + 16 * 60 * 1000)).toBe(false)
    expect(state.failures).toHaveLength(1)
  })

  it('data lokal rusak dibaca sebagai keadaan kosong', () => {
    expect(parseLoginRateLimit(null)).toEqual(EMPTY_LOGIN_RATE_LIMIT)
    expect(parseLoginRateLimit('bukan json')).toEqual(EMPTY_LOGIN_RATE_LIMIT)
    expect(parseLoginRateLimit('{"failures":[1,"x"],"lockedUntil":"y"}')).toEqual({
      failures: [1],
      lockedUntil: null,
    })
  })
})
