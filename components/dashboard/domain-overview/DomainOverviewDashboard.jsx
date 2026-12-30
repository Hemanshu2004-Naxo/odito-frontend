"use client"

import { useMemo, useState } from "react"
import { useProject } from "@/contexts/ProjectContext"
import { useDomainOverview } from "@/hooks/useDomainOverview"
import { useDomainHub } from "@/hooks/useDomainHub"
import { useReportComparison } from "@/hooks/useReportComparison"
import { useReportRange } from "@/hooks/useReportRange"
import { usePageCollecting } from "@/hooks/usePageCollecting"
import { buildOrganicSeries } from "@/lib/reporting/organicSeries"
import { comparisonLabel, reportRange } from "@/lib/reporting/ranges"
import { partsOf } from "@/lib/reporting/reportParts"
import { ErrorNote } from "@/components/dashboard/shared/parts"
import DomainOverviewHeader from "./DomainOverviewHeader"
import KpiCards from "./KpiCards"
import FixFirstPanel from "./FixFirstPanel"
import TopPagesCard from "./TopPagesCard"
import TrafficTrendCard from "./TrafficTrendCard"
import KeywordPositionsCard from "./KeywordPositionsCard"
import TopKeywordsCard from "./TopKeywordsCard"
import CompetitorsCard from "./CompetitorsCard"
import BacklinksCard from "./BacklinksCard"
import OneLineBanner from "./OneLineBanner"
import { CollectingContext } from "./SectionState"
import { mapBacklinkSummary } from "../backlinks-overview/mapBacklinkSummary"
import { downloadCsv } from "../referring-domains/exportCsv"
import { buildOverviewCsv, overviewCsvFileName } from "./exportOverview"
import { buildOneLine } from "./overviewInsights"
import { mapDomainOverview } from "./mapDomainOverview"
import { domainFromUrl } from "./format"

// Reference: two cards per row while each can be at least 420px wide.
const TWO_UP = { gridTemplateColumns: "repeat(auto-fit, minmax(min(420px, 100%), 1fr))" }

const PARTS = partsOf("domain-overview")

/**
 * Domain Overview for the selected project: a one-screen summary of organic performance, backlinks, keyword movement and
 * competitors. Five sections load in parallel through the backend (which caches them); each has its own loading, error and
 * empty state, so one failing call never takes the page down. The domain and market always come from the project.
 */
export default function DomainOverviewDashboard() {
  const { activeProject } = useProject()
  const projectId = activeProject?._id
  if (!projectId) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold tracking-tight">Domain Overview</h1>
        <div className="rounded-xl border border-dashed border-border bg-card/50 p-8 text-sm text-muted-foreground">Select a project to see its domain overview.</div>
      </div>
    )
  }
  // Keyed by project: nothing about the previous project's page state carries over.
  return <ProjectDomainOverview key={projectId} projectId={projectId} project={activeProject} />
}

function ProjectDomainOverview({ projectId, project }) {
  const { sections, competitorSettings } = useDomainOverview(projectId)
  // A collection of this page's data is queued / running (e.g. the one queued when the project was created): "not collected" sections say so.
  const collecting = usePageCollecting(projectId, "domain-overview")
  const vm = mapDomainOverview(sections)

  const entries = Object.entries(sections)
  const loaded = entries.filter(([, s]) => s.data)
  const first = loaded[0]?.[1].data
  const domain = first?.target ?? domainFromUrl(project?.main_url)
  const market = first?.market ?? null
  // Everything beyond the five sections: Fix first, Top pages, last-30-days referring domains, anchor mix, the Brand split, tracked competitors.
  const hub = useDomainHub(projectId, { target: domain, sections, vm, competitorSettings })

  // The selected range: one saved comparison for the cards, and one series for the chart AND the traffic / keyword cards, so they agree.
  const [range] = useReportRange()
  const comparison = useReportComparison(projectId, PARTS, range)
  const rankData = sections.rankOverview?.data
  const rankPart = comparison.part("rank-overview")
  const historyItems = sections.history?.data?.result?.items
  const series = useMemo(() => buildOrganicSeries({
    range: comparison.range,
    comparison: rankPart,
    history: historyItems ?? null,
    current: { capturedAt: rankData?.fetchedAt ?? null, organic: rankData?.result?.organic ?? null },
  }), [comparison.range, rankPart, historyItems, rankData])
  // A long range with no snapshot that old is compared with the monthly history: wait for it instead of saying there is nothing.
  const needsMonthly = !rankPart?.baseline && reportRange(comparison.range).days >= 90
  const seriesLoading = comparison.status === "loading" || (needsMonthly && sections.history?.status === "loading")
  const seriesFailed = comparison.status === "error" || (needsMonthly && sections.history?.status === "error")

  // Every section rejects a project whose URL has no public domain in the same way: say it once.
  const noDomain = entries.every(([, s]) => s.status === "error" && s.error?.code === "INVALID_TARGET")

  // The backlinks summary is read once here: the KPI row, the banner, Backlink health and the export all use it.
  const backlinkSummary = useMemo(() => mapBacklinkSummary(sections.backlinks?.data?.result), [sections.backlinks?.data])
  const errorTop = hub.topPages.rows.find((r) => r.pinned) ?? null
  // The banner's traffic sentence uses the same baseline as the cards and the chart (never another period than the one on screen).
  const lineChange = useMemo(() => {
    const before = series.baseline?.organic?.etv
    const now = vm.kpis.traffic
    if (typeof before !== "number" || typeof now !== "number" || before === 0) return null
    const r = reportRange(comparison.range)
    const label = series.baseline.label ?? comparisonLabel(comparison.range, series.baseline.at)
    const since = label === `vs. ${r.ago}` ? `over the last ${r.label}` : `since ${label.replace(/^vs\. /, "")}`
    return { percent: ((now - before) / Math.abs(before)) * 100, since }
  }, [series.baseline, vm.kpis.traffic, comparison.range])
  const oneLine = buildOneLine({ kpis: { ...vm.kpis, trafficChange: lineChange }, trend: vm.trend, issues: hub.issues.issues, errorTop })
  const oneLineLoading = sections.rankOverview?.status === "loading" || seriesLoading || hub.issues.pending.length > 0
  const exportCsv = () => downloadCsv(
    overviewCsvFileName(domain),
    buildOverviewCsv({ domain, market, vm, issues: hub.issues.issues, topPages: hub.topPages.rows, summary: backlinkSummary }),
  )

  const chartState = sections.rankOverview?.status !== "success" ? sections.rankOverview
    : seriesLoading ? { status: "loading" }
      : needsMonthly && sections.history?.status === "error" ? sections.history
      : comparison.status === "error" && series.points.length < 2 ? { status: "error", error: { message: "The saved history could not be read." }, refetch: comparison.refetch }
        : { status: "success" }

  return (
    <CollectingContext.Provider value={collecting}>
    <div className="flex flex-col gap-5">
      <DomainOverviewHeader
        domain={domain}
        market={market}
        onExport={exportCsv}
        canExport={loaded.length > 0}
      />

      {noDomain ? (
        <ErrorNote>This project&apos;s website URL does not have a public domain name, so its overview cannot be loaded. Update the project URL in Settings.</ErrorNote>
      ) : (
        <>
          <KpiCards vm={vm} sections={sections} summary={backlinkSummary} comparison={comparison} series={series} seriesLoading={seriesLoading} seriesFailed={seriesFailed} />

          <div className="grid gap-5" style={TWO_UP}>
            <TrafficTrendCard state={chartState} series={series} range={comparison.range} updating={comparison.isUpdating} />
            <KeywordPositionsCard state={sections.rankOverview} positions={vm.positions} hasRankingData={vm.hasRankingData} movement={vm.movement} keywordsTotal={vm.kpis.keywords} />
          </div>

          <OneLineBanner line={oneLine} loading={oneLineLoading} />

          <FixFirstPanel issues={hub.issues} />

          <div className="grid gap-5" style={TWO_UP}>
            <TopKeywordsCard state={sections.rankedKeywords} topKeywords={vm.topKeywords} brand={hub.brand} totalTraffic={vm.kpis.traffic} />
            <TopPagesCard topPages={hub.topPages} />
          </div>

          <CompetitorsCard />

          <BacklinksCard state={sections.backlinks} summary={backlinkSummary} last30={hub.last30} anchorMix={hub.anchorMix} />
        </>
      )}
    </div>
    </CollectingContext.Provider>
  )
}
