"use client"

import { Eye } from "lucide-react"
import { useGoogleAioSummary } from "@/hooks/useGoogleAioVisibility"
import AioMetricBoxes from "@/components/dashboard/google-aio-visibility/AioMetricBoxes"
import ClaudeMetricBoxes from "@/components/dashboard/google-aio-visibility/ClaudeMetricBoxes"
import { DEVICES, PAGE_BASE, formatDateTime, isActiveStatus } from "@/components/dashboard/google-aio-visibility/format"
import { DashCard, EmptyNote, HeaderLink } from "./parts"

/** The line under the card title: when the last run finished, which question set, and where it searched. "" when none of it is known. */
export function runLine(overview) {
  if (!overview) return ""
  return [
    overview.completedAt ? `Last run ${formatDateTime(overview.completedAt)}` : null,
    overview.questionSetVersion != null ? `Questions v${overview.questionSetVersion}` : null,
    overview.location ? [overview.location.name, DEVICES[overview.location.device] || overview.location.device].filter(Boolean).join(" · ") : null,
  ].filter(Boolean).join(" · ")
}

/**
 * Dashboard card for Google AI Overview visibility: the same five key numbers as the AI Visibility page, from the last stored run.
 * Reads only (the run summary the backend already holds); it never starts a run or makes a paid request.
 */
export default function AiOverviewSection({ projectId }) {
  const { data, isLoading, error } = useGoogleAioSummary(projectId)
  const overview = data?.data?.overview || null
  const running = isActiveStatus(data?.data?.active?.status)
  const subtitle = runLine(overview) || "What Google's AI Overviews show for the questions your customers search"

  return (
    <DashCard icon={Eye} iconColor="var(--blue)" title="Google AI Overview visibility" subtitle={subtitle} gap="gap-4" action={<HeaderLink href={PAGE_BASE}>AI Visibility</HeaderLink>}>
      {isLoading ? (
        <div className="h-[132px] rounded-stat skeleton-base skeleton-shimmer" aria-busy="true" data-testid="aio-card-loading" />
      ) : error ? (
        <EmptyNote href={PAGE_BASE} cta="Open AI Visibility">Could not load the AI Overview results. Open AI Visibility to try again.</EmptyNote>
      ) : !overview ? (
        <EmptyNote href={PAGE_BASE} cta={running ? "See the run" : "Open AI Visibility"}>
          {running ? "A Google AI Overview run is in progress." : "No Google AI Overview run yet. Set up your questions and run them to see how Google's AI Overviews treat your business."}
        </EmptyNote>
      ) : (
        <>
          <AioMetricBoxes overview={overview} testId="dash-aio-kpis" min={150} />
          <ClaudeMetricBoxes claude={overview.claude} testId="dash-claude-kpis" min={150} />
          {overview.partial ? (
            <span className="text-[12px] text-text-soft" data-testid="dash-aio-partial">
              Only the searched questions are counted; failed or unsent ones are not treated as &quot;no AI Overview&quot;.
            </span>
          ) : null}
        </>
      )}
    </DashCard>
  )
}
