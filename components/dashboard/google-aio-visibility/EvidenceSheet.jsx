"use client"

import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { useEvidenceItem, useQuestionHistory } from "@/hooks/useGoogleAioVisibility"
import { ErrorNote } from "../shared/parts"
import EvidenceBody, { ObservationPill } from "./EvidenceBody"
import ClaudeEvidence from "./ClaudeEvidence"
import { formatDateTime } from "./format"

function QuestionHistory({ items }) {
  if (!items.length) return <p className="text-sm text-text-faint">This question has not been searched in any other run.</p>
  return (
    <ul className="divide-y divide-line-row text-sm">
      {items.map((h) => (
        <li key={`${h.runId}-${h.questionId}`} className="flex items-center justify-between gap-3 py-1.5">
          <span className="tabular-nums text-text-faint">{formatDateTime(h.completedAt)} · v{h.questionSetVersion}</span>
          <span className="flex items-center gap-3">
            <ObservationPill observation={h.observation} />
            <span className="w-24 text-right text-xs text-text-faint">{h.aiOverviewPresent ? `${h.brandMentioned ? "mentioned" : "not mentioned"}` : ""}</span>
          </span>
        </li>
      ))}
    </ul>
  )
}

/**
 * One question's full stored evidence (what Google returned, its sources, and the question over time). It loads when it is mounted, so
 * it is only fetched once a question is opened. Provider request ids and worker data are not in the response.
 * Used inline by the question table's dropdown rows, and by the sheet below.
 */
export function EvidenceDetail({ projectId, runId, questionId, enabled = true }) {
  const evidence = useEvidenceItem(projectId, runId, questionId, { enabled })
  const history = useQuestionHistory(projectId, questionId, { enabled })
  const e = evidence.data?.data
  return (
    <div className="space-y-6" data-testid="aio-evidence-detail">
      {evidence.isLoading ? <div className="h-40 rounded-[14px] skeleton-base skeleton-shimmer" aria-busy="true" /> : null}
      {evidence.error ? <ErrorNote>{evidence.error.status === 404 ? "This evidence is not available." : "Could not load this evidence. Try again."}</ErrorNote> : null}
      {e ? <EvidenceBody e={e} /> : null}
      {e?.claude ? <ClaudeEvidence c={e.claude} /> : null}
      <section>
        <h3 className="mb-2 text-sm font-semibold">This question over time</h3>
        {history.isLoading ? <div className="h-16 rounded-[14px] skeleton-base skeleton-shimmer" aria-busy="true" /> : null}
        {history.error ? <ErrorNote>Could not load the history for this question.</ErrorNote> : null}
        {history.data ? <QuestionHistory items={history.data.data || []} /> : null}
      </section>
    </div>
  )
}

/** The same evidence in a side sheet (no longer used by the question table, which opens it inline). */
export default function EvidenceSheet({ projectId, runId, questionId, open, onOpenChange }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-2xl">
        <SheetHeader>
          <SheetTitle>Evidence</SheetTitle>
          <SheetDescription>What Google returned for one question in one run.</SheetDescription>
        </SheetHeader>
        <div className="px-4 pb-6">
          <EvidenceDetail projectId={projectId} runId={runId} questionId={questionId} enabled={open} />
        </div>
      </SheetContent>
    </Sheet>
  )
}
