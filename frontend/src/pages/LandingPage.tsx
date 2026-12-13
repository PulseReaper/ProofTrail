import { Link } from 'react-router'
import { ArrowRight, ArrowUpRight, Check, CheckCircle2, Code2, FileSignature, FlaskConical, LockKeyhole, Orbit, ScanLine, ShieldCheck, UserCheck } from 'lucide-react'
import { Brand } from '@/components/Brand'
import { ThemeToggle } from '@/components/ThemeToggle'
import { Button } from '@/components/ui/button'

const steps = [
  { icon: Code2, title: 'Submit the work', text: 'Connect a public GitHub repository or upload a 20 MB ZIP with the exact command that runs your tests.' },
  { icon: FlaskConical, title: 'Run the evidence', text: 'CodeBuild executes tests in a no-VPC, least-privilege sandbox with a hard ten-minute limit.' },
  { icon: UserCheck, title: 'Earn human sign-off', text: 'A mentor inspects source, logs, and a clearly labelled AI draft before approving or requesting changes.' },
  { icon: FileSignature, title: 'Share the proof', text: 'Recruiters open a public certificate and independently verify its KMS-backed approval signature.' },
]

const trail = ['Source locked', 'Tests executed', 'Mentor reviewed', 'KMS signed', 'Publicly verifiable']

export default function LandingPage() {
  return (
    <div className="min-h-[100dvh] overflow-x-hidden bg-background">
      <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[90rem] items-center justify-between px-4 sm:px-6 lg:px-10">
          <Brand />
          <nav className="flex items-center gap-1" aria-label="Main navigation">
            <a href="#how-it-works" className="hidden min-h-11 items-center rounded-full px-4 text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:inline-flex">How it works</a>
            <ThemeToggle />
            <Button variant="ghost" className="hidden min-h-11 sm:inline-flex" asChild><Link to="/login">Sign in</Link></Button>
            <Button className="min-h-11 px-5" asChild><Link to="/signup">Start a trail<ArrowUpRight className="size-4" /></Link></Button>
          </nav>
        </div>
      </header>

      <main>
        <section className="cosmic-hero relative overflow-hidden border-b">
          <div className="star-field pointer-events-none absolute inset-0 opacity-60" aria-hidden="true" />
          <div className="orbital-map hidden lg:block" aria-hidden="true" />
          <div className="relative mx-auto grid max-w-[90rem] items-center gap-16 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-[1.12fr_.88fr] lg:px-10 lg:py-28 xl:gap-24">
            <div className="relative z-10">
              <div className="mb-8 flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                <Orbit className="size-4 text-[oklch(var(--violet-500))]" />
                <span>Proof of skill</span><span className="h-px w-8 bg-primary" /><span>AWS CodeQuest</span>
              </div>
              <h1 className="max-w-4xl font-display text-[clamp(3.35rem,6.6vw,6.8rem)] font-semibold uppercase leading-[0.88] tracking-[-0.065em]">
                Don’t just say you built it.
                <span className="mt-4 block text-primary">Prove the trail.</span>
              </h1>
              <p className="mt-8 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">Real projects. Isolated test runs. Human mentor approval. One signed proof that recruiters can verify from anywhere.</p>
              <div className="mt-9 flex flex-col items-start gap-4 sm:flex-row sm:items-center">
                <Button size="lg" className="min-h-13 gap-2 rounded-full px-7 shadow-[0_0_32px_oklch(var(--orange-500)/0.18)]" asChild><Link to="/signup">Prove your first project<ArrowRight className="size-4" /></Link></Button>
                <a href="#example-proof" className="inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-medium underline-offset-4 hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><ScanLine className="size-4" />Inspect the evidence</a>
              </div>
              <div className="mt-11 grid max-w-xl grid-cols-3 gap-4 border-t pt-5 font-mono text-[9px] uppercase tracking-[0.13em] text-muted-foreground sm:text-[10px]">
                <span><strong className="mb-1 block font-display text-lg font-semibold tracking-normal text-foreground">10 min</strong>Sandbox limit</span>
                <span><strong className="mb-1 block font-display text-lg font-semibold tracking-normal text-foreground">KMS</strong>Signed approval</span>
                <span><strong className="mb-1 block font-display text-lg font-semibold tracking-normal text-foreground">0</strong>AI verdicts</span>
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-lg lg:mx-0">
              <div className="absolute -inset-8 -z-10 rounded-full bg-primary/10 blur-3xl" aria-hidden="true" />
              <div id="example-proof" className="proof-frame relative rounded-[1.75rem] border border-primary/25 bg-card/90 p-5 transition-transform duration-500 sm:p-7 lg:rotate-1 lg:hover:rotate-0" aria-label="Example ProofTrail test and approval interface">
                <div className="mb-6 flex items-start justify-between gap-4 border-b pb-5">
                  <div><p className="font-mono text-[9px] uppercase tracking-[0.2em] text-primary">Live evidence // PT-7A92F1</p><h2 className="mt-2 font-display text-xl font-semibold tracking-tight">Wildfire early-warning</h2><p className="mt-1 text-xs text-muted-foreground">Python · commit 7a92f1</p></div>
                  <ShieldCheck className="size-7 shrink-0 text-primary" />
                </div>
                <div className="space-y-5">
                  <div>
                    <div className="flex items-center justify-between gap-4"><span className="text-xs uppercase tracking-wider text-muted-foreground">Isolated test run</span><span className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary"><CheckCircle2 className="size-4" />18 passed</span></div>
                    <div className="mt-3 h-1 overflow-hidden rounded-full bg-muted"><div className="signal-line h-full w-full origin-left" /></div>
                  </div>
                  <div className="grid grid-cols-3 border-y py-5">
                    <div><p className="font-display text-3xl font-semibold">18</p><p className="font-mono text-[9px] uppercase tracking-widest text-muted-foreground">Passed</p></div>
                    <div className="border-l pl-5"><p className="font-display text-3xl font-semibold">0</p><p className="font-mono text-[9px] uppercase tracking-widest text-muted-foreground">Failed</p></div>
                    <div className="border-l pl-5"><p className="font-display text-3xl font-semibold">42<span className="text-base">s</span></p><p className="font-mono text-[9px] uppercase tracking-widest text-muted-foreground">Duration</p></div>
                  </div>
                  <div className="font-mono text-[11px] leading-6 text-muted-foreground"><p><span className="text-primary">✓</span> ingest satellite tile</p><p><span className="text-primary">✓</span> flag thermal anomaly</p><p><span className="text-primary">✓</span> reject stale observation</p><p className="mt-2 opacity-60">$ pytest -q · exit 0</p></div>
                  <div className="border-l-2 border-primary pl-4"><div className="mb-1 flex items-center gap-2 text-xs font-semibold"><UserCheck className="size-4 text-primary" />Mentor approved</div><p className="text-sm leading-6 text-muted-foreground">“Reproducible logic. Boundary cases covered. Evidence verified.”</p></div>
                </div>
                <div className="mt-6 flex items-center justify-between gap-3 border-t pt-5"><span className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">ECDSA · SHA-256</span><span className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground"><LockKeyhole className="size-3.5" />Verified</span></div>
              </div>
              <p className="mt-5 text-center font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground">One trail · every checkpoint accounted for</p>
            </div>
          </div>
        </section>

        <div className="overflow-hidden border-b bg-primary py-3 text-primary-foreground" aria-label="ProofTrail evidence sequence">
          <div className="marquee-track">
            {[0, 1].map((copy) => <div key={copy} className="flex shrink-0" aria-hidden={copy === 1}>{trail.map((item) => <span key={`${copy}-${item}`} className="flex items-center font-mono text-[10px] font-semibold uppercase tracking-[0.2em]"><span className="px-7">{item}</span><span className="text-lg">✦</span></span>)}</div>)}
          </div>
        </div>

        <section id="how-it-works" className="mx-auto grid max-w-[90rem] gap-12 px-4 py-20 sm:px-6 lg:grid-cols-[.78fr_1.22fr] lg:px-10 lg:py-28">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-primary">From commit to credential</p>
            <h2 className="mt-5 max-w-lg font-display text-4xl font-semibold leading-[1.02] tracking-[-0.045em] sm:text-5xl">Evidence with a clear chain of custody.</h2>
            <p className="mt-6 max-w-md text-base leading-7 text-muted-foreground">AI helps the mentor read the evidence. It never makes the final decision. Every approval names the human who stands behind it.</p>
            <div className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground"><span className="inline-flex items-center gap-1.5"><Check className="size-3.5 text-primary" />Private source storage</span><span className="inline-flex items-center gap-1.5"><Check className="size-3.5 text-primary" />Public verification</span></div>
          </div>
          <ol className="border-t">{steps.map((step, index) => <li key={step.title} className="group grid gap-4 border-b py-7 sm:grid-cols-[42px_1fr_auto] sm:items-start"><step.icon className={index === 2 ? 'size-5 text-[oklch(var(--violet-500))]' : 'size-5 text-primary'} /><div><h3 className="font-display text-2xl font-semibold tracking-tight transition-colors group-hover:text-primary">{step.title}</h3><p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">{step.text}</p></div><span className="hidden font-mono text-xs text-muted-foreground sm:block">0{index + 1} / 04</span></li>)}</ol>
        </section>

        <section className="border-y bg-muted/25">
          <div className="mx-auto grid max-w-[90rem] px-4 sm:px-6 md:grid-cols-3 lg:px-10">
            <div className="py-10 md:pr-8"><p className="font-mono text-[10px] uppercase tracking-[0.2em] text-primary">01 / Isolation</p><h3 className="mt-3 font-display text-2xl font-semibold">Contained by default</h3><p className="mt-3 text-sm leading-6 text-muted-foreground">Small compute, no VPC, no DynamoDB credentials, and S3 writes limited to the run’s evidence prefix.</p></div>
            <div className="border-y py-10 md:border-x md:border-y-0 md:px-8"><p className="font-mono text-[10px] uppercase tracking-[0.2em] text-primary">02 / Accountability</p><h3 className="mt-3 font-display text-2xl font-semibold">A human signs off</h3><p className="mt-3 text-sm leading-6 text-muted-foreground">The signed record names the mentor, their comment, the test counts, and the exact source fingerprint.</p></div>
            <div className="py-10 md:pl-8"><p className="font-mono text-[10px] uppercase tracking-[0.2em] text-primary">03 / Portability</p><h3 className="mt-3 font-display text-2xl font-semibold">Proof that travels</h3><p className="mt-3 text-sm leading-6 text-muted-foreground">A public URL, QR code, and print-ready certificate make the evidence simple to share and recheck.</p></div>
          </div>
        </section>

        <section className="mx-auto max-w-[90rem] px-4 py-20 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-[2rem] bg-primary px-7 py-12 text-primary-foreground sm:px-12 lg:flex lg:items-center lg:justify-between lg:gap-10">
            <div className="absolute -right-20 -top-32 size-80 rounded-full border border-[oklch(var(--violet-500)/0.45)]" aria-hidden="true" />
            <div className="absolute -right-4 -top-16 size-48 rounded-full border border-black/20" aria-hidden="true" />
            <div className="relative"><p className="font-mono text-[10px] uppercase tracking-[0.22em] opacity-70">Your work already exists</p><h2 className="mt-4 max-w-3xl font-display text-4xl font-semibold leading-none tracking-[-0.045em] sm:text-5xl">Give it evidence that travels.</h2></div>
            <Button size="lg" variant="secondary" className="relative mt-8 min-h-13 shrink-0 gap-2 rounded-full px-7 lg:mt-0" asChild><Link to="/signup">Create your ProofTrail<ArrowUpRight className="size-4" /></Link></Button>
          </div>
        </section>
      </main>
      <footer className="border-t"><div className="mx-auto flex max-w-[90rem] flex-col gap-4 px-4 py-8 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-10"><Brand /><p>Built for AWS CodeQuest · Proof of Skill</p><Link to="/login" className="inline-flex min-h-11 items-center text-foreground underline-offset-4 hover:text-primary hover:underline">Student & mentor sign in</Link></div></footer>
    </div>
  )
}
