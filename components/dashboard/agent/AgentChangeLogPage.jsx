"use client"

import { useCallback, useRef, useState } from 'react'
import { ArrowLeft, Check, ChevronRight, Minus, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { StatBox, StatGrid } from '@/components/ui/stat-box'
import { useAgentChanges, useAgentChangeCounts, useUndoChange, useReapplyChange } from '@/hooks/useAgent'
import { agentErrorMessage } from '@/lib/agent/agentErrors'
import {
  LOG_FILTERS, changeMeta, changeStatusView, changeOutcome, changeTimeline, canUndo, canReapply, changeValueText, shortDate, changesCsv,
} from '@/lib/agent/agentView'
import AgentShell from './AgentShell'
import { Card, Pill, LoadingRows, ErrorNote, EmptyNote, TableHead } from './parts'

const COLS = 'md:grid-cols-[150px_minmax(0,1.2fr)_minmax(0,1.8fr)_130px_90px_110px]'
const PAGE = 20
const TL_ICON = { good: Check, poor: X, violet: ArrowLeft, info: Minus, muted: Minus }
const TL_BG = { good: 'bg-good', poor: 'bg-poor', violet: 'bg-accent-violet', info: 'bg-blue', muted: 'bg-text-faint' }

function LogRow({ projectId, change, defaultOpen }) {
  const undo = useUndoChange(projectId)
  const reapply = useReapplyChange(projectId)
  const [open, setOpen] = useState(defaultOpen)
  const [confirming, setConfirming] = useState(false)
  const [confirmingReapply, setConfirmingReapply] = useState(false)
  const [error, setError] = useState(null)
  const undoRef = useRef(null)
  const reapplyRef = useRef(null)
  const meta = changeMeta(change)
  const s = changeStatusView(change.status)
  const outcome = changeOutcome(change)
  const before = changeValueText(change, change.before)
  const after = changeValueText(change, change.after)
  const doUndo = () => {
    setError(null)
    undo.mutate(change.id, {
      onSuccess: () => { setConfirming(false); setOpen(true) },
      onError: (e) => { setConfirming(false); setError(agentErrorMessage(e)); setOpen(true) },
    })
  }
  // Nothing is sent until the person confirms; the server re-reads the live value and stops if the page was edited.
  const doReapply = () => {
    setError(null)
    reapply.mutate(change.id, {
      onSuccess: () => { setConfirmingReapply(false); setOpen(true) },
      onError: (e) => { setConfirmingReapply(false); setError(agentErrorMessage(e, 'The change could not be reapplied. Nothing was changed.')); setOpen(true) },
    })
  }
  const reapplyButton = (props) => (
    <Button size="sm" variant="outline" disabled={reapply.isPending} onClick={() => { setError(null); setConfirmingReapply(true) }} {...props}>
      {reapply.isPending ? 'Reapplying…' : 'Reapply'}
    </Button>
  )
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
        <span role="cell" className="flex min-w-0 flex-col">
          <strong>{meta.label}</strong>
          {/* The full address, wrapped (never cut), opening the live page or image in a new tab. */}
          {change.target?.url
            ? <a href={change.target.url} target="_blank" rel="noopener noreferrer" className="break-all text-indigo underline-offset-2 hover:underline" data-testid="log-url">{change.target.url}</a>
            : <span className="text-text-soft">–</span>}
        </span>
        <span role="cell" className="flex min-w-0 flex-col gap-0.5">
          <span className="line-clamp-2 break-words text-text-soft line-through decoration-text-faint">{before || '(empty)'}</span>
          <span className="line-clamp-2 break-words font-semibold text-good-ink">{after || '(empty)'}</span>
        </span>
        <span role="cell"><Pill tone={s.tone}>{s.label}</Pill></span>
        <span role="cell" className="text-text-strong">{change.approval?.at ? 'You' : '–'}</span>
        <span role="cell">
          {canUndo(change) && !confirming && <Button ref={undoRef} size="sm" variant="outline" disabled={undo.isPending} onClick={() => setConfirming(true)}>{undo.isPending ? 'Undoing…' : 'Undo'}</Button>}
          {change.status === 'rollback_conflict' && <span className="text-[12px] font-bold text-poor-ink">Undo blocked</span>}
          {canReapply(change) && !confirmingReapply && reapplyButton({ ref: reapplyRef, 'data-testid': 'log-reapply' })}
        </span>
      </div>
      {confirming && (
        <div role="group" aria-label="Confirm undo" className="mx-4 mb-3 flex flex-wrap items-center gap-2 rounded-[12px] border border-fair-border bg-fair-surface-soft px-3.5 py-2.5 text-[13px]">
          <span className="min-w-[200px] flex-1"><strong>This will restore exactly:</strong> <code className="whitespace-pre-wrap break-words rounded bg-card px-1.5 py-0.5 font-mono text-[12px]">{before || '(empty)'}</code></span>
          <Button size="sm" className="bg-poor text-white hover:brightness-95" disabled={undo.isPending} onClick={doUndo}>Confirm undo</Button>
          <Button size="sm" variant="outline" disabled={undo.isPending} onClick={() => { setConfirming(false); undoRef.current?.focus() }}>Cancel</Button>
        </div>
      )}
      {confirmingReapply && (
        <div role="group" aria-label="Confirm reapply" className="mx-4 mb-3 flex flex-wrap items-center gap-2 rounded-[12px] border border-fair-border bg-fair-surface-soft px-3.5 py-2.5 text-[13px]">
          <span className="min-w-[200px] flex-1">
            <strong>This will write again exactly:</strong> <code className="whitespace-pre-wrap break-words rounded bg-card px-1.5 py-0.5 font-mono text-[12px]">{after || '(empty)'}</code>
            <span className="mt-1 block text-[12px] text-text-soft">The live value is checked first. If someone edited the page after the undo, nothing is overwritten.</span>
          </span>
          <Button size="sm" disabled={reapply.isPending} onClick={doReapply}>{reapply.isPending ? 'Reapplying…' : 'Confirm reapply'}</Button>
          <Button size="sm" variant="outline" disabled={reapply.isPending} onClick={() => { setConfirmingReapply(false); reapplyRef.current?.focus() }}>Cancel</Button>
        </div>
      )}
      {open && (
        <div id={detailId} className="flex flex-col gap-2.5 px-4 pb-4 md:pl-[38px]">
          <div className="flex flex-col gap-2 rounded-[10px] border border-line-subtle bg-card px-3 py-2.5 text-[12.5px]" data-testid="log-what-changed">
            <strong className="text-text-strong">What changed</strong>
            <span className="flex flex-col gap-0.5">
              <span className="text-[11.5px] font-bold uppercase tracking-wide text-text-soft">{change.tool === 'image_alt' ? 'Image' : 'Page'}</span>
              {change.target?.url
                ? <a href={change.target.url} target="_blank" rel="noopener noreferrer" className="break-all text-indigo underline-offset-2 hover:underline">{change.target.url}</a>
                : <span>–</span>}
            </span>
            <span className="flex flex-col gap-0.5">
              <span className="text-[11.5px] font-bold uppercase tracking-wide text-text-soft">Before</span>
              <span className="whitespace-pre-wrap break-words text-text-soft">{before || '(empty)'}</span>
            </span>
            <span className="flex flex-col gap-0.5">
              <span className="text-[11.5px] font-bold uppercase tracking-wide text-text-soft">After</span>
              <span className="whitespace-pre-wrap break-words font-semibold text-good-ink">{after || '(empty)'}</span>
            </span>
          </div>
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
          {canReapply(change) && !confirmingReapply && (
            <span className="flex flex-wrap items-center gap-2 text-[12.5px] text-text-soft">
              {reapplyButton({ 'aria-label': 'Reapply the agent’s change', 'data-testid': 'log-reapply-detail' })}
              Put the agent&apos;s value back on the live page.
            </span>
          )}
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
