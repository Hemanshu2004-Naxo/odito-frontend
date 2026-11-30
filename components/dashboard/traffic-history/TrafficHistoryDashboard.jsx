"use client"

import { useMemo, useState } from "react"
import { useProject } from "@/contexts/ProjectContext"
import { useTrafficHistory } from "@/hooks/useTrafficHistory"
import { useToastQueue } from "@/hooks/useToastQueue"
import { useReportComparison } from "@/hooks/useReportComparison"
import { useReportRange } from "@/hooks/useReportRange"
import { buildOrganicSeries } from "@/lib/reporting/organicSeries"
import { reportRange } from "@/lib/reporting/ranges"
import { partsOf } from "@/lib/reporting/reportParts"
import ToastStack from "@/components/shared/ToastStack"
import { ErrorNote } from "@/components/dashboard/shared/parts"
import { EmptyNote } from "../domain-overview/SectionState"
import { domainFromUrl, formatExact } from "../domain-overview/format"
import TrafficHistoryHeader from "./TrafficHistoryHeader"
import SummaryCards from "./SummaryCards"
import MonthChart from "./MonthChart"
import StoryBox from "./StoryBox"
import DistributionChart from "./DistributionChart"
import MovementChart from "./MovementChart"
import MonthlyTable from "./MonthlyTable"
import { mapTrafficHistory, peakOfRows, rowsFromPoints } from "./mapTrafficHistory"
import { buildTrafficStory } from "./trafficStory"

const PARTS = partsOf("traffic")

/**
 * Traffic for the selected project. The cards and the main chart follow the selected range (the report bar's control) and use the same saved
 * points as the Domain Overview: the first point is what the cards compare with, the last is the current figure. The ranking and movement
 * charts and the table are the provider's monthly history (last 12 months) - those figures only exist per month.
 */
export default function TrafficHistoryDashboard() {
  const { activeProject } = useProject()
  const projectId = activeProject?._id
  if (!projectId) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold tracking-tight">Traffic</h1>
        <div className="rounded-xl border border-dashed border-border bg-card/50 p-8 text-sm text-muted-foreground">Select a project to see its traffic history.</div>
      </div>
    )
  }
  // Keyed by project: nothing about the previous project's range or toggles carries over.
  return <ProjectTrafficHistory key={projectId} projectId={projectId} project={activeProject} />
}

function ProjectTrafficHistory({ projectId, project }) {
  const { state, rank } = useTrafficHistory(projectId)
  const { toasts, notify, dismiss } = useToastQueue()
  const [metric, setMetric] = useState("traffic")
  const [pickedPoint, setPickedPoint] = useState(null)
  const [range] = useReportRange()
  const comparison = useReportComparison(projectId, PARTS, range)
  const vm = mapTrafficHistory(state.data, { months: 12 })

  const rankPart = comparison.part("rank-overview")
  const historyItems = state.data?.result?.items
  const series = useMemo(() => buildOrganicSeries({
    range: comparison.range,
    comparison: rankPart,
    history: historyItems ?? null,
    current: { capturedAt: rank.data?.fetchedAt ?? null, organic: rank.data?.result?.organic ?? null },
  }), [comparison.range, rankPart, historyItems, rank.data])
  const rows = useMemo(() => rowsFromPoints(series.points), [series.points])
  const latest = rows[rows.length - 1] ?? null
  const summary = Object.fromEntries(["traffic", "keywords", "value", "top10"].map((k) => [k, { latest: latest ? latest[k] : null, peak: peakOfRows(rows, k) }]))
  const seriesLoading = comparison.status === "loading" || (!rankPart?.baseline && reportRange(comparison.range).days >= 90 && state.status === "loading")
  const mainState = rank.status === "loading" && state.status === "loading" ? rank
    : seriesLoading ? { status: "loading" }
      : !rows.length && rank.status === "error" ? rank
        : { status: "success", refetch: rank.refetch }
  // The point shown under the chart: the one clicked, while it is still in the range; otherwise the latest.
  const pointKey = rows.some((r) => r.key === pickedPoint) ? pickedPoint : latest?.key ?? null

  const domain = state.data?.target ?? rank.data?.target ?? domainFromUrl(project?.main_url)
  const market = state.data?.market ?? rank.data?.market ?? null

  const noDomain = [state, rank].every((s) => s.status === "error" && s.error?.code === "INVALID_TARGET")
  // Nothing saved at all (not a failure): one message instead of empty charts. A real failure shows each section's error and Retry.
  const nothing = !rows.length && !vm.range.length && [state, rank].every((s) => s.status === "success" || s.error?.code === "NOT_SCANNED")

  return (
    <div className="flex flex-col gap-5">
      <TrafficHistoryHeader domain={domain} market={market} shownFrom={rows[0]?.longLabel ?? null} shownTo={latest?.longLabel ?? null} />

      {noDomain ? (
        <ErrorNote>This project&apos;s website URL does not have a public domain name, so its traffic history cannot be loaded. Update the project URL in Settings.</ErrorNote>
      ) : nothing ? (
        <EmptyNote className="min-h-40">No saved traffic data yet for this domain. Use Refresh at the top of the page to collect it.</EmptyNote>
      ) : (
        <>
          <SummaryCards state={mainState} summary={summary} selected={metric} onSelect={setMetric} baseline={series.baseline} range={comparison.range} loading={seriesLoading} updating={comparison.isUpdating} />
          <MonthChart state={mainState} range={rows} metric={metric} selectedKey={pointKey} onSelectMonth={setPickedPoint} rangeLabel={reportRange(comparison.range).label} updating={comparison.isUpdating} />
          {state.status === "success" && vm.hasEnoughHistory ? <StoryBox parts={buildTrafficStory(vm.range)} /> : null}
          <div className="grid gap-5" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(440px, 100%), 1fr))" }}>
            <DistributionChart state={state} range={vm.range} />
            <MovementChart state={state} range={vm.range} />
          </div>
          <MonthlyTable
            state={state}
            rows={vm.tableRows}
            domain={domain}
            months={12}
            onExported={(n) => notify(`Exported ${formatExact(n)} months.`, "success")}
            onExportError={() => notify("Could not export the table. Please try again.", "danger")}
          />
        </>
      )}
      <ToastStack toasts={toasts} onDismiss={dismiss} />
    </div>
  )
}
