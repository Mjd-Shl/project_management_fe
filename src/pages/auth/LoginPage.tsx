import { useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Eye, EyeOff } from '../../assets/icons'
import AuthLayout from '../../layout/AuthLayout'
import { Input } from '../../components/ui/Input'
import { Button } from '../../components/ui/Button'
import { IconButton } from '../../components/ui/IconButton'
import { loginSchema } from '../../schemas/auth/authSchema'
import type { LoginPageProps, LoginValues } from '../../types/auth'
import { login, useSession } from '../../services/auth/authSession'
import { applyAuthError } from '../../services/auth/authErrors'
import { useAuthPage } from '../../hooks/auth/useAuthPage'

export default function LoginPage({ preview = false }: LoginPageProps) {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const session = useSession()
  const { headingRef, returnTo, destination } = useAuthPage('Log in to Taskline')
  const [showPassword, setShowPassword] = useState(false)
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema), defaultValues: { email: params.get('email') ?? '', password: '' },
  })

  const submit = handleSubmit(async values => {
    try {
      await login(values.email, values.password)
      navigate(returnTo, { replace: true })
    } catch (error) { applyAuthError(error, setError, loginSchema.keyof().options) }
  })

  if (!preview && session.status === 'authenticated') return <Navigate to={returnTo} replace />

  return (
    <AuthLayout>
      <form onSubmit={submit} noValidate className="flex flex-col gap-[18px]" aria-labelledby="login-title" aria-busy={isSubmitting}>
        <div>
          <h1 id="login-title" ref={headingRef} tabIndex={-1} className="mt-1.5! mb-0! text-display! leading-9! font-semibold tracking-[-.02em]">Log in to Taskline</h1>
          <p className="m-0 text-body text-ink-3">Use the email you signed up with.</p>
        </div>
        <Input label="Email" type="email" autoComplete="email" className="h-11! rounded-menu!" {...register('email')} error={errors.email?.message} />
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="login-password" className="text-sm font-medium text-ink-2">Password</label>
            <Link to={destination('/forgot-password')} className="text-sm font-medium text-info hover:underline">Forgot password?</Link>
          </div>
          <div className="relative">
            <Input id="login-password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" className="h-11! rounded-menu! pr-11" {...register('password')} error={errors.password?.message} />
            <IconButton className="absolute! top-1.5! right-1.5! size-8!" icon={showPassword ? <EyeOff size={18} /> : <Eye size={18} />} label={showPassword ? 'Hide password' : 'Show password'} aria-controls="login-password" aria-pressed={showPassword} onClick={() => setShowPassword(!showPassword)} />
          </div>
        </div>
        {errors.root && <p role="alert" className="m-0 rounded-control bg-negative-soft p-3 text-sm text-negative">{errors.root.message}</p>}
        <Button type="submit" size="lg" loading={isSubmitting} className="w-full">Log in</Button>
        <p className="m-0 text-center text-[13.5px] text-ink-3">New to Taskline? <Link className="font-medium text-info hover:underline" to={destination('/signup')}>Create an account</Link></p>
      </form>
    </AuthLayout>
  )
}
