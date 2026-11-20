"use client"

import Link from "next/link"
import InfoHint from "../referring-domains/InfoHint"
import OverviewCard, { FooterLink, Note } from "./OverviewCard"
import { CardToggle } from "./TrafficTrendCard"
import { SectionBoundary, Skel } from "./SectionState"
import { MISSING, formatCompact, formatExact } from "./format"
import { ANCHORS, ANCHOR_SETTINGS_HINT, keywordsHref } from "./hubLinks"
import { describeTopKeywords } from "./overviewInsights"

export const ORGANIC_KEYWORDS_HREF = "/app/organic-keywords"

const MODES = [
  { value: "all", label: "All" },
  { value: "non", label: "Non-brand" },
  { value: "only", label: "Brand" },
]
const EMPTY = { all: "No ranking keywords yet for this domain.", non: "No non-brand keywords rank yet.", only: "No brand keywords rank yet." }

const CHIP = "inline-flex items-center rounded-[5px] px-[5px] py-px text-[10px] font-extrabold tabular-nums"

/** ▲3 green / ▼2 red / NEW blue / – grey for "no change". Unknown shows nothing: no movement is claimed when none is known. */
export function ChangeBadge({ change }) {
  if (change.kind === "new") {
    return <span className={`${CHIP} bg-indigo-surface uppercase text-indigo`} aria-label="New keyword" data-testid="do-badge-new">New</span>
  }
  if (change.kind === "up") {
    return <span className={`${CHIP} bg-good-surface-strong text-good-ink-strong`} aria-label={`Up ${change.amount}`} data-testid="do-badge-up">▲{change.amount}</span>
  }
  if (change.kind === "down") {
    return <span className={`${CHIP} bg-poor-surface text-poor-ink`} aria-label={`Down ${change.amount}`} data-testid="do-badge-down">▼{change.amount}</span>
  }
  if (change.kind === "same") {
    return <span className={`${CHIP} bg-track text-text-faint`} aria-label="No change" data-testid="do-badge-same">–</span>
  }
  return null
}

const TableSkeleton = () => (
  <div className="space-y-2.5" aria-hidden>
    {Array.from({ length: 5 }, (_, i) => <Skel key={i} className="h-9 w-full" />)}
  </div>
)

const TH = "px-1 py-2 text-left text-[11px] font-bold uppercase tracking-[0.05em] text-text-faint"

/**
 * "Top keywords" (API 3): the five keywords that bring the most traffic, in three groups: All, Non-brand and Brand. The split uses the
 * brand terms the project saved on the Anchors page; with none saved the toggle is off and says where to add them. Each group is its own
 * request (cached like any other API 3 request), and "All N keywords" carries the same group to the Organic Keywords page. Under the table
 * one sentence says how much of the site's traffic the top keywords bring.
 *
 * @param {{ state: any, topKeywords: { rows: any[], totalCount: number|null }, brand: any, totalTraffic?: number|null }} props
 *   `state` is the plain top-5 section; `brand` is useDomainHub().brand (mode, terms, the variant's rows and status).
 */
export default function TopKeywordsCard({ state, topKeywords, brand, totalTraffic = null }) {
  const mode = brand?.mode ?? "all"
  const split = mode !== "all"
  // The plain list is shown for "All"; a group shows its own request. Until the saved terms are known the card does not guess a group.
  const active = split
    ? { status: brand.status, error: brand.error, refetch: brand.refetch, data: brand.keywords }
    : !brand || brand.settled ? state : { status: "loading" }
  const rows = split ? (brand.keywords?.rows ?? []) : topKeywords.rows
  const total = split ? (brand.keywords?.totalCount ?? null) : topKeywords.totalCount
  const hasTerms = Boolean(brand?.hasTerms)
  const note = mode === "all" ? describeTopKeywords(rows, totalTraffic, brand?.terms) : null

  const toggle = brand ? (
    <div className="flex flex-col items-end gap-1">
      <CardToggle label="Which keywords" options={MODES} value={mode} onChange={brand.setMode} disabled={!hasTerms} />
      {!hasTerms && brand.settled ? (
        <Link href={ANCHORS} className="text-[11px] text-text-faint underline-offset-2 hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40" data-testid="do-brand-hint">
          {ANCHOR_SETTINGS_HINT}
        </Link>
      ) : null}
    </div>
  ) : null

  return (
    <OverviewCard
      title="Top keywords"
      description="Bring the most estimated traffic"
      action={toggle}
      className="h-full"
      footer={active.status === "success" && rows.length > 0 ? (
        <FooterLink href={keywordsHref(mode)} testId="do-view-all-keywords">{total === null ? "All keywords" : `All ${formatExact(total)} keywords`}</FooterLink>
      ) : null}
    >
      <SectionBoundary state={active} skeleton={<TableSkeleton />} empty={rows.length === 0} emptyMessage={EMPTY[mode]}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[460px] text-[13px]" data-testid="do-top-keywords" data-mode={mode}>
            <thead>
              <tr className="border-b border-line">
                <th scope="col" className={TH}>Keyword</th>
                <th scope="col" className={`${TH} w-[72px]`}>Position</th>
                <th scope="col" className={`${TH} w-[60px]`}>Volume</th>
                <th scope="col" className={`${TH} w-[40px]`}><span className="inline-flex items-center gap-1">KD <InfoHint label="KD" text="Keyword difficulty, 0–100: how hard it is to rank in Google's top 10 for this keyword." /></span></th>
                <th scope="col" className={`${TH} w-14`}>Traffic</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.keyword} className="border-b border-line-row">
                  <td className="max-w-[240px] px-1 py-[11px] align-middle">
                    <span className="block truncate font-extrabold" title={r.keyword}>{r.keyword}</span>
                    {r.path ? (
                      r.url
                        ? <a href={r.url} target="_blank" rel="noopener noreferrer" className="block truncate text-[11px] text-indigo underline-offset-2 hover:underline" title={r.url}>{r.path}</a>
                        : <span className="block truncate text-[11px] text-text-faint" title={r.path}>{r.path}</span>
                    ) : null}
                  </td>
                  <td className="px-1 py-[11px]">
                    <span className="inline-flex items-center gap-1">
                      <span className="font-extrabold tabular-nums">{r.position ?? MISSING}</span>
                      <ChangeBadge change={r.change} />
                    </span>
                  </td>
                  <td className="px-1 py-[11px] tabular-nums" title={formatExact(r.volume)}>{formatCompact(r.volume)}</td>
                  <td className="px-1 py-[11px] tabular-nums">{r.difficulty ?? MISSING}</td>
                  <td className="px-1 py-[11px] font-extrabold tabular-nums" title={formatExact(r.traffic)}>{formatCompact(r.traffic)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Note className="mt-3" testId="do-top-keywords-note">{note}</Note>
      </SectionBoundary>
    </OverviewCard>
  )
}
