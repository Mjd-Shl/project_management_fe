import { emailSchema } from '../common/emailSchema'
import type { AuthMode } from '../../types/auth'
import { z } from 'zod'

export const accessTokenSchema = z.string().min(1)
export const logoutIntentSchema = z.enum(['pending', 'signed-out'])
export const sessionSchema = z.looseObject({
  accessToken: accessTokenSchema,
  user: z.looseObject({ id: z.string().min(1) }),
})

export const passwordRules = [
  { message: 'At least 8 characters', test: (value: string) => Array.from(value).length >= 8 },
  { message: 'At least one number', test: (value: string) => /\d/.test(value) },
  { message: 'At least one special character', test: (value: string) => /[^\p{L}\p{N}\s]/u.test(value) },
]

export const passwordSchema = z.string().superRefine((value, context) => {
  for (const rule of passwordRules) {
    if (!rule.test(value)) context.addIssue({ code: 'custom', message: rule.message + '.' })
  }
})

export const loginSchema = z.object({ email: emailSchema, password: z.string().min(1, 'Enter your password.') })
export const signupSchema = z.object({
  name: z.string().trim().min(1, 'Enter your full name.').max(100, 'Use 100 characters or fewer.'),
  email: emailSchema,
  password: passwordSchema,
})
export const forgotPasswordSchema = z.object({ email: emailSchema })

export function passwordsMatch(password: string, confirmation: string): boolean {
  return password === confirmation
}

export const resetTokenSchema = z.string().trim().min(1)
export const resetPasswordSchema = z.object({
  password: passwordSchema,
  confirmPassword: z.string(),
}).superRefine((values, context) => {
  if (!passwordsMatch(values.password, values.confirmPassword)) {
    context.addIssue({ code: 'custom', path: ['confirmPassword'], message: 'Passwords must match.' })
  }
})

export const authSchema = (mode: AuthMode) => ({
  login: loginSchema, signup: signupSchema, 'forgot-password': forgotPasswordSchema, 'reset-password': resetPasswordSchema,
})[mode]


export function safeReturnPath(value: unknown): string {
  return typeof value === 'string' && /^\/(?!\/)/.test(value) && !value.includes('\\') && !Array.from(value).some(char => char.charCodeAt(0) <= 32) && !/^\/(login|signup|forgot-password|reset-password)(\/|\?|#|$)/.test(value)
    ? value : '/'
}
