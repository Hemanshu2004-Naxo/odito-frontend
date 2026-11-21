"use client"

import Link from "next/link"
import { StatBox, StatGrid } from "@/components/ui/stat-box"
import { Skeleton } from "@/components/ui/skeleton"
import { TONE_CLASSES, changeTextClass, scoreTone } from "@/lib/score-tone"
import { cn } from "@/lib/utils"
import { ACCENT, MISSING, MONTH_COLUMNS, deltaText, formatCount, halfTrend, profileViews } from "./profileView"

/**
 * The Business Profile page's body from the design reference: five boxes (Rating, Profile views, Website clicks, Calls, Directions), the
 * "needs your attention" card, the month-by-month table and the profile-completeness list. Every figure is from data the page already
 * fetched (see profileView.js); a section with nothing to show says so, or is left out, instead of printing zeros.
 */

const REVIEWS_HREF = "/app/google-visibility/business-profile/reviews"
const HEAD = "bg-surface-subtle px-[18px] py-[9px] text-[11px] font-extrabold uppercase tracking-[0.05em] text-text-faint"

function Panel({ title, note, aside, children, testId }) {
  return (
    <section aria-label={title} className="min-w-0 overflow-hidden rounded-section border border-line bg-card" data-testid={testId}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-[18px] py-3.5">
        <span className="flex flex-col gap-0.5">
          <h2 className="m-0 text-[18px]">{title}</h2>
          {note ? <span className="text-[12px] text-text-faint">{note}</span> : null}
        </span>
        {aside}
      </div>
      {children}
    </section>
  )
}

/** Rating links to Reviews; the other four are range totals with the second-half-vs-first-half change. */
export function BpKpis({ rating, reviewCount, totals, series, loading }) {
  if (loading) {
    return (
      <StatGrid testId="bp-kpis">
        {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-[132px] w-full rounded-stat" />)}
      </StatGrid>
    )
  }
  const views = profileViews(totals)
  const box = (key, label, value, keys, sub, accent, valueClassName) => {
    const d = deltaText(halfTrend(series, keys))
    return (
      <StatBox
        key={key} testId={`bp-kpi-${key}`} label={label} value={formatCount(value)} sub={sub} accent={accent}
        delta={d?.text} deltaClassName={d ? changeTextClass(d.good) : undefined} valueClassName={valueClassName}
      />
    )
  }
  return (
    <StatGrid testId="bp-kpis" label="Business Profile key numbers">
      <StatBox
        testId="bp-kpi-rating"
        label="Rating"
        value={typeof rating === "number" ? rating.toFixed(1) : MISSING}
        unit={typeof rating === "number" ? "★" : undefined}
        sub={typeof reviewCount === "number" ? `${reviewCount.toLocaleString("en-US")} Google reviews` : "Reviews unavailable"}
        accent={ACCENT.rating}
        href={REVIEWS_HREF}
      />
      {box("views", "Profile views", views, ["search", "maps"], totals ? `${formatCount(totals.search)} Search · ${formatCount(totals.maps)} Maps` : undefined, ACCENT.views)}
      {box("clicks", "Website clicks", totals?.clicks, ["clicks"], "From your profile", ACCENT.clicks)}
      {box("calls", "Calls", totals?.calls, ["calls"], "Tapped call on Google", ACCENT.calls, "text-good-ink-strong")}
      {box("directions", "Directions", totals?.directions, ["directions"], "Asked for directions", ACCENT.directions)}
    </StatGrid>
  )
}

/** "Needs your attention": one card per thing we can actually count. Nothing to show -> nothing rendered. */
export function BpAttention({ awaiting }) {
  if (typeof awaiting !== "number" || awaiting <= 0) return null
  return (
    <section aria-label="Needs your attention" className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(280px, 100%), 1fr))" }} data-testid="bp-attention">
      <Link
        href={REVIEWS_HREF}
        className="flex items-center gap-3 rounded-2xl border border-poor-border bg-poor-surface px-4 py-3.5 text-foreground transition-shadow hover:shadow-stat-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40"
      >
        <span className="flex size-9 flex-none items-center justify-center rounded-[10px] bg-poor text-[15px] font-extrabold text-white" data-testid="bp-awaiting">{awaiting.toLocaleString("en-US")}</span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <strong className="text-[14px]">{awaiting === 1 ? "review waiting for a reply" : "reviews waiting for a reply"}</strong>
          <span className="text-[12px] text-text-soft">Replies show patients you care and help ranking</span>
        </span>
        <span className="text-[13px] font-extrabold text-poor-ink">Reply →</span>
      </Link>
    </section>
  )
}

const MONTH_GRID = "grid grid-cols-[110px_repeat(5,minmax(0,1fr))] gap-3.5"

/** The last months, one row each, bars against the best month of that column. */
export function BpMonthly({ rows, loading }) {
  return (
    <Panel title="How people found and contacted you" note={rows.length ? `Last ${rows.length} month${rows.length === 1 ? "" : "s"} · bars compare each month with your best month` : undefined} testId="bp-monthly">
      {loading ? (
        <div className="p-[18px]"><Skeleton className="h-40 w-full" /></div>
      ) : rows.length === 0 ? (
        <p className="m-0 px-4 py-10 text-center text-[13px] text-text-faint">No monthly figures yet. Refresh the data once Google has processed recent activity.</p>
      ) : (
        <div className="overflow-x-auto">
          <div className="min-w-[860px]" role="table" aria-label="Monthly performance">
            <div role="row" className={cn(MONTH_GRID, HEAD)}>
              <span role="columnheader">Month</span>
              {MONTH_COLUMNS.map((c) => (
                <span key={c.key} role="columnheader" className="inline-flex items-center gap-1.5">
                  <span className="size-2.5 rounded-[3px]" style={{ background: c.color }} aria-hidden />{c.label}
                </span>
              ))}
            </div>
            {rows.map((m, i) => (
              <div key={m.key} role="row" data-testid="bp-month-row" className={cn(MONTH_GRID, "items-center border-t border-line-row px-[18px] py-[11px]", i === 0 && "bg-zebra")}>
                <strong role="cell" className="text-[13px]">
                  {m.label}
                  {m.partial ? <span className="block text-[11px] font-semibold text-text-faint">so far</span> : null}
                </strong>
                {m.cells.map((c) => (
                  <span key={c.key} role="cell" className="flex items-center gap-2">
                    <strong className="w-[34px] text-[13px] tabular-nums">{formatCount(c.value)}</strong>
                    <span className="block h-2 flex-1 rounded bg-track" aria-hidden>
                      <span className="block h-2 rounded" style={{ width: `${c.width}%`, background: c.color }} />
                    </span>
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
    </Panel>
  )
}

const STATUS = {
  ok: { label: "Complete", pill: TONE_CLASSES.good.pill },
  part: { label: "Partly", pill: TONE_CLASSES.fair.pill },
  miss: { label: "Missing", pill: TONE_CLASSES.poor.pill },
}
const ITEM_GRID = "grid grid-cols-[minmax(0,1fr)_110px_minmax(0,1.6fr)] gap-3"

/** Profile completeness: the items Odito can read from the profile, with what to do about each. */
export function BpCompleteness({ items, percent }) {
  if (!items.length) return null
  const tone = scoreTone(percent)
  return (
    <Panel
      title="Profile completeness"
      note="Complete profiles get more calls and rank higher in Maps. Counts only what Odito can read from your profile."
      testId="bp-completeness"
      aside={
        <span className="flex items-center gap-2.5" data-testid="bp-completeness-score">
          <span className="block h-2.5 w-40 rounded-[5px] bg-track" aria-hidden>
            <span className={cn("block h-2.5 rounded-[5px]", tone ? TONE_CLASSES[tone].bg : "bg-muted-pill")} style={{ width: `${percent ?? 0}%` }} />
          </span>
          <strong className="text-[15px] tabular-nums">{percent === null ? MISSING : `${percent}%`}</strong>
        </span>
      }
    >
      <div className="overflow-x-auto">
        <div className="min-w-[640px]" role="table" aria-label="Profile completeness">
          <div role="row" className={cn(ITEM_GRID, HEAD)}><span role="columnheader">Item</span><span role="columnheader">Status</span><span role="columnheader">Detail</span></div>
          {items.map((i) => (
            <div key={i.key} role="row" data-testid="bp-item" className={cn(ITEM_GRID, "items-center border-t border-line-row px-[18px] py-[11px]")}>
              <strong role="cell" className="text-[13px]">{i.name}</strong>
              <span role="cell"><span className={cn("rounded-full px-[9px] py-[3px] text-[11px] font-extrabold", STATUS[i.status].pill)}>{STATUS[i.status].label}</span></span>
              <span role="cell" className="text-[12px] text-text-soft">{i.detail}</span>
            </div>
          ))}
        </div>
      </div>
    </Panel>
  )
}
