import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { LoginSchema, RegisterSchema, toFieldErrors } from '../schemas/auth'
import { login, register, toAuthMessage } from '../lib/authService'

export type AuthMode = 'login' | 'register'

type FieldProps = {
  id: string
  name: string
  label: string
  type: 'text' | 'email' | 'password'
  autoComplete: string
  error: string | undefined
}

function Field({ id, name, label, type, autoComplete, error }: FieldProps) {
  const errorId = `${id}-error`
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        name={name}
        type={type}
        autoComplete={autoComplete}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
      />
      {error && (
        <span id={errorId} className="field-error">
          {error}
        </span>
      )}
    </div>
  )
}

type AuthDialogProps = {
  mode: AuthMode
  onClose: () => void
}

export function AuthDialog({ mode, onClose }: AuthDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const id = useId()
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  // Open the native modal on mount (guarded because StrictMode runs effects twice)
  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)
    const raw = Object.fromEntries(new FormData(event.currentTarget))

    try {
      if (mode === 'login') {
        const result = LoginSchema.safeParse(raw)
        if (!result.success) return setErrors(toFieldErrors(result.error))
        setErrors({})
        setSubmitting(true)
        await login(result.data)
      } else {
        const result = RegisterSchema.safeParse(raw)
        if (!result.success) return setErrors(toFieldErrors(result.error))
        setErrors({})
        setSubmitting(true)
        await register(result.data)
      }
      onClose()
    } catch (error) {
      setFormError(toAuthMessage(error))
    } finally {
      setSubmitting(false)
    }
  }

  const title = mode === 'login' ? 'Sign in' : 'Create account'

  return (
    <dialog ref={dialogRef} className="auth-dialog" aria-labelledby={`${id}-title`} onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate>
        <h2 id={`${id}-title`}>{title}</h2>

        {mode === 'register' && (
          <Field id={`${id}-username`} name="username" label="Username" type="text"
            autoComplete="username" error={errors.username} />
        )}
        <Field id={`${id}-email`} name="email" label="Email" type="email"
          autoComplete="email" error={errors.email} />
        <Field id={`${id}-password`} name="password" label="Password" type="password"
          autoComplete={mode === 'login' ? 'current-password' : 'new-password'} error={errors.password} />
        {mode === 'register' && (
          <Field id={`${id}-confirm`} name="confirmPassword" label="Confirm password" type="password"
            autoComplete="new-password" error={errors.confirmPassword} />
        )}

        {formError && <p role="alert" className="form-error">{formError}</p>}

        <footer className="dialog-actions">
          <button type="button" onClick={onClose}>Cancel</button>
          <button type="submit" disabled={submitting}>
            {submitting ? 'Processing…' : title}
          </button>
        </footer>
      </form>
    </dialog>
  )
}