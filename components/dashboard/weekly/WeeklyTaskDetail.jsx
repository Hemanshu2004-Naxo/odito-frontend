"use client"

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { useWeeklyTask, useWeeklyAction } from '@/hooks/useWeeklyPlan'
import {
  fieldRows, autoActions, laterActions, charCount, lengthTone, SUGGESTION_SOURCE, SKIP_REASONS,
  weeklyErrorMessage, resultProblemText, pagePath, developerText, agentLink,
  manualNote, diyTargetRows,
} from '@/lib/weekly/weeklyView'

/** Site-audit DIY tasks whose list is worth sending to a developer as is. */
const COPYABLE_DIY = ['DIY-ALT-TEXT', 'DIY-HEADINGS', 'DIY-SCHEMA']
import { Pill, Note } from './parts'

function Steps({ steps }) {
  if (!steps?.length) return null
  return (
    <ol className="m-0 flex list-decimal flex-col gap-1.5 pl-5 text-[13px] leading-[1.5]">
      {steps.map((s) => <li key={s}>{s}</li>)}
    </ol>
  )
}

function Verification({ task }) {
  const v = task?.verification
  if (!v) return null
  if (v.status === 'verified') return <Note tone="good">{v.outcome?.text || 'Verified.'}</Note>
  if (v.status === 'not_fixed') return <Note tone="poor">{v.outcome?.text || 'Not fixed yet.'}{v.reasons?.length ? ` ${v.reasons[0]}` : ''}</Note>
  if (v.status === 'pending') return <Note tone="info">Waiting to check: {v.reasons?.[0] || 'Odito checks again after the next data update.'}{v.outcome?.text ? ` (${v.outcome.text})` : ''}</Note>
  return null
}

function FieldRow({ row, value, onChange, disabled, problem }) {
  const tone = lengthTone(value, row.field)
  const id = `fld-${row.key.replace(/[^a-z0-9]/gi, '-').slice(-80)}`
  const multiline = row.field === 'meta_description'
  return (
    <li className="flex flex-col gap-1.5 border-b border-line pb-3 last:border-0">
      <span className="text-[12.5px] font-extrabold text-foreground">{row.path}</span>
      <span className="text-[12px] text-text-soft">
        {row.live !== null ? 'Now on your site' : 'Last crawl'}: <span className="text-foreground">{(row.live ?? row.crawled) || '(none)'}</span>
      </span>
      <label htmlFor={id} className="text-[12px] font-bold text-text-soft">New {row.label.toLowerCase()}{row.optional ? ' (leave empty to keep it)' : ''}</label>
      {multiline
        ? <textarea id={id} rows={3} className="rounded-[10px] border border-line bg-background px-2.5 py-2 text-[13px] disabled:opacity-60" value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled} maxLength={300} />
        : <input id={id} className="h-9 rounded-[10px] border border-line bg-background px-2.5 text-[13px] disabled:opacity-60" value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled} maxLength={300} />}
      <span className="flex flex-wrap items-center gap-2 text-[11.5px]">
        <Pill tone={tone}>{charCount(value)} characters</Pill>
        {row.suggestionSource && value === row.suggested && <span className="text-text-soft">{SUGGESTION_SOURCE[row.suggestionSource] || 'Suggested'}</span>}
        {row.change && <Pill tone={['executed', 'verified'].includes(row.change.status) ? 'good' : row.change.status === 'rolled_back' ? 'fair' : 'muted'}>{row.change.status.replace('_', ' ')}</Pill>}
      </span>
      {problem && <span role="alert" className="text-[12px] font-bold text-poor-ink">{problem}</span>}
    </li>
  )
}

function AutoPanel({ projectId, task, changes }) {
  const actions = useWeeklyAction(projectId, task.id)
  const rows = useMemo(() => fieldRows(task, changes), [task, changes])
  const [values, setValues] = useState({})
  const [results, setResults] = useState([])
  const [error, setError] = useState(null)
  useEffect(() => {
    setValues(Object.fromEntries(rows.map((r) => [r.key, r.proposed ?? r.suggested ?? ''])))
  }, [task.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const a = autoActions(task, changes)
  const busy = Object.values(actions).some((m) => m.isPending)

  if (task.manualFallback) {
    return (
      <div className="flex flex-col gap-3">
        <Note tone="info">{manualNote(task).note}</Note>
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {rows.map((r) => <li key={r.key} className="text-[13px]"><strong>{r.path}</strong> · {r.label}: {r.suggested || `write one (${r.field === 'meta_description' ? '70–160' : r.field === 'title' ? '30–60' : 'short plain'} characters)`}</li>)}
        </ul>
      </div>
    )
  }

  const run = async (fn) => {
    setError(null)
    try { const out = await fn(); setResults(out?.results || []); return out } catch (e) { setError(weeklyErrorMessage(e)); return null }
  }
  const onPreview = () => {
    const edited = {}
    for (const r of rows) if ((values[r.key] ?? '') !== (r.suggested ?? '')) edited[r.key] = values[r.key] ?? ''
    return run(() => actions.preview.mutateAsync(edited))
  }
  const onApply = () => run(async () => {
    const toApprove = (changes || []).filter((c) => c.status === 'proposed').map((c) => ({ changeId: c.id, fingerprint: c.fingerprint }))
    if (toApprove.length) await actions.approve.mutateAsync(toApprove)
    return actions.apply.mutateAsync()
  })
  const onUndo = () => run(() => actions.undo.mutateAsync())
  const problemFor = (key) => resultProblemText(results.find((r) => r.key === key && !r.ok))

  return (
    <div className="flex flex-col gap-3">
      <ul className="m-0 flex list-none flex-col gap-3 p-0">
        {rows.map((r) => (
          <FieldRow key={r.key} row={r} value={values[r.key] ?? ''} onChange={(v) => setValues((s) => ({ ...s, [r.key]: v }))} disabled={busy || !a.canPreview} problem={problemFor(r.key)} />
        ))}
      </ul>
      {error && <Note tone="poor">{error}</Note>}
      <div className="flex flex-wrap gap-2">
        {a.canPreview && <Button variant="outline" onClick={onPreview} disabled={busy}>{actions.preview.isPending ? 'Reading your site…' : 'Preview'}</Button>}
        {a.canApply && <Button onClick={onApply} disabled={busy}>{actions.apply.isPending || actions.approve.isPending ? 'Applying…' : `Approve & apply (${a.proposed.length + a.approved.length})`}</Button>}
        {a.canUndo && <Button variant="outline" onClick={onUndo} disabled={busy}>{actions.undo.isPending ? 'Undoing…' : 'Undo'}</Button>}
      </div>
      {a.canApply && <p className="m-0 text-[12px] text-text-soft">Nothing changes on your site until you press Approve &amp; apply. Each change can be undone with one click.</p>}
    </div>
  )
}

function DiyPanel({ projectId, task }) {
  const actions = useWeeklyAction(projectId, task.id)
  const [error, setError] = useState(null)
  const [copied, setCopied] = useState(false)
  const marked = task.status === 'in_progress'
  const closed = ['verified', 'done', 'skipped', 'snoozed'].includes(task.status)
  const rows = useMemo(() => diyTargetRows(task), [task])
  const copy = async () => {
    try { await navigator.clipboard.writeText(developerText(task)); setCopied(true); setTimeout(() => setCopied(false), 2000) } catch { setError('Copy failed: select the text in "Why Odito suggested this" instead.') }
  }
  return (
    <div className="flex flex-col gap-3">
      {rows.length > 0 && (
        <section aria-label={task.catalogId === 'DIY-ALT-TEXT' ? 'Images to fix' : 'Pages to fix'} className="flex flex-col gap-2">
          <h3 className="m-0 text-[13px] font-extrabold">{task.catalogId === 'DIY-ALT-TEXT' ? `Images to fix (${rows.length})` : `Pages to fix (${rows.length})`}</h3>
          <ul className="m-0 flex list-none flex-col gap-2 p-0" data-testid="weekly-diy-targets">
            {rows.map((r) => (
              <li key={r.key} className="flex flex-col gap-0.5 rounded-[10px] border border-line px-3 py-2 text-[12.5px]">
                {/^https?:\/\//i.test(r.href || '')
                  ? <a href={r.href} target="_blank" rel="noopener noreferrer" className="break-all font-extrabold text-foreground underline-offset-2 hover:underline">{r.title}</a>
                  : <span className="break-all font-extrabold text-foreground">{r.title}</span>}
                {r.lines.map((l) => <span key={l} className="break-words text-text-soft">{l}</span>)}
              </li>
            ))}
          </ul>
        </section>
      )}
      {error && <Note tone="poor">{error}</Note>}
      <div className="flex flex-wrap gap-2">
        {(task.type === 'dev' || COPYABLE_DIY.includes(task.catalogId)) && <Button variant="outline" onClick={copy}>{copied ? 'Copied' : 'Copy for developer'}</Button>}
        {task.catalogId === 'DIY-REVIEW-REPLY' && <Button asChild variant="outline"><Link href="/app/google-visibility/business-profile/reviews">Open reviews</Link></Button>}
        {/* Optimistic (useWeeklyAction): the card moves at once; a refusal moves it back and the app-wide toast offers Retry. */}
        {!closed && !marked && <Button onClick={() => actions.markDone.mutate()}>Mark done</Button>}
        {!closed && marked && <Button variant="outline" onClick={() => actions.unmark.mutate()}>Not done yet</Button>}
      </div>
    </div>
  )
}

function AgentBox({ projectId, task }) {
  const router = useRouter()
  const actions = useWeeklyAction(projectId, task.id)
  const [error, setError] = useState(null)
  const link = agentLink(task)
  const open = async () => {
    setError(null)
    try { const out = await actions.agent.mutateAsync(); if (out?.runId) router.push(`/app/agent?run=${encodeURIComponent(out.runId)}`) } catch (e) { setError(weeklyErrorMessage(e)) }
  }
  if (['skipped', 'done'].includes(task.status)) return null
  return (
    <div className="flex flex-col gap-2 rounded-[12px] border border-line p-3">
      {link
        ? <p className="m-0 text-[12.5px]">Being handled in AI Agent → <Link className="font-bold underline" href={link}>open conversation</Link></p>
        : <p className="m-0 text-[12.5px] text-text-soft">{task.type === 'auto' ? 'Let the AI Agent read the pages and propose the changes for you to approve.' : 'Let the AI Agent help you with drafts and explanations. It never posts anything for you.'}</p>}
      {error && <Note tone="poor">{error}</Note>}
      <div><Button variant="outline" onClick={open} disabled={actions.agent.isPending}>{actions.agent.isPending ? 'Opening…' : link ? 'Continue with AI Agent' : 'Do with AI Agent'}</Button></div>
    </div>
  )
}

function LaterBox({ projectId, task }) {
  const actions = useWeeklyAction(projectId, task.id)
  const { canSkip, canSnooze } = laterActions(task)
  const [mode, setMode] = useState(null)
  const [reason, setReason] = useState('not_relevant')
  const [note, setNote] = useState('')
  const [weeks, setWeeks] = useState(1)
  const [error, setError] = useState(null)
  if (!canSkip && !canSnooze) return null
  return (
    <section aria-label="Not now" className="flex flex-col gap-2 border-t border-line pt-3">
      <div className="flex flex-wrap gap-2">
        {canSnooze && <Button variant="ghost" size="sm" onClick={() => setMode(mode === 'snooze' ? null : 'snooze')}>Snooze</Button>}
        {canSkip && <Button variant="ghost" size="sm" onClick={() => setMode(mode === 'skip' ? null : 'skip')}>Skip</Button>}
      </div>
      {mode === 'snooze' && (
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="snooze-weeks" className="text-[12.5px]">Remind me in</label>
          <select id="snooze-weeks" className="h-8 rounded-[8px] border border-line bg-background px-2 text-[13px]" value={weeks} onChange={(e) => setWeeks(Number(e.target.value))}>
            {[1, 2, 3, 4].map((w) => <option key={w} value={w}>{w} week{w > 1 ? 's' : ''}</option>)}
          </select>
          <Button size="sm" onClick={() => { actions.snooze.mutate(weeks); setMode(null) }}>Snooze</Button>
        </div>
      )}
      {mode === 'skip' && (
        <div className="flex flex-col gap-2">
          <label htmlFor="skip-reason" className="text-[12.5px]">Why skip it? Odito will not suggest it again for 4 weeks.</label>
          <select id="skip-reason" className="h-8 rounded-[8px] border border-line bg-background px-2 text-[13px]" value={reason} onChange={(e) => setReason(e.target.value)}>
            {SKIP_REASONS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
          </select>
          <input aria-label="Note (optional)" placeholder="Note (optional)" maxLength={200} className="h-8 rounded-[8px] border border-line bg-background px-2 text-[13px]" value={note} onChange={(e) => setNote(e.target.value)} />
          <div><Button size="sm" onClick={() => { actions.skip.mutate({ reason, note: note.trim() || undefined }); setMode(null) }}>Skip this task</Button></div>
        </div>
      )}
      {error && <Note tone="poor">{error}</Note>}
    </section>
  )
}

function Evidence({ task }) {
  const v = task.evidence?.values || {}
  return (
    <details className="text-[12px] text-text-soft">
      <summary className="cursor-pointer font-bold">Why Odito suggested this</summary>
      <ul className="mt-2 flex flex-col gap-1 pl-4">
        {(task.evidence?.sources || []).map((s) => <li key={`${s.collection}-${s.at}`}>{s.source.replaceAll('_', ' ')} data from {s.at ? new Date(s.at).toLocaleDateString('en-GB') : 'unknown date'}</li>)}
        {(v.pages || []).map((p) => <li key={p.url}>{pagePath(p.url)}: {p.issueCode?.replaceAll('_', ' ')}{p.currentLength != null ? ` (${p.currentLength} characters)` : ''}{p.brokenLinks?.length ? ` — ${p.brokenLinks.map((l) => `${pagePath(l.url)} (HTTP ${l.statusCode ?? '?'})`).join(', ')}` : ''}</li>)}
        {(v.images || []).map((i) => <li key={i.src}>{pagePath(i.src)} on {pagePath(i.pageUrl)}: alt {i.altState}</li>)}
        {v.daysSinceLastPost != null && <li>Last post {v.daysSinceLastPost} days ago</li>}
        {v.impressions != null && <li>{v.impressions} impressions, CTR {Math.round(v.ctr * 1000) / 10}%, position {v.position} (expected CTR about {Math.round(v.expectedCtr * 1000) / 10}%)</li>}
        {v.keyword && <li>“{v.keyword}”: #{v.weekAgoRank} a week ago → #{v.currentRank} now (desktop, checked {v.checkedAt ? new Date(v.checkedAt).toLocaleDateString('en-GB') : '—'})</li>}
        {v.count != null && v.reviews && <li>{v.count} reviews without a reply{v.lowRated ? `, ${v.lowRated} with 1–2 stars` : ''}</li>}
        {task.carryCount > 0 && <li>Carried over {task.carryCount} time{task.carryCount > 1 ? 's' : ''}</li>}
      </ul>
    </details>
  )
}

/**
 * A task's details, shown INSIDE its card when the card is expanded (dropdown), not in a side drawer. The card itself
 * shows the title, type, status and impact; this is everything below: why, check result, steps, the editor or
 * Mark done, the AI Agent box, the evidence and Skip / Snooze.
 */
export default function WeeklyTaskDetail({ projectId, taskId }) {
  const q = useWeeklyTask(projectId, taskId)
  const task = q.data?.task
  const changes = q.data?.changes || []
  return (
    <div className="flex flex-col gap-4 border-t border-line pt-3" data-testid="weekly-task-detail">
      {q.isLoading && <p className="m-0 text-[13px] text-text-soft">Loading…</p>}
      {q.isError && <Note tone="poor">{weeklyErrorMessage(q.error)}</Note>}
      {task && (
        <>
          {task.explanation?.why && <p className="m-0 text-[13.5px] leading-[1.55]">{task.explanation.why}</p>}
          <Verification task={task} />
          {task.lastError && <Note tone="poor">{weeklyErrorMessage(task.lastError)}</Note>}
          {task.status === 'snoozed' && task.snoozedUntil && <Note>Snoozed until {new Date(task.snoozedUntil).toLocaleDateString('en-GB')}.</Note>}
          {task.status === 'skipped' && <Note>Skipped{task.cooldownUntil ? `; Odito will not suggest it again before ${new Date(task.cooldownUntil).toLocaleDateString('en-GB')}` : ''}.</Note>}
          <section aria-label="Steps" className="flex flex-col gap-2">
            <h3 className="m-0 text-[13px] font-extrabold">How to do it</h3>
            <Steps steps={task.explanation?.steps} />
          </section>
          {task.type === 'auto' ? <AutoPanel projectId={projectId} task={task} changes={changes} /> : <DiyPanel projectId={projectId} task={task} />}
          <AgentBox projectId={projectId} task={task} />
          <Evidence task={task} />
          <LaterBox projectId={projectId} task={task} />
        </>
      )}
    </div>
  )
}
