"use client"

import { ExternalLink, Image as ImageIcon, Pencil, Trash2 } from "lucide-react"
import { StatBox, StatGrid } from "@/components/ui/stat-box"
import { Skeleton } from "@/components/ui/skeleton"
import { TONE_CLASSES } from "@/lib/score-tone"
import { cn } from "@/lib/utils"
import { MISSING, STATUS_FILTERS, formatCount, postRow } from "./postsView"

/**
 * The Posts list from the design reference: five boxes, the status pills and the post table. Filtering and paging are the server's (the page
 * owns the state); the figures are Google's, so a post that has not been measured yet shows a dash, not a zero.
 */

/** Pill + tile classes per tone (the reference's blue / violet types sit beside the shared good / fair / poor). */
function toneStyle(tone) {
  if (tone === "good" || tone === "fair" || tone === "poor") return { pill: TONE_CLASSES[tone].pill, tile: TONE_CLASSES[tone].bg, dot: TONE_CLASSES[tone].bg }
  if (tone === "blue") return { pill: "bg-blue-surface text-blue-ink", tile: "bg-blue", dot: "bg-blue" }
  if (tone === "violet") return { pill: "bg-violet-surface text-(--violet)", tile: "bg-(--violet)", dot: "bg-(--violet)" }
  return { pill: "bg-track text-text-soft", tile: "bg-muted-pill", dot: "bg-muted-pill" }
}

const CTA_LABELS = { BOOK: "Book", ORDER: "Order online", SHOP: "Buy / Shop", LEARN_MORE: "Learn more", SIGN_UP: "Sign up", CALL: "Call now" }

/** Total, Live (a filter), Post views, Clicks from posts, Last post. */
export function PsKpis({ boxes, loading, liveActive, onToggleLive }) {
  if (loading) {
    return (
      <StatGrid testId="ps-kpis">
        {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-[132px] w-full rounded-stat" />)}
      </StatGrid>
    )
  }
  const { total, live, views, clicks, measured, lastDays, lastIso } = boxes
  const stale = typeof lastDays === "number" && lastDays > 7
  const notMeasured = "Not measured yet, sync to load"
  return (
    <StatGrid testId="ps-kpis" label="Post key numbers">
      <StatBox testId="ps-kpi-total" label="Total posts" value={formatCount(total)} sub="On your Google profile" accent="var(--blue)" />
      <StatBox
        testId="ps-kpi-live" label="Live posts" value={formatCount(live)} sub="Visible on Google now" accent="var(--fair)"
        onClick={onToggleLive} pressed={liveActive} tag={liveActive ? "Showing" : undefined}
      />
      <StatBox testId="ps-kpi-views" label="Post views" value={formatCount(views)} sub={measured ? "Across Search and Maps" : notMeasured} accent="var(--blue)" />
      <StatBox testId="ps-kpi-clicks" label="Clicks from posts" value={formatCount(clicks)} sub={measured ? "On the post buttons" : notMeasured} accent="var(--good)" valueClassName="text-good-ink-strong" />
      <StatBox
        testId="ps-kpi-last" label="Last post" value={typeof lastDays === "number" ? String(lastDays) : MISSING} unit={typeof lastDays === "number" ? (lastDays === 1 ? "day ago" : "days ago") : undefined}
        delta={stale ? "Aim for one a week" : undefined} deltaClassName="text-fair-ink"
        sub={lastIso ? new Date(lastIso).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }) : "No posts yet"} accent="var(--fair)"
      />
    </StatGrid>
  )
}

/** Status pills (All / Live / Processing / Rejected): one is pressed, applied by the server. */
export function PsStatusPills({ value, onChange, counts = {} }) {
  return (
    <div role="group" aria-label="Status" className="flex flex-wrap gap-1.5" data-testid="ps-pills">
      {STATUS_FILTERS.map((f) => {
        const active = value === f.value
        const n = counts[f.value]
        return (
          <button
            key={f.value} type="button" aria-pressed={active} onClick={() => onChange(f.value)} data-testid={`ps-pill-${f.value}`}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[12px] font-bold outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-indigo/40",
              active ? "border-ink bg-ink text-white" : "border-line bg-card text-foreground hover:bg-zebra"
            )}
          >
            {f.dot ? <span className={cn("size-2 rounded-full", toneStyle(f.dot).dot)} aria-hidden /> : null}
            {f.label}{typeof n === "number" ? ` ${n.toLocaleString("en-US")}` : ""}
          </button>
        )
      })}
    </div>
  )
}

const ROW_GRID = "grid grid-cols-[minmax(0,1.5fr)_100px_120px_80px_80px_110px_96px] gap-3"
const HEAD = "bg-surface-subtle px-[18px] py-[9px] text-[11px] font-extrabold uppercase tracking-[0.05em] text-text-faint"

const formatDate = (iso) => {
  if (!iso) return MISSING
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? MISSING : d.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })
}

function PostRow({ post, onEdit, onDelete }) {
  const r = postRow(post)
  const t = toneStyle(r.topic.tone)
  const s = toneStyle(r.state.tone)
  const media = post.media?.[0]
  const image = media?.google_url || media?.source_url
  const text = post.summary || post.event?.title || "No text"
  return (
    <div role="row" data-testid="ps-row" className={cn(ROW_GRID, "items-center border-t border-line-row px-[18px] py-[11px] transition-colors hover:bg-zebra motion-reduce:transition-none")}>
      <span role="cell" className="flex min-w-0 items-center gap-3">
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt="" width={44} height={44} loading="lazy" decoding="async" referrerPolicy="no-referrer" className="size-11 flex-none rounded-[10px] object-cover" />
        ) : (
          <span aria-hidden className={cn("flex size-11 flex-none items-center justify-center rounded-[10px] text-white", t.tile)}><ImageIcon className="size-[18px]" /></span>
        )}
        <span className="flex min-w-0 flex-col gap-0.5">
          <strong className="line-clamp-2 text-[13px] leading-[1.35]" title={text}>{text}</strong>
          {r.detail ? <span className="truncate text-[12px] text-text-faint">{r.detail}</span> : null}
          {r.rejected ? <span className="text-[11px] font-bold text-poor-ink" data-testid="ps-rejected">{post.rejection_reason || "Rejected by Google: it breaks the content guidelines."}</span> : null}
          {r.cta ? (
            <a href={r.cta.url} target="_blank" rel="noopener noreferrer" className="w-fit truncate text-[12px] font-bold text-indigo hover:text-indigo-hover">
              {CTA_LABELS[r.cta.action_type] || "Visit"} →
            </a>
          ) : null}
        </span>
      </span>
      <span role="cell"><span className={cn("rounded-full px-[9px] py-[3px] text-[11px] font-extrabold", t.pill)}>{r.topic.label}</span></span>
      <span role="cell" className="text-[13px] text-text-soft">{formatDate(post.create_time)}</span>
      <strong role="cell" className="text-[13px] tabular-nums" title={r.measured ? "Search views" : "Not measured yet"}>{formatCount(r.views)}</strong>
      <strong role="cell" className="text-[13px] tabular-nums" title={r.measured ? "Button clicks" : "Not measured yet"}>{formatCount(r.clicks)}</strong>
      <span role="cell"><span className={cn("rounded-full px-[9px] py-[3px] text-[11px] font-extrabold", s.pill)}>{r.state.label}</span></span>
      <span role="cell" className="flex items-center gap-1">
        {post.search_url ? (
          <a href={post.search_url} target="_blank" rel="noopener noreferrer" aria-label="View on Google Search" title="View on Google Search" className="flex size-8 items-center justify-center rounded-[9px] text-text-soft outline-none hover:bg-zebra hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-indigo/40">
            <ExternalLink className="size-4" aria-hidden />
          </a>
        ) : null}
        <button type="button" onClick={() => onEdit(post)} aria-label="Edit post" title="Edit post" className="flex size-8 items-center justify-center rounded-[9px] text-text-soft outline-none hover:bg-zebra hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-indigo/40">
          <Pencil className="size-4" aria-hidden />
        </button>
        <button type="button" onClick={() => onDelete(post)} aria-label="Delete post" title="Delete post" className="flex size-8 items-center justify-center rounded-[9px] text-text-soft outline-none hover:bg-poor-surface hover:text-poor-ink focus-visible:ring-[3px] focus-visible:ring-indigo/40">
          <Trash2 className="size-4" aria-hidden />
        </button>
      </span>
    </div>
  )
}

/** The post table. `posts` is the current server page. */
export function PsTable({ posts, onEdit, onDelete, title, aside, foot }) {
  return (
    <section aria-label="Your posts" className="min-w-0 overflow-hidden rounded-section border border-line bg-card" data-testid="ps-table">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-[18px] py-3.5">
        <h2 className="m-0 text-[18px]">{title}</h2>
        {aside}
      </div>
      <div className="overflow-x-auto">
        <div className="min-w-[900px]" role="table" aria-label="Posts">
          <div role="row" className={cn(ROW_GRID, HEAD)}>
            <span role="columnheader">Post</span><span role="columnheader">Type</span><span role="columnheader">Date</span>
            <span role="columnheader">Views</span><span role="columnheader">Clicks</span><span role="columnheader">Status</span>
            <span role="columnheader" className="relative"><span className="sr-only">Actions</span></span>
          </div>
          {posts.map((p) => <PostRow key={p.google_post_id} post={p} onEdit={onEdit} onDelete={onDelete} />)}
        </div>
      </div>
      {foot ? <div className="border-t border-line px-[18px] py-3 text-[12px] text-text-faint" data-testid="ps-foot">{foot}</div> : null}
    </section>
  )
}
