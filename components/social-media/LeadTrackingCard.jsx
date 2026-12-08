import { BarChart3, Link2 } from 'lucide-react'

/** "Lead tracking" card showing connected website-forms integration status. */
export function LeadTrackingCard({ tracking }) {
  return (
    <div className="rounded-card border border-line bg-card p-5 ">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-text-faint" />
          <h2 className="text-base font-bold text-foreground">Lead tracking</h2>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-good-border bg-good-surface px-2.5 py-0.5 text-xs font-semibold text-good-ink">
          {tracking.status}
        </span>
      </div>
      <p className="mt-1 text-sm text-text-faint">{tracking.description}</p>

      <div className="mt-4 flex items-center gap-3 rounded-tile border border-line bg-surface-subtle p-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-indigo-surface text-indigo">
          <Link2 className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-foreground">{tracking.integration.label}</p>
          <p className="text-xs text-text-faint">{tracking.integration.connectedNote}</p>
        </div>
        <span className="shrink-0 rounded-full border border-good-border bg-good-surface px-2 py-0.5 text-xs font-semibold text-good-ink">
          {tracking.integration.status}
        </span>
      </div>

      <p className="mt-3 text-xs text-text-faint">{tracking.footerNote}</p>
    </div>
  )
}

export default LeadTrackingCard
