import { Check, CircleDashed, Clock3, FlaskConical, MessageSquareWarning, X } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import type { SubmissionStatus } from '@/types'
import { cn } from '@/lib/utils'

const statusMap: Record<SubmissionStatus, { label: string; className: string; icon: typeof Check }> = {
  SUBMITTED: { label: 'Submitted', className: 'border-slate-400/30 bg-slate-500/10 text-slate-600 dark:text-slate-300', icon: CircleDashed },
  TESTING: { label: 'Testing', className: 'border-sky-400/30 bg-sky-500/10 text-sky-700 dark:text-sky-300', icon: FlaskConical },
  AWAITING_MENTOR: { label: 'Awaiting mentor', className: 'border-amber-400/30 bg-amber-500/10 text-amber-700 dark:text-amber-300', icon: Clock3 },
  TESTS_FAILED: { label: 'Tests failed', className: 'border-red-400/30 bg-red-500/10 text-red-700 dark:text-red-300', icon: X },
  APPROVED: { label: 'Approved', className: 'border-orange-400/30 bg-orange-500/10 text-orange-700 dark:text-orange-300', icon: Check },
  CHANGES_REQUESTED: { label: 'Changes requested', className: 'border-orange-400/30 bg-orange-500/10 text-orange-700 dark:text-orange-300', icon: MessageSquareWarning },
}

export function StatusBadge({ status, className }: { status: SubmissionStatus; className?: string }) {
  const item = statusMap[status]
  const Icon = item.icon
  return <Badge variant="outline" className={cn('gap-1.5 whitespace-nowrap font-medium', item.className, className)}><Icon className={cn('size-3', status === 'TESTING' && 'animate-pulse')} />{item.label}</Badge>
}
