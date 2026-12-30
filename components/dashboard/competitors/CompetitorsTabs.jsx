"use client"

import { useMemo, useState } from "react"
import { Plus } from "lucide-react"
import { cn } from "@/lib/utils"
import { usePageHeader } from "@/components/layout/page-header-context"
import { StatBox, StatGrid } from "@/components/ui/stat-box"
import { useProject } from "@/contexts/ProjectContext"
import { useMyCompetitors } from "@/hooks/useMyCompetitors"
import { useOwnSeoMetrics } from "@/hooks/useOwnSeoMetrics"
import { useCompetitors } from "@/hooks/useCompetitors"
import { useToastQueue } from "@/hooks/useToastQueue"
import ToastStack from "@/components/shared/ToastStack"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { domainFromUrl, formatExact } from "../domain-overview/format"
import CompetitorsDashboard from "./CompetitorsDashboard"
import LocalCompetitorsTab from "./LocalCompetitorsTab"
import MyCompetitorsTab, { CompetitorFormDialog, EMPTY } from "./MyCompetitorsTab"
import { HeadToHead, RemoveDialog, SideBySide, Suggested } from "./SeoCompetitorsView"
import { buildSideBySide, buildStats, formatGap } from "./sideBySide"

const TABS = [
  { value: "seo", label: "SEO competitors" },
  { value: "local", label: "Local competitors" },
  { value: "mine", label: "Manage list" },
]
const SUGGESTED = 4

/**
 * The Competitors page. Above the tabs: the add button and four stat cards about the competitors you added. Tabs:
 *   SEO competitors    your competitors side by side with you, head to head on the keywords you share, and suggestions to add; "See all
 *                      sites" opens the full discovery list (every site that ranks for the same searches)
 *   Local competitors  real businesses near yours, from Google (searched only when you press Search)
 *   Manage list        the competitors you chose: edit, notes, relevance, refresh
 */
export default function CompetitorsTabs() {
  const { activeProject } = useProject()
  const projectId = activeProject?._id
  if (!projectId) {
    return <div className="rounded-section border border-dashed border-line bg-card p-8 text-[14px] text-text-soft">Select a project to see its competitors.</div>
  }
  return <ProjectCompetitors key={projectId} projectId={projectId} project={activeProject} />
}

function ProjectCompetitors({ projectId, project }) {
  const [tab, setTab] = useState("seo")
  const [seoView, setSeoView] = useState("yours") // "yours" | "discover"
  const [form, setForm] = useState(null)
  const [removing, setRemoving] = useState(null)
  const [adding, setAdding] = useState(() => new Set())
  const { toasts, notify, dismiss } = useToastQueue()

  const own = useOwnSeoMetrics(projectId)
  const mc = useMyCompetitors(projectId)
  const projectDomain = domainFromUrl(project?.main_url)
  const discovery = useCompetitors(projectId, { projectDomain })

  const grid = useMemo(() => buildSideBySide(own.metrics, mc.competitors ?? []), [own.metrics, mc.competitors])
  const stats = buildStats(grid.sites)
  const count = (mc.competitors ?? []).length
  const limit = mc.limit ?? 100
  const marketLabel = own.market ? `Google ${own.market.location}` : null
  const lastMonth = latestMonth(mc.competitors)
  const mine = new Set((mc.competitors ?? []).map((c) => c.domain).filter(Boolean))
  const suggestions = discovery.page.rows.filter((r) => r.domain && !mine.has(r.domain) && r.domain !== projectDomain).slice(0, SUGGESTED)
  const noSite = (mc.competitors ?? []).filter((c) => !c.domain)

  const openAdd = () => setForm({ id: null, values: EMPTY })
  // The title, breadcrumb and the mint "+ Add competitor" button live in the shell header (design reference).
  const addDisabled = mc.status !== "success" || count >= limit
  const header = useMemo(() => ({
    title: "Competitors",
    breadcrumb: [{ label: "Dashboard", href: "/app/dashboard" }, { label: "SEO" }, { label: "Rankings & traffic", href: "/app/domain-overview" }],
    actions: (
      <Button type="button" variant="accent" onClick={openAdd} disabled={addDisabled} data-testid="cp-add">
        <Plus className="size-4" aria-hidden />Add competitor
      </Button>
    ),
  }), [addDisabled])
  usePageHeader(header)
  const addSuggested = async (row) => {
    setAdding((s) => new Set(s).add(row.domain))
    const res = await mc.addDiscovered({ source: "seo", domain: row.domain, name: row.domain })
    setAdding((s) => { const n = new Set(s); n.delete(row.domain); return n })
    notify(res.ok ? `${row.domain} added. Its SEO numbers appear when they are ready.` : res.message, res.ok ? "success" : "danger")
  }

  return (
    <div className="flex flex-col gap-[18px]">
      <StatCards status={mc.status} stats={stats} limit={limit} />

      <div className="flex flex-wrap items-center gap-2.5">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Competitor views">
          {TABS.map((t) => (
            <button
              key={t.value}
              type="button"
              role="tab"
              aria-selected={tab === t.value}
              onClick={() => setTab(t.value)}
              className={cn("h-10 rounded-[12px] border px-4 text-[13px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40", tab === t.value ? "border-ink bg-ink text-white" : "border-line bg-card text-ink hover:border-line-hover")}
              data-testid={`cp-tab-${t.value}`}
            >
              {t.label}
            </button>
          ))}
        </div>
        {tab === "seo" && seoView === "yours" ? (
          <ul className="ml-auto flex flex-wrap items-center gap-3 text-[12px] text-text-soft" aria-label="Colour key">
            <li className="inline-flex items-center gap-1.5"><span className="size-3 rounded-[4px] bg-good" aria-hidden />Best in row</li>
            <li className="inline-flex items-center gap-1.5"><span className="size-3 rounded-[4px] bg-ink" aria-hidden />You</li>
            <li className="inline-flex items-center gap-1.5"><span className="size-3 rounded-[4px] bg-line-strong" aria-hidden />Others</li>
          </ul>
        ) : null}
      </div>

      <div role="tabpanel">
        {tab === "seo" ? (
          seoView === "discover" ? (
            <div className="space-y-4">
              <Button type="button" variant="ghost" size="sm" onClick={() => setSeoView("yours")} data-testid="yc-back">&larr; Back to your competitors</Button>
              <CompetitorsDashboard />
            </div>
          ) : mc.status === "loading" ? (
            <div className="space-y-3" aria-busy data-testid="yc-loading">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-16 w-full rounded-section" />)}</div>
          ) : mc.status === "error" ? (
            <div role="alert" className="space-y-2 rounded-section border border-line bg-card p-5" data-testid="yc-error">
              <p className="font-medium">Your competitors could not be loaded.</p>
              <Button type="button" size="sm" variant="outline" onClick={() => mc.refetch?.()}>Try again</Button>
            </div>
          ) : (
            <div className="flex flex-col gap-[18px]" data-testid="yc-root">
              {grid.sites.length > 1 ? (
                <>
                  <SideBySide
                    grid={grid}
                    ownStatus={own.status}
                    projectInitial={(project?.name ?? projectDomain ?? "Y").trim()[0].toUpperCase()}
                    projectDomain={projectDomain}
                    marketLabel={[marketLabel, lastMonth].filter(Boolean).join(" · ") || null}
                    onRemove={setRemoving}
                  />
                  <HeadToHead projectId={projectId} sites={grid.sites} marketLabel={own.market?.location ?? null} />
                </>
              ) : (
                <div className="rounded-section border-[1.5px] border-dashed border-line-hover bg-card p-10 text-center" data-testid="yc-empty">
                  <p className="text-[16px] font-extrabold">You have not added any competitors {count ? "with a website " : ""}yet</p>
                  <p className="mx-auto mt-1 max-w-md text-[14px] text-text-soft">Add the businesses you compete with and this page will show who is ahead of you and who is behind, on traffic, keywords and links.</p>
                  <Button type="button" className="mt-4" onClick={openAdd}><Plus className="size-4" aria-hidden />Add competitor</Button>
                </div>
              )}
              {noSite.length ? (
                <p className="text-[12px] text-text-faint" data-testid="yc-nosite">
                  {noSite.length} competitor{noSite.length === 1 ? " has" : "s have"} no website saved, so {noSite.length === 1 ? "it cannot" : "they cannot"} be compared ({noSite.map((c) => c.name).join(", ")}). Add a website in{" "}
                  <button type="button" onClick={() => setTab("mine")} className="underline underline-offset-2">Manage list</button>.
                </p>
              ) : null}
              <Suggested rows={suggestions} status={discovery.page.status} onAdd={addSuggested} adding={adding} onSeeAll={() => setSeoView("discover")} />
            </div>
          )
        ) : tab === "local" ? <LocalCompetitorsTab /> : <MyCompetitorsTab />}
      </div>

      <CompetitorFormDialog
        key={form ? "open" : "closed"}
        form={form}
        onClose={() => setForm(null)}
        onSave={async (_id, values) => {
          const res = await mc.add(values)
          if (res.ok) notify("Competitor added. Its SEO numbers appear when they are ready.", "success")
          return res
        }}
      />
      <RemoveDialog
        target={removing}
        onCancel={() => setRemoving(null)}
        onConfirm={async () => {
          const target = removing
          setRemoving(null)
          const res = await mc.remove(target.id)
          notify(res.ok ? `${target.name} removed.` : res.message, res.ok ? "success" : "danger")
        }}
      />
      <ToastStack toasts={toasts} onDismiss={dismiss} />
    </div>
  )
}

/** "Oct 2026": the month of the newest successful update among your competitors. */
function latestMonth(competitors) {
  const times = (competitors ?? []).map((c) => Date.parse(c.enrichment?.lastSuccessAt ?? "")).filter(Number.isFinite)
  if (!times.length) return null
  return new Date(Math.max(...times)).toLocaleDateString("en-US", { month: "short", year: "numeric" })
}

function StatCards({ status, stats, limit }) {
  const loading = status === "loading"
  const cards = [
    { key: "tracked", label: "Competitors tracked", value: formatExact(stats.tracked), note: `You can track up to ${formatExact(limit)}`, accent: "var(--ink)" },
    { key: "ahead", label: "Ahead of you", value: formatExact(stats.ahead.count), note: stats.ahead.names.join(", ") || "Nobody is ahead of you", accent: "var(--poor)", valueClassName: "text-poor-ink" },
    { key: "behind", label: "Behind you", value: formatExact(stats.behind.count), note: stats.behind.names.join(", ") || "Nobody is behind you yet", accent: "var(--good)" },
    { key: "closest", label: "Closest to beat", value: stats.closest ? formatGap(stats.closest.gap) : "—", note: stats.closest ? `More visits a month to pass ${stats.closest.name}` : "No competitor is ahead of you on traffic", accent: "var(--indigo)" },
  ]
  return (
    <StatGrid label="Competitor key numbers" min={150} className="[&>*]:min-w-0">
      {cards.map((c) => (
        <div key={c.key} data-testid={`cp-stat-${c.key}`} className="grid min-w-0">
          <StatBox label={c.label} value={loading ? <Skeleton className="h-8 w-16" /> : c.value} sub={loading ? "" : <span className="block truncate" title={c.note}>{c.note}</span>} accent={c.accent} valueClassName={c.valueClassName} />
        </div>
      ))}
    </StatGrid>
  )
}
