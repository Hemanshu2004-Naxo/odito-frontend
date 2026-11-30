"use client"

import { useRef, useState } from 'react'
import { ExternalLink, ShieldAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useApproveChange, useRejectChange } from '@/hooks/useAgent'
import { agentErrorMessage } from '@/lib/agent/agentErrors'
import { changeToolMeta, changeStatusView, changeOutcome, isOpenProposal, valueText, shortDate, pagePath } from '@/lib/agent/agentView'
import { Pill, SourceTag, ValueBox, ConfirmDialog } from './parts'

const RISK = { low: { label: 'Low risk', tone: 'good' }, medium: { label: 'Medium risk', tone: 'fair' }, high: { label: 'High risk', tone: 'poor' } }

/**
 * One agent proposal (design: "approval card"). Shows the page, the field, the live value it would replace and the new
 * value, the agent's reason, the risk, a "needs human review" badge with its note, and when it expires. Approve opens
 * a confirmation with the exact new value; Approve = approve + apply on the backend, and the card then shows the
 * result (verified / applied with a warning / failed with the reason / outcome unknown). The value can never be
 * edited here: an approved change is exactly the proposal.
 */
export default function ApprovalCard({ projectId, change }) {
  const meta = changeToolMeta(change.tool)
  const status = changeStatusView(change.status)
  const risk = RISK[meta.risk] || RISK.medium
  const approve = useApproveChange(projectId)
  const reject = useRejectChange(projectId)
  const [confirming, setConfirming] = useState(false)
  const approveRef = useRef(null)
  const [error, setError] = useState(null)
  const open = isOpenProposal(change)
  const outcome = changeOutcome(change)
  const before = valueText(change.before)
  const after = valueText(change.after)
  const human = change.review?.humanRequired === true
  const titleId = `chg-${change.id}-title`

  const doApprove = () => {
    setError(null)
    approve.mutate(change.id, {
      onSuccess: () => setConfirming(false),
      onError: (e) => { setConfirming(false); setError(agentErrorMessage(e)) },
    })
  }
  const doReject = () => {
    setError(null)
    reject.mutate(change.id, { onError: (e) => setError(agentErrorMessage(e)) })
  }

  const border = open ? 'border-fair-border' : outcome?.tone === 'good' ? 'border-good-border' : outcome?.tone === 'poor' ? 'border-poor-border' : 'border-line'
  return (
    <article aria-labelledby={titleId} data-testid="approval-card" className={`flex min-w-0 flex-1 flex-col gap-2.5 rounded-[16px] border-2 bg-card p-3.5 ${border}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <strong id={titleId} className="text-[14px]">{meta.label} for {pagePath(change.target?.url)}</strong>
        <span className="flex flex-wrap items-center gap-1.5">
          {human && <Pill tone="violet"><ShieldAlert className="size-3" aria-hidden="true" />Needs human review</Pill>}
          <Pill tone={risk.tone}>{risk.label}</Pill>
          <Pill tone={status.tone}>{status.label}</Pill>
        </span>
      </div>
      <span className="flex flex-wrap items-center gap-2 text-[12.5px] text-text-soft">
        <SourceTag>{meta.source}</SourceTag>
        <a href={change.target?.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 break-all text-indigo hover:underline">
          {change.target?.url}<ExternalLink className="size-3" aria-hidden="true" /><span className="sr-only">(opens the live page in a new tab)</span>
        </a>
        {open && change.expiresAt && <span>· expires {shortDate(change.expiresAt)}</span>}
      </span>
      {human && change.review?.note && <p className="m-0 rounded-[10px] bg-violet-surface px-3 py-2 text-[12.5px] text-accent-violet">{change.review.note}</p>}
      <div className="grid gap-2.5 sm:grid-cols-2">
        <ValueBox label="Now" value={before} />
        <ValueBox label="Proposed" value={after} tone="new" />
      </div>
      {change.reason && <p className="m-0 text-[13px] leading-[1.55] text-foreground"><strong>Why: </strong>{change.reason}</p>}
      {open && (
        <span className="flex flex-wrap gap-2">
          <Button ref={approveRef} className="bg-good text-white hover:brightness-95" onClick={() => setConfirming(true)} disabled={approve.isPending || reject.isPending}>Approve and apply</Button>
          <Button variant="outline" onClick={doReject} disabled={approve.isPending || reject.isPending}>{reject.isPending ? 'Rejecting…' : 'Reject'}</Button>
        </span>
      )}
      {!open && outcome && <p role="status" className={`m-0 text-[13px] font-bold ${outcome.tone === 'good' ? 'text-good-ink' : outcome.tone === 'poor' ? 'text-poor-ink' : outcome.tone === 'fair' ? 'text-fair-ink' : 'text-text-soft'}`}>{outcome.text}{['verified', 'executed'].includes(change.status) ? ' You can undo it from Task history.' : ''}</p>}
      {error && <p role="alert" className="m-0 text-[13px] font-bold text-poor-ink">{error}</p>}
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={`Apply this ${meta.short.toLowerCase()} to the live page?`}
        description={`This writes to ${pagePath(change.target?.url)} on your WordPress site through the Odito SEO Bridge. You can undo it later from Task history.`}
        confirmLabel={approve.isPending ? 'Applying…' : 'Approve and apply'}
        confirmTone="good"
        busy={approve.isPending}
        onConfirm={doApprove}
        returnFocusRef={approveRef}
      >
        <div className="flex flex-col gap-2">
          <ValueBox label="New value (exactly)" value={after} tone="new" />
          {human && <p className="m-0 text-[12.5px] font-bold text-accent-violet">This needs a human review: read every word before approving.</p>}
        </div>
      </ConfirmDialog>
    </article>
  )
}
