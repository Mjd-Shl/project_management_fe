import type { FieldPath, FieldValues, UseFormSetError } from 'react-hook-form'
import { ApiError } from '../../apis/client'

export function authFieldMessage(value: unknown): string | undefined {
  const message = Array.isArray(value) ? value[0] : value
  return typeof message === 'string' && message ? message : undefined
}

/** Only map fields present on this form; unexpected server fields become a form error. */
export function applyAuthError<T extends FieldValues>(error: unknown, setError: UseFormSetError<T>, fields: FieldPath<T>[]) {
  let mapped = false
  if (error instanceof ApiError && error.fields) {
    for (const [key, messages] of Object.entries(error.fields)) {
      const field = key === 'fullName' ? 'name' : key === 'newPassword' ? 'password' : key
      const message = authFieldMessage(messages)
      if (fields.includes(field as FieldPath<T>) && message) {
        setError(field as FieldPath<T>, { type: 'server', message }, { shouldFocus: !mapped })
        mapped = true
      }
    }
  }
  if (!mapped) setError('root', { message: error instanceof Error ? error.message : 'Something went wrong. Please try again.' })
}

export const forgotPasswordMessage = 'If an account exists for this email, we’ve sent a link to reset the password. It expires in 1 hour.'

export function isUnknownAccount(error: unknown) {
  return error instanceof ApiError && (error.status === 404 || ['EMAIL_NOT_FOUND', 'USER_NOT_FOUND', 'ACCOUNT_NOT_FOUND'].includes(error.code))
}
