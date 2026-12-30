"use client"

import { useState } from "react"
import { usePathname } from "next/navigation"
import { AlertTriangle, Clock, Loader2, RefreshCw } from "lucide-react"
import { useProject } from "@/contexts/ProjectContext"
import { useManualRefresh } from "@/hooks/useManualRefresh"
import { usePageData } from "@/hooks/usePageData"
import { useReportComparison } from "@/hooks/useReportComparison"
import { useReportRange } from "@/hooks/useReportRange"
import { hasMonthlyHistory, partsOf } from "@/lib/reporting/reportParts"
import { cn } from "@/lib/utils"
import { historyRouteFor } from "../history/routes"
import RangeTabs from "./RangeTabs"
import ReportDetails from "./ReportDetails"
import { describeRefresh, describeStatus } from "./reportStatus"

/**
 * The one slim row above a report: when its saved data was last updated (click for the details of each dataset), the explicit refresh, and the
 * date range where the report has history. Mounted once in the app layout. Viewing it, or changing the range, only reads saved data.
 */
export default function ReportBar() {
  const pathname = usePathname()
  const route = historyRouteFor(pathname)
  const { activeProject } = useProject()
  const projectId = activeProject?._id
  if (!route || !projectId) return null
  // Keyed: another project or report never shows this one's status.
  return <ProjectReportBar key={`${projectId}:${route.page}`} projectId={projectId} route={route} />
}

const ICON = { collecting: Loader2, error: AlertTriangle }

export function ProjectReportBar({ projectId, route, now }) {
  const { page } = route
  const { status, data, scan, collecting, refetch } = usePageData(projectId, page)
  const { refresh, pending, result } = useManualRefresh(projectId, page)
  const [range, setRange] = useReportRange()
  const parts = partsOf(page)
  const comparison = useReportComparison(projectId, parts, range)
  const [detailsOpen, setDetailsOpen] = useState(false)

  const view = describeStatus({ status, data, scan, now })
  const note = describeRefresh({ data, result, collecting })
  const Icon = ICON[view.kind] ?? Clock
  const busy = pending || collecting
  const showRange = parts.length > 0 && (comparison.hasHistory || (hasMonthlyHistory(page) && Boolean(data?.hasData)))

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5 print:hidden" data-testid="report-bar">
      <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 text-[13px] text-text-soft">
        {view.kind === "loading" ? <span className="h-4 w-36 animate-pulse rounded bg-muted motion-reduce:animate-none" aria-hidden data-testid="report-status-loading" /> : (
          <>
            <button
              type="button"
              onClick={() => setDetailsOpen(true)}
              aria-haspopup="dialog"
              title={data?.lastUpdatedAt ? new Date(data.lastUpdatedAt).toLocaleString() : undefined}
              className="inline-flex items-center gap-1.5 rounded-md px-1 py-0.5 hover:text-foreground hover:underline underline-offset-2 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40"
              data-testid="report-status"
            >
              <Icon className={cn("size-3.5 shrink-0", view.kind === "collecting" && "animate-spin motion-reduce:animate-none", view.kind === "error" && "text-fair-ink")} aria-hidden />
              <span role="status" aria-live="polite">{view.text}</span>
            </button>
            {view.kind === "error" ? (
              <button type="button" onClick={refetch} className="font-bold text-indigo underline underline-offset-2">Retry</button>
            ) : (
              <button
                type="button"
                onClick={refresh}
                disabled={busy}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md font-bold focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40 disabled:cursor-not-allowed disabled:opacity-60",
                  view.kind === "empty" ? "bg-ink px-3 py-1.5 text-white hover:bg-ink-hover" : "px-1 py-0.5 text-indigo hover:text-indigo-hover",
                )}
                data-testid="report-refresh"
              >
                <RefreshCw className={cn("size-3.5", pending && "animate-spin motion-reduce:animate-none")} aria-hidden />
                {view.kind === "empty" ? "Collect data" : "Refresh"}
              </button>
            )}
          </>
        )}
        {note ? <span role="status" className={cn("basis-full pl-1 text-[12px] sm:basis-auto", note.tone === "bad" ? "text-poor-ink" : "text-text-faint")} data-testid="report-refresh-note">{note.text}</span> : null}
      </div>

      {showRange ? <RangeTabs value={range} onChange={setRange} className="w-full sm:w-auto" /> : null}

      <ReportDetails projectId={projectId} route={route} open={detailsOpen} onOpenChange={setDetailsOpen} />
    </div>
  )
}
