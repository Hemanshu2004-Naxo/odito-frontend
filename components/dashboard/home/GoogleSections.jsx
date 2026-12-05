"use client"

import { TrendingUp, Star, MapPin, Eye, Gauge, Smartphone, BarChart3, Sparkles } from "lucide-react"
import { cn } from "@/lib/utils"
import { TONE_CLASSES, TONE_LABEL, scoreTone } from "@/lib/score-tone"
import { formatMetricValue, metricStatus, metricValue } from "@/lib/pagespeed/metrics"
import { AxisLabels, DashCard, Dot, EmptyNote, GridLines, HeaderLink, Meter, Ring } from "./parts"
import { areaPath, changeLabel, formatInt, linePath, rankChangeLabel, toneVar } from "./homeData"

const twoUp = { gridTemplateColumns: "repeat(auto-fit, minmax(min(380px, 100%), 1fr))" }

/** A grid row of two Dashboard cards (reference: auto-fit, 380px min, 20px gap). */
export function CardRow({ children, min = 380 }) {
  return <div className="grid gap-5" style={{ ...twoUp, gridTemplateColumns: `repeat(auto-fit, minmax(min(${min}px, 100%), 1fr))` }}>{children}</div>
}

// ── Keyword positions (tracked keywords) ─────────────────────────────────────

/** @param {{ rows: ReturnType<typeof import("./homeData").trackedKeywordRows> }} props */
export function KeywordPositionsCard({ rows }) {
  const change = (c) => {
    const l = rankChangeLabel(c)
    return <span className={cn("text-[12px] font-bold", l.good === null ? "text-text-faint" : l.good ? "text-good-ink" : "text-poor-ink")}>{l.text}</span>
  }
  return (
    <DashCard icon={TrendingUp} iconColor="var(--ink)" title="Keyword positions in Google" action={<HeaderLink href="/app/keywords" />}>
      {rows.length === 0 ? (
        <EmptyNote href="/app/keywords" cta="Add keywords">No tracked keywords yet.</EmptyNote>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[420px] border-separate border-spacing-0 text-[14px]">
            <caption className="sr-only">Tracked keyword positions in Google search and Google Maps</caption>
            <thead>
              <tr className="text-left text-[12px] font-bold uppercase tracking-[0.05em] text-text-faint">
                <th scope="col" className="px-3 py-2 font-bold">Keyword</th>
                <th scope="col" className="w-32 px-3 py-2 font-bold">Position</th>
                <th scope="col" className="w-24 px-3 py-2 font-bold">Maps</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.id} className={i % 2 ? "" : "bg-zebra"}>
                  <td className="rounded-l-control px-3 py-3 font-semibold">{r.keyword}</td>
                  <td className="px-3 py-3" data-testid="home-kw-position">{r.position !== null
                    ? <span className="flex items-baseline gap-[5px]"><strong className="text-[16px]">{r.position}</strong>{change(r.change)}</span>
                    : <span className="text-[13px] font-semibold text-text-faint">Not ranked</span>}</td>
                  <td className="rounded-r-control px-3 py-3" data-testid="home-kw-maps">{r.maps !== null
                    ? <span title="Google Maps position" className="inline-flex items-center gap-1 whitespace-nowrap text-[14px] font-bold text-good-ink-strong"><MapPin className="size-3.5" aria-hidden />#{r.maps}</span>
                    : <span className="text-text-faint">—</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </DashCard>
  )
}

// ── Reviews & sentiment ───────────────────────────────────────────────────────

/**
 * @param {{ connected: boolean, rating: number|null, total: number|null, newInPeriod: number|null, periodLabel: string,
 *   sentiment: { positive: number, neutral: number, negative: number, positivePercent: number|null } | null,
 *   themes: Array<{ id: string, name: string, reviewCount: number, positivePercent: number, negativePercent: number }> }} props
 */
export function ReviewsCard({ connected, rating, total, newInPeriod, periodLabel, sentiment, themes }) {
  const sum = sentiment ? sentiment.positive + sentiment.neutral + sentiment.negative : 0
  return (
    <DashCard icon={Star} iconColor="var(--accent-amber)" title="Reviews & sentiment" gap="gap-4" action={<HeaderLink href="/app/google-visibility/business-profile/reviews" />}>
      {!connected ? (
        <EmptyNote href="/app/google-visibility/business-profile" cta="Connect Business Profile">Connect your Google Business Profile to see reviews here.</EmptyNote>
      ) : (
        <>
          <div className="flex flex-wrap gap-3.5">
            <div className="flex min-w-[150px] flex-1 flex-col gap-1 rounded-tile bg-surface-subtle p-3.5">
              <div className="flex items-baseline gap-1.5"><span className="text-[34px] font-extrabold tracking-[-0.03em]">{rating !== null ? rating.toFixed(1) : "—"}</span><span className="text-[13px] text-text-faint">avg rating</span></div>
              {rating !== null && <span className="text-[18px] tracking-[2px] text-[#F59E0B]" aria-label={`${rating.toFixed(1)} out of 5 stars`}>{"★".repeat(Math.round(rating))}{"☆".repeat(5 - Math.round(rating))}</span>}
            </div>
            <div className="flex min-w-[150px] flex-1 flex-col gap-1 rounded-tile bg-surface-subtle p-3.5">
              <div className="flex items-baseline gap-1.5">
                <span className="text-[34px] font-extrabold tracking-[-0.03em]">{formatInt(total)}</span>
                {newInPeriod !== null && newInPeriod !== 0 && <span className={cn("text-[12px] font-bold", newInPeriod > 0 ? "text-good-ink" : "text-poor-ink")}>{newInPeriod > 0 ? "↑" : "↓"} {Math.abs(newInPeriod)} {periodLabel}</span>}
              </div>
              <span className="text-[13px] text-text-faint">Google reviews</span>
            </div>
          </div>
          {sentiment && sum > 0 && (
            <div className="flex flex-col gap-2">
              <div className="flex justify-between text-[13px] font-bold"><span>What customers feel</span><span className="text-good-ink">{Math.round((sentiment.positive / sum) * 100)}% positive</span></div>
              <div className="flex h-3.5 gap-[3px] overflow-hidden rounded-[7px]" role="img"
                aria-label={`Sentiment: ${Math.round((sentiment.positive / sum) * 100)}% positive, ${Math.round((sentiment.neutral / sum) * 100)}% neutral, ${Math.round((sentiment.negative / sum) * 100)}% negative`}>
                {[["positive", "var(--good)"], ["neutral", "var(--line-strong)"], ["negative", "var(--poor)"]].map(([k, c]) =>
                  sentiment[k] > 0 ? <div key={k} className="rounded-[4px]" style={{ flex: sentiment[k], background: c }} /> : null)}
              </div>
              <div className="flex flex-wrap gap-3.5 text-[12px] text-text-faint">
                <span className="flex items-center gap-[5px]"><Dot color="var(--good)" />Positive {sentiment.positive}</span>
                <span className="flex items-center gap-[5px]"><Dot color="var(--line-strong)" />Neutral {sentiment.neutral}</span>
                <span className="flex items-center gap-[5px]"><Dot color="var(--poor)" />Negative {sentiment.negative}</span>
              </div>
            </div>
          )}
          {themes.length > 0 && (
            <div className="flex flex-col gap-2">
              <span className="text-[13px] font-bold">What they talk about</span>
              <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
                {themes.map((t) => {
                  const neg = t.negativePercent > t.positivePercent
                  return (
                    <li key={t.id} className={cn("flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[13px] font-semibold", neg ? "bg-poor-surface text-[#9F1D3F]" : "bg-good-surface text-[#0E5E42]")}>
                      {neg ? "−" : "+"} {t.name} <span className="font-extrabold">{t.reviewCount}</span>
                    </li>
                  )
                })}
              </ul>
            </div>
          )}
        </>
      )}
    </DashCard>
  )
}

// ── Search Console top 5 ──────────────────────────────────────────────────────

/** @param {{ title: string, column: string, icon: any, rows: Array<{ name: string, clicks: number, impressions: number, position: number, ctr: number }>, connected: boolean }} props */
export function GscTopCard({ title, column, icon, rows, connected }) {
  const max = Math.max(1, ...rows.map((r) => r.clicks || 0))
  const posClass = (p) => (p <= 10 ? "text-good-ink" : p <= 20 ? "text-fair-ink" : "text-poor-ink")
  return (
    <DashCard icon={icon} iconColor="var(--indigo)" title={title} subtitle="Google Search Console" gap="gap-3" action={<HeaderLink href="/app/google-visibility/search-console">View all</HeaderLink>}>
      {!connected ? (
        <EmptyNote href="/app/google-visibility/search-console" cta="Connect Search Console">Connect Search Console to see your top {column.toLowerCase()}s.</EmptyNote>
      ) : rows.length === 0 ? (
        <EmptyNote>No Search Console data stored yet.</EmptyNote>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-[13px]">
            <caption className="sr-only">{title}</caption>
            <thead>
              <tr className="text-left text-[11px] font-bold uppercase tracking-[0.05em] text-text-faint">
                <th scope="col" className="px-2.5 py-2 font-bold">{column}</th>
                <th scope="col" className="w-[92px] px-2.5 py-2 font-bold">Clicks</th>
                <th scope="col" className="w-[82px] px-2.5 py-2 font-bold">Impr.</th>
                <th scope="col" className="w-16 px-2.5 py-2 font-bold">Pos.</th>
                <th scope="col" className="w-[58px] px-2.5 py-2 font-bold">CTR</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.name} className="border-t border-line-row">
                  <td className="max-w-0 truncate px-2.5 py-[11px] font-semibold" title={r.name}>{r.name}</td>
                  <td className="px-2.5 py-[11px]"><span className="flex flex-col gap-1"><strong>{formatInt(r.clicks)}</strong><Meter percent={(r.clicks / max) * 100} color="var(--indigo)" height={4} /></span></td>
                  <td className="px-2.5 py-[11px] text-text-soft">{formatInt(r.impressions)}</td>
                  <td className={cn("px-2.5 py-[11px] font-bold", posClass(r.position))}>{r.position.toFixed(1)}</td>
                  <td className="px-2.5 py-[11px] text-text-soft">{(r.ctr * 100).toFixed(1)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </DashCard>
  )
}

// ── Business Profile ──────────────────────────────────────────────────────────

const ACTIONS = [
  { key: "clicks", label: "Website visits", color: "#4256D6" },
  { key: "directions", label: "Directions", color: "#16A34A" },
  { key: "calls", label: "Calls", color: "#1FBFD6" },
]
const VIEWS = [
  { key: "search", label: "Google Search views", color: "#0A86A0" },
  { key: "maps", label: "Google Maps views", color: "#7647D1" },
]

function Totals({ items, totals, changes, cols }) {
  return (
    <div className="grid gap-2.5 border-t border-line-row pt-3.5" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
      {items.map((m) => {
        const ch = changeLabel(changes?.[m.key])
        return (
          <div key={m.key} className="flex flex-col gap-1">
            <span className="flex items-center gap-1.5 text-[12px] text-text-faint"><Dot color={m.color} round />{m.label}</span>
            <span className="text-[24px] font-extrabold">{formatInt(totals?.[m.key])} {ch && <span className={cn("text-[12px]", (changes?.[m.key] ?? 0) >= 0 ? "text-good-ink" : "text-poor-ink")}>{ch}</span>}</span>
          </div>
        )
      })}
    </div>
  )
}

/** @param {{ connected: boolean, weeks: Array<{ label: string, values: Record<string, number> }>, totals: any, changes: any, periodLabel: string }} props */
export function GbpActionsCard({ connected, weeks, totals, changes, periodLabel }) {
  const max = Math.max(1, ...weeks.flatMap((w) => ACTIONS.map((a) => w.values[a.key] || 0)))
  const groupW = 500 / Math.max(1, weeks.length)
  const bw = Math.min(18, groupW / 4.5)
  return (
    <DashCard icon={MapPin} iconColor="var(--good-ink)" title="GBP customer actions" subtitle={`${periodLabel} · weekly`} action={<HeaderLink href="/app/google-visibility/business-profile" />}>
      {!connected ? (
        <EmptyNote href="/app/google-visibility/business-profile" cta="Connect Business Profile">Connect your Google Business Profile to see customer actions.</EmptyNote>
      ) : weeks.length === 0 ? (
        <EmptyNote>No Business Profile activity stored for this period.</EmptyNote>
      ) : (
        <>
          <svg width="100%" height="180" viewBox="0 0 500 180" preserveAspectRatio="none" role="img" aria-label="Weekly website visits, direction requests and calls from Google Business Profile">
            <GridLines w={500} ys={[40, 100, 170]} />
            {weeks.map((w, wi) =>
              ACTIONS.map((a, ai) => {
                const h = ((w.values[a.key] || 0) / max) * 140
                const x = wi * groupW + groupW / 2 - (bw * 1.5 + 4) + ai * (bw + 4)
                return <rect key={`${wi}-${a.key}`} x={x.toFixed(1)} y={(170 - h).toFixed(1)} width={bw} height={h.toFixed(1)} fill={a.color} />
              })
            )}
          </svg>
          <div className="flex justify-around text-[12px] text-text-faint" aria-hidden="true">{weeks.map((w) => <span key={w.label}>{w.label}</span>)}</div>
          <Totals items={ACTIONS} totals={totals} changes={changes} cols={3} />
        </>
      )}
    </DashCard>
  )
}

/** @param {{ connected: boolean, series: any[], totals: any, changes: any, periodLabel: string, axis: string[] }} props */
export function GbpViewsCard({ connected, series, totals, changes, periodLabel, axis }) {
  const max = Math.max(1, ...series.flatMap((r) => VIEWS.map((v) => r[v.key] || 0)))
  const s = series.map((r) => r.search || 0)
  const m = series.map((r) => r.maps || 0)
  return (
    <DashCard icon={Eye} iconColor="var(--teal)" title="GBP listing views" subtitle={periodLabel} action={<HeaderLink href="/app/google-visibility/business-profile" />}>
      {!connected ? (
        <EmptyNote href="/app/google-visibility/business-profile" cta="Connect Business Profile">Connect your Google Business Profile to see listing views.</EmptyNote>
      ) : series.length === 0 ? (
        <EmptyNote>No Business Profile views stored for this period.</EmptyNote>
      ) : (
        <>
          <svg width="100%" height="180" viewBox="0 0 500 180" preserveAspectRatio="none" role="img" aria-label="Daily profile views from Google Search and Google Maps">
            <GridLines w={500} ys={[40, 100, 170]} />
            <path d={areaPath(s, 500, 180, { max, bottom: 10 })} fill="var(--teal-surface)" />
            <path d={linePath(s, 500, 180, { max, bottom: 10 })} fill="none" stroke="#0A86A0" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            <path d={linePath(m, 500, 180, { max, bottom: 10 })} fill="none" stroke="#7647D1" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          </svg>
          <AxisLabels labels={axis} />
          <Totals items={VIEWS} totals={totals} changes={changes} cols={2} />
        </>
      )}
    </DashCard>
  )
}

// ── Page speed + Core Web Vitals ─────────────────────────────────────────────

const CWV = [
  ["fcp", "First paint (FCP)"],
  ["lcp", "Main content (LCP)"],
  ["tbt", "Blocking time (TBT)"],
  ["cls", "Layout shift (CLS)"],
  ["ttfb", "Server response (TTFB)"],
]
const STATUS_DOT = { good: "var(--good)", needs_improvement: "var(--fair)", poor: "var(--poor)", missing: "var(--line-strong)" }

/** @param {{ mobile: any|null, desktop: any|null, checkedAt: string|null }} props */
export function SpeedCard({ mobile, desktop, checkedAt }) {
  const devices = [["Desktop", desktop], ["Mobile", mobile]].filter(([, d]) => d)
  return (
    <DashCard icon={Gauge} iconColor="#E11D48" title="Page speed & load time" subtitle={checkedAt ? `Lighthouse · ${checkedAt}` : "Lighthouse"} gap="gap-4" action={<HeaderLink href="/app/pagespeed" />}>
      {devices.length === 0 ? (
        <EmptyNote href="/app/pagespeed" cta="Open Performance">No PageSpeed results for this project yet.</EmptyNote>
      ) : (
        <>
          <div className="flex flex-wrap gap-3.5">
            {devices.map(([name, d]) => {
              const score = d.performance_score ?? null
              const tone = scoreTone(score)
              const lcp = metricValue(d, "lcp")
              return (
                <div key={name} className="flex min-w-[150px] flex-1 items-center gap-3.5 rounded-tile bg-surface-subtle p-3.5">
                  <Ring score={score} size={72} color={toneVar(score)} label={`${name} performance ${score ?? "not available"} of 100`} />
                  <div className="flex flex-col gap-[3px]">
                    <span className="text-[15px] font-extrabold">{name}</span>
                    {lcp !== null && <span className="text-[13px] text-text-soft">Loads in <strong>{formatMetricValue("lcp", lcp)}</strong></span>}
                    {tone && <span className={cn("self-start rounded-full px-2 py-[3px] text-[11px] font-bold", TONE_CLASSES[tone].pill)}>{tone === "poor" ? "Poor" : TONE_LABEL[tone]}</span>}
                  </div>
                </div>
              )
            })}
          </div>
          <table className="w-full text-[13px]">
            <caption className="sr-only">Core Web Vitals, desktop and mobile</caption>
            <thead>
              <tr className="text-left text-[11px] font-bold uppercase tracking-[0.05em] text-text-faint">
                <th scope="col" className="px-1 py-1.5 font-bold">Metric</th>
                <th scope="col" className="w-[84px] px-1 py-1.5 font-bold">Desktop</th>
                <th scope="col" className="w-[84px] px-1 py-1.5 font-bold">Mobile</th>
              </tr>
            </thead>
            <tbody>
              {CWV.map(([key, label]) => (
                <tr key={key} className="border-t border-line-row">
                  <td className="px-1 py-[9px] text-body-text">{label}</td>
                  {[desktop, mobile].map((d, i) => {
                    const v = d ? metricValue(d, key) : null
                    return (
                      <td key={i} className="px-1 py-[9px] font-bold">
                        <span className="flex items-center gap-1.5">
                          <Dot round color={STATUS_DOT[metricStatus(key, v)]} />
                          {v === null ? "—" : formatMetricValue(key, v)}
                        </span>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </DashCard>
  )
}

// ── Devices ──────────────────────────────────────────────────────────────────

/** @param {{ connected: boolean, shares: ReturnType<typeof import("./homeData").deviceShares>, periodLabel: string, mobileLcp: string|null }} props */
export function DevicesCard({ connected, shares, periodLabel, mobileLcp }) {
  const C = 2 * Math.PI * 72
  let offset = 0
  const mobile = shares.rows.find((r) => r.key === "mobile")
  return (
    <DashCard icon={Smartphone} iconColor="var(--accent-violet)" title="Visitors by device" subtitle={`Google Analytics · ${periodLabel}`} gap="gap-4" action={<HeaderLink href="/app/google-visibility/analytics" />}>
      {!connected ? (
        <EmptyNote href="/app/google-visibility/analytics" cta="Connect Analytics">Connect Google Analytics to see visitors by device.</EmptyNote>
      ) : shares.rows.length === 0 ? (
        <EmptyNote>No Analytics sessions stored for this period.</EmptyNote>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-center gap-6">
            <div className="relative size-[190px]">
              <svg width="190" height="190" viewBox="0 0 190 190" role="img" aria-label={shares.rows.map((r) => `${r.label} ${Math.round(r.percent)}%`).join(", ")}>
                <circle cx="95" cy="95" r="72" fill="none" stroke="var(--meter-track)" strokeWidth="26" />
                {shares.rows.map((r) => {
                  const len = (C * r.percent) / 100
                  const el = <circle key={r.key} cx="95" cy="95" r="72" fill="none" stroke={r.color} strokeWidth="26" strokeDasharray={`${len.toFixed(1)} ${C.toFixed(1)}`} strokeDashoffset={(-offset).toFixed(1)} transform="rotate(-90 95 95)" />
                  offset += len
                  return el
                })}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-[28px] font-extrabold tracking-[-0.02em]">{formatInt(shares.total)}</span>
                <span className="text-[12px] text-text-faint">sessions</span>
              </div>
            </div>
            <ul className="m-0 flex min-w-[160px] list-none flex-col gap-3.5 p-0">
              {shares.rows.map((r) => (
                <li key={r.key} className="flex items-center gap-2.5">
                  <Dot color={r.color} size={10} />
                  <span className="flex-1 text-[14px] text-body-text">{r.label}</span>
                  <span className="text-[18px] font-extrabold">{formatInt(r.value)}</span>
                  <span className="w-[34px] text-right text-[12px] text-text-faint">{Math.round(r.percent)}%</span>
                </li>
              ))}
            </ul>
          </div>
          {mobile && mobile.percent >= 50 && mobileLcp && (
            <div className="flex items-start gap-2.5 rounded-lg bg-poor-surface-soft px-3.5 py-3 text-[13px] leading-[1.5] text-[#6B1A30] dark:text-poor-ink">
              <Sparkles className="mt-0.5 size-4 flex-none" aria-hidden="true" />
              <span>{Math.round(mobile.percent)}% of visitors are on mobile, where your pages take {mobileLcp} to load. Speeding up mobile is the fix that reaches the most people.</span>
            </div>
          )}
        </>
      )}
    </DashCard>
  )
}

// ── All traffic ──────────────────────────────────────────────────────────────

/**
 * Reference "All traffic". Analytics has channel TOTALS but no per-channel daily
 * series, so the tiles are the channels and the chart is total daily sessions
 * (the reference's tap-to-focus per channel is left out: there is no line per channel to focus).
 *
 * @param {{ connected: boolean, channels: ReturnType<typeof import("./homeData").topChannels>, daily: number[], axis: string[], periodLabel: string }} props
 */
export function AllTrafficCard({ connected, channels, daily, axis, periodLabel }) {
  return (
    <DashCard icon={BarChart3} iconColor="var(--teal)" title="All traffic" subtitle={`Google Analytics · ${periodLabel}`} gap="gap-4" action={<HeaderLink href="/app/google-visibility/analytics" />}>
      {!connected ? (
        <EmptyNote href="/app/google-visibility/analytics" cta="Connect Analytics">Connect Google Analytics to see where your visitors come from.</EmptyNote>
      ) : (
        <>
          {channels.length > 0 && (
            <ul className="m-0 grid list-none gap-2.5 p-0" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(150px, 100%), 1fr))" }}>
              {channels.map((c) => (
                <li key={c.key} className="flex flex-col gap-1 rounded-lg border-2 border-line bg-card px-3.5 py-3">
                  <span className="flex items-center gap-1.5 text-[12px] text-text-faint"><Dot color={c.color} round />{c.label}</span>
                  <span className="text-[24px] font-extrabold">{formatInt(c.sessions)}</span>
                </li>
              ))}
            </ul>
          )}
          {daily.length > 1 ? (
            <>
              <svg width="100%" height="220" viewBox="0 0 800 220" preserveAspectRatio="none" role="img" aria-label="Daily sessions, all sources">
                <GridLines w={800} ys={[50, 130, 210]} />
                <path d={areaPath(daily, 800, 220, { bottom: 10 })} fill="var(--good-surface-strong)" />
                <path d={linePath(daily, 800, 220, { bottom: 10 })} fill="none" stroke="#16A34A" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
              </svg>
              <AxisLabels labels={axis} />
              <span className="text-[12px] text-text-faint">Daily sessions, all sources</span>
            </>
          ) : (
            <EmptyNote>No daily Analytics data stored for this period.</EmptyNote>
          )}
        </>
      )}
    </DashCard>
  )
}
