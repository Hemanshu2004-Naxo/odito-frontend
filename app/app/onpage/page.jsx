"use client"

import { Suspense, useCallback, useMemo, useState } from "react"
import { useMutation } from "@tanstack/react-query"
import { Loader2, RotateCw } from "lucide-react"
import { useRouter, useSearchParams } from 'next/navigation'
import { useProject } from "@/contexts/ProjectContext"
import IssueDetailView, { WORDPRESS_FIXABLE_ISSUE_TYPES } from "@/components/dashboard/issues/IssueDetailView"
import OnPageIssuesView from "@/components/dashboard/issues/OnPageIssuesView"
import { agentRequestForIssue } from "@/components/dashboard/issues/onPageModel"
import { IMAGE_ALT_ISSUE_ID } from "@/components/dashboard/issues/imageAltFix"
import { ORGANIZATION_ISSUE_IDS } from "@/components/recommendations/organizationIntent"
import { AUTHOR_FIX_ISSUE_IDS } from "@/components/dashboard/issues/authorSchemaFix"
import { useAuthorFixEligibility } from "@/hooks/useAuthorSchemaFix"
import { useAgentCapabilities } from "@/hooks/useAgent"
import agentService from "@/services/agentService"
import apiService from "@/lib/apiService"
import { queryKeys } from "@/lib/query/keys"
import { useOptimisticMutation } from "@/lib/optimistic/optimistic"
import PageDetailView from "@/app/onpage/components/PageDetailView"
import { useOnPageIssues, usePageIssues, useAuditHistory } from '@/hooks/useDashboardQueries'
import { useAuditTrigger } from '@/hooks/useAuditTrigger'
import { Button } from "@/components/ui/button"

// Issue types Odito can write the fix for (shown as "Auto-fix"): the same lists the fix panels use.
const AUTO_FIX_IDS = new Set([...Object.keys(WORDPRESS_FIXABLE_ISSUE_TYPES), IMAGE_ALT_ISSUE_ID, ...ORGANIZATION_ISSUE_IDS])
// Author & schema issues: who fixes them depends on the site (Bridge version, SEO plugin, page editor), so the server
// answers per project; "Fix with AI" on them opens the AI Agent with the affected pages.
const AGENT_FIX_IDS = new Set(AUTHOR_FIX_ISSUE_IDS)

function OnPageContent() {
  const { activeProject } = useProject()
  const router = useRouter()
  const searchParams = useSearchParams()
  const [selectedUrl, setSelectedUrl] = useState(null)

  const { data: onPageResponse, isLoading: loading, error } = useOnPageIssues(activeProject?._id)
  const { data: pageIssuesData, isLoading: pageDetailsLoading, error: pageDetailsError } = usePageIssues(activeProject?._id, selectedUrl)

  const issues = useMemo(() => onPageResponse?.data?.issues || [], [onPageResponse])
  const hasAgentFixIssues = issues.some((i) => AGENT_FIX_IDS.has(i.issue_code))
  const { data: eligibility } = useAuthorFixEligibility(activeProject?._id, { enabled: hasAgentFixIssues })
  const whoOverrides = eligibility?.issues || null
  // What the AI Agent can fix (the server's capability registry): only these issues get "Fix with AI" -> the Agent.
  const { data: capData } = useAgentCapabilities(activeProject?._id)
  const capabilityByCode = useMemo(() => {
    const map = new Map()
    for (const c of capData?.data?.capabilities || []) for (const code of c.issueCodes || []) map.set(code, c)
    return map
  }, [capData])
  // Site conditions on top of the registry (server): not fixable here (manual steps instead), or needs the owner's details.
  const agentIssueCodes = useMemo(() => new Set([...capabilityByCode].filter(([, c]) => c.site?.fixable !== false).map(([code]) => code)), [capabilityByCode])
  const agentConditions = useMemo(() => new Map([...capabilityByCode].filter(([, c]) => c.site).map(([code, c]) => [code, c.site])), [capabilityByCode])

  // "Fix with AI" on any auto-fix issue opens an AI Agent chat about it. Author & schema issues: the server re-checks the
  // pages, creates the fix tasks and opens the chat with its fix cards. Every other issue: a chat whose first message
  // names the issue and its pages, one page at a time, every change shown for approval first.
  const [agentFixCode, setAgentFixCode] = useState(null)
  const startAgentFix = useMutation({
    mutationFn: ({ code, urls }) => {
      if (AGENT_FIX_IDS.has(code)) return agentService.startAuthorFix(activeProject._id, { issueCode: code, pageUrls: urls })
      const iss = issues.find((i) => i.issue_code === code) || {}
      const pageUrls = urls?.length ? urls : (Array.isArray(iss.page_urls) ? iss.page_urls : [])
      const text = agentRequestForIssue({
        scope: capabilityByCode.get(code)?.scope || "page",
        title: iss.title || iss.issue_message || code,
        detail: iss.issue_message && iss.issue_message !== iss.title ? iss.issue_message : "",
        urls: pageUrls,
        totalPages: urls?.length ? urls.length : (iss.pages_affected || pageUrls.length),
      })
      return agentService.startRun(activeProject._id, { kind: "custom", text, maxProposals: 1 })
    },
    onSuccess: (res) => { const id = res?.data?.runId; if (id) router.push(`/app/agent?run=${encodeURIComponent(id)}`) },
  })
  const onFixWithAgent = useCallback((code, urls) => {
    if (!activeProject?._id || startAgentFix.isPending) return
    setAgentFixCode(code)
    startAgentFix.mutate({ code, urls })
  }, [activeProject?._id, startAgentFix])
  const agentFixState = useMemo(() => ({
    code: agentFixCode,
    pending: startAgentFix.isPending,
    error: startAgentFix.isError ? `Couldn't open the AI Agent: ${startAgentFix.error?.message || "please try again."}` : null,
  }), [agentFixCode, startAgentFix.isPending, startAgentFix.isError, startAgentFix.error])

  // "Audit rules updated": closed per user (the server stores the closed version). Optimistic: hidden at once from the
  // cached audit, put back with a Retry toast if the server refuses, then refetched (lib/optimistic).
  const rulesNotice = onPageResponse?.data?.rulesNotice ?? null
  const dismissNotice = useOptimisticMutation({
    mutationFn: (version) => apiService.dismissRulesNotice(activeProject._id, version),
    optimistic: {
      group: () => `onpage:${activeProject?._id}`,
      patches: (version) => [{
        queryKey: queryKeys.issues.onpage(activeProject?._id),
        update: (old) => (old?.data?.rulesNotice?.version === version ? { ...old, data: { ...old.data, rulesNotice: null } } : old),
      }],
      invalidate: () => [queryKeys.issues.onpage(activeProject?._id)],
      errorMessage: "Couldn't close the notice.",
    },
  })
  const onDismissRulesNotice = useCallback(() => {
    if (!rulesNotice?.version) return
    dismissNotice.mutate(rulesNotice.version)
  }, [rulesNotice?.version, dismissNotice])
  const summary = onPageResponse?.data?.summary || null

  // Reference header: "Audit #1 · Oct 21, 2026 · N pages scanned" and a Recheck button (the free Quick Recheck, no recrawl credit).
  const latestRun = (useAuditHistory(activeProject?._id).data?.data ?? [])[0] ?? null
  const auditDate = latestRun?.completedAt ? new Date(latestRun.completedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : null
  const auditLabel = [latestRun?.auditNumber ? `Audit #${latestRun.auditNumber}` : null, auditDate].filter(Boolean).join(" · ") || null
  const { isVerifying, verifyError, startQuickRecheck } = useAuditTrigger(activeProject?._id)
  const recheckDisabled = isVerifying || !activeProject?._id || activeProject?.crawl_status === 'running'
  const headerActions = useMemo(() => (
    <>
      {verifyError && <span role="alert" className="max-w-56 text-right text-xs text-poor-ink">{verifyError}</span>}
      <Button variant="outline" size="lg" onClick={startQuickRecheck} disabled={recheckDisabled}
        title="Refresh SEO, Accessibility and AI Visibility without running a full audit. Does not use a manual recrawl credit.">
        {isVerifying ? <Loader2 className="animate-spin" aria-hidden="true" /> : <RotateCw aria-hidden="true" />}
        {isVerifying ? "Rechecking…" : "Recheck"}
      </Button>
    </>
  ), [isVerifying, verifyError, startQuickRecheck, recheckDisabled])

  if (loading) {
    return (
      <div className="space-y-4 skeleton-fade-in">
        <div className="w-48 h-8 skeleton-base skeleton-shimmer rounded" />
        <div className="rounded-xl border p-6 space-y-3">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="w-full h-12 skeleton-base skeleton-shimmer rounded" />
          ))}
        </div>
      </div>
    )
  }

  const pageData = pageIssuesData?.data ? (() => {
    const issuesData = pageIssuesData.data
    const pageIssues = issuesData.issues || []
    const pData = issuesData.page_data || {}
    const pageMetadata = issuesData.page_metadata || {}

    return {
      url: selectedUrl,
      name: pData.title ? pData.title.split(' | ')[0] : derivePageNameFromUrl(selectedUrl),
      title: pData.title || derivePageNameFromUrl(selectedUrl),
      description: pData.meta_description || pageMetadata.meta_description || 'No meta description available',
      statusCode: pData.status_code || pageMetadata.http_status_code || 200,
      wordCount: pData.word_count || 0,
      loadTime: pData.response_time ? `${Math.round(pData.response_time)}ms` : '0s',
      issues: {
        crit: pageIssues.filter(i => i.severity === 'critical' || i.severity === 'high').length,
        warn: pageIssues.filter(i => i.severity === 'warning' || i.severity === 'medium').length,
        low: pageIssues.filter(i => i.severity === 'low').length,
        pass: pageIssues.filter(i => i.severity === 'pass' || i.severity === 'info').length,
      },
      issues_list: pageIssues
    }
  })() : null

  const issueCode  = searchParams.get('issue')
  const urlParam   = searchParams.get('url')
  const modeParam  = searchParams.get('mode')
  const selectedIssue = issueCode ? issues.find(issue => issue.issue_code === issueCode) : null
  const selected = selectedIssue ? issues.findIndex(issue => issue.issue_code === issueCode) : null

  const handleIssueSelect = (index) => {
    const issue = issues[index]
    if (selected === index) {
      router.push('/app/onpage')
    } else {
      router.push(`/app/onpage?issue=${issue.issue_code}`)
    }
  }

  const derivePageNameFromUrl = (url) => {
    if (url === '/' || url === '') return 'Home'
    const segments = url.split('/').filter(Boolean)
    const lastSegment = segments[segments.length - 1]
    return lastSegment ? lastSegment.split('-').map(word =>
      word.charAt(0).toUpperCase() + word.slice(1)
    ).join(' ') : 'Page'
  }

  return (
    <div className="space-y-6">
      {selectedUrl ? (
        <PageDetailView
          url={selectedUrl}
          pageData={pageData}
          loading={loading}
          error={error}
          onBack={() => setSelectedUrl(null)}
          projectId={activeProject?._id}
        />
      ) : selectedIssue ? (
        <IssueDetailView
          issue={selectedIssue}
          onBack={() => router.push('/app/onpage')}
          onOpenUrl={(url) => setSelectedUrl(url)}
          initialSelUrl={urlParam || null}
          initialMode={modeParam || 'ai'}
        />
      ) : (
        <OnPageIssuesView
          issues={issues}
          summary={summary}
          projectId={activeProject?._id}
          autoFixIds={AUTO_FIX_IDS}
          error={error}
          auditLabel={auditLabel}
          headerActions={headerActions}
          rulesNotice={rulesNotice}
          onDismissRulesNotice={onDismissRulesNotice}
          whoOverrides={whoOverrides}
          agentFixIds={AGENT_FIX_IDS}
          agentIssueCodes={agentIssueCodes}
          agentConditions={agentConditions}
          onFixWithAgent={onFixWithAgent}
          agentFixState={agentFixState}
          onOpenIssue={(code, url) =>
            router.push(`/app/onpage?issue=${encodeURIComponent(code)}${url ? `&url=${encodeURIComponent(url)}` : ""}`)
          }
        />
      )}
    </div>
  )
}

export default function OnPagePage() {
  return (
    <Suspense fallback={
      <div className="space-y-4 skeleton-fade-in">
        <div className="w-48 h-8 skeleton-base skeleton-shimmer rounded" />
        <div className="rounded-xl border p-6 space-y-3">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="w-full h-12 skeleton-base skeleton-shimmer rounded" />
          ))}
        </div>
      </div>
    }>
      <OnPageContent />
    </Suspense>
  )
}
