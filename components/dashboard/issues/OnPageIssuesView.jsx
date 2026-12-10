"use client"

import { useMemo, useState } from "react"
import { ChevronRight, Search, Sparkles } from "lucide-react"
import { useIssueUrls } from "@/hooks/useDashboardQueries"
import { usePageHeader } from "@/components/layout/page-header-context"
import { StatBox } from "@/components/ui/stat-box"
import { ChoiceChip } from "@/components/ui/choice-chip"
import { cn } from "@/lib/utils"
import {
  buildIssueRows, buildPageRows, categoriesOf, filterIssueRows, filterPageRows, pageNameFromUrl, pathOf, percentOf,
  quickWin, severityStats,
} from "./onPageModel"
import RulesUpdatedNote from "./RulesUpdatedNote"

// Severity / who-fixes styles from the design reference ("SEO — On-Page issues"), on the shared tokens.
export const SEV = {
  high: { label: "High", pill: "bg-poor-surface text-poor-ink", bar: "bg-poor", accent: "#DC2626", value: "text-poor-ink" },
  medium: { label: "Medium", pill: "bg-fair-surface text-fair-ink", bar: "bg-fair", accent: "#EAB308", value: "text-fair-ink" },
  low: { label: "Low", pill: "bg-indigo-surface text-indigo", bar: "bg-[#7286F5]", accent: "#7286F5", value: "text-indigo" },
}
const WHO = {
  auto: { label: "Auto-fix", pill: "bg-indigo-surface text-indigo" },
  you: { label: "You", pill: "bg-teal-surface text-[#07657A] dark:text-teal-ink" },
}
const PAGE_STEP = 5
const PAGES_SHOWN = 50
const ISSUE_COLS = { gridTemplateColumns: "minmax(0,1fr) 110px 170px 110px 120px" }
const PAGE_COLS = { gridTemplateColumns: "minmax(0,1fr) 70px 70px 70px 90px" }

/** Kept for existing imports: the reference's round filter chip. */
export function Chip({ active, onClick, children }) {
  return <ChoiceChip pressed={active} onClick={onClick} className="h-8">{children}</ChoiceChip>
}

/** Kept for existing imports: a severity stat box that filters the list. */
export function StatCard({ label, value, sub, accent, valueColor, active, onClick }) {
  return (
    <StatBox label={label} value={Number(value).toLocaleString("en-US")} sub={sub} accent={accent} valueClassName={valueColor}
      onClick={onClick} pressed={active} tag={active ? "Showing" : undefined} className="gap-2.5" />
  )
}

function SevPill({ severity }) {
  const s = SEV[severity]
  return <span className={cn("w-16 shrink-0 rounded-full py-1 text-center text-[11px] font-extrabold", s.pill)}>{s.label}</span>
}

function WhoPill({ who }) {
  const w = WHO[who]
  return <span className={cn("rounded-full px-[9px] py-1 text-[12px] font-bold", w.pill)}>{w.label}</span>
}

function AffectedPages({ projectId, row, onOpen }) {
  const { data, isLoading } = useIssueUrls(projectId, row.code)
  const [shown, setShown] = useState(PAGE_STEP)
  const list = useMemo(() => {
    const src = Array.isArray(data?.data) ? data.data : Array.isArray(data) ? data : null
    if (src) return src.map((u) => (typeof u === "string" ? { url: u } : u))
    return row.urls.map((url) => ({ url }))
  }, [data, row.urls])

  return (
    <div className="border-t border-line-row bg-row-hover pt-1.5 pr-[18px] pb-5 pl-[46px]">
      <div className="flex flex-col gap-2 pt-3.5">
        <span className="text-[12px] font-extrabold uppercase tracking-[0.06em] text-text-faint">Affected pages</span>
        {isLoading && list.length === 0 && <span className="text-[13px] text-text-faint">Loading pages…</span>}
        {list.slice(0, shown).map((p) => (
          <div key={p.url} className="flex flex-wrap items-center gap-2.5 rounded-control border border-line bg-card px-3 py-2.5">
            <span className="flex min-w-[200px] flex-1 flex-col gap-0.5">
              <a href={p.url} target="_blank" rel="noopener noreferrer" className="truncate text-[13px] font-bold text-indigo hover:text-indigo-hover">{pathOf(p.url)}</a>
              {(p.detected_value || p.issue_message) && (
                <span className="truncate text-[12px] text-text-soft">{String(p.detected_value || p.issue_message)}</span>
              )}
            </span>
            <button type="button" onClick={() => onOpen(row.code, p.url)}
              className="h-8 rounded-[9px] border border-line-hover bg-card px-3 text-[12px] font-bold text-indigo hover:bg-indigo-surface focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40">
              {row.who === "auto" ? "Fix" : "View"}
            </button>
          </div>
        ))}
        {list.length > shown && (
          <button type="button" onClick={() => setShown((n) => n + 20)} className="self-start px-0.5 py-1 text-[13px] font-bold text-indigo hover:text-indigo-hover">
            Show {Math.min(20, list.length - shown)} more pages
          </button>
        )}
      </div>
    </div>
  )
}

function IssueRow({ row, totalPages, projectId, expanded, onToggle, onOpen }) {
  const pct = percentOf(row.pages, totalPages)
  const auto = row.who === "auto"
  return (
    <div className="border-t border-line-row">
      <div className={cn("grid items-center gap-3 px-[18px] py-3 transition-colors hover:bg-row-hover", expanded && "bg-row-hover")} style={ISSUE_COLS}>
        <button type="button" onClick={onToggle} aria-expanded={expanded} className="flex min-w-0 items-center gap-3 rounded-md text-left text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40">
          <ChevronRight className="size-4 shrink-0 text-text-faint transition-transform duration-200" style={{ transform: expanded ? "rotate(90deg)" : "none" }} strokeWidth={2.2} aria-hidden="true" />
          <SevPill severity={row.severity} />
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="text-[14px] font-bold">{row.title}</span>
            {row.detail && <span className="truncate text-[12px] text-text-faint">{row.detail}</span>}
          </span>
        </button>
        <span className="text-[12px] font-semibold text-text-soft">{row.category}</span>
        <span className="flex flex-col gap-[5px]">
          <span className="text-[13px]"><strong>{row.pages.toLocaleString("en-US")}</strong> <span className="text-text-faint">of {totalPages.toLocaleString("en-US")} · {pct}%</span></span>
          <span className="block h-[5px] rounded-[3px] bg-meter-track"><span className={cn("block h-[5px] rounded-[3px]", SEV[row.severity].bar)} style={{ width: `${pct}%` }} /></span>
        </span>
        <span><WhoPill who={row.who} /></span>
        <button
          type="button"
          onClick={() => (auto ? onOpen(row.code) : onToggle())}
          className={cn(
            "h-9 rounded-md text-[12px] font-bold focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40",
            auto ? "bg-indigo text-white hover:bg-indigo-hover" : "border border-line bg-card text-foreground hover:border-line-hover"
          )}
        >
          {auto ? "Fix with AI" : expanded ? "Close" : "See how"}
        </button>
      </div>
      {expanded && <AffectedPages projectId={projectId} row={row} onOpen={onOpen} />}
    </div>
  )
}

function PageRow({ page, expanded, onToggle, onOpen }) {
  return (
    <div className="border-t border-line-row">
      <button type="button" onClick={onToggle} aria-expanded={expanded}
        className={cn("grid w-full items-center gap-3 px-[18px] py-3 text-left text-foreground transition-colors hover:bg-row-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-indigo/40", expanded && "bg-row-hover")} style={PAGE_COLS}>
        <span className="flex min-w-0 items-center gap-3">
          <ChevronRight className="size-4 shrink-0 text-text-faint transition-transform duration-200" style={{ transform: expanded ? "rotate(90deg)" : "none" }} strokeWidth={2.2} aria-hidden="true" />
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="truncate text-[14px] font-bold">{pageNameFromUrl(page.url)}</span>
            <span className="truncate text-[12px] text-indigo">{pathOf(page.url)}</span>
          </span>
        </span>
        <span className={cn("text-[14px] font-extrabold", SEV.high.value)}>{page.high}</span>
        <span className={cn("text-[14px] font-extrabold", SEV.medium.value)}>{page.medium}</span>
        <span className={cn("text-[14px] font-extrabold", SEV.low.value)}>{page.low}</span>
        <span className="text-[14px] font-extrabold">{page.total}</span>
      </button>
      {expanded && (
        <div className="flex flex-col gap-2 bg-row-hover pt-1.5 pr-[18px] pb-[18px] pl-[46px]">
          {page.issues.map((q) => (
            <div key={q.key} className="flex flex-wrap items-center gap-3 rounded-control border border-line-subtle bg-card px-3 py-2.5">
              <SevPill severity={q.severity} />
              <span className="flex min-w-[200px] flex-1 flex-col gap-0.5">
                <span className="text-[14px] font-bold">{q.title}</span>
                {q.detail && <span className="text-[12px] text-text-soft">{q.detail}</span>}
              </span>
              <WhoPill who={q.who} />
              <button type="button" onClick={() => onOpen(q.code, page.url)}
                className="h-8 rounded-[9px] bg-ink px-3 text-[12px] font-bold text-white hover:bg-ink-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40">
                {q.who === "auto" ? "Fix with AI" : "See how"}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

const TABS = [["issue", "By issue"], ["page", "By page"]]

/**
 * The On-Page issues list (design reference "SEO — On-Page issues"): severity
 * boxes that filter, the quick win, the toolbar (By issue / By page, search,
 * Type and Who-fixes chips) and the two lists. The page title, breadcrumb,
 * audit line and page actions go to the shell header (usePageHeader).
 * Opening a fix is delegated (`onOpenIssue(code, url?)`) to the existing issue workspace; nothing about fixing lives here.
 *
 * @param {{ issues: any[], summary: any, projectId: string, autoFixIds: Set<string>, onOpenIssue: (code: string, url?: string) => void,
 *   error?: any, title?: string, crumb?: string, crumbHref?: string, emptyMessage?: string, auditLabel?: string|null, headerActions?: React.ReactNode,
 *   rulesNotice?: { version: string, date: string, summary: string, pagesNeedingRecrawl: number, pagesTotal: number }|null }} props
 * `crumbHref`: the last breadcrumb is a link to a parent (Accessibility: "Site audit") instead of the bold current page.
 */
export default function OnPageIssuesView({ issues, summary, projectId, autoFixIds, onOpenIssue, error, title = "On-Page issues", crumb = "On-Page", crumbHref = null, emptyMessage = "No on-page issues found. Your site looks great!", auditLabel = null, headerActions = null, rulesNotice = null }) {
  const [view, setView] = useState("issue")
  const [severity, setSeverity] = useState("all")
  const [category, setCategory] = useState("all")
  const [who, setWho] = useState("all")
  const [query, setQuery] = useState("")
  const [expanded, setExpanded] = useState(null)
  const [pagesShown, setPagesShown] = useState(PAGES_SHOWN)

  const totalPages = summary?.total_pages_analyzed ?? 0
  const rows = useMemo(() => buildIssueRows(issues, autoFixIds), [issues, autoFixIds])
  const stats = useMemo(() => severityStats(rows, totalPages), [rows, totalPages])
  const win = useMemo(() => quickWin(rows), [rows])
  const cats = useMemo(() => categoriesOf(rows), [rows])
  const hasAuto = rows.some((r) => r.who === "auto") // screens with nothing Odito can auto-fix (Accessibility) hide the Who fixes filter
  const visibleRows = useMemo(() => filterIssueRows(rows, { severity, category, who, query }), [rows, severity, category, who, query])
  const pages = useMemo(() => buildPageRows(rows), [rows])
  const visiblePages = useMemo(() => filterPageRows(pages, query), [pages, query])
  const hasFilters = severity !== "all" || category !== "all" || who !== "all" || query !== ""
  const clearAll = () => { setSeverity("all"); setCategory("all"); setWho("all"); setQuery("") }
  const pickSeverity = (s) => { setSeverity((cur) => (cur === s ? "all" : s)); setView("issue") }
  const listTitle = severity === "all" ? `All issues · ${visibleRows.length} types` : `${SEV[severity].label}-priority issues · ${visibleRows.length} types`

  // Reference header: "Dashboard / SEO / On-Page" + h1 + "Audit #1 · Oct 21, 2026 · 161 pages scanned" + page actions.
  const meta = [auditLabel, `${totalPages.toLocaleString("en-US")} pages scanned`].filter(Boolean).join(" · ")
  const header = useMemo(() => ({
    title,
    breadcrumb: [{ label: "Dashboard", href: "/app/dashboard" }, { label: "SEO" }, crumbHref ? { label: crumb, href: crumbHref } : { label: crumb, current: true }],
    meta: <span className="text-[13px]">{meta}</span>,
    actions: headerActions,
  }), [title, crumb, crumbHref, meta, headerActions])
  usePageHeader(header)

  if (error) return <div role="alert" className="py-12 text-center text-poor-ink">Failed to load issues: {String(error)}</div>
  if (rows.length === 0) return <div className="py-12 text-center text-text-faint">{emptyMessage}</div>

  return (
    <div className="flex flex-col gap-[18px] text-foreground">
      <div role="group" aria-label="Filter by severity" className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(190px, 100%), 1fr))" }}>
        <StatCard label="All issues" value={stats.all.issues} sub={`${stats.all.types} issue types · ${totalPages.toLocaleString("en-US")} pages`} accent="#0B1E4B" active={severity === "all"} onClick={() => { setSeverity("all"); setView("issue") }} />
        {["high", "medium", "low"].map((s) => (
          <StatCard
            key={s}
            label={`${SEV[s].label} priority`}
            value={stats[s].issues}
            sub={`${stats[s].types} issue type${stats[s].types === 1 ? "" : "s"}${s === "high" ? " · fix first" : ""}`}
            accent={SEV[s].accent}
            valueColor={SEV[s].value}
            active={severity === s}
            onClick={() => pickSeverity(s)}
          />
        ))}
      </div>

      <RulesUpdatedNote notice={rulesNotice} />

      {win.count > 0 && (
        <div className="flex flex-wrap items-center gap-3.5 rounded-tile border border-info-border bg-info-surface px-4 py-3.5">
          <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-md bg-teal text-white"><Sparkles className="size-[18px]" /></span>
          <span className="min-w-[240px] flex-1 text-[14px] leading-[1.5]">
            <strong>Quick win:</strong> fixing the top {win.count} issue{win.count === 1 ? "" : "s"} below clears <strong>{win.cleared.toLocaleString("en-US")} of {win.total.toLocaleString("en-US")}</strong> problems ({win.percent}%).
            {win.autoCount > 0 && <> {win.autoCount === win.count ? "All" : win.autoCount} of them odito can fix for you automatically.</>}
          </span>
          {win.autoCount > 0 && (
            <button type="button" onClick={() => { setView("issue"); setSeverity("all"); setWho("auto") }}
              className="h-10 rounded-control bg-ink px-3.5 text-[13px] font-bold text-white hover:bg-ink-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40">
              Show auto-fixable
            </button>
          )}
        </div>
      )}

      <div className="flex flex-col gap-3 rounded-stat border border-line bg-card p-3.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <div role="tablist" aria-label="View" className="flex gap-0.5 rounded-control bg-track p-1">
            {TABS.map(([id, label]) => (
              <button key={id} type="button" role="tab" aria-selected={view === id} onClick={() => { setView(id); setExpanded(null) }}
                className={cn("h-9 rounded-[9px] px-3.5 text-[13px] font-bold text-foreground transition-[background-color,box-shadow] duration-200 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40", view === id ? "bg-card shadow-segment" : "bg-transparent")}>
                {label}
              </button>
            ))}
          </div>
          <label className="flex h-11 min-w-[220px] flex-1 items-center gap-2 rounded-control border border-line bg-surface-subtle px-3 text-text-faint focus-within:border-indigo focus-within:ring-[3px] focus-within:ring-indigo/25">
            <Search className="size-4" aria-hidden="true" />
            <span className="sr-only">Search issues or pages</span>
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={view === "issue" ? "Search issues, e.g. “meta description”" : "Search pages by title or URL"} className="min-w-0 flex-1 border-0 bg-transparent text-[14px] text-foreground outline-none placeholder:text-text-faint" />
          </label>
          {hasFilters && <button type="button" onClick={clearAll} className="h-11 rounded-control px-3 text-[13px] font-bold text-indigo hover:text-indigo-hover">Clear filters</button>}
        </div>
        {view === "issue" && (
          <div className="flex flex-wrap items-center gap-x-[18px] gap-y-3">
            {cats.length > 1 && <div role="group" aria-label="Category" className="flex flex-wrap items-center gap-1.5">
              <span className="mr-0.5 text-[12px] font-bold text-text-faint">Type</span>
              {["all", ...cats].map((c) => <Chip key={c} active={category === c} onClick={() => setCategory(c)}>{c === "all" ? "All" : c}</Chip>)}
            </div>}
            {hasAuto && <div role="group" aria-label="Who fixes it" className="flex flex-wrap items-center gap-1.5">
              <span className="mr-0.5 text-[12px] font-bold text-text-faint">Who fixes</span>
              {[["all", "Anyone"], ["auto", "Auto-fix"], ["you", "You"]].map(([id, label]) => <Chip key={id} active={who === id} onClick={() => setWho(id)}>{label}</Chip>)}
            </div>}
          </div>
        )}
      </div>

      {view === "issue" ? (
        <section aria-label="Issues" className="overflow-hidden rounded-section border border-line bg-card">
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-line px-[18px] py-3.5">
            <span className="text-[14px] font-extrabold">{listTitle}</span>
            <span className="text-[12px] text-text-faint">Sorted by pages affected · click a row to see pages and fixes</span>
          </div>
          <div className="overflow-x-auto">
            <div className="min-w-[860px]">
              <div className="grid gap-3 bg-surface-subtle px-[18px] py-2.5 text-[11px] font-bold uppercase tracking-[0.05em] text-text-faint" style={ISSUE_COLS}>
                <span>Issue</span><span>Type</span><span>Pages affected</span><span>Who fixes</span><span />
              </div>
              {visibleRows.map((row) => (
                <IssueRow key={row.key} row={row} totalPages={totalPages} projectId={projectId} expanded={expanded === row.key} onToggle={() => setExpanded((cur) => (cur === row.key ? null : row.key))} onOpen={onOpenIssue} />
              ))}
              {visibleRows.length === 0 && (
                <div className="flex flex-col items-center gap-2 border-t border-line-row px-[18px] py-10 text-center">
                  <span className="text-[15px] font-extrabold">No issues match these filters</span>
                  <button type="button" onClick={clearAll} className="h-[38px] rounded-md border border-line bg-card px-3.5 text-[13px] font-bold hover:border-line-hover">Clear filters</button>
                </div>
              )}
            </div>
          </div>
        </section>
      ) : (
        <section aria-label="Pages" className="overflow-hidden rounded-section border border-line bg-card">
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-line px-[18px] py-3.5">
            <span className="text-[14px] font-extrabold">{Math.min(pagesShown, visiblePages.length)} of {visiblePages.length} pages shown</span>
            <span className="text-[12px] text-text-faint">Sorted by most high-priority issues · click a page to see its issues</span>
          </div>
          <div className="overflow-x-auto">
            <div className="min-w-[760px]">
              <div className="grid gap-3 bg-surface-subtle px-[18px] py-2.5 text-[11px] font-bold uppercase tracking-[0.05em] text-text-faint" style={PAGE_COLS}>
                <span>Page</span><span>High</span><span>Medium</span><span>Low</span><span>Total</span>
              </div>
              {visiblePages.slice(0, pagesShown).map((p) => (
                <PageRow key={p.url} page={p} expanded={expanded === p.url} onToggle={() => setExpanded((cur) => (cur === p.url ? null : p.url))} onOpen={onOpenIssue} />
              ))}
              {visiblePages.length > pagesShown && (
                <button type="button" onClick={() => setPagesShown((n) => n + PAGES_SHOWN)} className="w-full border-t border-line-row py-3 text-[13px] font-bold text-indigo hover:text-indigo-hover">
                  Show {Math.min(PAGES_SHOWN, visiblePages.length - pagesShown)} more pages
                </button>
              )}
              {visiblePages.length === 0 && <div className="border-t border-line-row px-[18px] py-10 text-center text-[15px] font-extrabold">{pages.length === 0 ? "No page-level data for this audit yet" : "No pages match your search"}</div>}
            </div>
          </div>
        </section>
      )}
    </div>
  )
}
