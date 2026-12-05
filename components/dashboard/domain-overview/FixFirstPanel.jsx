"use client"

import Link from "next/link"
import { AlertCircle, AlertTriangle, CheckCircle2, Info, RefreshCw } from "lucide-react"
import { cn } from "@/lib/utils"
import { useContext } from "react"
import { CollectingContext, Skel } from "./SectionState"
import { issueDestination } from "./overviewInsights"

const SEVERITY = {
  critical: { Icon: AlertCircle, label: "Critical", icon: "text-poor-ink", row: "border-poor-border bg-poor-surface-soft" },
  warning: { Icon: AlertTriangle, label: "Warning", icon: "text-fair-ink", row: "border-fair-border bg-fair-surface-soft" },
  info: { Icon: Info, label: "Info", icon: "text-indigo", row: "border-line bg-surface-subtle" },
}

export const EMPTY_MESSAGE = "No urgent issues found. Nice work."
export const PARTIAL_MESSAGE = "Some checks couldn't load"

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`

/** "3 problems · 2 warnings · each button opens the exact list" */
export function describeCounts(list) {
  const problems = list.filter((i) => i.severity === "critical").length
  const warnings = list.filter((i) => i.severity === "warning").length
  const notes = list.length - problems - warnings
  const parts = []
  if (problems) parts.push(plural(problems, "problem", "problems"))
  if (warnings) parts.push(plural(warnings, "warning", "warnings"))
  if (notes) parts.push(plural(notes, "note", "notes"))
  return parts.length ? [...parts, "each button opens the exact list"].join(" · ") : null
}

function IssueRow({ issue }) {
  const s = SEVERITY[issue.severity] ?? SEVERITY.info
  const where = issueDestination(issue.cta.href)
  return (
    <li className={cn("flex flex-wrap items-center gap-3 rounded-lg border px-3.5 py-3", s.row)} data-testid="do-issue" data-severity={issue.severity} data-rule={issue.rule}>
      <span aria-hidden className={cn("flex size-[30px] shrink-0 items-center justify-center rounded-full bg-card", s.icon)}><s.Icon className="size-4" strokeWidth={2.2} /></span>
      <div className="flex min-w-[220px] flex-1 flex-col gap-0.5">
        <p className="m-0 text-[14px] font-bold">
          <span className="sr-only">{s.label}: </span>
          {issue.title}
        </p>
        <p className="m-0 text-[12px] text-text-soft">{issue.why}</p>
      </div>
      <Link
        href={issue.cta.href}
        className="inline-flex h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-line bg-card px-3 text-[12px] font-bold text-foreground transition-colors hover:border-line-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40"
        data-testid="do-issue-cta"
      >
        {issue.cta.label}
        {where ? <span className="font-semibold text-text-faint"> · {where}</span> : null}
      </Link>
    </li>
  )
}

/**
 * "Fix first": up to five issues, worst first, each with why it matters and a button to the page that fixes it. The panel fills in as each
 * source arrives (rows appear, a skeleton row waits for the rest); a source that fails hides only its own rule and is mentioned below with
 * a Retry. With nothing wrong it says so — but only when something was actually checked.
 *
 * @param {{ issues: ReturnType<typeof import("./dashboardIssues").buildDashboardIssues> & { retry: () => void } }} props
 */
export default function FixFirstPanel({ issues }) {
  const { issues: list, pending, failed, total, checked } = issues
  // A check that has no saved data yet while this page's data is being collected is still coming, not broken.
  const collecting = useContext(CollectingContext)
  const waiting = pending.length > 0 || (collecting && failed.length > 0)
  const allClear = !waiting && list.length === 0 && checked.length > 0
  const counts = describeCounts(list)

  return (
    <section aria-labelledby="do-fix-first-title" className="flex flex-col gap-2.5 rounded-section border border-line bg-card p-5" data-testid="do-fix-first">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 id="do-fix-first-title" className="m-0 text-[18px]">Fix first</h2>
        <span className="text-[12px] text-text-faint">
          {counts ? <span data-testid="do-fix-counts">{counts}</span> : null}
          {total > list.length ? <span data-testid="do-fix-more">{counts ? " · " : ""}Showing {list.length} of {total}</span> : null}
        </span>
      </div>

      {list.length > 0 ? <ul className="m-0 flex list-none flex-col gap-2.5 p-0">{list.map((i) => <IssueRow key={i.id} issue={i} />)}</ul> : null}

      {waiting ? (
        <div className="space-y-2" aria-hidden data-testid="do-fix-skeleton">
          {Array.from({ length: list.length === 0 ? 3 : 1 }, (_, i) => <Skel key={i} className="h-[58px] w-full rounded-lg" />)}
        </div>
      ) : null}

      {allClear ? (
        <div className="flex items-center gap-3 rounded-lg border border-good-border bg-good-surface px-3.5 py-3 text-[14px] font-bold text-good-ink" role="status" data-testid="do-fix-clear">
          <CheckCircle2 className="size-5 shrink-0 text-good-ink" aria-hidden />
          {EMPTY_MESSAGE}
        </div>
      ) : null}

      {failed.length > 0 && !waiting ? (
        <p className="m-0 flex flex-wrap items-center gap-x-2 text-[12px] text-text-faint" data-testid="do-fix-partial">
          {PARTIAL_MESSAGE} <span aria-hidden>·</span>
          <button type="button" onClick={issues.retry} className="inline-flex items-center gap-1 rounded font-medium text-foreground underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" data-testid="do-fix-retry">
            <RefreshCw className="size-3" aria-hidden /> Retry
          </button>
        </p>
      ) : null}
    </section>
  )
}
