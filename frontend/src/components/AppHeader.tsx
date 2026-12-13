import { LogOut, PanelTop } from 'lucide-react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Brand } from '@/components/Brand'
import { ThemeToggle } from '@/components/ThemeToggle'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/context/AuthContext'

export function AppHeader() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const logout = async () => {
    await signOut()
    toast.success('Signed out')
    navigate('/')
  }
  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-4">
          <Brand href={user?.role === 'mentor' ? '/mentor' : '/student'} />
          <span className="hidden items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground sm:inline-flex">
            <PanelTop className="size-3" />{user?.role} workspace
          </span>
        </div>
        <div className="flex items-center gap-1">
          <span className="mr-2 hidden max-w-44 truncate text-sm text-muted-foreground md:block">{user?.name}</span>
          <ThemeToggle />
          <Button variant="ghost" size="sm" onClick={logout} className="min-h-11 gap-2"><LogOut className="size-4" /><span className="hidden sm:inline">Sign out</span></Button>
        </div>
      </div>
    </header>
  )
}
