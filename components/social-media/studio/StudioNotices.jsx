"use client"

import Link from 'next/link'
import { AlertTriangle, FileText, Loader2 } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'

/** Nothing has been written for this post (or this plan item) yet: the studio has no content to design for. */
export function StudioNoContent({ children, message = 'Content has not been generated yet.', detail = 'Creative Studio designs the approved content of a post. Generate the content first, then come back to create its design.' }) {
  return (
    <div className="rounded-card border border-line bg-card px-6 py-12 text-center " data-testid="studio-no-content">
      <FileText className="mx-auto h-8 w-8 text-text-faint" strokeWidth={1.5} aria-hidden />
      <p className="mt-3 text-base font-semibold text-foreground">{message}</p>
      <p className="mx-auto mt-1 max-w-md text-sm text-text-faint">{detail}</p>
      {children && <div className="mt-5 flex flex-wrap items-center justify-center gap-3">{children}</div>}
    </div>
  )
}

/** The approval gate, in the server's words: designs are only made for approved content. */
export function StudioGateNotice({ message }) {
  return (
    <div role="status" className="flex flex-col gap-4 rounded-card border border-fair-border bg-fair-surface px-5 py-4 sm:flex-row sm:items-center sm:justify-between" data-testid="studio-gate">
      <div>
        <p className="text-sm font-semibold text-fair-ink" data-testid="studio-gate-message">{message || 'Content approval required before creating the design.'}</p>
        <p className="mt-0.5 text-sm text-fair-ink/80">Approve the caption first; the designs are made for exactly the words that were approved.</p>
      </div>
      <Link href="/app/social-media/content-approvals" className="inline-flex shrink-0 items-center justify-center rounded-control bg-ink px-4 py-2.5 text-sm font-semibold text-white hover:bg-ink-hover">Review Content</Link>
    </div>
  )
}

export function StudioLoading() {
  return (
    <div className="space-y-4" data-testid="studio-loading" aria-busy="true">
      <Skeleton className="h-6 w-64 bg-track" aria-label="Loading Creative Studio" />
      <Skeleton className="h-36 rounded-card bg-track" />
      <div className="grid grid-cols-1 gap-4 @min-[900px]/main:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="aspect-[3/2] rounded-card bg-track" />)}</div>
    </div>
  )
}

/** A refused or failed request, with the server's message and a way to retry. Never a made-up fallback. */
export function StudioError({ title = 'Something went wrong', message, onRetry, onDismiss, retrying = false, testId = 'studio-error' }) {
  return (
    <div role="alert" className="flex flex-col gap-3 rounded-card border border-poor-border bg-poor-surface px-5 py-4 sm:flex-row sm:items-center sm:justify-between" data-testid={testId}>
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-poor-ink" aria-hidden />
        <div>
          <p className="text-sm font-semibold text-poor-ink">{title}</p>
          <p className="mt-0.5 text-sm text-poor-ink" data-testid={`${testId}-message`}>{message}</p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {onRetry && (
          <button type="button" onClick={onRetry} disabled={retrying} data-testid={`${testId}-retry`} className="inline-flex items-center gap-2 rounded-control border border-poor-border bg-card px-3.5 py-2 text-sm font-semibold text-poor-ink hover:bg-poor-surface disabled:cursor-not-allowed disabled:opacity-60">
            {retrying && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}Try again
          </button>
        )}
        {onDismiss && <button type="button" onClick={onDismiss} className="rounded-control px-2.5 py-2 text-sm font-medium text-poor-ink hover:bg-poor-surface">Dismiss</button>}
      </div>
    </div>
  )
}
