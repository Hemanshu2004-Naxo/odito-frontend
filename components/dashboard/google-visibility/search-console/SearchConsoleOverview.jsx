"use client"

import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { BarChart3, Search } from "lucide-react"
import { StatBox, StatGrid } from "@/components/ui/stat-box"
import { SegmentedControl } from "@/components/ui/segmented-control"
import { Skeleton } from "@/components/ui/skeleton"
import OverviewCard from "@/components/dashboard/domain-overview/OverviewCard"
import { TONE_CLASSES, changeTextClass } from "@/lib/score-tone"
import { cn } from "@/lib/utils"
import {
  METRICS, METRIC_ORDER, RANGE_OPTIONS, TABS,
  MISSING, compact, ctrTone, deltaFor, formatMetric, positionClass,
} from "./performanceView"

/**
 * The Search Console page's body from the design reference: four metric boxes (each one picks what the chart draws), the chart, and the
 * Queries / Pages / Devices / Countries table. Every number comes from the data the page already fetched (lib/searchConsoleTrends,
 * the breakdown endpoints); nothing is requested here.
 */

/** Clicks / Impressions / Click-through rate / Average position. Each is a toggle: the pressed one is what the chart shows. */
export function ScKpis({ kpis, metric, onPick }) {
  if (!kpis?.length) return null
  const byKey = Object.fromEntries(kpis.map((k) => [k.key, k]))
  return (
    <StatGrid testId="sc-kpis" label="Search performance, click a box to change the chart">
      {METRIC_ORDER.map((key) => {
        const kpi = byKey[key]
        if (!kpi) return null
        const m = METRICS[key]
        const d = deltaFor(kpi)
        return (
          <StatBox
            key={key}
            testId={`sc-kpi-${key}`}
            label={m.label}
            value={formatMetric(key, kpi.value)}
            delta={d?.text}
            deltaClassName={d ? changeTextClass(d.good) : undefined}
            sub={m.sub}
            accent={m.accent}
            tag={metric === key ? "Showing" : undefined}
            onClick={() => onPick(key)}
            pressed={metric === key}
          />
        )
      })}
    </StatGrid>
  )
}

function dateTick(value) {
  if (!value) return ""
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? String(value) : d.toLocaleDateString("en-US", { month: "short", day: "numeric" })
}

function ChartTip({ active, payload, label, metric }) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-[10px] border border-line bg-card px-3 py-2 text-[12px] shadow-popover">
      <div className="font-bold text-foreground">{dateTick(label)}</div>
      <div className="text-text-soft">
        {METRICS[metric].label}: <strong className="text-foreground tabular-nums">{formatMetric(metric, payload[0].value)}</strong>
      </div>
    </div>
  )
}

/** One metric per day (the box that is pressed), with the range switch. */
export function ScTrendChart({ series = [], metric, range, onRangeChange, loading }) {
  const m = METRICS[metric]
  const gradientId = `sc-area-${metric}`
  const hasData = series.length > 0
  return (
    <OverviewCard
      testId="sc-trend"
      title={m.chartTitle}
      description="Click a box above to change the chart"
      action={<SegmentedControl label="Date range" options={RANGE_OPTIONS} value={range} onChange={onRangeChange} />}
    >
      <div className="h-[220px]" data-testid="sc-chart">
        {loading ? (
          <Skeleton className="h-full w-full" />
        ) : !hasData ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-center text-text-faint">
            <BarChart3 className="size-8 opacity-40" aria-hidden />
            <p className="m-0 text-[13px]">No performance data for this range yet.</p>
            <p className="m-0 text-[12px]">Refresh the data, or check back once Google has processed recent activity.</p>
          </div>
        ) : (
          <div role="img" aria-label={`${m.label} per day for the last ${range} days`} className="h-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={series} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <defs>
                  <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={m.accent} stopOpacity={0.18} />
                    <stop offset="95%" stopColor={m.accent} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="var(--line-row)" vertical={false} />
                <XAxis dataKey="date" tickFormatter={dateTick} axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "var(--text-faint)" }} minTickGap={28} />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  width={44}
                  reversed={metric === "position"}
                  domain={metric === "position" ? ["auto", "auto"] : [0, "auto"]}
                  tickFormatter={(v) => formatMetric(metric, v)}
                  tick={{ fontSize: 11, fill: "var(--text-faint)" }}
                />
                <Tooltip content={<ChartTip metric={metric} />} />
                <Area
                  type="monotone"
                  dataKey={metric}
                  stroke={m.accent}
                  strokeWidth={3}
                  fill={`url(#${gradientId})`}
                  connectNulls={false}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </OverviewCard>
  )
}

const COLUMNS = "grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_110px_90px_90px] gap-3"

function CtrLegend() {
  const dot = (tone, label) => (
    <span className="inline-flex items-center gap-[5px]">
      <span className={cn("size-2.5 rounded-full", TONE_CLASSES[tone].bg)} aria-hidden />
      {label}
    </span>
  )
  return (
    <span className="flex flex-wrap gap-3 text-[12px] text-text-soft" data-testid="sc-ctr-legend">
      <strong className="text-foreground">CTR:</strong>
      {dot("good", "3%+")}
      {dot("fair", "1–3%")}
      {dot("poor", "under 1%")}
    </span>
  )
}

/** Queries / Pages / Devices / Countries, biggest first. `loading` = the rows of the chosen tab are still being fetched. */
export function ScPerformanceTable({ tab, onTab, rows, loading }) {
  const column = TABS.find((t) => t.value === tab)?.column
  const top = rows.reduce((max, r) => Math.max(max, r.clicks ?? 0), 0) || 1
  const tipCount = rows.filter((r) => r.tip).length
  return (
    <section aria-label="Performance details" className="overflow-hidden rounded-section border border-line bg-card" data-testid="sc-table">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-[18px] py-3.5">
        <SegmentedControl label="Group by" size="sm" options={TABS} value={tab} onChange={onTab} />
        <CtrLegend />
      </div>

      {loading ? (
        <div className="p-[18px]"><Skeleton className="h-48 w-full" /></div>
      ) : rows.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 px-4 py-12 text-center text-text-faint">
          <Search className="size-8 opacity-40" aria-hidden />
          <p className="m-0 text-[13px]">No {column?.toLowerCase()} data yet. Refresh the data to get started.</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <div className="min-w-[820px]" role="table" aria-label={`Search performance by ${column?.toLowerCase()}`}>
            <div role="row" className={cn(COLUMNS, "bg-surface-subtle px-[18px] py-[9px] text-[11px] font-extrabold uppercase tracking-[0.05em] text-text-faint")}>
              <span role="columnheader">{column}</span>
              <span role="columnheader">Clicks</span>
              <span role="columnheader">Impressions</span>
              <span role="columnheader">CTR</span>
              <span role="columnheader">Position</span>
            </div>
            {rows.map((r) => {
              const tone = ctrTone(r.ctr)
              return (
                <div key={r.key} role="row" data-testid="sc-row" className={cn(COLUMNS, "items-center border-t border-line-row px-[18px] py-[11px] transition-colors hover:bg-zebra motion-reduce:transition-none")}>
                  <span role="cell" className="flex min-w-0 flex-col gap-px">
                    <strong className="truncate text-[13px]" title={r.title}>{r.label}</strong>
                    {r.tip ? <span className="text-[11px] font-bold text-fair-ink" data-testid="sc-tip">{r.tip}</span> : null}
                  </span>
                  <span role="cell" className="flex items-center gap-2">
                    <span className="block h-2 flex-1 rounded bg-track" aria-hidden>
                      <span className="block h-2 rounded bg-blue" style={{ width: `${r.clicks ? Math.max(2, Math.round((r.clicks / top) * 100)) : 0}%` }} />
                    </span>
                    <strong className="w-[46px] text-right text-[13px] tabular-nums">{r.clicks === null ? MISSING : r.clicks.toLocaleString("en-US")}</strong>
                  </span>
                  <span role="cell" className="text-[13px] text-text-soft tabular-nums">{r.impressions === null ? MISSING : r.impressions >= 1000 ? compact(r.impressions) : String(r.impressions)}</span>
                  <span role="cell">
                    {tone ? (
                      <span className={cn("rounded-full px-2 py-[3px] text-[12px] font-extrabold tabular-nums", TONE_CLASSES[tone].pill)}>{(r.ctr * 100).toFixed(1)}%</span>
                    ) : (
                      <span className="text-[13px] text-text-faint">{MISSING}</span>
                    )}
                  </span>
                  <span role="cell" className={cn("text-[13px] font-bold tabular-nums", positionClass(r.position))}>{r.position === null ? MISSING : r.position.toFixed(1)}</span>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {!loading && rows.length > 0 ? (
        <div className="border-t border-line px-[18px] py-3 text-[12px] text-text-faint" data-testid="sc-foot">
          {tipCount ? `${tipCount} ${tipCount === 1 ? "row has" : "rows have"} a quick opportunity (in yellow) · ` : ""}
          {rows.length} {rows.length === 1 ? "row" : "rows"} by clicks
        </div>
      ) : null}
    </section>
  )
}
