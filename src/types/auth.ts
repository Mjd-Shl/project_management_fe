import type { ReactNode } from 'react'
import type { z } from 'zod'
import type { WorkspaceMember } from './api/apiTypes'
import type { components } from './api/schema'
import type { loginSchema, signupSchema, forgotPasswordSchema, resetPasswordSchema, logoutIntentSchema } from '../schemas/auth/authSchema'

export type LoginPageProps = { preview?: boolean }

export interface AuthLayoutProps {
  children?: ReactNode
}

export type LoginValues = z.infer<typeof loginSchema>
export type SignupValues = z.infer<typeof signupSchema>
export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>
export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>
export type AuthMode = 'login' | 'signup' | 'forgot-password' | 'reset-password'
export type PublicAuthPayloads = {
  register: SignupValues
  'forgot-password': ForgotPasswordValues
  'reset-password': Pick<ResetPasswordValues, 'password'> & { token: string }
}
export type PublicAuthAction = keyof PublicAuthPayloads
export type PublicAuthResponses = {
  register: Session | WorkspaceMember | undefined
  'forgot-password': { message: string } | undefined
  'reset-password': undefined
}
export type Session = components['schemas']['Session']
export type AuthSessionState = { status: 'loading' | 'authenticated' | 'anonymous' | 'error'; user: WorkspaceMember | null }
export type LogoutIntent = z.infer<typeof logoutIntentSchema>
