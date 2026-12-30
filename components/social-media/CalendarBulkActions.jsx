"use client"

import { useState } from 'react'
import { CheckCircle2, Loader2, Palette, XCircle } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { useBulkCalendarActions } from '@/hooks/useSocialMediaAI'
import { describeApiError } from '@/lib/socialMedia/failureMessages'
import { formatPlanDate, stageOf } from '@/lib/socialMedia/contentCalendar'
import { pluralize } from '@/lib/pluralize'

const PRIMARY = 'inline-flex items-center gap-2 rounded-control bg-ink px-4 py-2 text-sm font-semibold text-white  hover:bg-ink-hover disabled:cursor-not-allowed disabled:opacity-60'
const SECONDARY = 'inline-flex items-center gap-2 rounded-control border border-line bg-card px-3.5 py-2 text-sm font-semibold text-text-soft  hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-60'

const DESIGN_STAGES = ['ready_for_design', 'design_out_of_date']

/**
 * Bulk actions over the calendar posts on screen: "Approve" and "Generate designs", for the SELECTED posts, or (nothing selected)
 * every post in the displayed scope (the current filter). Each opens a confirmation that lists exactly the posts it acts on and the
 * count, and every post left out with the reason - all decided by the server's preview, never guessed here. Approval and design are
 * separate clicks; the result is shown per post.
 */
export function CalendarBulkBar({ projectId, items, selected, onClearSelection }) {
  const bulk = useBulkCalendarActions(projectId)
  const [dialog, setDialog] = useState(null) // { kind: 'approve' | 'design', preview, result, error }
  const chosen = selected.size ? items.filter((i) => selected.has(i.id)) : items
  const scopeLabel = selected.size ? pluralize(selected.size, 'selected post') : 'the posts shown'
  const draftsInScope = chosen.filter((i) => stageOf(i) === 'draft').length
  const designableInScope = chosen.filter((i) => DESIGN_STAGES.includes(stageOf(i))).length
  const ids = chosen.filter((i) => !i.href).map((i) => i.id) // posts made outside the plan are not calendar posts

  function open(kind) {
    setDialog({ kind, preview: null, result: null, error: null })
    const preview = kind === 'approve' ? bulk.previewApprove : bulk.previewDesign
    preview.mutate(ids, {
      onSuccess: (data) => setDialog((d) => (d && d.kind === kind ? { ...d, preview: data } : d)),
      onError: (error) => setDialog((d) => (d ? { ...d, error: describeApiError(error, 'Could not check the posts.').message } : d)),
    })
  }

  function confirm() {
    const { kind, preview } = dialog
    if (kind === 'approve') {
      bulk.approve.mutate(preview.eligible.map((e) => ({ itemId: e.itemId, expectedRevision: e.revision })), {
        onSuccess: (data) => { setDialog((d) => ({ ...d, result: { kind, rows: data.results } })); onClearSelection?.() },
        onError: (error) => setDialog((d) => ({ ...d, error: describeApiError(error, 'Could not approve the posts.').message })),
      })
    } else {
      bulk.design.mutate([...new Set(preview.eligible.map((e) => e.itemId))], {
        onSuccess: (data) => { setDialog((d) => ({ ...d, result: { kind, queued: data.queued, skipped: data.skipped } })); onClearSelection?.() },
        onError: (error) => setDialog((d) => ({ ...d, error: describeApiError(error, 'Could not start the designs.').message })),
      })
    }
  }

  const loading = dialog && !dialog.preview && !dialog.error
  const running = bulk.approve.isPending || bulk.design.isPending
  const topic = (id) => items.find((i) => i.id === id)?.topic || 'Post'

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 rounded-tile border border-line bg-surface-subtle px-3 py-2" data-testid="bulk-bar">
        <span className="text-sm text-text-soft" data-testid="bulk-scope">{selected.size ? `${pluralize(selected.size, 'post')} selected` : `Acts on ${scopeLabel}`}</span>
        <button type="button" onClick={() => open('approve')} disabled={!draftsInScope || running} data-testid="bulk-approve" className={SECONDARY}>
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />{selected.size ? 'Approve selected' : `Approve all drafts (${draftsInScope})`}
        </button>
        <button type="button" onClick={() => open('design')} disabled={!designableInScope || running} data-testid="bulk-design" className={SECONDARY}>
          <Palette className="h-4 w-4" aria-hidden="true" />Generate designs
        </button>
        {selected.size > 0 && <button type="button" onClick={onClearSelection} className="text-sm font-semibold text-indigo hover:text-indigo" data-testid="bulk-clear">Clear selection</button>}
      </div>

      <Dialog open={!!dialog} onOpenChange={(o) => { if (!o && !running) setDialog(null) }}>
        <DialogContent className="max-h-[85vh] overflow-y-auto border-line bg-card text-foreground sm:max-w-lg" data-testid="bulk-dialog">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-foreground">{dialog?.kind === 'design' ? 'Generate designs' : 'Approve posts'}</DialogTitle>
            <DialogDescription className="text-sm text-text-soft">
              {dialog?.kind === 'design' ? 'Each design is made from the post\'s approved words. Approving designs is a separate step.' : 'Approving records exactly each post\'s caption and image text. Designs are not started.'}
            </DialogDescription>
          </DialogHeader>

          {loading && <p className="flex items-center gap-2 text-sm text-text-soft" data-testid="bulk-loading"><Loader2 className="h-4 w-4 animate-spin" />Checking the posts…</p>}
          {dialog?.error && <p role="alert" className="rounded-control border border-poor-border bg-poor-surface px-3 py-2 text-sm text-poor-ink" data-testid="bulk-error">{dialog.error}</p>}

          {dialog?.preview && !dialog.result && (
            <div className="flex flex-col gap-3">
              {dialog.preview.eligible.length > 0 ? (
                <div>
                  <p className="text-sm font-semibold text-foreground" data-testid="bulk-count">
                    {dialog.kind === 'design' ? `${pluralize(dialog.preview.posts, 'post')} will get a design` : `${pluralize(dialog.preview.eligible.length, 'post')} will be approved`}
                  </p>
                  <ul className="mt-1 flex flex-col gap-1 text-sm text-text-soft" data-testid="bulk-eligible">
                    {dialog.preview.eligible.map((e) => <li key={`${e.itemId}-${e.platform || ''}`}>{formatPlanDate(e.date)} · {e.topic}{e.regenerate ? ' (replaces the out-of-date design)' : ''}</li>)}
                  </ul>
                </div>
              ) : <p className="text-sm text-text-soft" data-testid="bulk-none">None of these posts can be {dialog.kind === 'design' ? 'designed' : 'approved'} now.</p>}
              {dialog.preview.excluded.length > 0 && (
                <div>
                  <p className="text-sm font-semibold text-foreground">Left out ({dialog.preview.excluded.length})</p>
                  <ul className="mt-1 flex flex-col gap-1 text-sm text-text-soft" data-testid="bulk-excluded">
                    {dialog.preview.excluded.map((e) => <li key={e.itemId}>{e.topic || topic(e.itemId)}: {e.reason}</li>)}
                  </ul>
                </div>
              )}
              {dialog.kind === 'design' && dialog.preview.credits && <p className="rounded-control bg-surface-subtle px-3 py-2 text-xs text-text-soft" data-testid="bulk-credits">{dialog.preview.credits.message}</p>}
              {dialog.kind === 'design' && dialog.preview.eligible.length > 1 && <p className="text-xs text-text-faint">Designs are made {dialog.preview.concurrency > 1 ? `${dialog.preview.concurrency} at a time` : 'one at a time'}; each post shows its progress in the calendar.</p>}
            </div>
          )}

          {dialog?.result?.kind === 'approve' && (
            <ul className="flex flex-col gap-1 text-sm" data-testid="bulk-results">
              {dialog.result.rows.map((r) => (
                <li key={r.itemId} className={`flex items-start gap-1.5 ${r.ok ? 'text-good-ink' : 'text-poor-ink'}`} data-testid={`bulk-result-${r.itemId}`}>
                  {r.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <XCircle className="mt-0.5 h-4 w-4 shrink-0" />}
                  <span>{r.topic || topic(r.itemId)}: {r.ok ? (r.alreadyApproved ? 'already approved' : 'approved') : (r.code === 'ITEM_CONFLICT' ? 'changed in another tab since you opened this. Open the post to review it.' : r.message)}</span>
                </li>
              ))}
            </ul>
          )}
          {dialog?.result?.kind === 'design' && (
            <div className="flex flex-col gap-1 text-sm" data-testid="bulk-results">
              <p className="text-good-ink">{pluralize(dialog.result.queued.length, 'design')} started. Each post shows &ldquo;Designing&rdquo; until it is ready for your review.</p>
              {dialog.result.skipped.map((s) => <p key={`${s.itemId}-${s.platform}`} className="text-text-soft">{s.topic}: {s.reason}</p>)}
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setDialog(null)} disabled={running} className={SECONDARY}>{dialog?.result ? 'Close' : 'Cancel'}</button>
            {dialog?.preview && !dialog.result && dialog.preview.eligible.length > 0 && (
              <button type="button" onClick={confirm} disabled={running} data-testid="bulk-confirm" className={PRIMARY}>
                {running && <Loader2 className="h-4 w-4 animate-spin" />}
                {dialog.kind === 'design' ? `Generate designs for ${pluralize(dialog.preview.posts, 'post')}` : `Approve ${pluralize(dialog.preview.eligible.length, 'post')}`}
              </button>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}

export default CalendarBulkBar
