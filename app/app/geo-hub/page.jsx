"use client"

import { Suspense, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { useProject } from "@/contexts/ProjectContext"
import GeoHubPageContent from "@/components/dashboard/ai-audit/geo/GeoHubPageContent"
import UnifiedIssueDetailView from "@/components/dashboard/issues/UnifiedIssueDetailView"
import PageDetailView from "@/app/onpage/components/PageDetailView"
import { useGEOHubIssueDetail, usePageAIIssues } from "@/hooks/useDashboardQueries"

function GeoHubContent() {
  const { activeProject } = useProject()
  const router       = useRouter()
  const searchParams = useSearchParams()
  const ruleId       = searchParams.get('issue')
  const projectId    = activeProject?._id
  const [selectedUrl, setSelectedUrl] = useState(null)
  // A page opened from one issue must not stay open when the issue in the URL changes (back/forward, deep link).
  const [urlForRule, setUrlForRule] = useState(ruleId)
  if (urlForRule !== ruleId) {
    setUrlForRule(ruleId)
    setSelectedUrl(null)
  }

  const { data: detailResponse, isLoading: detailLoading, isError: detailError } = useGEOHubIssueDetail(
    ruleId ? projectId : null,
    ruleId,
  )

  const { data: pageAIData, isLoading: pageLoading, error: pageError } = usePageAIIssues(
    selectedUrl ? projectId : null,
    selectedUrl,
  )

  const handleBack = () => router.push('/app/geo-hub')

  const derivePageNameFromUrl = (url) => {
    if (!url) return ''
    if (url === '/' || url === '') return 'Home'
    const segments = url.split('/').filter(Boolean)
    const lastSegment = segments[segments.length - 1]
    return lastSegment ? lastSegment.split('-').map(word =>
      word.charAt(0).toUpperCase() + word.slice(1)
    ).join(' ') : 'Page'
  }

  const pageData = pageAIData?.data ? (() => {
    const issuesData = pageAIData.data
    const pageIssues = issuesData.issues || []
    const pData = issuesData.page_data || {}

    return {
      url: selectedUrl,
      name: pData.title ? pData.title.split(' | ')[0] : derivePageNameFromUrl(selectedUrl),
      title: pData.title || derivePageNameFromUrl(selectedUrl),
      description: pData.meta_description || 'No meta description available',
      statusCode: pData.status_code || 200,
      wordCount: pData.word_count || 0,
      loadTime: pData.response_time ? `${Math.round(pData.response_time)}ms` : '0s',
      issues: {
        critical: pageIssues.filter(i => i.severity === 'critical').length,
        high: pageIssues.filter(i => i.severity === 'high').length,
        medium: pageIssues.filter(i => i.severity === 'medium' || i.severity === 'warning').length,
        low: pageIssues.filter(i => i.severity === 'low').length,
        // Fallbacks for OnPage components that read .crit, .warn, .low
        crit: pageIssues.filter(i => i.severity === 'critical' || i.severity === 'high').length,
        warn: pageIssues.filter(i => i.severity === 'warning' || i.severity === 'medium').length,
      },
      issues_list: pageIssues
    }
  })() : null

  // ── URL detail view (takes precedence over issue details) ────────────────
  if (selectedUrl) {
    return (
      <PageDetailView
        url={selectedUrl}
        pageData={pageData}
        loading={pageLoading}
        error={pageError}
        onBack={() => setSelectedUrl(null)}
        projectId={projectId}
      />
    )
  }

  // ── Issue detail view ────────────────────────────────────────────────────
  if (ruleId) {
    if (detailLoading) {
      return (
        <div className="flex items-center justify-center min-h-96">
          <p className="text-sm" style={{ color: "var(--color-text-tertiary)" }}>
            Loading issue…
          </p>
        </div>
      )
    }

    const issue = detailResponse?.data
    if (!issue) {
      // Three different situations, three different messages — a failed request must never read as "nothing wrong".
      const reason = detailError && !detailResponse ? "error" : detailResponse?.reason
      const message = reason === "error"
        ? { text: "This issue could not be loaded. Please try again.", tone: "var(--color-status-error)", role: "alert" }
        : reason === "no_findings"
          ? { text: "No page has this issue in the latest audit.", tone: "var(--color-text-secondary)", role: "status" }
          : reason === "retired"
            ? { text: "This check is no longer reported as an issue.", tone: "var(--color-text-secondary)", role: "status" }
            : { text: "Issue not found.", tone: "var(--color-status-error)", role: "status" }
      return (
        <div className="flex items-center justify-center min-h-96">
          <p className="text-sm" role={message.role} data-testid="geo-issue-empty" data-reason={reason ?? "not_found"} style={{ color: message.tone }}>
            {message.text}{" "}
            <button
              className="underline"
              style={{ color: "var(--color-brand-violet)" }}
              onClick={handleBack}
            >
              Back to GEO Hub
            </button>
          </p>
        </div>
      )
    }

    return (
      <UnifiedIssueDetailView
        // Keyed by rule: switching issues must never carry over the previous issue's selected URL,
        // recommendation or Fix Assistant state.
        key={ruleId}
        issue={issue}
        onBack={handleBack}
        onOpenUrl={(url) => setSelectedUrl(url)}
        issueTypeName="GEO Hub"
      />
    )
  }

  // ── Hub dashboard ────────────────────────────────────────────────────────
  return <GeoHubPageContent projectId={projectId} />
}

export default function GeoHubPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6 skeleton-fade-in">
          <div className="flex items-center gap-3">
            <div className="w-24 h-7 skeleton-base skeleton-shimmer rounded" />
            <div className="w-56 h-6 skeleton-base skeleton-shimmer rounded-full" />
          </div>
          <div className="grid grid-cols-12 gap-4">
            <div className="col-span-12 lg:col-span-7 h-72 skeleton-base skeleton-shimmer rounded-xl" />
            <div className="col-span-12 lg:col-span-5 grid grid-cols-2 gap-4">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="h-32 skeleton-base skeleton-shimmer rounded-xl" />
              ))}
            </div>
          </div>
          <div className="grid grid-cols-6 gap-4">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="h-28 skeleton-base skeleton-shimmer rounded-xl" />
            ))}
          </div>
        </div>
      }
    >
      <GeoHubContent />
    </Suspense>
  )
}
