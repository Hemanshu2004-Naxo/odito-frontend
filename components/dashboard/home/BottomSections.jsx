"use client"

import Link from "next/link"
import { Loader2, Play } from "lucide-react"
import { TONE_LABEL, scoreTone } from "@/lib/score-tone"
import { cn } from "@/lib/utils"
import { greeting, isNum, toneVar } from "./homeData"

const ARC = 345.6 // length of the reference's half-circle gauge path

/**
 * Dark hero (reference "health score" card): greeting, a line built from the
 * real scores, the half-circle gauge, four pillar bars, Watch video + Quick recheck.
 * The reference's AI-written headline and letter grade have no source; the
 * line names the weakest pillar and the label is the score state.
 *
 * @param {{ firstName: string|null, score: number|null, pillars: Array<{ label: string, score: number|null, href?: string }>,
 *   onRecheck: () => void, recheckDisabled: boolean, rechecking: boolean, recheckError: string|null }} props
 */
export function HeroCard({ firstName, score, pillars, onRecheck, recheckDisabled, rechecking, recheckError }) {
  const scored = pillars.filter((p) => isNum(p.score))
  const weakest = scored.length ? scored.reduce((a, b) => (b.score < a.score ? b : a)) : null
  const tone = scoreTone(score)
  const offset = isNum(score) ? (ARC * (1 - Math.max(0, Math.min(100, score)) / 100)).toFixed(1) : ARC
  return (
    <section aria-labelledby="hero-h" className="relative flex flex-col gap-5 overflow-hidden rounded-feature bg-[#0B1E4B] p-7 text-[#F4F5FA]">
      <div aria-hidden="true" className="absolute -top-[90px] -right-[90px] size-[260px] rounded-full border border-dashed border-[rgba(180,184,204,.25)]" />
      <div className="relative flex flex-col gap-1.5">
        <span className="text-[14px] text-[#B4B8CC]">{greeting()}{firstName ? `, ${firstName}` : ""}</span>
        <h2 id="hero-h" className="m-0 text-[28px] leading-[1.18] tracking-[-0.02em]" style={{ fontWeight: 700 }}>
          {isNum(score)
            ? weakest ? `Your site health is ${Math.round(score)}. ${weakest.label} needs the most work.` : `Your site health is ${Math.round(score)}.`
            : "Run an audit to see your site health."}
        </h2>
      </div>
      <div className="relative flex flex-wrap items-end gap-6">
        <div className="relative h-[140px] w-[240px]">
          <svg width="240" height="140" viewBox="0 0 260 150" role="img" aria-label={isNum(score) ? `Overall health ${Math.round(score)} out of 100, ${TONE_LABEL[tone]}` : "Overall health not available"}>
            <path d="M 20 132 A 110 110 0 0 1 240 132" fill="none" stroke="rgba(255,255,255,.12)" strokeWidth="18" strokeLinecap="round" />
            {isNum(score) && (
              <path d="M 20 132 A 110 110 0 0 1 240 132" fill="none" stroke={toneVar(score)} strokeWidth="18" strokeLinecap="round" strokeDasharray={ARC} strokeDashoffset={offset} />
            )}
          </svg>
          <div className="absolute inset-x-0 bottom-1 flex flex-col items-center">
            <span className="text-[52px] leading-none font-extrabold tracking-[-0.03em]">{isNum(score) ? Math.round(score) : "—"}</span>
            <span className="text-[13px] text-[#B4B8CC]">health score{tone ? ` · ${TONE_LABEL[tone]}` : ""}</span>
          </div>
        </div>
        <ul className="m-0 flex min-w-[200px] flex-1 list-none flex-col gap-[11px] p-0">
          {pillars.map((p) => {
            const body = (
              <>
                <div className="flex justify-between text-[13px]"><span className="text-[#D6D9E6] group-hover:text-white group-hover:underline underline-offset-2">{p.label}</span><span className="font-bold">{isNum(p.score) ? Math.round(p.score) : "—"}</span></div>
                <div className="h-[7px] rounded-[4px] bg-white/10" aria-hidden="true">
                  <div className="h-[7px] rounded-[4px]" style={{ width: `${isNum(p.score) ? Math.max(2, p.score) : 0}%`, background: toneVar(p.score) }} />
                </div>
              </>
            )
            return (
              <li key={p.label}>
                {/* Each bar opens the page behind its score. */}
                {p.href
                  ? <Link href={p.href} className="group flex flex-col gap-[5px] rounded-[6px] text-inherit focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-white/60" aria-label={`${p.label} ${isNum(p.score) ? Math.round(p.score) : "not available"}: open details`}>{body}</Link>
                  : <div className="flex flex-col gap-[5px]">{body}</div>}
              </li>
            )
          })}
        </ul>
      </div>
      <div className="relative flex flex-wrap items-center gap-2.5">
        <Link href="/app/ai-video" className="flex h-11 items-center gap-2 rounded-lg bg-mint px-[18px] text-[14px] font-bold text-on-mint hover:brightness-95 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-white/60">
          <Play className="size-3.5 fill-current" aria-hidden="true" />Watch this week&apos;s video
        </Link>
        <button type="button" onClick={onRecheck} disabled={recheckDisabled}
          title="Refresh SEO, Accessibility and AI Visibility without running a full audit. Does not use a manual recrawl credit."
          className="flex h-11 items-center gap-2 rounded-lg border border-white/20 bg-transparent px-[18px] text-[14px] font-semibold text-[#F4F5FA] hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-white/60">
          {rechecking ? (<><Loader2 className="size-4 animate-spin" aria-hidden="true" />Rechecking…</>) : "Quick recheck"}
        </button>
        {recheckError && <span role="alert" className="text-[12px] text-[#FCA5A5]">{recheckError}</span>}
      </div>
    </section>
  )
}

const SEVERITY = {
  critical: { label: "Critical", cls: "bg-poor-surface text-poor-ink" },
  warning: { label: "Important", cls: "bg-fair-surface text-fair-ink" },
}

/**
 * "Start here" (reference): the three most important fixes. Built from what the
 * Dashboard already knows (homeData.startHereItems); the reference's
 * Auto-fix / You / Our team lanes and done ticks have no backend, so each item
 * shows its severity and links to the page that fixes it.
 *
 * @param {{ items: ReturnType<typeof import("./homeData").startHereItems>, totalIssues: number|null }} props
 */
export function StartHere({ items, totalIssues }) {
  return (
    <section aria-labelledby="sh-h" className="flex flex-col gap-4 rounded-feature border border-line bg-card p-[26px]">
      <div className="flex flex-col gap-1">
        <h2 id="sh-h" className="m-0 text-[20px]">Start here</h2>
        <span className="text-[14px] text-text-faint">Your most important fixes right now</span>
      </div>
      {items.length === 0 ? (
        <p className="m-0 rounded-tile bg-surface-subtle p-3.5 text-[14px] text-text-soft">Nothing urgent found in the data on this page.</p>
      ) : (
        <ol className="m-0 flex list-none flex-col gap-2.5 p-0">
          {items.map((t) => (
            <li key={t.id} className="flex flex-wrap items-center gap-3.5 rounded-tile border border-line p-3.5 transition-[transform,box-shadow] duration-200 hover:-translate-y-[3px] hover:shadow-lift motion-reduce:hover:translate-y-0">
              <div className="flex min-w-[170px] flex-1 flex-col gap-1">
                <span className="text-[15px] font-bold">{t.title}</span>
                <span className="text-[13px] text-text-faint">{t.why}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className={cn("rounded-full px-[9px] py-1 text-[12px] font-bold", SEVERITY[t.severity].cls)}>{SEVERITY[t.severity].label}</span>
                <Link href={t.href} className="inline-flex h-9 items-center rounded-md bg-ink px-3 text-[12px] font-bold text-white hover:bg-ink-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40">{t.cta}</Link>
              </div>
            </li>
          ))}
        </ol>
      )}
      <Link href="/app/dashboard/issues" className="mt-auto text-[14px] font-bold text-indigo hover:text-indigo-hover">
        {isNum(totalIssues) ? `See all ${totalIssues.toLocaleString("en-US")} issues →` : "See all issues →"}
      </Link>
    </section>
  )
}

/**
 * Reference "Weekly video brief". The chapters, player and weekly-email toggle
 * have no data or setting behind them, so this is the dark panel plus copy,
 * linking to the existing AI Video Report.
 */
export function WeeklyVideo() {
  return (
    <section id="weekly-video" aria-labelledby="wv-h" className="grid gap-[22px] rounded-feature border border-line bg-card p-[22px]" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(320px, 100%), 1fr))" }}>
      <Link href="/app/ai-video" className="relative flex min-h-[240px] flex-col justify-end overflow-hidden rounded-stat bg-[#0B1E4B] p-[22px] text-white focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40"
        aria-label="Open your AI video report">
        <div aria-hidden="true" className="absolute inset-0" style={{ background: "radial-gradient(circle at 80% 20%, rgba(31,191,214,.35), transparent 55%), radial-gradient(circle at 10% 90%, rgba(46,219,152,.25), transparent 50%)" }} />
        <div className="relative flex flex-wrap items-center gap-[18px]">
          <span aria-hidden="true" className="flex size-[72px] flex-none items-center justify-center rounded-full bg-white text-[#0B1E4B]"><Play className="size-[26px] fill-current" /></span>
          <span className="flex min-w-[180px] flex-1 flex-col gap-1.5">
            <span className="text-[13px] font-bold text-mint">AI video report</span>
            <span className="text-[24px] leading-[1.2] font-extrabold tracking-[-0.02em]">Watch what to fix next</span>
          </span>
        </div>
      </Link>
      <div className="flex flex-col gap-3.5">
        <span className="flex items-center gap-2 text-[12px] font-bold uppercase text-foreground" style={{ letterSpacing: "0.08em" }}>
          <span aria-hidden="true" className="size-2 rounded-[2px] bg-accent-cyan" />Weekly video brief
        </span>
        <h2 id="wv-h" className="m-0 text-[22px] tracking-[-0.02em]">What to do this week to raise your score</h2>
        <span className="text-[14px] text-text-faint">A short video made from your latest audit data, explaining what to fix first.</span>
        <Link href="/app/ai-video" className="mt-auto inline-flex h-10 items-center self-start rounded-control bg-ink px-3.5 text-[13px] font-bold text-white hover:bg-ink-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40">
          Open AI video report
        </Link>
      </div>
    </section>
  )
}
