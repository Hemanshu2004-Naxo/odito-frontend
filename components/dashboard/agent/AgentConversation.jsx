"use client"

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { AlertTriangle, ArrowDown, ArrowLeft, Check, ChevronRight, Copy, ListOrdered, RotateCcw, Square } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAgentRun } from '@/hooks/useAgent'
import { agentErrorMessage, codeMessage } from '@/lib/agent/agentErrors'
import { runStatusView, isActiveRun, runTitle, runMeta, isOpenProposal, agentPhase, agentStepDone, thoughtLabel, followUpsFor, NEXT_ONE, taskText } from '@/lib/agent/agentView'
import RunProposals from './RunProposals'
import RunSuggestions from './SuggestionCards'
import AuthorFixCards from './AuthorFixCards'
import SchemaTypeCard from './SchemaTypeCard'
import LiveAnswer from './LiveAnswer'
import { useChatScroll } from './useChatScroll'
import { AgentAvatar, LoadingRows, ErrorNote, StateCard } from './parts'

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
 * ChatGPT/Claude-style thinking line. While the agent works: moving dots and ONE short shimmering word for what it is
 * doing now (Thinking… / Checking… / Analyzing… / Generating…). No tool names, no step boxes. From the moment the
 * answer is being written: a quiet "Thought for 18s" above it that expands into plain past-tense lines ("Checked your
 * data ×2"). It is there before the answer's first word, so nothing moves when the answer is finished.
 */
/** The word, kept at least CALM_MS, so quick steps do not flicker past. */
const CALM_MS = 800
function useCalmWord(word) {
  const [shown, setShown] = useState(word)
  const since = useRef(0)
  useEffect(() => { since.current = Date.now() }, [shown])
  useEffect(() => {
    if (word === shown) return undefined
    const timer = setTimeout(() => setShown(word), Math.max(0, CALM_MS - (Date.now() - since.current)))
    return () => clearTimeout(timer)
  }, [word, shown])
  return shown
}

function WorkingWord({ word }) {
  return (
    <div role="status" className="flex min-h-[34px] items-center gap-2.5 self-start text-[14.5px]">
      <span aria-hidden="true" className="agent-dots"><span className="bg-indigo" /><span className="bg-accent-violet" /><span className="bg-mint" /></span>
      <span className="agent-shimmer font-semibold text-text-soft">{useCalmWord(word)}…</span>
    </div>
  )
}

const FAILED = { Checking: 'Could not check that data', Analyzing: 'Could not analyze that data', Generating: 'A proposal was refused', Thinking: 'Something went wrong' }

function ThinkingLine({ run, lines, active, writing }) {
  const [open, setOpen] = useState(false)
  // How long the owner watched it think, kept so the label does not change when the run's own times arrive.
  const [startedAt] = useState(() => Date.now())
  const [watched, setWatched] = useState(null)
  useEffect(() => { if (writing) setWatched(Date.now() - startedAt) }, [writing, startedAt])
  const working = active && !writing
  if (!lines.length && !working) return null
  const running = working ? [...lines].reverse().find((s) => s.type === 'tool_use') : null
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

  if (working) return <WorkingWord word={agentPhase(running?.toolName)} />
  return (
    <div className="flex flex-col self-start">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="inline-flex items-center gap-1.5 rounded-md text-[13.5px] font-semibold text-text-soft hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40">
        {watched === null ? thoughtLabel(run) : thoughtLabel({ startedAt: 0, finishedAt: watched })}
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
function RunState({ run, proposals, hasAnswer = false, onRetry, retrying, canRetry = true }) {
  const v = runStatusView(run)
  const open = proposals.filter(isOpenProposal).length
  const applied = proposals.filter((c) => ['verified', 'executed'].includes(c.status)).length
  // While it works, the thinking line above says so (Stop is in the message box); no big card.
  if (isActiveRun(run)) return null
  if (run.status === 'completed') return null
  // Blocked before any AI call: the reply above already says what to connect; no error card.
  if (run.status === 'blocked') return null
  if (run.status === 'cancelled') {
    // Stopped while it was writing and nothing was proposed: the text stays, with a quiet line under it.
    if (hasAnswer && !proposals.length) return <p role="status" className="m-0 text-[13px] text-text-soft">You stopped this answer. No changes were made to your site.</p>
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

function UserMessage({ children }) {
  return (
    <div className="flex justify-end">
      <p className="m-0 max-w-[70%] whitespace-pre-wrap rounded-[18px_18px_4px_18px] bg-hover-bg px-4 py-3 text-[15px] leading-[1.5] text-foreground">{children}</p>
    </div>
  )
}

/** A message that was just sent: shown at once, exactly like a working turn, until the server has its run. */
function PendingTurn({ text }) {
  return (
    <div className="flex flex-col gap-[22px]">
      <UserMessage>{text}</UserMessage>
      <div className="flex items-start gap-3">
        <AgentAvatar />
        <div className="flex min-w-0 flex-1 flex-col gap-3.5 text-[15px] leading-[1.6]"><WorkingWord word="Thinking" /></div>
      </div>
    </div>
  )
}

/** Small actions under a finished answer: copy it, or ask the same again. */
function AnswerActions({ text, onRetry, retrying, hidden = false }) {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return undefined
    const timer = setTimeout(() => setCopied(false), 1800)
    return () => clearTimeout(timer)
  }, [copied])
  const copy = async () => { try { await navigator.clipboard.writeText(text); setCopied(true) } catch { /* clipboard blocked: the text can still be selected */ } }
  const btn = 'inline-flex size-8 items-center justify-center rounded-[9px] text-text-faint hover:bg-hover-bg hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40 disabled:opacity-60'
  if (hidden) return <div aria-hidden="true" className="-mt-1.5 h-8" />
  return (
    <div className="agent-word -ml-2 -mt-1.5 flex items-center gap-0.5">
      <button type="button" onClick={copy} aria-label={copied ? 'Copied' : 'Copy answer'} title={copied ? 'Copied' : 'Copy'} className={btn}>
        {copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
      </button>
      {onRetry && <button type="button" onClick={onRetry} disabled={retrying} aria-label="Ask again" title="Ask again" className={btn}><RotateCcw className="size-4" aria-hidden="true" /></button>}
    </div>
  )
}

// Ends that show their own card at once; every other end waits for its saved answer.
const ENDS_WITHOUT_ANSWER = ['cancelled', 'failed', 'interrupted']

/**
 * One turn of a chat = one run: the request bubble, then the agent's answer — the collapsible work log, its text (the
 * final summary, or the latest model text while it works), the proposals with the permission card, and the run's state
 * card. Live: `live` holds socket status/steps; the run itself is always re-read from the API. `listed`: the run as the chat
 * list has it, shown while the full run loads (so the message itself never turns into grey bars).
 */
export function RunTurn({ projectId, runId, listed = null, live, host, onRetry, retrying, isLatest = true, onNext, nextBusy, after = null }) {
  const q = useAgentRun(projectId, runId)
  const [settled, setSettled] = useState(true) // false while the last words of a live answer still flow in
  const data = q.data?.data || {}
  const steps = data.steps || []
  const lines = useStepLines(steps, live?.steps || [])
  if (q.isLoading && !listed) return <LoadingRows label="Loading this message" rows={3} />
  if (q.isError && !q.data) return <ErrorNote message={agentErrorMessage(q.error, 'Could not load this message.')} onRetry={() => q.refetch()} />
  const { proposals = [] } = data
  const run = data.run || listed
  if (!run) return null
  const loading = !data.run && !isActiveRun(run)
  // While the stored run is active, the socket's newer status (e.g. running -> completed) shows until the refetch lands.
  const shown = live?.status && isActiveRun(run) ? { ...run, status: live.status } : run
  // The answer while it is written (socket); it stays on screen until the saved answer is loaded, so nothing blinks.
  const writing = isActiveRun(run) && live?.answer?.text ? live.answer : null
  // Finished, but neither the live text nor the saved answer is here yet: keep "Thinking…" instead of an empty reply.
  const landing = isActiveRun(run) && !isActiveRun(shown) && !writing && !ENDS_WITHOUT_ANSWER.includes(shown.status)
  const active = isActiveRun(shown) || landing
  const answer = writing ? writing.text : active ? null : run.finalSummary

  return (
    <div className="flex flex-col gap-[22px]">
      {q.isError && <p role="status" className="m-0 text-[12px] font-bold text-fair-ink">Could not refresh this message just now; showing the last known state. It retries automatically.</p>}
      <UserMessage>{taskText(run.task)}</UserMessage>
      <div className="flex items-start gap-3">
        <AgentAvatar />
        <div aria-live={isLatest ? 'polite' : undefined} aria-busy={active} className="flex min-w-0 flex-1 flex-col gap-3.5 text-[15px] leading-[1.6] text-foreground">
          {loading && <LoadingRows label="Loading this answer" rows={3} />}
          <ThinkingLine run={shown} lines={lines} active={active} writing={!!writing && !writing.note} />
          <LiveAnswer text={answer} working={active} cutShort={run.status === 'cancelled'} muted={active && !!writing?.note} onSettled={setSettled} />
          {/* Its place is kept while the answer is written, so nothing moves when it is done. */}
          {answer && !(active && writing?.note) && (isActiveRun(run) || ['completed', 'cancelled'].includes(run.status)) && (
            <AnswerActions hidden={active || isActiveRun(run) || !settled} text={answer} onRetry={isLatest && onRetry ? () => onRetry(run.task) : undefined} retrying={retrying} />
          )}
          {run.status === 'completed' && !loading && !answer && proposals.length === 0 && <p className="m-0">I finished without proposing any change.</p>}
          <RunProposals projectId={projectId} proposals={proposals} host={host} />
          {/* "Fix with AI" (author & schema): the fix cards under the newest answer of the chat, once the agent has answered. */}
          {/* Schema type issue: the server's check of every page, shown at once while the agent is still writing. */}
          {isLatest && run.authorFix?.checkId && <SchemaTypeCard projectId={projectId} checkId={run.authorFix.checkId} />}
          {isLatest && !active && run.authorFix?.pages?.length > 0 && <AuthorFixCards projectId={projectId} fix={run.authorFix} />}
          {/* "Do the next one" only on the newest answer, and only when it asked about the next item. */}
          <RunSuggestions projectId={projectId} runId={run.id} steps={steps} nextBusy={nextBusy}
            onNext={isLatest && !active && onNext && followUpsFor([run])[0] === NEXT_ONE ? onNext : undefined} />
          <RunState run={landing ? run : shown} proposals={proposals} hasAnswer={!!answer} onRetry={() => onRetry?.(run.task)} retrying={retrying} canRetry={isLatest} />
          {!active && settled && !isActiveRun(run) && after && <div data-chat-tail>{after}</div>}
          {run.model?.includes('fake') && <span className="text-[12px] text-text-faint">Development: this run used the scripted fake model, not Claude.</span>}
        </div>
      </div>
    </div>
  )
}

/**
 * One chat (design 1b / 1c): the header bar (title = the first request, meta = the newest message's state), then every
 * message of the chat in order, oldest first, in its own scroll area. Each follow-up the owner sends is a new run in the
 * same chat. The newest turn is at least as tall as the view, so a new message sits at the top and its answer is written
 * into the free space under it (see useChatScroll). `after`: shown under the newest answer once it is complete.
 */
export default function AgentConversation({ projectId, runs = [], byRun = {}, host, onRetry, retrying, openCount = 0, loading, error, onReload, onNext, nextBusy, pendingText = null, after = null, onBack }) {
  const last = runs[runs.length - 1]
  const lastId = last?.id
  const { scrollerRef, turnRef, endRef, onScroll, showJump, jumpToEnd } = useChatScroll(pendingText ? `sending:${pendingText}` : lastId)
  if (loading && !runs.length && !pendingText) return <div className="flex-1 p-6"><LoadingRows label="Loading the chat" rows={4} /></div>
  if (error && !runs.length && !pendingText) return <div className="flex-1 p-6"><ErrorNote message={error} onRetry={onReload} /></div>
  if (!runs.length && !pendingText) return null
  const title = runs.length ? runTitle(runs[0]) : pendingText
  const shownLast = byRun[lastId]?.status && isActiveRun(last) ? { ...last, status: byRun[lastId].status } : last
  const meta = pendingText ? 'Working…' : runMeta(shownLast, openCount).meta
  const newest = 'min-h-[calc(100cqh-44px)]'
  return (
    <>
      <div className="flex flex-none flex-wrap items-center gap-3 border-b border-line px-[22px] py-3">
        {onBack && (
          <button type="button" onClick={onBack} aria-label="All chats" className="inline-flex size-8 items-center justify-center rounded-[9px] border border-line text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40 md:hidden">
            <ArrowLeft className="size-4" aria-hidden="true" />
          </button>
        )}
        <h2 className="m-0 min-w-0 flex-1 truncate text-[15px] font-extrabold" title={title}>{title}</h2>
        <span className="text-[12px] text-text-soft">{runs.length > 1 ? `${runs.length} messages · ` : ''}{meta}</span>
      </div>
      <div className="relative flex min-h-0 flex-1 flex-col">
        <div ref={scrollerRef} onScroll={onScroll} data-testid="chat-scroll" className="min-h-0 flex-1 overflow-y-auto overscroll-contain [container-type:size]">
          <div className="mx-auto flex w-full max-w-[908px] flex-col px-4 pb-[18px] sm:px-6">
            {error && <p role="status" className="m-0 pt-3 text-[12px] font-bold text-fair-ink">Could not refresh this chat just now; showing the last known state. It retries automatically.</p>}
            {runs.map((r) => {
              const newestTurn = r.id === lastId && !pendingText
              return (
                <section key={r.id} ref={newestTurn ? turnRef : undefined} aria-label={`Message: ${runTitle(r)}`} className={`pt-[26px] ${newestTurn ? newest : ''}`}>
                  <div>
                    <RunTurn projectId={projectId} runId={r.id} listed={r} live={byRun[r.id]} host={host} onRetry={onRetry} retrying={retrying} isLatest={newestTurn} onNext={onNext} nextBusy={nextBusy} after={newestTurn ? after : null} />
                    {newestTurn && <div ref={endRef} aria-hidden="true" />}
                  </div>
                </section>
              )
            })}
            {pendingText && (
              <section ref={turnRef} aria-label={`Message: ${pendingText}`} className={`pt-[26px] ${newest}`}>
                <div><PendingTurn text={pendingText} /><div ref={endRef} aria-hidden="true" /></div>
              </section>
            )}
          </div>
        </div>
        {showJump && (
          <button type="button" onClick={jumpToEnd} aria-label="Go to the newest text" className="absolute bottom-3 left-1/2 flex size-9 -translate-x-1/2 items-center justify-center rounded-full border border-line bg-card text-foreground shadow-lift focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40">
            <ArrowDown className="size-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </>
  )
}
