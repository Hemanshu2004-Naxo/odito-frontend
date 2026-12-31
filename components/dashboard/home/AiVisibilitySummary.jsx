"use client"

import Link from "next/link"
import { useGoogleAioRuns, useGoogleAioSummary } from "@/hooks/useGoogleAioVisibility"
import { DEVICES, PAGE_BASE, formatDateTime, isActiveStatus } from "@/components/dashboard/google-aio-visibility/format"
import { changeTextClass } from "@/lib/score-tone"
import { cn } from "@/lib/utils"
import { HeaderLink } from "./parts"

/**
 * The Dashboard's only card for the AI Visibility run, in three blocks: how often Google shows an AI Overview for your questions, how many
 * AI answers name your business (Mentions), and how many times AI answers link to your website (Citations). Mentions and Citations are
 * listed per AI platform. Google AI Overview is always there; Claude is added for a run that also asked it. Every figure is from the
 * stored runs (the last run, and the one before it for the change); nothing is requested that costs anything, and a figure Odito could
 * not work out is a dash.
 */

const isNum = (v) => typeof v === "number" && Number.isFinite(v)
const sum = (...values) => (values.some(isNum) ? values.filter(isNum).reduce((t, v) => t + v, 0) : null)

/** The line under the card title: when the last run finished, which question set, and where it searched. "" when none of it is known. */
export function runLine(overview) {
  if (!overview) return ""
  const place = [...new Set((overview.location?.name || "").split(",").map((x) => x.trim()).filter(Boolean))].join(", ")
  const device = overview.location?.device
  return [
    overview.completedAt ? `Last run ${formatDateTime(overview.completedAt)}` : null,
    overview.questionSetVersion != null ? `Questions v${overview.questionSetVersion}` : null,
    place,
    DEVICES[device] || device,
  ].filter(Boolean).join(" · ")
}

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
 * A citation is one link to your website; `linked` of `linkable` is how many answers have at least one.
 * @returns {{ platforms: {key:string,label:string,name:string,noun:string,count:number|null,denominator:number|null,citations:number|null,linked:number|null,linkable:number|null}[], mentions:number|null, citations:number|null, change:object|null, citationChange:object|null }}
 */
export function platformFigures(overview, previous) {
  const claude = overview?.claude || null
  const figures = (m) => ({
    count: m?.brandMention?.count ?? null, denominator: m?.brandMention?.denominator ?? null,
    citations: m?.uniqueCitedPages?.citationOccurrences ?? null, linked: m?.websiteCitation?.count ?? null, linkable: m?.websiteCitation?.denominator ?? null,
  })
  const platforms = [{ key: "google", label: "Google AI Overview", name: "Google", noun: "overviews", ...figures(overview) }]
  if (claude) platforms.push({ key: "claude", label: "Claude", name: "Claude", noun: "answers", ...figures(claude) })
  const mentions = sum(...platforms.map((p) => p.count))
  const citations = sum(...platforms.map((p) => p.citations))

  const pm = previous?.metrics
  const comparable = Boolean(pm) && Boolean(pm.claude) === Boolean(claude)
  let change
  if (!claude) change = rateChange(overview?.brandMention?.rate ?? null, pm?.brandMention?.rate)
  else change = pm?.claude ? countChange(mentions, sum(pm.brandMention?.count, pm.claude.brandMention?.count)) : null
  const citationChange = comparable ? countChange(citations, sum(pm.uniqueCitedPages?.citationOccurrences, pm.claude?.uniqueCitedPages?.citationOccurrences)) : null
  return { platforms, mentions, citations, change, citationChange }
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

/** The line between two blocks: above when they are stacked, on the left when they are side by side. */
const DIVIDER = "border-t border-line lg:border-l lg:border-t-0"

const ICONS = { google: GoogleG, claude: ClaudeMark }

function Change({ change, className }) {
  const text = changeText(change)
  if (!text) return null
  return <span className={cn("text-[15px] font-semibold", changeTextClass(change.good), className)} data-testid="aiv-change">{text}</span>
}

/** "1 of 6 Google overviews · 4 of 6 Claude answers"; "" when nothing was measured. */
const perPlatform = (platforms, count, total) => platforms.map((p) => (p[total] && isNum(p[count]) ? `${p[count]} of ${p[total]} ${p.name} ${p.noun}` : null)).filter(Boolean).join(" · ")

/** One figure across the AI platforms with a row for each of them (Mentions, Citations). */
function PlatformBlock({ title, hint, value, change, detail, platforms, field, hrefOf, testId, className }) {
  const show = (v) => (isNum(v) ? v.toLocaleString("en-US") : "—")
  return (
    <div className={cn("flex min-w-0 flex-col gap-3 p-[22px]", className)} data-testid={`${testId}-block`}>
      <div className="flex flex-col gap-0.5">
        <h3 className="m-0 text-[17px] leading-tight">{title}</h3>
        <span className="text-[12px] text-text-faint">{hint}</span>
      </div>
      <div className="flex items-baseline gap-3">
        <span className="text-[34px] font-extrabold leading-none tracking-[-0.03em] text-indigo tabular-nums" data-testid={testId}>{show(value)}</span>
        <Change change={change} />
      </div>
      <span className="text-[12px] text-text-faint" data-testid={`${testId}-detail`}>{detail || "No answers to measure yet"}</span>
      <ul className="m-0 mt-1 flex list-none flex-col gap-2.5 border-t border-line-row p-0 pt-3 text-[14px]">
        {platforms.map((p) => {
          const Icon = ICONS[p.key]
          return (
            <li key={p.key} className="flex items-center gap-2.5" data-testid={`${testId}-platform`}>
              <Icon />
              <span className="flex-1">{p.label}</span>
              <Link href={hrefOf(p)} aria-label={`${title}, ${p.label}: ${show(p[field])}`} className="font-bold text-indigo hover:text-indigo-hover tabular-nums">{show(p[field])}</Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export default function AiVisibilitySummary({ projectId }) {
  const { data, isLoading, error } = useGoogleAioSummary(projectId)
  const overview = data?.data?.overview || null
  const runs = useGoogleAioRuns(overview ? projectId : null, { page: 1, limit: 5 })
  const previous = overview ? previousRun(runs.data?.data, overview.runId) : null

  const { platforms, mentions, citations, change: mentionChange, citationChange } = platformFigures(overview, previous)
  const resultsHref = overview?.runId ? `${PAGE_BASE}/results?runId=${overview.runId}` : PAGE_BASE

  const shell = "rounded-card border border-line bg-card p-[22px]"

  if (isLoading) return <div className={cn(shell, "h-[150px] skeleton-base skeleton-shimmer")} aria-busy="true" data-testid="aiv-loading" />
  if (error || !overview) {
    const running = !error && isActiveStatus(data?.data?.active?.status)
    return (
      <section aria-labelledby="aiv-h" className={cn(shell, "flex flex-wrap items-center justify-between gap-3")} data-testid="aiv-empty">
        <div className="flex flex-col gap-0.5">
          <h3 id="aiv-h" className="m-0 text-[17px]">AI Visibility</h3>
          <span className="text-[13px] text-text-soft">{error ? "Could not load the Google AI Overview results." : running ? "A Google AI Overview run is in progress." : "No Google AI Overview run yet. Run your questions to see how Google's AI Overviews treat your business."}</span>
        </div>
        <Link href={PAGE_BASE} className="text-[13px] font-bold text-indigo hover:text-indigo-hover">{running ? "See the run" : "Open AI Visibility"} →</Link>
      </section>
    )
  }

  const shown = overview.aiOverview // a count, never a percentage: "100%" here reads as the business's own score
  const subtitle = runLine(overview)
  const linked = perPlatform(platforms, "linked", "linkable")
  return (
    <section aria-labelledby="aiv-h" className={cn(shell, "p-0")} data-testid="aiv-summary">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-[22px] py-4">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 id="aiv-h" className="m-0 text-[20px] leading-tight">AI Visibility</h2>
          {subtitle ? <span className="text-[12px] text-text-faint" data-testid="aiv-run-line">{subtitle}</span> : null}
        </div>
        <HeaderLink href={PAGE_BASE}>Open AI Visibility</HeaderLink>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-3 p-[22px]">
          <div className="flex flex-col gap-0.5">
            <h3 className="m-0 text-[17px] leading-tight">AI Overviews shown</h3>
            <span className="text-[12px] text-text-faint">Questions where Google shows an AI answer, whether or not it names you</span>
          </div>
          <span className="text-[34px] font-extrabold leading-none tracking-[-0.03em] tabular-nums" data-testid="aiv-appearance">
            {shown?.denominator && isNum(shown.count) ? `${shown.count} of ${shown.denominator}` : "—"}
          </span>
          <span className="text-[12px] text-text-faint">{shown?.denominator ? "questions showed an AI Overview" : "No questions to measure yet"}</span>
        </div>

        <PlatformBlock
          title="Mentions" hint="AI answers that name your business" testId="aiv-mentions" field="count" className={DIVIDER}
          value={mentions} change={mentionChange} detail={perPlatform(platforms, "count", "denominator")}
          platforms={platforms} hrefOf={(p) => (p.key === "claude" ? resultsHref : PAGE_BASE)}
        />
        <PlatformBlock
          title="Citations" hint="Links to your website in AI answers" testId="aiv-citations" field="citations" className={DIVIDER}
          value={citations} change={citationChange} detail={linked ? `In ${linked}` : ""}
          platforms={platforms} hrefOf={() => resultsHref}
        />
      </div>
      {overview.partial ? (
        <p className="m-0 border-t border-line px-[22px] py-3 text-[12px] text-text-soft" data-testid="aiv-partial">
          Only the searched questions are counted; failed or unsent ones are not treated as &quot;no AI Overview&quot;.
        </p>
      ) : null}
    </section>
  )
}
