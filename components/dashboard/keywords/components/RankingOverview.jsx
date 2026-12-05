"use client"

import { StatBox, StatGrid } from "@/components/ui/stat-box"
import { Skeleton } from "@/components/ui/skeleton"
import { buildRankingSummary } from "./rankingSummary"
import MetricDelta from "@/components/dashboard/reporting/MetricDelta"
import { reportRange } from "@/lib/reporting/ranges"

const fmt = (n) => (n === null || n === undefined ? "–" : n.toFixed(1))

const positionDelta = (c, testId) => (
  <MetricDelta current={c.position.now} baseline={c.position.before} baselineAt={c.baselineAt} range={c.range} good="down" digits={1} percent={false} loading={c.status === "loading"} failed={c.status === "error"} updating={c.updating} testId={testId} />
)

/**
 * The key-number boxes (design reference "Keyword ranking"), from the single position per keyword. The average position is compared with
 * the start of the selected range over the keywords known at both ends; Improved / Dropped count those keywords.
 */
export function RankingKpis({ summary, loading, comparison }) {
  if (loading) return <StatGrid>{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[118px] rounded-stat" />)}</StatGrid>
  const c = comparison
  const span = reportRange(c.range).label
  const own = c.position
  const counted = c.status === "success" && own.n > 0
  return (
    <StatGrid label="Key numbers" className="[&>*]:min-w-0">
      <div data-testid="kw-kpi-total" className="grid"><StatBox label="Tracked keywords" value={summary.total} sub="Manual tracking" accent="var(--ink)" /></div>
      <div data-testid="kw-kpi-position" className="grid"><StatBox label="Average position" value={fmt(summary.avgNow)} delta={positionDelta(c, "kw-delta-position")} sub="Lower is better" accent="var(--blue)" /></div>
      <div data-testid="kw-kpi-improved" className="grid"><StatBox label={`Improved in ${span}`} value={counted ? own.improved : "–"} sub={counted ? `Of ${own.n} checked then and now` : "No comparison data"} accent="var(--good)" valueClassName="text-good-ink-strong" /></div>
      <div data-testid="kw-kpi-dropped" className="grid"><StatBox label={`Dropped in ${span}`} value={counted ? own.dropped : "–"} sub={counted ? `Of ${own.n} checked then and now` : "No comparison data"} accent="var(--poor)" valueClassName="text-poor-ink" /></div>
    </StatGrid>
  )
}

export { buildRankingSummary }
