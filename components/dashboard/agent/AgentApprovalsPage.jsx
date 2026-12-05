"use client"

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { StatBox, StatGrid } from '@/components/ui/stat-box'
import { useAgentChanges, useApproveChange, useRejectChange, useStartAgentRun } from '@/hooks/useAgent'
import { agentErrorMessage } from '@/lib/agent/agentErrors'
import { RISK_GROUPS, changeRisk, changeMeta, changeOutcome, isBlocked, changeValueText, pagePath, isWixChange, writeVia, batchApprovalList, BATCH_RISKS } from '@/lib/agent/agentView'
import AgentShell from './AgentShell'
import ReviewDraftsPanel from './ReviewDraftsPanel'
import { Card, ConfirmDialog, ValueBox, LoadingRows, ErrorNote, EmptyNote, TableHead } from './parts'

const COLS = 'md:grid-cols-[minmax(0,1.3fr)_minmax(0,1.2fr)_minmax(0,1.4fr)_60px_minmax(170px,auto)]'
const BLOCKED_DAYS = 7

/** One proposal row: Change / Before / After / Undo / Approve + Reject (Approve confirms the exact value first). */
function ProposalRow({ projectId, change, locked, onLocked, onRepropose, reproposing, onNote }) {
  const approve = useApproveChange(projectId)
  const reject = useRejectChange(projectId)
  const [confirm, setConfirm] = useState(false)
  const [error, setError] = useState(null)
  const [outcome, setOutcome] = useState(null)
  const ref = useRef(null)
  const meta = changeMeta(change)
  const blocked = isBlocked(change)
  const human = change.review?.humanRequired === true
  const pending = approve.isPending || reject.isPending
  const doApprove = () => {
    setError(null)
    approve.mutate(change.id, {
      onSuccess: (res) => {
        setConfirm(false)
        const o = changeOutcome(res?.data) || { tone: 'good', text: 'Approved.' }
        setOutcome(o)
        // The row leaves the list on the refetch, so the result is repeated in the page note.
        onNote?.(`${meta.label} on ${pagePath(change.target?.url)}: ${o.text}`)
      },
      onError: (e) => { setConfirm(false); setError(agentErrorMessage(e)) },
    })
  }
  const doReject = () => { setError(null); reject.mutate(change.id, { onError: (e) => setError(agentErrorMessage(e)) }) }
  const bg = blocked ? 'bg-poor-surface-soft' : human && locked ? 'bg-fair-surface-soft' : ''
  return (
    <div role="row" data-testid="proposal-row" className={`grid gap-2 border-t border-line-subtle px-4 py-3 text-[13px] leading-[1.45] md:items-center md:gap-3 ${COLS} ${bg}`}>
      <span role="cell" className="flex min-w-0 flex-col gap-0.5">
        <strong>{meta.label}{human ? ' · human review' : ''}</strong>
        <a href={change.target?.url} target="_blank" rel="noopener noreferrer" className="relative truncate text-indigo hover:underline" title={change.target?.url}>{pagePath(change.target?.url)}<span className="sr-only"> (opens the live page)</span></a>
        <code className="font-mono text-[11px] text-text-faint">{change.tool}</code>
      </span>
      <span role="cell" className={`whitespace-pre-wrap break-words ${blocked ? 'font-bold text-poor-ink' : 'text-text-strong'}`}>
        <span className="text-[11px] font-extrabold uppercase text-text-faint md:hidden">Before: </span>
        {blocked ? 'Edited on the site after this proposal' : (changeValueText(change, change.before) || <span className="font-bold text-poor-ink">(empty)</span>)}
      </span>
      <span role="cell" className="whitespace-pre-wrap break-words font-semibold text-good-ink">
        <span className="text-[11px] font-extrabold uppercase text-text-faint md:hidden">After: </span>{changeValueText(change, change.after) || '(empty)'}
      </span>
      <span role="cell" className="text-[12.5px] font-bold text-blue-ink">Yes</span>
      <span role="cell" className="flex flex-col items-start gap-1.5">
        {blocked ? (
          <span className="flex flex-col gap-1.5">
            <span className="inline-flex w-fit rounded-full bg-poor-surface px-2 py-0.5 text-[11px] font-extrabold text-poor-ink">Live value changed</span>
            <Button size="sm" variant="outline" disabled={reproposing} onClick={() => onRepropose(change)}>Ask agent to re-propose</Button>
          </span>
        ) : outcome ? (
          <span role="status" className={`text-[12.5px] font-bold ${outcome.tone === 'good' ? 'text-good-ink' : outcome.tone === 'poor' ? 'text-poor-ink' : 'text-fair-ink'}`}>{outcome.text}</span>
        ) : (
          <span className="flex flex-wrap gap-1.5">
            <Button ref={ref} size="sm" aria-disabled={locked || undefined} className={locked ? 'opacity-60' : ''} disabled={pending} onClick={() => (locked ? onLocked() : setConfirm(true))}>Approve</Button>
            <Button size="sm" variant="outline" disabled={pending} onClick={doReject}>{reject.isPending ? 'Rejecting…' : 'Reject'}</Button>
          </span>
        )}
        {error && <span role="alert" className="text-[12.5px] font-bold text-poor-ink">{error}</span>}
      </span>
      {change.reason && !blocked && <span className="text-[12.5px] text-text-soft md:col-span-5"><strong className="text-text-strong">Why: </strong>{change.reason}</span>}
      <ConfirmDialog
        open={confirm} onOpenChange={setConfirm} returnFocusRef={ref}
        title={`Publish this ${meta.short.toLowerCase()} on ${pagePath(change.target?.url)}?`}
        description={`This writes the value below to your ${isWixChange(change) ? 'Wix' : 'WordPress'} site ${writeVia(change)}, exactly as shown. You can undo it from the change log.`}
        confirmLabel={approve.isPending ? 'Publishing…' : 'Approve and publish'} confirmTone="good" busy={approve.isPending} onConfirm={doApprove}
      >
        <ValueBox label="New value (exactly)" value={changeValueText(change, change.after)} tone="new" />
      </ConfirmDialog>
    </div>
  )
}

/** A risk group (design: coloured header, description, bulk approve for low risk only, then the rows). */
function RiskGroup({ projectId, risk, rows, medOk, onLocked, onRepropose, reproposing, onNote }) {
  const R = RISK_GROUPS[risk]
  const approve = useApproveChange(projectId)
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(null)
  const ref = useRef(null)
  const { ready, duplicates } = batchApprovalList(rows)
  const canBatch = BATCH_RISKS.includes(risk) && ready.length >= 1
  const level = R.label.toLowerCase()
  const runBatch = async () => {
    setConfirm(false)
    let ok = 0; const failed = []
    for (let i = 0; i < ready.length; i += 1) {
      setBusy({ n: i, total: ready.length })
      try { await approve.mutateAsync(ready[i].id); ok += 1 } catch (e) { failed.push(agentErrorMessage(e)) }
    }
    setBusy(null)
    const dup = duplicates.length ? ` ${duplicates.length} other proposal${duplicates.length === 1 ? '' : 's'} for the same page and field ${duplicates.length === 1 ? 'is' : 'are'} still waiting: approve or reject ${duplicates.length === 1 ? 'it' : 'them'} yourself.` : ''
    onNote(`Approved and published ${ok} ${level} change${ok === 1 ? '' : 's'}. Only this risk level was included.${failed.length ? ` ${failed.length} failed: ${failed[0]}` : ''}${dup}`)
  }
  return (
    <Card aria-label={`${R.label} · ${rows.length} changes`} className="flex flex-col">
      <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3.5" style={{ boxShadow: `inset 5px 0 0 ${R.accent}` }}>
        <span className="flex min-w-[220px] flex-1 flex-col gap-0.5">
          <strong className="text-[15px]">{R.label} · {rows.length} change{rows.length === 1 ? '' : 's'}</strong>
          <span className="text-[12.5px] text-text-soft">{R.text}</span>
        </span>
        {canBatch && <Button ref={ref} variant="accent" disabled={!!busy} onClick={() => setConfirm(true)}>{busy ? `Publishing ${busy.n + 1} of ${busy.total}…` : (ready.length === 1 ? `Approve 1 ${level} change` : `Approve all ${ready.length} ${level} changes`)}</Button>}
        {!canBatch && <span className="text-[12px] font-bold text-text-soft">{BATCH_RISKS.includes(risk) ? 'All decided' : 'Approve one at a time'}</span>}
      </div>
      <div role="table" aria-label={`${R.label} changes`}>
        <TableHead cols={['Change', 'Before', 'After', 'Undo', '']} className={COLS} />
        {rows.map((c) => <ProposalRow key={c.id} projectId={projectId} change={c} locked={c.review?.humanRequired === true && !medOk} onLocked={onLocked} onRepropose={onRepropose} reproposing={reproposing} onNote={onNote} />)}
      </div>
      <ConfirmDialog
        open={confirm} onOpenChange={setConfirm} returnFocusRef={ref}
        title={`Publish ${ready.length} ${level} change${ready.length === 1 ? '' : 's'}?`}
        description={`Each value is written to its page ${writeVia(ready)} exactly as shown${risk === 'medium' ? ', and changes what Google shows for that page: check the wording below' : ''}. Only ${level} changes are included; human-review and high-risk changes never are.${duplicates.length ? ` ${duplicates.length} other proposal${duplicates.length === 1 ? '' : 's'} for the same page and field ${duplicates.length === 1 ? 'is' : 'are'} left for you to choose.` : ''} Every change can be undone from the Change log.`}
        confirmLabel="Approve and publish all" confirmTone="good" onConfirm={runBatch}
      >
        <ul className="m-0 flex max-h-[45vh] list-none flex-col gap-2 overflow-y-auto p-0">
          {ready.map((c) => <li key={c.id}><ValueBox label={`${changeMeta(c).label} · ${pagePath(c.target?.url)}`} value={changeValueText(c, c.after)} tone="new" /></li>)}
        </ul>
      </ConfirmDialog>
    </Card>
  )
}

function ApprovalsBody({ projectId, tools }) {
  const router = useRouter()
  const openQ = useAgentChanges(projectId, { status: 'proposed', page: 1, limit: 50 })
  const failedQ = useAgentChanges(projectId, { status: 'failed', page: 1, limit: 50 })
  const start = useStartAgentRun(projectId)
  const [risk, setRisk] = useState('all')
  // Source filter: Agent (proposedBy.kind 'agent') or Weekly (Weekly Tasks proposals, proposedBy.kind 'system').
  const [source, setSource] = useState('all')
  const [medOk, setMedOk] = useState(false)
  const [note, setNote] = useState('')
  const fromSource = (c) => source === 'all' || (source === 'weekly' ? c.proposedBy?.kind === 'system' : c.proposedBy?.kind !== 'system')
  const open = (openQ.data?.data?.items || []).filter(fromSource)
  const openTotal = openQ.data?.data?.total || 0
  const since = Date.now() - BLOCKED_DAYS * 24 * 60 * 60 * 1000
  const blocked = (failedQ.data?.data?.items || []).filter((c) => fromSource(c) && isBlocked(c) && new Date(c.updatedAt || c.createdAt).getTime() >= since)
  const all = [...open, ...blocked]
  const byRisk = (r) => all.filter((c) => changeRisk(c) === r)
  const humanOpen = open.filter((c) => c.review?.humanRequired === true).length
  const pick = (k) => () => setRisk((cur) => (cur === k && k !== 'all' ? 'all' : k))

  const repropose = (c) => {
    const text = `Propose a new ${changeMeta(c).label.toLowerCase()} for ${c.target?.url}. The page was edited after your last proposal, so read its current value first.`
    start.mutate({ kind: 'custom', text: text.slice(0, 1000), maxProposals: 1 }, {
      onSuccess: (res) => { const id = res?.data?.runId; if (id) router.push(`/app/agent?run=${encodeURIComponent(id)}`) },
      onError: (e) => setNote(agentErrorMessage(e)),
    })
  }

  if (openQ.isLoading) return <Card><LoadingRows label="Loading approvals" rows={5} /></Card>
  if (openQ.isError && !openQ.data) return <Card><ErrorNote message={agentErrorMessage(openQ.error, 'Could not load the proposals.')} onRetry={() => openQ.refetch()} /></Card>

  const groups = ['low', 'medium', 'high'].filter((r) => (risk === 'all' || risk === r) && byRisk(r).length)
  return (
    <>
      <div role="group" aria-label="Source" className="flex flex-wrap gap-1.5">
        {[['all', 'All'], ['agent', 'AI Agent'], ['weekly', 'Weekly tasks']].map(([k, label]) => (
          <button key={k} type="button" aria-pressed={source === k} onClick={() => setSource(k)} data-testid={`ap-source-${k}`}
            className={`rounded-full border px-3 py-1 text-[12.5px] font-bold ${source === k ? 'border-indigo bg-indigo text-white' : 'border-line bg-card text-text-soft'}`}>
            {label}
          </button>
        ))}
      </div>
      <StatGrid label="Key numbers">
        <StatBox label="Waiting for you" value={(source === 'all' ? openTotal : open.length) + blocked.length} sub="Proposed changes" onClick={pick('all')} pressed={risk === 'all'} tag={risk === 'all' ? 'Showing' : undefined} testId="ap-kpi-all" />
        <StatBox label="Low risk" value={byRisk('low').length} sub="Can be approved together" accent="var(--good)" valueClassName="text-good-ink" onClick={pick('low')} pressed={risk === 'low'} tag={risk === 'low' ? 'Showing' : undefined} testId="ap-kpi-low" />
        <StatBox label="Medium risk" value={byRisk('medium').length} sub="Check the wording" accent="var(--fair)" onClick={pick('medium')} pressed={risk === 'medium'} tag={risk === 'medium' ? 'Showing' : undefined} testId="ap-kpi-medium" />
        <StatBox label="High risk" value={byRisk('high').length} sub="One at a time" accent="var(--poor)" valueClassName="text-poor-ink" onClick={pick('high')} pressed={risk === 'high'} tag={risk === 'high' ? 'Showing' : undefined} testId="ap-kpi-high" />
        <StatBox label="Blocked" value={blocked.length} sub="Live value changed" accent="var(--text-faint)" testId="ap-kpi-blocked" />
      </StatGrid>

      {humanOpen > 0 && (
        <button type="button" role="checkbox" aria-checked={medOk} onClick={() => { setMedOk((v) => !v); setNote('') }}
          className={`flex items-start gap-3 rounded-[16px] border-[1.5px] px-4 py-3.5 text-left focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40 ${medOk ? 'border-good-border bg-good-surface' : 'border-poor-border bg-poor-surface-soft'}`}>
          <span aria-hidden="true" className={`mt-0.5 flex size-5 flex-none items-center justify-center rounded-[6px] border-2 ${medOk ? 'border-good bg-good text-white' : 'border-text-faint bg-card text-transparent'}`}><Check className="size-3" strokeWidth={3.4} /></span>
          <span className="flex flex-col gap-0.5">
            <strong className="text-[14px]">{medOk ? `Human review confirmed for ${humanOpen} change${humanOpen === 1 ? '' : 's'}` : `Human review needed for ${humanOpen} change${humanOpen === 1 ? '' : 's'}`}</strong>
            <span className="text-[13px] text-text-strong">FAQ answers can give medical or other expert information. Tick this once a qualified person has read every answer below. They are never included in bulk approval.</span>
          </span>
        </button>
      )}
      {note && <p role="status" className="m-0 rounded-[12px] border border-line bg-zebra px-4 py-2.5 text-[13px] font-bold">{note}</p>}

      {!all.length && (
        <Card><EmptyNote title="Nothing waiting for you">When the agent proposes a change, it waits here for your OK. Nothing goes live until it&apos;s approved here or in the chat.</EmptyNote></Card>
      )}
      {groups.map((r) => (
        <RiskGroup key={r} projectId={projectId} risk={r} rows={byRisk(r)} medOk={medOk}
          onLocked={() => setNote('Tick the human review box above before approving changes that need a human review.')}
          onRepropose={repropose} reproposing={start.isPending} onNote={setNote} />
      ))}
      {all.length > 0 && risk !== 'all' && !groups.length && <Card><EmptyNote>No {RISK_GROUPS[risk].label.toLowerCase()} changes waiting.</EmptyNote></Card>}
      {openTotal > open.length && <p className="m-0 text-[12.5px] text-text-soft">Showing the {open.length} newest of {openTotal} proposals. Approve or reject these to see the rest.</p>}
      <p className="m-0 text-[12.5px] text-text-soft">Before a change runs, odito checks the live value on your site still matches what the agent saw. If someone edited it since, the change is blocked instead of overwriting their edit.</p>

      <ReviewDraftsPanel projectId={projectId} connected={!!tools?.connections?.businessProfile?.connected} />
    </>
  )
}

/** /app/agent/approvals (design frame 2). */
export default function AgentApprovalsPage() {
  return (
    <AgentShell section="approvals" description={'Proposals from all chats on this project\nNothing goes live until it\'s approved here or in the chat'} action="back">
      {(ctx) => <ApprovalsBody {...ctx} />}
    </AgentShell>
  )
}
