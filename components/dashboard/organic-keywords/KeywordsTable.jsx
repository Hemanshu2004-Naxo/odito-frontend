"use client"

import { Fragment, useEffect, useId, useMemo, useRef, useState } from "react"
import { ArrowDown, ArrowUp, ArrowUpDown, BookOpen, Check, ChevronRight, FileText, Loader2, MapPin, Plus, ArrowLeftRight, CalendarCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { cn } from "@/lib/utils"
import { SectionError, Skel } from "../domain-overview/SectionState"
import { formatCompact, formatExact } from "../domain-overview/format"
import { SORTS } from "./constants"
import { BAND_STYLE, ChangeText, IntentBadge, KdCell, KeywordLink, PositionCell, ResultTypeTag, TrafficCell, UrlCell, VolumeCell, positionBand } from "./cells"
import ExpandedKeywordDetails from "./ExpandedKeywordDetails"
import Pagination from "./Pagination"

/**
 * Design reference "All keywords" table: Keyword (or Page / keyword, Intent / keyword), Position, Change, Visits / mo, Searches,
 * Difficulty, Intent and a Track button. Column widths are the reference's (84 / 70 / 90 / 80 / 110 / 100 / 132 px, the first takes the
 * rest); the table scrolls sideways under 940px. The server sorts and pages; grouping only arranges the rows of the page on screen.
 */
const COLUMNS = [
  { key: "position", label: "Position", sort: "position", width: 84 },
  { key: "change", label: "Change", width: 70 },
  { key: "traffic", label: "Visits / mo", sort: "traffic", width: 90 },
  { key: "volume", label: "Searches", sort: "volume", width: 80 },
  { key: "difficulty", label: "Difficulty", sort: "difficulty", width: 110 },
  { key: "intent", label: "Intent", width: 100 },
  { key: "track", label: "", srLabel: "Track", width: 132 },
]
const COLUMN_COUNT = COLUMNS.length + 1
const FIRST_COL = { page: "Page / keyword", intent: "Intent / keyword", none: "Keyword" }
const INTENT_ICON = { informational: BookOpen, commercial: ArrowLeftRight, navigational: MapPin, transactional: CalendarCheck }

function SortHead({ label, sortKey, state, update }) {
  const active = state.sort === sortKey
  const Icon = !active ? ArrowUpDown : state.dir === "asc" ? ArrowUp : ArrowDown
  const choose = () => update(active ? { dir: state.dir === "asc" ? "desc" : "asc" } : { sort: sortKey, dir: SORTS[sortKey].dir })
  return (
    <button
      type="button"
      onClick={choose}
      className={cn("-mx-1 inline-flex items-center gap-1 rounded px-1 py-0.5 font-extrabold uppercase tracking-[0.05em] hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40", active && "text-foreground")}
      aria-label={`Sort by ${label}${active ? `, currently ${state.dir === "asc" ? "ascending" : "descending"}` : ""}`}
    >
      {label}
      <Icon className={cn("size-3", !active && "opacity-40")} aria-hidden />
    </button>
  )
}

const ariaSortOf = (sortKey, state) => (sortKey && state.sort === sortKey ? (state.dir === "asc" ? "ascending" : "descending") : undefined)

/** The expanded details span the whole table; this keeps them at the left edge and as wide as the visible part of a sideways-scrolled table. */
function PinnedToViewport({ children }) {
  const ref = useRef(null)
  const [width, setWidth] = useState(null)
  useEffect(() => {
    const scroller = ref.current?.closest('[data-slot="table-container"]')
    if (!scroller) return undefined
    const measure = () => setWidth(scroller.clientWidth || null)
    measure()
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure)
    observer?.observe(scroller)
    return () => observer?.disconnect()
  }, [])
  return <div ref={ref} className="sticky left-0 max-w-full" style={width ? { width } : undefined}>{children}</div>
}

/** The click handler on a row ignores clicks on links and buttons inside it (they do their own thing). */
const fromInteractive = (e) => Boolean(e.target.closest("a, button, input, select, textarea"))

function SkeletonRows({ count = 8 }) {
  return Array.from({ length: count }, (_, i) => (
    <TableRow key={i} aria-hidden data-testid="ok-skeleton-row" className="border-line-row">
      <TableCell><Skel className="h-5 w-48" /></TableCell>
      {COLUMNS.map((c) => <TableCell key={c.key}><Skel className="h-5 w-14" /></TableCell>)}
    </TableRow>
  ))
}

/**
 * The rows on screen grouped by ranking page or by intent (design reference): groups ordered by their visits (then size), rows inside a
 * group by position. "none" keeps the server's order. A row without a page / intent goes to an "Unknown" group.
 */
export function groupRows(rows, by) {
  if (by === "none") return null
  const map = new Map()
  for (const row of rows) {
    const key = by === "page" ? (row.path ?? "") : (row.intent?.value ?? "")
    if (!map.has(key)) map.set(key, [])
    map.get(key).push(row)
  }
  const sum = (list) => list.reduce((n, r) => n + (r.traffic ?? 0), 0)
  return [...map.entries()]
    .map(([key, list]) => {
      const sorted = [...list].sort((a, b) => (a.position ?? Infinity) - (b.position ?? Infinity))
      const positions = sorted.map((r) => r.position).filter((p) => p !== null)
      return {
        key,
        rows: sorted,
        traffic: sum(list),
        best: positions.length ? Math.min(...positions) : null,
        quickWins: sorted.filter((r) => positionBand(r.position) === "b3").length,
        intent: by === "intent" ? (list[0].intent ?? null) : null,
      }
    })
    .sort((a, b) => b.traffic - a.traffic || b.rows.length - a.rows.length)
}

function GroupRow({ group, by, open, onToggle }) {
  const isPage = by === "page"
  const title = isPage ? (group.key === "/" ? "Home page  /" : group.key || "Unknown page") : (group.intent?.short ?? "Unknown intent")
  const sub = isPage
    ? (group.quickWins ? `${group.quickWins} quick win${group.quickWins > 1 ? "s" : ""} on page 2` : group.best !== null ? `Best position #${group.best}` : "")
    : (group.intent?.groupHint ?? "")
  const Icon = isPage ? FileText : (INTENT_ICON[group.intent?.value] ?? FileText)
  const tile = isPage
    ? (BAND_STYLE[positionBand(group.best)]?.tile ?? "bg-track text-text-soft")
    : { informational: "bg-blue-surface text-blue-ink", navigational: "bg-violet-surface text-accent-violet", commercial: "bg-fair-surface text-fair-ink", transactional: "bg-good-surface-strong text-good-ink-strong" }[group.intent?.value] ?? "bg-track text-text-soft"
  const count = `${group.rows.length} ${group.rows.length === 1 ? "keyword" : "keywords"}`
  return (
    <TableRow className={cn("cursor-pointer border-line hover:bg-group-open", open ? "bg-group-open" : "bg-card")} onClick={(e) => { if (!fromInteractive(e)) onToggle() }} data-testid="ok-group">
      <TableCell className="max-w-0 py-3">
        <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full min-w-0 items-center gap-2.5 rounded-lg text-left focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40">
          <ChevronRight className={cn("size-3.5 flex-none transition-transform duration-200 motion-reduce:transition-none", open && "rotate-90")} strokeWidth={2.6} aria-hidden />
          <span className={cn("flex size-[30px] flex-none items-center justify-center rounded-lg", tile)} aria-hidden><Icon className="size-[15px]" /></span>
          <span className="flex min-w-0 flex-col gap-px">
            <strong className="truncate text-[14px] font-extrabold" title={title}>{title}</strong>
            {sub ? <span className="truncate text-[11px] font-normal text-text-faint">{sub}</span> : null}
          </span>
          <span className="sr-only">, {count}</span>
        </button>
      </TableCell>
      <TableCell className="text-[12px] text-text-soft">{group.best !== null ? <>best <strong className="text-foreground">#{group.best}</strong></> : null}</TableCell>
      <TableCell />
      <TableCell className="text-[14px] font-extrabold tabular-nums" title={formatExact(group.traffic)}>{formatCompact(group.traffic)}</TableCell>
      <TableCell />
      <TableCell />
      <TableCell />
      <TableCell className="text-[12px] font-extrabold text-indigo" aria-hidden>{count}</TableCell>
    </TableRow>
  )
}

/** "+ Track ranking" adds the keyword to Keyword ranking (a paid rank check starts); "✓ Tracked" once it is tracked. */
function TrackButton({ row, track }) {
  if (!track) return null
  const tracked = track.isTracked(row.keyword)
  const pending = track.isPending(row.keyword)
  if (tracked) {
    return (
      <span className="inline-flex h-[30px] items-center gap-1 rounded-lg border border-good-border-strong bg-good-surface-strong px-2.5 text-[11px] font-extrabold text-good-ink-strong" data-testid="ok-tracked">
        <Check className="size-3" strokeWidth={3} aria-hidden /> Tracked
      </span>
    )
  }
  return (
    <button
      type="button"
      onClick={() => track.onTrack(row.keyword)}
      disabled={pending || !track.ready}
      aria-label={`Track ranking for ${row.keyword}`}
      className="inline-flex h-[30px] items-center gap-1 rounded-lg border border-line bg-card px-2.5 text-[11px] font-extrabold text-ink transition-colors hover:border-line-hover hover:bg-nav-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40 disabled:opacity-60"
      data-testid="ok-track"
    >
      {pending ? <Loader2 className="size-3 animate-spin" aria-hidden /> : <Plus className="size-3" strokeWidth={3} aria-hidden />}
      {pending ? "Adding…" : "Track ranking"}
    </button>
  )
}

function KeywordRow({ row, isOpen, onToggle, panelId, indented, showUrl, track }) {
  return (
    <>
      <TableRow onClick={(e) => { if (!fromInteractive(e)) onToggle() }} className={cn("cursor-pointer border-line-row", isOpen && "bg-nav-hover hover:bg-nav-hover")} data-testid="ok-row">
        <TableCell className={cn("max-w-0 py-2.5", indented ? "pl-8 first:pl-8" : "")}>
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              aria-expanded={isOpen}
              aria-controls={panelId}
              aria-label={`Details for ${row.keyword}`}
              onClick={onToggle}
              className="grid size-6 flex-none place-items-center rounded-md text-text-faint transition-colors hover:bg-track hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40"
            >
              <ChevronRight className={cn("size-3.5 transition-transform motion-reduce:transition-none", isOpen && "rotate-90")} strokeWidth={2.6} aria-hidden />
            </button>
            <div className="flex min-w-0 flex-col gap-px">
              <div className="flex min-w-0 items-center gap-1.5"><KeywordLink row={row} /><ResultTypeTag row={row} /></div>
              {showUrl ? <UrlCell row={row} /> : null}
            </div>
          </div>
        </TableCell>
        <TableCell className="py-2.5"><PositionCell row={row} /></TableCell>
        <TableCell className="py-2.5"><ChangeText change={row.change} /></TableCell>
        <TableCell className="py-2.5"><TrafficCell row={row} /></TableCell>
        <TableCell className="py-2.5"><VolumeCell row={row} /></TableCell>
        <TableCell className="py-2.5"><KdCell row={row} /></TableCell>
        <TableCell className="py-2.5"><IntentBadge intent={row.intent} /></TableCell>
        <TableCell className="py-2.5"><TrackButton row={row} track={track} /></TableCell>
      </TableRow>
      {isOpen ? (
        <TableRow className="border-line-row bg-zebra hover:bg-zebra" data-testid="ok-expanded-row">
          <TableCell colSpan={COLUMN_COUNT} className="whitespace-normal border-l-2 border-l-indigo p-0 first:pl-0 last:pr-0">
            <PinnedToViewport><ExpandedKeywordDetails row={row} id={panelId} /></PinnedToViewport>
          </TableCell>
        </TableRow>
      ) : null}
    </>
  )
}

/**
 * The results section: the table (grouped or flat), its footer ("Showing x–y of N keywords · in K groups" and the position colour key)
 * and the pagination. While a new page loads the previous rows stay, dimmed.
 */
export default function KeywordsTable({ page, state, update, activeCount, onClearAll, viewKey, track, collect = null }) {
  const baseId = `ok-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`
  const [open, setOpen] = useState(null)
  // The open row belongs to the view it was opened in (page, sort, filters): when that changes it closes.
  if (open && open.viewKey !== viewKey) setOpen(null)
  const openId = open && open.viewKey === viewKey ? open.id : null
  const toggle = (row) => setOpen(openId === row.id ? null : { id: row.id, viewKey })
  // Collapsed groups (all open by default: a page holds at most 25 rows).
  const [collapsed, setCollapsed] = useState(() => new Set())
  const toggleGroup = (key) => setCollapsed((prev) => { const next = new Set(prev); if (next.has(key)) next.delete(key); else next.add(key); return next })

  const { rows, total } = page
  const by = state.group ?? "page"
  const groups = useMemo(() => (page.status === "success" || page.stale ? groupRows(rows, by) : null), [rows, by, page.status, page.stale])
  const first = (state.page - 1) * state.pageSize + 1
  const showing = total === null ? null : total === 0 ? "No keywords" : `Showing ${formatExact(first)}–${formatExact(first + rows.length - 1)} of ${formatExact(total)} keywords`
  const groupNote = groups && rows.length ? ` in ${groups.length} ${groups.length === 1 ? "group" : "groups"}` : ""

  let body
  if (page.status === "loading") {
    body = <SkeletonRows />
  } else if (page.status === "error") {
    body = null
  } else {
    let i = 0
    const renderRow = (row, indented, showUrl) => {
      const idx = i++
      return <KeywordRow key={row.id} row={row} isOpen={openId === row.id} onToggle={() => toggle(row)} panelId={`${baseId}-${idx}`} indented={indented} showUrl={showUrl} track={track} />
    }
    body = groups
      ? groups.map((g) => {
          const isOpen = !collapsed.has(g.key)
          return (
            <Fragment key={`g-${g.key}`}>
              <GroupRow group={g} by={by} open={isOpen} onToggle={() => toggleGroup(g.key)} />
              {isOpen ? g.rows.map((row) => renderRow(row, true, by !== "page")) : null}
            </Fragment>
          )
        })
      : rows.map((row) => renderRow(row, false, true))
  }

  const noRows = page.status === "success" && rows.length === 0
  const filtered = activeCount > 0

  return (
    <section className="overflow-hidden rounded-section border border-line bg-card" aria-label="Keywords" data-testid="ok-results">
      {page.status === "error" && page.error?.code === "NOT_SCANNED" ? (
        // Nothing saved yet: "Retry" would only read the (empty) store again. This starts the collection itself (same as the bar's Refresh).
        <div className="flex flex-col items-center justify-center gap-3 p-7 text-center text-[14px] text-text-soft" data-testid="ok-not-collected">
          <p className="m-0">
            {collect?.collecting ? "Collecting your keywords. This page updates when it is done." : "Your keywords have not been collected yet."}
          </p>
          {collect ? (
            <Button type="button" size="sm" onClick={collect.onCollect} disabled={collect.collecting || collect.pending}>
              {collect.collecting || collect.pending ? "Collecting…" : "Collect keywords"}
            </Button>
          ) : null}
          {collect?.note ? <p className={cn("m-0 text-[12px]", collect.note.tone === "bad" ? "text-poor-ink" : "text-text-faint")} role="status">{collect.note.text}</p> : null}
        </div>
      ) : page.status === "error" ? (
        <div className="p-5"><SectionError message={page.error?.message} code={page.error?.code} onRetry={page.refetch} /></div>
      ) : noRows ? (
        <div className="flex flex-col items-center justify-center gap-3 p-7 text-center text-[14px] text-text-soft" data-testid="ok-empty">
          {filtered ? (
            <>
              <p className="m-0">No keywords match these filters.</p>
              <Button type="button" variant="outline" size="sm" onClick={onClearAll}>Clear filters</Button>
            </>
          ) : (
            <p className="m-0">This domain doesn&apos;t rank for any keywords yet.</p>
          )}
        </div>
      ) : (
        <div className={cn("transition-opacity", page.stale && "opacity-60")} aria-busy={page.status === "loading" || (page.stale && page.isFetching)}>
          <Table data-testid="ok-table" className="min-w-[940px] table-fixed">
            <colgroup>
              <col />
              {COLUMNS.map((c) => <col key={c.key} style={{ width: c.width + 18 }} />)}
            </colgroup>
            <TableHeader>
              <TableRow>
                <TableHead aria-sort={ariaSortOf("keyword", state)}>
                  <SortHead label={FIRST_COL[by]} sortKey="keyword" state={state} update={update} />
                </TableHead>
                {COLUMNS.map((c) => (
                  <TableHead key={c.key} aria-sort={ariaSortOf(c.sort, state)}>
                    {c.sort ? <SortHead label={c.label} sortKey={c.sort} state={state} update={update} /> : c.label || <span className="sr-only">{c.srLabel}</span>}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>{body}</TableBody>
          </Table>
        </div>
      )}

      <div className="flex flex-wrap justify-between gap-2.5 border-t border-line px-[18px] py-3 text-[12px] text-text-faint">
        <span className="flex items-center gap-2 tabular-nums" role="status" data-testid="ok-showing">
          {page.stale && page.isFetching ? <Loader2 className="size-3.5 animate-spin" aria-label="Updating results" /> : null}
          {showing}{showing && total ? groupNote : ""}
        </span>
        <span>
          Position colours: <strong className="text-good-ink-strong">#1–3</strong> · <strong className="text-blue-ink">#4–10</strong> · <strong className="text-fair-ink">#11–20</strong> · <strong className="text-poor-ink">#21+</strong>
        </span>
      </div>

      {page.status === "success" && total ? (
        <Pagination page={state.page} pageSize={state.pageSize} total={total} loading={page.stale && page.isFetching} onPage={(p) => update({ page: p })} />
      ) : null}
    </section>
  )
}
