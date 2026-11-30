"use client"

import Link from "next/link"
import { useGoogleAioRuns, useGoogleAioSummary } from "@/hooks/useGoogleAioVisibility"
import { PAGE_BASE } from "@/components/dashboard/google-aio-visibility/format"
import { TONE_CLASSES, changeTextClass, scoreTone } from "@/lib/score-tone"
import { cn } from "@/lib/utils"

/**
 * Dashboard summary card for AI visibility: on the left how often Google shows an AI Overview for your questions (with the citations
 * count), on the right how many AI answers name your business, listed per AI platform. Google AI Overview is always there; Claude is
 * added for a run that also asked it. Every figure is from the stored runs (the last run, and the one before it for the change); nothing
 * is requested that costs anything, and a figure Odito could not work out is a dash.
 */

const isNum = (v) => typeof v === "number" && Number.isFinite(v)
const sum = (...values) => (values.some(isNum) ? values.filter(isNum).reduce((t, v) => t + v, 0) : null)

/** The newest finished run that is not `currentRunId`, from the runs list (newest first). */
export function previousRun(runs, currentRunId) {
  return (runs || []).find((r) => r && r.id !== currentRunId && r.status === "completed" && r.metrics) || null
}

/** Change of a 0–1 rate between two runs, in percentage points: { points: 20, good: true } or null when either side is unknown. */
export function rateChange(current, previous) {
  if (!isNum(current) || !isNum(previous)) return null
  const points = Math.round((current - previous) * 100)
  return { points, good: points === 0 ? null : points > 0 }
}

/** Change of a count between two runs: { points: 2, unit: "", good: true }; null when either side is unknown. */
export function countChange(current, previous) {
  if (!isNum(current) || !isNum(previous)) return null
  const points = current - previous
  return { points, unit: "", good: points === 0 ? null : points > 0 }
}

export function changeText(change) {
  if (!change) return null
  if (change.points === 0) return "No change"
  return `${change.points > 0 ? "+" : "−"}${Math.abs(change.points)}${change.unit ?? " pts"}`
}

/**
 * Mentions and citations across the platforms the LAST run measured. `previous` is the run before it, used only when it measured the same
 * platforms, so a change is never "Claude was added" shown as growth.
 * @returns {{ platforms: {key:string,label:string,count:number|null,denominator:number|null,noun:string}[], mentions:number|null, citations:number|null, change:object|null }}
 */
export function platformFigures(overview, previous) {
  const claude = overview?.claude || null
  const platforms = [{ key: "google", label: "Google AI Overview", count: overview?.brandMention?.count ?? null, denominator: overview?.brandMention?.denominator ?? null, noun: "overviews" }]
  if (claude) platforms.push({ key: "claude", label: "Claude", count: claude.brandMention?.count ?? null, denominator: claude.brandMention?.denominator ?? null, noun: "answers" })
  const mentions = sum(...platforms.map((p) => p.count))
  const citations = sum(overview?.uniqueCitedPages?.citationOccurrences, claude?.uniqueCitedPages?.citationOccurrences)

  const pm = previous?.metrics
  let change
  if (!claude) change = rateChange(overview?.brandMention?.rate ?? null, pm?.brandMention?.rate)
  else change = pm?.claude ? countChange(mentions, sum(pm.brandMention?.count, pm.claude.brandMention?.count)) : null
  return { platforms, mentions, citations, change }
}

const HALF = Math.PI * 28 // length of the 180° arc of a radius-28 gauge

/** Half-circle gauge: grey track and an arc for `rate` (0–1), coloured by the score tone. */
export function Gauge({ rate }) {
  const tone = isNum(rate) ? scoreTone(rate * 100) : null
  const fill = isNum(rate) ? Math.max(0, Math.min(1, rate)) * HALF : 0
  return (
    <svg width="64" height="36" viewBox="0 0 64 36" aria-hidden="true" className="flex-none" data-testid="aiv-gauge">
      <path d="M4 32 A28 28 0 0 1 60 32" fill="none" stroke="var(--meter-track)" strokeWidth="9" strokeLinecap="butt" />
      {fill > 0 ? (
        <path d="M4 32 A28 28 0 0 1 60 32" fill="none" strokeWidth="9" strokeLinecap="butt" strokeDasharray={`${fill.toFixed(1)} ${HALF.toFixed(1)}`}
          className={tone === "good" ? "stroke-good" : tone === "fair" ? "stroke-fair" : "stroke-poor"} />
      ) : null}
    </svg>
  )
}

/** The Google "G" in its own colours (the platform row's icon). */
function GoogleG() {
  return (
    <svg viewBox="0 0 48 48" className="size-5 flex-none" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.5l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z" />
      <path fill="#FBBC05" d="M10.5 28.7c-.5-1.5-.8-3-.8-4.7s.3-3.2.8-4.7l-7.9-6.1C.9 16.4 0 20.1 0 24s.9 7.6 2.6 10.8l7.9-6.1z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.8 2.3-8.4 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
    </svg>
  )
}

/** Claude's spark mark in its orange (the platform row's icon). */
function ClaudeMark() {
  const rays = Array.from({ length: 8 }, (_, i) => i * 45)
  return (
    <svg viewBox="0 0 24 24" className="size-5 flex-none" aria-hidden="true">
      {rays.map((deg) => <line key={deg} x1="12" y1="12" x2="12" y2="3" stroke="#D97757" strokeWidth="3" strokeLinecap="round" transform={`rotate(${deg} 12 12)`} />)}
    </svg>
  )
}

const ICONS = { google: GoogleG, claude: ClaudeMark }

function Change({ change, className }) {
  const text = changeText(change)
  if (!text) return null
  return <span className={cn("text-[15px] font-semibold", changeTextClass(change.good), className)} data-testid="aiv-change">{text}</span>
}

export default function AiVisibilitySummary({ projectId }) {
  const { data, isLoading, error } = useGoogleAioSummary(projectId)
  const overview = data?.data?.overview || null
  const runs = useGoogleAioRuns(overview ? projectId : null, { page: 1, limit: 5 })
  const previous = overview ? previousRun(runs.data?.data, overview.runId) : null

  const appearance = overview?.aiOverview?.rate ?? null
  const appearanceChange = rateChange(appearance, previous?.metrics?.aiOverview?.rate)
  const { platforms, mentions, citations, change: mentionChange } = platformFigures(overview, previous)
  const resultsHref = overview?.runId ? `${PAGE_BASE}/results?runId=${overview.runId}` : PAGE_BASE

  const shell = "rounded-card border border-line bg-card p-[22px]"

  if (isLoading) return <div className={cn(shell, "h-[150px] skeleton-base skeleton-shimmer")} aria-busy="true" data-testid="aiv-loading" />
  if (error || !overview) {
    return (
      <section aria-labelledby="aiv-h" className={cn(shell, "flex flex-wrap items-center justify-between gap-3")} data-testid="aiv-empty">
        <div className="flex flex-col gap-0.5">
          <h3 id="aiv-h" className="m-0 text-[17px]">AI Visibility</h3>
          <span className="text-[13px] text-text-soft">{error ? "Could not load the Google AI Overview results." : "No Google AI Overview run yet. Run your five questions to see how Google's AI Overviews treat your business."}</span>
        </div>
        <Link href={PAGE_BASE} className="text-[13px] font-bold text-indigo hover:text-indigo-hover">Open AI Visibility →</Link>
      </section>
    )
  }

  const tone = isNum(appearance) ? scoreTone(appearance * 100) : null
  const detail = platforms.map((p) => (p.denominator ? `${p.count} of ${p.denominator} ${p.label === "Claude" ? "Claude " : "Google "}${p.noun}` : null)).filter(Boolean).join(" · ")
  return (
    <section aria-label="AI Visibility summary" className={cn(shell, "grid gap-6 p-0")} style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(320px, 100%), 1fr))" }} data-testid="aiv-summary">
      <div className="flex min-w-0 flex-col gap-3 p-[22px] sm:border-r sm:border-line">
        <div className="flex flex-col gap-0.5">
          <h3 className="m-0 text-[17px] leading-tight">AI Visibility</h3>
          <span className="text-[12px] text-text-faint">How often Google shows an AI Overview for your questions</span>
        </div>
        <div className="flex items-center gap-3">
          <Gauge rate={appearance} />
          <span className={cn("text-[34px] font-extrabold leading-none tracking-[-0.03em] tabular-nums", tone ? TONE_CLASSES[tone].text : "")} data-testid="aiv-appearance">
            {isNum(appearance) ? `${Math.round(appearance * 100)}%` : "—"}
          </span>
          <Change change={appearanceChange} />
        </div>
        <span className="text-[12px] text-text-faint">
          {overview.aiOverview?.denominator ? `${overview.aiOverview.count} of ${overview.aiOverview.denominator} questions showed an AI Overview` : "No questions to measure yet"}
        </span>
        <div className="mt-1 flex items-center justify-between gap-3 border-t border-line-row pt-3 text-[14px]">
          <span>Citations{overview.claude ? " (Google + Claude)" : ""}</span>
          <Link href={resultsHref} className="font-bold text-indigo hover:text-indigo-hover" data-testid="aiv-citations">{isNum(citations) ? citations.toLocaleString("en-US") : "—"}</Link>
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-3 p-[22px]">
        <div className="flex flex-col gap-0.5">
          <h3 className="m-0 text-[17px] leading-tight">Mentions</h3>
          <span className="text-[12px] text-text-faint">AI answers that name your business</span>
        </div>
        <div className="flex items-baseline gap-3">
          <span className="text-[34px] font-extrabold leading-none tracking-[-0.03em] text-indigo tabular-nums" data-testid="aiv-mentions">{isNum(mentions) ? mentions : "—"}</span>
          <Change change={mentionChange} />
        </div>
        <span className="text-[12px] text-text-faint" data-testid="aiv-mentions-detail">{detail || "No answers to measure yet"}</span>
        <ul className="m-0 mt-1 flex list-none flex-col gap-2.5 border-t border-line-row p-0 pt-3 text-[14px]">
          {platforms.map((p) => {
            const Icon = ICONS[p.key]
            return (
              <li key={p.key} className="flex items-center gap-2.5" data-testid="aiv-platform">
                <Icon />
                <span className="flex-1">{p.label}</span>
                <Link href={p.key === "claude" ? resultsHref : PAGE_BASE} className="font-bold text-indigo hover:text-indigo-hover tabular-nums">{isNum(p.count) ? p.count : "—"}</Link>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
