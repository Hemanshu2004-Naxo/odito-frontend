"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { ChevronRight, Search, Sparkles } from "lucide-react"
import { useIssueUrls } from "@/hooks/useDashboardQueries"
import { usePageHeader } from "@/components/layout/page-header-context"
import { StatBox } from "@/components/ui/stat-box"
import { ChoiceChip } from "@/components/ui/choice-chip"
import { cn } from "@/lib/utils"
import {
  buildIssueRows, buildPageRows, categoriesOf, filterIssueRows, filterPageRows, pageIsAutoFixable, pageNameFromUrl, pathOf, percentOf,
  PLUGIN_STATES, quickWin, severityStats,
} from "./onPageModel"
import RulesUpdatedNote from "./RulesUpdatedNote"
import { askAgentHref } from "@/components/dashboard/agent/AskAgent"

// Severity / who-fixes styles from the design reference ("SEO — On-Page issues"), on the shared tokens.
export const SEV = {
  high: { label: "High", pill: "bg-poor-surface text-poor-ink", bar: "bg-poor", accent: "#DC2626", value: "text-poor-ink" },
  medium: { label: "Medium", pill: "bg-fair-surface text-fair-ink", bar: "bg-fair", accent: "#EAB308", value: "text-fair-ink" },
  low: { label: "Low", pill: "bg-indigo-surface text-indigo", bar: "bg-[#7286F5]", accent: "#7286F5", value: "text-indigo" },
}
const WHO = {
  auto: { label: "Auto-fix", pill: "bg-indigo-surface text-indigo" },
  you: { label: "You", pill: "bg-teal-surface text-[#07657A] dark:text-teal-ink" },
  ...Object.fromEntries(Object.entries(PLUGIN_STATES).map(([k, label]) => [k, { label, pill: "bg-fair-surface text-fair-ink" }])),
}
// Where the owner downloads the newest Odito plugin (Settings -> Connected accounts -> WordPress).
export const BRIDGE_UPDATE_HREF = "/app/settings/profile"
const PAGE_STEP = 5
const PAGES_SHOWN = 50
const ISSUE_COLS = { gridTemplateColumns: "minmax(0,1fr) 110px 170px 130px 120px" }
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

function WhoPill({ who, label }) {
  const w = WHO[who] || WHO.you
  return <span className={cn("inline-block rounded-full px-[9px] py-1 text-[12px] font-bold leading-tight", w.pill)}>{label || w.label}</span>
}

/**
 * One issue as the AI Agent receives it from "See how": the issue, its priority, type and pages. With `page` (one URL, and
 * what the audit found there) the agent is asked about that page only.
 */
export function agentIssueOf(row, source, page = null) {
  const found = page && (page.detected_value || page.issue_message) ? String(page.detected_value || page.issue_message) : ""
  return {
    source,
    title: row.title,
    id: row.code,
    severity: SEV[row.severity]?.label,
    area: row.category,
    pages: row.urls,
    pageCount: row.pages,
    page: page?.url || undefined,
    description: found || row.detail || row.raw?.description || "",
    recommendation: row.raw?.recommendation || row.raw?.how_to_fix || "",
  }
}

const SEE_HOW_PAGE = "inline-flex h-8 items-center rounded-[9px] border border-line-hover bg-card px-3 text-[12px] font-bold text-indigo hover:bg-indigo-surface focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40"

/** "See how" for one page: opens the AI Agent about this issue on this page only. */
function SeeHowPage({ row, page, source, className = SEE_HOW_PAGE }) {
  return (
    <Link href={askAgentHref(agentIssueOf(row, source, page))} className={className} data-testid="onpage-page-seehow"
      aria-label={`See how to fix ${row.title} on ${pathOf(page.url)}: ask the AI Agent`}>
      See how
    </Link>
  )
}

const PLUGIN_STEP_LABEL = {
  connect: "Connect the Odito plugin to fix automatically", update: "Update Odito plugin to fix automatically",
  allow: "Allow Odito to apply fixes, to fix automatically", offline: "The Odito plugin is not answering: check the connection",
}
/** The one step that makes this fix automatic (connect, update, allow): Settings -> Connected accounts -> WordPress shows how. */
function PluginStepLink({ who = "update", className, reason }) {
  return (
    <Link href={BRIDGE_UPDATE_HREF} title={reason || undefined} aria-label={PLUGIN_STEP_LABEL[who]}
      className={cn("inline-flex h-9 items-center justify-center rounded-md border border-line bg-card px-2 text-[12px] font-bold text-foreground hover:border-line-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40", className)}>
      {who === "offline" ? "Check connection" : PLUGIN_STATES[who]}
    </Link>
  )
}

function AffectedPages({ projectId, row, onOpen, onFixWithAgent, agentBusy, toAgent = false, source }) {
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
        {row.agentFix && row.whoReason && (
          <p className="text-[13px] text-text-soft">
            {row.whoReason}{PLUGIN_STATES[row.who] && <> <Link href={BRIDGE_UPDATE_HREF} className="font-bold text-indigo hover:text-indigo-hover">{row.who === "update" ? "Get the update" : "Open plugin settings"}</Link></>}
          </p>
        )}
        {/* The schema check only reads the public pages, so it works before the plugin can apply anything. */}
        {row.code === "invalid_schema_type" && PLUGIN_STATES[row.who] && onFixWithAgent && (
          <button type="button" onClick={() => onFixWithAgent(row.code)} disabled={agentBusy}
            className="h-9 self-start rounded-[9px] border border-line-hover bg-card px-3 text-[13px] font-bold text-indigo hover:bg-indigo-surface focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40">
            Generate schema with AI
          </button>
        )}
        {isLoading && list.length === 0 && <span className="text-[13px] text-text-faint">Loading pages…</span>}
        {list.slice(0, shown).map((p) => (
          <div key={p.url} className="flex flex-wrap items-center gap-2.5 rounded-control border border-line bg-card px-3 py-2.5">
            <span className="flex min-w-[200px] flex-1 flex-col gap-0.5">
              <a href={p.url} target="_blank" rel="noopener noreferrer" className="truncate text-[13px] font-bold text-indigo hover:text-indigo-hover">{pathOf(p.url)}</a>
              {(p.detected_value || p.issue_message) && (
                <span className="truncate text-[12px] text-text-soft">{String(p.detected_value || p.issue_message)}</span>
              )}
            </span>
            {row.agentFix ? (
              // the schema chat generates for every page and names the plugin step itself
              pageIsAutoFixable(row, p.url) || row.code === "invalid_schema_type" ? (
                <button type="button" onClick={() => onFixWithAgent?.(row.code, [p.url])} disabled={agentBusy}
                  className="h-8 rounded-[9px] bg-indigo px-3 text-[12px] font-bold text-white hover:bg-indigo-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40">
                  Fix with AI
                </button>
              ) : (
                <span className="flex items-center gap-2">
                  {row.pageVerdicts?.[p.url]?.reason && <span className="max-w-[260px] text-[12px] text-text-soft">{row.pageVerdicts[p.url].reason}</span>}
                  <SeeHowPage row={row} page={p} source={source} />
                </span>
              )
            ) : row.who === "auto" && toAgent ? (
              <button type="button" onClick={() => onFixWithAgent(row.code, [p.url])} disabled={agentBusy}
                className="h-8 rounded-[9px] bg-indigo px-3 text-[12px] font-bold text-white hover:bg-indigo-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40">
                Fix with AI
              </button>
            ) : row.who === "auto" ? (
              <button type="button" onClick={() => onOpen(row.code, p.url)}
                className="h-8 rounded-[9px] border border-line-hover bg-card px-3 text-[12px] font-bold text-indigo hover:bg-indigo-surface focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40">
                Fix
              </button>
            ) : (
              <SeeHowPage row={row} page={p} source={source} />
            )}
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

/** Steps for an issue Odito cannot fix on this site (e.g. the entity is printed by the theme): shown instead of a fix button. */
function ManualSteps({ condition }) {
  return (
    <div className="mx-[18px] mb-3 rounded-control border border-line-subtle bg-card px-4 py-3" data-testid="manual-steps">
      <p className="text-[13px] font-bold text-foreground">{condition.reason || "Odito cannot change this on your site."}</p>
      {condition.manual?.length > 0 && (
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-[13px] text-text-soft">
          {condition.manual.map((step, i) => <li key={i}>{step}</li>)}
        </ol>
      )}
    </div>
  )
}

function IssueRow({ row, totalPages, projectId, expanded, onToggle, onOpen, onFixWithAgent, agentState, toAgent = false, condition = null, source }) {
  const pct = percentOf(row.pages, totalPages)
  // Not fixable by Odito on this site: the row is a manual one (its steps open in place), never "Fix".
  const manualOnly = condition?.fixable === false
  const auto = row.who === "auto" && !manualOnly
  const opening = agentState?.pending && agentState.code === row.code
  // "Fix with AI" opens the AI Agent only for an issue the agent can fix (its capability list); another auto-fix issue
  // keeps its "Fix" on the issue page. "See how" (an issue the owner fixes) asks the AI Agent how, for this issue's pages.
  const onPrimary = () => (toAgent ? onFixWithAgent(row.code) : onOpen(row.code))
  const needsDetails = auto && toAgent && condition?.needsInput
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
        <span title={(manualOnly ? condition.reason : row.whoReason) || undefined}><WhoPill who={manualOnly ? "you" : row.who} label={manualOnly ? undefined : row.whoLabel} /></span>
        {PLUGIN_STATES[row.who] ? (
          <PluginStepLink who={row.who} reason={row.whoReason} />
        ) : !auto ? (
          <Link href={askAgentHref(agentIssueOf(row, source))} data-testid="onpage-issue-seehow"
            aria-label={`See how to fix ${row.title}: ask the AI Agent`}
            className="inline-flex min-h-9 items-center justify-center rounded-md border border-line bg-card text-[12px] font-bold leading-tight text-foreground hover:border-line-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40">
            See how
          </Link>
        ) : (
          <button
            type="button"
            onClick={onPrimary}
            disabled={opening}
            aria-busy={opening || undefined}
            aria-label={needsDetails ? "Fix with AI (needs your business details)" : undefined}
            className={cn(
              "min-h-9 rounded-md text-[12px] font-bold leading-tight focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40",
              needsDetails && "py-1",
              "bg-indigo text-white hover:bg-indigo-hover"
            )}
          >
            {opening ? "Opening…" : toAgent ? (needsDetails ? <span className="flex flex-col items-center"><span>Fix with AI</span><span className="text-[10px] font-semibold opacity-90">needs your details</span></span> : "Fix with AI") : "Fix"}
          </button>
        )}
      </div>
      {expanded && manualOnly && <ManualSteps condition={condition} />}
      {expanded && <AffectedPages projectId={projectId} row={row} onOpen={onOpen} onFixWithAgent={onFixWithAgent} agentBusy={!!agentState?.pending} toAgent={toAgent} source={source} />}
    </div>
  )
}

function PageRow({ page, expanded, onToggle, onOpen, onFixWithAgent, agentBusy, canAgent = () => false, conditionOf = () => null, source }) {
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
              {(() => {
                // Author & schema rows answer per page: this page may be on an editor Odito does not fix.
                const pageWho = (q.agentFix && q.who === "auto" && !pageIsAutoFixable(q, page.url)) || conditionOf(q.code)?.fixable === false ? "you" : q.who
                if (PLUGIN_STATES[pageWho]) return <><WhoPill who={pageWho} /><PluginStepLink who={pageWho} className="h-8" reason={q.whoReason} /></>
                const toAgent = pageWho === "auto" && canAgent(q)
                if (pageWho !== "auto") {
                  return <><WhoPill who={pageWho} /><SeeHowPage row={q} page={{ url: page.url }} source={source} className="inline-flex h-8 items-center rounded-[9px] bg-ink px-3 text-[12px] font-bold text-white hover:bg-ink-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40" /></>
                }
                return (
                  <>
                    <WhoPill who={pageWho} />
                    <button type="button" onClick={() => (toAgent ? onFixWithAgent?.(q.code, [page.url]) : onOpen(q.code, page.url))} disabled={toAgent && agentBusy}
                      className="h-8 rounded-[9px] bg-ink px-3 text-[12px] font-bold text-white hover:bg-ink-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40">
                      {toAgent ? "Fix with AI" : "Fix"}
                    </button>
                  </>
                )
              })()}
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
 *   rulesNotice?: { version: string, date: string, summary: string, pagesNeedingRecrawl: number, pagesTotal: number }|null,
 *   whoOverrides?: Record<string, object>|null, agentFixIds?: Set<string>|null, onFixWithAgent?: (code: string, urls?: string[]) => void,
 *   agentFixState?: { code: string|null, pending: boolean, error: string|null }|null, onDismissRulesNotice?: () => void }} props
 * `whoOverrides` / `agentFixIds`: the author & schema issues, whose "Who fixes" depends on the site (server answer);
 * `onFixWithAgent` + `agentIssueCodes`: "Fix with AI" (the whole issue or one page) opens the AI Agent ONLY for an issue the
 * agent can fix (`agentIssueCodes`, from GET /agent/capabilities) or an author & schema issue. Every other auto-fix issue
 * shows "Fix" and opens the issue page (its own fix there); nothing is sent to an agent that could only refuse it.
 * `crumbHref`: the last breadcrumb is a link to a parent (Accessibility: "Site audit") instead of the bold current page.
 */
export default function OnPageIssuesView({ issues, summary, projectId, autoFixIds, onOpenIssue, error, title = "On-Page issues", crumb = "On-Page", crumbHref = null, emptyMessage = "No on-page issues found. Your site looks great!", auditLabel = null, headerActions = null, rulesNotice = null, whoOverrides = null, agentFixIds = null, agentIssueCodes = null, agentConditions = null, onFixWithAgent = null, agentFixState = null, onDismissRulesNotice = null }) {
  // An issue goes to the agent only when the agent can fix it (its capability list) or it is an author & schema issue.
  const canAgent = (row) => !!onFixWithAgent && (row?.agentFix === true || !!agentIssueCodes?.has(row?.code))
  const source = title.replace(/ issues$/i, "") // "On-Page", "Accessibility": named in the AI Agent message
  const [view, setView] = useState("issue")
  const [severity, setSeverity] = useState("all")
  const [category, setCategory] = useState("all")
  const [who, setWho] = useState("all")
  const [query, setQuery] = useState("")
  const [expanded, setExpanded] = useState(null)
  const [pagesShown, setPagesShown] = useState(PAGES_SHOWN)

  const totalPages = summary?.total_pages_analyzed ?? 0
  const rows = useMemo(() => buildIssueRows(issues, autoFixIds, { overrides: whoOverrides, agentFixIds }), [issues, autoFixIds, whoOverrides, agentFixIds])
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

      <RulesUpdatedNote notice={rulesNotice} onDismiss={onDismissRulesNotice} />

      {agentFixState?.error && (
        <div role="alert" className="rounded-tile border border-poor-border bg-poor-surface px-4 py-3 text-[13px] text-poor-ink">{agentFixState.error}</div>
      )}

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
                <IssueRow key={row.key} row={row} totalPages={totalPages} projectId={projectId} expanded={expanded === row.key} onToggle={() => setExpanded((cur) => (cur === row.key ? null : row.key))} onOpen={onOpenIssue} onFixWithAgent={onFixWithAgent} agentState={agentFixState} toAgent={canAgent(row)} condition={agentConditions?.get(row.code) || null} source={source} />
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
                <PageRow key={p.url} page={p} expanded={expanded === p.url} onToggle={() => setExpanded((cur) => (cur === p.url ? null : p.url))} onOpen={onOpenIssue} onFixWithAgent={onFixWithAgent} agentBusy={!!agentFixState?.pending} canAgent={canAgent} conditionOf={(code) => agentConditions?.get(code) || null} source={source} />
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
