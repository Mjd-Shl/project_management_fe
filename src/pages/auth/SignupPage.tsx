import { useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { CheckCircle2, Eye, EyeOff } from '../../assets/icons'
import AuthLayout from '../../layout/AuthLayout'
import { Input } from '../../components/ui/Input'
import { Button } from '../../components/ui/Button'
import { IconButton } from '../../components/ui/IconButton'
import { ApiError } from '../../apis/client'
import { passwordRules, signupSchema } from '../../schemas/auth/authSchema'
import type { SignupValues } from '../../types/auth'
import { signup, useSession } from '../../services/auth/authSession'
import { applyAuthError, authFieldMessage } from '../../services/auth/authErrors'
import { useAuthPage } from '../../hooks/auth/useAuthPage'

export default function SignupPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const session = useSession()
  const { headingRef, returnTo, destination } = useAuthPage('Create your account')
  const [showPassword, setShowPassword] = useState(false)
  const { control, register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<SignupValues>({
    resolver: zodResolver(signupSchema), defaultValues: { name: '', email: params.get('email') ?? '', password: '' },
  })
  const password = useWatch({ control, name: 'password' })

  const submit = handleSubmit(async values => {
    try {
      await signup(values.name, values.email, values.password)
      navigate(returnTo, { replace: true })
    } catch (error) {
      if (error instanceof ApiError && (error.status === 409 || ['EMAIL_TAKEN', 'EMAIL_EXISTS', 'EMAIL_ALREADY_EXISTS'].includes(error.code))) {
        const fields = { ...error.fields, email: [authFieldMessage(error.fields?.email) ?? error.message] }
        applyAuthError(new ApiError(error.status, { code: error.code, message: error.message, fields }), setError, ['name', 'email', 'password'])
      } else applyAuthError(error, setError, ['name', 'email', 'password'])
    }
  })

  if (session.status === 'authenticated') return <Navigate to={returnTo} replace />

  return (
    <AuthLayout>
      <form onSubmit={submit} noValidate className="flex flex-col gap-[18px]" aria-labelledby="signup-title" aria-busy={isSubmitting}>
        <div>
          <h1 id="signup-title" ref={headingRef} tabIndex={-1} className="mt-1.5! mb-0! text-display! leading-9! font-semibold tracking-[-.02em]">Create your account</h1>
          <p className="m-0 text-body text-ink-3">Free for teams of up to 10 people.</p>
        </div>
        <Input label="Full name" autoComplete="name" className="h-11! rounded-menu!" {...register('name')} error={errors.name?.message} />
        <Input label="Work email" type="email" autoComplete="email" className="h-11! rounded-menu!" {...register('email')} error={errors.email?.message} />
        <div className="flex flex-col gap-1.5">
          <label htmlFor="signup-password" className="text-sm font-medium text-ink-2">Password</label>
          <div className="relative">
            <Input id="signup-password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" className="h-11! rounded-menu! pr-11" aria-describedby="signup-rules" {...register('password')} error={errors.password?.message} />
            <IconButton className="absolute! top-1.5! right-1.5! size-8!" icon={showPassword ? <EyeOff size={18} /> : <Eye size={18} />} label={showPassword ? 'Hide password' : 'Show password'} aria-controls="signup-password" aria-pressed={showPassword} onClick={() => setShowPassword(!showPassword)} />
          </div>
          <ul id="signup-rules" className="m-0 flex list-none flex-col gap-1 p-0 text-cap">
            {passwordRules.map(rule => <li key={rule.message} className={`flex items-center gap-1 ${rule.test(password) ? 'text-positive' : 'text-ink-3'}`}><CheckCircle2 size={14} aria-hidden="true" /><span className="sr-only">{rule.test(password) ? 'Met: ' : 'Required: '}</span>{rule.message}</li>)}
          </ul>
        </div>
        {errors.root && <p role="alert" className="m-0 rounded-control bg-negative-soft p-3 text-sm text-negative">{errors.root.message}</p>}
        <Button type="submit" size="lg" loading={isSubmitting} className="w-full">Create account</Button>
        <p className="m-0 text-center text-[13.5px] text-ink-3">Already have an account? <Link className="font-medium text-info hover:underline" to={destination('/login')}>Log in</Link></p>
      </form>
    </AuthLayout>
  )
}
