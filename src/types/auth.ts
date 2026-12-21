import type { ReactNode } from 'react'
import type { z } from 'zod'
import type { components } from './api/schema'
import type { loginSchema, signupSchema, forgotPasswordSchema, resetPasswordSchema } from '../schemas/auth/authSchema'

export type LoginPageProps = { preview?: boolean }

export interface AuthLayoutProps {
  children?: ReactNode
}

export type LoginValues = z.infer<typeof loginSchema>
export type SignupValues = z.infer<typeof signupSchema>
export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>
export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>
export type User = components['schemas']['Member']
export type Session = components['schemas']['Session']
export type State = { status: 'loading' | 'authenticated' | 'anonymous' | 'error'; user: User | null }
export type LogoutIntent = 'pending' | 'signed-out'
