import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ArrowLeft, Check, ChevronDown, ExternalLink, FileWarning, FlaskConical, LoaderCircle, MessageSquareWarning, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import type { Submission } from '@/types'
import { AppHeader } from '@/components/AppHeader'
import { StatusBadge } from '@/components/StatusBadge'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'

export default function MentorDetail() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const [submission, setSubmission] = useState<Submission | null>(null)
  const [log, setLog] = useState('')
  const [comment, setComment] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    try {
      const result = await api.getSubmission(id)
      setSubmission(result.submission)
      if (result.submission.testLogUrl) {
        const response = await fetch(result.submission.testLogUrl)
        if (response.ok) setLog(await response.text())
        else setLog(result.submission.testLogExcerpt ?? 'The log URL could not be opened.')
      } else setLog(result.submission.testLogExcerpt ?? 'No test log is available for this submission.')
      setError('')
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not load the submission.') }
    finally { setLoading(false) }
  }, [id])
  useEffect(() => { load() }, [load])

  const decide = async (decision: 'approve' | 'request_changes') => {
    if (comment.trim().length < 3) return toast.error('Add a specific review comment first.')
    setBusy(true)
    try {
      const result = await api.review(id, decision, comment.trim())
      if (decision === 'approve') {
        toast.success('Proof approved', { description: result.signingStatus === 'SIGNED' ? 'The KMS signature is attached.' : 'Approved without a signature; verification will show unavailable.' })
        if (result.proofPath) navigate(result.proofPath)
      } else {
        toast.success('Changes requested', { description: 'The student can now see your feedback.' })
        navigate('/mentor')
      }
    } catch (err) { toast.error('Could not save the decision', { description: err instanceof Error ? err.message : 'Try again.' }) }
    finally { setBusy(false) }
  }

  return (
    <div className="min-h-[100dvh] bg-background">
      <AppHeader />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <Button variant="ghost" className="mb-6 min-h-11 gap-2 px-0" asChild><Link to="/mentor"><ArrowLeft className="size-4" />Back to queue</Link></Button>
        {loading ? <div className="space-y-5"><Skeleton className="h-12 w-2/3" /><Skeleton className="h-40 w-full" /><Skeleton className="h-80 w-full" /></div> : error || !submission ? <div className="rounded-xl border border-destructive/30 p-8 text-center"><FileWarning className="mx-auto size-8 text-destructive" /><p className="mt-4">{error || 'Submission not found.'}</p><Button variant="outline" className="mt-5" onClick={load}>Try again</Button></div> : <>
          <div className="flex flex-col gap-4 border-b pb-7 sm:flex-row sm:items-start sm:justify-between"><div><div className="mb-3 flex flex-wrap items-center gap-2"><StatusBadge status={submission.status} /><span className="font-mono text-xs text-muted-foreground">{submission.submissionId}</span></div><h1 className="font-display text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">{submission.title}</h1><p className="mt-2 text-sm text-muted-foreground">Submitted by {submission.studentName} · {new Date(submission.createdAt).toLocaleString()}</p></div>{submission.repoUrl && <Button variant="outline" className="min-h-11 gap-2 self-start" asChild><a href={submission.repoUrl} target="_blank" rel="noreferrer">Open source<ExternalLink className="size-4" /></a></Button>}</div>
          <div className="grid gap-8 py-8 lg:grid-cols-[1.25fr_.75fr]">
            <div className="space-y-8">
              <section><h2 className="font-display text-xl font-semibold">Project brief</h2><p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-muted-foreground">{submission.description}</p><div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground"><span>Source: {submission.sourceType}</span><span>Command: <code className="text-foreground">{submission.testCommand}</code></span>{submission.commitHash && <span className="max-w-full truncate">Fingerprint: <code>{submission.commitHash}</code></span>}</div></section>
              <section className="border-t pt-6"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="flex items-center gap-2 font-display text-xl font-semibold"><FlaskConical className="size-5 text-primary" />Test evidence</h2><span className="text-sm text-muted-foreground">{submission.testDurationSeconds != null ? `${submission.testDurationSeconds.toFixed(1)} seconds` : 'Duration unavailable'}</span></div><div className="mt-5 grid grid-cols-3 gap-3 border-y py-5"><div><p className="font-display text-3xl font-semibold text-primary">{submission.testsPassed}</p><p className="text-xs text-muted-foreground">passed</p></div><div><p className="font-display text-3xl font-semibold">{submission.testsFailed}</p><p className="text-xs text-muted-foreground">failed</p></div><div><p className="font-display text-3xl font-semibold">{submission.testsTotal}</p><p className="text-xs text-muted-foreground">total</p></div></div><Collapsible defaultOpen className="mt-4"><CollapsibleTrigger asChild><Button variant="outline" className="min-h-11 w-full justify-between">Test logs<ChevronDown className="size-4" /></Button></CollapsibleTrigger><CollapsibleContent><pre tabIndex={0} className="mt-3 max-h-[30rem] overflow-auto rounded-lg bg-[#0b0a10] p-4 font-mono text-xs leading-5 text-[#eee5dc] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{log || 'Loading log…'}</pre></CollapsibleContent></Collapsible></section>
            </div>
            <aside className="space-y-8">
              <section className="rounded-xl border bg-muted/30 p-5"><div className="flex items-center gap-2"><Sparkles className="size-4 text-primary" /><h2 className="text-sm font-semibold">AI draft – mentor reviewed</h2></div><p className="mt-4 whitespace-pre-wrap text-sm leading-7">{submission.aiSummary || 'No AI draft is available. Review the source and logs directly.'}</p>{submission.aiSummaryError && <p className="mt-3 border-t pt-3 text-xs leading-5 text-amber-700 dark:text-amber-300">{submission.aiSummaryError}</p>}<p className="mt-4 text-xs leading-5 text-muted-foreground">This is reading assistance, not a score or approval.</p></section>
              {submission.status === 'AWAITING_MENTOR' ? <section><Label htmlFor="review-comment" className="font-display text-lg font-semibold">Your review comment</Label><Textarea id="review-comment" value={comment} onChange={(e) => setComment(e.target.value)} rows={6} maxLength={2000} className="mt-3" placeholder="Name the evidence you checked and explain your decision." /><p className="mt-1 text-right text-xs text-muted-foreground">{comment.length}/2,000</p><div className="mt-4 grid gap-3"><AlertDialog><AlertDialogTrigger asChild><Button className="min-h-12 gap-2" disabled={busy || comment.trim().length < 3}><Check className="size-4" />Approve & sign proof</Button></AlertDialogTrigger><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Approve this project?</AlertDialogTitle><AlertDialogDescription>This creates the public proof using the current source fingerprint, test results, AI draft, your identity, and this comment. Signing depends on the KMS feature flag.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel className="min-h-11">Keep reviewing</AlertDialogCancel><AlertDialogAction className="min-h-11" onClick={() => decide('approve')} disabled={busy}>{busy ? <LoaderCircle className="size-4 animate-spin" /> : null}Approve project</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog><Button variant="outline" className="min-h-12 gap-2" disabled={busy || comment.trim().length < 3} onClick={() => decide('request_changes')}><MessageSquareWarning className="size-4" />Request changes</Button></div></section> : <section className="border-t pt-6"><h2 className="font-display text-lg font-semibold">Review recorded</h2><p className="mt-3 text-sm leading-7 text-muted-foreground">{submission.mentorComment || 'No review comment.'}</p>{submission.status === 'APPROVED' && <Button className="mt-5" asChild><Link to={`/proof/${submission.submissionId}`}>Open public proof</Link></Button>}</section>}
            </aside>
          </div>
        </>}
      </main>
    </div>
  )
}
