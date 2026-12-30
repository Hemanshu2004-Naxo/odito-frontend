"use client"

import { useRef, useState } from 'react'
import Link from 'next/link'
import { Check, ChevronDown, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useApproveChange, useRejectChange, useUndoChange } from '@/hooks/useAgent'
import { agentErrorMessage } from '@/lib/agent/agentErrors'
import { changeMeta, changeStatusView, changeRisk, isOpenProposal, canUndo, changeValueText, changeSchemaBlocks, pagePath, writeVia } from '@/lib/agent/agentView'
import { Pill, ConfirmDialog, ValueBox, SchemaBlocks } from './parts'
import { ApproveChangeDialog } from './ApprovalCard'

const SHOWN = 6

/** Run a mutation over ids one at a time, reporting progress. Returns { ok, failed: [message] }. */
async function runEach(ids, fn, onProgress) {
  let ok = 0; const failed = []
  for (let i = 0; i < ids.length; i += 1) {
    try { await fn(ids[i]); ok += 1 } catch (e) { failed.push(agentErrorMessage(e)) }
    onProgress(i + 1)
  }
  return { ok, failed }
}

/**
 * The proposals of one run inside the chat (design 1b "fixing with approval"): a short table of page -> new value,
 * then the permission card. "Allow and publish" approves (= approves and applies) only LOW-risk changes without a
 * human review, after a confirmation listing every exact value; medium-risk and human-review changes are approved
 * one by one: each open row has its own "OK" (the same confirmation as the approval card, with the exact value and any
 * schema), and "Show" opens the full value and the JSON-LD in the row. "Don't allow" rejects every open proposal of this run. After publishing: the result and
 * "Undo all". Every state below is derived from the stored change statuses, so it survives a reload.
 */
export default function RunProposals({ projectId, proposals, host }) {
  const approve = useApproveChange(projectId)
  const reject = useRejectChange(projectId)
  const undo = useUndoChange(projectId)
  const [dialog, setDialog] = useState(null) // 'allow' | 'deny' | 'undo'
  const [progress, setProgress] = useState(null) // { verb, n, total }
  const [result, setResult] = useState(null)
  const allowRef = useRef(null); const denyRef = useRef(null); const undoRef = useRef(null)
  const [expanded, setExpanded] = useState(() => new Set())
  const [okFor, setOkFor] = useState(null) // the change whose "OK" confirmation is open
  const okRef = useRef(null)
  if (!proposals.length) return null

  const toggle = (id) => setExpanded((cur) => { const next = new Set(cur); if (next.has(id)) next.delete(id); else next.add(id); return next })
  const approveOne = () => {
    const c = okFor
    setResult(null)
    approve.mutate(c.id, {
      onSuccess: () => { setOkFor(null); setResult({ tone: 'good', text: `Approved: ${changeMeta(c).label}${c.target?.type === 'site' ? '' : ` for ${pagePath(c.target?.url)}`}. It is applied and checked on the live page.` }) },
      onError: (e) => { setOkFor(null); setResult({ tone: 'poor', text: agentErrorMessage(e) }) },
    })
  }

  const open = proposals.filter(isOpenProposal)
  const quick = open.filter((c) => changeRisk(c) === 'low' && c.review?.humanRequired !== true)
  const oneByOne = open.filter((c) => !quick.includes(c))
  const applied = proposals.filter(canUndo)
  const allRejected = proposals.every((c) => ['rejected', 'expired'].includes(c.status))
  const allUndone = proposals.some((c) => c.status === 'rolled_back') && !applied.length && !open.length
  const busy = !!progress

  const batch = async (kind) => {
    const list = kind === 'allow' ? quick : kind === 'deny' ? open : applied
    const fn = kind === 'allow' ? approve.mutateAsync : kind === 'deny' ? reject.mutateAsync : undo.mutateAsync
    setDialog(null); setResult(null)
    setProgress({ verb: kind, n: 0, total: list.length })
    const r = await runEach(list.map((c) => c.id), fn, (n) => setProgress((p) => ({ ...p, n })))
    setProgress(null)
    const tail = r.failed.length ? ` ${r.failed.length} could not be ${kind === 'allow' ? 'published' : kind === 'deny' ? 'rejected' : 'undone'}: ${r.failed[0]}` : ''
    const head = kind === 'allow' ? `${r.ok} change${r.ok === 1 ? '' : 's'} published.` : kind === 'deny' ? 'OK, nothing was changed on your site.' : `${r.ok} change${r.ok === 1 ? '' : 's'} undone.`
    setResult({ tone: r.failed.length ? 'poor' : 'good', text: `${head}${tail}` })
  }

  const verified = proposals.filter((c) => c.status === 'verified').length
  const unverified = proposals.filter((c) => c.status === 'executed').length
  const failed = proposals.filter((c) => ['failed', 'apply_uncertain'].includes(c.status)).length

  return (
    <div className="flex flex-col gap-3.5">
      <span>I proposed <strong>{proposals.length} change{proposals.length === 1 ? '' : 's'}</strong>{open.length ? '. Nothing is published until you allow it.' : '.'}</span>

      <div className="overflow-hidden rounded-[14px] border border-line" role="table" aria-label="Proposed changes">
        <div role="row" className="hidden grid-cols-[minmax(0,.9fr)_minmax(0,.7fr)_minmax(0,1.6fr)_auto] gap-3 bg-surface-subtle px-3.5 py-2 text-[11px] font-extrabold uppercase tracking-[0.05em] text-text-soft sm:grid">
          <span role="columnheader">Page</span><span role="columnheader">Change</span><span role="columnheader">New value</span><span role="columnheader"><span className="sr-only">Status</span></span>
        </div>
        {proposals.slice(0, SHOWN).map((c) => {
          const s = changeStatusView(c.status)
          const site = c.target?.type === 'site'
          const isOpen = isOpenProposal(c)
          const shown = expanded.has(c.id)
          const schema = changeSchemaBlocks(c)
          const where = site ? 'the whole site' : pagePath(c.target?.url)
          return (
            <div role="row" key={c.id} className="border-t border-line-subtle px-3.5 py-2.5 text-[13px] leading-[1.4] first:border-t-0 sm:first:border-t">
              <div className="grid gap-1 sm:grid-cols-[minmax(0,.9fr)_minmax(0,.7fr)_minmax(0,1.6fr)_auto] sm:items-center sm:gap-3">
                <span role="cell" className="truncate text-indigo" title={c.target?.url}>{site ? 'Whole site' : pagePath(c.target?.url)}</span>
                <span role="cell" className="font-bold">{changeMeta(c).label}</span>
                <span role="cell" className={`whitespace-pre-wrap break-words font-semibold text-good-ink ${shown ? '' : 'line-clamp-3'}`}>{changeValueText(c, c.after) || '(empty)'}</span>
                <span role="cell" className="flex flex-wrap items-center gap-1.5 sm:justify-end">
                  <Pill tone={s.tone}>{s.label}</Pill>
                  {isOpen && !busy && (
                    <Button size="sm" className="bg-good text-white hover:brightness-95" disabled={approve.isPending}
                      aria-label={`OK: approve ${changeMeta(c).label} for ${where}`}
                      onClick={(e) => { okRef.current = e.currentTarget; setOkFor(c) }}>OK</Button>
                  )}
                  <Button size="sm" variant="ghost" aria-expanded={shown} aria-label={`${shown ? 'Hide' : 'Show'} ${schema.length ? 'the schema' : 'the full value'} for ${where}`} onClick={() => toggle(c.id)}>
                    {shown ? 'Hide' : schema.length ? 'Show schema' : 'Show'}<ChevronDown className={`size-3.5 transition-transform motion-reduce:transition-none ${shown ? 'rotate-180' : ''}`} aria-hidden="true" />
                  </Button>
                </span>
              </div>
              {shown && (
                <div className="mt-2.5 flex flex-col gap-2.5" data-testid={`proposal-details-${c.id}`}>
                  {c.reason && <p className="m-0 text-[13px] leading-[1.55]"><strong>Why: </strong>{c.reason}</p>}
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <ValueBox label="Now" value={changeValueText(c, c.before)} />
                    <ValueBox label="Proposed" value={changeValueText(c, c.after)} tone="new" />
                  </div>
                  <SchemaBlocks blocks={schema} />
                </div>
              )}
            </div>
          )
        })}
        {proposals.length > SHOWN && (
          <div className="flex justify-between gap-2 border-t border-line-subtle px-3.5 py-2 text-[12px] text-text-soft">
            <span>+ {proposals.length - SHOWN} more</span><Link href="/app/agent/approvals" className="font-bold text-indigo hover:underline">See all {proposals.length}</Link>
          </div>
        )}
      </div>

      {progress && (
        <div role="status" className="flex flex-col gap-2 rounded-[14px] border border-info-border bg-info-surface px-4 py-3.5">
          <span className="flex items-center gap-2 text-[14px] font-bold text-blue-ink">
            <Loader2 className="size-[15px] animate-spin motion-reduce:animate-none" aria-hidden="true" />
            {progress.verb === 'allow' ? 'Publishing on your site…' : progress.verb === 'deny' ? 'Rejecting…' : 'Undoing on your site…'} {progress.n} of {progress.total}
          </span>
          <span className="block h-2 rounded bg-blue-surface"><span className="block h-2 rounded bg-blue transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${Math.round((progress.n / Math.max(progress.total, 1)) * 100)}%` }} /></span>
        </div>
      )}

      {!busy && open.length > 0 && (
        <div role="group" aria-label="Permission request" data-testid="permission-card" className="flex flex-col gap-3 rounded-[16px] border-[1.5px] border-fair-border bg-fair-surface-soft p-4">
          <span className="flex items-start gap-3">
            <span aria-hidden="true" className="flex size-9 flex-none items-center justify-center rounded-[10px] bg-[#21759B] text-[14px] font-extrabold text-white">W</span>
            <span className="flex flex-col gap-0.5">
              <strong className="text-[15px]">
                {quick.length
                  ? `Allow odito to publish ${quick.length} low-risk change${quick.length === 1 ? '' : 's'}?`
                  : `${oneByOne.length} change${oneByOne.length === 1 ? ' needs' : 's need'} your OK: press OK on ${oneByOne.length === 1 ? 'its row' : 'each row'}`}
              </strong>
              <span className="text-[13px] text-text-strong">
                {host || 'Your site'} · {writeVia([...quick, ...oneByOne])} · {quick.length ? <span className="font-bold text-good-ink">low risk</span> : 'medium risk or human review'} · every change can be undone
              </span>
              {quick.length > 0 && oneByOne.length > 0 && <span className="text-[12.5px] font-bold text-fair-ink">{oneByOne.length} other change{oneByOne.length === 1 ? ' is' : 's are'} not included: medium risk or human-review changes need their own OK on their row.</span>}
            </span>
          </span>
          <span className="flex flex-wrap gap-2">
            {quick.length > 0 && <Button ref={allowRef} size="lg" onClick={() => setDialog('allow')}>Allow and publish</Button>}
            <Button asChild variant="outline" size="lg"><Link href="/app/agent/approvals">Review one by one</Link></Button>
            <Button ref={denyRef} variant="outline" size="lg" className="text-poor-ink" onClick={() => setDialog('deny')}>Don&apos;t allow</Button>
          </span>
        </div>
      )}

      {!busy && !open.length && applied.length > 0 && (
        <div className="flex flex-col gap-2.5">
          <span className="flex items-start gap-2.5 rounded-[14px] border border-good-border bg-good-surface px-4 py-3.5">
            <span aria-hidden="true" className="flex size-6 flex-none items-center justify-center rounded-full bg-good text-white"><Check className="size-3" strokeWidth={3.4} /></span>
            <span>
              <strong>Done. {applied.length} change{applied.length === 1 ? '' : 's'} published.</strong>{' '}
              {verified ? `${verified} checked on the live page.` : ''}{unverified ? ` ${unverified} not confirmed on the live page yet; they will be re-checked.` : ''}{failed ? ` ${failed} could not be applied (see the change log).` : ''}
            </span>
          </span>
          <span className="flex flex-wrap gap-2">
            <Button asChild variant="outline"><Link href="/app/agent/changes">View in change log</Link></Button>
            <Button ref={undoRef} variant="outline" onClick={() => setDialog('undo')}>Undo all</Button>
          </span>
        </div>
      )}
      {!busy && allRejected && !result && <span className="rounded-[14px] border border-line-subtle bg-zebra px-4 py-3">Nothing was changed on your site. These proposals were rejected.</span>}
      {!busy && allUndone && !result && <span className="rounded-[14px] border border-line bg-violet-surface px-4 py-3">Undone. The pages are back to how they were.</span>}
      {result && <p role="status" className={`m-0 text-[13.5px] font-bold ${result.tone === 'good' ? 'text-good-ink' : 'text-poor-ink'}`}>{result.text}</p>}

      <ConfirmDialog
        open={dialog === 'allow'} onOpenChange={(v) => !v && setDialog(null)} returnFocusRef={allowRef}
        title={`Publish ${quick.length} low-risk change${quick.length === 1 ? '' : 's'}?`}
        description={`Each value below is written to its page ${writeVia(quick)} exactly as shown. You can undo each one later.`}
        confirmLabel="Allow and publish" confirmTone="good" onConfirm={() => batch('allow')}
      >
        <ul className="m-0 flex max-h-[45vh] list-none flex-col gap-2 overflow-y-auto p-0">
          {quick.map((c) => <li key={c.id}><ValueBox label={`${changeMeta(c).label} · ${pagePath(c.target?.url)}`} value={changeValueText(c, c.after)} tone="new" /></li>)}
        </ul>
      </ConfirmDialog>
      {okFor && (
        <ApproveChangeDialog change={okFor} approve={approve} open onOpenChange={(v) => { if (!v) setOkFor(null) }} onConfirm={approveOne} returnFocusRef={okRef} />
      )}
      <ConfirmDialog
        open={dialog === 'deny'} onOpenChange={(v) => !v && setDialog(null)} returnFocusRef={denyRef}
        title={`Reject ${open.length} proposal${open.length === 1 ? '' : 's'}?`}
        description="Nothing is changed on your site. Rejected proposals cannot be approved later; ask the agent again for new ones."
        confirmLabel="Reject all" confirmTone="danger" onConfirm={() => batch('deny')}
      />
      <ConfirmDialog
        open={dialog === 'undo'} onOpenChange={(v) => !v && setDialog(null)} returnFocusRef={undoRef}
        title={`Undo ${applied.length} change${applied.length === 1 ? '' : 's'}?`}
        description="Each page gets its earlier value back. If a page was edited since, that undo is stopped so the edit is not overwritten, and the change log says why."
        confirmLabel="Undo all" confirmTone="danger" onConfirm={() => batch('undo')}
      >
        <ul className="m-0 flex max-h-[45vh] list-none flex-col gap-2 overflow-y-auto p-0">
          {applied.map((c) => <li key={c.id}><ValueBox label={`Restores · ${pagePath(c.target?.url)}`} value={changeValueText(c, c.before)} /></li>)}
        </ul>
      </ConfirmDialog>
    </div>
  )
}
