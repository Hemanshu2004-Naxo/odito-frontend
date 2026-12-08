"use client"

import { Loader2 } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'

/**
 * Light confirmation dialog for destructive/real actions (disconnect, cancel a
 * schedule, discard a post). Styled like the module's other dialogs
 * (ConnectionWarning) so it matches the always-light surface. While `pending`
 * the dialog cannot be dismissed and the confirm button is disabled, so the
 * action can never be submitted twice.
 */
export function ConfirmActionDialog({
  open, onOpenChange, title, description, confirmLabel = 'Confirm', cancelLabel = 'Keep', destructive = false, pending = false, error = null, onConfirm,
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => { if (!pending) onOpenChange(next) }}>
      <DialogContent className="border-line bg-card text-foreground sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-foreground">{title}</DialogTitle>
          <DialogDescription className="text-text-faint">{description}</DialogDescription>
        </DialogHeader>

        {error && (
          <p role="alert" className="rounded-control border border-poor-border bg-poor-surface px-3 py-2 text-sm text-poor-ink">{error}</p>
        )}

        <DialogFooter className="gap-2 sm:gap-2">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            disabled={pending}
            className="rounded-control border border-line bg-card px-4 py-2.5 text-sm font-semibold text-text-soft transition-colors hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-70"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={pending}
            className={`inline-flex items-center justify-center gap-2 rounded-control px-4 py-2.5 text-sm font-semibold text-white transition-colors disabled:cursor-not-allowed disabled:opacity-70 ${
              destructive ? 'bg-poor hover:bg-poor/90' : 'bg-ink hover:bg-ink-hover'
            }`}
          >
            {pending && <Loader2 className="h-4 w-4 animate-spin" />}
            {confirmLabel}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default ConfirmActionDialog
