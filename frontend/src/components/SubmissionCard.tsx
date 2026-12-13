import { useState } from 'react'
import { Link } from 'react-router'
import { ChevronDown, ExternalLink, FileCheck2, FlaskConical, Github, RotateCcw } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import type { Submission } from '@/types'
import { StatusBadge } from '@/components/StatusBadge'
import { ProgressTimeline } from '@/components/ProgressTimeline'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'

export function SubmissionCard({ submission, onChanged }: { submission: Submission; onChanged: () => void }) {
  const [open, setOpen] = useState(false)
  const [retrying, setRetrying] = useState(false)
  const retry = async () => {
    setRetrying(true)
    try {
      if (submission.sourceType === 'zip') throw new Error('For a changed ZIP, create a new submission so the new file gets its own hash.')
      await api.startTesting(submission.submissionId)
      toast.success('Tests restarted')
      onChanged()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not restart tests')
    } finally { setRetrying(false) }
  }
  return (
    <Card className="overflow-hidden transition-transform duration-200 hover:-translate-y-0.5">
      <CardContent className="p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="mb-2 flex flex-wrap items-center gap-2"><StatusBadge status={submission.status} /><span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{submission.submissionId.slice(0, 8)}</span></div>
            <h2 className="font-display text-xl font-semibold tracking-tight">{submission.title}</h2>
            <p className="mt-1 line-clamp-2 max-w-2xl text-sm leading-6 text-muted-foreground">{submission.description}</p>
          </div>
          <span className="shrink-0 text-xs text-muted-foreground">{new Date(submission.updatedAt).toLocaleString()}</span>
        </div>
        <div className="my-6"><ProgressTimeline status={submission.status} /></div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t pt-4 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5"><FlaskConical className="size-3.5" />{submission.testStatus === 'NOT_RUN' ? 'Tests not run' : `${submission.testsPassed} passed · ${submission.testsFailed} failed`}</span>
          <span className="inline-flex items-center gap-1.5"><Github className="size-3.5" />{submission.sourceType === 'repo' ? 'GitHub source' : 'ZIP source'}</span>
          <code className="max-w-full truncate rounded bg-muted px-1.5 py-0.5">{submission.testCommand}</code>
        </div>
        <Collapsible open={open} onOpenChange={setOpen} className="mt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CollapsibleTrigger asChild><Button variant="ghost" size="sm" className="min-h-11 gap-2 px-0">Evidence details<ChevronDown className={`size-4 transition-transform ${open ? 'rotate-180' : ''}`} /></Button></CollapsibleTrigger>
            <div className="flex flex-wrap gap-2">
              {(submission.status === 'TESTS_FAILED' || submission.status === 'CHANGES_REQUESTED') && <Button variant="outline" size="sm" className="min-h-11 gap-2" disabled={retrying} onClick={retry}><RotateCcw className="size-3.5" />{submission.sourceType === 'zip' ? 'New ZIP required' : 'Run again'}</Button>}
              {submission.status === 'APPROVED' && <Button size="sm" className="min-h-11 gap-2" asChild><Link to={`/proof/${submission.submissionId}`}><FileCheck2 className="size-4" />Open proof<ExternalLink className="size-3.5" /></Link></Button>}
            </div>
          </div>
          <CollapsibleContent className="space-y-4 border-t pt-4 data-[state=open]:animate-accordion-down data-[state=closed]:animate-accordion-up">
            {submission.mentorComment && <div><p className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Mentor feedback · {submission.mentorName}</p><p className="text-sm leading-6">{submission.mentorComment}</p></div>}
            {submission.aiSummary && <div><p className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">AI draft – mentor reviewed</p><p className="text-sm leading-6">{submission.aiSummary}</p>{submission.aiSummaryError && <p className="mt-2 text-xs text-amber-600 dark:text-amber-300">{submission.aiSummaryError}</p>}</div>}
            {submission.testLogExcerpt && <details className="group"><summary className="min-h-11 cursor-pointer text-sm font-medium">Test log excerpt</summary><pre className="mt-2 max-h-64 overflow-auto rounded-lg bg-[#0b0a10] p-4 text-xs leading-5 text-[#eee5dc]">{submission.testLogExcerpt}</pre></details>}
            {submission.repoUrl && <a href={submission.repoUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 text-sm text-primary underline-offset-4 hover:underline">View repository<ExternalLink className="size-3.5" /></a>}
          </CollapsibleContent>
        </Collapsible>
      </CardContent>
    </Card>
  )
}
