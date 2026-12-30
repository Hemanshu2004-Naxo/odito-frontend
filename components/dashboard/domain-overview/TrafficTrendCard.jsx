"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { cn } from "@/lib/utils"
import OverviewCard, { FooterLink } from "./OverviewCard"
import { SectionBoundary, Skel } from "./SectionState"
import { MISSING, formatCompact, formatExact } from "./format"
import { describeTrend } from "./overviewInsights"
import { seriesSpan } from "@/lib/reporting/organicSeries"
import { reportRange } from "@/lib/reporting/ranges"

const METRICS = [
  { key: "etv", label: "Traffic", title: "Organic traffic", axis: "Estimated monthly visits from Google", stroke: "#16A34A", fill: "var(--good-surface-strong)" },
  { key: "count", label: "Keywords", title: "Ranking keywords", axis: "Keywords in Google top 100", stroke: "#4256D6", fill: "var(--indigo-surface)" },
]

/** One tooltip for the hovered point: its date, then traffic and keywords (both, whichever is plotted). */
function TrendTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const p = payload[0].payload
  return (
    <div className="rounded-control border border-line bg-popover px-3 py-2 text-xs shadow-popover">
      <div className="mb-1.5 font-semibold text-popover-foreground">{p.longLabel}</div>
      <div className="space-y-1 text-muted-foreground">
        <div className="flex items-center justify-between gap-6"><span>Traffic</span><span className="font-medium tabular-nums text-popover-foreground">{formatExact(p.etv)}</span></div>
        <div className="flex items-center justify-between gap-6"><span>Keywords</span><span className="font-medium tabular-nums text-popover-foreground">{formatExact(p.count)}</span></div>
      </div>
    </div>
  )
}

const ChartSkeleton = () => <Skel className="h-[210px] w-full rounded-lg" />

export const TRAFFIC_HISTORY_HREF = "/app/traffic-history"

/** The segmented control the reference uses on its cards: a light track with the chosen option raised. */
export function CardToggle({ label, options, value, onChange, disabled = false }) {
  return (
    <div className="inline-flex gap-0.5 rounded-md bg-track p-[3px]" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          disabled={disabled}
          onClick={() => onChange(o.value)}
          className={cn(
            "h-[30px] rounded-lg px-3 text-[12px] font-bold text-foreground transition-[background-color,box-shadow] duration-200 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40",
            value === o.value ? "bg-card shadow-sm" : "bg-transparent hover:bg-card/60",
            disabled && "cursor-not-allowed opacity-50 hover:bg-transparent",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** What the chart was drawn from, and what is missing. */
export function describeSeries(series, range) {
  const span = seriesSpan(series.points)
  if (!span) return null
  const source = series.source === "monthly" ? "monthly history and the latest saved result" : `${series.points.length} saved ${series.points.length === 1 ? "result" : "results"}`
  if (series.baseline) return `${span}, from ${source}.`
  return `${span}, from ${source}. Nothing saved reaches back ${reportRange(range).label}.`
}

/**
 * Organic traffic (or keywords) over the selected range, from saved data: the same points the cards above are compared on - the first is
 * their baseline, the last their current figure. While another range is read the current chart stays, dimmed. A plain table of the same numbers
 * is there for screen readers. The whole card opens Traffic History.
 */
export default function TrafficTrendCard({ state, series, range, updating = false }) {
  const router = useRouter()
  const [metric, setMetric] = useState("etv")
  const active = METRICS.find((m) => m.key === metric)
  const points = series.points
  const hasData = points.some((p) => p.etv !== null || p.count !== null)
  const note = describeSeries(series, range)
  const summary = series.source === "monthly" ? describeTrend(points, metric) : null

  const toggle = <CardToggle label="Metric shown in the chart" options={METRICS.map((m) => ({ value: m.key, label: m.label }))} value={metric} onChange={setMetric} />

  // The whole card opens Traffic History. A link around it would swallow the chart hover and nest the toggle's buttons inside a link, so
  // a click anywhere that is not itself a button or link navigates, and the footer link below is the keyboard / screen-reader way in.
  const open = (e) => { if (!e.target.closest("a, button")) router.push(TRAFFIC_HISTORY_HREF) }

  return (
    <div onClick={open} className="min-w-0 cursor-pointer rounded-section transition-shadow hover:shadow-stat-hover" data-testid="do-trend-card">
      <OverviewCard
        title={`${active.title}: last ${reportRange(range).label}`}
        description={active.axis}
        action={toggle}
        className="h-full"
        footer={<FooterLink href={TRAFFIC_HISTORY_HREF}>Full traffic history</FooterLink>}
      >
        <SectionBoundary state={state} skeleton={<ChartSkeleton />} empty={!hasData} emptyMessage="No saved traffic for this range yet.">
          <div
            className={cn("h-[210px] w-full transition-opacity [&_.recharts-cartesian-axis-tick-value]:fill-[var(--text-muted)] [&_.recharts-cartesian-axis-tick-value]:text-[11px]", updating && "opacity-50")}
            aria-busy={updating}
            data-testid="do-trend-chart"
            data-source={series.source}
          >
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={points} margin={{ top: 8, right: 14, left: 0, bottom: 0 }} accessibilityLayer>
                <CartesianGrid vertical={false} stroke="var(--line-row)" />
                {/* A time axis: saved results are not evenly spaced, so the gaps between them are drawn as they are. */}
                <XAxis dataKey="t" type="number" scale="time" domain={["dataMin", "dataMax"]} ticks={points.map((p) => p.t)} tickFormatter={(v) => points.find((p) => p.t === v)?.label ?? ""} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={28} />
                <YAxis tickLine={false} axisLine={false} width={34} tickFormatter={formatCompact} />
                <Tooltip content={<TrendTooltip />} cursor={{ stroke: active.stroke, strokeOpacity: 0.25 }} />
                <Area
                  type="linear"
                  dataKey={metric}
                  stroke={active.stroke}
                  strokeWidth={3}
                  fill={active.fill}
                  fillOpacity={1}
                  dot={points.length <= 8 ? { r: 3.5, strokeWidth: 2, fill: "var(--card)" } : false}
                  activeDot={{ r: 4, strokeWidth: 2 }}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          {note ? <p className="m-0 mt-2 text-[12px] text-text-faint" data-testid="do-trend-note">{note}</p> : null}
          {summary ? (
            <p className="mt-3.5 rounded-control bg-zebra px-3 py-2.5 text-[13px] text-body-text" data-testid="do-trend-summary">{summary}</p>
          ) : null}
          {/* sr-only on a wrapper, not the table: a table won't shrink to sr-only's 1px width and would widen the page on phones. */}
          <div className="sr-only"><table>
            <caption>Organic traffic and ranking keywords by date</caption>
            <thead><tr><th scope="col">Date</th><th scope="col">Est. monthly traffic</th><th scope="col">Ranking keywords</th></tr></thead>
            <tbody>
              {points.map((p) => (
                <tr key={p.key}><th scope="row">{p.longLabel}</th><td>{p.etv === null ? MISSING : formatExact(p.etv)}</td><td>{p.count === null ? MISSING : formatExact(p.count)}</td></tr>
              ))}
            </tbody>
          </table></div>
        </SectionBoundary>
      </OverviewCard>
    </div>
  )
}
