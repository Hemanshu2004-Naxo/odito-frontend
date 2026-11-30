"use client"

import { Monitor, Smartphone, Sparkles } from "lucide-react"
import { cn } from "@/lib/utils"
import { StatBox, StatGrid } from "@/components/ui/stat-box"
import { Skeleton } from "@/components/ui/skeleton"
import { buildRankingSummary, linePoints } from "./rankingSummary"
import MetricDelta from "@/components/dashboard/reporting/MetricDelta"
import { reportRange } from "@/lib/reporting/ranges"

const fmt = (n) => (n === null || n === undefined ? "–" : n.toFixed(1))

const positionDelta = (c, dev, testId) => (
  <MetricDelta current={c[dev].now} baseline={c[dev].before} baselineAt={c.baselineAt} range={c.range} good="down" digits={1} percent={false} loading={c.status === "loading"} failed={c.status === "error"} updating={c.updating} testId={testId} />
)

/**
 * The five key-number boxes (design reference "Keyword ranking"). Average positions are compared with the start of the selected range over the
 * keywords known at both ends; Improved / Dropped count those keywords on the selected device.
 */
export function RankingKpis({ summary, device, loading, comparison }) {
  if (loading) return <StatGrid>{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-[118px] rounded-stat" />)}</StatGrid>
  const dev = device === "mobile" ? "mobile" : "desktop"
  const c = comparison
  const span = reportRange(c.range).label
  const own = c[dev]
  const counted = c.status === "success" && own.n > 0
  return (
    <StatGrid label="Key numbers" className="[&>*]:min-w-0">
      <div data-testid="kw-kpi-total" className="grid"><StatBox label="Tracked keywords" value={summary.total} sub="Manual tracking" accent="var(--ink)" /></div>
      <div data-testid="kw-kpi-desktop" className="grid"><StatBox label="Avg. desktop position" value={fmt(summary.avgNow.desktop)} delta={positionDelta(c, "desktop", "kw-delta-desktop")} sub="Lower is better" accent="var(--blue)" /></div>
      <div data-testid="kw-kpi-mobile" className="grid"><StatBox label="Avg. mobile position" value={fmt(summary.avgNow.mobile)} delta={positionDelta(c, "mobile", "kw-delta-mobile")} sub="Lower is better" accent="var(--good)" /></div>
      <div data-testid="kw-kpi-improved" className="grid"><StatBox label={`Improved in ${span}`} value={counted ? own.improved : "–"} sub={counted ? `Of ${own.n} checked then and now · ${dev}` : "No comparison data"} accent="var(--good)" valueClassName="text-good-ink-strong" /></div>
      <div data-testid="kw-kpi-dropped" className="grid"><StatBox label={`Dropped in ${span}`} value={counted ? own.dropped : "–"} sub={counted ? `Of ${own.n} checked then and now · ${dev}` : "No comparison data"} accent="var(--poor)" valueClassName="text-poor-ink" /></div>
    </StatGrid>
  )
}

const shortDate = (d) => (d === "now" ? "Now" : new Date(`${d}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }))

/**
 * The navy summary band: average desktop and mobile position over the selected range, after each day a ranking was checked (from the saved
 * ranking history), ending at the current list.
 */
export function RankingSummaryBand({ summary, comparison }) {
  const pts = comparison.points
  const desktop = pts.map((p) => p.desktop)
  const mobile = pts.map((p) => p.mobile)
  const all = [...desktop, ...mobile].filter((v) => v !== null)
  const hasTrend = all.length >= 2
  const lo = hasTrend ? Math.max(1, Math.floor(Math.min(...all)) - 2) : 1
  const hi = hasTrend ? Math.ceil(Math.max(...all)) + 2 : 10
  const mobDelta = summary.avgNow.mobile !== null && summary.avgNow.desktop !== null ? summary.avgNow.desktop - summary.avgNow.mobile : null
  const insight = summary.bothKnown === 0
    ? "Desktop and mobile positions appear here once both have been checked."
    : `You rank higher on mobile for ${summary.mobileBetter} of ${summary.bothKnown} keywords checked on both devices${mobDelta !== null && Math.abs(mobDelta) >= 0.05 ? `, ${Math.abs(mobDelta).toFixed(1)} positions ${mobDelta > 0 ? "better" : "worse"} on average` : ""}.`

  return (
    <section aria-label="Ranking summary" className="grid gap-5 rounded-[24px] bg-[#0B1E4B] p-[22px] text-white" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(300px, 100%), 1fr))" }} data-testid="kw-band">
      <div className="flex min-w-0 flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[12px] font-extrabold uppercase tracking-[0.07em] text-on-ink-muted">Average position · last {reportRange(comparison.range).label}</span>
          <span className="flex gap-3 text-[12px] text-[#D7DEF7]">
            <span className="inline-flex items-center gap-[5px]"><span className="h-[3px] w-3.5 rounded-sm bg-[#9FAEFF]" />Desktop</span>
            <span className="inline-flex items-center gap-[5px]"><span className="h-[3px] w-3.5 rounded-sm bg-mint" />Mobile</span>
          </span>
        </div>
        {hasTrend ? (
          <>
            <div className="flex h-[170px] gap-2">
              <span className="flex flex-col justify-between py-1 text-right text-[11px] text-on-ink-muted"><span>#{lo}</span><span>#{Math.round((lo + hi) / 2)}</span><span>#{hi}</span></span>
              <svg width="100%" height="100%" viewBox="0 0 330 140" preserveAspectRatio="none" role="img" aria-label={`Average desktop position ${fmt(summary.avgNow.desktop)}, mobile ${fmt(summary.avgNow.mobile)}`} className="block min-w-0 flex-1">
                {[10, 70, 130].map((y) => <line key={y} x1="0" y1={y} x2="330" y2={y} stroke="rgba(255,255,255,.1)" vectorEffect="non-scaling-stroke" />)}
                <polyline points={linePoints(desktop, 330, 140, lo, hi, 10)} fill="none" stroke="#9FAEFF" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                <polyline points={linePoints(mobile, 330, 140, lo, hi, 10)} fill="none" stroke="#2EDB98" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
              </svg>
            </div>
            <span className="flex justify-between pl-7 text-[11px] text-on-ink-muted">
              <span>{shortDate(pts[0]?.date ?? "now")}</span><span>Higher on the chart = better</span><span>Now</span>
            </span>
          </>
        ) : (
          <p className="m-0 flex h-[170px] items-center text-[13px] text-on-ink-muted" data-testid="kw-band-empty">No saved ranking check in this range to draw a trend from.</p>
        )}
        <span className="flex items-start gap-2.5 rounded-[14px] bg-mint/10 p-3 text-[13px] leading-[1.5] text-[#E4F9F0]">
          <Sparkles className="mt-0.5 size-4 flex-none text-mint" strokeWidth={2.2} aria-hidden />
          <span data-testid="kw-insight">{insight}</span>
        </span>
      </div>
      <div className="flex min-w-0 flex-col justify-center gap-3">
        {[
          { key: "desktop", label: "Desktop", icon: Monitor, ink: "text-[#9FAEFF]", value: summary.avgNow.desktop },
          { key: "mobile", label: "Mobile", icon: Smartphone, ink: "text-mint", value: summary.avgNow.mobile },
        ].map((t) => (
          <div key={t.key} className="flex flex-col gap-1 rounded-[16px] bg-white/[0.06] p-4">
            <span className={cn("inline-flex items-center gap-1.5 text-[12px] font-extrabold uppercase tracking-[0.07em]", t.ink)}><t.icon className="size-3.5" aria-hidden />{t.label} · average position</span>
            <span className="text-[34px] font-extrabold leading-none tracking-[-0.03em]">{fmt(t.value)}</span>
            <span className="[&_*]:!text-current text-[12px] font-bold text-[#D7DEF7]">{positionDelta(comparison, t.key)}</span>
          </div>
        ))}
      </div>
    </section>
  )
}

/** "Where your keywords rank": the device switch and the five position bands — a click on a band filters the table to it. */
export function RankingDistribution({ summary, device, onDevice, band, onBand }) {
  const total = summary.bands.reduce((n, b) => n + b.count, 0)
  return (
    <section aria-label="Where your keywords rank" className="flex flex-col gap-3.5 rounded-section border border-line bg-card p-[18px]" data-testid="kw-distribution">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <span className="flex flex-col gap-0.5">
          <h2 className="m-0 text-[18px]">Where your keywords rank</h2>
          <span className="text-[12px] text-text-faint">Click a band to show only those keywords</span>
        </span>
        <div role="group" aria-label="Device" className="flex gap-0.5 rounded-control bg-zebra p-1">
          {[{ v: "desktop", label: "Desktop", icon: Monitor }, { v: "mobile", label: "Mobile", icon: Smartphone }].map((d) => (
            <button
              key={d.v}
              type="button"
              aria-pressed={device === d.v}
              onClick={() => onDevice(d.v)}
              className={cn("flex h-[34px] items-center gap-1.5 rounded-[9px] px-3 text-[13px] font-bold text-ink outline-none transition-[background-color,box-shadow] focus-visible:ring-[3px] focus-visible:ring-indigo/40", device === d.v ? "bg-card shadow-segment" : "bg-transparent hover:bg-card/60")}
            >
              <d.icon className="size-3.5" aria-hidden />{d.label}
            </button>
          ))}
        </div>
      </div>
      {total === 0 ? (
        <p className="m-0 rounded-[12px] border border-dashed border-line-hover px-4 py-5 text-center text-[13px] text-text-soft" data-testid="kw-bands-empty">No {device} position is known yet, so there is nothing to group.</p>
      ) : (
        <div className="flex h-11 gap-[3px] overflow-hidden rounded-[12px]" role="group" aria-label="Position bands">
          {summary.bands.map((b) => (
            <button
              key={b.key}
              type="button"
              aria-pressed={band === b.key}
              aria-label={`${b.label}: ${b.count} keywords`}
              onClick={() => onBand(band === b.key ? null : b.key)}
              className={cn("min-w-0 items-center justify-center overflow-hidden border-0 p-0 text-[14px] font-extrabold transition-opacity", b.count ? "flex" : "hidden", band && band !== b.key && "opacity-35")}
              style={{ flex: `${b.count} 1 0`, background: b.color, color: b.ink }}
            >
              {b.count}
            </button>
          ))}
        </div>
      )}
      <div className="grid gap-2" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(150px, 100%), 1fr))" }}>
        {summary.bands.map((b) => (
          <button
            key={b.key}
            type="button"
            aria-pressed={band === b.key}
            onClick={() => onBand(band === b.key ? null : b.key)}
            className="flex items-center gap-2.5 rounded-[12px] border-[1.5px] px-3 py-2.5 text-left text-ink transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40"
            style={{ borderColor: band === b.key ? b.color : "var(--line)", background: band === b.key ? "var(--row-hover)" : "var(--card)" }}
            data-testid={`kw-band-${b.key}`}
          >
            <span className="size-3 flex-none rounded-[4px]" style={{ background: b.color }} aria-hidden />
            <span className="flex min-w-0 flex-1 flex-col gap-px"><strong className="text-[13px]">{b.label}</strong><span className="text-[11px] text-text-faint">{b.sub}</span></span>
            <strong className="text-[18px]">{b.count}</strong>
          </button>
        ))}
      </div>
    </section>
  )
}

export { buildRankingSummary }
