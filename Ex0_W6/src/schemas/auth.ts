import { z } from 'zod'

export const LoginSchema = z.object({
  email: z.email({ error: 'Invalid email address' }),
  password: z.string().min(6, { error: 'Password must be at least 6 characters' }),
})

export const RegisterSchema = z
  .object({
    username: z
      .string()
      .trim()
      .min(3, { error: 'Username must be at least 3 characters' })
      .max(30, { error: 'Username must be at most 30 characters' })
      .regex(/^[a-zA-Z0-9_.]+$/, { error: 'Only letters, numbers, _ and . are allowed' }),
    email: z.email({ error: 'Invalid email address' }),
    password: z.string().min(6, { error: 'Password must be at least 6 characters' }),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    error: 'Passwords do not match',
    path: ['confirmPassword'],
  })

export type LoginInput = z.infer<typeof LoginSchema>
export type RegisterInput = z.infer<typeof RegisterSchema>

/** Returns the FIRST error message of each field: { email: '...', password: '...' } */
export function toFieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {}
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? 'form')
    out[key] ??= issue.message
  }
  return out
}