import { useCallback, useEffect, useState } from 'react'
import { FilePlus2, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import type { Submission } from '@/types'
import { AppHeader } from '@/components/AppHeader'
import { NewSubmissionDialog } from '@/components/NewSubmissionDialog'
import { SubmissionCard } from '@/components/SubmissionCard'
import { SubmissionSkeletons } from '@/components/LoadingSkeletons'
import { Button } from '@/components/ui/button'

export default function StudentDashboard() {
  const [submissions, setSubmissions] = useState<Submission[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const load = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true)
    try {
      const result = await api.listStudentSubmissions()
      setSubmissions(result.submissions)
      setError('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load submissions.')
    } finally { setLoading(false) }
  }, [])
  useEffect(() => {
    load()
    const timer = window.setInterval(() => load(true), 6000)
    return () => window.clearInterval(timer)
  }, [load])

  return (
    <div className="min-h-[100dvh] bg-background">
      <AppHeader />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <div className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div><p className="font-mono text-[10px] uppercase tracking-[0.18em] text-primary">Student workspace</p><h1 className="mt-2 font-display text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">Your evidence trail</h1><p className="mt-2 text-sm leading-6 text-muted-foreground">Track tests, act on feedback, and share approved proofs.</p></div>
          <div className="flex flex-wrap gap-2"><Button variant="outline" className="min-h-11 gap-2" onClick={() => load()} disabled={loading}><RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} />Refresh</Button><NewSubmissionDialog onCreated={() => load()} /></div>
        </div>
        {loading && submissions.length === 0 ? <SubmissionSkeletons /> : error && submissions.length === 0 ? <div className="rounded-xl border border-destructive/30 p-8 text-center"><p className="font-medium">We couldn’t load your trail</p><p className="mt-2 text-sm text-muted-foreground">{error}</p><Button className="mt-5" variant="outline" onClick={() => { toast.info('Retrying'); load() }}>Try again</Button></div> : submissions.length === 0 ? <div className="grid min-h-80 place-items-center rounded-xl border border-dashed p-8 text-center"><div><FilePlus2 className="mx-auto size-8 text-primary" /><h2 className="mt-4 font-display text-2xl font-semibold">Start with real work</h2><p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">Submit a project you built. ProofTrail will run its tests and prepare the evidence for mentor review.</p><div className="mt-6"><NewSubmissionDialog onCreated={() => load()} /></div></div></div> : <div className="space-y-4">{submissions.map((submission) => <SubmissionCard key={submission.submissionId} submission={submission} onChanged={() => load()} />)}</div>}
      </main>
    </div>
  )
}
