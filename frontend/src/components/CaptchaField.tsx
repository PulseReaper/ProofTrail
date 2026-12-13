import { useEffect, useRef, useState } from 'react'
import { LoaderCircle, RefreshCw, ShieldAlert, ShieldCheck } from 'lucide-react'
import 'altcha'
import 'altcha/types/react'
import { apiIsConfigured, CAPTCHA_CHALLENGE_URL } from '@/lib/api'
import { Button } from '@/components/ui/button'

type CaptchaStatus = 'loading' | 'verifying' | 'verified' | 'error' | 'expired'
type AltchaStateDetail = { state: CaptchaStatus | 'unverified' | 'code'; payload?: string }

function CaptchaWidget({ onChange }: { onChange: (payload: string) => void }) {
  const widgetRef = useRef<HTMLElement>(null)
  const [status, setStatus] = useState<CaptchaStatus>('loading')

  useEffect(() => {
    const widget = widgetRef.current
    if (!widget) return
    const handleState = (event: Event) => {
      const { state, payload } = (event as CustomEvent<AltchaStateDetail>).detail
      if (state === 'verified' && payload) {
        onChange(payload)
        setStatus('verified')
      } else {
        onChange('')
        setStatus(state === 'verifying' ? 'verifying' : state === 'expired' ? 'expired' : state === 'error' ? 'error' : 'loading')
      }
    }
    const handleExpired = () => {
      onChange('')
      setStatus('expired')
    }
    widget.addEventListener('statechange', handleState)
    widget.addEventListener('expired', handleExpired)
    return () => {
      widget.removeEventListener('statechange', handleState)
      widget.removeEventListener('expired', handleExpired)
    }
  }, [onChange])

  const message = {
    loading: 'Loading a private security challenge…',
    verifying: 'Checking this browser…',
    verified: 'Security check complete. This token is valid for one sign-in attempt.',
    error: 'The challenge could not load. Refresh it and try again.',
    expired: 'The challenge expired. Refresh it to continue.',
  }[status]

  return (
    <>
      <altcha-widget
        ref={widgetRef}
        challenge={CAPTCHA_CHALLENGE_URL}
        auto="onload"
        workers={2}
        language="en"
        style={{
          '--altcha-max-width': '100%',
          '--altcha-border-radius': '10px',
          '--altcha-color-base': 'light-dark(#fffaf3, #17141d)',
          '--altcha-color-base-content': 'light-dark(#2c211c, #f3ece4)',
          '--altcha-border-color': 'light-dark(#d9c7b5, #4a3b36)',
          '--altcha-color-primary': '#ff8f0c',
          '--altcha-color-primary-content': '#171219',
        }}
      />
      <p className={`flex items-start gap-2 text-xs leading-5 ${status === 'error' || status === 'expired' ? 'text-destructive' : 'text-muted-foreground'}`} aria-live="polite">
        {status === 'loading' || status === 'verifying' ? <LoaderCircle className="mt-0.5 size-3.5 shrink-0 animate-spin" /> : <ShieldCheck className="mt-0.5 size-3.5 shrink-0" />}
        {message}
      </p>
    </>
  )
}

export function CaptchaField({ resetKey, onChange }: { resetKey: number; onChange: (payload: string) => void }) {
  const [revision, setRevision] = useState(0)

  if (!apiIsConfigured) {
    return (
      <div className="grid gap-2">
        <span className="text-sm font-medium">Security check</span>
        <div className="flex items-start gap-3 rounded-lg border border-primary/30 bg-primary/5 p-3" role="status">
          <ShieldAlert className="mt-0.5 size-4 shrink-0 text-primary" />
          <div>
            <p className="text-sm font-medium">AWS backend not connected</p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              This preview cannot securely verify a CAPTCHA or sign in. Run <code className="font-mono text-foreground">./deploy.sh</code> to generate the API and Cognito configuration automatically.
            </p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-medium">Security check</span>
        <Button type="button" variant="ghost" size="sm" className="h-8 px-2 text-xs" onClick={() => { onChange(''); setRevision((value) => value + 1) }}>
          <RefreshCw className="size-3.5" />Refresh
        </Button>
      </div>
      <CaptchaWidget key={`${resetKey}-${revision}`} onChange={onChange} />
    </div>
  )
}
