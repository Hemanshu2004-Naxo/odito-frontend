"use client"

import { useState } from "react"
import { useProject } from "@/contexts/ProjectContext"
import { useBacklinkSummary } from "@/hooks/useBacklinkSummary"
import { useReportComparison } from "@/hooks/useReportComparison"
import { useReportRange } from "@/hooks/useReportRange"
import { partsOf } from "@/lib/reporting/reportParts"
import { cn } from "@/lib/utils"
import { SectionError } from "../domain-overview/SectionState"
import { domainFromUrl } from "../domain-overview/format"
import { useBacklinkExtras } from "@/hooks/useBacklinkExtras"
import BacklinkOverviewHeader from "./BacklinkOverviewHeader"
import { AboutSite, FixFirst, FollowBars, KeyNumbers, LinkSources } from "./BacklinkSections"

const PARTS = partsOf("offpage-overview")

/**
 * Backlink Overview for the selected project: the whole backlink profile on one screen — authority, link counts, link quality, where the
 * links come from, and the problems (broken links, spam). The page is ONE request (API 6); every card reads the same mapped summary.
 */
export default function BacklinkOverviewDashboard() {
  const { activeProject } = useProject()
  const projectId = activeProject?._id
  if (!projectId) {
    return (
      <div className="rounded-section border border-dashed border-line bg-card p-8 text-[14px] text-text-soft">Select a project to see its backlink profile.</div>
    )
  }
  // Keyed by project: nothing about the previous project's controls carries over.
  return <ProjectBacklinks key={projectId} projectId={projectId} project={activeProject} />
}

function ProjectBacklinks({ projectId, project }) {
  const bl = useBacklinkSummary(projectId)
  const { state, update, summary } = bl
  const domain = bl.target ?? domainFromUrl(project?.main_url)
  const view = { status: bl.status, error: bl.error, refetch: bl.refetch }
  const noDomain = bl.status === "error" && bl.error?.code === "INVALID_TARGET"
  const empty = bl.status === "success" && summary?.hasBacklinks === false
  const extras = useBacklinkExtras(projectId, { domain, totalReferringDomains: summary?.totals.referringDomains ?? null })
  const [range] = useReportRange()
  const saved = useReportComparison(projectId, PARTS, range)
  const comparison = state.status === "live" && !state.dofollow ? saved : null
  const STATUS_WORD = { live: "Live links", lost: "Lost links", all: "Live and lost links" }

  return (
    <div className="flex flex-col gap-[18px]">
      <BacklinkOverviewHeader
        domain={domain}
        since={summary?.age.short ?? null}
        state={state}
        update={update}
        busy={bl.isFetching}
      />

      {bl.status === "error" && !noDomain ? (
        <div data-testid="bo-page-error"><SectionError message={bl.error?.message} code={bl.error?.code} onRetry={bl.refetch} /></div>
      ) : null}

      {noDomain ? (
        <SectionError message="This project's website URL does not have a public domain name, so its backlinks cannot be loaded. Update the project URL in Settings." />
      ) : empty ? (
        <div className="rounded-section border-[1.5px] border-dashed border-line-hover bg-card p-10 text-center text-[14px] text-text-soft" data-testid="bo-empty">
          No backlinks found for this domain yet
        </div>
      ) : (
        <div className={cn("flex flex-col gap-[18px] transition-opacity", bl.stale && bl.isFetching && "opacity-60")} aria-busy={bl.status === "loading" || (bl.stale && bl.isFetching)} data-testid="bo-content">
          <KeyNumbers state={view} summary={summary} extras={extras} comparison={comparison} />
          <FixFirst state={view} summary={summary} />
          <FollowBars state={view} summary={summary} />
          <LinkSources state={view} summary={summary} />
          <AboutSite state={view} summary={summary} />
          <p className="m-0 text-[12px] text-text-faint">Data from the DataForSEO Backlinks API (backlinks/summary). {STATUS_WORD[state.status] ?? ""}{state.dofollow ? ", dofollow only" : ""}.</p>
        </div>
      )}
    </div>
  )
}

