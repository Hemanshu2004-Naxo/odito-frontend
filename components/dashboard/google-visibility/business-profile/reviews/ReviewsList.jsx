"use client"

import { useState } from "react"
import { StatBox, StatGrid } from "@/components/ui/stat-box"
import { Skeleton } from "@/components/ui/skeleton"
import { TONE_CLASSES } from "@/lib/score-tone"
import { formatRelativeDate, formatReviewDate } from "@/lib/businessProfileReviews"
import { cn } from "@/lib/utils"
import { MISSING, distributionRows, formatCount, reviewRow } from "./reviewsView"

/**
 * The Reviews list from the design reference: five boxes (some are filters), clickable rating bars, the topics panel and the review table
 * with expandable rows. Filtering is the server's (the page owns the state); the figures are the rating endpoint's, so they cover every
 * stored review, not just the page on screen.
 */

const EDGE = { poor: "border-l-poor", fair: "border-l-fair", good: "border-l-good", blue: "border-l-blue" }
const HEAD = "bg-surface-subtle px-[18px] py-[9px] text-[11px] font-extrabold uppercase tracking-[0.05em] text-text-faint"

/** Average rating (clears the filters), Total, Waiting for reply (filter), Low ratings, Reply rate. */
export function RvKpis({ boxes, loading, allActive, waitingActive, onShowAll, onToggleWaiting }) {
  if (loading) {
    return (
      <StatGrid testId="rv-kpis">
        {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-[132px] w-full rounded-stat" />)}
      </StatGrid>
    )
  }
  const { average, googleTotal, total, replied, waiting, low, replyRate } = boxes
  return (
    <StatGrid testId="rv-kpis" label="Review key numbers">
      <StatBox
        testId="rv-kpi-average" label="Average rating" value={average === null ? MISSING : average.toFixed(1)} unit={average === null ? undefined : "★"}
        sub={googleTotal !== null ? `Google shows ${googleTotal.toLocaleString("en-US")} reviews` : "All reviews"} accent="var(--fair)"
        onClick={onShowAll} pressed={allActive} tag={allActive ? "Showing all" : undefined}
      />
      <StatBox
        testId="rv-kpi-total" label="Total reviews" value={formatCount(total)} sub="Stored in Odito" accent="var(--blue)"
      />
      <StatBox
        testId="rv-kpi-waiting" label="Waiting for reply" value={formatCount(waiting)} sub="Not answered yet" accent="var(--poor)"
        valueClassName={waiting ? "text-poor-ink" : undefined} onClick={onToggleWaiting} pressed={waitingActive} tag={waitingActive ? "Showing" : undefined}
      />
      <StatBox
        testId="rv-kpi-low" label="Low ratings" value={formatCount(low)} sub="3 stars or less" accent="var(--fair)"
      />
      <StatBox
        testId="rv-kpi-rate" label="Reply rate" value={replyRate === null ? MISSING : `${replyRate}%`}
        sub={replied !== null && total !== null ? `${replied.toLocaleString("en-US")} of ${total.toLocaleString("en-US")} answered` : undefined}
        accent="var(--good)" valueClassName="text-good-ink-strong"
      />
    </StatGrid>
  )
}

function Panel({ title, note, children, testId }) {
  return (
    <section aria-label={title} className="flex min-w-0 flex-col gap-2.5 rounded-section border border-line bg-card p-[18px]" data-testid={testId}>
      <span className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="m-0 text-[18px]">{title}</h2>
        {note ? <span className="text-[12px] text-text-faint">{note}</span> : null}
      </span>
      {children}
    </section>
  )
}

/** Star bars 5 → 1. A row is a filter button (exact star rating, applied by the server). */
export function RvDistribution({ distribution, loading, selected, onSelect }) {
  const rows = distributionRows(distribution)
  return (
    <Panel title="Ratings" note={rows ? "Click a row to filter" : undefined} testId="rv-distribution">
      {loading ? <Skeleton className="h-40 w-full" /> : !rows ? (
        <p className="m-0 py-8 text-center text-[13px] text-text-faint">No rating breakdown yet.</p>
      ) : (
        rows.map((d) => {
          const active = selected === String(d.stars)
          return (
            <button
              key={d.stars} type="button" onClick={() => onSelect(String(d.stars))} aria-pressed={active} data-testid={`rv-dist-${d.stars}`}
              className={cn(
                "grid grid-cols-[52px_minmax(0,1fr)_36px] items-center gap-2.5 rounded-[10px] border-0 px-2 py-1.5 text-left text-foreground transition-colors",
                "outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40", active ? "bg-indigo-surface" : "bg-transparent hover:bg-zebra"
              )}
            >
              <span className="text-[13px] font-extrabold">{d.stars} ★</span>
              <span className="block h-3 rounded-md bg-track" aria-hidden>
                <span className={cn("block h-3 rounded-md", TONE_CLASSES[d.tone].bg)} style={{ width: `${d.width}%` }} />
              </span>
              <strong className="text-right text-[13px] tabular-nums">{formatCount(d.count)}</strong>
            </button>
          )
        })
      )}
    </Panel>
  )
}

/** "What patients mention": the review themes with how many reviews mention each and their dominant tone. */
export function RvTopics({ topics, loading, note }) {
  return (
    <Panel title="What patients mention" note={note} testId="rv-topics">
      {loading ? <Skeleton className="h-40 w-full" /> : topics.length === 0 ? (
        <p className="m-0 py-8 text-center text-[13px] text-text-faint">No recurring topics found yet.</p>
      ) : (
        <div role="table" aria-label="Review topics">
          <div role="row" className="grid grid-cols-[minmax(0,1fr)_70px_90px] gap-2.5 border-b border-line-row py-1.5 text-[11px] font-extrabold uppercase tracking-[0.05em] text-text-faint">
            <span role="columnheader">Topic</span><span role="columnheader">Reviews</span><span role="columnheader">Tone</span>
          </div>
          {topics.map((t) => (
            <div key={t.id} role="row" data-testid="rv-topic" className="grid grid-cols-[minmax(0,1fr)_70px_90px] items-center gap-2.5 py-1">
              <span role="cell" className="truncate text-[13px] font-bold" title={t.name}>{t.name}</span>
              <strong role="cell" className="text-[13px] tabular-nums">{formatCount(t.count)}</strong>
              <span role="cell"><span className={cn("rounded-full px-[9px] py-[3px] text-[11px] font-extrabold", TONE_CLASSES[t.tone].pill)}>{t.label}</span></span>
            </div>
          ))}
        </div>
      )}
    </Panel>
  )
}

const ROW_GRID = "grid grid-cols-[170px_96px_minmax(0,1fr)_120px_110px] gap-3"

function ReviewRow({ review, onReply }) {
  const [open, setOpen] = useState(false)
  const r = reviewRow(review)
  const when = formatRelativeDate(review.review_create_time) || formatReviewDate(review.review_create_time)
  const name = review.reviewer_name || "Anonymous"
  return (
    <div role="row" data-testid="rv-row" className={cn("border-t border-line-row border-l-4", EDGE[r.edge])}>
      <div className={cn(ROW_GRID, "items-center py-3 pl-3.5 pr-[18px]", open && "bg-surface-subtle")}>
        <span role="cell" className="flex min-w-0 items-center gap-2.5">
          {review.reviewer_photo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={review.reviewer_photo_url} alt="" width={32} height={32} loading="lazy" decoding="async" referrerPolicy="no-referrer" className="size-8 flex-none rounded-full object-cover" />
          ) : (
            <span aria-hidden className="flex size-8 flex-none items-center justify-center rounded-full bg-track text-[13px] font-extrabold">{name[0]?.toUpperCase() || "?"}</span>
          )}
          <span className="flex min-w-0 flex-col gap-px">
            <strong className="truncate text-[13px]" title={name}>{name}</strong>
            <span className="text-[11px] text-text-faint" title={formatReviewDate(review.review_create_time)}>{when}</span>
          </span>
        </span>
        <span role="cell" className={cn("text-[14px] tracking-[1px]", TONE_CLASSES[r.starTone].text)} aria-label={`${r.stars} out of 5 stars`}>{r.starText}</span>
        <span role="cell" className="min-w-0">
          {review.comment ? (
            <button
              type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open}
              className="line-clamp-2 w-full border-0 bg-transparent p-0 text-left text-[13px] leading-[1.45] text-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40"
            >
              {review.comment}
            </button>
          ) : (
            <span className="text-[13px] italic text-text-faint">Rating only, no written review.</span>
          )}
        </span>
        <span role="cell">
          <span className={cn("rounded-full px-[9px] py-[3px] text-[11px] font-extrabold", r.replied ? TONE_CLASSES.good.pill : TONE_CLASSES.poor.pill)}>
            {r.replied ? "Replied" : "Needs reply"}
          </span>
        </span>
        <span role="cell">
          <button
            type="button"
            onClick={() => (r.replied ? setOpen((v) => !v) : onReply?.(review))}
            aria-label={r.replied ? `${open ? "Hide" : "View"} reply to ${name}` : `Reply to ${name}`}
            className="h-8 rounded-[9px] border border-line bg-card px-2.5 text-[12px] font-extrabold text-foreground outline-none transition-colors hover:bg-zebra focus-visible:ring-[3px] focus-visible:ring-indigo/40"
          >
            {r.replied ? (open ? "Hide reply" : "View reply") : "Reply"}
          </button>
        </span>
      </div>
      {open ? (
        <div className="grid gap-3 bg-surface-subtle pb-4 pl-[60px] pr-[18px] pt-1" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(300px, 100%), 1fr))" }} data-testid="rv-expanded">
          <div className="flex flex-col gap-1.5 rounded-[14px] border border-line-row bg-card p-3.5">
            <strong className="text-[13px]">Full review</strong>
            <span className="whitespace-pre-wrap break-words text-[13px] leading-[1.6]">{review.comment || "No written review."}</span>
          </div>
          {r.replied ? (
            <div className="flex flex-col gap-2 rounded-[14px] border border-good-border bg-good-surface p-3.5">
              <strong className="text-[13px] text-good-ink">
                Your reply
                {review.reply?.update_time ? <span className="font-semibold"> · {formatReviewDate(review.reply.update_time)}</span> : null}
                {review.reply?.state === "PENDING" ? <span className="font-semibold"> · pending Google review</span> : null}
              </strong>
              <span className="whitespace-pre-wrap break-words text-[13px] leading-[1.6]">{review.reply.comment}</span>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

/** The review table. `reviews` is the current server page; each row expands to the full text and the reply. */
export function RvTable({ reviews, onReply, title, note, foot }) {
  return (
    <section aria-label="Reviews" className="min-w-0 overflow-hidden rounded-section border border-line bg-card" data-testid="rv-table">
      <div className="flex flex-wrap items-baseline justify-between gap-2.5 border-b border-line px-[18px] py-3.5">
        <span className="flex flex-col gap-0.5">
          <h2 className="m-0 text-[18px]">{title}</h2>
          {note ? <span className="text-[12px] text-text-faint">{note}</span> : null}
        </span>
      </div>
      <div className="overflow-x-auto">
        <div className="min-w-[880px]" role="table" aria-label="Reviews">
          <div role="row" className={cn(ROW_GRID, HEAD, "pl-[18px]")}>
            <span role="columnheader">Patient</span><span role="columnheader">Rating</span><span role="columnheader">Review</span>
            <span role="columnheader">Reply</span><span role="columnheader" className="relative"><span className="sr-only">Action</span></span>
          </div>
          {reviews.map((r) => <ReviewRow key={r.google_review_id} review={r} onReply={onReply} />)}
        </div>
      </div>
      {foot ? <div className="border-t border-line px-[18px] py-3 text-[12px] text-text-faint" data-testid="rv-foot">{foot}</div> : null}
    </section>
  )
}
