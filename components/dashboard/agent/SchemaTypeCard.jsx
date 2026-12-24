"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Check, Copy, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { pathOf } from "@/components/dashboard/issues/onPageModel"
import { useSchemaTypeActions, useSchemaTypeCheck } from "@/hooks/useSchemaTypeCheck"
import { cn } from "@/lib/utils"
import { ErrorNote, LoadingRows, Notice } from "./parts"
import {
  SETTINGS_HREF, approvalsFor, canApply, cardPhase, confidenceLabel, fixablePages, generatedPages, isCopyOnly, isCorrect, isReview, nextStep, progressText, questionPages, reportOf, rowStatus, serviceEdit, serviceForm, typesText,
} from "./schemaTypeModel"

/**
 * "Schema type doesn't match page", all affected pages in one card under the agent's answer:
 * table (Generate per page / all / chosen) -> before/after with Edit, Copy schema and "Apply to website" -> Fixed / Skipped /
 * Failed + Undo. Generating works whatever state the plugin is in; when it cannot apply, the exact next step (connect, update,
 * allow) takes the place of Apply. Pages the plugin cannot write have ready code with steps. The server decides what each page
 * is and what may be applied; every apply sends the exact versions shown here, and the server records that approval before it writes.
 */
const TONE = {
  ok: "bg-good-surface text-good-ink", info: "bg-indigo-surface text-indigo", warn: "bg-fair-surface text-fair-ink", bad: "bg-poor-surface text-poor-ink", muted: "bg-muted text-text-soft",
}
const pagesWord = (n) => `${n} ${n === 1 ? "page" : "pages"}`

function Status({ page }) {
  const s = rowStatus(page)
  return <span className={cn("inline-block whitespace-nowrap rounded-full px-2 py-1 text-[12px] font-bold leading-none", TONE[s.tone])}>{s.label}</span>
}

function CopyButton({ text, label = "Copy schema", path }) {
  const [state, setState] = useState(null) // null | "done" | "failed"
  const copy = async () => { try { await navigator.clipboard.writeText(text); setState("done") } catch { setState("failed") } }
  return (
    <Button variant="outline" size="sm" onClick={copy} aria-label={path ? `${label} for ${path}` : undefined}>
      {state === "done" ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
      <span role="status">{state === "done" ? "Copied" : state === "failed" ? "Copy failed, try again" : label}</span>
    </Button>
  )
}

const Code = ({ path, text }) => <pre tabIndex={0} aria-label={`Schema code for ${path}`} className="m-0 max-h-[280px] overflow-auto rounded-[10px] border border-line bg-surface-subtle px-3 py-2 font-mono text-[12px] leading-[1.5]">{text}</pre>

/** Ready code + the steps to add it by hand: only for pages the plugin cannot write. */
function CopyItem({ page }) {
  const path = pathOf(page.url)
  return (
    <details className="mt-2" data-testid="schema-copy">
      <summary className="cursor-pointer text-[13px] font-bold text-indigo">Code and steps</summary>
      <ol className="mb-2 mt-2 flex list-decimal flex-col gap-1 pl-5 text-[13px] leading-[1.5]">{page.paste.steps.map((x) => <li key={x}>{x}</li>)}</ol>
      <Code path={path} text={page.paste.code} />
    </details>
  )
}

const TH = "px-3 py-2 text-left text-[12px] font-bold text-text-soft"
const TD = "px-3 py-3 align-top text-[13px] leading-[1.45]"

const questionId = (url) => `service-question-${url}`

/** The one thing to do for this page, in the table's last column. */
function RowAction({ page, busy, onGenerate }) {
  const path = pathOf(page.url)
  if (["ready", "changed", "draft"].includes(page.outcome)) return <span className="text-text-soft">Review below</span>
  if (page.fixState) return <span className="text-text-soft">Generating…</span>
  if (page.question) return <a href={`#${questionId(page.url)}`} className="font-bold text-indigo hover:text-indigo-hover">Answer below</a>
  if (isCopyOnly(page)) return <CopyButton text={page.paste.code} path={path} />
  if (["fix", "needs_review"].includes(page.check?.verdict)) return <Button variant="outline" size="sm" disabled={busy} onClick={onGenerate} aria-label={`Generate schema for ${path}`}>Generate</Button>
  return "–"
}

function CheckTable({ view, pages, choosing, picked, onPick, busy, onGenerate }) {
  const canPick = new Set(fixablePages(view).map((p) => p.url))
  return (
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Pages and their schema type">
      <table className="w-full min-w-[760px] border-collapse">
        <thead><tr className="border-b border-line">
          {choosing && <th className={TH}><span className="sr-only">Choose</span></th>}
          <th className={TH}>Page</th><th className={TH}>What it is</th><th className={TH}>Current</th><th className={TH}>Recommended</th><th className={TH}>Confidence</th><th className={TH}>Action</th>
        </tr></thead>
        <tbody>
          {pages.map((p) => {
            const c = p.check
            return (
              <tr key={p.url} className="border-b border-line-row last:border-0">
                {choosing && <td className={TD}><Checkbox checked={canPick.has(p.url) && picked.has(p.url)} disabled={!canPick.has(p.url)} onCheckedChange={() => onPick(p.url)} aria-label={canPick.has(p.url) ? `Choose ${pathOf(p.url)}` : `${pathOf(p.url)} cannot be chosen: ${rowStatus(p).label}`} /></td>}
                <td className={TD}>
                  <a href={p.url} target="_blank" rel="noopener noreferrer" className="mb-1.5 block break-words font-bold text-indigo hover:text-indigo-hover">{pathOf(p.url)}</a>
                  <Status page={p} />
                </td>
                <td className={cn(TD, "max-w-[320px]")}>
                  <span className="font-bold">{c?.label || "–"}</span>
                  <span className="mt-1 block text-text-soft">{c?.reason || p.error?.message}</span>
                  {c?.note && c.note !== c.reason && <span className="mt-1 block text-text-soft">{c.note.replace(c.reason, "").trim()}</span>}
                  {isCopyOnly(p) && <CopyItem page={p} />}
                </td>
                <td className={TD}>{c ? typesText(c.currentTypes) : "–"}{c?.source && <span className="block text-[12px] text-text-soft">from {c.source}</span>}</td>
                <td className={cn(TD, "font-bold")}>{c ? (c.verdict === "correct" ? "No change" : typesText(c.recommended)) : "–"}</td>
                <td className={TD}>{confidenceLabel(c?.confidence)}</td>
                <td className={TD}><RowAction page={p} busy={busy} onGenerate={() => onGenerate(p.url)} /></td>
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

/** The owner's own words for the Service item. Saving makes a new version that needs its own approval. */
function EditService({ page, busy, onSave, onReset, onClose }) {
  const [form, setForm] = useState(() => serviceForm(page.preview.service))
  const id = (f) => `edit-${f}-${page.url}`
  const bind = (f) => ({ id: id(f), value: form[f], onChange: (e) => setForm((s) => ({ ...s, [f]: e.target.value })) })
  const label = "mb-1 block text-[13px] font-bold"
  return (
    <form data-testid="service-edit" className="mt-3 flex flex-col gap-3 rounded-[10px] border border-line bg-surface-subtle p-3" onSubmit={(e) => { e.preventDefault(); onSave(serviceEdit(form)) }}>
      <div><label className={label} htmlFor={id("name")}>Service name</label><Input {...bind("name")} maxLength={90} required /></div>
      <div><label className={label} htmlFor={id("description")}>Description</label><Textarea {...bind("description")} maxLength={1000} required /></div>
      <div><label className={label} htmlFor={id("serviceType")}>Service type (optional)</label><Input {...bind("serviceType")} maxLength={90} /></div>
      <div>
        <label className={label} htmlFor={id("areaServed")}>Areas served (optional)</label>
        <Input {...bind("areaServed")} aria-describedby={`${id("areaServed")}-hint`} />
        <p id={`${id("areaServed")}-hint`} className="m-0 mt-1 text-[12px] text-text-soft">Separate areas with commas. Leave prices, ratings and phone numbers out.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="sm" disabled={busy}>Save and preview</Button>
        <Button type="button" variant="outline" size="sm" onClick={onClose}>Close</Button>
        {page.edited && <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={onReset}>Use the page&apos;s own text</Button>}
      </div>
    </form>
  )
}

/** "Connect plugin", "Update plugin", "Allow fixes" ... in the place of Apply. */
function NextStep({ step, path, busy, onRetry, onGenerate }) {
  if (!step?.label) return null
  if (["retry", "generate"].includes(step.action)) return <Button size="sm" disabled={busy} onClick={step.action === "retry" ? onRetry : onGenerate} aria-label={path ? `${step.label}: ${path}` : undefined}>{step.label}</Button>
  return step.action ? <Button asChild size="sm"><Link href={SETTINGS_HREF} aria-label={path ? `${step.label} to apply ${path}` : undefined}>{step.label}</Link></Button> : null
}

function PreviewPage({ page, view, picked, onPick, onPrepare, onApply, onRefresh, busy }) {
  const [editing, setEditing] = useState(false)
  const path = pathOf(page.url)
  const { preview } = page
  const adds = page.check?.addsService // "WebPage + Service" is one choice; a plain type drops the Service item
  const current = page.chosenType || (adds ? "recommended" : page.check?.recommended?.[0])
  const step = nextStep(view, page)
  const codeOnly = !view.site.ready && !view.site.action // no plugin step can help on this site: the owner adds the code
  return (
    <li className="rounded-[14px] border border-line p-3.5" data-testid="schema-preview">
      <div className="flex flex-wrap items-center gap-3">
        {!step && <Checkbox checked={picked} onCheckedChange={onPick} disabled={busy} aria-label={`Select ${path}`} />}
        <span className="min-w-[160px] flex-1 break-words text-[14px] font-bold">{path}</span>
        <label className="flex items-center gap-2 text-[13px] text-text-soft">Page type
          <select value={current} disabled={busy} onChange={(e) => onPrepare({ types: { [page.url]: e.target.value } })} className="h-9 rounded-[9px] border border-line bg-card px-2 text-[13px] font-bold text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40">
            {adds && <option value="recommended">{typesText(page.check.recommended)}</option>}
            {view.editableTypes.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </label>
      </div>
      {page.outcome === "changed" && <p role="alert" className="mb-0 mt-2 text-[13px] font-bold text-fair-ink">This page changed after your last approval, so nothing was applied. Please check the new version.</p>}
      <div className="mt-3 flex flex-col gap-3">
        {preview.nodes.map((n) => (
          <div key={n.nodeId} className="grid gap-3 sm:grid-cols-2">
            <Json label={n.before ? `Before: ${typesText([].concat(n.before["@type"] || []))}` : "Before: not on the page"} node={n.before} empty="This item is new." />
            <Json label={n.after ? `After: ${typesText([].concat(n.after["@type"] || []))}` : "After: removed"} node={n.after} empty={`This item is removed from the page.${preview.nodes.some((x) => x.after) ? "" : ` The page keeps its ${typesText([page.chosenType || page.check?.recommended?.[0]])} item.`}`} />
          </div>
        ))}
      </div>
      {preview.note && <p className="mb-0 mt-3 text-[13px] text-text-soft">{preview.note}</p>}
      {preview.sideEffect && <p className="mb-0 mt-3 text-[13px] text-text-soft">{preview.sideEffect}</p>}
      {editing && preview.service && (
        <EditService key={JSON.stringify(preview.service)} page={page} busy={busy} onClose={() => setEditing(false)}
          onSave={(edit) => onPrepare({ edits: { [page.url]: edit } }, () => setEditing(false))} onReset={() => onPrepare({ edits: { [page.url]: null } }, () => setEditing(false))} />
      )}
      {codeOnly && preview.steps?.length > 0 && <ol className="mb-0 mt-3 flex list-decimal flex-col gap-1 pl-5 text-[13px] leading-[1.5]">{preview.steps.map((x) => <li key={x}>{x}</li>)}</ol>}
      <div className="mt-3 flex flex-wrap gap-2">
        {step ? <NextStep step={step} path={path} busy={busy} onRetry={onRefresh} onGenerate={() => onPrepare({})} />
          : <Button size="sm" disabled={busy || editing} onClick={onApply} aria-label={`Apply ${path} to website`}>Apply to website</Button>}
        {preview.service && !editing && <Button variant="outline" size="sm" disabled={busy} onClick={() => setEditing(true)} aria-label={`Edit ${path}`}>Edit</Button>}
        {preview.code && <CopyButton text={preview.code} path={path} />}
      </div>
    </li>
  )
}

/** One question per unclear service page. Nothing is filled in for the owner: the heading is shown as a hint only. */
function ServiceQuestion({ page, busy, onAnswer }) {
  const [name, setName] = useState(page.question.answer || "")
  const path = pathOf(page.url)
  const id = `service-name-${page.url}`
  return (
    <form id={questionId(page.url)} className="rounded-[14px] border border-line p-3.5" data-testid="service-question" onSubmit={(e) => { e.preventDefault(); if (name.trim()) onAnswer(name.trim()) }}>
      <label htmlFor={id} className="block break-words text-[14px] font-bold">Which service is {path} about?</label>
      <p id={`${id}-hint`} className="m-0 mt-1 text-[13px] text-text-soft">{page.question.heading ? `Its heading says "${page.question.heading}", but the text describes something else.` : "The page does not name its service clearly."} Your answer becomes the service name in the schema.</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <Input id={id} aria-describedby={`${id}-hint`} value={name} maxLength={90} onChange={(e) => setName(e.target.value)} className="min-w-[200px] flex-1" />
        <Button type="submit" disabled={busy || !name.trim()}>Generate schema</Button>
      </div>
    </form>
  )
}

/** The page already has a Service item from another source: never replaced or doubled without the owner's choice. */
function ExistingServiceQuestion({ page, busy, onAnswer }) {
  const path = pathOf(page.url)
  return (
    <div id={questionId(page.url)} role="group" aria-label={`Existing Service item on ${path}`} className="rounded-[14px] border border-line p-3.5" data-testid="existing-question">
      <p className="m-0 break-words text-[14px] font-bold">{path} already has a Service item</p>
      <p className="m-0 mt-1 text-[13px] text-text-soft">Odito did not add it. It can fill in only what is missing and link it to the page, or leave it as it is. Both remove the wrong Article, and no second Service is added.</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button size="sm" disabled={busy} onClick={() => onAnswer("complete")}>Fill in what is missing</Button>
        <Button variant="outline" size="sm" disabled={busy} onClick={() => onAnswer("keep")}>Leave it as it is</Button>
      </div>
    </div>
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
            {isCopyOnly(page) && <CopyButton text={page.paste.code} path={pathOf(page.url)} />}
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
  const [toggled, setToggled] = useState(() => new Set()) // previews whose tick the owner changed
  const [paused, setPaused] = useState(false) // "Not now" / "Cancel"
  const view = q.data
  const phase = cardPhase(view)
  const { issuesChanged } = act
  useEffect(() => { setPaused(false); setChoosing(false); if (phase === "report") issuesChanged() }, [phase]) // eslint-disable-line react-hooks/exhaustive-deps

  if (q.isLoading) return <LoadingRows label="Loading the page check" rows={3} />
  if (!view) return <ErrorNote message={q.error?.message || "Could not load the page check."} onRetry={() => q.refetch()} />

  const fixable = fixablePages(view)
  const questions = questionPages(view)
  const generated = generatedPages(view)
  const ready = generated.filter((p) => canApply(view, p))
  const review = view.pages.filter((p) => isReview(p) && !p.outcome)
  const correct = view.pages.filter(isCorrect)
  // a page Odito is not sure about starts unticked and stays out of "Apply all"
  const isPicked = (p) => toggled.has(p.url) === isReview(p)
  const selected = ready.filter(isPicked)
  const applyAll = ready.filter((p) => !isReview(p))
  const error = act.preview.error || act.apply.error || act.undo.error || act.retry.error || act.refreshSite.error
  const busy = act.preview.isPending || act.apply.isPending || view.job.running
  const generate = (urls) => act.preview.mutate(urls ? { urls } : {})
  const prepare = (url, body, onSuccess) => act.preview.mutate({ urls: [url], ...body }, { onSuccess })
  const rows = view.pages.filter((p) => !p.blocked && !isCorrect(p))
  // when nothing on screen can be applied, the shared next step replaces the Apply buttons
  const blockedStep = generated.length > 0 && !ready.length ? nextStep(view, generated[0]) : null
  const report = reportOf(view)
  const allBlocked = view.pages.every((p) => p.blocked)

  return (
    <section aria-label="Schema type check" data-testid="schema-type-card" className="flex min-w-0 flex-col gap-4 rounded-[18px] border border-line bg-card p-4">
      <div>
        <h3 className="m-0 text-[16px] font-extrabold">Schema type doesn&apos;t match page</h3>
        <p className="m-0 mt-1 text-[13px] text-text-soft">An Article type describes a page as an article. The correct type helps search engines understand it.</p>
      </div>

      {!view.site.ready && !view.job.running && (
        <Notice tone="fair" title={view.site.title}
          action={<>
            {view.site.action && view.site.action !== "retry" && <Button asChild size="sm"><Link href={SETTINGS_HREF}>{view.site.title}</Link></Button>}
            <Button variant="outline" size="sm" disabled={act.refreshSite.isPending} onClick={() => act.refreshSite.mutate()}>{act.refreshSite.isPending ? "Checking…" : "Check again"}</Button>
          </>}>
          {view.site.message}
        </Notice>
      )}

      {view.site.ready && view.update && !view.job.running && (
        <Notice tone="fair" title={`Update plugin for ${pagesWord(view.update.pages)}`}
          action={<>
            <Button asChild size="sm"><Link href={SETTINGS_HREF}>Update plugin</Link></Button>
            <Button variant="outline" size="sm" disabled={act.refreshSite.isPending} onClick={() => act.refreshSite.mutate()}>{act.refreshSite.isPending ? "Checking…" : "Check again"}</Button>
          </>}>
          {view.update.message}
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
        : !allBlocked && rows.length > 0 && <CheckTable view={view} pages={rows} choosing={choosing && phase === "table"} picked={picked} onPick={(u) => setPicked((s) => toggle(s, u))} busy={busy} onGenerate={(u) => generate([u])} />}

      {correct.length > 0 && !["check", "loading"].includes(phase) && (
        <details className="text-[13px]">
          <summary className="cursor-pointer font-bold text-good-ink">{pagesWord(correct.length)} already {correct.length === 1 ? "has" : "have"} the correct schema type</summary>
          <ul className="mb-0 mt-2 list-none p-0 text-text-soft">{correct.map((p) => <li key={p.url} className="break-words py-0.5">{pathOf(p.url)} ({p.check.label})</li>)}</ul>
        </details>
      )}

      {["table", "report"].includes(phase) && fixable.length > 0 && (paused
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
            {review.length > 0 && <p className="m-0 text-[13px] text-text-soft">{pagesWord(review.length)} marked &quot;Needs review&quot; {review.length === 1 ? "is" : "are"} not included. Use Generate in {review.length === 1 ? "its" : "their"} row if you want {review.length === 1 ? "it" : "them"}.</p>}
          </div>
        ))}
      {!view.job.running && questions.map((p) => (p.question.kind === "existing"
        ? <ExistingServiceQuestion key={p.url} page={p} busy={busy} onAnswer={(choice) => prepare(p.url, { existing: { [p.url]: choice } })} />
        : <ServiceQuestion key={p.url} page={p} busy={busy} onAnswer={(name) => prepare(p.url, { services: { [p.url]: name } })} />
      ))}
      {!view.problem && !view.job.running && view.pages.some((p) => p.state === "failed") && (
        <p className="m-0 flex flex-wrap items-center gap-3 text-[14px]">{pagesWord(view.pages.filter((p) => p.state === "failed").length)} could not be read. <Button variant="outline" size="sm" disabled={act.retry.isPending} onClick={() => act.retry.mutate()}>{act.retry.isPending ? "Checking…" : "Try again"}</Button></p>
      )}
      {!view.job.running && correct.length === view.pages.length && <p className="m-0 text-[14px]">Every page already has the correct schema type. Nothing needs to change.</p>}

      {["review", "preview"].includes(phase) && generated.length > 0 && (
        <div className="flex flex-col gap-3 border-t border-line pt-4">
          <h4 className="m-0 text-[15px] font-extrabold">Before and after</h4>
          {paused
            ? <p className="m-0 flex flex-wrap items-center gap-3 text-[14px]">Nothing was applied. <Button variant="outline" size="sm" onClick={() => setPaused(false)}>Show the choices again</Button></p>
            : <>
              <p className="m-0 text-[15px] font-bold">{ready.length > 0 ? "Apply to your website?" : "The schema is ready, but Odito cannot apply it yet"}</p>
              {ready.length === 0 && (view.site.message || view.update?.message) && <p className="m-0 text-[13px] text-text-soft">{view.site.message || view.update.message}</p>}
              <div className="flex flex-wrap gap-2">
                <NextStep step={blockedStep} busy={busy} onRetry={() => act.refreshSite.mutate()} onGenerate={() => generate(generated.map((p) => p.url))} />
                {applyAll.length > 0 && <Button disabled={busy || !view.site.ready} onClick={() => act.apply.mutate(approvalsFor(applyAll))}>Apply all ({applyAll.length})</Button>}
                {ready.length > 0 && <Button variant="outline" disabled={busy || !view.site.ready || !selected.length || (selected.length === applyAll.length && selected.every((p) => !isReview(p)))} onClick={() => act.apply.mutate(approvalsFor(selected))}>Apply selected ({selected.length})</Button>}
                <Button variant="ghost" disabled={busy} onClick={() => setPaused(true)}>Cancel</Button>
              </div>
              {ready.length > 0 && <p className="m-0 text-[13px] text-text-soft">Other schema on these pages stays as it is. You can undo each page.</p>}
            </>}
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {generated.map((p) => (
              <PreviewPage key={p.url} page={p} view={view} busy={busy} picked={isPicked(p)} onPick={() => setToggled((s) => toggle(s, p.url))}
                onPrepare={(body, done) => prepare(p.url, body, done)} onApply={() => act.apply.mutate(approvalsFor([p]))} onRefresh={() => act.refreshSite.mutate()} />
            ))}
          </ul>
        </div>
      )}
      {view.pages.some((p) => p.fixError) && phase !== "report" && !view.job.running && (
        <ul className="m-0 list-none p-0 text-[13px] text-poor-ink" role="alert">{view.pages.filter((p) => p.fixError).map((p) => <li key={p.url}><strong>{pathOf(p.url)}</strong>: {p.fixError.message}</li>)}</ul>
      )}
      {error && <p role="alert" className="m-0 text-[13px] font-bold text-poor-ink">{error.message}</p>}
    </section>
  )
}
