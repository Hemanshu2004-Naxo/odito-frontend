"use client"

import { useEffect, useRef, useState } from 'react'
import { ExternalLink, ShieldAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useApproveChange, useRejectChange } from '@/hooks/useAgent'
import { agentErrorMessage } from '@/lib/agent/agentErrors'
import { changeMeta, changeStatusView, changeOutcome, isOpenProposal, changeValueText, changeSchemaBlocks, shortDate, pagePath, isWixChange, wixWords, wixFieldLabel, wixFieldText, wixTurnsNoindexOn, NOINDEX_WARNING, isIdentityChange, IDENTITY_CHANGE_WARNING } from '@/lib/agent/agentView'
import { Pill, SourceTag, ValueBox, ConfirmDialog, SchemaBlocks } from './parts'

const NEW_LABEL = { title: 'New SEO title', description: 'New meta description', canonical: 'New canonical URL', noindex: 'Noindex after approval', nofollow: 'Nofollow after approval' }
const RISK = { low: { label: 'Low risk', tone: 'good' }, medium: { label: 'Medium risk', tone: 'fair' }, high: { label: 'High risk', tone: 'poor' } }

/**
 * One agent proposal (design: "approval card"). Shows the page, the field, the live value it would replace and the new
 * value, the agent's reason, the risk, a "needs human review" badge with its note, and when it expires. Approve opens
 * a confirmation with the exact new value; Approve = approve + apply on the backend, and the card then shows the
 * result (verified / applied with a warning / failed with the reason / outcome unknown). The value can never be
 * edited here: an approved change is exactly the proposal.
 *
 * A Wix homepage change (tool wix_homepage_seo) shows the title and the meta description as two now/new pairs, says
 * that approving publishes them on Wix, and its outcome separates "live and verified", draft-only saves, verification
 * delays and permission errors. `children` renders below the outcome (e.g. Undo / Check again).
 */
export default function ApprovalCard({ projectId, change, children = null }) {
  const meta = changeMeta(change)
  const status = changeStatusView(change.status)
  const risk = RISK[meta.risk] || RISK.medium
  const approve = useApproveChange(projectId)
  const reject = useRejectChange(projectId)
  const [confirming, setConfirming] = useState(false)
  const approveRef = useRef(null)
  const [error, setError] = useState(null)
  const open = isOpenProposal(change)
  const outcome = changeOutcome(change)
  const before = changeValueText(change, change.before)
  const after = changeValueText(change, change.after)
  const human = change.review?.humanRequired === true
  const titleId = `chg-${change.id}-title`
  const wix = isWixChange(change)
  const words = wix ? wixWords(change) : null
  const noindexOn = wix && wixTurnsNoindexOn(change)
  // A site-wide switch (breadcrumb schema): one approval for every listed page.
  const site = change.target?.type === 'site' || meta.scope === 'site'
  const statusPill = wix && change.status === 'verified' ? { label: 'Live and verified', tone: 'good' } : status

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
        <strong id={titleId} className="text-[14px]">{site ? meta.label : `${meta.label} for ${pagePath(change.target?.url)}`}</strong>
        <span className="flex flex-wrap items-center gap-1.5">
          {human && <Pill tone="violet"><ShieldAlert className="size-3" aria-hidden="true" />Needs human review</Pill>}
          <Pill tone={risk.tone}>{risk.label}</Pill>
          <Pill tone={statusPill.tone}>{statusPill.label}</Pill>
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
      {wix ? (
        <div className="flex flex-col gap-2.5" data-testid="wix-approval-values">
          {words.fields.map((field) => (
            <div key={field} className="grid gap-2.5 sm:grid-cols-2" data-testid={`wix-approval-${field}`}>
              <ValueBox label={`${wixFieldLabel(field)} now`} value={wixFieldText(field, change.before)} />
              <ValueBox label={NEW_LABEL[field]} value={wixFieldText(field, change.after)} tone="new" />
            </div>
          ))}
          {noindexOn && <p role="note" data-testid="wix-noindex-warning" className="m-0 rounded-[10px] border border-poor-border bg-poor-surface px-3 py-2 text-[13px] font-bold text-poor-ink">{NOINDEX_WARNING}</p>}
          {!words.indexing && words.fields.length === 1 && <p className="m-0 text-[12px] text-text-soft">The {words.fields[0] === 'title' ? 'meta description' : 'SEO title'} is not changed.</p>}
          {words.indexing && <p className="m-0 text-[12px] text-text-soft">Only the {words.values} {words.fields.length === 1 ? 'changes' : 'change'}; every other SEO tag and robots directive on the {words.page} is kept as it is.</p>}
        </div>
      ) : (
        <div className="grid gap-2.5 sm:grid-cols-2">
          <ValueBox label="Now" value={before} />
          <ValueBox label="Proposed" value={after} tone="new" />
        </div>
      )}
      <SchemaBlocks blocks={changeSchemaBlocks(change)} />
      {change.reason && <p className="m-0 text-[13px] leading-[1.55] text-foreground"><strong>Why: </strong>{change.reason}</p>}
      {open && (
        <span className="flex flex-wrap gap-2">
          <Button ref={approveRef} className="bg-good text-white hover:brightness-95" onClick={() => setConfirming(true)} disabled={approve.isPending || reject.isPending}>Approve and apply</Button>
          <Button variant="outline" onClick={doReject} disabled={approve.isPending || reject.isPending}>{reject.isPending ? 'Rejecting…' : 'Reject'}</Button>
        </span>
      )}
      {!open && outcome && <p role="status" className={`m-0 text-[13px] font-bold ${outcome.tone === 'good' ? 'text-good-ink' : outcome.tone === 'poor' ? 'text-poor-ink' : outcome.tone === 'fair' ? 'text-fair-ink' : 'text-text-soft'}`}>{outcome.text}{!wix && ['verified', 'executed'].includes(change.status) ? ' You can undo it from Task history.' : ''}</p>}
      {error && <p role="alert" className="m-0 text-[13px] font-bold text-poor-ink">{error}</p>}
      {children}
      <ApproveChangeDialog change={change} approve={approve} open={confirming} onOpenChange={setConfirming} onConfirm={doApprove} returnFocusRef={approveRef} />
    </article>
  )
}

/**
 * The confirmation before an approval (Approve = approve + apply on the backend): the exact new value, the schema it
 * publishes, and what happens on the site. Shared by the approval card and the "OK" button on a chat proposal row, so
 * both ask the same question with the same words.
 */
export function ApproveChangeDialog({ change, approve, open, onOpenChange, onConfirm, returnFocusRef = null }) {
  // Person -> Company: one more explicit "yes" (a tick) before the confirm button works; reset each time the dialog opens.
  const identity = isIdentityChange(change)
  const [identityOk, setIdentityOk] = useState(false)
  useEffect(() => { if (open) setIdentityOk(false) }, [open])
  const meta = changeMeta(change)
  const after = changeValueText(change, change.after)
  const human = change.review?.humanRequired === true
  const wix = isWixChange(change)
  const words = wix ? wixWords(change) : null
  const noindexOn = wix && wixTurnsNoindexOn(change)
  const site = change.target?.type === 'site' || meta.scope === 'site'
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={wix ? (words.values === 'title and meta description' ? `Publish this title and description on your Wix ${words.page}?` : words.fields.length > 1 ? `Publish these SEO settings on your Wix ${words.page}?` : `Publish this ${words.values} on your Wix ${words.page}?`) : site ? (change.tool === 'organization_schema' ? 'Change the Organization schema for the whole site?' : 'Turn on breadcrumb schema for the whole site?') : `Apply this ${meta.short.toLowerCase()} to the live page?`}
      description={wix
        ? words.indexing
          ? `Odito re-reads the ${words.page}'s tags in Wix, changes only the ${words.values} on ${change.target?.url}, and publishes (Set Item SEO Tags with publish on). Every other SEO tag and robots directive is kept as it is. You can undo it here.`
          : `Odito saves ${words.fields.length === 2 ? 'both values' : `the new ${words.values}`} to this ${words.page} in Wix and publishes ${words.fields.length === 2 ? 'them' : 'it'} (Set Item SEO Tags with publish on). Every other SEO tag on the page is kept as it is. You can undo it here.`
        : site
          ? change.tool === 'organization_schema'
            ? `Odito writes these Organization settings in Rank Math through the Odito SEO Bridge (they apply to every page), then checks the home page${change.after?.pages?.length ? ` and ${change.after.pages.length} more page${change.after.pages.length === 1 ? '' : 's'}` : ''}: each must show exactly one Organization with these details, or every setting is put back.${change.after?.confirmAddress ? ' The address is saved as your confirmed business address.' : ''} You can undo it later from Task history.`
            : 'Odito turns on its breadcrumb schema for your whole site through the Odito SEO Bridge. Every listed page is checked right after; if any page does not show exactly one correct trail, Odito turns it back off. You can also undo it later from Task history.'
          : `This writes to ${pagePath(change.target?.url)} on your WordPress site through the Odito SEO Bridge. You can undo it later from Task history.`}
      confirmLabel={approve.isPending ? 'Applying…' : 'Approve and apply'}
      confirmTone="good"
      busy={approve.isPending}
      confirmDisabled={identity && !identityOk}
      onConfirm={onConfirm}
      returnFocusRef={returnFocusRef}
    >
      <div className="flex flex-col gap-2">
        {wix ? (
          <>
            {!words.indexing && (
              <>
                <ValueBox label="New SEO title (exactly)" value={change.after?.title ?? null} tone="new" />
                <ValueBox label="New meta description (exactly)" value={change.after?.description ?? null} tone="new" />
              </>
            )}
            {words.indexing && words.fields.map((field) => (
              <ValueBox key={field} label={`${wixFieldLabel(field)} (exactly)`} value={wixFieldText(field, change.after)} tone="new" />
            ))}
            {noindexOn && <p className="m-0 text-[12.5px] font-bold text-poor-ink">{NOINDEX_WARNING}</p>}
          </>
        ) : <ValueBox label="New value (exactly)" value={after} tone="new" />}
        <SchemaBlocks blocks={changeSchemaBlocks(change)} compact />
        {human && <p className="m-0 text-[12.5px] font-bold text-accent-violet">This needs a human review: read every word before approving.</p>}
        {identity && (
          <div className="flex flex-col gap-2 rounded-[12px] border border-fair-border bg-fair-surface-soft px-3 py-2.5" data-testid="identity-change">
            <p className="m-0 text-[12.5px] font-bold text-fair-ink">{IDENTITY_CHANGE_WARNING}</p>
            <label className="flex items-start gap-2 text-[13px] font-semibold text-foreground">
              <input type="checkbox" className="mt-0.5 size-4" checked={identityOk} onChange={(e) => setIdentityOk(e.target.checked)} />
              Yes, this site represents a company, not a person.
            </label>
          </div>
        )}
      </div>
    </ConfirmDialog>
  )
}
