"use client"

import { useState } from 'react'
import Link from 'next/link'
import { AlertTriangle, ArrowRight, CheckCircle2, Loader2, PenLine, Pencil, RotateCcw } from 'lucide-react'
import { useMonthPlan, useStartMonthPlan, useUpdateMonthPlanRow, useApproveMonthPlan, useUpdateCalendarSettings, useWritePosts, useResumePosts } from '@/hooks/useMonthPlan'
import { describeApiError } from '@/lib/socialMedia/failureMessages'
import { MonthPlanForm } from '@/components/social-media/MonthPlanForm'
import {
  FORMATS, FORMAT_LABELS, FUNNEL_LABELS, FUNNEL_SHORT, OBJECTIVE_LABELS, KPI_LABELS, TIME_NOTE,
  describeMix, describePillars, shortDate, similarityText,
} from '@/lib/socialMedia/monthPlan'

const CELL_INPUT = 'rounded-control border border-line bg-card px-2 py-1 text-sm text-foreground focus:border-indigo focus:outline-none focus:ring-2 focus:ring-indigo/20'
const FORMAT_TONE = { static_post: 'bg-surface-subtle text-foreground', carousel: 'bg-good-surface text-good-ink' }

/**
 * Calendar v5 month plan: the request form, the generating state, and the review table the user edits and approves.
 * After approval, "Write the posts" writes every post (one AI call per post) into a new version of the content calendar, where each post
 * is edited, approved and designed as before.
 */
export function MonthPlanSection({ projectId }) {
  const q = useMonthPlan(projectId)
  const start = useStartMonthPlan(projectId)
  const saveSettings = useUpdateCalendarSettings(projectId)
  const [planning, setPlanning] = useState(false)
  const [startError, setStartError] = useState(null)

  if (q.isLoading) return <div className="rounded-card border border-line bg-card p-6 text-sm text-text-soft">Loading…</div>
  if (q.isError) return <div role="alert" className="rounded-card border border-poor-border bg-poor-surface p-6 text-sm text-poor-ink">{describeApiError(q.error, 'Could not load the month plan.').message}</div>
  const state = q.data
  if (!state?.enabled) return <div className="rounded-card border border-line bg-card p-6 text-sm text-text-soft" data-testid="mp-disabled">The new month plan is not switched on for this workspace.</div>
  if (!state.hasStrategy) return <div className="rounded-card border border-line bg-card p-6 text-sm text-text-soft">Make your AI strategy first: the month plan is made from it.</div>

  const plan = state.plan
  const showForm = planning || !plan || plan.status === 'failed'

  const submit = async ({ request, settings }) => {
    setStartError(null)
    try {
      const changed = settings.timezone !== state.settings.timezone
        || settings.captionLanguages.join(',') !== state.settings.captionLanguages.join(',')
        || settings.complianceLimits.join('\n') !== state.settings.complianceLimits.join('\n')
      if (changed) await saveSettings.mutateAsync(settings)
      await start.mutateAsync(request)
      setPlanning(false)
    } catch (error) {
      setStartError(describeApiError(error, 'Could not start the month plan.').message)
    }
  }

  return (
    <div className="space-y-5">
      {plan?.status === 'failed' && !planning && (
        <p role="alert" className="rounded-control border border-poor-border bg-poor-surface px-4 py-3 text-sm text-poor-ink" data-testid="mp-failed">
          The last month plan did not work: {plan.generation?.error?.message || 'please try again.'}
        </p>
      )}
      {showForm ? (
        <MonthPlanForm projectId={projectId} state={state} pending={start.isPending || saveSettings.isPending} error={startError} onSubmit={submit} />
      ) : plan.status === 'generating' ? (
        <div className="flex items-center gap-3 rounded-card border border-line bg-card p-6 text-sm text-text-soft" data-testid="mp-generating">
          <Loader2 className="h-5 w-5 animate-spin text-indigo" />
          Planning {plan.rows.length} posts for {shortDate(plan.request.startDate)} to {shortDate(plan.request.endDate)}… This usually takes under a minute.
        </div>
      ) : (
        <MonthPlanReview projectId={projectId} state={state} plan={plan} onNewPlan={() => setPlanning(true)} />
      )}
    </div>
  )
}

function MonthPlanReview({ projectId, state, plan, onNewPlan }) {
  const approve = useApproveMonthPlan(projectId)
  const [approveError, setApproveError] = useState(null)
  const editable = plan.status === 'review'
  const flagged = plan.rows.filter((r) => r.similarTo?.length).length
  const onApprove = async () => {
    setApproveError(null)
    try { await approve.mutateAsync(plan.id) } catch (e) { setApproveError(describeApiError(e, 'Could not approve the plan.').message) }
  }

  return (
    <section className="rounded-card border border-line bg-card" data-testid="mp-review">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line p-5">
        <div>
          <h2 className="text-base font-semibold text-foreground">Month plan · {shortDate(plan.request.startDate)} to {shortDate(plan.request.endDate)}</h2>
          <p className="mt-1 text-sm text-text-soft" data-testid="mp-counts">{plan.rows.length} posts · {describeMix(plan.summary.formatCounts)}</p>
          <p className="mt-0.5 text-sm text-text-soft" data-testid="mp-pillars">Pillars: {describePillars(plan.summary.pillarDistribution)}</p>
          <p className="mt-0.5 text-xs text-text-soft">Times in {plan.request.timezone}. {TIME_NOTE}</p>
        </div>
        <div className="flex flex-col items-end gap-2">
          {editable ? (
            <button type="button" onClick={onApprove} disabled={approve.isPending} data-testid="mp-approve" className="inline-flex items-center gap-2 rounded-control bg-ink px-5 py-2.5 text-sm font-semibold text-white hover:bg-ink-hover disabled:opacity-60">
              {approve.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
              Approve plan
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-pill bg-good-surface px-3 py-1 text-sm font-semibold text-good-ink" data-testid="mp-approved"><CheckCircle2 className="h-4 w-4" /> Approved</span>
          )}
          <button type="button" onClick={onNewPlan} className="inline-flex items-center gap-1.5 text-sm font-semibold text-text-soft hover:text-foreground" data-testid="mp-new"><RotateCcw className="h-3.5 w-3.5" /> Start a new plan</button>
        </div>
      </header>

      {(plan.warnings?.length > 0 || flagged > 0) && (
        <div className="border-b border-line bg-fair-surface px-5 py-3 text-sm text-fair-ink" data-testid="mp-warnings">
          {flagged > 0 && <p><AlertTriangle className="mr-1 inline h-4 w-4" />{flagged} {flagged === 1 ? 'post is' : 'posts are'} close to another topic. Change one of them before approving, or keep them if they are different enough.</p>}
          {plan.warnings.map((w) => <p key={w}>{w}</p>)}
        </div>
      )}
      {approveError && <p role="alert" className="border-b border-line bg-poor-surface px-5 py-3 text-sm text-poor-ink">{approveError}</p>}
      {plan.status === 'approved' && <WritePostsPanel projectId={projectId} plan={plan} posts={state.posts} />}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[1100px] text-left text-sm" data-testid="mp-table">
          <thead className="bg-surface-subtle text-xs uppercase tracking-wide text-text-soft">
            <tr>
              <th className="px-3 py-2 font-semibold">#</th>
              <th className="px-3 py-2 font-semibold">Date and time</th>
              <th className="px-3 py-2 font-semibold">Format</th>
              <th className="px-3 py-2 font-semibold">Pillar</th>
              <th className="px-3 py-2 font-semibold">Goal</th>
              <th className="px-3 py-2 font-semibold">Topic and hook idea</th>
              <th className="px-3 py-2 font-semibold">Objective</th>
              <th className="px-3 py-2 font-semibold">Audience</th>
              <th className="px-3 py-2 font-semibold"><span className="sr-only">Edit</span></th>
            </tr>
          </thead>
          <tbody>
            {plan.rows.map((row) => <PlanRow key={row.slot} projectId={projectId} state={state} plan={plan} row={row} editable={editable} />)}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function PlanRow({ projectId, state, plan, row, editable }) {
  const update = useUpdateMonthPlanRow(projectId)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(null)
  const [error, setError] = useState(null)
  const kpis = state.options?.kpisByObjective || {}
  const similar = similarityText(row)

  const save = async (fields) => {
    setError(null)
    try {
      await update.mutateAsync({ planId: plan.id, slot: row.slot, fields })
      return true
    } catch (e) {
      setError(describeApiError(e, 'Could not save this change.').message)
      return false
    }
  }
  const beginEdit = () => { setDraft({ topic: row.topic, hookIdea: row.hookIdea, postTime: row.postTime }); setEditing(true) }
  const saveEdit = async () => {
    const fields = Object.fromEntries(Object.entries(draft).filter(([k, v]) => v !== row[k]))
    if (!Object.keys(fields).length || (await save(fields))) setEditing(false)
  }

  return (
    <tr className={`border-t border-line align-top ${similar.length ? 'bg-fair-surface/40' : ''}`} data-testid={`mp-row-${row.slot}`}>
      <td className="px-3 py-3 font-semibold tabular-nums text-text-soft">{row.slot + 1}</td>
      <td className="px-3 py-3 whitespace-nowrap">
        <div className="font-medium text-foreground">{shortDate(row.date)}</div>
        {editing ? (
          <input type="time" value={draft.postTime} onChange={(e) => setDraft((d) => ({ ...d, postTime: e.target.value }))} className={`${CELL_INPUT} mt-1 w-28`} aria-label="Post time" />
        ) : (
          <div className="text-xs text-text-soft" title={row.timeBasis === 'starting_estimate' ? TIME_NOTE : 'Set by you'}>{row.postTime}{row.timeBasis === 'starting_estimate' ? ' · estimate' : ''}</div>
        )}
        {row.occasion && <div className="mt-1 inline-block rounded-pill bg-indigo-surface px-2 py-0.5 text-xs font-semibold text-indigo">{row.occasion.name}</div>}
      </td>
      <td className="px-3 py-3">
        {editable ? (
          <select value={row.format} onChange={(e) => save({ format: e.target.value })} disabled={update.isPending} className={`${CELL_INPUT} w-32`} aria-label="Format" data-testid={`mp-format-${row.slot}`}>
            {FORMATS.map((f) => <option key={f} value={f}>{FORMAT_LABELS[f]}</option>)}
          </select>
        ) : (
          <span className={`rounded-pill px-2 py-0.5 text-xs font-semibold ${FORMAT_TONE[row.format]}`}>{FORMAT_LABELS[row.format]}</span>
        )}
      </td>
      <td className="px-3 py-3 text-foreground">{row.pillar}</td>
      <td className="px-3 py-3">
        {editable ? (
          <select value={row.funnel || ''} onChange={(e) => save({ funnel: e.target.value })} disabled={update.isPending} className={`${CELL_INPUT} w-44`} aria-label="Funnel stage">
            {Object.entries(FUNNEL_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        ) : <span className="text-text-soft">{FUNNEL_SHORT[row.funnel]}</span>}
      </td>
      <td className="max-w-[380px] px-3 py-3">
        {editing ? (
          <div className="flex flex-col gap-1.5">
            <textarea value={draft.topic} maxLength={120} rows={2} onChange={(e) => setDraft((d) => ({ ...d, topic: e.target.value }))} className={`${CELL_INPUT} w-full`} aria-label="Topic" data-testid={`mp-topic-input-${row.slot}`} />
            <textarea value={draft.hookIdea} maxLength={150} rows={2} onChange={(e) => setDraft((d) => ({ ...d, hookIdea: e.target.value }))} className={`${CELL_INPUT} w-full`} aria-label="Hook idea" />
            <div className="flex gap-2">
              <button type="button" onClick={saveEdit} disabled={update.isPending} className="rounded-control bg-ink px-3 py-1 text-xs font-semibold text-white disabled:opacity-60" data-testid={`mp-save-${row.slot}`}>Save</button>
              <button type="button" onClick={() => { setEditing(false); setError(null) }} className="rounded-control border border-line px-3 py-1 text-xs font-semibold text-text-soft">Cancel</button>
            </div>
          </div>
        ) : (
          <>
            <div className="font-medium text-foreground" data-testid={`mp-topic-${row.slot}`}>{row.topic}</div>
            <div className="mt-0.5 text-xs text-text-soft">Hook idea: {row.hookIdea}</div>
            {row.offerRef && <div className="mt-1 text-xs text-indigo">Offer: {row.offerRef}</div>}
          </>
        )}
        {similar.map((s) => <p key={s} className="mt-1 text-xs text-fair-ink" data-testid={`mp-similar-${row.slot}`}><AlertTriangle className="mr-1 inline h-3 w-3" />{s}</p>)}
        {(row.warnings || []).map((w) => <p key={w} className="mt-1 text-xs text-fair-ink">{w}</p>)}
        {error && <p role="alert" className="mt-1 text-xs text-poor-ink">{error}</p>}
      </td>
      <td className="px-3 py-3">
        {editable ? (
          <div className="flex flex-col gap-1">
            <select value={row.objective || ''} onChange={(e) => save({ objective: e.target.value })} disabled={update.isPending} className={`${CELL_INPUT} w-36`} aria-label="Objective">
              {Object.entries(OBJECTIVE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            <select value={row.primaryKpi || ''} onChange={(e) => save({ primaryKpi: e.target.value })} disabled={update.isPending} className={`${CELL_INPUT} w-36`} aria-label="KPI">
              {(kpis[row.objective] || []).map((k) => <option key={k} value={k}>{KPI_LABELS[k] || k}</option>)}
            </select>
          </div>
        ) : <span className="text-text-soft">{OBJECTIVE_LABELS[row.objective]} · {KPI_LABELS[row.primaryKpi]}</span>}
      </td>
      <td className="px-3 py-3 text-xs text-text-soft">{row.audienceRef || '—'}</td>
      <td className="px-3 py-3">
        {editable && !editing && (
          <button type="button" onClick={beginEdit} aria-label={`Edit post ${row.slot + 1}`} className="rounded-control p-1.5 text-text-soft hover:bg-surface-subtle hover:text-foreground" data-testid={`mp-edit-${row.slot}`}><Pencil className="h-4 w-4" /></button>
        )}
      </td>
    </tr>
  )
}


/**
 * Stage C on the month plan page: start writing, the progress while it runs, and where the posts are when it is done.
 * A run that stopped part-way keeps the posts it wrote; "Continue" writes only the missing ones.
 */
function WritePostsPanel({ projectId, plan, posts }) {
  const write = useWritePosts(projectId)
  const resume = useResumePosts(projectId)
  const [error, setError] = useState(null)
  const run = async (fn) => {
    setError(null)
    try { await fn() } catch (e) { setError(describeApiError(e, 'Could not write the posts.').message) }
  }
  const total = posts?.totalPosts || plan.rows.length
  const BAR = 'flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3 text-sm'
  const BUTTON = 'inline-flex items-center gap-2 rounded-control bg-ink px-4 py-2 text-sm font-semibold text-white hover:bg-ink-hover disabled:opacity-60'

  let body
  if (!posts || posts.status === 'failed') {
    body = (
      <div className={`${BAR} bg-good-surface text-good-ink`} data-testid="mp-next">
        <span>{posts?.status === 'failed' ? `Writing the posts did not work: ${posts.failure?.message || 'please try again.'}` : `Plan approved. Next, Odito writes each of the ${total} posts: caption, hashtags, the words on the picture and a picture idea. One AI call per post.`}</span>
        <button type="button" onClick={() => run(() => write.mutateAsync(plan.id))} disabled={write.isPending} className={BUTTON} data-testid="mp-write-posts">
          {write.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <PenLine className="h-4 w-4" />}
          {posts?.status === 'failed' ? 'Try again' : 'Write the posts'}
        </button>
      </div>
    )
  } else if (posts.status === 'generating') {
    body = (
      <div className={`${BAR} bg-surface-subtle text-text-soft`} data-testid="mp-writing" role="status">
        <span className="inline-flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin text-indigo" />Writing posts: {posts.writtenPosts} of {total} done…</span>
        <div className="h-1.5 w-40 overflow-hidden rounded-pill bg-track" aria-hidden="true"><div className="h-full bg-indigo transition-all" style={{ width: `${Math.round((posts.writtenPosts / Math.max(total, 1)) * 100)}%` }} /></div>
      </div>
    )
  } else if (posts.status === 'partial') {
    body = (
      <div className={`${BAR} bg-poor-surface text-poor-ink`} data-testid="mp-partial">
        <span>{posts.writtenPosts} of {total} posts are written. The rest stopped: {posts.failure?.message || 'please try again.'}</span>
        <button type="button" onClick={() => run(() => resume.mutateAsync())} disabled={resume.isPending} className={BUTTON} data-testid="mp-resume-posts">
          {resume.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}Write the missing posts
        </button>
      </div>
    )
  } else {
    body = (
      <div className={`${BAR} bg-good-surface text-good-ink`} data-testid="mp-written">
        <span className="inline-flex items-center gap-2"><CheckCircle2 className="h-4 w-4" />{posts.status === 'archived' ? `These ${posts.writtenPosts} posts were replaced by a newer calendar.` : `All ${posts.writtenPosts} posts are written. Check, edit and approve each one in the calendar.`}</span>
        <Link href="/app/social-media/content-calendar" className="inline-flex items-center gap-1.5 font-semibold text-good-ink underline-offset-2 hover:underline" data-testid="mp-open-calendar">Open the calendar<ArrowRight className="h-4 w-4" /></Link>
      </div>
    )
  }
  return (
    <>
      {body}
      {error && <p role="alert" className="border-b border-line bg-poor-surface px-5 py-3 text-sm text-poor-ink" data-testid="mp-write-error">{error}</p>}
    </>
  )
}

export default MonthPlanSection
