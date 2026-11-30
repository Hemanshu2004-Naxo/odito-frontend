"use client"

import { useCallback, useRef, useState } from 'react'
import { ArrowLeft, Check, ChevronRight, Minus, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { StatBox, StatGrid } from '@/components/ui/stat-box'
import { useAgentChanges, useAgentChangeCounts, useUndoChange } from '@/hooks/useAgent'
import { agentErrorMessage } from '@/lib/agent/agentErrors'
import {
  LOG_FILTERS, changeToolMeta, changeStatusView, changeOutcome, changeTimeline, canUndo, valueText, shortDate, pagePath, changesCsv,
} from '@/lib/agent/agentView'
import AgentShell from './AgentShell'
import { Card, Pill, LoadingRows, ErrorNote, EmptyNote, TableHead } from './parts'

const COLS = 'md:grid-cols-[150px_minmax(0,1.2fr)_minmax(0,1.8fr)_130px_90px_110px]'
const PAGE = 20
const TL_ICON = { good: Check, poor: X, violet: ArrowLeft, info: Minus, muted: Minus }
const TL_BG = { good: 'bg-good', poor: 'bg-poor', violet: 'bg-accent-violet', info: 'bg-blue', muted: 'bg-text-faint' }

function LogRow({ projectId, change, defaultOpen }) {
  const undo = useUndoChange(projectId)
  const [open, setOpen] = useState(defaultOpen)
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState(null)
  const undoRef = useRef(null)
  const meta = changeToolMeta(change.tool)
  const s = changeStatusView(change.status)
  const outcome = changeOutcome(change)
  const before = valueText(change.before)
  const after = valueText(change.after)
  const doUndo = () => {
    setError(null)
    undo.mutate(change.id, {
      onSuccess: () => { setConfirming(false); setOpen(true) },
      onError: (e) => { setConfirming(false); setError(agentErrorMessage(e)); setOpen(true) },
    })
  }
  const detailId = `log-${change.id}`
  return (
    <div className={`border-t border-line-subtle ${open ? 'bg-row-hover' : ''}`} data-testid="log-row">
      <div role="row" className={`grid gap-2 px-4 py-3 text-[13px] leading-[1.45] md:items-center md:gap-3 ${COLS}`}>
        <span role="cell">
          <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-controls={detailId} className="flex items-center gap-2 text-left focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40">
            <ChevronRight aria-hidden="true" className={`size-[13px] flex-none text-text-soft transition-transform motion-reduce:transition-none ${open ? 'rotate-90' : ''}`} strokeWidth={2.4} />
            <span className="flex flex-col"><strong>{shortDate(change.createdAt)}</strong><span className="text-[11.5px] text-text-soft">{meta.source}</span></span>
          </button>
        </span>
        <span role="cell" className="flex min-w-0 flex-col"><strong>{meta.label}</strong><span className="truncate text-indigo" title={change.target?.url}>{pagePath(change.target?.url)}</span></span>
        <span role="cell" className="flex min-w-0 flex-col gap-0.5">
          <span className="line-clamp-2 break-words text-text-soft line-through decoration-text-faint">{before || '(empty)'}</span>
          <span className="line-clamp-2 break-words font-semibold text-good-ink">{after || '(empty)'}</span>
        </span>
        <span role="cell"><Pill tone={s.tone}>{s.label}</Pill></span>
        <span role="cell" className="text-text-strong">{change.approval?.at ? 'You' : '–'}</span>
        <span role="cell">
          {canUndo(change) && !confirming && <Button ref={undoRef} size="sm" variant="outline" disabled={undo.isPending} onClick={() => setConfirming(true)}>{undo.isPending ? 'Undoing…' : 'Undo'}</Button>}
          {change.status === 'rollback_conflict' && <span className="text-[12px] font-bold text-poor-ink">Undo blocked</span>}
        </span>
      </div>
      {confirming && (
        <div role="group" aria-label="Confirm undo" className="mx-4 mb-3 flex flex-wrap items-center gap-2 rounded-[12px] border border-fair-border bg-fair-surface-soft px-3.5 py-2.5 text-[13px]">
          <span className="min-w-[200px] flex-1"><strong>This will restore exactly:</strong> <code className="whitespace-pre-wrap break-words rounded bg-card px-1.5 py-0.5 font-mono text-[12px]">{before || '(empty)'}</code></span>
          <Button size="sm" className="bg-poor text-white hover:brightness-95" disabled={undo.isPending} onClick={doUndo}>Confirm undo</Button>
          <Button size="sm" variant="outline" disabled={undo.isPending} onClick={() => { setConfirming(false); undoRef.current?.focus() }}>Cancel</Button>
        </div>
      )}
      {open && (
        <div id={detailId} className="flex flex-col gap-2.5 px-4 pb-4 md:pl-[38px]">
          <ol className="m-0 flex list-none flex-wrap gap-x-6 gap-y-2 p-0" aria-label="History">
            {changeTimeline(change).map((t, i) => {
              const Icon = TL_ICON[t.tone] || Minus
              return (
                <li key={`${t.status}-${i}`} className="flex items-start gap-2">
                  <span aria-hidden="true" className={`mt-0.5 flex size-[18px] flex-none items-center justify-center rounded-full text-white ${TL_BG[t.tone] || TL_BG.muted}`}><Icon className="size-[11px]" strokeWidth={3.2} /></span>
                  <span className="flex flex-col"><strong className="text-[12.5px]">{t.label}</strong><span className="text-[11.5px] text-text-soft">{[t.detail, shortDate(t.at)].filter(Boolean).join(' · ')}</span></span>
                </li>
              )
            })}
          </ol>
          {outcome && <span className={`rounded-[10px] border px-3 py-2 text-[12.5px] ${outcome.tone === 'poor' ? 'border-poor-border bg-poor-surface-soft text-poor-ink' : outcome.tone === 'fair' ? 'border-fair-border bg-fair-surface-soft' : 'border-line-subtle bg-zebra'}`}>{outcome.text}</span>}
          {change.reason && <span className="text-[12.5px] text-text-soft"><strong className="text-text-strong">Why the agent proposed it: </strong>{change.reason}</span>}
          {error && <span role="alert" className="text-[12.5px] font-bold text-poor-ink">{error}</span>}
        </div>
      )}
    </div>
  )
}

function ChangeLogBody({ projectId, filter, setFilter, onRows }) {
  const [limit, setLimit] = useState(PAGE)
  const { counts } = useAgentChangeCounts(projectId, LOG_FILTERS.map((f) => f.key))
  const q = useAgentChanges(projectId, { status: filter === 'all' ? undefined : filter, page: 1, limit })
  const items = q.data?.data?.items || []
  const total = q.data?.data?.total || 0
  onRows(items)
  const f = LOG_FILTERS.find((x) => x.key === filter) || LOG_FILTERS[0]
  return (
    <>
      <StatGrid label="Key numbers">
        {LOG_FILTERS.map((x) => (
          <StatBox key={x.key} label={x.label} value={counts[x.key] ?? '–'} sub={x.sub} accent={x.accent} valueClassName={x.valueClass}
            onClick={() => { setFilter(filter === x.key && x.key !== 'all' ? 'all' : x.key); setLimit(PAGE) }}
            pressed={filter === x.key} tag={filter === x.key ? 'Showing' : undefined} testId={`log-kpi-${x.key}`} />
        ))}
      </StatGrid>
      <Card aria-labelledby="log-title">
        <div className="flex flex-col gap-0.5 px-4 pb-3 pt-4">
          <h2 id="log-title" className="m-0 text-[18px] font-extrabold">{f.label}{q.data ? ` · ${total}` : ''}</h2>
          <span className="text-[12.5px] text-text-soft">Newest first · open a row to see its full history</span>
        </div>
        {q.isLoading && <LoadingRows label="Loading the change log" rows={5} />}
        {q.isError && !q.data && <ErrorNote message={agentErrorMessage(q.error, 'Could not load the change log.')} onRetry={() => q.refetch()} />}
        {q.isError && q.data && <p role="status" className="m-0 px-4 pb-2 text-[12px] font-bold text-fair-ink">Could not refresh just now; showing the last loaded list.</p>}
        {q.data && !items.length && <EmptyNote>{filter === 'all' ? 'No changes yet. What the agent proposes, and what happened to each, is listed here.' : 'No changes with this status.'}</EmptyNote>}
        {items.length > 0 && (
          <div role="table" aria-label="Change log">
            <TableHead cols={['When', 'Change', 'Before → after', 'Status', 'Approved by', '']} className={COLS} />
            {items.map((c, i) => <LogRow key={c.id} projectId={projectId} change={c} defaultOpen={i === 0} />)}
          </div>
        )}
        {total > items.length && <Button variant="outline" size="sm" className="m-4" disabled={q.isFetching} onClick={() => setLimit((l) => Math.min(l + PAGE, 50))}>{limit >= 50 ? 'Showing the 50 newest' : 'Show older changes'}</Button>}
      </Card>
      <p className="m-0 text-[12.5px] text-text-soft">Undo checks the live value first. If someone edited the page after the agent&apos;s change, undo is stopped so it can&apos;t overwrite their edit.</p>
    </>
  )
}

/** /app/agent/changes (design frame 3). Export CSV saves the rows currently loaded. */
export default function AgentChangeLogPage() {
  const [filter, setFilter] = useState('all')
  const rowsRef = useRef([])
  const onRows = useCallback((rows) => { rowsRef.current = rows }, [])
  const exportCsv = () => {
    const blob = new Blob([changesCsv(rowsRef.current)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = `agent-change-log-${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(a); a.click(); a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return (
    <AgentShell section="changes" description={'Every change the agent proposed on {host}\nThe change history is kept'} action="export" onExport={exportCsv}>
      {({ projectId }) => <ChangeLogBody projectId={projectId} filter={filter} setFilter={setFilter} onRows={onRows} />}
    </AgentShell>
  )
}
