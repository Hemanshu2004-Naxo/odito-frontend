"use client"

import { X } from 'lucide-react'
import { dismissActionToast, useActionToastStore } from '@/lib/optimistic/actionToasts'

const TONE_DOT = {
  error: 'bg-destructive',
  success: 'bg-emerald-500',
  default: 'bg-muted-foreground',
}

/** The one place optimistic-update toasts (Retry / Undo) are shown. Mounted once in QueryProvider. */
export default function ActionToaster() {
  const toasts = useActionToastStore((s) => s.toasts)
  if (toasts.length === 0) return null
  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[70] flex flex-col gap-2 items-center w-[min(92vw,420px)]" data-testid="action-toaster">
      {toasts.map((t) => (
        <div
          key={t.id}
          role={t.tone === 'error' ? 'alert' : 'status'}
          className="flex w-full items-center gap-3 rounded-xl border bg-popover/95 backdrop-blur px-4 py-3 shadow-lg text-sm text-foreground animate-in fade-in slide-in-from-bottom-2"
        >
          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${TONE_DOT[t.tone] || TONE_DOT.default}`} aria-hidden="true" />
          <span className="flex-1 min-w-0">{t.message}</span>
          {t.action ? (
            <button
              type="button"
              className="shrink-0 rounded-md px-2 py-1 text-sm font-medium text-primary hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              onClick={() => { t.action.onClick(); dismissActionToast(t.id) }}
            >
              {t.action.label}
            </button>
          ) : null}
          <button
            type="button"
            aria-label="Dismiss"
            className="shrink-0 rounded-md p-1 text-muted-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            onClick={() => dismissActionToast(t.id)}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  )
}
