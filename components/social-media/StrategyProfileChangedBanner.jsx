import Link from 'next/link'
import { AlertTriangle, Loader2 } from 'lucide-react'
import { changeLabel } from '@/lib/socialMedia/aiStrategy'

/**
 * Shown when the live Business Profile no longer matches the profile this strategy was generated from.
 * The strategy stays fully viewable; nothing is regenerated automatically — the user chooses.
 */
export function StrategyProfileChangedBanner({ changes = [], busy = false, onRegenerate }) {
  return (
    <div role="alert" data-testid="profile-changed" className="flex flex-col gap-3 rounded-card border border-fair-border bg-fair-surface p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-fair-surface text-fair-ink"><AlertTriangle className="h-4 w-4" /></span>
        <div>
          <p className="text-sm font-semibold text-fair-ink">Your Business Profile has changed since this strategy was generated.</p>
          {changes.length > 0 && (
            <p className="mt-0.5 text-sm text-fair-ink" data-testid="profile-changes">Changed: {changes.map(changeLabel).join(', ')}</p>
          )}
        </div>
      </div>
      <div className="flex shrink-0 gap-2">
        <Link href="/app/social-media/business-profile" className="rounded-control border border-fair-border bg-card px-3.5 py-2 text-sm font-semibold text-fair-ink transition-colors hover:bg-fair-surface">
          Review changes
        </Link>
        <button
          type="button"
          onClick={onRegenerate}
          disabled={busy}
          className="inline-flex items-center gap-2 rounded-control bg-ink px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-ink-hover disabled:cursor-not-allowed disabled:opacity-60"
        >
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}
          Regenerate strategy
        </button>
      </div>
    </div>
  )
}

export default StrategyProfileChangedBanner
