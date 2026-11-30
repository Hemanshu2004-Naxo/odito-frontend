"use client"

import { StatBox, StatGrid } from "@/components/ui/stat-box"
import { basis, num, pct } from "./format"

/**
 * Claude's key numbers for the same five questions (the run's `claude` metrics): brand mention rate, website citation rate, unique cited
 * pages and how many questions Claude answered. Same definitions and denominators as the Google boxes, shown apart from them. Renders
 * nothing for a run that did not ask Claude.
 *
 * @param {{ claude: any, testId?: string, min?: number }} props  `overview.claude` from the API
 */
export default function ClaudeMetricBoxes({ claude, testId = "claude-kpis", min }) {
  if (!claude) return null
  const q = claude.questions || {}
  const sub = [`${q.answered ?? 0} answered`, q.failed ? `${q.failed} failed` : null, q.skipped ? `${q.skipped} not sent` : null, q.pending ? `${q.pending} waiting` : null].filter(Boolean).join(" · ")
  return (
    <section aria-label="Claude" className="flex flex-col gap-2.5" data-testid={testId}>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
        <h3 className="m-0 text-[15px]">Claude</h3>
        <span className="text-[12px] text-text-faint">The same five questions{claude.model ? ` · ${claude.model}` : ""} · with web search</span>
      </div>
      <StatGrid label="Claude key numbers" className="[&>*]:min-w-0" min={min}>
        <StatBox testId={`${testId}-mention`} label="Brand mention rate" value={pct(claude.brandMention?.rate)} sub={basis(claude.brandMention, "answers")} accent="var(--good)" />
        <StatBox testId={`${testId}-citation`} label="Website citation rate" value={pct(claude.websiteCitation?.rate)} sub={basis(claude.websiteCitation, "answers with sources")} accent="var(--accent-violet)" />
        <StatBox testId={`${testId}-pages`} label="Unique cited pages" value={num(claude.uniqueCitedPages?.count)} sub={`${claude.uniqueCitedPages?.citationOccurrences ?? 0} citations in total`} accent="var(--ink)" />
        <StatBox testId={`${testId}-answers`} label="Questions answered" value={`${q.answered ?? 0}/${q.planned ?? 0}`} sub={sub} accent="var(--fair)" />
      </StatGrid>
    </section>
  )
}
