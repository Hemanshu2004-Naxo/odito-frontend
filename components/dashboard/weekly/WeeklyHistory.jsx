"use client"

import { useMemo } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useProject } from '@/contexts/ProjectContext'
import { usePageHeader } from '@/components/layout/page-header-context'
import { useWeeklyHistory, useWeeklyPlanById } from '@/hooks/useWeeklyPlan'
import { weekRangeLabel, progressOf, typeMeta, STATUS_META, targetLabel, weeklyErrorMessage } from '@/lib/weekly/weeklyView'
import { Pill, Panel, Note } from './parts'

function WeekDetail({ projectId, planId }) {
  const q = useWeeklyPlanById(projectId, planId)
  if (q.isLoading) return <p className="text-[13px] text-text-soft">Loading the week…</p>
  if (q.isError) return <Note tone="poor">{weeklyErrorMessage(q.error)}</Note>
  const { plan, tasks = [] } = q.data || {}
  if (!plan) return null
  const progress = progressOf(tasks)
  return (
    <Panel className="flex flex-col gap-3 p-4" data-testid="week-detail">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="m-0 text-[16px] font-extrabold">{weekRangeLabel(plan.periodStart, plan.periodEnd, plan.timezone)}</h2>
        <span className="text-[13px] font-bold">{progress.label}</span>
      </div>
      {(plan.notes || []).map((n) => <Note key={n.code}>{n.text}</Note>)}
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {tasks.map((t) => {
          const st = STATUS_META[t.status] || STATUS_META.suggested
          return (
            <li key={t.id} className="flex flex-col gap-1 rounded-[12px] border border-line p-3">
              <span className="flex flex-wrap gap-1.5"><Pill tone={typeMeta(t).tone}>{typeMeta(t).label}</Pill><Pill tone={st.tone}>{st.label}</Pill></span>
              <span className="text-[14px] font-extrabold">{t.explanation?.title || t.catalogId}</span>
              <span className="text-[12px] text-text-soft">{targetLabel(t)}{t.skip?.reason ? ` · skipped: ${t.skip.reason.replaceAll('_', ' ')}` : ''}</span>
              {t.verification?.outcome?.text && <span className="text-[12px] font-bold text-good-ink">{t.verification.outcome.text}</span>}
            </li>
          )
        })}
      </ul>
      {plan.cost?.dataforseoUsd > 0 && <p className="m-0 text-[12px] text-text-soft">Keyword checks for this plan cost ${plan.cost.dataforseoUsd.toFixed(4)}.</p>}
    </Panel>
  )
}

export default function WeeklyHistory() {
  const { activeProject } = useProject()
  const projectId = activeProject?._id
  const params = useSearchParams()
  const planId = params?.get('plan') || null
  const q = useWeeklyHistory(projectId)
  const header = useMemo(() => ({
    title: 'Past weeks',
    breadcrumb: [{ label: 'Dashboard', href: '/app/dashboard' }, { label: 'This week', href: '/app/weekly' }, { label: 'Past weeks', current: true }],
  }), [])
  usePageHeader(header)
  if (!projectId) return <main className="mx-auto w-full max-w-[1280px] p-6"><Note>Select a project to see its past weeks.</Note></main>
  const items = q.data?.items || []
  return (
    <main className="mx-auto grid w-full max-w-[1280px] grid-cols-1 gap-4 p-4 sm:p-6 @min-[900px]/main:grid-cols-[320px_1fr]">
      <Panel className="flex flex-col gap-2 p-3" data-testid="weeks-list">
        <h2 className="m-0 text-[14px] font-extrabold">Weeks</h2>
        {q.isLoading && <p className="m-0 text-[12.5px] text-text-soft">Loading…</p>}
        {q.isError && <Note tone="poor">{weeklyErrorMessage(q.error)}</Note>}
        {!q.isLoading && !items.length && <p className="m-0 text-[12.5px] text-text-soft">No plans yet.</p>}
        <ul className="m-0 flex list-none flex-col gap-1 p-0">
          {items.map((p) => (
            <li key={p.id}>
              <Link href={`/app/weekly/history?plan=${encodeURIComponent(p.id)}`} aria-current={p.id === planId ? 'page' : undefined}
                className={`flex items-center justify-between rounded-[10px] px-2.5 py-2 text-[13px] ${p.id === planId ? 'bg-track font-extrabold' : 'hover:bg-track'}`}>
                <span>{weekRangeLabel(p.periodStart, p.periodEnd, p.timezone)}</span>
                <span className="text-[12px] text-text-soft">{p.status === 'ready' ? `${p.counts?.total ?? 0} tasks` : p.status}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Panel>
      {planId ? <WeekDetail projectId={projectId} planId={planId} /> : <Panel className="p-4"><p className="m-0 text-[13px] text-text-soft">Choose a week to see what was done.</p></Panel>}
    </main>
  )
}
