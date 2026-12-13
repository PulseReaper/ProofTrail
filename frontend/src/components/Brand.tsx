import { Link } from 'react-router'
import { GitBranch, ShieldCheck } from 'lucide-react'
import { cn } from '@/lib/utils'

export function Brand({ href = '/', inverse = false }: { href?: string; inverse?: boolean }) {
  return (
    <Link to={href} className={cn('group inline-flex min-h-11 items-center gap-2.5 rounded-md font-display text-lg font-semibold tracking-[-0.03em] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', inverse && 'text-white')}>
      <span className="relative grid size-7 place-items-center">
        <GitBranch className="size-6 text-primary transition-transform duration-200 group-hover:-translate-y-0.5" strokeWidth={2.2} />
        <ShieldCheck className="absolute -bottom-1 -right-1 size-3.5 rounded-full bg-background text-foreground" strokeWidth={2.4} />
      </span>
      ProofTrail
    </Link>
  )
}
