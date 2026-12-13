import { Skeleton } from '@/components/ui/skeleton'

export function SubmissionSkeletons({ count = 3 }: { count?: number }) {
  return <div className="space-y-4" aria-label="Loading submissions">{Array.from({ length: count }, (_, index) => <div key={index} className="rounded-xl border p-6"><div className="flex justify-between gap-4"><div className="w-full space-y-3"><Skeleton className="h-5 w-24" /><Skeleton className="h-7 w-2/3" /><Skeleton className="h-4 w-full" /></div><Skeleton className="hidden h-4 w-28 sm:block" /></div><Skeleton className="mt-8 h-8 w-full" /></div>)}</div>
}
