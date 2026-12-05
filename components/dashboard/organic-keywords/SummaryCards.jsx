"use client"

import { Zap } from "lucide-react"
import { StatBox, StatGrid } from "@/components/ui/stat-box"
import { SectionError, Skel } from "../domain-overview/SectionState"
import { MISSING, formatCompact, formatExact } from "../domain-overview/format"
import MetricDelta from "../reporting/MetricDelta"
import { mapSummary } from "./mapRankedKeyword"
import { POSITION_BOXES } from "./constants"

const num = (v) => (v === null || v === undefined ? MISSING : <span title={formatExact(v)}>{formatCompact(v)}</span>)

/**
 * The five key-number boxes (design reference "All keywords"): Ranking keywords, Top 3, Rest of page 1, Quick wins, Deeper. Each is a
 * position filter — the one applied is bordered in its colour and tagged "Showing"; clicking the applied one again goes back to All.
 * The figures are the WHOLE domain, from the unfiltered totals (a filtered response's metrics describe only the matching rows); each is compared
 * with the same band of the closest saved domain-metrics snapshot.
 */
export default function SummaryCards({ state, summary, position, onPosition, comparison }) {
  const before = comparison.part("rank-overview")?.baseline
  const baseline = before ? mapSummary(before.values) : null
  if (state.status === "loading") {
    return (
      <StatGrid label="Key numbers">
        {POSITION_BOXES.map((b) => <Skel key={b.position} className="h-[118px] rounded-stat" />)}
      </StatGrid>
    )
  }
  if (state.status === "error") {
    return <SectionError message={state.error?.message} code={state.error?.code} onRetry={state.refetch} />
  }
  return (
    <StatGrid label="Key numbers" className="[&>*]:min-w-0">
      {POSITION_BOXES.map((b) => {
        const active = position === b.position
        const sub = b.position === "all"
          ? <>In top 100{summary.traffic !== null ? <> · <span data-testid="ok-card-traffic">{formatCompact(summary.traffic)}</span> visits / month</> : null}</>
          : b.sub
        return (
          <div key={b.position} data-testid={b.testId} className="grid">
            <StatBox
              label={b.label}
              value={num(summary[b.count])}
              delta={<MetricDelta current={summary[b.count]} baseline={baseline?.[b.count]} baselineAt={before?.capturedAt} range={comparison.range} good={b.good} loading={comparison.status === "loading"} failed={comparison.status === "error"} updating={comparison.isUpdating} testId={`${b.testId}-delta`} />}
              sub={sub}
              accent={b.accent}
              valueClassName={b.valueClassName}
              tag={active ? "Showing" : undefined}
              pressed={active}
              onClick={() => onPosition(active && b.position !== "all" ? "all" : b.position)}
            />
          </div>
        )
      })}
    </StatGrid>
  )
}

/**
 * The yellow note under the boxes: how many keywords sit on page 2 (positions 11–20), with a button that shows just those. Hidden when
 * there are none or the figure is unknown, and while they are already shown.
 */
export function QuickWinNote({ count, active, onShow }) {
  if (!count || active) return null
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-[16px] border border-fair-border bg-fair-surface-soft px-4 py-3.5" data-testid="ok-quick-wins">
      <span className="flex size-8 flex-none items-center justify-center rounded-[10px] bg-fair text-ink" aria-hidden>
        <Zap className="size-4" strokeWidth={2.4} />
      </span>
      <p className="m-0 min-w-[240px] flex-1 text-[14px] leading-[1.5]">
        <strong>{formatExact(count)} quick {count === 1 ? "win" : "wins"} on page 2.</strong>{" "}
        {count === 1 ? "This keyword ranks" : "These keywords rank"} in positions 11–20, the closest to page 1.
      </p>
      <button
        type="button"
        onClick={onShow}
        className="h-[38px] rounded-[11px] bg-ink px-3.5 text-[13px] font-bold text-white transition-colors hover:bg-ink-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40"
      >
        Show quick wins
      </button>
    </div>
  )
}
