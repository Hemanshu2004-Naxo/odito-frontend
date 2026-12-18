"use client"

import Link from "next/link"
import { Check, FileWarning, Sparkles, TrendingUp, Users, MousePointer2, Files, Link2, Star, Loader2, RotateCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { StatBox, StatGrid } from "@/components/ui/stat-box"
import { TONE_CLASSES, TONE_LABEL, changeTextClass, scoreTone } from "@/lib/score-tone"
import { cn } from "@/lib/utils"
import { EmptyNote, Meter, Ring } from "./parts"
import { formatCompact, formatInt, toneVar } from "./homeData"

// ── Key highlights ────────────────────────────────────────────────────────────

/** "+3 new · −1 lost", or a plain line when there is nothing (or no change) to show. */
function linkingDelta(last30) {
  if (!last30 || (last30.new === null && last30.lost === null)) return "Referring domains"
  if (!last30.new && !last30.lost) return "No change in 30 days"
  // Always the last 30 days (the only window saved for it), whatever range the page shows: said so, so it never looks like a 7- or 90-day count.
  return `+${formatInt(last30.new ?? 0)} new · −${formatInt(last30.lost ?? 0)} lost in 30 days`
}

/**
 * Six boxes (reference "Key highlights · last 28 days"). Each value is real or "—".
 * Organic traffic is compared with the saved figures at the start of the selected range (`trafficDelta`, the reports' MetricDelta).
 * @param {{ rangeLabel: string, top10: number|null, keywords: number|null, traffic: number|null, trafficDelta: React.ReactNode,
 *   clicks: number|null, clicksChange: number|null, pagesCrawled: number|null, linkingSites: number|null, last30: {new:number|null, lost:number|null}|null,
 *   rating: number|null, reviews: number|null }} props
 */
export function KeyHighlights(p) {
  return (
    <section aria-labelledby="kh" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="kh" className="m-0 text-[13px] font-bold uppercase text-text-faint" style={{ letterSpacing: "0.08em" }}>
          Key highlights · {p.rangeLabel}
        </h2>
        {p.recheck && (
          <span className="ml-auto flex flex-wrap items-center justify-end gap-2">
            {p.recheck.error && <span role="alert" className="max-w-72 text-right text-xs text-poor-ink">{p.recheck.error}</span>}
            <Button variant="outline" onClick={p.recheck.onClick} disabled={p.recheck.disabled} data-testid="highlights-quick-recheck"
              title="Refresh SEO, Accessibility and AI Visibility without running a full audit. Does not use a manual recrawl credit.">
              {p.recheck.busy ? <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <RotateCw aria-hidden="true" />}
              {p.recheck.busy ? "Rechecking…" : "Quick recheck"}
            </Button>
          </span>
        )}
      </div>
      {p.rangeNote ? <p className="-mt-1.5 m-0 text-[12px] text-text-faint" data-testid="highlights-range-note">{p.rangeNote}</p> : null}
      <StatGrid min={130} label="Key highlights">
        <StatBox label="Keywords in top 10" value={formatInt(p.top10)} icon={TrendingUp} accent="#0B1E4B" href="/app/organic-keywords"
          delta={p.keywords !== null ? `of ${formatInt(p.keywords)} ranking` : "No ranking data yet"} />
        <StatBox label="Organic traffic (est.)" value={formatCompact(p.traffic)} icon={Users} accent="#16A34A" href="/app/traffic-history"
          delta={p.traffic === null ? "Estimated visits / month" : p.trafficDelta} />
        <StatBox label="Clicks from Google" value={formatCompact(p.clicks)} icon={MousePointer2} accent="#4256D6" href="/app/google-visibility/search-console"
          delta={p.clicks === null ? "Search Console not connected" : p.clicksChange !== null ? `${p.clicksChange > 0 ? "↑" : "↓"} ${Math.abs(Math.round(p.clicksChange))}%` : p.rangeLabel}
          deltaClassName={p.clicksChange !== null && p.clicks !== null ? changeTextClass(p.clicksChange > 0) : "text-text-soft"} />
        <StatBox label="Pages crawled" value={formatInt(p.pagesCrawled)} icon={Files} accent="#0A86A0" href="/app/onpage"
          delta="In the latest audit" />
        <StatBox label="Linking sites" value={formatCompact(p.linkingSites)} icon={Link2} accent="#7647D1" href="/app/referring-domains"
          delta={linkingDelta(p.last30)} />
        <StatBox label="Google reviews" value={p.rating !== null ? p.rating.toFixed(1) : "—"} icon={Star} accent="#CA8A04" href="/app/google-visibility/business-profile/reviews"
          delta={p.reviews !== null ? `${formatInt(p.reviews)} reviews` : "Business Profile not connected"} />
      </StatGrid>
    </section>
  )
}

// ── Summary across all areas ─────────────────────────────────────────────────

/**
 * Reference "AI summary across all 12 areas". The paragraph in the reference
 * is AI-written; there is no endpoint for it, so the line here is built from
 * the real scores (strongest / weakest area). The 12 cards are real metrics.
 *
 * @param {{ areas: Array<{ name: string, href: string, icon: any, metric: string|null, tone: "good"|"fair"|"poor"|null, text: string }>, generatedFrom: string|null }} props
 */
export function AreaSummary({ areas, generatedFrom }) {
  const scored = areas.filter((a) => a.score !== null && a.score !== undefined)
  const best = scored.length ? scored.reduce((x, y) => (y.score > x.score ? y : x)) : null
  const worst = scored.length ? scored.reduce((x, y) => (y.score < x.score ? y : x)) : null
  return (
    <section aria-labelledby="as" className="flex flex-col gap-[18px] rounded-feature border border-info-border p-6" style={{ background: "linear-gradient(110deg,var(--info-surface) 0%,var(--card) 40%,var(--info-surface) 80%)" }}>
      <div className="flex min-w-[260px] flex-1 items-start gap-3.5">
        <span aria-hidden="true" className="flex size-11 flex-none items-center justify-center rounded-lg bg-teal text-white">
          <Sparkles className="size-5" strokeWidth={2} />
        </span>
        <div className="flex flex-col gap-1.5">
          <h2 id="as" className="m-0 text-[20px]">Summary across all {areas.length} areas</h2>
          <p className="m-0 max-w-[820px] text-[15px] leading-[1.6] text-body-text">
            {best && worst && best !== worst ? (
              <>Strongest: <strong>{best.name} {best.metric}</strong>. Needs the most work: <strong>{worst.name} {worst.metric}</strong>. Open any area below for what to fix.</>
            ) : (
              <>Each card shows that area&apos;s latest result. Open one for the details.</>
            )}
          </p>
        </div>
      </div>
      <div className="grid gap-2.5" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(270px, 100%), 1fr))" }}>
        {areas.map((a) => {
          const t = a.tone ? TONE_CLASSES[a.tone] : null
          const Icon = a.icon
          return (
            <Link key={a.name} href={a.href}
              className="flex flex-col gap-2 rounded-tile border border-line-subtle bg-card p-3.5 text-foreground transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-[3px] hover:border-line-hover hover:shadow-lift focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40 motion-reduce:hover:translate-y-0">
              <div className="flex items-center gap-2.5">
                <span aria-hidden="true" className={cn("flex size-[30px] flex-none items-center justify-center rounded-[9px]", t ? t.pill : "bg-track text-text-soft")}>
                  <Icon className="size-[15px]" strokeWidth={2} />
                </span>
                <span className="flex-1 text-[14px] font-bold">{a.name}</span>
                {a.metric && (
                  <span className={cn("rounded-full px-[9px] py-[3px] text-[12px] font-extrabold", t ? t.pill : "bg-track text-text-soft")}>{a.metric}</span>
                )}
              </div>
              <span className="text-[13px] leading-[1.5] text-text-soft">{a.text}</span>
            </Link>
          )
        })}
      </div>
      {generatedFrom && <span className="text-[12px] text-text-faint">{generatedFrom}</span>}
    </section>
  )
}

// ── AI search ────────────────────────────────────────────────────────────────

/**
 * Four AI-readiness cards (reference "AI search"): ring + status pill + three sub-bars.
 * @param {{ cards: Array<{ name: string, desc: string, href: string, score: number|null, subs: Array<{ label: string, value: number|null }> }> }} props
 */
export function AiSearchCards({ cards }) {
  return (
    <div className="grid gap-3.5" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(240px, 100%), 1fr))" }}>
      {cards.map((c) => {
        const tone = scoreTone(c.score)
        return (
          <Link key={c.name} href={c.href}
            className="flex flex-col gap-3.5 rounded-section border border-line bg-card p-[18px] text-foreground transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-[3px] hover:border-line-hover hover:shadow-lift focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40 motion-reduce:hover:translate-y-0">
            <div className="flex items-center gap-3.5">
              <Ring score={c.score} color={toneVar(c.score)} label={`${c.name} score ${c.score ?? "not available"}`} />
              <div className="flex min-w-0 flex-col gap-[3px]">
                <span className="text-[16px] font-extrabold">{c.name}</span>
                <span className="text-[12px] text-text-faint">{c.desc}</span>
                <span className={cn("self-start rounded-full px-2 py-[3px] text-[11px] font-bold", tone ? TONE_CLASSES[tone].pill : "bg-track text-text-soft")}>
                  {tone ? TONE_LABEL[tone] : "Not scanned yet"}
                </span>
              </div>
            </div>
            <div className="flex flex-col gap-2">
              {c.subs.map((s) => (
                <div key={s.label} className="flex flex-col gap-1">
                  <div className="flex justify-between text-[12px]">
                    <span className="text-text-soft">{s.label}</span>
                    <span className="font-bold">{s.value === null ? "—" : Math.round(s.value)}</span>
                  </div>
                  <Meter percent={s.value ?? 0} color={toneVar(s.value)} />
                </div>
              ))}
            </div>
          </Link>
        )
      })}
    </div>
  )
}

/**
 * "Can AI assistants read your site" (reference), from the AISO hub's bot statuses.
 * The reference's "Add it for me" action has no backend; the llms.txt row links to AISO instead.
 * @param {{ bots: ReturnType<typeof import("./homeData").mapAiBots> | null }} props
 */
export function AiReadSite({ bots }) {
  if (!bots || bots.known === 0) {
    return (
      <div className="flex flex-col gap-3 rounded-feature border border-line bg-card p-6">
        <h3 className="m-0 text-[20px]">Can AI assistants read your site?</h3>
        <EmptyNote href="/app/aiso" cta="Open AISO">AI crawler access hasn&apos;t been checked for this project yet.</EmptyNote>
      </div>
    )
  }
  const all = bots.allowed === bots.known
  return (
    <div className="flex flex-col gap-[18px] rounded-feature border border-line bg-card p-6">
      <div className="flex flex-wrap items-center gap-4">
        <span aria-hidden="true" className={cn("flex size-[52px] flex-none items-center justify-center rounded-full", all ? "bg-good-surface text-good-ink" : "bg-poor-surface text-poor-ink")}>
          {all ? <Check className="size-[26px]" strokeWidth={2.6} /> : <FileWarning className="size-6" strokeWidth={2.2} />}
        </span>
        <div className="flex min-w-[240px] flex-1 flex-col gap-1">
          <h3 className="m-0 text-[20px]">{all ? "Yes, AI assistants can read your site" : `${bots.known - bots.allowed} AI assistant${bots.known - bots.allowed === 1 ? " is" : "s are"} blocked`}</h3>
          <span className="text-[14px] text-text-faint">
            {bots.allowed} of {bots.known} assistants are allowed in.{bots.llms === "missing" ? " One small file is missing that helps them understand you faster." : ""}
          </span>
        </div>
      </div>
      <div className="grid gap-2.5" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(170px, 100%), 1fr))" }}>
        {bots.rows.map((b) => (
          <div key={b.key} className={cn("flex flex-col gap-2.5 rounded-tile border p-3.5", b.canRead === false ? "border-poor-border bg-poor-surface-soft" : "border-good-border bg-[#F6FCF9] dark:bg-good-surface")}>
            <div className="flex items-center gap-2.5">
              <span aria-hidden="true" className="flex size-9 flex-none items-center justify-center rounded-md text-[15px] font-extrabold text-white" style={{ background: b.color }}>
                {b.name.charAt(0)}
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="text-[15px] font-extrabold">{b.name}</span>
                <span className="text-[11px] text-text-faint">{b.bot}</span>
              </span>
            </div>
            <span className={cn("flex items-center gap-1.5 text-[13px] font-bold", b.canRead === false ? "text-poor-ink" : b.canRead ? "text-good-ink" : "text-text-faint")}>
              {b.canRead === false ? "Blocked" : b.canRead ? (<><Check className="size-3.5" strokeWidth={3} aria-hidden="true" />Can read your site</>) : "Not checked"}
            </span>
          </div>
        ))}
      </div>
      {bots.llms === "missing" && (
        <div className="flex flex-wrap items-center gap-3.5 rounded-tile border-[1.5px] border-dashed border-[#F7B6C4] bg-poor-surface-soft p-4">
          <span aria-hidden="true" className="flex size-10 flex-none items-center justify-center rounded-control bg-[#FFE3EA] text-poor-ink">
            <FileWarning className="size-[18px]" strokeWidth={2} />
          </span>
          <div className="flex min-w-[220px] flex-1 flex-col gap-[3px]">
            <span className="text-[15px] font-extrabold">llms.txt is missing</span>
            <span className="text-[13px] text-text-soft">A short &quot;about us&quot; note for AI that lists your key pages and services.</span>
          </div>
          <Link href="/app/aiso" className="inline-flex h-10 items-center rounded-control bg-ink px-3.5 text-[13px] font-bold text-white hover:bg-ink-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40">
            See how to add it
          </Link>
        </div>
      )}
      <span className="text-[12px] text-text-faint">Being allowed in isn&apos;t the same as being recommended. That&apos;s what your AEO and GEO scores above measure.</span>
    </div>
  )
}
