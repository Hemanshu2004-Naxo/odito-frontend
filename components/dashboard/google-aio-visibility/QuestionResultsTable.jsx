"use client"

import { Fragment, useState } from "react"
import { ChevronDown } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useRunEvidence, useRetryFailedGoogleAioQuestions } from "@/hooks/useGoogleAioVisibility"
import { Panel, ErrorNote } from "../shared/parts"
import { ObservationPill } from "./EvidenceBody"
import { EvidenceDetail } from "./EvidenceSheet"
import { kindLabel, placeName, reasonText } from "./format"

/** One Claude cell of a row: the answer's mention / citation, or why there is none. */
const ClaudeCell = ({ c, field }) => {
  if (!c) return <span className="text-text-faint">—</span>
  if (c.status === "failed") return <span className="text-xs font-medium text-poor-ink">Failed</span>
  if (c.status === "skipped") return <span className="text-xs text-text-faint">Not sent</span>
  if (c.status !== "succeeded") return <span className="text-xs text-text-faint">…</span>
  if (field === "cited" && c.searched === false) return <span className="text-xs text-text-faint">No web search</span>
  if (field === "cited" && c.referencesStatus === "unavailable") return <span className="text-xs text-text-faint">No sources</span>
  return (
    <>
      {field === "cited" ? <Tick v={c.websiteCited} /> : <Mention r={c} />}
      {field === "cited" && c.foundNotCited ? <span className="block text-xs text-text-faint">Found, not cited</span> : null}
      {field === "mentioned" && c.searchLocation?.set === false ? <span className="block text-xs text-text-faint">Claude location not set</span> : null}
    </>
  )
}

/** Yes, No, or "Possible": a similar name that may be another company, left out of the counts. */
const Mention = ({ r }) => (r.mentionStatus === "possible"
  ? <><span className="font-medium text-fair-ink">Possible</span>{r.matchedName ? <span className="block text-xs text-text-faint">A similar name that may be another company</span> : null}</>
  : <Tick v={r.brandMentioned} />)

const Tick = ({ v }) => (v == null ? <span className="text-text-faint">—</span> : <span className={v ? "font-medium text-good-ink-strong" : "text-text-faint"}>{v ? "Yes" : "No"}</span>)

/**
 * The questions of one run with what Google did for each. A row's Evidence button opens the stored evidence in a dropdown right
 * under that question (not a side drawer); each question opens and closes on its own, and its evidence is only fetched once it is opened.
 */
export default function QuestionResultsTable({ projectId, runId, busy = false }) {
  const { data, isLoading, error } = useRunEvidence(projectId, runId)
  const retry = useRetryFailedGoogleAioQuestions(projectId)
  const [open, setOpen] = useState(() => new Set())
  const toggle = (id) => setOpen((prev) => {
    const next = new Set(prev)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    return next
  })
  const rows = data?.data || []
  const hasClaude = rows.some((r) => r.claude)
  const cols = hasClaude ? 8 : 6
  // Failed Google searches and failed Claude questions are both re-asked by "Retry failed"; answered ones never are.
  const failedCount = rows.filter((r) => r.observation === "request_failed").length + rows.filter((r) => r.claude?.status === "failed").length
  return (
    <Panel title={rows.length ? `The ${rows.length} questions` : "The questions"} description={hasClaude ? "Open a question to see the exact search, Google's AI Overview, Claude's answer and their sources." : "Open a question to see the exact search, Google's AI Overview and its sources."}
      action={failedCount ? (
        <Button size="sm" variant="outline" onClick={() => retry.mutate(runId)} disabled={busy || retry.isPending} title="Asks only the failed questions again (Google searches and Claude requests). Answered questions are not asked or billed again.">
          {retry.isPending ? "Retrying…" : `Retry failed (${failedCount})`}
        </Button>
      ) : null}
    >
      {retry.error ? <ErrorNote>{retry.error.message || "Could not retry the failed questions."}</ErrorNote> : null}
      {error ? <ErrorNote>Could not load the questions of this run.</ErrorNote> : null}
      {isLoading ? <div className="h-40 rounded-lg skeleton-base skeleton-shimmer" aria-busy="true" /> : null}
      {rows.length ? (
        <div className="overflow-x-auto">
          <table className={`w-full text-left text-sm ${hasClaude ? "min-w-[56rem]" : "min-w-[44rem]"}`}>
            <thead className="text-xs text-text-faint">
              <tr><th className="py-2 pr-3 font-medium">#</th><th className="py-2 pr-3 font-medium">Question</th><th className="py-2 pr-3 font-medium">Google</th><th className="py-2 pr-3 font-medium">Mentions you</th><th className="py-2 pr-3 font-medium">Cites your site</th>{hasClaude ? <><th className="py-2 pr-3 font-medium">Claude mentions you</th><th className="py-2 pr-3 font-medium">Claude cites your site</th></> : null}<th className="py-2 text-right font-medium" /></tr>
            </thead>
            <tbody className="divide-y divide-line-row">
              {rows.map((r) => {
                const isOpen = open.has(r.questionId)
                const panelId = `aio-evidence-${r.questionId}`
                return (
                  <Fragment key={r.questionId}>
                    <tr className={isOpen ? "bg-surface-subtle" : undefined}>
                      <td className="py-2.5 pr-3 tabular-nums text-text-faint">{r.position}</td>
                      <td className="max-w-md py-2.5 pr-3">
                        <div>{r.question}</div>
                        <div className="text-xs text-text-faint">{[kindLabel(r), r.level ? `asked in ${placeName(r.location?.name, r.level) || r.level}` : null].filter(Boolean).join(" · ")}</div>
                      </td>
                      <td className="max-w-xs py-2.5 pr-3">
                        <ObservationPill observation={r.observation} />
                        {reasonText(r) ? <div className="mt-1 text-xs text-text-faint">{reasonText(r)}</div> : null}
                      </td>
                      <td className="py-2.5 pr-3"><Mention r={r} /></td>
                      <td className="py-2.5 pr-3">{r.referencesStatus === "unavailable" ? <span className="text-xs text-text-faint">No sources</span> : <Tick v={r.websiteCited} />}</td>
                      {hasClaude ? <><td className="py-2.5 pr-3" data-testid="claude-mention-cell"><ClaudeCell c={r.claude} field="mentioned" /></td><td className="py-2.5 pr-3" data-testid="claude-cited-cell"><ClaudeCell c={r.claude} field="cited" /></td></> : null}
                      <td className="py-2.5 text-right">
                        <Button
                          variant="ghost" size="sm" onClick={() => toggle(r.questionId)} aria-expanded={isOpen} aria-controls={panelId}
                          aria-label={`${isOpen ? "Hide" : "Show"} evidence for question ${r.position}`}
                        >
                          Evidence
                          <ChevronDown className={`size-4 transition-transform motion-reduce:transition-none ${isOpen ? "rotate-180" : ""}`} aria-hidden />
                        </Button>
                      </td>
                    </tr>
                    {isOpen ? (
                      <tr id={panelId} data-testid="aio-evidence-row" className="bg-surface-subtle">
                        <td colSpan={cols} className="px-4 pb-5 pt-1 sm:px-6">
                          <EvidenceDetail projectId={projectId} runId={runId} questionId={r.questionId} />
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : null}
    </Panel>
  )
}
