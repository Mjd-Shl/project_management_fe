import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowLeft, Mail } from '../../assets/icons'
import AuthLayout from '../../layout/AuthLayout'
import { Input } from '../../components/ui/Input'
import { Button } from '../../components/ui/Button'
import { forgotPasswordSchema } from '../../schemas/auth/authSchema'
import type { ForgotPasswordValues } from '../../types/auth'
import { publicAuthRequest } from '../../services/auth/authSession'
import { applyAuthError, forgotPasswordMessage, isUnknownAccount } from '../../services/auth/authErrors'
import { useAuthPage } from '../../hooks/auth/useAuthPage'

export default function ForgotPasswordPage() {
  const { headingRef, destination } = useAuthPage('Reset your password')
  const [sent, setSent] = useState(false)
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<ForgotPasswordValues>({
    resolver: zodResolver(forgotPasswordSchema), defaultValues: { email: '' },
  })
  const submit = handleSubmit(async values => {
    setSent(false)
    try {
      await publicAuthRequest('forgot-password', values)
      setSent(true)
    } catch (error) {
      if (isUnknownAccount(error)) setSent(true)
      else applyAuthError(error, setError, forgotPasswordSchema.keyof().options)
    }
  })

  return (
    <AuthLayout>
      <form onSubmit={submit} noValidate className="flex flex-col gap-[18px]" aria-labelledby="forgot-title" aria-busy={isSubmitting}>
        <Link to={destination('/login')} className="inline-flex items-center gap-1 self-start text-sm font-medium text-ink-3 hover:text-ink"><ArrowLeft size={16} aria-hidden="true" />Back to log in</Link>
        <div>
          <h1 id="forgot-title" ref={headingRef} tabIndex={-1} className="mt-1.5! mb-0! text-display! leading-9! font-semibold tracking-[-.02em]">Reset your password</h1>
          <p className="m-0 text-body text-ink-3">Enter your email and we’ll send you a link to choose a new password.</p>
        </div>
        <Input label="Email" type="email" autoComplete="email" className="h-11! rounded-menu!" {...register('email')} error={errors.email?.message} />
        {errors.root && <p role="alert" className="m-0 rounded-control bg-negative-soft p-3 text-sm text-negative">{errors.root.message}</p>}
        <Button type="submit" size="lg" loading={isSubmitting} className="w-full">Send reset link</Button>
        {sent && <div role="status" className="flex items-start gap-2 rounded-control border border-positive/20 bg-positive-soft p-3 text-sm text-positive"><Mail size={18} className="shrink-0" aria-hidden="true" /><p className="m-0"><b>Check your inbox.</b> {forgotPasswordMessage}</p></div>}
      </form>
    </AuthLayout>
  )
}
