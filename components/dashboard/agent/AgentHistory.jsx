"use client"

import { useRef, useState } from 'react'
import { Undo2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet'
import { SegmentedControl } from '@/components/ui/segmented-control'
import { useAgentRuns, useAgentChanges, useUndoChange } from '@/hooks/useAgent'
import { agentErrorMessage } from '@/lib/agent/agentErrors'
import { runStatusView, changeStatusView, changeMeta, changeOutcome, canUndo, changeValueText, shortDate, pagePath } from '@/lib/agent/agentView'
import { Pill, LoadingRows, ErrorNote, EmptyNote, ConfirmDialog, ValueBox, SourceTag } from './parts'

function RunList({ projectId, currentRunId, onSelect }) {
  const [page, setPage] = useState(1)
  const q = useAgentRuns(projectId, { page, limit: 10 })
  const runs = q.data?.data?.runs || []
  const total = q.data?.data?.total || 0
  if (q.isLoading) return <LoadingRows label="Loading runs" />
  if (q.isError && !q.data) return <ErrorNote message={agentErrorMessage(q.error, 'Could not load past runs.')} onRetry={() => q.refetch()} />
  if (!runs.length) return <EmptyNote title="No runs yet">Start the agent from the chat to see its runs here.</EmptyNote>
  return (
    <div className="flex flex-col">
      <ul className="m-0 list-none p-0">
        {runs.map((r) => {
          const v = runStatusView(r)
          const label = r.task?.kind === 'custom' ? r.task.text : 'Fix my most important SEO issues'
          return (
            <li key={r.id} className="border-t border-line-subtle">
              <button type="button" onClick={() => onSelect(r.id)} aria-current={r.id === currentRunId ? 'true' : undefined} className={`flex w-full flex-col gap-1 px-4 py-3 text-left hover:bg-row-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-indigo/40 ${r.id === currentRunId ? 'bg-surface-subtle' : ''}`}>
                <span className="flex flex-wrap items-center gap-2"><Pill tone={v.tone}>{v.label}</Pill><span className="text-[12px] text-text-faint">{shortDate(r.createdAt)}</span></span>
                <span className="line-clamp-2 text-[13px] font-semibold text-foreground">{label}</span>
                <span className="text-[12px] text-text-soft">{r.proposalIds?.length || 0} proposals · {r.counters?.toolCalls || 0} actions</span>
              </button>
            </li>
          )
        })}
      </ul>
      {total > page * 10 && <Button variant="outline" size="sm" className="m-4 self-start" onClick={() => setPage((p) => p + 1)}>Show older runs</Button>}
    </div>
  )
}

function ChangeRow({ projectId, change }) {
  const undo = useUndoChange(projectId)
  const [confirm, setConfirm] = useState(false)
  const undoRef = useRef(null)
  const [error, setError] = useState(null)
  const meta = changeMeta(change)
  const s = changeStatusView(change.status)
  const outcome = ['rolled_back', 'rollback_conflict', 'failed', 'apply_uncertain'].includes(change.status) ? changeOutcome(change) : null
  const doUndo = () => {
    setError(null)
    undo.mutate(change.id, { onSuccess: () => setConfirm(false), onError: (e) => { setConfirm(false); setError(agentErrorMessage(e)) } })
  }
  return (
    <li className="flex flex-col gap-1.5 border-t border-line-subtle px-4 py-3">
      <span className="flex flex-wrap items-center justify-between gap-2">
        <strong className="text-[13px]">{meta.label} · {pagePath(change.target?.url)}</strong>
        <Pill tone={s.tone}>{s.label}</Pill>
      </span>
      <span className="flex flex-wrap items-center gap-2 text-[12px] text-text-soft">
        <SourceTag>{meta.source}</SourceTag>
        <span>Proposed {shortDate(change.createdAt)}</span>
        {change.approval?.at && <span>· approved by you {shortDate(change.approval.at)}</span>}
        {change.executedAt && <span>· applied {shortDate(change.executedAt)}</span>}
      </span>
      {outcome && <p role="status" className={`m-0 text-[12.5px] font-bold ${outcome.tone === 'good' ? 'text-good-ink' : 'text-poor-ink'}`}>{outcome.text}</p>}
      {canUndo(change) && <Button ref={undoRef} size="sm" variant="outline" className="self-start" onClick={() => setConfirm(true)} disabled={undo.isPending}><Undo2 className="size-4" aria-hidden="true" />Undo</Button>}
      {error && <p role="alert" className="m-0 text-[12.5px] font-bold text-poor-ink">{error}</p>}
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={`Undo this ${meta.short.toLowerCase()} change?`}
        description={`This puts the earlier value back on ${pagePath(change.target?.url)}. If the page was edited since, nothing is changed and you are told why.`}
        confirmLabel={undo.isPending ? 'Undoing…' : 'Undo change'}
        confirmTone="danger"
        busy={undo.isPending}
        onConfirm={doUndo}
        returnFocusRef={undoRef}
      >
        <div className="grid gap-2.5 sm:grid-cols-2">
          <ValueBox label="Now on the page" value={changeValueText(change, change.afterObserved ?? change.after)} />
          <ValueBox label="Will be restored" value={changeValueText(change, change.before)} tone="new" />
        </div>
      </ConfirmDialog>
    </li>
  )
}

function ChangeLog({ projectId }) {
  const [page, setPage] = useState(1)
  const q = useAgentChanges(projectId, { page, limit: 20 })
  const items = q.data?.data?.items || []
  const total = q.data?.data?.total || 0
  if (q.isLoading) return <LoadingRows label="Loading the change log" />
  if (q.isError && !q.data) return <ErrorNote message={agentErrorMessage(q.error, 'Could not load the change log.')} onRetry={() => q.refetch()} />
  if (!items.length) return <EmptyNote title="No changes yet">Proposals the agent makes, and what happened to them, are listed here.</EmptyNote>
  return (
    <div className="flex flex-col">
      <ul className="m-0 list-none p-0">{items.map((c) => <ChangeRow key={c.id} projectId={projectId} change={c} />)}</ul>
      {total > page * 20 && <Button variant="outline" size="sm" className="m-4 self-start" onClick={() => setPage((p) => p + 1)}>Show older changes</Button>}
    </div>
  )
}

/** Design: "Task history" -> past runs and the full change log (with Undo). */
export default function AgentHistory({ projectId, open, onOpenChange, currentRunId, onSelectRun }) {
  const [tab, setTab] = useState('runs')
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full max-w-[480px] overflow-y-auto p-0 sm:max-w-[480px]">
        <SheetHeader className="border-b border-line px-4 py-4">
          <SheetTitle>Task history</SheetTitle>
          <SheetDescription>Every run and every change the agent proposed. Applied changes can be undone.</SheetDescription>
          <SegmentedControl label="History view" value={tab} onChange={setTab} options={[{ value: 'runs', label: 'Runs' }, { value: 'changes', label: 'Change log' }]} />
        </SheetHeader>
        {tab === 'runs'
          ? <RunList projectId={projectId} currentRunId={currentRunId} onSelect={(id) => { onSelectRun(id); onOpenChange(false) }} />
          : <ChangeLog projectId={projectId} />}
      </SheetContent>
    </Sheet>
  )
}
