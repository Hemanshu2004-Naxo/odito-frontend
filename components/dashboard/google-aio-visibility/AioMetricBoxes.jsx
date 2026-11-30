"use client"

import { StatBox, StatGrid } from "@/components/ui/stat-box"
import { QUESTIONS_PER_RUN, basis, num, pct, processedCount } from "./format"

/**
 * The five key numbers of a Google AI Overview run (AI Overview appearance, Brand mention rate, Website citation rate, Unique cited pages,
 * Questions processed). One component so the AI Visibility page and the Dashboard card show exactly the same boxes from the same stored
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
      <StatBox label="AI Overview appearance" value={pct(o.aiOverview?.rate)} sub={basis(o.aiOverview, "questions")} accent="var(--blue)" />
      <StatBox label="Brand mention rate" value={pct(o.brandMention?.rate)} sub={basis(o.brandMention, "overviews")} accent="var(--good)" />
      <StatBox label="Website citation rate" value={pct(o.websiteCitation?.rate)} sub={basis(o.websiteCitation, "overviews with sources")} accent="var(--accent-violet)" />
      <StatBox testId={`${testId === "aio-kpis" ? "aio-kpi" : testId}-pages`} label="Unique cited pages" value={num(o.uniqueCitedPages?.count)} sub={`${o.uniqueCitedPages?.citationOccurrences ?? 0} citations in total`} accent="var(--ink)" />
      <StatBox label="Questions processed" value={`${processed}/${o.questionsPlanned ?? QUESTIONS_PER_RUN}`} sub={sub} accent="var(--fair)" />
    </StatGrid>
  )
}
