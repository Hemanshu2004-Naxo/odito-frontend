"use client"

import { useState } from 'react'
import { Target, AlertCircle, Check, Loader2 } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'

/** Bottom-of-page "Strategy update" banner with a Review changes dialog and Apply action. */
export function StrategyUpdateBanner({ update, onApplied }) {
  const [dialogOpen, setDialogOpen] = useState(false)
  const [applyState, setApplyState] = useState('idle') // idle | applying | applied

  function handleApply() {
    if (applyState !== 'idle') return
    setApplyState('applying')
    setTimeout(() => {
      setApplyState('applied')
      onApplied?.()
    }, 1000)
  }

  return (
    <>
      <div className="flex flex-col gap-5 rounded-card border border-info-border bg-indigo-surface p-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-tile bg-indigo-surface text-indigo">
            <Target className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-indigo">{update.eyebrow}</p>
            <h2 className="mt-0.5 text-lg font-bold text-foreground">{update.title}</h2>
            <p className="mt-1 text-sm text-text-soft">{update.description}</p>
          </div>
        </div>

        <div className="flex flex-col gap-3 lg:w-[340px] lg:shrink-0">
          <div className="flex items-start gap-2.5 rounded-tile border border-poor-border bg-poor-surface p-3">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-poor-ink" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-poor-ink">{update.alertTitle}</p>
              <p className="text-xs text-poor-ink">{update.alertDescription}</p>
            </div>
          </div>

          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => setDialogOpen(true)}
              className="flex-1 rounded-control border border-line bg-card px-4 py-2.5 text-sm font-semibold text-text-soft transition-colors hover:bg-surface-subtle"
            >
              Review changes
            </button>
            <button
              type="button"
              onClick={handleApply}
              disabled={applyState !== 'idle'}
              className={`flex flex-1 items-center justify-center gap-2 rounded-control px-4 py-2.5 text-sm font-semibold text-white transition-colors disabled:cursor-not-allowed ${
                applyState === 'applied' ? 'bg-good' : 'bg-ink hover:bg-ink-hover  disabled:opacity-80'
              }`}
            >
              {applyState === 'applying' && <Loader2 className="h-4 w-4 animate-spin" />}
              {applyState === 'applied' && <Check className="h-4 w-4" />}
              {applyState === 'applied' ? 'Applied' : applyState === 'applying' ? 'Applying…' : 'Apply to next calendar'}
            </button>
          </div>
        </div>
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="border-line bg-card text-foreground sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-foreground">{update.title}</DialogTitle>
            <DialogDescription className="text-text-faint">
              Here&apos;s what would change if you apply this to next month&apos;s calendar.
            </DialogDescription>
          </DialogHeader>
          <ul className="flex flex-col gap-2.5">
            {update.reviewSummary.map((item) => (
              <li key={item} className="flex items-start gap-2.5 rounded-control bg-surface-subtle p-3 text-sm text-text-soft">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo" />
                {item}
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>
    </>
  )
}

export default StrategyUpdateBanner
