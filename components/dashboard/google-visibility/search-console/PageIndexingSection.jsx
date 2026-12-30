"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { ArrowLeft, Check, ChevronRight, Download, ExternalLink, FileSearch, Loader2, RefreshCw, Search, Sparkles, Undo2, Upload } from "lucide-react"
import OverviewCard, { Note } from "@/components/dashboard/domain-overview/OverviewCard"
import Sparkline from "@/components/dashboard/organic-keywords/Sparkline"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import apiService from "@/lib/apiService"
import { formatRelativeTime } from "@/lib/formatRelativeTime"
import { TOTALS_NOTE, indexingAskHref, progressMessage, sourceLabel } from "@/lib/pageIndexing"
import { cn } from "@/lib/utils"
import {
  useImportIndexingExport, useMarkIndexingFixed, usePageIndexingProgress, usePageIndexingSummary, usePageIndexingUrls,
  useRecheckIndexingUrl, useStartIndexingScan,
} from "@/hooks/usePageIndexing"

const PAGE_SIZE = 25
const count = (v) => Number(v || 0).toLocaleString("en-US")
const when = (iso) => (iso ? formatRelativeTime(iso) : "—")
const plural = (n, word) => `${count(n)} ${word}${n === 1 ? "" : "s"}`

/** Google's "Why pages aren't indexed" table, from single URL inspections. Clicking a reason shows its pages in the same card. */
export default function PageIndexingSection({ projectId }) {
  const [open, setOpen] = useState(null) // the reason whose pages are shown
  const [notice, setNotice] = useState(null)
  const fileInput = useRef(null)

  const progressQuery = usePageIndexingProgress(projectId)
  const summaryQuery = usePageIndexingSummary(projectId)
  const startScan = useStartIndexingScan(projectId)
  const importFile = useImportIndexingExport(projectId)
  const progress = progressQuery.data?.data
  const summary = summaryQuery.data?.data
  const failed = (error) => setNotice({ bad: true, text: error?.message || "Something went wrong. Please try again." })

  const start = () => { setNotice(null); startScan.mutate(undefined, { onError: failed }) }
  const upload = (event) => {
    const file = event.target.files?.[0]
    event.target.value = "" // so the same file can be chosen again
    if (!file) return
    setNotice(null)
    importFile.mutate(file, {
      onError: failed,
      onSuccess: ({ data }) => setNotice({ text: `${plural(data.added, "page")} added${data.issue ? ` from "${data.issue}"` : ""}. They are checked first.${data.skipped ? ` ${plural(data.skipped, "page")} skipped: not in this property.` : ""}` }),
    })
  }
  const download = () => {
    setNotice(null)
    apiService.downloadPageIndexingCsv(projectId, open ? { reason: open.reason, ...(open.coverage != null ? { coverage: open.coverage } : {}) } : {}).catch(failed)
  }

  const message = progressMessage(progress)
  const working = !!progress?.open && ["collecting", "running"].includes(progress.status)
  const reasons = summary?.reasons ?? []
  const percent = progress?.total ? Math.round((progress.done / progress.total) * 100) : 0

  return (
    <OverviewCard
      testId="page-indexing"
      titleId="page-indexing-title"
      title="Why pages aren’t indexed"
      description={summary?.lastUpdated ? `Last updated ${when(summary.lastUpdated)} · ${count(summary.notIndexed)} not indexed, ${count(summary.indexed)} indexed` : "Pages that aren’t indexed can’t be served on Google"}
      action={(
        <div className="flex flex-wrap gap-2">
          <input ref={fileInput} type="file" accept=".csv,.zip" className="hidden" onChange={upload} aria-label="Search Console export file" data-testid="pi-file" />
          <Button variant="outline" size="sm" onClick={() => fileInput.current?.click()} disabled={importFile.isPending} title="In Search Console, open a reason and use Export. Upload the CSV or ZIP here.">
            {importFile.isPending ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Upload className="size-3.5" aria-hidden />} Upload export
          </Button>
          <Button variant="outline" size="sm" onClick={download} disabled={!reasons.length}>
            <Download className="size-3.5" aria-hidden /> Download CSV
          </Button>
          <Button size="sm" onClick={start} disabled={startScan.isPending || working || progress?.status === "waiting_quota" || !progress}>
            {startScan.isPending || working ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <RefreshCw className="size-3.5" aria-hidden />}
            {working ? "Scanning" : progress?.open ? "Continue scan" : summary?.lastUpdated ? "Scan again" : "Start scan"}
          </Button>
        </div>
      )}
      footer={<Note testId="pi-note">{TOTALS_NOTE}{progress ? ` Checks used today: ${count(progress.quotaUsedToday)} of ${count(progress.quotaLimit)}.` : ""}</Note>}
    >
      <div className="flex flex-col gap-3.5">
        {message ? (
          <div role="status" className={cn("flex flex-col gap-2 rounded-[14px] border p-3 text-[13px]", message.tone === "warn" ? "border-fair-border bg-fair-surface text-fair-ink" : "border-info-border bg-info-surface text-foreground")} data-testid="pi-progress">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>{message.text}</span>
              {message.action === "reconnect" ? <Button asChild variant="outline" size="sm"><Link href="/app/google-visibility">Reconnect Google</Link></Button> : null}
            </div>
            {progress.open && progress.status !== "collecting" && progress.total ? (
              <div role="progressbar" aria-label="Pages checked" aria-valuemin={0} aria-valuemax={progress.total} aria-valuenow={progress.done} className="h-1.5 overflow-hidden rounded bg-track">
                <div className="h-full rounded bg-indigo" style={{ width: `${percent}%` }} />
              </div>
            ) : null}
          </div>
        ) : null}
        {notice ? <p role={notice.bad ? "alert" : "status"} className={cn("m-0 text-[13px]", notice.bad ? "font-semibold text-poor-ink" : "text-text-soft")}>{notice.text}</p> : null}
        <SourceProblems sources={progress?.sources} />
        {summary?.failedChecks ? <Note>{`Google could not answer for ${plural(summary.failedChecks, "page")} at the last try. That is not a page issue; the next scan tries again.`}</Note> : null}

        {open ? <ReasonPages key={`${open.reason}|${open.coverage}`} projectId={projectId} reason={open} onBack={() => setOpen(null)} onError={failed} />
          : summaryQuery.isLoading ? <Skeleton className="h-56 w-full" />
            : summaryQuery.isError || progressQuery.isError ? (
              <div className="flex flex-col items-center gap-3 py-10 text-center text-[13px] text-text-soft" role="alert">
                The page indexing results could not be loaded.
                <Button variant="outline" size="sm" onClick={() => { summaryQuery.refetch(); progressQuery.refetch() }}>Try again</Button>
              </div>
            )
              : reasons.length ? <ReasonTable reasons={reasons} onOpen={setOpen} />
                : <Empty checked={!!summary?.lastUpdated} busy={!!progress?.open} />}
      </div>
    </OverviewCard>
  )
}

function SourceProblems({ sources = [] }) {
  const problems = sources.filter((s) => s.message && (s.status === "failed" || s.status === "partial"))
  if (!problems.length) return null
  return (
    <details className="text-[12px] text-text-soft">
      <summary className="cursor-pointer font-bold">Some URL sources could not be read completely</summary>
      <ul className="m-0 mt-1 list-disc pl-5">{problems.map((s) => <li key={s.source} className="break-words">{sourceLabel(s.source)}: {s.message}</li>)}</ul>
    </details>
  )
}

function Empty({ checked, busy }) {
  return (
    <div className="flex flex-col items-center gap-2 py-10 text-center text-text-faint" data-testid="pi-empty">
      <FileSearch className="size-8 opacity-40" aria-hidden />
      <p className="m-0 text-[13px]">{busy ? "Results appear here as Google answers." : checked ? "Every page Odito checked is indexed." : "No pages checked yet. Start a scan to see why pages aren’t indexed."}</p>
      {!busy && !checked ? <p className="m-0 max-w-[520px] text-[12px]">Odito collects your URLs and asks Google about each one, up to 1,900 a day. Large sites take several days.</p> : null}
    </div>
  )
}

function ReasonTable({ reasons, onOpen }) {
  return (
    <Table dense aria-label="Why pages aren’t indexed">
      <TableHeader>
        <TableRow><TableHead>Reason</TableHead><TableHead className="w-[140px]">Trend</TableHead><TableHead className="w-[90px] text-right">Pages</TableHead><TableHead className="w-8"><span className="sr-only">Open</span></TableHead></TableRow>
      </TableHeader>
      <TableBody>
        {reasons.map((r) => (
          <TableRow key={`${r.reason}|${r.coverage ?? ""}`} className="cursor-pointer" onClick={() => onOpen(r)} data-testid="pi-reason">
            <TableCell className="whitespace-normal">
              <button type="button" className="rounded-sm text-left text-[13px] font-bold hover:text-indigo focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40" onClick={(e) => { e.stopPropagation(); onOpen(r) }}>{r.label}</button>
            </TableCell>
            <TableCell className="text-text-soft">
              {r.trend.length > 1
                ? <span title={r.trend.map((t) => `${t.day}: ${t.pages}`).slice(-14).join("\n")}><Sparkline points={r.trend.map((t) => ({ volume: t.pages }))} className="h-6 w-[110px]" /></span>
                : <span className="text-[12px] text-text-faint">Starts tomorrow</span>}
            </TableCell>
            <TableCell className="text-right font-bold tabular-nums">{count(r.pages)}</TableCell>
            <TableCell><ChevronRight className="size-4 text-text-faint" aria-hidden /></TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

function ReasonPages({ projectId, reason, onBack, onError }) {
  const [text, setText] = useState("")
  const [search, setSearch] = useState("")
  const [page, setPage] = useState(1)
  useEffect(() => {
    const timer = setTimeout(() => { setSearch(text.trim()); setPage(1) }, 300)
    return () => clearTimeout(timer)
  }, [text])
  const query = usePageIndexingUrls(projectId, { reason: reason.reason, ...(reason.coverage != null ? { coverage: reason.coverage } : {}), ...(search ? { search } : {}), page, limit: PAGE_SIZE })
  const rows = query.data?.data ?? []
  const pagination = query.data?.pagination
  // Re-checks can move pages to another reason, so the last page can disappear.
  const lastPage = pagination?.pages ?? 1
  useEffect(() => { if (page > lastPage) setPage(lastPage) }, [page, lastPage])

  return (
    <div className="flex flex-col gap-3" data-testid="pi-pages">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft className="size-3.5" aria-hidden /> All reasons</Button>
          <h3 className="m-0 min-w-0 text-[14px] font-extrabold">{reason.label}</h3>
        </div>
        <div className="relative w-full sm:w-[260px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-text-faint" aria-hidden />
          <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Search URLs" aria-label="Search URLs" className="pl-8" />
        </div>
      </div>
      {query.isLoading ? <Skeleton className="h-48 w-full" />
        : query.isError ? <div role="alert" className="py-8 text-center text-[13px] text-text-soft">The pages could not be loaded. <Button variant="outline" size="sm" onClick={() => query.refetch()}>Try again</Button></div>
          : !rows.length ? <p className="m-0 py-8 text-center text-[13px] text-text-faint">{search ? "No URL matches your search." : "No pages have this reason any more."}</p>
            : (
              <Table dense aria-label={`Pages: ${reason.label}`}>
                <TableHeader><TableRow><TableHead>Page</TableHead><TableHead>Last crawl</TableHead><TableHead>Last checked</TableHead><TableHead>Referring pages</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader>
                <TableBody>{rows.map((row) => <PageRow key={row.id} projectId={projectId} row={row} onError={onError} />)}</TableBody>
              </Table>
            )}
      {pagination && pagination.total > PAGE_SIZE ? (
        <div className="flex items-center justify-between gap-2 text-[12px] text-text-soft">
          <span>{count((page - 1) * PAGE_SIZE + 1)}–{count(Math.min(page * PAGE_SIZE, pagination.total))} of {count(pagination.total)}</span>
          <span className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
            <Button variant="outline" size="sm" disabled={!pagination.hasNext} onClick={() => setPage(page + 1)}>Next</Button>
          </span>
        </div>
      ) : null}
    </div>
  )
}

function PageRow({ projectId, row, onError }) {
  const recheck = useRecheckIndexingUrl(projectId)
  const markFixed = useMarkIndexingFixed(projectId)
  const checking = row.recheckPending || recheck.isPending
  return (
    <TableRow data-testid="pi-page">
      <TableCell className="min-w-[240px] max-w-[420px] whitespace-normal">
        <a href={row.url} target="_blank" rel="noopener noreferrer nofollow" className="break-all text-[13px] font-bold hover:text-indigo">{row.url} <ExternalLink className="inline size-3 opacity-60" aria-label="(opens in a new tab)" /></a>
        {row.fixState === "waiting" ? <div className="text-[12px] font-bold text-fair-ink">Waiting for Google to recrawl</div> : null}
        {row.fixState === "recrawled" ? <div className="text-[12px] font-bold text-poor-ink">Google crawled it after your fix and still reports this</div> : null}
        {row.lastError ? <div className="text-[12px] text-text-faint">Last check failed ({row.lastError.code}); this is the answer from before.</div> : null}
      </TableCell>
      <TableCell className="text-text-soft" title={row.lastCrawlTime || undefined}>{row.lastCrawlTime ? when(row.lastCrawlTime) : "Never"}</TableCell>
      <TableCell className="text-text-soft" title={row.lastInspectedAt || undefined}>{when(row.lastInspectedAt)}</TableCell>
      <TableCell className="max-w-[240px] whitespace-normal text-text-soft">
        {row.referringUrls.length ? (
          <details><summary className="cursor-pointer">{plural(row.referringUrls.length, "page")}</summary>
            <ul className="m-0 mt-1 flex list-none flex-col gap-1 p-0">{row.referringUrls.map((u) => <li key={u} className="break-all text-[12px]">{u}</li>)}</ul>
          </details>
        ) : "None known"}
      </TableCell>
      <TableCell>
        <div className="flex justify-end gap-1.5">
          <Button variant="outline" size="xs" disabled={checking} onClick={() => recheck.mutate(row.id, { onError })}>
            {checking ? <Loader2 className="animate-spin" aria-hidden /> : <RefreshCw aria-hidden />} {checking ? "Checking" : "Re-check"}
          </Button>
          <Button variant="outline" size="xs" disabled={markFixed.isPending} onClick={() => markFixed.mutate({ urlId: row.id, fixed: !row.fixedAt }, { onError })} title={row.fixedAt ? undefined : "Use this after you changed the page. Odito then waits for Google to crawl it again."}>
            {row.fixedAt ? <><Undo2 aria-hidden /> Not fixed</> : <><Check aria-hidden /> I fixed it</>}
          </Button>
          <Button asChild variant="subtle" size="xs"><Link href={indexingAskHref(row)} aria-label={`Fix with AI: ${row.url}`}><Sparkles aria-hidden /> Fix with AI</Link></Button>
        </div>
      </TableCell>
    </TableRow>
  )
}
