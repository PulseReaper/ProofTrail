import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { ClipboardCheck, RefreshCw, Search } from 'lucide-react'
import { api } from '@/lib/api'
import type { Submission, SubmissionStatus } from '@/types'
import { AppHeader } from '@/components/AppHeader'
import { StatusBadge } from '@/components/StatusBadge'
import { SubmissionSkeletons } from '@/components/LoadingSkeletons'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

export default function MentorDashboard() {
  const [submissions, setSubmissions] = useState<Submission[]>([])
  const [filter, setFilter] = useState('AWAITING_MENTOR')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const navigate = useNavigate()
  const load = useCallback(async () => {
    setLoading(true)
    try {
      const result = await api.listMentorSubmissions(filter === 'ALL' ? undefined : filter)
      setSubmissions(result.submissions)
      setError('')
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not load the review queue.') }
    finally { setLoading(false) }
  }, [filter])
  useEffect(() => { load() }, [load])
  const visible = useMemo(() => submissions.filter((item) => `${item.title} ${item.studentName}`.toLowerCase().includes(search.toLowerCase())), [search, submissions])

  return (
    <div className="min-h-[100dvh] bg-background">
      <AppHeader />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <div className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between"><div><p className="font-mono text-[10px] uppercase tracking-[0.18em] text-primary">Mentor workspace</p><h1 className="mt-2 font-display text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">Review queue</h1><p className="mt-2 text-sm text-muted-foreground">Inspect the evidence. Your decision is the verdict, never the AI draft.</p></div><Button variant="outline" className="min-h-11 gap-2 self-start" onClick={load} disabled={loading}><RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} />Refresh</Button></div>
        <div className="mb-5 flex flex-col gap-3 sm:flex-row"><div className="relative flex-1"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search project or student" aria-label="Search review queue" className="h-11 pl-9" /></div><Select value={filter} onValueChange={setFilter}><SelectTrigger className="h-11 w-full sm:w-56" aria-label="Filter by status"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="AWAITING_MENTOR">Awaiting mentor</SelectItem><SelectItem value="ALL">All statuses</SelectItem><SelectItem value="TESTING">Testing</SelectItem><SelectItem value="APPROVED">Approved</SelectItem><SelectItem value="CHANGES_REQUESTED">Changes requested</SelectItem><SelectItem value="TESTS_FAILED">Tests failed</SelectItem></SelectContent></Select></div>
        {loading ? <SubmissionSkeletons count={2} /> : error ? <div className="rounded-xl border border-destructive/30 p-8 text-center"><p>{error}</p><Button variant="outline" className="mt-4" onClick={load}>Try again</Button></div> : visible.length === 0 ? <div className="grid min-h-72 place-items-center rounded-xl border border-dashed p-8 text-center"><div><ClipboardCheck className="mx-auto size-8 text-primary" /><h2 className="mt-4 font-display text-2xl font-semibold">Queue clear</h2><p className="mt-2 text-sm text-muted-foreground">No submissions match this view. Try another status or search.</p></div></div> : <div className="overflow-x-auto rounded-xl border"><Table><TableHeader><TableRow><TableHead>Project</TableHead><TableHead>Student</TableHead><TableHead>Tests</TableHead><TableHead>Status</TableHead><TableHead>Updated</TableHead><TableHead><span className="sr-only">Open</span></TableHead></TableRow></TableHeader><TableBody>{visible.map((item) => <TableRow key={item.submissionId} className="cursor-pointer" tabIndex={0} onClick={() => navigate(`/mentor/submissions/${item.submissionId}`)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') navigate(`/mentor/submissions/${item.submissionId}`) }}><TableCell className="max-w-64"><p className="truncate font-medium">{item.title}</p><code className="text-xs text-muted-foreground">{item.submissionId.slice(0, 8)}</code></TableCell><TableCell>{item.studentName}</TableCell><TableCell className="whitespace-nowrap text-sm">{item.testStatus === 'NOT_RUN' ? 'Not run' : `${item.testsPassed} / ${item.testsTotal} passed`}</TableCell><TableCell><StatusBadge status={item.status as SubmissionStatus} /></TableCell><TableCell className="whitespace-nowrap text-sm text-muted-foreground">{new Date(item.updatedAt).toLocaleDateString()}</TableCell><TableCell><Button variant="ghost" size="sm" className="min-h-11" onClick={(e) => { e.stopPropagation(); navigate(`/mentor/submissions/${item.submissionId}`) }}>Review</Button></TableCell></TableRow>)}</TableBody></Table></div>}
      </main>
    </div>
  )
}
