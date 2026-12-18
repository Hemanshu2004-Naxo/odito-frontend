"use client"

import { useId, useState } from 'react'
import { ArrowRight, Loader2 } from 'lucide-react'
import { useStartAgentRun } from '@/hooks/useAgent'
import { agentErrorMessage } from '@/lib/agent/agentErrors'
import { SegmentedControl } from '@/components/ui/segmented-control'

export const CUSTOM_MAX = 1000
const SUGGESTIONS = [
  'Fix the titles and meta descriptions that are too long or too short',
  'Find images on my top pages that are missing alt text',
  'Check whether my most important pages are indexed by Google',
  'Draft replies to reviews that have no reply yet',
]

/**
 * The composer (design: chips + "Message odito Agent" textarea + Send). Two kinds of request:
 *   Fix my issues  -> the server writes the task; you choose how many fixes it may propose (1-10)
 *   Ask something  -> your own text, 1-1000 characters, with a live counter
 * Attach is not offered (the agent cannot read files). Starting returns the new run id.
 */
export default function AgentComposer({ projectId, onStarted, disabled = false, disabledReason = null }) {
  const start = useStartAgentRun(projectId)
  const [mode, setMode] = useState('fix_issues')
  const [text, setText] = useState('')
  const [maxProposals, setMaxProposals] = useState(3)
  const [error, setError] = useState(null)
  const textId = useId(); const countId = useId(); const maxId = useId()
  const tooShort = mode === 'custom' && text.trim().length === 0
  const tooLong = text.length > CUSTOM_MAX
  const canSend = !disabled && !start.isPending && (mode === 'fix_issues' || (!tooShort && !tooLong))

  const send = (e) => {
    e?.preventDefault()
    if (!canSend) return
    setError(null)
    const task = mode === 'custom' ? { kind: 'custom', text: text.trim(), maxProposals } : { kind: 'fix_issues', maxProposals }
    start.mutate(task, {
      onSuccess: (res) => { setText(''); onStarted?.(res?.data?.runId) },
      onError: (err) => setError(agentErrorMessage(err)),
    })
  }

  return (
    <form onSubmit={send} className="flex flex-col gap-2.5 border-t border-line bg-surface-subtle px-[18px] pb-[18px] pt-3.5" aria-label="Start an agent run">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SegmentedControl
          label="What should the agent do"
          value={mode}
          onChange={setMode}
          options={[{ value: 'fix_issues', label: 'Fix my issues' }, { value: 'custom', label: 'Ask something' }]}
        />
        <label htmlFor={maxId} className="flex items-center gap-2 text-[12.5px] font-bold text-text-soft">
          Propose up to
          <select id={maxId} value={maxProposals} onChange={(e) => setMaxProposals(Number(e.target.value))} className="h-8 rounded-[9px] border border-line bg-card px-2 text-[13px] font-bold text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40">
            {[1, 2, 3, 5, 10].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
          fixes
        </label>
      </div>
      {mode === 'custom' && (
        <>
          <span className="flex flex-wrap gap-2">
            {SUGGESTIONS.map((s) => (
              <button key={s} type="button" onClick={() => setText(s)} className="h-8 rounded-full border border-line bg-card px-3 text-[12px] font-bold text-foreground hover:border-line-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40">{s}</button>
            ))}
          </span>
          <label htmlFor={textId} className="sr-only">Message odito Agent</label>
          <textarea
            id={textId}
            rows={3}
            value={text}
            onChange={(e) => setText(e.target.value)}
            aria-describedby={countId}
            aria-invalid={tooLong || undefined}
            placeholder="Ask odito Agent to do something on your site or Google profile…"
            className="w-full resize-y rounded-[16px] border-[1.5px] border-info-border bg-card px-4 py-2.5 text-[14px] leading-[1.5] text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40"
            onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) send(e) }}
          />
          <span id={countId} className={`text-right text-[12px] tabular-nums ${tooLong ? 'font-bold text-poor-ink' : 'text-text-faint'}`} aria-live="polite">
            {text.length} / {CUSTOM_MAX}{tooLong ? ' — too long' : ''}
          </span>
        </>
      )}
      {mode === 'fix_issues' && (
        <p className="m-0 text-[13px] text-text-soft">The agent reads your open SEO issues and current page values, then proposes fixes. Nothing goes live until you approve it.</p>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {(error || disabledReason) && <span role={error ? 'alert' : undefined} className="mr-auto text-[13px] font-bold text-poor-ink">{error || disabledReason}</span>}
        <button type="submit" disabled={!canSend} className="inline-flex h-10 items-center gap-2 rounded-[11px] bg-ink px-4 text-[13px] font-extrabold text-on-ink disabled:opacity-50 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40">
          {start.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <ArrowRight className="size-4" aria-hidden="true" />}
          {start.isPending ? 'Starting…' : 'Send to agent'}
        </button>
      </div>
    </form>
  )
}
