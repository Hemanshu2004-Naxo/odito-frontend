"use client"

import { StatBox, StatGrid } from "@/components/ui/stat-box"
import { QUESTIONS_PER_RUN, countOf, num, processedCount } from "./format"

/**
 * The key numbers of a Google AI Overview run, as counts (one run is too small for a percentage). One component so the AI Visibility page and the Dashboard card show exactly the same boxes from the same stored
 * run summary (`overview`): a figure the run could not work out is a dash, never a 0.
 *
 * @param {{ overview: any, testId?: string, min?: number }} props
 */
export default function AioMetricBoxes({ overview, testId = "aio-kpis", min }) {
  const o = overview
  const processed = processedCount({ succeeded: o.questionsAnswered, failed: o.questionsFailed, skipped: o.questionsSkipped, cancelled: o.questionsCancelled })
  const sub = [`${o.questionsAnswered ?? 0} searched`, o.questionsFailed ? `${o.questionsFailed} failed` : null, o.questionsSkipped ? `${o.questionsSkipped} not sent` : null, o.questionsCancelled ? `${o.questionsCancelled} cancelled` : null].filter(Boolean).join(" · ")
  return (
    <StatGrid label="Key numbers" className="[&>*]:min-w-0" testId={testId} min={min}>
      <StatBox label="AI Overviews shown" value={countOf(o.aiOverview)} sub="questions Google answered" accent="var(--blue)" />
      <StatBox label="Names your business" value={countOf(o.brandMention)} sub="AI Overviews" accent="var(--good)" />
      <StatBox label="Links to your website" value={countOf(o.websiteCitation)} sub="AI Overviews with sources" accent="var(--accent-violet)" />
      <StatBox testId={`${testId === "aio-kpis" ? "aio-kpi" : testId}-pages`} label="Unique cited pages" value={num(o.uniqueCitedPages?.count)} sub={`${o.uniqueCitedPages?.citationOccurrences ?? 0} citations in total`} accent="var(--ink)" />
      <StatBox label="Questions processed" value={`${processed}/${o.questionsPlanned ?? QUESTIONS_PER_RUN}`} sub={sub} accent="var(--fair)" />
    </StatGrid>
  )
}
