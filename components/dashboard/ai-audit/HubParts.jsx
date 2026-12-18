"use client"

import { Fragment, useState } from "react"
import Link from "next/link"
import { AlertTriangle, Check, ChevronRight, Info } from "lucide-react"
import { StatBox } from "@/components/ui/stat-box"
import { cn } from "@/lib/utils"
import { AskAgentButton, HowToFixLink, askAgentHref } from "@/components/dashboard/agent/AskAgent"

/**
 * Shared pieces of the GEO and AISO pages (design reference "AI search"): score boxes, the tone banner, result pills and the
 * expandable issue list. Pure presentation; every value comes from the caller.
 */

export const TONE = {
  good: { pill: "bg-good-surface text-good-ink-strong", text: "text-good-ink-strong", accent: "var(--good)", box: "border-good-border bg-good-surface", icon: "bg-good" },
  warn: { pill: "bg-fair-surface text-fair-ink", text: "text-fair-ink", accent: "var(--fair)", box: "border-fair-border bg-fair-surface", icon: "bg-fair" },
  bad: { pill: "bg-poor-surface text-poor-ink", text: "text-poor-ink", accent: "var(--poor)", box: "border-poor-border bg-poor-surface-soft", icon: "bg-poor" },
  info: { pill: "bg-indigo-surface text-indigo", text: "text-indigo", accent: "var(--indigo)", box: "border-info-border bg-info-surface", icon: "bg-indigo" },
  none: { pill: "bg-surface-subtle text-text-soft", text: "text-foreground", accent: "var(--ink)", box: "border-line bg-card", icon: "bg-ink" },
}

const isNum = (v) => typeof v === "number" && Number.isFinite(v)

/** Reference score words: Good ≥ 70, Fair 40–69, Poor below. */
export function scoreTone(score) {
  if (!isNum(score)) return "none"
  return score >= 70 ? "good" : score >= 40 ? "warn" : "bad"
}
const WORD = { good: "Good", warn: "Fair", bad: "Poor" }

/** A "/ 100" score box. `asTag` puts the word in the top-right pill (the page's main score), otherwise under the number. */
export function ScoreBox({ label, score, sub, asTag = false, zeroWord, testId }) {
  const tone = scoreTone(score)
  const t = TONE[tone]
  const word = tone === "none" ? null : score === 0 && zeroWord ? zeroWord : WORD[tone]
  return (
    <div className="grid" data-testid={testId}>
      <StatBox
        label={label}
        value={isNum(score) ? score : "—"}
        unit={isNum(score) ? "/ 100" : undefined}
        accent={t.accent}
        valueClassName={tone === "none" ? undefined : t.text}
        tag={asTag && word ? word : undefined}
        tagColor={t.accent}
        delta={!asTag && word ? <span className={t.text}>{word}</span> : null}
        sub={sub}
      />
    </div>
  )
}

export function ResultPill({ tone = "none", children, testId }) {
  return <span className={cn("inline-block whitespace-nowrap rounded-full px-[9px] py-[3px] text-[11px] font-extrabold", TONE[tone].pill)} data-testid={testId}>{children}</span>
}

/** The coloured one-line summary under the boxes. */
export function SummaryBanner({ tone = "info", children, testId }) {
  const t = TONE[tone] ?? TONE.info
  const Icon = tone === "good" ? Check : tone === "info" ? Info : AlertTriangle
  return (
    <div className={cn("flex items-start gap-3 rounded-[16px] border px-4 py-3.5", t.box)} data-testid={testId}>
      <span className={cn("grid size-8 shrink-0 place-items-center rounded-[10px] text-white", t.icon)} aria-hidden><Icon className="size-4" strokeWidth={2.4} /></span>
      <p className="m-0 text-[14px] leading-[1.55] text-foreground">{children}</p>
    </div>
  )
}

/** Dark code block of the reference ("How to fix" snippets). */
export function CodeBlock({ children }) {
  return <code className="block whitespace-pre-wrap rounded-[10px] bg-ink px-3 py-2.5 font-mono text-[11px] leading-[1.55] text-[#D7F9EA]">{children}</code>
}

export const pathOf = (url) => {
  try { return new URL(url).pathname || "/" } catch { return url ?? "" }
}

/** Numbered list of affected pages, at most five, with "and N more". */
/**
 * The pages an issue was found on (first five). With `issue` (the AI Agent shape) each page has its own "See how", which asks
 * the agent about this issue on that page only. Never put it inside a link (a link cannot hold another one).
 */
export function WhereList({ urls, total, issue = null }) {
  const list = (urls ?? []).slice(0, 5)
  if (!list.length) return <p className="m-0 text-[13px] text-text-soft">Applies to the whole site.</p>
  const more = (isNum(total) ? total : urls.length) - list.length
  return (
    <>
      <ol className="m-0 flex list-none flex-col gap-1.5 p-0">
        {list.map((u, n) => (
          <li key={u} className="flex items-start gap-2 text-[13px]">
            <span className="grid size-5 shrink-0 place-items-center rounded-full bg-indigo-surface text-[11px] font-bold text-indigo">{n + 1}</span>
            <span className="min-w-0 flex-1 break-all text-text-soft" title={u}>{pathOf(u)}</span>
            {issue ? (
              <Link href={askAgentHref({ ...issue, page: u })} data-testid="hub-page-seehow"
                aria-label={`See how to fix ${issue.title ?? "this issue"} on ${pathOf(u)}: ask the AI Agent`}
                className="shrink-0 rounded-[8px] border border-line bg-card px-2 py-0.5 text-[12px] font-bold text-indigo hover:border-indigo hover:bg-indigo-surface focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40">
                See how
              </Link>
            ) : null}
          </li>
        ))}
      </ol>
      {more > 0 ? <p className="m-0 mt-2 text-[12px] text-text-faint">and {more} more {more === 1 ? "page" : "pages"}</p> : null}
    </>
  )
}

export const SEVERITY = {
  critical: { label: "Critical", tone: "bad" },
  high: { label: "High", tone: "bad" },
  medium: { label: "Medium", tone: "warn" },
  low: { label: "Low", tone: "none" },
}

/**
 * Expandable rows of audit issues (title + rule id, pages, priority), each opening to why / how to fix / where and a link to the full
 * issue page. `indent` lines the rows up under a group heading.
 */
export function IssueRows({ issues, issueHref, indent = false, defaultOpen = null, testId, source }) {
  const [open, setOpen] = useState(() => new Set(defaultOpen ? [defaultOpen] : []))
  const toggle = (id) => setOpen((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })
  return (
    <div data-testid={testId}>
      {issues.map((i) => {
        const isOpen = open.has(i.rule_id)
        const sev = SEVERITY[i.severity] ?? SEVERITY.low
        const pages = isNum(i.pages_affected) ? `${i.pages_affected} ${i.pages_affected === 1 ? "page" : "pages"}${isNum(i.applicable_pages) ? ` of ${i.applicable_pages}` : ""}` : "Whole site"
        const agentIssue = { source, title: i.issue_title, id: i.rule_id, severity: sev.label, pages: i.affected_urls, pageCount: i.pages_affected, description: i.issue_description, recommendation: i.recommendation }
        return (
          <Fragment key={i.rule_id}>
            <div className="border-t border-line-row">
              <div className={cn("flex items-center transition-colors hover:bg-row-hover", isOpen && "bg-row-hover")}>
              <button
                type="button"
                onClick={() => toggle(i.rule_id)}
                aria-expanded={isOpen}
                className={cn("grid min-w-0 flex-1 items-center gap-3 py-[11px] pr-3 text-left focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-indigo/40", indent ? "pl-[30px]" : "pl-[18px]")}
                style={{ gridTemplateColumns: "minmax(0, 1fr) 110px 120px" }}
                data-testid="hub-issue-row"
              >
                <span className="flex min-w-0 items-start gap-2.5">
                  <ChevronRight className={cn("mt-0.5 size-3.5 shrink-0 text-text-faint transition-transform", isOpen && "rotate-90")} strokeWidth={2.4} aria-hidden />
                  <span className="flex min-w-0 flex-col gap-px">
                    <strong className="text-[13px] text-foreground">{i.issue_title}</strong>
                    <span className="text-[11px] text-text-faint">{i.rule_id}</span>
                  </span>
                </span>
                <span><ResultPill tone={sev.tone}>{sev.label}</ResultPill></span>
                <span className="text-right text-[12px] font-bold tabular-nums text-text-soft">{pages}</span>
              </button>
              <span className="flex w-[124px] shrink-0 justify-end pr-[18px]"><AskAgentButton issue={agentIssue} testId="hub-issue-fix" /></span>
              </div>
              {isOpen ? (
                <div className={cn("grid gap-3 bg-row-hover pb-4 pr-[18px] pt-1", indent ? "pl-[54px]" : "pl-[42px]")} style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(300px, 100%), 1fr))" }}>
                  {/* The whole box opens the AI Agent with this issue (what it is, where, what the audit recommends). */}
                  <HowToFixLink issue={agentIssue} testId="hub-issue-howto">
                    <strong className="text-[13px]">Why it matters</strong>
                    <p className="m-0 text-[13px] leading-[1.55] text-text-soft">{i.issue_description || "No description in the audit."}</p>
                    <strong className="mt-1 text-[13px]">How to fix</strong>
                    {i.recommendation
                      ? <p className="m-0 rounded-[10px] border border-good-border bg-good-surface px-3 py-2.5 text-[13px] leading-[1.55]">{i.recommendation}</p>
                      : <p className="m-0 text-[13px] text-text-soft">Ask the AI Agent for the steps for your pages.</p>}
                  </HowToFixLink>
                  <div className="flex flex-col gap-2 rounded-[14px] border border-line bg-card p-3.5">
                    <strong className="text-[13px]">Where</strong>
                    <WhereList urls={i.affected_urls} total={i.pages_affected} issue={agentIssue} />
                    {issueHref ? <Link href={issueHref(i.rule_id)} className="mt-auto self-start pt-1 text-[13px] font-bold text-indigo hover:text-indigo-hover">Open full issue →</Link> : null}
                  </div>
                </div>
              ) : null}
            </div>
          </Fragment>
        )
      })}
    </div>
  )
}

/** Reference table header row (11px uppercase on the subtle surface). */
export function HeadRow({ columns, cols, className }) {
  return (
    <div className={cn("grid gap-3 bg-surface-subtle px-[18px] py-[9px] text-[11px] font-extrabold uppercase tracking-[0.05em] text-text-faint", className)} style={{ gridTemplateColumns: cols }}>
      {columns.map((c, n) => <span key={n} className={c.right ? "text-right" : undefined}>{c.label ?? c}</span>)}
    </div>
  )
}

/** Reference section: white card, 18px title + 12px subtitle header, body flush to the edges. */
export function HubSection({ title, description, aside, children, testId, label }) {
  return (
    <section aria-label={label ?? title} className="overflow-hidden rounded-section border border-line bg-card" data-testid={testId}>
      <div className="flex flex-wrap items-baseline justify-between gap-2.5 border-b border-line px-[18px] py-3.5">
        <span className="flex flex-col gap-0.5">
          <h2 className="m-0 text-[18px]">{title}</h2>
          {description ? <span className="text-[12px] text-text-faint">{description}</span> : null}
        </span>
        {aside}
      </div>
      {children}
    </section>
  )
}
