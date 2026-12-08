import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { PerformanceTable } from './PerformanceTable'

/** "Top-performing content" card wrapping the PerformanceTable. */
export function TopPerformingContent({ posts, ...rowHandlers }) {
  return (
    <div className="rounded-card border border-line bg-card p-5 ">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-foreground">Top-performing content</h2>
          <p className="mt-1 text-sm text-text-faint">Your best performing posts from the selected period.</p>
        </div>
        <Link
          href="/app/social-media/content-calendar"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-control border border-line bg-card px-3.5 py-2 text-sm font-semibold text-text-soft transition-colors hover:bg-surface-subtle"
        >
          View all content
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="mt-4">
        <PerformanceTable posts={posts} {...rowHandlers} />
      </div>
    </div>
  )
}

export default TopPerformingContent
