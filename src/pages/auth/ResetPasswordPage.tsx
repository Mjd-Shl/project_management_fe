import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { CheckCircle2, Eye, EyeOff } from '../../assets/icons'
import AuthLayout from '../../layout/AuthLayout'
import { Input } from '../../components/ui/Input'
import { Button } from '../../components/ui/Button'
import { IconButton } from '../../components/ui/IconButton'
import { ApiError } from '../../apis/client'
import { passwordRules, passwordsMatch, resetPasswordSchema, resetTokenSchema } from '../../schemas/auth/authSchema'
import type { ResetPasswordValues } from '../../types/auth'
import { publicAuthRequest } from '../../services/auth/authSession'
import { applyAuthError } from '../../services/auth/authErrors'
import { useAuthPage } from '../../hooks/auth/useAuthPage'

export default function ResetPasswordPage() {
  const { headingRef } = useAuthPage('Choose a new password')
  const [params] = useSearchParams()
  const token = resetTokenSchema.safeParse(params.get('token')).data ?? ''
  const [expired, setExpired] = useState(false)
  const [complete, setComplete] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmation, setShowConfirmation] = useState(false)
  const { control, register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema), defaultValues: { password: '', confirmPassword: '' },
  })
  const [password, confirmation] = useWatch({ control, name: ['password', 'confirmPassword'] })
  const confirmationMatches = Boolean(confirmation) && passwordsMatch(password, confirmation)
  const submit = handleSubmit(async values => {
    try {
      await publicAuthRequest('reset-password', { token, password: values.password })
      setComplete(true)
    } catch (error) {
      if (error instanceof ApiError && /TOKEN|EXPIRED|USED|INVALID_LINK/.test(error.code)) setExpired(true)
      else applyAuthError(error, setError, resetPasswordSchema.keyof().options)
    }
  })

  return (
    <AuthLayout>
      <form onSubmit={submit} noValidate className="flex flex-col gap-[18px]" aria-labelledby="reset-title" aria-busy={isSubmitting}>
        <div>
          <h1 id="reset-title" ref={headingRef} tabIndex={-1} className="mt-1.5! mb-0! text-display! leading-9! font-semibold tracking-[-.02em]">Choose a new password</h1>
          <p className="m-0 text-body text-ink-3">Choose a strong password for your account.</p>
        </div>
        {expired || !token ? <div role="alert" className="rounded-control border border-warning/20 bg-warning-soft p-3 text-sm text-warning">This link has expired or was already used. <Link className="font-medium underline" to="/forgot-password">Send a new link</Link></div>
          : complete ? <div role="status" className="flex flex-col gap-3 rounded-control bg-positive-soft p-3 text-positive"><p className="m-0">Your password has been reset. You can now log in with your new password.</p><Link to="/login" className="font-medium underline">Back to log in</Link></div>
          : <>
            <div className="relative">
              <Input id="reset-password" label="New password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" className="h-11! rounded-menu! pr-11" aria-describedby="reset-rules" {...register('password')} error={errors.password?.message} />
              <IconButton className="absolute! top-[30px]! right-1.5! size-8!" icon={showPassword ? <EyeOff size={18} /> : <Eye size={18} />} label={showPassword ? 'Hide new password' : 'Show new password'} aria-controls="reset-password" aria-pressed={showPassword} onClick={() => setShowPassword(!showPassword)} />
            </div>
            <div className="relative">
              <Input id="reset-confirmation" label="Confirm new password" type={showConfirmation ? 'text' : 'password'} autoComplete="new-password" className="h-11! rounded-menu! pr-11" aria-describedby="reset-rules" {...register('confirmPassword')} error={errors.confirmPassword?.message} />
              <IconButton className="absolute! top-[30px]! right-1.5! size-8!" icon={showConfirmation ? <EyeOff size={18} /> : <Eye size={18} />} label={showConfirmation ? 'Hide confirmation password' : 'Show confirmation password'} aria-controls="reset-confirmation" aria-pressed={showConfirmation} onClick={() => setShowConfirmation(!showConfirmation)} />
            </div>
            <ul id="reset-rules" className="m-0 flex list-none flex-col gap-1 p-0 text-cap">
              {passwordRules.map(rule => <li key={rule.message} className={`flex items-center gap-1 ${rule.test(password) ? 'text-positive' : 'text-ink-3'}`}><CheckCircle2 size={14} aria-hidden="true" /><span className="sr-only">{rule.test(password) ? 'Met: ' : 'Required: '}</span>{rule.message}</li>)}
              <li className={`flex items-center gap-1 ${confirmationMatches ? 'text-positive' : 'text-ink-3'}`}><CheckCircle2 size={14} aria-hidden="true" /><span className="sr-only">{confirmationMatches ? 'Met: ' : 'Required: '}</span>Passwords match</li>
            </ul>
            {errors.root && <p role="alert" className="m-0 rounded-control bg-negative-soft p-3 text-sm text-negative">{errors.root.message}</p>}
            <Button type="submit" size="lg" loading={isSubmitting} className="w-full">Set new password</Button>
          </>}
      </form>
    </AuthLayout>
  )
}
