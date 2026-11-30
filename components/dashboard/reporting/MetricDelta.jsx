"use client"

import { cn } from "@/lib/utils"
import { comparisonLabel } from "@/lib/reporting/ranges"
import { describeDelta } from "@/lib/reporting/delta"

const TONE = { good: "text-good-ink-strong", bad: "text-poor-ink", neutral: "text-text-faint" }

/**
 * The comparison line under a card's figure: direction arrow, signed change, "vs. 7 days ago". The arrow follows the VALUE; the colour says
 * whether that is good or bad for this metric (`good`: which direction is an improvement, null = neither). No change is a neutral dash; without
 * a saved baseline it says so. While another range is being read the line of the previous one stays, dimmed.
 *
 * @param {{ current: number|null, baseline: number|null|undefined, baselineAt?: string|null, range: string, label?: string|null, good?: "up"|"down"|null,
 *   digits?: number, prefix?: string, suffix?: string, percent?: boolean, loading?: boolean, updating?: boolean, failed?: boolean, testId?: string, className?: string }} props
 *   `label` replaces the "vs. …" text (a month's name)
 */
export default function MetricDelta({ current, baseline, baselineAt = null, range, label = null, good = "up", digits = 0, prefix = "", suffix = "", percent = true, loading = false, updating = false, failed = false, testId, className }) {
  if (loading) return <span className="block h-4 w-24 animate-pulse rounded bg-muted motion-reduce:animate-none" aria-hidden data-testid={testId ? `${testId}-loading` : undefined} />
  const d = describeDelta({ current, previous: baseline, good, digits, prefix, suffix, percent })
  const base = cn("m-0 block text-[12px] leading-[1.35] font-bold tabular-nums transition-opacity", updating && "opacity-50", className)
  if (d.state === "none") {
    return <span className={cn(base, "text-text-faint")} data-testid={testId} data-state="none">{failed ? "Comparison unavailable" : "No comparison data"}</span>
  }
  const against = label ?? comparisonLabel(range, baselineAt)
  if (d.state === "flat") {
    return <span className={cn(base, "text-text-faint")} data-testid={testId} data-state="flat"><span aria-hidden>— </span>No change <span className="font-medium">{against}</span></span>
  }
  return (
    <span className={cn(base, TONE[d.tone])} data-testid={testId} data-state={d.state} data-tone={d.tone}>
      <span aria-hidden>{d.state === "up" ? "↑" : "↓"} </span>
      <span className="sr-only">{d.state === "up" ? "Up " : "Down "}</span>
      {d.text} <span className="font-medium text-text-faint">{against}</span>
    </span>
  )
}

/** The delta of one figure of a `useReportComparison` answer (no comparison = this view has none: nothing is drawn). `read` derives the baseline from all the saved values. */
export function ReportDelta({ comparison, part, field, read, current, ...rest }) {
  if (!comparison) return null
  const before = comparison.part(part)?.baseline ?? null
  const value = before ? (read ? read(before.values ?? {}) : before.values?.[field]) : undefined
  return (
    <MetricDelta
      current={current}
      baseline={value}
      baselineAt={before?.capturedAt ?? null}
      range={comparison.range}
      loading={comparison.status === "loading"}
      failed={comparison.status === "error"}
      updating={comparison.isUpdating}
      {...rest}
    />
  )
}
