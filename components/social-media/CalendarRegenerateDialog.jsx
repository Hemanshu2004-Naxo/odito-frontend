"use client"

import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { regenFieldsFor, REGEN_FIELD_LABELS } from '@/lib/socialMedia/calendarItemForm'

/**
 * "Regenerate this plan?" - asks which planning fields Odito may rewrite for ONE post. Fields the user has edited are never
 * pre-selected, and choosing one is an explicit, visible decision to replace it (the server enforces the same rule, so a
 * stale client cannot overwrite an edit by accident). It rewrites planning fields only: no caption, design or post is created.
 *
 * It also says, BEFORE the click, what happens to the plan's approval: an approved plan that is rewritten is no longer approved (the new content
 * has to be reviewed and approved again before a post can be made from it), unless a post already exists for it (then the post keeps its own
 * reviewed caption and the approval stays).
 */
export function CalendarRegenerateDialog({ editedFields = [], format = null, initialFields = null, approved = false, contentLinked = false, pending = false, error = null, onCancel, onConfirm }) {
  const REGEN_FIELDS = regenFieldsFor(format)
  // `initialFields` = a shortcut that asks for some fields only (e.g. "Write the slides"): an explicit choice, so an edited one is included
  const [selected, setSelected] = useState(() => (initialFields ? REGEN_FIELDS.filter((f) => initialFields.includes(f)) : REGEN_FIELDS.filter((f) => !editedFields.includes(f))))
  const overwrites = selected.filter((f) => editedFields.includes(f))

  const toggle = (field) => setSelected((prev) => (prev.includes(field) ? prev.filter((f) => f !== field) : REGEN_FIELDS.filter((f) => prev.includes(f) || f === field)))

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !pending) onCancel() }}>
      <DialogContent className="max-w-md border-line bg-card text-foreground" data-testid="regenerate-dialog">
        <DialogHeader>
          <DialogTitle className="text-foreground">Regenerate this plan?</DialogTitle>
          <DialogDescription className="text-text-faint">
            Odito writes new ideas for the fields you choose, for this post only. Nothing is created, scheduled or published.
          </DialogDescription>
        </DialogHeader>

        <fieldset className="grid grid-cols-1 gap-1.5 sm:grid-cols-2" disabled={pending}>
          <legend className="sr-only">Fields to regenerate</legend>
          {REGEN_FIELDS.map((field) => {
            const edited = editedFields.includes(field)
            return (
              <label key={field} className={`flex cursor-pointer items-start gap-2 rounded-control border px-3 py-2 text-sm ${selected.includes(field) ? (edited ? 'border-fair-border bg-fair-surface' : 'border-info-border bg-indigo-surface') : 'border-line bg-card'}`}>
                <input type="checkbox" checked={selected.includes(field)} onChange={() => toggle(field)} className="mt-0.5 h-4 w-4 accent-[var(--ink)]" />
                <span>
                  <span className="font-medium">{REGEN_FIELD_LABELS[field]}</span>
                  {edited && <span className="block text-xs text-fair-ink">You edited this</span>}
                </span>
              </label>
            )
          })}
        </fieldset>

        {approved && (
          <p role="note" data-testid="regenerate-approval-warning" className="rounded-control border border-fair-border bg-fair-surface px-3 py-2 text-sm text-fair-ink">
            This plan is approved. Regenerating replaces the fields you chose with new AI content and <strong>withdraws the approval</strong>: you will need to review the new plan and approve it again before a post can be created from it. If the AI writes exactly what is there now, nothing changes and the approval stays.
          </p>
        )}
        {contentLinked && (
          <p role="note" data-testid="regenerate-content-note" className="rounded-control border border-line bg-surface-subtle px-3 py-2 text-sm text-text-soft">
            A post was already created from this plan. It keeps its own reviewed caption and is not changed; only the plan is updated, and the approval stays.
          </p>
        )}
        {overwrites.length > 0 && (
          <p role="alert" data-testid="regenerate-overwrite-warning" className="rounded-control border border-fair-border bg-fair-surface px-3 py-2 text-sm text-fair-ink">
            This will replace your edits to the {overwrites.map((f) => REGEN_FIELD_LABELS[f].toLowerCase()).join(', ')}.
          </p>
        )}
        {error && <p role="alert" className="rounded-control border border-poor-border bg-poor-surface px-3 py-2 text-sm text-poor-ink" data-testid="regenerate-error">{error}</p>}

        <DialogFooter className="gap-2 sm:gap-2">
          <button type="button" onClick={onCancel} disabled={pending} className="rounded-control border border-line bg-card px-4 py-2.5 text-sm font-semibold text-text-soft hover:bg-surface-subtle disabled:opacity-60">Cancel</button>
          <button
            type="button"
            onClick={() => onConfirm({ fields: selected, overwriteEdited: overwrites.length > 0 })}
            disabled={pending || !selected.length}
            data-testid="regenerate-confirm"
            className="inline-flex items-center justify-center gap-2 rounded-control bg-ink px-4 py-2.5 text-sm font-semibold text-white hover:bg-ink-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {pending && <Loader2 className="h-4 w-4 animate-spin" />}{approved ? 'Regenerate and withdraw approval' : 'Regenerate'}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default CalendarRegenerateDialog
