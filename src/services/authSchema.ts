import { z } from 'zod'

export const passwordRules = [
  { message: 'At least 6 characters', test: (value: string) => Array.from(value).length >= 6 },
  { message: 'At least one number', test: (value: string) => /\d/.test(value) },
  { message: 'At least one special character', test: (value: string) => /[^\p{L}\p{N}\s]/u.test(value) },
]

export const passwordSchema = z.string().superRefine((value, context) => {
  for (const rule of passwordRules) {
    if (!rule.test(value)) context.addIssue({ code: 'custom', message: rule.message + '.' })
  }
})

const emailSchema = z.string().trim().pipe(z.email('Enter a valid email address.'))
export const loginSchema = z.object({ email: emailSchema, password: z.string().min(1, 'Enter your password.') })
export const signupSchema = z.object({
  name: z.string().trim().min(1, 'Enter your full name.').max(100, 'Use 100 characters or fewer.'),
  email: emailSchema,
  password: passwordSchema,
})
export const forgotPasswordSchema = z.object({ email: emailSchema })
export const resetPasswordSchema = z.object({
  password: passwordSchema,
  confirmPassword: z.string(),
}).superRefine((values, context) => {
  if (values.password !== values.confirmPassword) {
    context.addIssue({ code: 'custom', path: ['confirmPassword'], message: 'Passwords must match.' })
  }
})

export const authSchema = (mode: 'login' | 'signup' | 'forgot-password' | 'reset-password') => ({
  login: loginSchema, signup: signupSchema, 'forgot-password': forgotPasswordSchema, 'reset-password': resetPasswordSchema,
})[mode]

export type LoginValues = z.infer<typeof loginSchema>
export type SignupValues = z.infer<typeof signupSchema>
export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>
export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>

export function safeReturnPath(value: unknown): string {
  return typeof value === 'string' && /^\/(?!\/)/.test(value) && !value.includes('\\') && !Array.from(value).some(char => char.charCodeAt(0) <= 32) && !/^\/(login|signup|forgot-password|reset-password)(\/|\?|#|$)/.test(value)
    ? value : '/'
}
