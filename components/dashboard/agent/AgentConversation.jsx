"use client"

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { AlertTriangle, ChevronRight, ListOrdered, Loader2, Square } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAgentRun, useCancelAgentRun } from '@/hooks/useAgent'
import { agentErrorMessage, codeMessage } from '@/lib/agent/agentErrors'
import { runStatusView, isActiveRun, runTitle, runMeta, isOpenProposal, agentPhase, agentStepDone, thoughtLabel, followUpsFor, NEXT_ONE } from '@/lib/agent/agentView'
import RunProposals from './RunProposals'
import RunSuggestions from './SuggestionCards'
import AuthorFixCards from './AuthorFixCards'
import SchemaTypeCard from './SchemaTypeCard'
import { AgentAvatar, AgentMarkdown, LoadingRows, ErrorNote, StateCard } from './parts'

/** Merge stored steps with live socket steps; keep tool results, errors and the tool call still running. */
function useStepLines(steps, liveSteps) {
  return useMemo(() => {
    const stored = new Set(steps.map((s) => s.index))
    const merged = [...steps, ...liveSteps.filter((s) => !stored.has(s.index))].sort((a, b) => a.index - b.index)
    const lastResult = merged.reduce((m, s) => (s.type === 'tool_result' ? Math.max(m, s.index) : m), -1)
    return merged.filter((s) => s.type === 'tool_result' || s.type === 'error' || (s.type === 'tool_use' && s.index > lastResult))
  }, [steps, liveSteps])
}

/**
 * ChatGPT/Claude-style thinking line. While the agent works: ONE short shimmering word for what it is doing now
 * (Thinking… / Checking… / Analyzing… / Generating…) and a small Stop. No tool names, no step boxes. When it is done:
 * a quiet "Thought for 18s" that expands into plain past-tense lines ("Checked your data ×2").
 */
const FAILED = { Checking: 'Could not check that data', Analyzing: 'Could not analyze that data', Generating: 'A proposal was refused', Thinking: 'Something went wrong' }

function ThinkingLine({ run, lines, active, onCancel, cancelling }) {
  const [open, setOpen] = useState(false)
  if (!lines.length && !active) return null
  const running = active ? [...lines].reverse().find((s) => s.type === 'tool_use') : null
  const word = active ? agentPhase(running?.toolName) : null
  // Collapse repeats: consecutive finished steps with the same line become "… ×n".
  const done = []
  for (const s of lines) {
    if (s.type === 'tool_use') continue
    const bad = s.type === 'error' || s.isError
    const text = s.type === 'error' ? 'Something went wrong' : bad ? FAILED[agentPhase(s.toolName)] : agentStepDone(s.toolName)
    const prev = done[done.length - 1]
    if (prev && prev.text === text) prev.n += 1
    else done.push({ key: s.index, text, bad, reason: bad ? codeMessage(s.resultCode, '') : '', n: 1 })
  }

  if (active) {
    return (
      <div role="status" className="flex items-center gap-2.5 self-start text-[14.5px]">
        <Loader2 aria-hidden="true" className="size-3.5 animate-spin text-text-soft motion-reduce:animate-none" />
        <span className="agent-shimmer font-semibold text-text-soft">{word}…</span>
        {onCancel && (
          <button type="button" onClick={onCancel} disabled={cancelling} className="rounded-full px-2 py-0.5 text-[12.5px] font-bold text-text-faint hover:bg-hover-bg hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40 disabled:opacity-60">
            {cancelling ? 'Stopping…' : 'Stop'}
          </button>
        )}
      </div>
    )
  }
  return (
    <div className="flex flex-col self-start">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="inline-flex items-center gap-1.5 rounded-md text-[13.5px] font-semibold text-text-soft hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40">
        {thoughtLabel(run)}
        <ChevronRight aria-hidden="true" className={`size-3.5 transition-transform motion-reduce:transition-none ${open ? 'rotate-90' : ''}`} strokeWidth={2.4} />
      </button>
      {open && done.length > 0 && (
        <ul aria-label="Agent work log" className="m-0 mt-2 flex list-none flex-col gap-1 border-l-2 border-line pl-3.5">
          {done.map((d) => (
            <li key={d.key} className={`text-[13px] leading-[1.5] ${d.bad ? 'text-poor-ink' : 'text-text-soft'}`}>
              {d.text}{d.n > 1 ? ` ×${d.n}` : ''}{d.reason ? ` — ${d.reason}` : ''}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** The run's state as a design "States" card (loading / cancelled / failed / limit / interrupted). */
function RunState({ run, steps, proposals, onCancel, cancelling, onRetry, retrying, canRetry = true }) {
  const v = runStatusView(run)
  const open = proposals.filter(isOpenProposal).length
  const applied = proposals.filter((c) => ['verified', 'executed'].includes(c.status)).length
  // While it works, the thinking line above says so (and has Stop); no big card.
  if (isActiveRun(run)) return null
  if (run.status === 'completed') return null
  // Blocked before any AI call: the reply above already says what to connect; no error card.
  if (run.status === 'blocked') return null
  if (run.status === 'cancelled') {
    return (
      <StateCard tone="fair" icon={Square} compact title="Run stopped" safe={applied ? `${applied} change${applied === 1 ? '' : 's'} already published stay live and can be undone` : 'No changes were made to your site'}
        actions={<>{open > 0 && <Button asChild size="sm"><Link href="/app/agent/approvals">Review proposals</Link></Button>}<Button asChild variant="outline" size="sm"><Link href="/app/agent/changes">Open change log</Link></Button></>}>
        You stopped the run at step {run.counters?.steps || 0}.{open ? ` ${open} proposal${open === 1 ? ' is' : 's are'} kept and still need your OK.` : ''}
      </StateCard>
    )
  }
  if (run.status === 'limit_reached' || run.status === 'interrupted') {
    return (
      <StateCard tone="fair" icon={ListOrdered} compact title={run.status === 'interrupted' ? 'Run interrupted' : v.label} safe={open ? 'Everything proposed so far is still waiting for you' : 'No changes were made to your site'}
        actions={<>{open > 0 && <Button asChild size="sm"><Link href="/app/agent/approvals">Review proposals</Link></Button>}{canRetry && <Button variant="outline" size="sm" onClick={onRetry} disabled={retrying}>Continue</Button>}</>}>
        {v.message}
      </StateCard>
    )
  }
  return (
    <StateCard tone="poor" icon={AlertTriangle} role="alert" compact title="The run hit an error" safe="No changes were made to your site"
      actions={canRetry ? <Button size="sm" onClick={onRetry} disabled={retrying}>{retrying ? 'Starting…' : 'Try again'}</Button> : undefined}>
      {v.message}
    </StateCard>
  )
}

/**
 * One turn of a chat = one run: the request bubble, then the agent's answer — the collapsible work log, its text (the
 * final summary, or the latest model text while it works), the proposals with the permission card, and the run's state
 * card. Live: `live` holds socket status/steps; the run itself is always re-read from the API.
 */
export function RunTurn({ projectId, runId, live, host, onRetry, retrying, isLatest = true, onNext, nextBusy }) {
  const q = useAgentRun(projectId, runId)
  const cancel = useCancelAgentRun(projectId)
  const [cancelError, setCancelError] = useState(null)
  const data = q.data?.data || {}
  const steps = data.steps || []
  const lines = useStepLines(steps, live?.steps || [])
  if (q.isLoading) return <LoadingRows label="Loading this message" rows={3} />
  if (q.isError && !q.data) return <ErrorNote message={agentErrorMessage(q.error, 'Could not load this message.')} onRetry={() => q.refetch()} />
  const { run, proposals = [] } = data
  if (!run) return null
  // While the stored run is active, the socket's newer status (e.g. running -> completed) shows until the refetch lands.
  const shown = live?.status && isActiveRun(run) ? { ...run, status: live.status } : run
  const active = isActiveRun(shown)
  const answer = active ? null : run.finalSummary
  const doCancel = () => { setCancelError(null); cancel.mutate(run.id, { onError: (e) => setCancelError(agentErrorMessage(e)) }) }

  return (
    <div className="flex flex-col gap-[22px]">
      {q.isError && <p role="status" className="m-0 text-[12px] font-bold text-fair-ink">Could not refresh this message just now; showing the last known state. It retries automatically.</p>}
      <div className="flex justify-end">
        <p className="m-0 max-w-[70%] whitespace-pre-wrap rounded-[18px_18px_4px_18px] bg-hover-bg px-4 py-3 text-[15px] leading-[1.5] text-foreground">
          {run.task?.kind === 'custom' ? run.task.text : `Fix my most important SEO issues${run.task?.maxProposals ? ` (up to ${run.task.maxProposals} changes)` : ''}.`}
        </p>
      </div>
      <div className="flex items-start gap-3">
        <AgentAvatar />
        <div aria-live={isLatest ? 'polite' : undefined} className="flex min-w-0 flex-1 flex-col gap-3.5 text-[15px] leading-[1.6] text-foreground">
          <ThinkingLine run={shown} lines={lines} active={active} onCancel={doCancel} cancelling={cancel.isPending} />
          {answer && <AgentMarkdown text={answer} />}
          {run.status === 'completed' && !answer && proposals.length === 0 && <p className="m-0">I finished without proposing any change.</p>}
          <RunProposals projectId={projectId} proposals={proposals} host={host} />
          {/* "Fix with AI" (author & schema): the fix cards under the newest answer of the chat, once the agent has answered. */}
          {/* Schema type issue: the server's check of every page, shown at once while the agent is still writing. */}
          {isLatest && run.authorFix?.checkId && <SchemaTypeCard projectId={projectId} checkId={run.authorFix.checkId} />}
          {isLatest && !active && run.authorFix?.pages?.length > 0 && <AuthorFixCards projectId={projectId} fix={run.authorFix} />}
          {/* "Do the next one" only on the newest answer, and only when it asked about the next item. */}
          <RunSuggestions projectId={projectId} runId={run.id} steps={steps} nextBusy={nextBusy}
            onNext={isLatest && !active && onNext && followUpsFor([run])[0] === NEXT_ONE ? onNext : undefined} />
          <RunState run={shown} steps={steps} proposals={proposals} onCancel={doCancel} cancelling={cancel.isPending} onRetry={() => onRetry?.(run.task)} retrying={retrying} canRetry={isLatest} />
          {cancelError && <p role="alert" className="m-0 text-[13px] font-bold text-poor-ink">{cancelError}</p>}
          {run.model?.includes('fake') && <span className="text-[12px] text-text-faint">Development: this run used the scripted fake model, not Claude.</span>}
        </div>
      </div>
    </div>
  )
}

/**
 * One chat (design 1b / 1c): the header bar (title = the first request, meta = the newest message's state), then every
 * message of the chat in order, oldest first. Each follow-up the owner sends is a new run in the same chat; the view
 * scrolls to the newest message when the chat opens or grows.
 */
export default function AgentConversation({ projectId, runs = [], byRun = {}, host, onRetry, retrying, openCount = 0, loading, error, onReload, onNext, nextBusy }) {
  const lastRef = useRef(null)
  const last = runs[runs.length - 1]
  const lastId = last?.id
  useEffect(() => {
    if (lastId) lastRef.current?.scrollIntoView?.({ block: 'start', behavior: 'smooth' })
  }, [lastId])
  if (loading && !runs.length) return <div className="p-6"><LoadingRows label="Loading the chat" rows={4} /></div>
  if (error && !runs.length) return <div className="p-6"><ErrorNote message={error} onRetry={onReload} /></div>
  if (!runs.length) return null
  const first = runs[0]
  const shownLast = byRun[lastId]?.status && isActiveRun(last) ? { ...last, status: byRun[lastId].status } : last
  const meta = runMeta(shownLast, openCount)
  return (
    <>
      <div className="flex flex-wrap items-center gap-3 border-b border-line px-[22px] py-3">
        <h2 className="m-0 min-w-[200px] flex-1 truncate text-[15px] font-extrabold" title={runTitle(first)}>{runTitle(first)}</h2>
        <span className="text-[12px] text-text-soft">{runs.length > 1 ? `${runs.length} messages · ` : ''}{meta.meta}</span>
      </div>
      <div className="flex flex-1 flex-col items-center px-4 pb-[18px] pt-[26px] sm:px-6">
        <div className="flex w-full max-w-[860px] flex-col gap-[30px]">
          {error && <p role="status" className="m-0 text-[12px] font-bold text-fair-ink">Could not refresh this chat just now; showing the last known state. It retries automatically.</p>}
          {runs.map((r) => (
            <section key={r.id} ref={r.id === lastId ? lastRef : undefined} aria-label={`Message: ${runTitle(r)}`} className="scroll-mt-4">
              <RunTurn projectId={projectId} runId={r.id} live={byRun[r.id]} host={host} onRetry={onRetry} retrying={retrying} isLatest={r.id === lastId} onNext={onNext} nextBusy={nextBusy} />
            </section>
          ))}
        </div>
      </div>
    </>
  )
}
