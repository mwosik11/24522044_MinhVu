import { describe, expect, it } from 'vitest'
import { LoginSchema, RegisterSchema, toFieldErrors } from './auth'

describe('LoginSchema', () => {
  it('accepts a valid email and password', () => {
    expect(LoginSchema.safeParse({ email: 'himass@uit.edu.vn', password: '123456' }).success).toBe(true)
  })

  it('rejects a malformed email', () => {
    const result = LoginSchema.safeParse({ email: 'not-an-email', password: '123456' })
    expect(result.success).toBe(false)
    if (!result.success) expect(toFieldErrors(result.error).email).toBe('Invalid email address')
  })
})

describe('RegisterSchema', () => {
  const valid = {
    username: 'tanvuu_pubg',
    email: 'tanvuu@uit.edu.vn',
    password: 'secret123',
    confirmPassword: 'secret123',
  }

  it('accepts valid registration data', () => {
    expect(RegisterSchema.safeParse(valid).success).toBe(true)
  })

  it('reports the mismatch on confirmPassword', () => {
    const result = RegisterSchema.safeParse({ ...valid, confirmPassword: 'different' })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(toFieldErrors(result.error).confirmPassword).toBe('Passwords do not match')
    }
  })

  it('rejects a username with special characters', () => {
    const result = RegisterSchema.safeParse({ ...valid, username: '<script>' })
    expect(result.success).toBe(false)
  })
})