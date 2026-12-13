import { useState, type FormEvent } from 'react'
import { Archive, Github, LoaderCircle, Plus, UploadCloud } from 'lucide-react'
import { toast } from 'sonner'
import { api, sha256, uploadZip } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'

const MAX_ZIP_BYTES = 20 * 1024 * 1024

export function NewSubmissionDialog({ onCreated }: { onCreated: () => void }) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [sourceType, setSourceType] = useState<'repo' | 'zip'>('repo')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [repoUrl, setRepoUrl] = useState('')
  const [testCommand, setTestCommand] = useState('npm test')
  const [file, setFile] = useState<File | null>(null)

  const reset = () => {
    setTitle(''); setDescription(''); setRepoUrl(''); setTestCommand('npm test'); setFile(null); setSourceType('repo'); setBusy(null)
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (sourceType === 'zip') {
      if (!file) return toast.error('Choose a ZIP file to upload.')
      if (file.size > MAX_ZIP_BYTES) return toast.error('The ZIP must be 20 MB or smaller.')
    }
    setBusy('Creating submission')
    try {
      const created = await api.createSubmission({ title, description, testCommand, sourceType, ...(sourceType === 'repo' ? { repoUrl } : {}) })
      let zipHash: string | undefined
      if (sourceType === 'zip' && file) {
        if (!created.upload) throw new Error('Storage did not return an upload target.')
        setBusy('Computing ZIP fingerprint')
        zipHash = await sha256(file)
        setBusy('Uploading to private storage')
        await uploadZip(created.upload, file)
      }
      setBusy(sourceType === 'zip' ? 'Starting isolated tests' : 'Starting isolated tests')
      await api.startTesting(created.submission.submissionId, zipHash)
      toast.success('Submission created', { description: 'Your evidence trail has started.' })
      setOpen(false)
      reset()
      onCreated()
    } catch (error) {
      toast.error('Could not start the submission', { description: error instanceof Error ? error.message : 'Please try again.' })
      setBusy(null)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!busy) { setOpen(next); if (!next) reset() } }}>
      <DialogTrigger asChild><Button className="min-h-11 gap-2"><Plus className="size-4" />New submission</Button></DialogTrigger>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Start a proof trail</DialogTitle>
          <DialogDescription>Submit only your own project. Tests run in an isolated, ten-minute sandbox.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-5 pt-2">
          <div className="grid gap-2">
            <Label htmlFor="project-title">Project title</Label>
            <Input id="project-title" value={title} onChange={(e) => setTitle(e.target.value)} minLength={3} maxLength={120} required placeholder="Wildfire early-warning dashboard" />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="project-description">What did you build?</Label>
            <Textarea id="project-description" value={description} onChange={(e) => setDescription(e.target.value)} minLength={10} maxLength={5000} required rows={4} placeholder="Describe the problem, your implementation, and the engineering choices a reviewer should inspect." />
            <p className="text-right text-xs text-muted-foreground">{description.length}/5,000</p>
          </div>
          <div className="grid gap-3">
            <Label>Project source</Label>
            <Tabs value={sourceType} onValueChange={(value) => setSourceType(value as 'repo' | 'zip')}>
              <TabsList className="grid h-11 w-full grid-cols-2">
                <TabsTrigger value="repo" className="gap-2"><Github className="size-4" />Public GitHub repo</TabsTrigger>
                <TabsTrigger value="zip" className="gap-2"><Archive className="size-4" />ZIP upload</TabsTrigger>
              </TabsList>
            </Tabs>
            {sourceType === 'repo' ? (
              <Input type="url" aria-label="GitHub repository URL" value={repoUrl} onChange={(e) => setRepoUrl(e.target.value)} required placeholder="https://github.com/username/project" pattern="https://github\.com/.+/.+" />
            ) : (
              <label className="flex min-h-28 cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed bg-muted/30 p-5 text-center transition-colors hover:border-primary/60 hover:bg-muted/60 focus-within:ring-2 focus-within:ring-ring">
                <UploadCloud className="size-6 text-primary" />
                <span className="text-sm font-medium">{file ? file.name : 'Choose a project ZIP'}</span>
                <span className="text-xs text-muted-foreground">{file ? `${(file.size / 1024 / 1024).toFixed(2)} MB` : 'Maximum 20 MB · source files only'}</span>
                <input type="file" accept=".zip,application/zip" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
              </label>
            )}
          </div>
          <div className="grid gap-2">
            <Label htmlFor="test-command">Test command</Label>
            <Input id="test-command" value={testCommand} onChange={(e) => setTestCommand(e.target.value)} required maxLength={300} className="font-mono text-sm" placeholder="npm test or pytest" />
            <p className="text-xs text-muted-foreground">The command must install its own dependencies if needed, for example: <span className="font-mono">npm ci && npm test</span></p>
          </div>
          <div className="flex flex-col-reverse gap-3 border-t pt-5 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" className="min-h-11" disabled={Boolean(busy)} onClick={() => { setOpen(false); reset() }}>Cancel</Button>
            <Button type="submit" className="min-h-11 min-w-40 gap-2" disabled={Boolean(busy)}>
              {busy && <LoaderCircle className="size-4 animate-spin" />}{busy ?? 'Create & run tests'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
