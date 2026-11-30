"use client"

import { useMemo, useState } from "react"
import { ChevronRight } from "lucide-react"
import { useGEOHub, useGEOHubIssues } from "@/hooks/useDashboardQueries"
import { usePageHeader } from "@/components/layout/page-header-context"
import { StatBox, StatGrid } from "@/components/ui/stat-box"
import { cn } from "@/lib/utils"
import { Skel } from "../../domain-overview/SectionState"
import { HeadRow, HubSection, IssueRows, ResultPill, ScoreBox, SummaryBanner, WhereList } from "../HubParts"
import { buildGeoSummary, buildSchemaRows, buildSignalRows, countPresent } from "./geoView"

/**
 * GEO (design reference "AI search — GEO"): does AI know you are a real business? Everything comes from the stored AI audit:
 *  - five key-number boxes (GEO score, the three entity scores, signals present);
 *  - a tone banner built from the signal results;
 *  - "What AI checks to trust a business": the six entity signals, missing first, each opening to why AI needs it, how to fix and where;
 *  - "Schema by page type": expected schema coverage per page type (replaces the reference's listings table — Odito does not read
 *    third-party listings, so no listing row is invented);
 *  - every GEO issue in the audit, worst first.
 * Viewing it reads saved results only.
 */

const STATUS_TONE = { pass: "good", warning: "warn", fail: "bad", not_applicable: "none" }
const SEV_ORDER = { critical: 0, high: 1, medium: 2, low: 3 }
const issueHref = (ruleId) => `/app/geo-hub?issue=${encodeURIComponent(ruleId)}`

const SIGNAL_COLS = "minmax(0, 1fr) 110px minmax(0, 1fr) 120px"
function SignalsTable({ rows }) {
  const [open, setOpen] = useState(() => new Set(rows[0] ? [rows[0].id] : []))
  const toggle = (id) => setOpen((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })
  return (
    <div className="overflow-x-auto">
      <div className="min-w-[860px]" data-testid="geo-signals">
        <HeadRow cols={SIGNAL_COLS} columns={["Signal", "Status", "What we found", { label: "Pages passing", right: true }]} />
        {rows.map((r) => {
          const isOpen = open.has(r.id)
          const tone = STATUS_TONE[r.status]
          return (
            <div key={r.id} className="border-t border-line-row" data-testid="geo-signal-row">
              <button
                type="button"
                onClick={() => toggle(r.id)}
                aria-expanded={isOpen}
                className={cn("grid w-full items-center gap-3 px-[18px] py-3 text-left transition-colors hover:bg-row-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-indigo/40", isOpen ? "bg-row-hover" : r.status === "fail" ? "bg-poor-surface-soft/40" : "bg-card")}
                style={{ gridTemplateColumns: SIGNAL_COLS }}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <ChevronRight className={cn("size-3.5 shrink-0 text-text-faint transition-transform", isOpen && "rotate-90")} strokeWidth={2.4} aria-hidden />
                  <span className="flex min-w-0 flex-col gap-px">
                    <strong className="text-[14px] text-foreground">{r.name}</strong>
                    {r.rule ? <span className="text-[11px] text-text-faint">{r.rule}</span> : null}
                  </span>
                </span>
                <span><ResultPill tone={tone}>{r.result}</ResultPill></span>
                <span className="text-[13px] text-text-soft">{r.found}</span>
                <span className={cn("text-right text-[12px] font-bold tabular-nums", tone === "good" ? "text-good-ink-strong" : tone === "warn" ? "text-fair-ink" : tone === "none" ? "text-text-faint" : "text-poor-ink")}>
                  {r.applicable ? `${r.passed} / ${r.applicable}` : "—"}
                </span>
              </button>
              {isOpen ? (
                <div className="grid gap-3 bg-row-hover pb-4 pl-[42px] pr-[18px] pt-1" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(300px, 100%), 1fr))" }}>
                  <div className={cn("flex flex-col gap-2 rounded-[14px] border p-3.5", tone === "good" ? "border-good-border bg-good-surface" : tone === "warn" ? "border-fair-border bg-fair-surface" : tone === "none" ? "border-line bg-card" : "border-poor-border bg-poor-surface-soft")}>
                    <strong className={cn("text-[13px]", tone === "good" ? "text-good-ink-strong" : tone === "warn" ? "text-fair-ink" : tone === "none" ? "text-foreground" : "text-poor-ink")}>Why AI needs it</strong>
                    <p className="m-0 text-[13px] leading-[1.55] text-foreground">{r.why ?? "AI uses this signal to confirm your business details."}</p>
                  </div>
                  <div className="flex flex-col gap-2 rounded-[14px] border border-line bg-card p-3.5">
                    <strong className="text-[13px]">How to fix</strong>
                    {r.status === "not_applicable" ? (
                      <p className="m-0 text-[13px] leading-[1.55] text-text-soft">Nothing to do. Keep it in place when you edit these pages.</p>
                    ) : (
                      <p className="m-0 text-[13px] leading-[1.55] text-text-soft">{r.fix ?? "The audit has no fix text for this signal yet."}</p>
                    )}
                    {r.urls.length ? (
                      <>
                        <strong className="mt-1 text-[13px]">Pages to fix</strong>
                        <WhereList urls={r.urls} total={r.applicable && r.passed !== null ? r.applicable - r.passed : null} />
                      </>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </div>
          )
        })}
      </div>
    </div>
  )
}

const SCHEMA_COLS = "minmax(0, 1fr) 110px 110px 110px 150px 120px"
function SchemaTable({ rows }) {
  return (
    <div className="overflow-x-auto">
      <div className="min-w-[820px]" data-testid="geo-schema">
        <HeadRow cols={SCHEMA_COLS} columns={["Expected schema", { label: "Pages", right: true }, { label: "With it", right: true }, { label: "Missing", right: true }, "Coverage", "Result"]} />
        {rows.map((r) => {
          const tone = STATUS_TONE[r.status]
          const color = tone === "good" ? "var(--good)" : tone === "warn" ? "var(--fair)" : "var(--poor)"
          return (
            <div key={r.type} className="grid items-center gap-3 border-t border-line-row px-[18px] py-[11px]" style={{ gridTemplateColumns: SCHEMA_COLS }} data-testid="geo-schema-row">
              <strong className="text-[13px]">{r.type}</strong>
              <span className="text-right text-[13px] tabular-nums">{r.applicable}</span>
              <span className="text-right text-[13px] font-bold tabular-nums text-good-ink-strong">{r.withSchema}</span>
              <span className={cn("text-right text-[13px] font-bold tabular-nums", r.missing ? "text-poor-ink" : "text-text-faint")}>{r.missing}</span>
              <span className="inline-flex items-center gap-2">
                <span className="h-[6px] w-20 overflow-hidden rounded-full bg-track" aria-hidden><span className="block h-full rounded-full" style={{ width: `${Math.max(3, r.pct)}%`, background: color }} /></span>
                <span className="text-[12px] font-bold tabular-nums">{r.pct}%</span>
              </span>
              <span><ResultPill tone={tone}>{r.result}</ResultPill></span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default function GeoHubPageContent({ projectId }) {
  const hubQ = useGEOHub(projectId)
  const issuesQ = useGEOHubIssues(projectId)
  const hub = hubQ.data?.data ?? null
  const issues = useMemo(() => [...(issuesQ.data?.data?.issues ?? [])].sort((a, b) => (SEV_ORDER[a.severity] ?? 9) - (SEV_ORDER[b.severity] ?? 9) || (b.pages_affected ?? 0) - (a.pages_affected ?? 0)), [issuesQ.data])
  const signals = useMemo(() => buildSignalRows(hub?.validation, issues), [hub, issues])
  const schema = useMemo(() => buildSchemaRows(hub?.schema_coverage), [hub])
  const present = countPresent(hub?.validation)
  const score = hub ? hub.hero?.geo_score ?? hub.geo_score ?? null : null
  const summary = buildGeoSummary({ score, rows: signals })

  const header = useMemo(() => ({
    title: "GEO",
    breadcrumb: [{ label: "Dashboard", href: "/app/dashboard" }, { label: "SEO" }, { label: "AI search", href: "/app/google-ai-overview" }],
    meta: (
      <span className="block text-right text-[12px] leading-[1.5] text-text-faint" data-testid="geo-meta">
        <span className="block">Generative Engine Optimisation</span>
        <span className="block">Does AI know you are a real business?</span>
      </span>
    ),
  }), [])
  usePageHeader(header)

  if (hubQ.isLoading) {
    return (
      <div className="flex flex-col gap-[18px]" aria-busy="true">
        <StatGrid label="Key numbers">{Array.from({ length: 5 }, (_, i) => <Skel key={i} className="h-[118px] rounded-stat" />)}</StatGrid>
        <Skel className="h-14 w-full rounded-[16px]" />
        <Skel className="h-80 w-full rounded-section" />
      </div>
    )
  }
  // A failed read must never look like "no audit yet". A failed background refetch keeps the stored result on screen.
  if (hubQ.isError && !hub) {
    return <p role="alert" className="rounded-[12px] border border-poor-border bg-poor-surface-soft px-4 py-3 text-[13px] text-poor-ink">The GEO results could not be loaded. Please try again.</p>
  }
  if (!hub) {
    return <p className="rounded-section border border-dashed border-line bg-card p-8 text-[14px] text-text-soft">No GEO results yet for this project. They appear after the next audit.</p>
  }

  const cards = hub.hero?.cards ?? {}
  const cardScore = (k) => (typeof cards[k]?.score === "number" ? cards[k].score : null)
  const presentTone = present ? (present.present === present.total ? "var(--good)" : present.present === 0 ? "var(--poor)" : "var(--fair)") : "var(--ink)"
  return (
    <div className="flex flex-col gap-[18px]">
      <StatGrid label="Key numbers" className="[&>*]:min-w-0" testId="geo-kpis">
        <ScoreBox label="GEO score" score={score} asTag sub="Known as a real business?" testId="geo-kpi-score" />
        <ScoreBox label="Entity authority" score={cardScore("entity_authority")} zeroWord="Missing" sub="Schema and profile links" testId="geo-kpi-entity" />
        <ScoreBox label="Knowledge graph" score={cardScore("knowledge_graph_score")} zeroWord="Missing" sub="Connections AI can follow" testId="geo-kpi-kg" />
        <ScoreBox label="Brand corroboration" score={cardScore("brand_corroboration")} zeroWord="Missing" sub="Details that agree everywhere" testId="geo-kpi-brand" />
        <div className="grid" data-testid="geo-kpi-signals">
          <StatBox label="Signals present" value={present ? `${present.present} / ${present.total}` : "—"} accent={presentTone} sub="Entity signals on your key pages" />
        </div>
      </StatGrid>

      {summary ? <SummaryBanner tone={summary.tone} testId="geo-summary">{summary.text}</SummaryBanner> : null}

      <HubSection title="What AI checks to trust a business" description="Missing first · click a row for the fix" label="Entity signals" testId="geo-signals-card">
        {signals.length ? <SignalsTable rows={signals} /> : <p className="m-0 px-[18px] py-4 text-[13px] text-text-soft">The audit has no entity signals for this project.</p>}
      </HubSection>

      {schema.length ? (
        <HubSection title="Schema by page type" description="Each page type should carry the schema that tells AI what it is" label="Schema coverage" testId="geo-schema-card">
          <SchemaTable rows={schema} />
        </HubSection>
      ) : null}

      <HubSection title={`All GEO issues · ${issues.length}`} description="Worst first · click an issue to see what to change and where" label="GEO issues" testId="geo-issues-card">
        {issuesQ.isLoading ? (
          <div className="p-[18px]"><Skel className="h-40 w-full" /></div>
        ) : issuesQ.isError && !issuesQ.data ? (
          <p role="alert" className="m-0 px-[18px] py-4 text-[13px] text-poor-ink">The issue list could not be loaded.</p>
        ) : issues.length ? (
          <>
            <HeadRow cols="minmax(0, 1fr) 110px 120px" columns={["Issue", "Priority", { label: "Pages", right: true }]} />
            <IssueRows issues={issues} issueHref={issueHref} testId="geo-issues" />
          </>
        ) : (
          <p className="m-0 px-[18px] py-4 text-[14px] font-bold text-good-ink-strong">No GEO issues in the latest audit.</p>
        )}
      </HubSection>

      <p className="m-0 text-[12px] text-text-faint">
        From the latest AI audit{hub.computed_at ? ` (${new Date(hub.computed_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })})` : ""}: schema, entity and page checks on {hub.pages_scored ?? "your"} scored pages. Signals are checked on your home, contact, location and about pages.
      </p>
    </div>
  )
}
