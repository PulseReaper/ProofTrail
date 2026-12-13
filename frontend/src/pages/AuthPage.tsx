import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { ArrowLeft, ArrowRight, LoaderCircle, MailCheck } from 'lucide-react'
import { toast } from 'sonner'
import { Brand } from '@/components/Brand'
import { CaptchaField } from '@/components/CaptchaField'
import { ThemeToggle } from '@/components/ThemeToggle'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/context/AuthContext'

export default function AuthPage({ mode }: { mode: 'login' | 'signup' }) {
  const { signIn, signUp, confirmSignUp } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [confirmed, setConfirmed] = useState(false)
  const [captchaPayload, setCaptchaPayload] = useState('')
  const [captchaKey, setCaptchaKey] = useState(0)
  const [busy, setBusy] = useState(false)
  const needsCaptcha = mode === 'login' || confirming

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (needsCaptcha && !captchaPayload) {
      toast.error('Complete the security check', { description: 'Refresh the challenge if it has expired.' })
      return
    }
    setBusy(true)
    try {
      if (mode === 'signup' && !confirming) {
        const result = await signUp(name, email, password)
        if (result.needsConfirmation) {
          setConfirming(true)
          toast.success('Check your inbox', { description: 'Enter the six-digit confirmation code.' })
        } else {
          toast.success('Account created. Sign in to continue.')
          navigate('/login')
        }
      } else if (mode === 'signup' && confirming) {
        if (!confirmed) {
          await confirmSignUp(email, code)
          setConfirmed(true)
        }
        const user = await signIn(email, password, captchaPayload)
        toast.success('Email confirmed')
        navigate(user.role === 'mentor' ? '/mentor' : '/student', { replace: true })
      } else {
        const user = await signIn(email, password, captchaPayload)
        const requested = (location.state as { from?: string } | null)?.from
        navigate(requested ?? (user.role === 'mentor' ? '/mentor' : '/student'), { replace: true })
      }
    } catch (error) {
      toast.error(mode === 'login' || confirmed ? 'Could not sign in' : 'Could not create account', { description: error instanceof Error ? error.message : 'Check your details and try again.' })
      if (needsCaptcha) {
        setCaptchaPayload('')
        setCaptchaKey((value) => value + 1)
      }
    } finally { setBusy(false) }
  }

  return (
    <div className="grid min-h-[100dvh] bg-background lg:grid-cols-[.9fr_1.1fr]">
      <aside className="relative hidden overflow-hidden bg-[#0b0a10] p-12 text-[#f7f1e8] lg:flex lg:flex-col lg:justify-between">
        <div className="dot-grid absolute inset-0 opacity-30" />
        <div className="relative"><Brand inverse /><p className="mt-24 max-w-md font-display text-5xl font-semibold leading-tight tracking-[-0.045em]">Real work.<br /><span className="text-[#ff8f0c]">Inspectable proof.</span></p><p className="mt-6 max-w-sm leading-7 text-[#b8ada4]">Every approval connects source, test evidence, and a named human reviewer.</p></div>
        <div className="relative border-t border-white/15 pt-6 font-mono text-xs uppercase tracking-[0.18em] text-[#b8ada4]">AWS CodeQuest · Track 1</div>
      </aside>
      <main className="flex min-w-0 flex-col px-4 py-5 sm:px-8">
        <div className="flex items-center justify-between"><Link to="/" className="inline-flex min-h-11 items-center gap-2 rounded-md text-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><ArrowLeft className="size-4" />Back home</Link><ThemeToggle /></div>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-12">
          <div className="mb-8 lg:hidden"><Brand /></div>
          {confirming ? <MailCheck className="mb-5 size-8 text-primary" /> : null}
          <h1 className="font-display text-3xl font-semibold tracking-[-0.035em]">{confirmed ? 'Email confirmed' : confirming ? 'Confirm your email' : mode === 'login' ? 'Welcome back' : 'Create your student account'}</h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{confirmed ? 'Complete a fresh security check to finish signing in.' : confirming ? `We sent a confirmation code to ${email}.` : mode === 'login' ? 'Open your student or mentor workspace.' : 'New accounts join the students group automatically after confirmation.'}</p>
          <form onSubmit={submit} className="mt-8 space-y-5">
            {mode === 'signup' && !confirming && <div className="grid gap-2"><Label htmlFor="name">Full name</Label><Input id="name" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} autoComplete="name" placeholder="Your name" /></div>}
            {!confirming && <>
              <div className="grid gap-2"><Label htmlFor="email">Email</Label><Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" placeholder="you@example.com" /></div>
              <div className="grid gap-2"><Label htmlFor="password">Password</Label><Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={12} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} placeholder="At least 12 characters" />{mode === 'signup' && <p className="text-xs leading-5 text-muted-foreground">Use upper- and lowercase letters, a number, and a symbol.</p>}</div>
            </>}
            {confirming && <div className="grid gap-2"><Label htmlFor="code">Confirmation code</Label><Input id="code" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} required minLength={6} disabled={confirmed} className="font-mono text-lg tracking-[0.35em]" placeholder="000000" /></div>}
            {needsCaptcha && <CaptchaField resetKey={captchaKey} onChange={setCaptchaPayload} />}
            <Button type="submit" className="min-h-12 w-full gap-2" disabled={busy || (needsCaptcha && !captchaPayload)}>{busy ? <LoaderCircle className="size-4 animate-spin" /> : null}{confirmed ? 'Finish sign in' : confirming ? 'Confirm & sign in' : mode === 'login' ? 'Sign in' : 'Create account'}<ArrowRight className="size-4" /></Button>
          </form>
          {!confirming && <p className="mt-6 text-center text-sm text-muted-foreground">{mode === 'login' ? 'New to ProofTrail?' : 'Already have an account?'} <Link to={mode === 'login' ? '/signup' : '/login'} className="inline-flex min-h-11 items-center font-medium text-primary underline-offset-4 hover:underline">{mode === 'login' ? 'Create an account' : 'Sign in'}</Link></p>}
          {mode === 'signup' && !confirming && <p className="mt-5 text-center text-xs leading-5 text-muted-foreground">Mentor accounts are created by an administrator and added to the mentors group.</p>}
        </div>
      </main>
    </div>
  )
}
