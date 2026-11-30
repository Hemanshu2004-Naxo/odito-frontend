"use client"

import { Fragment, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { Check, ChevronRight, Minus, Sparkles, X } from "lucide-react"
import { useProject } from "@/contexts/ProjectContext"
import { useAEOHub, useAEOHubIssues } from "@/hooks/useDashboardQueries"
import { usePageHeader } from "@/components/layout/page-header-context"
import { StatBox, StatGrid } from "@/components/ui/stat-box"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import OverviewCard from "../../domain-overview/OverviewCard"
import { Skel } from "../../domain-overview/SectionState"
import { CHECKS, buildAeoSummary, countReadiness, markupScore, rankPages, scoreWord, sortIssues } from "./aeoView"

/**
 * AEO (design reference "AI search — AEO"): can your pages be quoted as the answer? Everything comes from the stored AI audit:
 *  - six key-number boxes (AEO score, answer readiness, FAQ & voice markup, and how many pages are answer-ready / partly / not);
 *  - a one-line summary;
 *  - "What to fix first": the audit's AEO issues, worst first, each opening to what to change and where (the reference's question list
 *    needs search-question data Odito does not collect, so the same row pattern lists the real issues);
 *  - "Are your pages answer-ready?": the four checks per page.
 * Viewing it reads saved results only.
 */

const TONE = {
  Good: { pill: "bg-good-surface text-good-ink", text: "text-good-ink-strong", accent: "var(--good)" },
  "Needs work": { pill: "bg-fair-surface text-fair-ink", text: "text-fair-ink", accent: "var(--fair)" },
  Poor: { pill: "bg-poor-surface text-poor-ink", text: "text-poor-ink", accent: "var(--poor)" },
  Missing: { pill: "bg-poor-surface text-poor-ink", text: "text-poor-ink", accent: "var(--poor)" },
}
const SEVERITY = {
  critical: { label: "Critical", cls: "bg-poor-surface text-poor-ink" },
  high: { label: "High", cls: "bg-poor-surface text-poor-ink" },
  medium: { label: "Medium", cls: "bg-fair-surface text-fair-ink" },
  low: { label: "Low", cls: "bg-surface-subtle text-text-soft" },
}
const PAGE_STEP = 10

const pathOf = (url) => {
  try { return new URL(url).pathname || "/" } catch { return url ?? "" }
}
const titleOf = (row) => row.title ?? (pathOf(row.url) === "/" ? "Home page" : pathOf(row.url).split("/").filter(Boolean).pop()?.replace(/[-_]+/g, " ") ?? row.url)

function CheckCell({ value }) {
  if (value === "yes") return <span className="inline-flex items-center gap-1.5 text-[12px] font-bold text-good-ink-strong"><span className="grid size-[18px] place-items-center rounded-full bg-good text-white"><Check className="size-3" strokeWidth={3} aria-hidden /></span>Yes</span>
  if (value === "partly") return <span className="inline-flex items-center gap-1.5 text-[12px] font-bold text-fair-ink"><span className="grid size-[18px] place-items-center rounded-full bg-fair text-white"><Minus className="size-3" strokeWidth={3} aria-hidden /></span>Partly</span>
  return <span className="inline-flex items-center gap-1.5 text-[12px] font-bold text-poor-ink"><span className="grid size-[18px] place-items-center rounded-full bg-poor text-white"><X className="size-3" strokeWidth={3} aria-hidden /></span>No</span>
}

function ReadinessBar({ value }) {
  const color = value >= 75 ? "var(--good)" : value >= 25 ? "var(--fair)" : "var(--poor)"
  return (
    <span className="inline-flex items-center gap-2">
      <span className="h-[5px] w-16 overflow-hidden rounded-full bg-track" aria-hidden><span className="block h-full rounded-full" style={{ width: `${Math.max(4, value)}%`, background: color }} /></span>
      <span className="w-7 text-right text-[12px] font-bold tabular-nums">{value}</span>
    </span>
  )
}

function ScoreBox({ label, score, sub, zeroWord = "Poor", testId }) {
  const word = scoreWord(score, { zero: zeroWord })
  const tone = TONE[word] ?? null
  return (
    <div className="grid" data-testid={testId}>
      <StatBox
        label={label}
        value={score ?? "—"}
        unit={score === null || score === undefined ? undefined : "/ 100"}
        accent={tone?.accent ?? "var(--ink)"}
        valueClassName={tone?.text}
        delta={word ? <span className={tone.text}>{word}</span> : null}
        sub={sub}
      />
    </div>
  )
}

function IssuesTable({ issues, onFix }) {
  const [open, setOpen] = useState(() => new Set(issues[0] ? [issues[0].rule_id] : []))
  const toggle = (id) => setOpen((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })
  if (!issues.length) return <p className="m-0 rounded-[12px] border border-good-border bg-good-surface px-4 py-3 text-[14px] font-bold text-good-ink-strong">No AEO issues in the latest audit.</p>
  return (
    <div className="-mx-5 overflow-x-auto">
      <table className="w-full min-w-[720px] border-collapse text-[13px]" data-testid="aeo-issues">
        <thead>
          <tr className="text-left text-[11px] font-bold uppercase tracking-[0.05em] text-text-faint">
            <th scope="col" className="border-y border-line bg-surface-subtle px-5 py-2.5">Issue</th>
            <th scope="col" className="border-y border-line bg-surface-subtle px-2 py-2.5">Area</th>
            <th scope="col" className="border-y border-line bg-surface-subtle px-2 py-2.5 text-right">Pages</th>
            <th scope="col" className="border-y border-line bg-surface-subtle px-2 py-2.5">Priority</th>
            <th scope="col" className="border-y border-line bg-surface-subtle px-5 py-2.5 text-right"><span className="sr-only">Action</span></th>
          </tr>
        </thead>
        <tbody>
          {issues.map((i) => {
            const isOpen = open.has(i.rule_id)
            const sev = SEVERITY[i.severity] ?? SEVERITY.low
            return (
              <Fragment key={i.rule_id}>
                <tr className="border-b border-line-row bg-card hover:bg-row-hover" data-testid="aeo-issue-row">
                  <td className="px-5 py-2.5">
                    <button type="button" onClick={() => toggle(i.rule_id)} aria-expanded={isOpen} className="flex items-start gap-2 text-left focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40">
                      <ChevronRight className={cn("mt-0.5 size-4 shrink-0 text-text-faint transition-transform", isOpen && "rotate-90")} aria-hidden />
                      <span className="flex flex-col">
                        <span className="font-bold text-foreground">{i.issue_title}</span>
                        <span className="text-[11px] text-indigo">{i.rule_id}</span>
                      </span>
                    </button>
                  </td>
                  <td className="px-2 py-2.5 text-text-soft capitalize">{String(i.card ?? "").replace(/_/g, " ")}</td>
                  <td className="px-2 py-2.5 text-right font-bold tabular-nums">{i.pages_affected}</td>
                  <td className="px-2 py-2.5"><span className={cn("rounded-full px-2 py-0.5 text-[11px] font-extrabold", sev.cls)}>{sev.label}</span></td>
                  <td className="px-5 py-2.5 text-right"><Button type="button" size="sm" variant="outline" onClick={() => onFix(i.rule_id)}>How to fix</Button></td>
                </tr>
                {isOpen ? (
                  <tr className="border-b border-line-row bg-card">
                    <td colSpan={5} className="px-5 pb-4">
                      <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(320px, 100%), 1fr))" }}>
                        <div className="rounded-[14px] border border-line p-3.5">
                          <p className="m-0 mb-2 text-[13px] font-extrabold">Why it matters</p>
                          <p className="m-0 text-[13px] leading-[1.55] text-text-soft">{i.issue_description}</p>
                          {i.recommendation ? <p className="m-0 mt-2.5 rounded-[10px] border border-good-border bg-good-surface px-3 py-2.5 text-[13px] leading-[1.55]">{i.recommendation}</p> : null}
                        </div>
                        <div className="rounded-[14px] border border-line p-3.5">
                          <p className="m-0 mb-2 text-[13px] font-extrabold">Where</p>
                          <ol className="m-0 flex list-none flex-col gap-1.5 p-0">
                            {(i.affected_urls ?? []).slice(0, 5).map((u, n) => (
                              <li key={u} className="flex items-start gap-2 text-[13px]"><span className="grid size-5 shrink-0 place-items-center rounded-full bg-indigo-surface text-[11px] font-bold text-indigo">{n + 1}</span><span className="break-all text-text-soft">{pathOf(u)}</span></li>
                            ))}
                          </ol>
                          {(i.affected_urls?.length ?? 0) > 5 ? <p className="m-0 mt-2 text-[12px] text-text-faint">and {i.affected_urls.length - 5} more pages</p> : null}
                        </div>
                      </div>
                    </td>
                  </tr>
                ) : null}
              </Fragment>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function PagesTable({ rows, total }) {
  const [shown, setShown] = useState(PAGE_STEP)
  if (!rows.length) return <p className="m-0 text-[13px] text-text-soft">No pages were analysed in the latest audit.</p>
  return (
    <>
      <div className="-mx-5 overflow-x-auto">
        <table className="w-full min-w-[720px] border-collapse text-[13px]" data-testid="aeo-pages">
          <thead>
            <tr className="text-left text-[11px] font-bold uppercase tracking-[0.05em] text-text-faint">
              <th scope="col" className="border-y border-line bg-surface-subtle px-5 py-2.5">Page</th>
              {CHECKS.map((c) => <th key={c.key} scope="col" className="border-y border-line bg-surface-subtle px-2 py-2.5">{c.label}</th>)}
              <th scope="col" className="border-y border-line bg-surface-subtle px-5 py-2.5">Readiness</th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, shown).map((r) => (
              <tr key={r.url} className="border-b border-line-row" data-testid="aeo-page-row">
                <td className="max-w-[320px] px-5 py-2.5">
                  <span className="block truncate font-bold capitalize text-foreground" title={titleOf(r)}>{titleOf(r)}</span>
                  <span className="block truncate text-[11px] text-indigo" title={r.url}>{pathOf(r.url)}</span>
                </td>
                {CHECKS.map((c) => <td key={c.key} className="px-2 py-2.5"><CheckCell value={r[c.key]} /></td>)}
                <td className="px-5 py-2.5"><ReadinessBar value={r.readiness ?? 0} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-text-faint">
        <span>Showing {Math.min(shown, rows.length)} of {total ?? rows.length} pages, most ready first.</span>
        {shown < rows.length ? <button type="button" onClick={() => setShown((n) => n + PAGE_STEP * 3)} className="font-bold text-indigo hover:text-indigo-hover">Show more pages</button> : null}
      </div>
    </>
  )
}

export default function AEOHubPageContent() {
  const { activeProject } = useProject()
  const router = useRouter()
  const projectId = activeProject?._id
  const hubQ = useAEOHub(projectId)
  const issuesQ = useAEOHubIssues(projectId)
  const hub = hubQ.data?.data ?? null
  const issues = useMemo(() => sortIssues(issuesQ.data?.data?.issues), [issuesQ.data])
  const rows = useMemo(() => rankPages(hub?.pages), [hub])
  const counts = useMemo(() => countReadiness(hub?.pages), [hub])
  const summary = buildAeoSummary({ pagesTotal: hub?.pages_total ?? null, counts, rows })

  const header = useMemo(() => ({
    title: "AEO",
    breadcrumb: [{ label: "Dashboard", href: "/app/dashboard" }, { label: "SEO" }, { label: "AI search" }],
    meta: (
      <span className="block text-right text-[12px] leading-[1.5] text-text-faint" data-testid="aeo-meta">
        <span className="block">Answer Engine Optimisation</span>
        <span className="block">Can your pages be quoted as the answer?</span>
      </span>
    ),
  }), [])
  usePageHeader(header)

  const onFix = (ruleId) => router.push(`/app/aeo-hub?issue=${encodeURIComponent(ruleId)}`)

  if (hubQ.isLoading) {
    return (
      <div className="flex flex-col gap-[18px]" aria-busy="true">
        <StatGrid label="Key numbers">{Array.from({ length: 6 }, (_, i) => <Skel key={i} className="h-[118px] rounded-stat" />)}</StatGrid>
        <Skel className="h-14 w-full rounded-[16px]" />
        <Skel className="h-72 w-full rounded-section" />
      </div>
    )
  }
  // A failed read must never look like "no audit yet".
  if (hubQ.isError) {
    return <p role="alert" className="rounded-[12px] border border-poor-border bg-poor-surface-soft px-4 py-3 text-[13px] text-poor-ink">The AEO results could not be loaded. Please try again.</p>
  }
  if (!hub) {
    return <p className="rounded-section border border-dashed border-line bg-card p-8 text-[14px] text-text-soft">No AEO results yet for this project. They appear after the next audit.</p>
  }

  // Per-page results come from the same audit; without them the counts are unknown ("—"), never zero.
  const pagesKnown = Array.isArray(hub.pages)
  const pagesNote = pagesKnown ? `of ${hub.pages_total ?? rows.length} pages` : "Per-page results unavailable"
  const count = (n) => (pagesKnown ? n : "—")
  return (
    <div className="flex flex-col gap-[18px]">
      <StatGrid label="Key numbers" className="[&>*]:min-w-0" testId="aeo-kpis">
        <div className="grid" data-testid="aeo-kpi-score">
          <StatBox label="AEO score" value={hub.aeo_score} unit="/ 100" accent={TONE[scoreWord(hub.aeo_score)]?.accent} valueClassName={TONE[scoreWord(hub.aeo_score)]?.text}
            tag={scoreWord(hub.aeo_score) === "Needs work" ? "Fair" : scoreWord(hub.aeo_score) ?? undefined} tagColor={TONE[scoreWord(hub.aeo_score)]?.accent} sub="Ready to be the answer?" />
        </div>
        <ScoreBox label="Answer readiness" score={hub.cards?.answer_readiness?.score ?? null} sub="Direct answers near the top" testId="aeo-kpi-readiness" />
        <ScoreBox label="FAQ & voice markup" score={markupScore(hub.cards)} zeroWord="Missing" sub="FAQ and speakable markup" testId="aeo-kpi-markup" />
        <div className="grid" data-testid="aeo-kpi-ready"><StatBox label="Answer-ready" value={count(counts.ready)} accent="var(--good)" valueClassName="text-good-ink-strong" sub={`Pages passing most checks · ${pagesNote}`} /></div>
        <div className="grid" data-testid="aeo-kpi-partly"><StatBox label="Partly ready" value={count(counts.partly)} accent="var(--fair)" valueClassName="text-fair-ink" sub="Pass some of the four checks" /></div>
        <div className="grid" data-testid="aeo-kpi-not"><StatBox label="Not ready" value={count(counts.not)} accent="var(--poor)" valueClassName="text-poor-ink" sub="Fail most of the four checks" /></div>
      </StatGrid>

      {summary ? (
        <div className="flex items-start gap-3 rounded-[16px] border border-info-border bg-info-surface px-4 py-3.5" data-testid="aeo-summary">
          <span className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-indigo text-white" aria-hidden><Sparkles className="size-4" /></span>
          <p className="m-0 text-[14px] leading-[1.55] text-foreground">{summary}</p>
        </div>
      ) : null}

      <OverviewCard title={`What to fix first · ${issues.length}`} description="Worst first · click an issue to see what to change and where" testId="aeo-issues-card">
        {issuesQ.isLoading ? <Skel className="h-40 w-full" /> : issuesQ.isError ? <p role="alert" className="m-0 text-[13px] text-poor-ink">The issue list could not be loaded.</p> : <IssuesTable issues={issues} onFix={onFix} />}
      </OverviewCard>

      <OverviewCard
        title="Are your pages answer-ready?"
        description="Four things answer engines look for on each page"
        action={(
          <span className="flex items-center gap-3 text-[12px] text-text-soft" aria-hidden>
            <span className="inline-flex items-center gap-1"><span className="size-2 rounded-full bg-good" />Yes</span>
            <span className="inline-flex items-center gap-1"><span className="size-2 rounded-full bg-fair" />Partly</span>
            <span className="inline-flex items-center gap-1"><span className="size-2 rounded-full bg-poor" />No</span>
          </span>
        )}
        testId="aeo-pages-card"
      >
        {pagesKnown ? <PagesTable rows={rows} total={hub.pages_total} /> : <p className="m-0 text-[13px] text-text-soft">Per-page results are not available from the server yet.</p>}
      </OverviewCard>

      <p className="m-0 text-[12px] text-text-faint">From the latest AI audit{hub.computed_at ? ` (${new Date(hub.computed_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })})` : ""}: page content, FAQ and speakable markup checks. A FAQ schema is &ldquo;partly&rdquo; done when some of its questions are not visible on the page.</p>
    </div>
  )
}
