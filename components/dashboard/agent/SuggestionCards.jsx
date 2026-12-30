'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowRight, Check, Copy, Plug, RefreshCw, ThumbsUp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { pagePath, siteConnection } from '@/lib/agent/agentView'
import { agentErrorMessage, codeMessage } from '@/lib/agent/agentErrors'
import { useRunSuggestions, useDislikeSuggestion, useChooseSuggestion, useAgentTools } from '@/hooks/useAgent'

/** Site text comes back wrapped for the model (<untrusted_evidence …>…</untrusted_evidence>); the card shows it plain. */
const unwrap = (s) => (typeof s === 'string' ? s.replace(/<\/?untrusted_evidence[^>]*>/g, '').replace(/\s*…\[truncated\]$/, '') : null)

/**
 * The suggestions of one run: every successful suggest_change call, read from the run's tool results. A suggestion
 * with an id is stored on the server (the owner can like it, ask for another, or pick one); older ones are copy-only.
 */
export function runSuggestions(steps = []) {
  const out = []
  for (const s of steps) {
    if (s?.type !== 'tool_result' || s.toolName !== 'suggest_change' || s.isError || typeof s.contentPreview !== 'string') continue
    try {
      const r = JSON.parse(s.contentPreview)
      if (r && typeof r.value === 'string' && r.value && typeof r.pageUrl === 'string') {
        out.push({ key: `${s.index}`, suggestionId: typeof r.suggestionId === 'string' ? r.suggestionId : null, pageUrl: r.pageUrl, field: r.field, fieldLabel: r.fieldLabel || 'Value', value: r.value, chars: Number(r.chars) || r.value.length, currentValue: unwrap(r.currentValue), imageUrl: r.imageUrl || null, reason: r.reason || null })
      }
    } catch { /* a cut preview is skipped: the answer text still has the suggestion */ }
  }
  return out
}

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000) } catch { setCopied(false) }
  }
  return (
    <Button type="button" size="sm" variant="outline" onClick={copy} aria-live="polite">
      {copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
      {copied ? 'Copied' : 'Copy text'}
    </Button>
  )
}

function CardHead({ tag, s }) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-[12.5px] font-bold text-text-soft">
      <span className="rounded-full bg-indigo/10 px-2 py-0.5 text-indigo">{tag}</span>
      <span className="font-mono text-foreground">{pagePath(s.pageUrl)}</span>
      <span aria-hidden="true">·</span>
      <span>{s.fieldLabel}</span>
      {s.imageUrl && <span className="truncate">({pagePath(s.imageUrl)})</span>}
    </div>
  )
}

const Now = ({ value }) => (value ? <div className="text-[13px] text-text-soft"><span className="font-bold">Now: </span><span className="break-words">{value}</span></div> : null)
const Value = ({ text }) => <div className="whitespace-pre-wrap break-words rounded-[10px] border border-line bg-good-surface px-3 py-2 text-[14px] font-semibold leading-[1.5] text-good-ink">{text}</div>
/** Where to paste it by hand, and what connecting would add: worded for the site's platform (Wix vs WordPress). */
function ManualNote({ label, site, field, lastError }) {
  const what = String(label).toLowerCase()
  if (site?.isWix) {
    const where = field === 'image_alt'
      ? 'In the Wix editor, click the image, open Settings and paste it as the alt text, then publish.'
      : `In the Wix editor, open this page's SEO settings, paste it as the ${what}, then publish.`
    let extra = ''
    if (!site.wixConnected) extra = ' Or connect Wix: then Odito asks for your approval here and publishes SEO titles and meta descriptions on your Wix pages itself.'
    else if (lastError?.code === 'WIX_PAGE_NOT_MATCHED') extra = " Odito could not find this page in your Wix site's SEO settings, so this one is yours to paste."
    else if (field === 'image_alt' || field === 'canonical') extra = ' On Wix, Odito updates SEO titles and meta descriptions; this one is yours to paste.'
    return <p data-testid="manual-note" className="m-0 text-[12.5px] leading-[1.5] text-text-soft">{where}{extra}</p>
  }
  return (
    <p data-testid="manual-note" className="m-0 text-[12.5px] leading-[1.5] text-text-soft">
      Paste it into this page&apos;s {what} field in your SEO plugin and save. Or connect WordPress: then Odito asks for your approval here and makes the change on your website itself.
    </p>
  )
}

/** The connect button for the site's platform; none when that connection already exists (Wix: other pages stay manual). */
function ConnectButton({ site, variant }) {
  if (site?.isWix && site.wixConnected) return null
  return <Button asChild size="sm" variant={variant}><Link href="/app/settings/profile"><Plug className="size-4" aria-hidden="true" />{site?.connectLabel || 'Connect WordPress'}</Link></Button>
}

/** Copy-only card: a suggestion from before suggestions were stored, or one the server could not load. */
export function SuggestionCard({ s, site }) {
  return (
    <div data-testid="suggestion-card" className="flex flex-col gap-2.5 rounded-[16px] border border-line bg-card p-4">
      <CardHead tag="Apply to your website" s={s} />
      <Now value={s.currentValue} />
      <Value text={s.value} />
      <div className="text-[12.5px] text-text-soft">{s.chars} characters{s.reason ? ` · ${s.reason}` : ''}</div>
      <div className="flex flex-wrap items-center gap-2">
        <CopyButton text={s.value} />
        <ConnectButton site={site} />
      </div>
      <ManualNote label={s.fieldLabel} site={site} field={s.field} />
    </div>
  )
}

function NextButton({ onNext, nextBusy }) {
  if (!onNext) return null
  return <Button size="sm" onClick={onNext} disabled={nextBusy} data-testid="suggestion-next">Do the next one<ArrowRight className="size-4" aria-hidden="true" /></Button>
}

/**
 * Design 2026-12-04: the owner reviews each suggestion before it reaches the change log.
 * open: "Like it" (-> change log for approval, or copy when WordPress is not connected) or "Don't like it" (another one,
 * up to 3 in all); choosing: pick one of the three; accepted: where it went, then "Do the next one".
 */
export function ReviewCard({ projectId, s, onNext, nextBusy, site }) {
  const dislike = useDislikeSuggestion(projectId)
  const choose = useChooseSuggestion(projectId)
  const [picked, setPicked] = useState(null)
  const [error, setError] = useState(null)
  const busy = dislike.isPending || choose.isPending
  const n = s.candidates.length
  const latest = s.candidates[n - 1]
  const chosen = s.chosenIndex != null ? s.candidates[s.chosenIndex] : null
  const fail = (e) => setError(agentErrorMessage(e, 'That did not work. Nothing was changed; try again.'))
  const doLike = (index) => { setError(null); choose.mutate({ suggestionId: s.id, index }, { onError: fail }) }
  const doDislike = () => { setError(null); dislike.mutate(s.id, { onError: fail }) }
  const shownError = error || (s.lastError ? codeMessage(s.lastError.code, s.lastError.message) : null)

  if (s.status === 'accepted') {
    return (
      <div data-testid="review-card" data-status="accepted" className="flex flex-col gap-2.5 rounded-[16px] border border-good-border bg-card p-4">
        <CardHead tag="Waiting for your approval" s={s} />
        <Value text={chosen?.value} />
        <p role="status" className="m-0 flex items-center gap-1.5 text-[13px] font-semibold text-good-ink"><Check className="size-4" aria-hidden="true" />Added to the change log. Nothing changes on your website until you approve it.</p>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild size="sm" variant="outline"><Link href="/app/agent/changes">Review in Change log</Link></Button>
          <NextButton onNext={onNext} nextBusy={nextBusy} />
        </div>
      </div>
    )
  }
  if (s.status === 'accepted_manual') {
    return (
      <div data-testid="review-card" data-status="accepted_manual" className="flex flex-col gap-2.5 rounded-[16px] border border-line bg-card p-4">
        <CardHead tag="Apply to your website" s={s} />
        <Value text={chosen?.value} />
        <div className="flex flex-wrap items-center gap-2">
          <CopyButton text={chosen?.value || ''} />
          <ConnectButton site={site} variant="outline" />
          <NextButton onNext={onNext} nextBusy={nextBusy} />
        </div>
        <ManualNote label={s.fieldLabel} site={site} field={s.field} lastError={s.lastError} />
      </div>
    )
  }
  if (s.status === 'choosing') {
    return (
      <div data-testid="review-card" data-status="choosing" className="flex flex-col gap-2.5 rounded-[16px] border border-line bg-card p-4">
        <CardHead tag="Pick one" s={s} />
        <Now value={s.currentValue} />
        <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
          <legend className="mb-1 text-[13px] font-semibold">You didn&apos;t like these three. Which one should be used?</legend>
          {s.candidates.map((c, i) => (
            <label key={i} className={`flex cursor-pointer items-start gap-2.5 rounded-[10px] border px-3 py-2 text-[14px] leading-[1.5] ${picked === i ? 'border-indigo bg-indigo/5' : 'border-line'}`}>
              <input type="radio" name={`pick-${s.id}`} className="mt-1" checked={picked === i} onChange={() => setPicked(i)} disabled={busy} />
              <span className="flex flex-col"><span className="break-words font-semibold">{c.value}</span><span className="text-[12px] text-text-soft">{c.chars} characters{c.reason ? ` · ${c.reason}` : ''}</span></span>
            </label>
          ))}
        </fieldset>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" disabled={picked === null || busy} onClick={() => doLike(picked)}>{choose.isPending ? 'Adding…' : 'Use this one'}</Button>
        </div>
        {shownError && <p role="alert" className="m-0 text-[12.5px] font-bold text-poor-ink">{shownError}</p>}
      </div>
    )
  }
  const left = s.maxCandidates - n
  return (
    <div data-testid="review-card" data-status="open" className="flex flex-col gap-2.5 rounded-[16px] border border-line bg-card p-4">
      <CardHead tag={n > 1 ? `Suggestion ${n} of ${s.maxCandidates}` : 'Suggestion'} s={s} />
      <Now value={s.currentValue} />
      <Value text={latest?.value} />
      <div className="text-[12.5px] text-text-soft">{latest?.chars} characters{latest?.reason ? ` · ${latest.reason}` : ''}</div>
      <p className="m-0 text-[13px] font-semibold">Do you like this {String(s.fieldLabel).toLowerCase()}?</p>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" disabled={busy} onClick={() => doLike()}><ThumbsUp className="size-4" aria-hidden="true" />{choose.isPending ? 'Adding…' : 'Like it'}</Button>
        <Button size="sm" variant="outline" disabled={busy} onClick={doDislike}>
          <RefreshCw className={`size-4 ${dislike.isPending ? 'animate-spin motion-reduce:animate-none' : ''}`} aria-hidden="true" />
          {dislike.isPending ? 'Writing another…' : left > 0 ? `Don't like it, try another (${left} left)` : 'Don\'t like it, show all 3'}
        </Button>
      </div>
      <p className="m-0 text-[12px] text-text-soft">Like it to add it to the change log for your approval. Nothing changes on your website until you approve it.</p>
      {shownError && <p role="alert" className="m-0 text-[12.5px] font-bold text-poor-ink">{shownError}</p>}
    </div>
  )
}

export default function RunSuggestions({ projectId, runId, steps, onNext, nextBusy }) {
  const list = runSuggestions(steps)
  const stored = list.some((s) => s.suggestionId)
  const q = useRunSuggestions(projectId, runId, stored && !!projectId)
  const toolsQ = useAgentTools(projectId)
  const site = siteConnection(toolsQ.data?.data)
  if (!list.length) return null
  const byId = new Map((q.data?.data?.items || []).map((s) => [s.id, s]))
  return (
    <div className="flex flex-col gap-2.5">
      {list.map((s) => {
        const saved = s.suggestionId ? byId.get(s.suggestionId) : null
        // While a stored suggestion loads, show nothing rather than a copy-only card that would offer the wrong action.
        if (s.suggestionId && !saved && q.isLoading) return <p key={s.key} role="status" className="m-0 text-[13px] text-text-soft">Loading the suggestion…</p>
        return saved
          ? <ReviewCard key={s.key} projectId={projectId} s={saved} onNext={onNext} nextBusy={nextBusy} site={site} />
          : <SuggestionCard key={s.key} s={s} site={site} />
      })}
    </div>
  )
}
