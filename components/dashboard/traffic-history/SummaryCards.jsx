"use client"

import { cn } from "@/lib/utils"
import { SectionBoundary, Skel } from "../domain-overview/SectionState"
import { MISSING, formatCompact, formatExact, formatUsdCompact, formatUsdExact } from "../domain-overview/format"
import MetricDelta from "../reporting/MetricDelta"
import { top10Count } from "@/lib/seoMetrics"
import { METRICS } from "./trafficStory"

export const TRAFFIC_HINT = "Estimated from rankings × CTR"

const GRID = { gridTemplateColumns: "repeat(auto-fit, minmax(min(200px, 100%), 1fr))" }

const FORMAT = { traffic: [formatCompact, formatExact], keywords: [formatCompact, formatExact], value: [formatUsdCompact, formatUsdExact], top10: [formatCompact, formatExact] }

const Skeleton = () => (
  <div className="grid gap-3" style={GRID}>
    {METRICS.map((c) => <Skel key={c.key} className="h-[128px] rounded-stat" />)}
  </div>
)

const BASE = { traffic: (o) => o?.etv, keywords: (o) => o?.count, value: (o) => o?.estimated_paid_traffic_cost, top10: (o) => (o ? top10Count(o) : null) }

/**
 * Four cards: the current figure against the start of the selected range (the first point of the main chart), with the range's peak underneath. Each card is a button
 * that puts its metric on the main chart; the chosen one is outlined and badged "On chart". green = up, red = down; a missing figure or a
 * zero starting point has no percentage ("—").
 */
export default function SummaryCards({ state, summary, selected = "traffic", onSelect, baseline, range, loading = false, updating = false }) {
  return (
    <SectionBoundary state={state} skeleton={<Skeleton />}>
      <div className="grid gap-3" style={GRID} data-testid="th-summary" role="group" aria-label="Metric shown on the chart">
        {METRICS.map(({ key, label, color }) => {
          const m = summary[key]
          const [compact, exact] = FORMAT[key]
          const on = selected === key
          return (
            <button
              key={key}
              type="button"
              aria-pressed={on}
              onClick={() => onSelect?.(key)}
              className={cn(
                "relative flex min-w-0 flex-col gap-2 overflow-hidden rounded-stat border-2 bg-card p-4 text-left text-foreground transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:shadow-stat-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40 motion-reduce:hover:translate-y-0",
                !on && "border-line",
              )}
              style={on ? { borderColor: color } : undefined}
              data-testid={`th-card-${key}`}
            >
              <span className="absolute inset-y-0 left-0 w-[5px]" style={{ background: color }} aria-hidden />
              <span className="flex items-center justify-between gap-1.5">
                <span className="text-[13px] font-bold text-text-soft" title={key === "traffic" ? TRAFFIC_HINT : undefined} data-testid={`th-label-${key}`}>
                  {label}
                  {key === "traffic" ? <span className="sr-only"> ({TRAFFIC_HINT})</span> : null}
                </span>
                {on ? <span className="rounded-full bg-ink px-2 py-0.5 text-[11px] font-extrabold text-white">On chart</span> : null}
              </span>
              <span className="block text-[32px] leading-none font-extrabold tracking-[-0.03em] tabular-nums" title={exact(m.latest)} data-testid={`th-latest-${key}`}>{compact(m.latest)}</span>
              <MetricDelta
                current={m.latest}
                baseline={baseline ? BASE[key](baseline.organic) : undefined}
                baselineAt={baseline?.at}
                label={baseline?.label}
                range={range}
                prefix={key === "value" ? "$" : ""}
                loading={loading}
                updating={updating}
                testId={`th-change-${key}`}
              />
              <span className="block text-[11px] text-text-faint" data-testid={`th-peak-${key}`}>
                Peak {m.peak.value === null ? MISSING : <span className="tabular-nums" title={exact(m.peak.value)}>{compact(m.peak.value)}</span>}
                {m.peak.label ? <> ({m.peak.label})</> : null}
              </span>
            </button>
          )
        })}
      </div>
    </SectionBoundary>
  )
}
