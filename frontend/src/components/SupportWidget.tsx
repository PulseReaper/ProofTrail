import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { BookOpen, LoaderCircle, LogIn, MessagesSquare, RotateCcw, Send, ShieldCheck, Sparkles } from 'lucide-react'
import { Link } from 'react-router'
import { useAuth } from '@/context/AuthContext'
import { api } from '@/lib/api'
import type { SupportMessage } from '@/types'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'

type DisplayMessage = SupportMessage & { source?: 'GENERATED' | 'FALLBACK' | 'GUIDE' }

const welcome: DisplayMessage = {
  role: 'assistant',
  source: 'GUIDE',
  content: 'Hi. I can help with submissions, test commands, evidence, public proofs, and mentor review. Never paste passwords, API keys, tokens, or private source code.',
}
const quickQuestions = ['How do I submit a project?', 'Why did my tests fail?', 'How does proof verification work?']

export function SupportWidget() {
  const { user, loading } = useAuth()
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<DisplayMessage[]>([welcome])
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setMessages([welcome])
    setDraft('')
    setError('')
  }, [user?.id])

  useEffect(() => {
    if (open) scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [busy, messages, open])

  const ask = async (question: string) => {
    const content = question.trim()
    if (!content || busy || !user) return
    const previous = messages
    const conversation: DisplayMessage[] = [...previous, { role: 'user', content }]
    setMessages(conversation)
    setDraft('')
    setError('')
    setBusy(true)
    try {
      const outgoing = conversation.slice(-8).map(({ role, content: messageContent }) => ({ role, content: messageContent }))
      const result = await api.supportChat(outgoing)
      setMessages([...conversation, { role: 'assistant', content: result.answer, source: result.status }])
    } catch (caught) {
      setMessages(previous)
      setDraft(content)
      setError(caught instanceof Error ? caught.message : 'Support is unavailable. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    void ask(draft)
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      void ask(draft)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="no-print fixed bottom-5 right-5 z-40 min-h-12 gap-2 border border-white/10 px-5 shadow-[0_12px_35px_rgba(0,0,0,.28)]" aria-label="Open ProofTrail support">
          <MessagesSquare className="size-4" />Support
        </Button>
      </DialogTrigger>
      <DialogContent className="no-print left-auto right-0 top-0 flex h-[100dvh] w-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none border-y-0 border-r-0 p-0 sm:max-w-md" showCloseButton>
        <DialogHeader className="border-b px-5 py-5 pr-12 text-left">
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.16em] text-primary"><Sparkles className="size-3.5" />ProofTrail assistance</div>
          <DialogTitle className="font-display text-2xl tracking-[-0.03em]">How can we help?</DialogTitle>
          <DialogDescription>Product guidance only. Mentors alone make review decisions.</DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="grid flex-1 place-items-center"><LoaderCircle className="size-6 animate-spin text-primary" aria-label="Checking your session" /></div>
        ) : !user ? (
          <div className="flex-1 overflow-y-auto px-5 py-6">
            <div className="border-l-2 border-primary pl-4">
              <h3 className="font-medium">Start with your account</h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">Students can create an account and confirm their email. Mentor accounts are provisioned by an administrator. Every sign-in requires a fresh, private ALTCHA security check.</p>
            </div>
            <Button asChild className="mt-6 min-h-11 w-full"><Link to="/login" onClick={() => setOpen(false)}><LogIn className="size-4" />Sign in for AI support</Link></Button>
            <div className="mt-8 space-y-5 text-sm">
              <details className="group border-b pb-4"><summary className="font-medium">Submitting a project</summary><p className="mt-2 leading-6 text-muted-foreground">After signing in, choose New submission and provide a public GitHub repository or a ZIP up to 20 MB, plus the exact test command.</p></details>
              <details className="group border-b pb-4"><summary className="font-medium">Viewing a public proof</summary><p className="mt-2 leading-6 text-muted-foreground">Recruiters do not sign in. Open an approved proof link to inspect its source fingerprint, test evidence, mentor approval, and KMS verification state.</p></details>
              <details className="group border-b pb-4"><summary className="font-medium">Sign-in trouble</summary><p className="mt-2 leading-6 text-muted-foreground">Confirm your email first. Refresh expired CAPTCHA challenges and enter the current password. No support agent will ask for that password.</p></details>
            </div>
          </div>
        ) : (
          <>
            <div ref={scrollRef} className="flex-1 space-y-5 overflow-y-auto px-5 py-5" aria-live="polite" aria-label="Support conversation">
              {messages.map((message, index) => (
                <div key={`${index}-${message.content.slice(0, 16)}`} className={message.role === 'user' ? 'ml-8' : 'mr-4'}>
                  <div className={`whitespace-pre-wrap text-sm leading-6 ${message.role === 'user' ? 'rounded-xl rounded-br-sm bg-primary px-4 py-3 text-primary-foreground' : 'border-l border-border pl-4 text-foreground'}`}>{message.content}</div>
                  {message.role === 'assistant' && <div className="mt-1.5 flex items-center gap-1.5 pl-4 text-[11px] text-muted-foreground">{message.source === 'GENERATED' ? <Sparkles className="size-3" /> : <BookOpen className="size-3" />}{message.source === 'GENERATED' ? 'Custom AI · product guide' : 'Built-in ProofTrail guide'}</div>}
                </div>
              ))}
              {busy && <div className="flex items-center gap-2 text-sm text-muted-foreground"><LoaderCircle className="size-4 animate-spin text-primary" />Checking the ProofTrail guide…</div>}
              {messages.length === 1 && !busy && <div className="space-y-2 pt-2">{quickQuestions.map((question) => <button key={question} type="button" onClick={() => void ask(question)} className="block min-h-10 w-full rounded-lg border px-3 py-2 text-left text-xs text-muted-foreground transition-colors hover:border-primary hover:text-foreground">{question}</button>)}</div>}
            </div>
            <div className="border-t p-4">
              {error && <p role="alert" className="mb-3 text-xs leading-5 text-destructive">{error}</p>}
              <form onSubmit={submit} className="space-y-3">
                <label htmlFor="support-question" className="sr-only">Ask ProofTrail support</label>
                <Textarea id="support-question" value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={handleKeyDown} maxLength={2000} rows={3} placeholder="Ask about tests, submissions, or proofs…" disabled={busy} className="max-h-36 min-h-20 resize-none" />
                <div className="flex items-center justify-between gap-3">
                  <Button type="button" variant="ghost" size="sm" disabled={busy || messages.length === 1} onClick={() => { setMessages([welcome]); setError('') }}><RotateCcw className="size-3.5" />Clear</Button>
                  <span className="text-[11px] text-muted-foreground">Enter to send · Shift+Enter for a line</span>
                  <Button type="submit" size="icon" className="size-10" disabled={busy || !draft.trim()} aria-label="Send support question"><Send className="size-4" /></Button>
                </div>
              </form>
              <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-4 text-muted-foreground"><ShieldCheck className="mt-0.5 size-3 shrink-0" />AI support is limited to 12 requests per hour and falls back to built-in guidance if unavailable.</p>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
