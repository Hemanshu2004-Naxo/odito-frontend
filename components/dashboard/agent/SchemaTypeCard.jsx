"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Check, Copy, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { pathOf } from "@/components/dashboard/issues/onPageModel"
import { useSchemaTypeActions, useSchemaTypeCheck } from "@/hooks/useSchemaTypeCheck"
import { cn } from "@/lib/utils"
import { ErrorNote, LoadingRows, Notice } from "./parts"
import {
  SETTINGS_HREF, approvalsFor, cardPhase, confidenceLabel, fixablePages, progressText, readyPages, reportOf, rowStatus, typesText,
} from "./schemaTypeModel"

/**
 * "Schema type doesn't match page", all affected pages in one card under the agent's answer:
 * table -> "Shall I generate…?" -> before/after with an edit -> "Apply to your website?" -> Fixed / Skipped / Failed + Undo.
 * The server decides what each page is and what may be applied; every apply sends the exact versions shown here, and the
 * server records that approval before it writes.
 */
const TONE = {
  ok: "bg-good-surface text-good-ink", info: "bg-indigo-surface text-indigo", warn: "bg-fair-surface text-fair-ink", bad: "bg-poor-surface text-poor-ink", muted: "bg-muted text-text-soft",
}
const pagesWord = (n) => `${n} ${n === 1 ? "page" : "pages"}`

function Status({ page }) {
  const s = rowStatus(page)
  return <span className={cn("inline-block whitespace-nowrap rounded-full px-2 py-1 text-[12px] font-bold leading-none", TONE[s.tone])}>{s.label}</span>
}

function CopyJson({ text, path }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => { try { await navigator.clipboard.writeText(text); setCopied(true) } catch { setCopied(false) } }
  return (
    <details className="mt-1.5">
      <summary className="cursor-pointer text-[13px] font-bold text-indigo">Show JSON-LD to copy</summary>
      <Button variant="outline" size="sm" className="my-2" onClick={copy}>{copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}{copied ? "Copied" : "Copy JSON-LD"}</Button>
      <pre tabIndex={0} aria-label={`JSON-LD for ${path}`} className="m-0 max-h-[280px] overflow-auto rounded-[10px] border border-line bg-surface-subtle px-3 py-2 font-mono text-[12px] leading-[1.5]">{text}</pre>
    </details>
  )
}

const TH = "px-3 py-2 text-left text-[12px] font-bold text-text-soft"
const TD = "px-3 py-3 align-top text-[13px] leading-[1.45]"

function CheckTable({ view, choosing, picked, onPick }) {
  const canPick = new Set(fixablePages(view).map((p) => p.url))
  return (
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Pages and their schema type">
      <table className="w-full min-w-[760px] border-collapse">
        <thead><tr className="border-b border-line">
          {choosing && <th className={TH}><span className="sr-only">Choose</span></th>}
          <th className={TH}>Page</th><th className={TH}>What it is</th><th className={TH}>Current schema</th><th className={TH}>Recommended</th><th className={TH}>Reason</th><th className={TH}>Confidence</th>
        </tr></thead>
        <tbody>
          {view.pages.filter((p) => !p.blocked).map((p) => {
            const c = p.check
            return (
              <tr key={p.url} className="border-b border-line-row last:border-0">
                {choosing && <td className={TD}><Checkbox checked={canPick.has(p.url) && picked.has(p.url)} disabled={!canPick.has(p.url)} onCheckedChange={() => onPick(p.url)} aria-label={canPick.has(p.url) ? `Choose ${pathOf(p.url)}` : `${pathOf(p.url)} cannot be chosen: ${rowStatus(p).label}`} /></td>}
                <td className={TD}>
                  <a href={p.url} target="_blank" rel="noopener noreferrer" className="mb-1.5 block break-words font-bold text-indigo hover:text-indigo-hover">{pathOf(p.url)}</a>
                  <Status page={p} />
                </td>
                <td className={TD}>{c?.label || "–"}</td>
                <td className={TD}>{c ? typesText(c.currentTypes) : "–"}{c?.source && <span className="block text-[12px] text-text-soft">from {c.source}</span>}</td>
                <td className={cn(TD, "font-bold")}>{c ? (c.verdict === "correct" ? "No change" : typesText(c.recommended)) : "–"}</td>
                <td className={cn(TD, "max-w-[260px]")}>
                  {c?.reason || p.error?.message || "–"}
                  {c?.note && c.note !== c.reason && <span className="mt-1 block text-text-soft">{c.note.replace(c.reason, "").trim()}</span>}
                  {p.jsonLd && <CopyJson text={p.jsonLd} path={pathOf(p.url)} />}
                </td>
                <td className={TD}>{confidenceLabel(c?.confidence)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function Json({ label, node, empty }) {
  return (
    <figure className="m-0 min-w-0">
      <figcaption className="mb-1 text-[12px] font-bold text-text-soft">{label}</figcaption>
      <pre tabIndex={0} aria-label={label} className="m-0 max-h-[260px] overflow-auto rounded-[10px] border border-line bg-surface-subtle px-3 py-2 font-mono text-[12px] leading-[1.5]">{node ? JSON.stringify(node, null, 2) : empty}</pre>
    </figure>
  )
}

function PreviewPage({ page, types, picked, onPick, onType, busy }) {
  const path = pathOf(page.url)
  const current = page.chosenType || page.check?.recommended?.[0]
  return (
    <li className="rounded-[14px] border border-line p-3.5" data-testid="schema-preview">
      <div className="flex flex-wrap items-center gap-3">
        <Checkbox checked={picked} onCheckedChange={onPick} disabled={busy} aria-label={`Apply ${path}`} />
        <span className="min-w-[160px] flex-1 break-words text-[14px] font-bold">{path}</span>
        <label className="flex items-center gap-2 text-[13px] text-text-soft">Page type
          <select value={current} disabled={busy} onChange={(e) => onType(e.target.value)} className="h-9 rounded-[9px] border border-line bg-card px-2 text-[13px] font-bold text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40">
            {types.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </label>
      </div>
      {page.outcome === "changed" && <p role="alert" className="mb-0 mt-2 text-[13px] font-bold text-fair-ink">This page changed after your last approval, so nothing was applied. Please check the new version.</p>}
      <div className="mt-3 flex flex-col gap-3">
        {page.plan.nodes.map((n) => (
          <div key={n.nodeId} className="grid gap-3 sm:grid-cols-2">
            <Json label={`Before: ${typesText([].concat(n.before?.["@type"] || []))}`} node={n.before} empty="–" />
            <Json label={n.after ? `After: ${typesText([].concat(n.after["@type"] || []))}` : "After: removed"} node={n.after} empty={`This item is removed from the page.${page.plan.nodes.some((x) => x.after) ? "" : ` The page keeps its ${current} item.`}`} />
          </div>
        ))}
      </div>
    </li>
  )
}

function ReportGroup({ title, tone, rows, onUndo, undoing }) {
  if (!rows.length) return null
  return (
    <section>
      <h4 className="m-0 mb-1 text-[14px] font-extrabold"><span className={cn("mr-2 inline-block rounded-full px-2 py-1 text-[12px] leading-none", TONE[tone])}>{rows.length}</span>{title}</h4>
      <ul className="m-0 list-none p-0">
        {rows.map(({ page, reason }) => (
          <li key={page.url} className="flex flex-wrap items-center gap-3 border-t border-line-row py-2.5">
            <span className="min-w-[200px] flex-1 text-[13px]"><strong className="block break-words">{pathOf(page.url)}</strong><span className="text-text-soft">{reason}</span></span>
            {page.plan?.canUndo && <Button variant="outline" size="sm" disabled={!!undoing} onClick={() => onUndo(page)} aria-label={`Undo ${pathOf(page.url)}`}>{undoing === page.taskId ? "Undoing…" : "Undo"}</Button>}
          </li>
        ))}
      </ul>
    </section>
  )
}

const toggle = (set, url) => { const next = new Set(set); if (next.has(url)) next.delete(url); else next.add(url); return next }

export default function SchemaTypeCard({ projectId, checkId }) {
  const q = useSchemaTypeCheck(projectId, checkId)
  const act = useSchemaTypeActions(projectId, checkId)
  const [choosing, setChoosing] = useState(false)
  const [picked, setPicked] = useState(() => new Set())
  const [dropped, setDropped] = useState(() => new Set()) // previews the owner unticked
  const [paused, setPaused] = useState(false) // "Not now" / "Cancel"
  const view = q.data
  const phase = cardPhase(view)
  const { issuesChanged } = act
  useEffect(() => { setPaused(false); setChoosing(false); if (phase === "report") issuesChanged() }, [phase]) // eslint-disable-line react-hooks/exhaustive-deps

  if (q.isLoading) return <LoadingRows label="Loading the page check" rows={3} />
  if (!view) return <ErrorNote message={q.error?.message || "Could not load the page check."} onRetry={() => q.refetch()} />

  const fixable = fixablePages(view)
  const ready = readyPages(view)
  const selected = ready.filter((p) => !dropped.has(p.url))
  const error = act.preview.error || act.apply.error || act.undo.error || act.retry.error
  const busy = act.preview.isPending || act.apply.isPending || view.job.running
  const generate = (urls) => act.preview.mutate(urls ? { urls } : {})
  const review = view.pages.filter((p) => p.check?.verdict === "needs_review").length
  const report = reportOf(view)
  const allBlocked = view.pages.every((p) => p.blocked)

  return (
    <section aria-label="Schema type check" data-testid="schema-type-card" className="flex min-w-0 flex-col gap-4 rounded-[18px] border border-line bg-card p-4">
      <div>
        <h3 className="m-0 text-[16px] font-extrabold">Schema type doesn&apos;t match page</h3>
        <p className="m-0 mt-1 text-[13px] text-text-soft">An Article type describes a page as an article. The correct type helps search engines understand it.</p>
      </div>

      {!view.site.ready && phase !== "check" && (
        <Notice tone="fair" title={view.site.title}
          action={<>
            {view.site.action && view.site.action !== "retry" && <Button asChild size="sm"><Link href={SETTINGS_HREF}>{view.site.title}</Link></Button>}
            <Button variant="outline" size="sm" disabled={act.refreshSite.isPending} onClick={() => act.refreshSite.mutate()}>{act.refreshSite.isPending ? "Checking…" : "Check again"}</Button>
          </>}>
          {view.site.message}
        </Notice>
      )}

      {view.problem && !view.job.running && (
        <Notice tone="fair" title={allBlocked ? "Page types could not be checked" : `${pagesWord(view.problem.pages)} could not be checked`}
          action={<Button size="sm" disabled={act.retry.isPending} onClick={() => act.retry.mutate()}>{act.retry.isPending ? "Checking…" : "Try again"}</Button>}>
          {view.problem.message}
        </Notice>
      )}

      <p role="status" className={cn("m-0 flex items-center gap-2 text-[14px] font-bold", !view.job.running && "sr-only")}>
        {view.job.running && <><Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />{progressText(view)}</>}
      </p>

      {phase === "report"
        ? (
          <div className="flex flex-col gap-4" data-testid="schema-report">
            <ReportGroup title="Fixed" tone="ok" rows={report.fixed} undoing={act.undo.isPending ? act.undo.variables?.taskId : null} onUndo={(p) => act.undo.mutate({ taskId: p.taskId })} />
            <ReportGroup title="Undone" tone="muted" rows={report.undone} />
            <ReportGroup title="Failed" tone="bad" rows={report.failed} undoing={act.undo.isPending ? act.undo.variables?.taskId : null} onUndo={(p) => act.undo.mutate({ taskId: p.taskId })} />
            <ReportGroup title="Skipped" tone="warn" rows={report.skipped} />
          </div>
        )
        : !allBlocked && <CheckTable view={view} choosing={choosing && phase === "table"} picked={picked} onPick={(u) => setPicked((s) => toggle(s, u))} />}

      {["table", "report"].includes(phase) && view.site.ready && fixable.length > 0 && (paused
        ? <p className="m-0 flex flex-wrap items-center gap-3 text-[14px]">Nothing was changed. <Button variant="outline" size="sm" onClick={() => setPaused(false)}>Show the choices again</Button></p>
        : (
          <div className="flex flex-col gap-3">
            <p className="m-0 text-[15px] font-bold">Shall I generate the correct schema for {fixable.length === 1 ? "this page" : `these ${pagesWord(fixable.length)}`}?</p>
            <div className="flex flex-wrap gap-2">
              {choosing
                ? <>
                  <Button disabled={busy || !fixable.some((p) => picked.has(p.url))} onClick={() => generate(fixable.filter((p) => picked.has(p.url)).map((p) => p.url))}>Generate {pagesWord(fixable.filter((p) => picked.has(p.url)).length)}</Button>
                  <Button variant="outline" onClick={() => setChoosing(false)}>Back</Button>
                </>
                : <>
                  <Button disabled={busy} onClick={() => generate(null)}>Generate all</Button>
                  {fixable.length > 1 && phase === "table" && <Button variant="outline" disabled={busy} onClick={() => setChoosing(true)}>Choose pages</Button>}
                  <Button variant="ghost" disabled={busy} onClick={() => setPaused(true)}>Not now</Button>
                </>}
            </div>
            {review > 0 && <p className="m-0 text-[13px] text-text-soft">{pagesWord(review)} marked &quot;Needs review&quot; {review === 1 ? "is" : "are"} not included.</p>}
          </div>
        ))}
      {phase === "table" && !allBlocked && !fixable.length && view.pages.every((p) => ["checked", "failed"].includes(p.state)) && <p className="m-0 text-[14px]">There is nothing Odito can change here right now. The reason is in each row.</p>}

      {(phase === "review" || (phase === "preview" && ready.length > 0)) && (
        <div className="flex flex-col gap-3 border-t border-line pt-4">
          <h4 className="m-0 text-[15px] font-extrabold">Before and after</h4>
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {ready.map((p) => (
              <PreviewPage key={p.url} page={p} types={view.editableTypes} busy={busy} picked={!dropped.has(p.url)} onPick={() => setDropped((s) => toggle(s, p.url))}
                onType={(t) => act.preview.mutate({ urls: [p.url], types: { [p.url]: t } })} />
            ))}
          </ul>
          {paused
            ? <p className="m-0 flex flex-wrap items-center gap-3 text-[14px]">Nothing was applied. <Button variant="outline" size="sm" onClick={() => setPaused(false)}>Show the choices again</Button></p>
            : <>
              <p className="m-0 text-[15px] font-bold">Apply to your website?</p>
              <div className="flex flex-wrap gap-2">
                <Button disabled={busy || !view.site.ready} onClick={() => act.apply.mutate(approvalsFor(ready))}>Apply all ({ready.length})</Button>
                <Button variant="outline" disabled={busy || !view.site.ready || !selected.length || selected.length === ready.length} onClick={() => act.apply.mutate(approvalsFor(selected))}>Apply selected ({selected.length})</Button>
                <Button variant="ghost" disabled={busy} onClick={() => setPaused(true)}>Cancel</Button>
              </div>
              <p className="m-0 text-[13px] text-text-soft">Other schema on these pages stays as it is. You can undo each page.</p>
            </>}
        </div>
      )}
      {view.pages.some((p) => p.fixError) && phase !== "report" && !view.job.running && (
        <ul className="m-0 list-none p-0 text-[13px] text-poor-ink" role="alert">{view.pages.filter((p) => p.fixError).map((p) => <li key={p.url}><strong>{pathOf(p.url)}</strong>: {p.fixError.message}</li>)}</ul>
      )}
      {error && <p role="alert" className="m-0 text-[13px] font-bold text-poor-ink">{error.message}</p>}
    </section>
  )
}
