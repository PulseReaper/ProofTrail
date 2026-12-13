import { Link } from 'react-router'
import { ArrowLeft, FileQuestion } from 'lucide-react'
import { Brand } from '@/components/Brand'
import { Button } from '@/components/ui/button'

export default function NotFound() {
  return <main className="grid min-h-[100dvh] place-items-center bg-background p-6"><div className="text-center"><Brand /><FileQuestion className="mx-auto mt-16 size-10 text-primary" /><h1 className="mt-5 font-display text-4xl font-semibold tracking-tight">Trail not found</h1><p className="mt-3 text-muted-foreground">This page doesn’t exist, or the proof hasn’t been approved yet.</p><Button className="mt-8 gap-2" asChild><Link to="/"><ArrowLeft className="size-4" />Return home</Link></Button></div></main>
}
