"use client"

import Link from "next/link"
import OverviewCard, { Note } from "./OverviewCard"
import MovementStrip from "./MovementStrip"
import { SectionBoundary, Skel } from "./SectionState"
import { MISSING, formatCompact, formatExact } from "./format"
import { positionHref } from "./hubLinks"
import { describePositions } from "./overviewInsights"

/** Page-1 buckets are green, #11–20 teal, deeper positions indigo — the closer to the top, the "healthier" the colour. */
const BAR_COLOR = {
  top1: "bg-good",
  top3: "bg-good",
  top10: "bg-good",
  top20: "bg-teal",
  top50: "bg-[#7286F5]",
  top100: "bg-[#7286F5]",
}

/**
 * "Where your keywords rank" (API 1): keywords per ranking bucket as bars on a track, what that means in one sentence, then this month's
 * movement (new / improved / declined / lost). Each bar is a link: it opens Organic Keywords with the matching position range chosen.
 */
export default function KeywordPositionsCard({ state, positions, hasRankingData, movement, keywordsTotal }) {
  const { buckets } = positions
  const max = Math.max(1, ...buckets.map((b) => b.value ?? 0))
  const note = describePositions(positions)
  const description = keywordsTotal === null || keywordsTotal === undefined
    ? "Keywords by Google position · tap a bar to see them"
    : `${formatExact(keywordsTotal)} keywords by Google position · tap a bar to see them`

  return (
    <OverviewCard title="Where your keywords rank" description={description} className="h-full">
      <SectionBoundary
        state={state}
        skeleton={<><Skel className="h-[180px] w-full rounded-lg" /><Skel className="mt-4 h-[64px] w-full rounded-lg" /></>}
        empty={!hasRankingData}
        emptyMessage="No ranking data yet for this domain."
      >
        <ul aria-label="Keywords per position range" className="m-0 flex list-none flex-col gap-2 p-0" data-testid="do-positions-chart">
          {buckets.map((b) => {
            const known = b.value !== null
            const row = (
              <>
                <span className="w-16 shrink-0 text-[13px] font-semibold text-text-soft tabular-nums">{b.label}</span>
                <span className="relative h-5 min-w-0 flex-1 overflow-hidden rounded-[6px] bg-track" aria-hidden>
                  {known && b.value > 0 ? <span className={`absolute inset-y-0 left-0 rounded-[6px] ${BAR_COLOR[b.key] ?? "bg-primary"}`} style={{ width: `${Math.max(2, (b.value / max) * 100)}%` }} data-testid="do-position-bar" /> : null}
                </span>
                <span className="w-[30px] shrink-0 text-right text-[13px] font-bold tabular-nums" title={known ? formatExact(b.value) : undefined}>{known ? formatCompact(b.value) : MISSING}</span>
              </>
            )
            return (
              <li key={b.key}>
                {known ? (
                  <Link
                    href={positionHref(b.key)}
                    aria-label={`Positions ${b.label}: ${formatExact(b.value)} keywords. Open them in Organic Keywords`}
                    className="flex items-center gap-2.5 rounded-md py-[3px] text-foreground transition-colors hover:bg-row-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40"
                    data-testid={`do-position-${b.key}`}
                  >
                    {row}
                  </Link>
                ) : (
                  <div className="flex items-center gap-2.5 py-[3px]" aria-label={`Positions ${b.label}: not available`}>{row}</div>
                )}
              </li>
            )
          })}
        </ul>
        <Note className="mt-3.5" testId="do-top10">{note}</Note>
        <div className="mt-3.5 border-t border-line-row pt-3">
          <MovementStrip state={state} movement={movement} hasRankingData={hasRankingData} />
        </div>
      </SectionBoundary>
    </OverviewCard>
  )
}
