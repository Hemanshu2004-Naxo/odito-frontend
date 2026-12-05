"use client"

import { createContext, useContext } from "react"
import { AlertCircle, Loader2, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/**
 * The three states every section has besides "here is the data":
 *  - loading: a skeleton shaped like the section (passed in), never a page-wide spinner;
 *  - error:   an inline message with its own Retry button — the rest of the page keeps working;
 *  - empty:   a friendly sentence instead of a broken, empty chart.
 */

/** A shimmering placeholder block; pass the size/shape in className. */
export function Skel({ className }) {
  return <div className={cn("skeleton-base skeleton-shimmer rounded", className)} aria-hidden />
}

/**
 * True while a collection of the page's data is queued or running (a page provides it, e.g. Domain Overview after a project is created). A section
 * whose data is "not collected yet" (NOT_SCANNED) then says it is being collected instead of asking for a refresh.
 */
export const CollectingContext = createContext(false)

export function SectionError({ message, onRetry, className, code }) {
  const collecting = useContext(CollectingContext)
  if (code === "NOT_SCANNED" && collecting) {
    return (
      <div role="status" className={cn("flex items-start gap-2 rounded-lg border border-line bg-surface-subtle p-4 text-[13px] text-text-soft", className)} data-testid="section-collecting">
        <Loader2 className="mt-0.5 size-4 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden />
        <span>Collecting this data now. It will appear here when it is ready.</span>
      </div>
    )
  }
  // Nothing was collected for this view: that is "no data", not a failure — say so plainly, no red box, no Retry.
  if (code === "NOT_SCANNED") {
    return <EmptyNote className={className} data-testid="section-not-available">Data is not available for this site yet.</EmptyNote>
  }
  return (
    <div role="alert" className={cn("flex flex-col items-start gap-3 rounded-lg border border-poor-border bg-poor-surface-soft p-4 text-[13px]", className)}>
      <div className="flex items-start gap-2 text-poor-ink">
        <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>{message || "This section could not be loaded."}</span>
      </div>
      {onRetry ? (
        <Button type="button" variant="outline" size="sm" onClick={onRetry}>
          <RefreshCw className="size-3.5" aria-hidden /> Retry
        </Button>
      ) : null}
    </div>
  )
}

export function EmptyNote({ children, className, ...rest }) {
  return (
    <div {...rest} className={cn("flex min-h-24 items-center justify-center rounded-tile border border-dashed border-line bg-surface-subtle px-4 py-6 text-center text-[13px] text-text-soft", className)}>
      {children}
    </div>
  )
}

/**
 * Chooses what a section shows. `state` is the SectionState from useDomainOverview. While a REFRESH is running the old data stays
 * (state.status is still "success"), so a refresh never blanks the page.
 */
export function SectionBoundary({ state, skeleton, empty = false, emptyMessage, children, errorClassName }) {
  if (!state || state.status === "loading") return skeleton ?? null
  if (state.status === "error") return <SectionError message={state.error?.message} code={state.error?.code} onRetry={state.refetch} className={errorClassName} />
  if (empty) return <EmptyNote>{emptyMessage}</EmptyNote>
  return children
}
