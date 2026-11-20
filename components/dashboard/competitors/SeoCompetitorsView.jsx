"use client"

import { Fragment } from "react"
import Link from "next/link"
import { useQueries } from "@tanstack/react-query"
import { Plus } from "lucide-react"
import { cn } from "@/lib/utils"
import myCompetitorsService from "@/services/myCompetitorsService"
import { queryKeys } from "@/lib/query/keys"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Skeleton } from "@/components/ui/skeleton"
import OverviewCard from "../domain-overview/OverviewCard"
import { MISSING, formatCompact, formatExact } from "../domain-overview/format"
import { statusMeta } from "./enrichmentUi"
import { GRID_GROUPS, buildHeadToHead, shortName } from "./sideBySide"

const NAVY = "bg-ink text-white"
// "You" columns are tinted (reference #F3F5FF); every other colour is a reference token.
const YOU_TINT = "bg-[#F3F5FF] dark:bg-indigo-surface"
const TONE_CHIP = {
  success: "bg-good-surface-strong text-good-ink-strong",
  warning: "bg-fair-surface text-fair-ink",
  info: "bg-blue-surface text-blue-ink",
  critical: "bg-poor-surface text-poor-ink",
  muted: "bg-track text-text-soft",
}

const initial = (s) => (s?.trim()?.[0] ?? "?").toUpperCase()
const COL = "px-3.5"
const LABEL_W = 190
const SITE_W = 190

function Avatar({ letter, you }) {
  return <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-[9px] text-[13px] font-extrabold", you ? `${NAVY} !text-mint` : "bg-track text-ink")} aria-hidden>{letter}</span>
}

function VerdictChip({ verdict }) {
  if (verdict === "ahead") return <span className="rounded-full bg-poor-surface px-2 py-[3px] text-[11px] font-extrabold text-poor-ink">↑ Ahead</span>
  if (verdict === "behind") return <span className="rounded-full bg-good-surface-strong px-2 py-[3px] text-[11px] font-extrabold text-good-ink-strong">↓ Behind</span>
  if (verdict === "level") return <span className="rounded-full bg-track px-2 py-[3px] text-[11px] font-extrabold text-text-soft">= Level</span>
  return <span className="rounded-full bg-track px-2 py-[3px] text-[11px] font-extrabold text-text-soft">Not compared yet</span>
}

/** "Side by side": one column per site (you first, tinted), one row per metric, the row's best in green with a BEST tag. */
export function SideBySide({ grid, ownStatus, projectInitial, projectDomain, marketLabel, onRemove }) {
  const { sites, rows, rowCount } = grid
  return (
    <OverviewCard
      title="Side by side"
      description="Each row compares one number across every site. Longest bar wins."
      action={marketLabel ? <span className="text-[12px] text-text-faint" data-testid="sb-market">{marketLabel}</span> : null}
      testId="sb-card"
    >
      <div className="-mx-5 overflow-x-auto">
        {/* Fixed layout + a colgroup: table cells ignore min-width, so without this the label column gets squeezed and clipped. */}
        <table className="w-full table-fixed border-collapse text-[13px]" style={{ minWidth: LABEL_W + SITE_W * sites.length }} data-testid="sb-table">
          <colgroup>
            <col style={{ width: LABEL_W }} />
            {sites.map((s) => <col key={s.id} style={{ width: SITE_W }} />)}
          </colgroup>
          <thead>
            <tr className="border-y border-line">
              <th scope="col" className="px-5 pb-3 pt-6 text-left align-bottom text-[11px] font-extrabold uppercase tracking-[0.06em] text-text-faint">Compare</th>
              {sites.map((s) => (
                <th key={s.id} scope="col" className={cn(COL, "py-4 text-left align-top font-normal", s.isYou ? `border-t-4 border-t-ink ${YOU_TINT}` : "border-t-4 border-t-transparent", "border-l border-l-line-row")} data-testid="sb-site" data-site={s.id}>
                  <div className="flex items-center gap-2">
                    <Avatar letter={s.isYou ? projectInitial : initial(s.name)} you={s.isYou} />
                    {s.isYou ? <span className="rounded-full bg-[#E6EAFD] px-2 py-[3px] text-[11px] font-extrabold text-indigo-hover dark:bg-indigo-surface dark:text-indigo">Your site</span> : <VerdictChip verdict={s.result?.verdict} />}
                  </div>
                  <div className="mt-2 text-[14px] font-extrabold leading-[1.3]">{s.name}</div>
                  <div className="truncate text-[11px] text-text-faint" title={s.isYou ? projectDomain : s.domain}>{s.isYou ? projectDomain : s.domain}</div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {GRID_GROUPS.map((g) => (
              <Fragment key={g.key}>
                <tr className="border-b border-line-row bg-surface-subtle">
                  <th scope="rowgroup" colSpan={sites.length + 1} className="px-5 py-2.5 text-left text-[11px] font-extrabold uppercase tracking-[0.06em] text-text-faint">{g.label}</th>
                </tr>
                {rows.filter((r) => g.rows.some((x) => x.key === r.key)).map((r) => (
                  <tr key={r.key} className="border-b border-line-row" data-testid="sb-row" data-metric={r.key}>
                    <th scope="row" className="px-5 py-4 text-left align-top font-normal">
                      <div className="text-[13px] font-extrabold">{r.label}</div>
                      <div className="text-[11px] font-normal text-text-faint">{r.hint}</div>
                    </th>
                    {r.cells.map((cell, i) => {
                      const you = sites[i].isYou
                      const loading = you && ownStatus === "loading"
                      return (
                        <td key={cell.siteId} className={cn(COL, "border-l border-l-line-row py-3 align-top", you && YOU_TINT)} data-testid="sb-cell" data-best={cell.best ? "1" : "0"}>
                          {loading ? <Skeleton className="h-5 w-12" /> : (
                            <>
                              <div className="flex items-center gap-2">
                                <span className={cn("text-[17px] font-extrabold tracking-[-0.02em] tabular-nums", cell.best ? "text-good-ink-strong" : "text-ink")} title={formatExact(cell.value)}>{cell.value === null ? MISSING : formatCompact(cell.value)}</span>
                                {cell.best && !(sites.length === 1) ? <span className="rounded-[6px] bg-good-surface-strong px-1.5 py-0.5 text-[10px] font-extrabold uppercase text-good-ink-strong">Best</span> : null}
                              </div>
                              <div className="mt-1.5 h-2 w-full overflow-hidden rounded-[4px] bg-track" aria-hidden>
                                {cell.value !== null ? <div className={cn("h-full rounded-[4px]", cell.best ? "bg-good" : you ? "bg-ink" : "bg-line-strong")} style={{ width: `${Math.max(cell.value > 0 ? 2 : 1, cell.share)}%` }} /> : null}
                              </div>
                              <div className="mt-1.5 text-[11px] text-text-faint" data-testid="sb-caption">{cell.caption}</div>
                            </>
                          )}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </Fragment>
            ))}
            <tr data-testid="sb-wins-row" className="border-t-2 border-line">
              <th scope="row" className="px-5 py-4 text-left align-top font-normal">
                <div className="text-[13px] font-extrabold">Who wins</div>
                <div className="text-[11px] font-normal text-text-faint">Rows where this site is best</div>
              </th>
              {sites.map((s) => {
                const meta = s.isYou ? null : statusMeta(s.competitor?.enrichment)
                return (
                  <td key={s.id} className={cn(COL, "border-l border-l-line-row py-3.5 align-top", s.isYou && YOU_TINT)} data-testid="sb-wins" data-site={s.id}>
                    <div className="flex gap-[3px]" aria-hidden>
                      {s.winsByRow.map((w, i) => <span key={i} className={cn("h-2 flex-1 rounded-[3px]", w ? "bg-good" : "bg-line")} />)}
                    </div>
                    <p className={cn("mt-2 text-[13px] font-extrabold", s.wins > 0 ? "text-good-ink-strong" : "text-ink")}>
                      Best in {s.wins} of {rowCount}{s.isYou ? "" : ` · beats you on ${s.beatsYou}`}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                      {s.isYou ? (
                        <span className={cn("rounded-full px-[7px] py-0.5 font-bold", ownStatus === "ready" ? TONE_CHIP.success : TONE_CHIP.muted)}>{ownStatus === "ready" ? "Up to date" : ownStatus === "loading" ? "Loading" : "Unavailable"}</span>
                      ) : (
                        <>
                          <span className={cn("rounded-full px-[7px] py-0.5 font-bold", TONE_CHIP[meta.tone] ?? TONE_CHIP.muted)} title={meta.hint} data-testid="sb-status">{meta.label}</span>
                          <button type="button" onClick={() => onRemove(s.competitor)} className="font-bold text-poor-ink hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40" aria-label={`Remove ${s.name}`} data-testid="sb-remove">Remove</button>
                        </>
                      )}
                    </div>
                  </td>
                )
              })}
            </tr>
          </tbody>
        </table>
      </div>
      <p className="mt-3 border-t border-line pt-3 text-[12px] text-text-faint">Domain numbers: DataForSEO Labs and Backlinks estimates. &ldquo;Partial data&rdquo; means some metrics could not be fetched for that site yet.</p>
    </OverviewCard>
  )
}

function PosChip({ position, best, you }) {
  if (position === null) return <span className="inline-flex h-[30px] min-w-10 items-center justify-center rounded-lg bg-zebra px-2 text-[14px] font-extrabold text-muted-pill" aria-label="Not among the keywords you both rank for">–</span>
  return (
    <span className={cn("inline-flex h-[30px] min-w-10 items-center justify-center rounded-lg px-2 text-[14px] font-extrabold tabular-nums", best ? "bg-good text-white" : you ? NAVY : "bg-track text-ink")}>
      #{position}
    </span>
  )
}

/**
 * "Head to head on your keywords": the keywords you share with the competitors (from each one's saved shared-keyword list — one GET each,
 * no provider call), with every site's Google position. The bottom row counts where each site is highest.
 */
export function HeadToHead({ projectId, sites, marketLabel }) {
  const comps = sites.filter((s) => !s.isYou)
  const withLists = comps.filter((s) => s.competitor?.enrichment?.sections?.shared?.status === "ok")
  const queries = useQueries({
    queries: withLists.map((s) => ({
      queryKey: queryKeys.myCompetitors.details(projectId, s.id),
      queryFn: ({ signal }) => myCompetitorsService.get(projectId, s.id, { signal }),
      staleTime: 30_000,
      retry: false,
      refetchOnWindowFocus: false,
    })),
  })
  const loading = queries.some((q) => q.isLoading)
  const lists = withLists.map((s, i) => ({ siteId: s.id, keywords: queries[i]?.data?.data?.competitor?.sharedKeywordList?.keywords ?? [] }))
  const ids = comps.map((s) => s.id)
  const h2h = buildHeadToHead(lists, ids) // at most 10 lists of 100 keywords: cheap enough to build on every render

  return (
    <OverviewCard
      title="Head to head on your keywords"
      description={`Google position for each site on the keywords you share${marketLabel ? ` · ${marketLabel}` : ""}`}
      action={<Link href="/app/keywords" className="text-[13px] font-bold text-indigo hover:text-indigo-hover">Open keyword ranking</Link>}
      testId="h2h-card"
    >
      {loading ? (
        <div className="space-y-2" aria-busy>{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-9 w-full" />)}</div>
      ) : h2h.rows.length === 0 ? (
        <p className="rounded-[12px] border border-dashed border-line-hover px-4 py-6 text-center text-[14px] text-text-soft" data-testid="h2h-empty">
          {withLists.length === 0 ? "Shared keywords appear here once your competitors' SEO data has been fetched." : "None of your competitors ranks for the same keywords as you yet."}
        </p>
      ) : (
        <div className="-mx-5 overflow-x-auto">
          <table className="w-full min-w-[760px] text-[13px]" data-testid="h2h-table">
            <thead>
              <tr className="border-y border-line bg-surface-subtle text-left text-[11px] font-extrabold uppercase tracking-[0.05em] text-text-faint">
                <th scope="col" className="px-5 py-2.5">Keyword</th>
                <th scope="col" className={cn("border-l border-l-line-row px-3.5 py-2.5", "bg-[#E9EDFE] dark:bg-indigo-surface")}>You</th>
                {comps.map((s) => <th key={s.id} scope="col" className="border-l border-l-line-row px-3.5 py-2.5" title={s.name}>{shortName(s.name).toUpperCase()}</th>)}
              </tr>
            </thead>
            <tbody>
              {h2h.rows.map((r) => (
                <tr key={r.keyword} className="border-b border-line-row" data-testid="h2h-row">
                  <th scope="row" className="px-5 py-2.5 text-left text-[13px] font-bold">{r.keyword}</th>
                  {r.cells.map((c) => (
                    <td key={c.siteId} className={cn("border-l border-l-line-row px-3.5 py-2.5", c.siteId === "you" && YOU_TINT)} data-site={c.siteId}>
                      <span className="inline-flex items-center gap-2">
                        <PosChip position={c.position} best={c.best} you={c.siteId === "you"} />
                        {c.siteId === "you" ? (c.best && r.cells.filter((x) => x.position !== null).length > 1 ? <span className="text-[11px] text-text-faint">Highest</span> : null) : c.note ? <span className="text-[11px] text-text-faint">{c.note}</span> : null}
                      </span>
                    </td>
                  ))}
                </tr>
              ))}
              <tr data-testid="h2h-wins" className="border-t-2 border-line">
                <th scope="row" className="px-5 py-3 text-left text-[13px] font-extrabold">Highest of these sites</th>
                {["you", ...comps.map((s) => s.id)].map((id) => (
                  <td key={id} className={cn("border-l border-l-line-row px-3.5 py-3 text-[13px] font-extrabold", id === "you" && YOU_TINT, h2h.wins[id] === Math.max(...Object.values(h2h.wins)) ? "text-good-ink-strong" : "text-ink")}>
                    {h2h.wins[id]} of {h2h.rows.length}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-3 border-t border-line pt-3 text-[12px] text-text-faint">Positions from DataForSEO Labs (organic keywords you and each competitor both rank for). &ldquo;–&rdquo; = not among the keywords you share with that site.</p>
    </OverviewCard>
  )
}

/** "Suggested competitors": sites that rank for the same keywords as you (the discovery list), minus the ones you already added. */
export function Suggested({ rows, status, onAdd, adding, onSeeAll }) {
  if (status === "error" || (status === "success" && rows.length === 0)) return null
  return (
    <section className="flex flex-col gap-3" aria-labelledby="sg-title" data-testid="sg-section">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 id="sg-title" className="m-0 text-[18px]">Suggested competitors</h2>
          <p className="m-0 text-[12px] text-text-faint">Sites that rank for the same keywords as you</p>
        </div>
        <button type="button" onClick={onSeeAll} className="text-[13px] font-bold text-indigo hover:text-indigo-hover" data-testid="yc-find">See all sites</button>
      </div>
      {status === "loading" ? (
        <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(280px, 100%), 1fr))" }}>{[0, 1].map((i) => <Skeleton key={i} className="h-[72px] rounded-[16px]" />)}</div>
      ) : (
        <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(280px, 100%), 1fr))" }}>
          {rows.map((r) => (
            <div key={r.domain} className="flex items-center gap-3 rounded-[16px] border border-line bg-card p-3.5 transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-tile-hover motion-reduce:transition-none motion-reduce:hover:translate-y-0" data-testid="sg-row">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-track text-[14px] font-extrabold" aria-hidden>{initial(r.domain)}</span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[14px] font-extrabold">{r.domain}</div>
                <div className="truncate text-[12px] text-text-soft">
                  {[r.theirTotalTraffic !== null ? `${formatCompact(r.theirTotalTraffic)} traffic a month` : null, r.sharedKeywords !== null ? `${formatExact(r.sharedKeywords)} shared keywords` : null].filter(Boolean).join(" · ")}
                </div>
              </div>
              <Button type="button" size="sm" onClick={() => onAdd(r)} disabled={adding.has(r.domain)} className={cn(NAVY, "hover:bg-ink-hover")} aria-label={`Add ${r.domain}`} data-testid="sg-add">
                <Plus className="size-3.5" aria-hidden />Add
              </Button>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

/** Remove confirmation, shared by the grid's Remove links. */
export function RemoveDialog({ target, onCancel, onConfirm }) {
  return (
    <Dialog open={!!target} onOpenChange={(o) => !o && onCancel()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Remove {target?.name}?</DialogTitle>
          <DialogDescription>It will no longer be compared with you. You can add it again later.</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onCancel}>Keep competitor</Button>
          <Button type="button" variant="destructive" onClick={onConfirm} data-testid="sb-remove-confirm">Remove competitor</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
