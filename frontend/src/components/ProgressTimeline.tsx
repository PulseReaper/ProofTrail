import { Check, Circle, LoaderCircle } from 'lucide-react'
import type { SubmissionStatus } from '@/types'
import { cn } from '@/lib/utils'

const stages = [
  { label: 'Submitted', statuses: ['SUBMITTED', 'TESTING', 'AWAITING_MENTOR', 'TESTS_FAILED', 'APPROVED', 'CHANGES_REQUESTED'] },
  { label: 'Tests', statuses: ['AWAITING_MENTOR', 'APPROVED', 'CHANGES_REQUESTED'] },
  { label: 'Mentor review', statuses: ['APPROVED', 'CHANGES_REQUESTED'] },
  { label: 'Proof', statuses: ['APPROVED'] },
]

export function ProgressTimeline({ status }: { status: SubmissionStatus }) {
  const order = ['SUBMITTED', 'TESTING', 'AWAITING_MENTOR', 'APPROVED']
  const current = status === 'TESTS_FAILED' ? 1 : status === 'CHANGES_REQUESTED' ? 2 : Math.max(0, order.indexOf(status))
  return (
    <ol className="grid grid-cols-4 gap-1" aria-label={`Submission progress: ${status.toLowerCase().replaceAll('_', ' ')}`}>
      {stages.map((stage, index) => {
        const complete = stage.statuses.includes(status) && !(status === 'CHANGES_REQUESTED' && index === 3)
        const active = index === current && status !== 'APPROVED'
        return (
          <li key={stage.label} className="relative min-w-0">
            {index > 0 && <span className={cn('absolute right-[calc(50%+10px)] top-3 h-px w-[calc(100%-20px)] bg-border', complete && 'bg-primary/60')} aria-hidden="true" />}
            <div className="relative flex flex-col items-center gap-1.5 text-center">
              <span className={cn('grid size-6 place-items-center rounded-full border bg-background text-muted-foreground', complete && 'border-primary bg-primary text-primary-foreground', active && 'border-primary text-primary')}>
                {active && status === 'TESTING' ? <LoaderCircle className="size-3.5 animate-spin" /> : complete ? <Check className="size-3.5" /> : <Circle className="size-2" />}
              </span>
              <span className={cn('truncate text-[10px] text-muted-foreground sm:text-xs', (complete || active) && 'text-foreground')}>{stage.label}</span>
            </div>
          </li>
        )
      })}
    </ol>
  )
}
