import { useEffect, useState } from 'react'
import { useParams } from 'react-router'
import { AlertTriangle, Check, Clipboard, Download, ExternalLink, LoaderCircle, ShieldCheck, ShieldQuestion, X } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import type { ProofResponse } from '@/types'
import { Brand } from '@/components/Brand'
import { ThemeToggle } from '@/components/ThemeToggle'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'

export default function ProofPage() {
  const { id = '' } = useParams()
  const [data, setData] = useState<ProofResponse | null>(null)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    api.getProof(id).then(setData).catch((err) => setError(err instanceof Error ? err.message : 'Proof could not be loaded.'))
  }, [id])
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopied(true)
      toast.success('Proof link copied')
      window.setTimeout(() => setCopied(false), 2000)
    } catch { toast.error('Copy failed. Select the address in your browser instead.') }
  }
  const verification = data?.verification
  return (
    <div className="min-h-[100dvh] bg-muted/30 print:bg-white">
      <header className="no-print border-b bg-background"><div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6"><Brand /><ThemeToggle /></div></header>
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12 print:max-w-none print:p-0">
        {error ? <div className="rounded-xl border border-destructive/30 bg-background p-10 text-center"><AlertTriangle className="mx-auto size-9 text-destructive" /><h1 className="mt-4 font-display text-2xl font-semibold">Proof unavailable</h1><p className="mt-2 text-sm text-muted-foreground">{error}</p></div> : !data ? <div className="rounded-2xl border bg-background p-8"><Skeleton className="h-10 w-48" /><Skeleton className="mt-8 h-16 w-2/3" /><Skeleton className="mt-6 h-40 w-full" /><div className="mt-6 flex items-center gap-2 text-sm text-muted-foreground"><LoaderCircle className="size-4 animate-spin" />Verifying approval signature…</div></div> : <>
          <div className="no-print mb-5 flex flex-wrap justify-end gap-2"><Button variant="outline" className="min-h-11 gap-2" onClick={copy}>{copied ? <Check className="size-4" /> : <Clipboard className="size-4" />}{copied ? 'Copied' : 'Copy link'}</Button><Button variant="outline" className="min-h-11 gap-2" onClick={() => window.print()}><Download className="size-4" />Download as PDF</Button></div>
          <article className="certificate overflow-hidden rounded-2xl border bg-background print:rounded-none print:border-0">
            <div className={`flex flex-col gap-4 border-b p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8 ${verification?.status === 'VERIFIED' ? 'bg-primary text-primary-foreground' : verification?.status === 'TAMPERED' ? 'bg-destructive text-destructive-foreground' : 'bg-muted text-foreground'}`}>
              <div className="flex items-center gap-4">{verification?.status === 'VERIFIED' ? <ShieldCheck className="size-10" /> : verification?.status === 'TAMPERED' ? <X className="size-10" /> : <ShieldQuestion className="size-10" />}<div><p className="font-display text-2xl font-semibold">{verification?.status === 'VERIFIED' ? 'Verified ✓' : verification?.status === 'TAMPERED' ? 'Tampered ✗' : 'Signature unavailable'}</p><p className="mt-1 text-sm opacity-80">{verification?.message}</p></div></div><span className="font-mono text-xs uppercase tracking-[0.18em]">ProofTrail · Public record</span>
            </div>
            <div className="p-6 sm:p-10">
              <div className="flex flex-col justify-between gap-8 sm:flex-row">
                <div><p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Project proof · {data.proof.submissionId}</p><h1 className="mt-4 max-w-3xl font-display text-4xl font-semibold leading-tight tracking-[-0.045em] sm:text-5xl">{data.proof.title}</h1><p className="mt-4 text-base text-muted-foreground">Built by <span className="font-semibold text-foreground">{data.proof.studentName}</span></p></div>
                <div className="shrink-0 self-start rounded-lg border bg-white p-3"><QRCodeSVG value={window.location.href} size={116} level="M" marginSize={0} bgColor="#ffffff" fgColor="#0b0a10" /><p className="mt-2 text-center font-mono text-[9px] uppercase tracking-wider text-[#65594f]">Scan to reverify</p></div>
              </div>
              <p className="mt-8 max-w-3xl whitespace-pre-wrap text-sm leading-7 text-muted-foreground">{data.proof.description}</p>
              <section className="mt-10 border-y py-7"><div className="flex flex-wrap items-end justify-between gap-4"><div><p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Automated test evidence</p><h2 className="mt-2 font-display text-2xl font-semibold">{data.proof.testResults.status === 'PASSED' ? 'Tests passed' : data.proof.testResults.status === 'NOT_RUN' ? 'Tests not run' : 'Tests failed'}</h2></div><p className="text-sm text-muted-foreground">{data.proof.testResults.durationSeconds.toFixed(1)} seconds</p></div><div className="mt-6 grid grid-cols-3 gap-4"><div><p className="font-display text-3xl font-semibold text-primary print:text-orange-700">{data.proof.testResults.passed}</p><p className="text-xs text-muted-foreground">passed</p></div><div><p className="font-display text-3xl font-semibold">{data.proof.testResults.failed}</p><p className="text-xs text-muted-foreground">failed</p></div><div><p className="font-display text-3xl font-semibold">{data.proof.testResults.total}</p><p className="text-xs text-muted-foreground">total</p></div></div></section>
              <section className="mt-8 grid gap-8 lg:grid-cols-2"><div><p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">AI draft – mentor reviewed</p><p className="mt-3 whitespace-pre-wrap text-sm leading-7">{data.proof.aiSummary}</p><p className="mt-3 text-xs leading-5 text-muted-foreground">Reading assistance only. The named mentor made the approval decision.</p></div><div><p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Mentor sign-off</p><p className="mt-3 font-display text-xl font-semibold">{data.proof.mentorName}</p><blockquote className="mt-3 border-l-2 border-primary pl-4 text-sm leading-7 text-muted-foreground">“{data.proof.mentorComment}”</blockquote><p className="mt-3 text-xs text-muted-foreground">Approved {new Date(data.proof.approvedAt).toLocaleString()}</p></div></section>
              <section className="mt-10 rounded-lg bg-muted/50 p-4 font-mono text-[11px] leading-6 text-muted-foreground print:bg-white"><div className="grid gap-2 sm:grid-cols-[110px_1fr]"><span>Source</span>{data.proof.repo.startsWith('http') ? <a className="no-print break-all text-foreground underline-offset-4 hover:underline" href={data.proof.repo} target="_blank" rel="noreferrer">{data.proof.repo}<ExternalLink className="ml-1 inline size-3" /></a> : <span className="break-all text-foreground">{data.proof.repo}</span>}<span>Fingerprint</span><span className="break-all text-foreground">{data.proof.sourceHash}</span><span>Payload hash</span><span className="break-all text-foreground">{verification?.payloadHash ?? 'Not available'}</span><span>Algorithm</span><span className="text-foreground">{verification?.signatureAlgorithm ?? 'ECDSA_SHA_256'}</span></div></section>
            </div>
          </article>
          <p className="no-print mt-5 text-center text-xs leading-5 text-muted-foreground">Verification recomputes the canonical SHA-256 payload hash and asks AWS KMS to validate the stored asymmetric signature.</p>
        </>}
      </main>
    </div>
  )
}
