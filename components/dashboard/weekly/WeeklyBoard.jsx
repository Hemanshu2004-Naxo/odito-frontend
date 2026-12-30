"use client"

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useProject } from '@/contexts/ProjectContext'
import { usePageHeader } from '@/components/layout/page-header-context'
import { Button } from '@/components/ui/button'
import { useWeeklyPlan, useGenerateWeeklyPlan } from '@/hooks/useWeeklyPlan'
import {
  boardColumns, progressOf, typeMeta, STATUS_META, targetLabel, impactEffortLabel, weekRangeLabel, timezoneLabel, weeklyErrorMessage,
} from '@/lib/weekly/weeklyView'
import { ChevronDown, ListChecks, Video } from 'lucide-react'
import WeeklyTaskDetail from './WeeklyTaskDetail'
import WeeklySettingsPanel from './WeeklySettingsPanel'
import WeeklyVideoPanel from './WeeklyVideoPanel'
import { Pill, Panel, Note } from './parts'

/** A task card that opens like a dropdown: the details expand inside the card (one card open at a time). */
function TaskCard({ task, projectId, openId, onToggle }) {
  const meta = typeMeta(task)
  const status = STATUS_META[task.status] || STATUS_META.suggested
  const open = openId === task.id
  const panelId = `task-panel-${task.id}`
  return (
    <li className={`rounded-[14px] border bg-card ${open ? 'border-text-faint' : 'border-line'}`}>
      <button type="button" onClick={() => onToggle(open ? null : task.id)} aria-expanded={open} aria-controls={panelId}
        className="flex w-full items-start gap-2 p-3 text-left focus-visible:outline-2" data-testid="weekly-task-card">
        <span className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="flex flex-wrap items-center gap-1.5">
            <Pill tone={meta.tone}>{meta.label}</Pill>
            <Pill tone={status.tone}>{status.label}</Pill>
            {task.agent && <Pill tone="violet">In AI Agent</Pill>}
          </span>
          <span className="text-[14px] font-extrabold leading-[1.35] text-foreground">{task.explanation?.title || task.catalogId}</span>
          <span className="text-[12px] text-text-soft">{[targetLabel(task), impactEffortLabel(task.score)].filter(Boolean).join(' · ')}</span>
          {task.verification?.outcome?.text && <span className={`text-[12px] font-bold ${task.verification.status === 'verified' ? 'text-good-ink' : 'text-text-soft'}`}>{task.verification.outcome.text}</span>}
        </span>
        <ChevronDown aria-hidden="true" className={`mt-1 size-4 flex-none text-text-soft transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div id={panelId} className="px-3 pb-3"><WeeklyTaskDetail projectId={projectId} taskId={task.id} /></div>}
    </li>
  )
}

export const BOARD_TABS = Object.freeze([
  { id: 'thisWeek', label: 'This week', empty: 'Nothing left to do this week.', testId: 'col-this-week' },
  { id: 'carried', label: 'Carried over', empty: 'Nothing left from last week.', testId: 'col-carried' },
  { id: 'done', label: 'Done', empty: 'Finished tasks show up here once Odito confirms them.', testId: 'col-done' },
])

/** This week / Carried over / Done as tabs (same pill style as the Backlinks tabs), one list below. */
function BoardTabs({ cols, projectId, openId, onToggle }) {
  const [tab, setTab] = useState('thisWeek')
  const current = BOARD_TABS.find((t) => t.id === tab) || BOARD_TABS[0]
  const tasks = cols[current.id] || []
  const onKey = (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    const i = BOARD_TABS.findIndex((t) => t.id === tab)
    const next = BOARD_TABS[(i + (e.key === 'ArrowRight' ? 1 : BOARD_TABS.length - 1)) % BOARD_TABS.length]
    setTab(next.id)
    document.getElementById(`weekly-tab-${next.id}`)?.focus()
  }
  return (
    <div className="flex flex-col gap-3">
      <div role="tablist" aria-label="Weekly tasks" className="flex flex-wrap gap-1.5" onKeyDown={onKey}>
        {BOARD_TABS.map((t) => {
          const selected = t.id === tab
          return (
            <button key={t.id} id={`weekly-tab-${t.id}`} role="tab" type="button" aria-selected={selected} aria-controls="weekly-tabpanel" tabIndex={selected ? 0 : -1}
              onClick={() => setTab(t.id)} data-testid={`weekly-tab-${t.id}`}
              className={`flex h-10 items-center gap-2 rounded-[12px] border px-4 text-[13px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40 ${selected ? 'border-ink bg-ink text-white' : 'border-line bg-card text-ink hover:border-line-hover'}`}>
              {t.label}
              <span className={`rounded-full px-1.5 text-[11px] font-extrabold tabular-nums ${selected ? 'bg-white/20' : 'bg-track'}`}>{(cols[t.id] || []).length}</span>
            </button>
          )
        })}
      </div>
      <Panel id="weekly-tabpanel" role="tabpanel" aria-labelledby={`weekly-tab-${current.id}`} className="flex flex-col gap-2 p-3" data-testid={current.testId}>
        {tasks.length
          ? <ul className="m-0 flex list-none flex-col gap-2 p-0">{tasks.map((t) => <TaskCard key={t.id} task={t} projectId={projectId} openId={openId} onToggle={onToggle} />)}</ul>
          : <p className="m-0 text-[13px] text-text-soft">{current.empty}</p>}
      </Panel>
    </div>
  )
}

export const VIEW_TABS = Object.freeze([
  { id: 'tasks', label: 'Tasks', Icon: ListChecks },
  { id: 'video', label: 'Video', Icon: Video },
])

/** Tasks / Video: the page's two views (underline tabs, so they read as a level above the task pills). */
function ViewTabs({ view, onChange, taskCount }) {
  const onKey = (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    const i = VIEW_TABS.findIndex((t) => t.id === view)
    const next = VIEW_TABS[(i + 1) % VIEW_TABS.length]
    onChange(next.id)
    document.getElementById(`weekly-view-${next.id}`)?.focus()
  }
  return (
    <div role="tablist" aria-label="This week views" className="flex gap-6 border-b border-line" onKeyDown={onKey}>
      {VIEW_TABS.map(({ id, label, Icon }) => {
        const selected = id === view
        return (
          <button key={id} id={`weekly-view-${id}`} role="tab" type="button" aria-selected={selected} aria-controls={`weekly-view-panel-${id}`} tabIndex={selected ? 0 : -1}
            onClick={() => onChange(id)} data-testid={`weekly-view-${id}`}
            className={`-mb-px flex h-11 items-center gap-2 border-b-2 px-1 text-[14px] font-extrabold transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40 ${selected ? 'border-ink text-ink' : 'border-transparent text-text-soft hover:text-ink'}`}>
            <Icon aria-hidden="true" className="size-4" />
            {label}
            {id === 'tasks' && <span className={`rounded-full px-1.5 text-[11px] font-extrabold tabular-nums ${selected ? 'bg-ink text-white' : 'bg-track'}`}>{taskCount}</span>}
          </button>
        )
      })}
    </div>
  )
}

export default function WeeklyBoard() {
  const { activeProject } = useProject()
  const projectId = activeProject?._id
  const q = useWeeklyPlan(projectId)
  const generate = useGenerateWeeklyPlan(projectId)
  const [openId, setOpenId] = useState(null)
  const [view, setView] = useState('tasks')
  const data = q.data
  const cols = useMemo(() => boardColumns(data?.tasks || [], data?.previous?.openTasks || []), [data])
  const progress = progressOf(data?.tasks || [])
  // Nothing this week AND nothing open from last week: the board would only show empty tabs.
  const emptyPlan = !!data?.plan && !(data?.tasks || []).length && !cols.carried.length && !cols.hidden.length
  const range = weekRangeLabel(data?.periodStart, data?.periodEnd, data?.timezone)
  const tz = timezoneLabel(data?.timezone)

  const header = useMemo(() => ({
    title: 'This week',
    breadcrumb: [{ label: 'Dashboard', href: '/app/dashboard' }, { label: 'This week', current: true }],
    meta: range ? <span className="text-[12.5px] text-text-soft" data-testid="weekly-range">{range}{tz ? ` · ${tz}` : ''}</span> : null,
    actions: <Button asChild variant="outline" size="lg"><Link href="/app/weekly/history">Past weeks</Link></Button>,
  }), [range, tz])
  usePageHeader(header)

  if (!projectId) return <main className="mx-auto w-full max-w-[1280px] p-6"><Note>Select a project to see its weekly tasks.</Note></main>

  return (
    <main className="mx-auto flex w-full max-w-[1280px] flex-col gap-4 p-4 sm:p-6">
      {q.isLoading && <p className="text-[13px] text-text-soft">Loading this week…</p>}
      {q.isError && <Note tone="poor">{weeklyErrorMessage(q.error)}</Note>}
      {data && !data.plan && (
        <Panel className="flex flex-col items-start gap-3 p-5" data-testid="weekly-empty">
          <h2 className="m-0 text-[16px] font-extrabold">No plan for this week yet</h2>
          <p className="m-0 text-[13px] text-text-soft">Odito makes this plan for you as soon as your site audit finishes, picking a few high-value tasks from your audit, rankings, Search Console and Business Profile data. You can also create it now. Nothing changes on your site until you approve it.</p>
          {generate.isError && <Note tone="poor">{weeklyErrorMessage(generate.error)}</Note>}
          <Button onClick={() => generate.mutate()} disabled={generate.isPending}>{generate.isPending ? 'Creating…' : 'Generate now'}</Button>
        </Panel>
      )}
      {data?.plan && emptyPlan && (
        // A plan with no tasks says why (the plan's own notes, written from the data it read) and can be checked again:
        // an empty week is rebuilt on request, so a new audit or newly connected data can still fill it.
        <Panel className="flex flex-col items-start gap-3 p-5" data-testid="weekly-no-tasks">
          <h2 className="m-0 text-[16px] font-extrabold">No tasks this week</h2>
          {(data.plan.notes || []).length
            ? (data.plan.notes || []).map((n) => <Note key={n.code}>{n.text}</Note>)
            : <p className="m-0 text-[13px] text-text-soft">Odito found nothing in this week&apos;s data that fits a weekly task.</p>}
          {generate.isError && <Note tone="poor">{weeklyErrorMessage(generate.error)}</Note>}
          <Button variant="outline" onClick={() => generate.mutate()} disabled={generate.isPending}>{generate.isPending ? 'Checking…' : 'Check again'}</Button>
        </Panel>
      )}
      {data?.plan && !emptyPlan && (
        <>
          <Panel className="flex flex-col gap-2 p-4" data-testid="weekly-progress">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-[14px] font-extrabold">{progress.label}</span>
              <span className="text-[12px] text-text-soft">{progress.started ? `${progress.started} in progress` : ''}</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-track" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress.percent} aria-label="Weekly progress">
              <div className="h-full rounded-full bg-good" style={{ width: `${progress.percent}%` }} />
            </div>
            {(data.plan.notes || []).map((n) => <Note key={n.code}>{n.text}</Note>)}
          </Panel>
          <ViewTabs view={view} onChange={setView} taskCount={cols.thisWeek.length + cols.carried.length + cols.done.length + cols.hidden.length} />
          {view === 'tasks' ? (
            <div id="weekly-view-panel-tasks" role="tabpanel" aria-labelledby="weekly-view-tasks" className="flex flex-col gap-4">
              <BoardTabs cols={cols} projectId={projectId} openId={openId} onToggle={setOpenId} />
              {cols.hidden.length > 0 && (
                <details className="rounded-section border border-line bg-card p-3" data-testid="weekly-hidden">
                  <summary className="cursor-pointer text-[13px] font-extrabold">Skipped and snoozed ({cols.hidden.length})</summary>
                  <ul className="mt-3 flex list-none flex-col gap-2 p-0">{cols.hidden.map((t) => <TaskCard key={t.id} task={t} projectId={projectId} openId={openId} onToggle={setOpenId} />)}</ul>
                </details>
              )}
            </div>
          ) : (
            <div id="weekly-view-panel-video" role="tabpanel" aria-labelledby="weekly-view-video">
              {data.plan.status === 'ready'
                ? <WeeklyVideoPanel projectId={projectId} />
                : <Panel className="p-5"><p className="m-0 text-[13px] text-text-soft">The video can be made once this week&apos;s plan is ready.</p></Panel>}
            </div>
          )}
        </>
      )}
      {data && <WeeklySettingsPanel projectId={projectId} timezoneLabel={tz} />}
    </main>
  )
}
