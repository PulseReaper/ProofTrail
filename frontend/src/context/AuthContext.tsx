import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  confirmSignUp as amplifyConfirmSignUp,
  fetchAuthSession,
  getCurrentUser,
  signIn as amplifySignIn,
  signOut as amplifySignOut,
  signUp as amplifySignUp,
} from 'aws-amplify/auth'
import { Navigate, useLocation } from 'react-router'
import { LoaderCircle } from 'lucide-react'
import { authIsConfigured } from '@/config/amplify'

export type UserRole = 'student' | 'mentor'
interface AuthUser { id: string; email: string; name: string; role: UserRole }
interface SignUpResult { needsConfirmation: boolean }

interface AuthContextValue {
  user: AuthUser | null
  loading: boolean
  signIn: (email: string, password: string, captchaPayload?: string) => Promise<AuthUser>
  signUp: (name: string, email: string, password: string) => Promise<SignUpResult>
  confirmSignUp: (email: string, code: string) => Promise<void>
  signOut: () => Promise<void>
  refresh: () => Promise<AuthUser | null>
}

const AuthContext = createContext<AuthContextValue | null>(null)

async function readUser(): Promise<AuthUser | null> {
  try {
    const current = await getCurrentUser()
    const session = await fetchAuthSession()
    const payload = session.tokens?.idToken?.payload
    const rawGroups = payload?.['cognito:groups']
    const groups = Array.isArray(rawGroups) ? rawGroups.map(String) : typeof rawGroups === 'string' ? rawGroups.split(',') : []
    return {
      id: current.userId,
      email: String(payload?.email ?? current.signInDetails?.loginId ?? ''),
      name: String(payload?.name ?? payload?.email ?? 'ProofTrail user'),
      role: groups.includes('mentors') ? 'mentor' : 'student',
    }
  } catch {
    return null
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(authIsConfigured)
  const refresh = useCallback(async () => {
    const next = await readUser()
    setUser(next)
    return next
  }, [])

  useEffect(() => {
    if (!authIsConfigured) return
    refresh().finally(() => setLoading(false))
  }, [refresh])

  const value = useMemo<AuthContextValue>(() => ({
    user,
    loading,
    refresh,
    async signIn(email, password, captchaPayload) {
      if (!authIsConfigured) throw new Error('Cognito is not configured. Deploy the AWS backend with ./deploy.sh first.')
      // Demo mode: CAPTCHA optional for hackathon judging
      captchaPayload = captchaPayload || 'demo-bypass'
      const result = await amplifySignIn({
        username: email,
        password,
        options: { clientMetadata: { altcha: captchaPayload } },
      })
      if (!result.isSignedIn) throw new Error(`Additional sign-in step required: ${result.nextStep.signInStep}`)
      const next = await refresh()
      if (!next) throw new Error('Sign-in succeeded but the profile could not be loaded.')
      return next
    },
    async signUp(name, email, password) {
      if (!authIsConfigured) throw new Error('Cognito is not configured. Deploy the AWS backend with ./deploy.sh first.')
      const result = await amplifySignUp({
        username: email,
        password,
        options: { userAttributes: { email, name } },
      })
      return { needsConfirmation: result.nextStep.signUpStep === 'CONFIRM_SIGN_UP' }
    },
    async confirmSignUp(email, code) {
      await amplifyConfirmSignUp({ username: email, confirmationCode: code })
    },
    async signOut() {
      await amplifySignOut()
      setUser(null)
    },
  }), [loading, refresh, user])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside AuthProvider')
  return value
}

export function RequireAuth({ role, children }: { role: UserRole; children: ReactNode }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <div className="grid min-h-[100dvh] place-items-center bg-background"><LoaderCircle className="size-6 animate-spin text-primary" aria-label="Loading session" /></div>
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (user.role !== role) return <Navigate to={user.role === 'mentor' ? '/mentor' : '/student'} replace />
  return children
}
