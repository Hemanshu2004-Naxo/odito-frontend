"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useProject } from "@/contexts/ProjectContext"
import { useOrganicKeywords } from "@/hooks/useOrganicKeywords"
import { useAddKeyword, useKeywords } from "@/hooks/useKeywordQueries"
import { useReportComparison } from "@/hooks/useReportComparison"
import { useReportRange } from "@/hooks/useReportRange"
import { useToastQueue } from "@/hooks/useToastQueue"
import { useManualRefresh } from "@/hooks/useManualRefresh"
import { usePageData } from "@/hooks/usePageData"
import { describeRefresh } from "@/components/dashboard/reporting/reportStatus"
import { partsOf } from "@/lib/reporting/reportParts"
import ToastStack from "@/components/shared/ToastStack"
import { ErrorNote } from "@/components/dashboard/shared/parts"
import { domainFromUrl, formatExact } from "../domain-overview/format"
import ActiveFilters from "./ActiveFilters"
import FilterBar from "./FilterBar"
import KeywordsTable from "./KeywordsTable"
import OrganicKeywordsHeader from "./OrganicKeywordsHeader"
import SummaryCards, { QuickWinNote } from "./SummaryCards"
import { describeActiveFilters } from "./buildKeywordFilters"
import { EXPORT_ALL_LIMIT, lastReachablePage } from "./constants"
import { buildKeywordsCsv, downloadCsv, keywordsCsvFileName } from "./exportCsv"

const PARTS = partsOf("organic-keywords")

/**
 * All keywords (design reference "Rankings & traffic — All keywords") for the selected project: every keyword the domain ranks for in
 * Google, with position, movement, visits, searches, difficulty, intent and ranking URL. Search, filters, sorting and paging all run on
 * the server (the table only ever holds one page); the key-number boxes are the whole domain and do not change with the filters.
 */
export default function OrganicKeywordsDashboard() {
  const { activeProject } = useProject()
  const projectId = activeProject?._id
  if (!projectId) {
    return (
      <div className="rounded-section border border-dashed border-line bg-card p-8 text-[14px] text-text-soft">Select a project to see its keywords.</div>
    )
  }
  // Keyed by project: nothing about the previous project's filters or open rows carries over.
  return <ProjectOrganicKeywords key={projectId} projectId={projectId} project={activeProject} />
}

function ProjectOrganicKeywords({ projectId, project }) {
  const kw = useOrganicKeywords(projectId)
  const { state, update, page, totals } = kw
  const [range] = useReportRange()
  const comparison = useReportComparison(projectId, PARTS, range)
  const { toasts, notify, dismiss } = useToastQueue()
  const [exporting, setExporting] = useState(false)

  const chips = useMemo(() => describeActiveFilters(kw.effective), [kw.effective])
  const clearAll = kw.clearFilters
  const domain = kw.target ?? domainFromUrl(project?.main_url)

  // A page past the end (a hand-edited link, or a refresh that returned fewer keywords) moves back to the last page that exists.
  useEffect(() => {
    if (page.status !== "success" || page.stale || page.total === null) return
    const last = Math.min(Math.max(1, Math.ceil(page.total / state.pageSize)), lastReachablePage(state.pageSize))
    if (state.page > last) update({ page: last })
  }, [page.status, page.stale, page.total, state.page, state.pageSize, update])


  // Track (design reference): adds a keyword to Keyword ranking with the existing add-keyword call. Tracked = already in that list.
  const trackedQ = useKeywords(projectId)
  const addKeyword = useAddKeyword(projectId)
  const [adding, setAdding] = useState(() => new Set())
  const trackedSet = useMemo(() => new Set((trackedQ.data?.data?.[0]?.keywords ?? []).map((k) => String(k.keyword).toLowerCase().trim())), [trackedQ.data])
  const track = useMemo(() => ({
    ready: trackedQ.isSuccess,
    isTracked: (kw) => trackedSet.has(String(kw).toLowerCase().trim()),
    isPending: (kw) => adding.has(kw),
    onTrack: (kw) => {
      setAdding((prev) => new Set(prev).add(kw))
      addKeyword.mutate(kw, {
        onSuccess: () => notify(`“${kw}” added to Keyword ranking. Its ranking check has started.`, "success"),
        onError: (err) => notify(err?.message || "Could not add the keyword. Please try again.", "danger"),
        onSettled: () => setAdding((prev) => { const next = new Set(prev); next.delete(kw); return next }),
      })
    },
  }), [trackedQ.isSuccess, trackedSet, adding, addKeyword, notify])

  const exportPage = () => {
    downloadCsv(keywordsCsvFileName(domain, "page"), buildKeywordsCsv(page.rows))
    notify(`Exported ${formatExact(page.rows.length)} keywords from this page.`, "success")
  }

  const exportAll = async () => {
    setExporting(true)
    try {
      const out = await kw.exportAll()
      downloadCsv(keywordsCsvFileName(domain, out.truncated ? `top-${EXPORT_ALL_LIMIT}` : "all"), buildKeywordsCsv(out.rows))
      notify(
        out.truncated
          ? `Exported the top ${formatExact(out.rows.length)} of ${formatExact(out.total)} keywords by current sort.`
          : `Exported ${formatExact(out.rows.length)} keywords.`,
        out.truncated ? "default" : "success",
      )
    } catch (err) {
      notify(err?.message && err.status ? err.message : "Could not export the keywords. Please try again.", "danger")
    } finally {
      setExporting(false)
    }
  }

  // The header lives in the shell: its props must be stable, or every render would set the shell's header again.
  const latest = useRef({})
  latest.current = { exportPage, exportAll }
  const onExportPage = useCallback(() => latest.current.exportPage(), [])
  const onExportAll = useCallback(() => latest.current.exportAll(), [])
  const exportProps = useMemo(() => ({
    pageRowCount: page.rows.length,
    total: page.total,
    busy: exporting,
    disabled: page.status !== "success" || kw.built.tooMany,
    onExportPage,
    onExportAll,
  }), [page.rows.length, page.total, exporting, page.status, kw.built.tooMany, onExportPage, onExportAll])
  const onGroup = useCallback((group) => update({ group, page: state.page }), [update, state.page])

  // "Not collected yet": the table's own button starts this page's collection (the same request as the Refresh in the report bar).
  const pageData = usePageData(projectId, "organic-keywords")
  const manual = useManualRefresh(projectId, "organic-keywords")
  const collect = {
    onCollect: manual.refresh,
    pending: manual.pending,
    collecting: pageData.collecting,
    note: describeRefresh({ data: pageData.data, result: manual.result, collecting: pageData.collecting }),
  }

  const noDomain = (page.status === "error" && page.error?.code === "INVALID_TARGET") || (totals.status === "error" && totals.error?.code === "INVALID_TARGET")
  // The unfiltered view with nothing at all: the empty state of the whole page, not "no match".
  const viewKey = JSON.stringify(kw.request)

  return (
    <div className="flex flex-col gap-[18px]">
      <OrganicKeywordsHeader market={kw.market} exportProps={exportProps} />

      {noDomain ? (
        <ErrorNote>This project&apos;s website URL does not have a public domain name, so its keywords cannot be loaded. Update the project URL in Settings.</ErrorNote>
      ) : (
        <>
          <SummaryCards state={totals} summary={totals.summary} position={state.position} onPosition={(position) => update({ position })} comparison={comparison} />
          <QuickWinNote count={totals.status === "success" ? totals.summary?.quickWins : null} active={state.position === "11-20"} onShow={() => update({ position: "11-20", movement: "all" })} />
          <FilterBar state={state} update={update} built={kw.built} activeCount={chips.length} onClearAll={clearAll} hasBrandTerms={kw.brand.hasTerms} movement={totals.status === "success" ? totals.summary?.movement : null} onGroup={onGroup} />
          <ActiveFilters chips={chips} onRemove={(chip) => update(chip.clear)} onClearAll={clearAll} />
          <KeywordsTable page={page} state={state} update={update} activeCount={chips.length} onClearAll={clearAll} viewKey={viewKey} track={track} collect={collect} />
          <p className="m-0 text-[12px] text-text-faint">
            Data from DataForSEO Labs (ranked_keywords){kw.market ? <> for Google {kw.market.location}</> : null}. Track adds a keyword to Keyword ranking.
          </p>
        </>
      )}
      <ToastStack toasts={toasts} onDismiss={dismiss} />
    </div>
  )
}
