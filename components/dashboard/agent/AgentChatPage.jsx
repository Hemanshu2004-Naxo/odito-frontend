"use client"

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { FileText, MessageCircleQuestion, Plus, Search, Sparkles, TrendingUp, Wrench } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAgentConversations, useAgentConversation, useAgentChanges, useAgentLive, useAgentRun, useCancelAgentRun, useStartAgentRun } from '@/hooks/useAgent'
import { agentErrorMessage } from '@/lib/agent/agentErrors'
import { chatIdFrom, chatQuery } from '@/lib/agent/chatAddress'
import {
  isActiveRun, runTitle, runMeta, groupRunsByDay, greeting, SUGGESTION_CATEGORIES, SUGGESTION_TAGS, followUpsFor, NEXT_ONE,
  canChangeSite, fixSuggestionText, taskText, MANUAL_FIX_TEXT, ASK_MAX,
} from '@/lib/agent/agentView'
import AgentShell from './AgentShell'
import AgentConversation from './AgentConversation'
import ChatComposer, { FIX_TEXT } from './ChatComposer'
import { Pill, TONE, LoadingRows, ErrorNote, OditoMarkTile, StateCard } from './parts'
import { BridgeState } from './AgentSettingsPage'

const CAT_ICON = { fix: Wrench, report: FileText, ask: MessageCircleQuestion, grow: TrendingUp }
const CHATS_PAGE = 30

/**
 * Design: "Your chats" rail — New chat, Search chats, chats grouped by day (of their newest message) with a status line.
 * Each row is one chat, shaped like a run by chatRow() (title = first request, status = newest message).
 */
function ChatRail({ runs, openByRun, currentId, onOpen, onNew, query, onQuery, loading, error, onRetry, hasMore, onMore, chatOpen }) {
  const filtered = query.trim() ? runs.filter((r) => runTitle(r).toLowerCase().includes(query.trim().toLowerCase())) : runs
  const groups = groupRunsByDay(filtered)
  return (
    <aside aria-label="Your chats" className={`${chatOpen ? 'hidden md:flex' : 'flex'} min-h-0 w-full flex-col gap-3.5 border-b border-line bg-surface-subtle px-3 py-4 md:max-w-[280px] md:flex-[1_1_250px] md:border-b-0 md:border-r`}>
      <Button variant="accent" size="lg" className="w-full rounded-[12px]" onClick={onNew}><Plus className="size-4" strokeWidth={2.6} aria-hidden="true" />New chat</Button>
      <label className="flex h-[38px] items-center gap-2 rounded-[11px] border border-line bg-card px-3 text-[13px] text-text-soft focus-within:ring-[3px] focus-within:ring-indigo/40">
        <Search className="size-3.5 flex-none" aria-hidden="true" />
        <span className="sr-only">Search chats</span>
        <input type="search" value={query} onChange={(e) => onQuery(e.target.value)} placeholder="Search chats" className="min-w-0 flex-1 bg-transparent text-foreground outline-none placeholder:text-text-soft" />
      </label>
      <div className="flex max-h-[320px] min-h-0 flex-col gap-3.5 overflow-y-auto md:max-h-none">
        {loading && <LoadingRows label="Loading chats" rows={4} />}
        {error && <ErrorNote message={error} onRetry={onRetry} />}
        {!loading && !error && !runs.length && <span className="px-2.5 text-[12.5px] text-text-soft">No chats yet. Your requests to the agent appear here.</span>}
        {!loading && runs.length > 0 && !filtered.length && <span className="px-2.5 text-[12.5px] text-text-soft">No chat matches “{query.trim()}”.</span>}
        {groups.map((g) => (
          <div key={g.label} className="flex flex-col gap-0.5">
            <span className="px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-[0.05em] text-text-faint">{g.label}</span>
            {g.items.map((r) => {
              const cur = r.id === currentId
              const m = runMeta(r, openByRun[r.id] || 0)
              const Icon = r.task?.kind === 'custom' ? MessageCircleQuestion : Wrench
              return (
                <button
                  key={r.id} type="button" onClick={() => onOpen(r.id, { title: runTitle(r) })} aria-current={cur ? 'page' : undefined}
                  className={`flex w-full items-center gap-[9px] rounded-[10px] px-2.5 py-2 text-left text-foreground hover:bg-nav-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40 ${cur ? 'bg-hover-bg' : ''}`}
                >
                  <span aria-hidden="true" className={`flex size-6 flex-none items-center justify-center rounded-[7px] ${cur ? 'bg-ink text-mint' : 'bg-track text-text-strong'}`}><Icon className="size-3" strokeWidth={2.4} /></span>
                  <span className="flex min-w-0 flex-1 flex-col gap-px">
                    <span className={`truncate text-[13px] ${cur ? 'font-extrabold' : 'font-semibold'}`}>{runTitle(r)}</span>
                    {m.short && <span className={`text-[11px] font-bold ${TONE[m.tone]?.text || 'text-text-soft'}`}>{m.short}</span>}
                  </span>
                </button>
              )
            })}
          </div>
        ))}
        {hasMore && !query && <Button variant="outline" size="sm" className="self-start" onClick={onMore}>Show older chats</Button>}
      </div>
      <span className="mt-auto rounded-[12px] border border-line bg-card px-3 py-2.5 text-[11.5px] leading-[1.45] text-text-soft">
        Chats and their work logs are kept for 30 days. The change log is kept.
      </span>
    </aside>
  )
}

/** Design 1 "new chat (home)": greeting, the large composer, suggestion categories and cards. */
function ChatHome({ host, composer, onPick, tools }) {
  const [cat, setCat] = useState('fix')
  const category = SUGGESTION_CATEGORIES.find((c) => c.key === cat) || SUGGESTION_CATEGORIES[0]
  const Icon = CAT_ICON[category.key] || Sparkles
  return (
    <div className="flex flex-1 flex-col items-center gap-[22px] px-4 pb-10 pt-12 sm:px-8 sm:pt-16">
      <OditoMarkTile size={56} radius={18} mark={32} />
      <div className="flex flex-col items-center gap-1.5 text-center">
        <h2 className="m-0 text-[26px] font-extrabold tracking-[-0.025em] sm:text-[34px]">{greeting()}! What should we work on?</h2>
        <span className="max-w-[620px] text-[15px] leading-[1.5] text-text-strong">Ask anything about {host || 'your site'}, get a summary, or tell me what to fix. I&apos;ll show you every change before it goes live.</span>
      </div>
      {tools && <BridgeState tools={tools} compact />}
      {composer}
      <div className="mt-2 flex w-full max-w-[980px] flex-col gap-3.5">
        <div role="tablist" aria-label="Suggestions" className="flex flex-wrap justify-center gap-1.5">
          {SUGGESTION_CATEGORIES.map((c) => {
            const on = c.key === cat
            const CIcon = CAT_ICON[c.key] || Sparkles
            return (
              <button key={c.key} type="button" role="tab" aria-selected={on} onClick={() => setCat(c.key)}
                className={`inline-flex h-[38px] items-center gap-[7px] rounded-full border px-4 text-[13px] font-bold focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40 ${on ? 'border-ink bg-ink text-on-ink' : 'border-line bg-card text-foreground hover:border-line-hover'}`}>
                <CIcon className="size-3.5" strokeWidth={2.3} aria-hidden="true" />{c.label}
              </button>
            )
          })}
        </div>
        <div role="tabpanel" aria-label={category.label} className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(240px, 100%), 1fr))' }}>
          {category.items.map((s) => {
            const tag = SUGGESTION_TAGS[s.tag]
            return (
              <button key={s.title} type="button" onClick={() => onPick(s)}
                className="flex min-h-[124px] flex-col gap-2 rounded-[16px] border border-line bg-card p-4 text-left text-foreground transition-[box-shadow,transform] hover:-translate-y-px hover:shadow-lift focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40 motion-reduce:transition-none">
                <span className="flex w-full items-center justify-between gap-2">
                  <span aria-hidden="true" className={`flex size-[30px] items-center justify-center rounded-[9px] ${TONE[category.tone]?.pill}`}><Icon className="size-[15px]" strokeWidth={2.3} /></span>
                  <Pill tone={tag.tone}>{tag.label}</Pill>
                </span>
                <strong className="text-[14px] leading-[1.35]">{s.title}</strong>
                <span className="text-[12px] leading-[1.45] text-text-soft">{s.text}</span>
              </button>
            )
          })}
        </div>
        <span className="text-center text-[12px] text-text-faint">Picking a suggestion puts it in the message box; nothing starts until you press Send.</span>
      </div>
    </div>
  )
}

/** A chat for the rail, shaped like a run so runTitle/runMeta/groupRunsByDay work: newest message's state, first request's title. */
export const chatRow = (c) => ({ ...(c.latestRun || {}), id: c.id, task: c.task, createdAt: c.updatedAt || c.createdAt, runIds: c.runIds || [] })

/**
 * /app/agent — Chat (design frames 1, 1b, 1c), like a ChatGPT/Claude chat: `?chat=<title>-<key>` opens a chat (see
 * lib/agent/chatAddress); `?run=<id>` of any run in it works too and turns into that address; neither = the home screen. The first message starts a new chat (POST /agent/runs)
 * and opens it; every next message continues THAT chat (same conversationId; the agent gets the earlier turns) until
 * "New chat". Follow-up chips and suggestions only fill the box.
 */
export default function AgentChatPage() {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const runId = chatIdFrom(params)
  // `?ask=<message>` (a "How to fix" button elsewhere in the app): a new chat that sends the message at once.
  const ask = runId ? null : (params.get('ask') || '').trim().slice(0, ASK_MAX) || null
  const [draft, setDraft] = useState('')
  const [maxProposals, setMaxProposals] = useState(3)
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(CHATS_PAGE)
  const [startError, setStartError] = useState(null)
  const inputRef = useRef(null)

  return (
    <AgentShell section="chat">
      {({ projectId, host, tools }) => (
        <ChatBody
          {...{ projectId, host, tools, runId, ask, draft, setDraft, maxProposals, setMaxProposals, query, setQuery, limit, setLimit, startError, setStartError, inputRef }}
          openRun={(id, { replace = false, title = '' } = {}) => router[replace ? 'replace' : 'push'](id ? `${pathname}${chatQuery(id, title)}` : pathname)}
          oldLink={!params.get('chat') && !!runId}
        />
      )}
    </AgentShell>
  )
}

/** The height left in the window under the page's header and tabs, for an open chat. */
const WINDOW_GAP = 16
function useFillWindow(ref, on) {
  const [height, setHeight] = useState(null)
  useLayoutEffect(() => {
    if (!on) { setHeight(null); return undefined }
    window.scrollTo?.({ top: 0 })
    const measure = () => { if (ref.current) setHeight(Math.round(ref.current.getBoundingClientRect().top + window.scrollY + WINDOW_GAP)) }
    measure()
    if (typeof ResizeObserver === 'undefined') return undefined
    // The header above can change height (badges, wrapping on a narrow window).
    const observer = new ResizeObserver(measure)
    observer.observe(document.body)
    if (ref.current?.previousElementSibling) observer.observe(ref.current.previousElementSibling)
    return () => observer.disconnect()
  }, [ref, on])
  return height === null ? undefined : { height: `calc(100dvh - ${height}px)`, minHeight: 420 }
}

function ChatBody({ projectId, host, tools, runId, ask, draft, setDraft, maxProposals, setMaxProposals, query, setQuery, limit, setLimit, startError, setStartError, inputRef, openRun, oldLink }) {
  const chatsQ = useAgentConversations(projectId, { page: 1, limit })
  const chatQ = useAgentConversation(projectId, runId)
  const openQ = useAgentChanges(projectId, { status: 'proposed', page: 1, limit: 50 })
  const { byRun } = useAgentLive(projectId)
  const start = useStartAgentRun(projectId)
  const cancel = useCancelAgentRun(projectId)
  const sectionRef = useRef(null)
  const rows = useMemo(() => (chatsQ.data?.data?.conversations || []).map(chatRow), [chatsQ.data])
  const total = chatsQ.data?.data?.total || 0
  const chatRuns = runId ? (chatQ.data?.data?.runs || []) : []
  const chatId = runId ? (chatQ.data?.data?.conversation?.id || null) : null
  // An old link (?run=<id>): once its chat is here, the address becomes the readable one (no reload, no extra Back step).
  const chatTitle = chatRuns.length ? runTitle(chatRuns[0]) : ''
  useEffect(() => {
    if (oldLink && chatId && chatTitle) window.history.replaceState(null, '', `${window.location.pathname}${chatQuery(chatId, chatTitle)}`)
  }, [oldLink, chatId, chatTitle])
  const lastRun = chatRuns[chatRuns.length - 1]
  // The chat list leaves out each answer (finalSummary); the newest answer comes from its own run query (the same
  // cached query the conversation renders), so the "Yes, do the next one" chip can see what the agent asked.
  const lastRunQ = useAgentRun(projectId, lastRun?.id)
  const lastRunFull = lastRunQ.data?.data?.run
  const chipRuns = lastRun && lastRunFull ? [...chatRuns.slice(0, -1), { ...lastRun, ...lastRunFull }] : chatRuns
  const openByRunId = useMemo(() => {
    const m = {}
    for (const c of openQ.data?.data?.items || []) m[c.runId] = (m[c.runId] || 0) + 1
    return m
  }, [openQ.data])
  const openByChat = useMemo(() => {
    const m = {}
    for (const r of rows) m[r.id] = r.runIds.reduce((n, id) => n + (openByRunId[id] || 0), 0)
    return m
  }, [rows, openByRunId])
  const chatOpenCount = chatRuns.reduce((n, r) => n + (openByRunId[r.id] || 0), 0)
  useEffect(() => { setStartError(null) }, [runId, setStartError])

  // The newest message is still working (the live socket status wins until the refetch lands).
  const liveStatus = lastRun ? byRun[lastRun.id]?.status : null
  const lastActive = !!lastRun && isActiveRun(lastRun) && (!liveStatus || isActiveRun({ status: liveStatus }))
  const activeCount = rows.filter((r) => isActiveRun(r)).length
  const busyReason = lastActive ? 'odito is still answering. You can send your next message when it is done, or press Stop.'
    : activeCount >= 2 ? 'Two chats are already working on this project. Wait for one to finish.' : null
  // The message just sent, shown at once until its run is in the chat. `from`: the chat it was sent in (null = home).
  const [sent, setSent] = useState(null)
  const sentLanded = !!sent && chatRuns.some((r) => !sent.known.includes(r.id)) && (runId === sent.from || runId === sent.chatId)
  const pendingText = sent && !sentLanded && (runId === sent.from || runId === sent.chatId) ? sent.text : null
  useEffect(() => { if (sentLanded) setSent(null) }, [sentLanded])
  // Sending from the home screen swaps in the chat's own message box: keep the cursor in it.
  const chatOpen = !!runId || !!pendingText
  useEffect(() => { if (pendingText) inputRef.current?.focus({ preventScroll: true }) }, [pendingText, chatOpen, inputRef])
  const fillStyle = useFillWindow(sectionRef, chatOpen)
  const working = lastActive || !!pendingText
  const stop = lastActive && !pendingText ? () => { setStartError(null); inputRef.current?.focus(); cancel.mutate(lastRun.id, { onError: (e) => setStartError(agentErrorMessage(e)) }) } : null
  const chatMissing = !!runId && chatQ.isError && !chatQ.data && (chatQ.error?.status ?? chatQ.error?.response?.status) === 404

  const conn = tools?.connections
  const uses = ['Site audit', conn?.wordpress?.connected && 'WordPress', conn?.wix?.connected && 'Wix', conn?.searchConsole?.connected && 'Search Console', conn?.businessProfile?.connected && 'Reviews'].filter(Boolean)

  // restore: the typed text, put back in the box when the message could not be sent.
  const startTask = (task, { fromAsk = false, restore = null } = {}) => {
    if (start.isPending) return
    setStartError(null)
    setSent({ text: taskText(task), from: runId || null, chatId: null, known: chatRuns.map((r) => r.id) })
    if (restore) setDraft('')
    // In an open chat every message is a follow-up in it; on the home screen it starts a new chat.
    const followUp = runId && chatId ? { conversationId: chatId } : {}
    start.mutate({ ...task, ...followUp }, {
      onSuccess: (res) => {
        if (!res?.data?.run) setSent(null)
        if (followUp.conversationId) return
        const id = res?.data?.run?.conversationId || res?.data?.runId
        setSent((s) => (s && id ? { ...s, chatId: id } : null))
        // A "How to fix" chat replaces the ?ask= address, so Back never lands on it (and sends it) again.
        if (id) openRun(id, { replace: fromAsk, title: runTitle({ task }) })
        else if (fromAsk) openRun(null, { replace: true })
      },
      onError: (e) => { setSent(null); if (restore) setDraft((d) => d || restore); setStartError(agentErrorMessage(e)); if (fromAsk) openRun(null, { replace: true }) },
    })
  }
  // Without WordPress + the Odito plugin (or a connected Wix site) a change request is refused before any work, so the Fix
  // issues suggestions ask for the same fixes as step-by-step instructions the owner applies (never blocked).
  const canChange = canChangeSite(tools)
  const send = () => {
    const t = draft.trim()
    if (t === FIX_TEXT) startTask(canChange ? { kind: 'fix_issues', maxProposals } : { kind: 'custom', text: MANUAL_FIX_TEXT, maxProposals }, { restore: t })
    else startTask({ kind: 'custom', text: t, maxProposals }, { restore: t })
  }
  const pick = (s) => {
    setDraft(s.kind === 'fix_issues' ? (fixSuggestionText(s, canChange) ?? FIX_TEXT) : fixSuggestionText(s, canChange))
    // The box can be above the fold on a small screen: bring it into view so the pick visibly lands somewhere.
    requestAnimationFrame(() => { inputRef.current?.scrollIntoView?.({ block: 'center', behavior: 'smooth' }); inputRef.current?.focus({ preventScroll: true }) })
  }

  // A "How to fix" link: send its message once, as a new chat, then show that chat in place of the ?ask= address. The
  // same message is not sent twice within a minute (a remount or a reload while it starts). A refusal leaves the
  // message in the box with the reason.
  // Sent one tick later and cancelled on cleanup: an effect that React runs twice (Strict Mode) sends only once, from
  // the mount that stays, so the reply still opens the new chat.
  useEffect(() => {
    if (!ask || !projectId) return undefined
    setDraft(ask) // shown at once, so the owner sees what is being sent while the chat starts
    const timer = setTimeout(() => {
      const key = `odito-agent-ask:${projectId}`
      try {
        const last = JSON.parse(sessionStorage.getItem(key) || 'null')
        // Already sent: leave it in the box for the owner to send again on purpose.
        if (last?.text === ask && Date.now() - last.at < 60_000) { setDraft(ask); openRun(null, { replace: true }); return }
        sessionStorage.setItem(key, JSON.stringify({ text: ask, at: Date.now() }))
      } catch { /* storage blocked: send anyway */ }
      startTask({ kind: 'custom', text: ask, maxProposals }, { fromAsk: true, restore: ask })
    }, 0)
    return () => clearTimeout(timer)
  }, [ask, projectId]) // eslint-disable-line react-hooks/exhaustive-deps
  const composerProps = { value: draft, onChange: setDraft, onSend: send, sending: start.isPending, disabledReason: busyReason, error: startError, maxProposals, onMaxProposals: setMaxProposals, uses, ref: inputRef, working, onStop: stop, stopping: cancel.isPending }

  // Suggestions for the next message, under the finished answer (they fill the box; nothing is sent).
  const followUps = lastRun && !lastActive && !pendingText && lastRunFull && !isActiveRun(lastRunFull) && (
      <div className="flex flex-wrap gap-2">
        {followUpsFor(chipRuns).map((f) => (
          <button key={f.label} type="button" onClick={() => { setDraft(f.text); inputRef.current?.focus() }}
            className="h-[34px] max-w-full truncate rounded-full border border-line bg-card px-3 text-[13px] font-semibold text-foreground hover:border-line-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40">{f.label}</button>
        ))}
      </div>
    )

  return (
    <section ref={sectionRef} data-chat-open={chatOpen || undefined} aria-label="odito Agent chat" style={fillStyle} className={`flex flex-col overflow-hidden rounded-[22px] border border-line bg-card md:flex-row ${chatOpen ? '' : 'min-h-[720px]'}`}>
      <ChatRail
        chatOpen={chatOpen}
        runs={rows} openByRun={openByChat} currentId={chatId || runId} onOpen={openRun} onNew={() => { openRun(null); setDraft('') }}
        query={query} onQuery={setQuery} loading={chatsQ.isLoading}
        error={chatsQ.isError && !chatsQ.data ? agentErrorMessage(chatsQ.error, 'Could not load your chats.') : null} onRetry={() => chatsQ.refetch()}
        hasMore={total > rows.length} onMore={() => setLimit((l) => Math.min(l + CHATS_PAGE, 50))}
      />
      <div className={`flex min-w-0 flex-col bg-card ${chatOpen ? 'min-h-0 flex-1 md:flex-[999_1_560px]' : 'flex-[999_1_560px]'}`}>
        {!chatOpen && <ChatHome host={host} tools={tools} onPick={pick} composer={<ChatComposer variant="home" {...composerProps} />} />}
        {chatMissing && (
          <div className="p-6"><StateCard tone="fair" compact title="Chat not found" actions={<Button size="sm" onClick={() => openRun(null)}>New chat</Button>}>It may be older than 30 days, when chats are deleted.</StateCard></div>
        )}
        {chatOpen && !chatMissing && (
          <>
            <AgentConversation
              projectId={projectId} runs={chatRuns} byRun={byRun} host={host} openCount={chatOpenCount} pendingText={pendingText} after={followUps} onBack={() => openRun(null)}
              loading={chatQ.isLoading} error={chatQ.isError ? agentErrorMessage(chatQ.error, 'Could not load this chat.') : null} onReload={() => chatQ.refetch()}
              onRetry={(task) => task && startTask({ kind: task.kind, ...(task.kind === 'custom' ? { text: task.text } : {}), maxProposals: task.maxProposals || maxProposals })} retrying={start.isPending}
              onNext={() => startTask({ kind: 'custom', text: NEXT_ONE.text, maxProposals })} nextBusy={start.isPending || !!busyReason}
            />
            <div className="flex flex-none flex-col items-center gap-2 bg-card px-4 pb-3 pt-2 sm:px-6">
              <ChatComposer variant="chat" {...composerProps} />
              <span className="text-[11px] text-text-faint">odito asks before changing anything on your site. Medical content always needs a person&apos;s review.</span>
            </div>
          </>
        )}
      </div>
    </section>
  )
}
