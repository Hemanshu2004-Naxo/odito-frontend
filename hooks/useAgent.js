"use client"

import { useEffect, useRef, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import agentService from '@/services/agentService'
import socketService, { ConnectionState } from '@/lib/socketService'
import { staleTimes } from '@/lib/query/stale-times'
import { ACTIVE_RUN } from '@/lib/agent/agentView'
import { applyAnswerText } from '@/lib/agent/liveAnswer'
import { useOptimisticMutation } from '@/lib/optimistic/optimistic'

/** Query keys (own namespace; nothing else shares them). */
export const agentKeys = Object.freeze({
  all: (projectId) => ['agent', projectId],
  runs: (projectId, params) => ['agent', projectId, 'runs', params],
  run: (projectId, runId) => ['agent', projectId, 'run', runId],
  conversations: (projectId, params) => ['agent', projectId, 'conversations', params],
  conversation: (projectId, id) => ['agent', projectId, 'conversation', id],
  changes: (projectId, params) => ['agent', projectId, 'changes', params],
  change: (projectId, changeId) => ['agent', projectId, 'change', changeId],
  tools: (projectId) => ['agent', projectId, 'tools'],
  capabilities: (projectId) => ['agent', projectId, 'capabilities'],
  policies: (projectId) => ['agent', projectId, 'policies'],
  drafts: (projectId, status) => ['agent', projectId, 'drafts', status],
  suggestions: (projectId, runId) => ['agent', projectId, 'suggestions', runId],
})

const ACTIVE_POLL_MS = 4000

export function useAgentRuns(projectId, params = { page: 1, limit: 10 }) {
  return useQuery({
    queryKey: agentKeys.runs(projectId, params),
    queryFn: () => agentService.listRuns(projectId, params),
    enabled: !!projectId,
    staleTime: staleTimes.DYNAMIC,
    placeholderData: (prev) => prev,
    // Fallback for a missed socket event: poll only while a run is active.
    refetchInterval: (q) => ((q.state.data?.data?.runs || []).some((r) => ACTIVE_RUN.includes(r.status)) ? ACTIVE_POLL_MS : false),
  })
}

/** Chats for the rail: one item per conversation. Polls only while a chat's latest run is active. */
export function useAgentConversations(projectId, params = { page: 1, limit: 30 }) {
  return useQuery({
    queryKey: agentKeys.conversations(projectId, params),
    queryFn: () => agentService.listConversations(projectId, params),
    enabled: !!projectId,
    staleTime: staleTimes.DYNAMIC,
    placeholderData: (prev) => prev,
    refetchInterval: (q) => ((q.state.data?.data?.conversations || []).some((c) => ACTIVE_RUN.includes(c.latestRun?.status)) ? ACTIVE_POLL_MS : false),
  })
}

/** One chat's runs (oldest first); `id` may be any run id in the chat. Polls while its newest run is active. */
export function useAgentConversation(projectId, id) {
  return useQuery({
    queryKey: agentKeys.conversation(projectId, id),
    queryFn: () => agentService.getConversation(projectId, id),
    retry: (count, error) => error?.status !== 404 && count < 2, // a deleted chat stays deleted
    enabled: !!projectId && !!id,
    staleTime: staleTimes.DYNAMIC,
    placeholderData: (prev) => (prev?.data?.runs?.some((r) => r.id === id) || prev?.data?.conversation?.id === id ? prev : undefined),
    refetchInterval: (q) => (ACTIVE_RUN.includes(q.state.data?.data?.runs?.at(-1)?.status) ? ACTIVE_POLL_MS : false),
  })
}

/** One run with its steps and proposals. Polls while the run is active (socket events also refetch it). */
export function useAgentRun(projectId, runId) {
  return useQuery({
    queryKey: agentKeys.run(projectId, runId),
    queryFn: () => agentService.getRun(projectId, runId),
    enabled: !!projectId && !!runId,
    staleTime: staleTimes.DYNAMIC,
    refetchInterval: (q) => (ACTIVE_RUN.includes(q.state.data?.data?.run?.status) ? ACTIVE_POLL_MS : false),
  })
}

export function useAgentChanges(projectId, params = { page: 1, limit: 20 }) {
  return useQuery({
    queryKey: agentKeys.changes(projectId, params),
    queryFn: () => agentService.listChanges(projectId, params),
    enabled: !!projectId,
    staleTime: staleTimes.DYNAMIC,
    placeholderData: (prev) => prev,
  })
}

/** One change by id (used by the Wix homepage SEO editor's approval card). */
export function useAgentChange(projectId, changeId) {
  return useQuery({
    queryKey: agentKeys.change(projectId, changeId),
    queryFn: () => agentService.getChange(projectId, changeId),
    enabled: !!projectId && !!changeId,
    staleTime: staleTimes.DYNAMIC,
  })
}

/**
 * Totals per change status for the key-number boxes and tab badges: one `limit=1` list call per status (the server
 * returns `total`). `statuses` may include 'all' (no filter). Returns { counts: {status: n|null}, isLoading }.
 */
export function useAgentChangeCounts(projectId, statuses = []) {
  // ONE request for every status (was one `limit=1` list call per status). Keyed under 'changes', so every
  // invalidation of the change lists refreshes it too.
  const q = useQuery({
    queryKey: agentKeys.changes(projectId, { counts: true }),
    queryFn: () => agentService.countChanges(projectId),
    enabled: !!projectId && statuses.length > 0,
    staleTime: staleTimes.DYNAMIC,
  })
  const data = q.data?.data
  const counts = {}
  statuses.forEach((s) => { const t = s === 'all' ? data?.total : data?.byStatus?.[s]; counts[s] = Number.isFinite(t) ? t : null })
  return { counts, isLoading: q.isLoading }
}

/** The agent's capability registry: { capabilities: [{ key, label, scope, issueCodes, manual, ... }] }. */
export function useAgentCapabilities(projectId) {
  return useQuery({
    queryKey: agentKeys.capabilities(projectId),
    queryFn: () => agentService.getCapabilities(projectId),
    enabled: !!projectId,
    staleTime: staleTimes.STANDARD,
  })
}

export function useAgentTools(projectId) {
  return useQuery({
    queryKey: agentKeys.tools(projectId),
    queryFn: () => agentService.getTools(projectId),
    enabled: !!projectId,
    staleTime: staleTimes.STANDARD,
  })
}

export function useAgentPolicies(projectId) {
  return useQuery({
    queryKey: agentKeys.policies(projectId),
    queryFn: () => agentService.getPolicies(projectId),
    enabled: !!projectId,
    staleTime: staleTimes.STANDARD,
  })
}

export function useAgentReviewDrafts(projectId, status = 'draft') {
  return useQuery({
    queryKey: agentKeys.drafts(projectId, status),
    queryFn: () => agentService.listReviewDrafts(projectId, { status }),
    enabled: !!projectId,
    staleTime: staleTimes.DYNAMIC,
  })
}

// What a run or a change can never alter. Left alone after an action: the tools list asks the live WordPress site, which takes seconds.
const SETTINGS_KEYS = ['tools', 'capabilities', 'policies']
const invalidateAgent = (qc, projectId) => qc.invalidateQueries({ queryKey: agentKeys.all(projectId), predicate: (q) => !SETTINGS_KEYS.includes(q.queryKey[2]) })

/** Puts a just-started run into its chat at once, so the chat shows it without waiting for a reload. */
function addRunToChat(qc, projectId, run) {
  if (!run?.id || !run.status) return
  const chatId = run.conversationId || run.id
  const add = (old) => {
    const runs = old?.data?.runs || []
    return runs.some((r) => r.id === run.id) ? old : { ...old, data: { ...old?.data, conversation: old?.data?.conversation || { id: chatId, runCount: 1 }, runs: [...runs, run] } }
  }
  // The open chat may be cached under the id of any of its runs.
  qc.setQueriesData({ queryKey: [...agentKeys.all(projectId), 'conversation'], predicate: (q) => q.state.data?.data?.conversation?.id === chatId }, add)
  if (chatId === run.id) qc.setQueryData(agentKeys.conversation(projectId, chatId), add)
}

/** A mutation that ignores a second call while one is in flight (double click guard). */
function useGuardedMutation(options) {
  const inFlight = useRef(false)
  const m = useMutation({ ...options, onSettled: (...a) => { inFlight.current = false; options.onSettled?.(...a) } })
  return {
    ...m,
    mutate: (vars, opts) => { if (inFlight.current) return; inFlight.current = true; m.mutate(vars, opts) },
    mutateAsync: (vars, opts) => { if (inFlight.current) return Promise.resolve(undefined); inFlight.current = true; return m.mutateAsync(vars, opts) },
  }
}

export function useStartAgentRun(projectId) {
  const qc = useQueryClient()
  return useGuardedMutation({
    mutationFn: (task) => agentService.startRun(projectId, task),
    // Not returned: the message counts as sent once the server has it, not after every list is loaded again.
    onSuccess: (res) => { addRunToChat(qc, projectId, res?.data?.run); invalidateAgent(qc, projectId) },
  })
}
export function useCancelAgentRun(projectId) {
  const qc = useQueryClient()
  return useGuardedMutation({ mutationFn: (runId) => agentService.cancelRun(projectId, runId), onSuccess: () => { invalidateAgent(qc, projectId) } })
}
export function useApproveChange(projectId) {
  const qc = useQueryClient()
  return useMutation({ mutationFn: (changeId) => agentService.approveChange(projectId, changeId), onSettled: () => invalidateAgent(qc, projectId) })
}
export function useRejectChange(projectId) {
  const qc = useQueryClient()
  return useMutation({ mutationFn: (changeId) => agentService.rejectChange(projectId, changeId), onSettled: () => invalidateAgent(qc, projectId) })
}
export function useUndoChange(projectId) {
  const qc = useQueryClient()
  return useMutation({ mutationFn: (changeId) => agentService.undoChange(projectId, changeId), onSettled: () => invalidateAgent(qc, projectId) })
}
/** The run's suggestions (like / another one / pick one). Loaded only when the run has suggest_change results. */
export function useRunSuggestions(projectId, runId, enabled = true) {
  return useQuery({
    queryKey: agentKeys.suggestions(projectId, runId),
    queryFn: () => agentService.listRunSuggestions(projectId, runId),
    enabled: !!projectId && !!runId && enabled,
    staleTime: staleTimes.DYNAMIC,
  })
}
export function useDislikeSuggestion(projectId) {
  const qc = useQueryClient()
  return useMutation({ mutationFn: (suggestionId) => agentService.dislikeSuggestion(projectId, suggestionId), onSettled: () => invalidateAgent(qc, projectId) })
}
export function useChooseSuggestion(projectId) {
  const qc = useQueryClient()
  return useMutation({ mutationFn: ({ suggestionId, index }) => agentService.chooseSuggestion(projectId, suggestionId, index), onSettled: () => invalidateAgent(qc, projectId) })
}
export function useReapplyChange(projectId) {
  const qc = useQueryClient()
  return useMutation({ mutationFn: (changeId) => agentService.reapplyChange(projectId, changeId), onSettled: () => invalidateAgent(qc, projectId) })
}
/**
 * Ask / Never per tool. Optimistic (lib/optimistic): the choice shows at once; clicks go out in order and the last one
 * per tool wins; a refusal puts the saved mode back with a Retry toast.
 */
export function useSetAgentPolicy(projectId) {
  return useOptimisticMutation({
    mutationFn: ({ tool, mode }) => agentService.setPolicy(projectId, tool, mode),
    scope: { id: `agent-policy:${projectId}` },
    optimistic: {
      group: () => `agent-policies:${projectId}`,
      entity: ({ tool }) => `agent-policy:${projectId}:${tool}`,
      patches: ({ tool, mode }) => [{
        queryKey: agentKeys.policies(projectId),
        exact: true,
        update: (old) => (Array.isArray(old?.data?.policies) ? { ...old, data: { ...old.data, policies: old.data.policies.map((p) => (p.tool === tool ? { ...p, mode } : p)) } } : old),
      }],
      // The server answers with every tool's mode; only written when no newer click is waiting (reconcile runs for the latest only).
      reconcile: (res, _vars, qc) => { if (res?.data?.policies) qc.setQueryData(agentKeys.policies(projectId), res) },
      invalidate: () => [agentKeys.policies(projectId), agentKeys.tools(projectId)],
      errorMessage: "Couldn't change what the agent may do.",
    },
  })
}
/** Discard a review reply draft: gone from the list at once, sent after the 5 s Undo toast (there is no un-discard on the server). */
export function useDiscardReviewDraft(projectId) {
  return useOptimisticMutation({
    mutationFn: (draftId) => agentService.discardReviewDraft(projectId, draftId),
    optimistic: {
      group: () => `agent-drafts:${projectId}`,
      entity: (draftId) => `agent-draft:${draftId}`,
      patches: (draftId) => [{
        queryKey: [...agentKeys.all(projectId), 'drafts'],
        update: (old) => (Array.isArray(old?.data?.drafts) ? { ...old, data: { ...old.data, drafts: old.data.drafts.filter((d) => d.id !== draftId) } } : old),
      }],
      undo: { group: () => `agent-drafts-discard:${projectId}`, message: (n) => (n === 1 ? 'Draft discarded' : `${n} drafts discarded`) },
      invalidate: () => [[...agentKeys.all(projectId), 'drafts']],
      errorMessage: "Couldn't discard the draft.",
    },
  })
}

export const AGENT_EVENTS = Object.freeze({ status: 'agent:run:status', step: 'agent:run:step', proposal: 'agent:run:proposal', text: 'agent:run:text' })
const MAX_LIVE_STEPS = 60

/**
 * Live updates for the project's agent runs. Joins the project room through the server's ownership-checked
 * `join-project`. Status, step and proposal events carry only ids, codes and counters: each one refetches the affected
 * run (and the lists) from the authenticated API; a reconnect refetches everything. Text events carry the answer while
 * it is written; it is only shown until the saved answer is loaded.
 * Returns { byRun: { [runId]: { status, steps: [{index,type,toolName,code,isError}], answer: {turn,text,note} } }, connection }
 * for the live view between refetches.
 */
export function useAgentLive(projectId) {
  const qc = useQueryClient()
  const [byRun, setByRun] = useState({})
  const [connection, setConnection] = useState(() => socketService.getState?.() || null)

  useEffect(() => {
    if (!projectId) return undefined
    setByRun({})
    const refetchRun = (runId) => {
      if (runId) qc.invalidateQueries({ queryKey: agentKeys.run(projectId, runId) })
      qc.invalidateQueries({ queryKey: [...agentKeys.all(projectId), 'runs'] })
      qc.invalidateQueries({ queryKey: [...agentKeys.all(projectId), 'conversations'] })
      qc.invalidateQueries({ queryKey: [...agentKeys.all(projectId), 'conversation'] })
    }
    const onStatus = (p) => {
      if (!p || p.projectId !== projectId) return
      setByRun((prev) => ({ ...prev, [p.runId]: { ...(prev[p.runId] || { steps: [] }), status: p.status, stopReason: p.stopReason ?? null } }))
      refetchRun(p.runId)
      if (!ACTIVE_RUN.includes(p.status)) qc.invalidateQueries({ queryKey: [...agentKeys.all(projectId), 'changes'] })
    }
    const onStep = (p) => {
      if (!p || p.projectId !== projectId) return
      setByRun((prev) => {
        const cur = prev[p.runId] || { steps: [] }
        if (cur.steps.some((s) => s.index === p.index)) return prev
        const steps = [...cur.steps, { index: p.index, type: p.type, toolName: p.toolName, resultCode: p.code, isError: p.isError }].slice(-MAX_LIVE_STEPS)
        const answer = p.type === 'tool_use' && cur.answer ? { ...cur.answer, note: true } : cur.answer
        return { ...prev, [p.runId]: { ...cur, steps, answer } }
      })
      if (p.type === 'tool_result' || p.type === 'model_text') refetchRun(p.runId)
    }
    const onText = (p) => {
      if (!p || p.projectId !== projectId) return
      setByRun((prev) => {
        const cur = prev[p.runId] || { steps: [] }
        const answer = applyAnswerText(cur.answer, p)
        return answer === cur.answer ? prev : { ...prev, [p.runId]: { ...cur, answer } }
      })
    }
    const onProposal = (p) => {
      if (!p || p.projectId !== projectId) return
      refetchRun(p.runId)
      qc.invalidateQueries({ queryKey: [...agentKeys.all(projectId), 'changes'] })
    }
    socketService.addEventListener(AGENT_EVENTS.status, onStatus)
    socketService.addEventListener(AGENT_EVENTS.step, onStep)
    socketService.addEventListener(AGENT_EVENTS.proposal, onProposal)
    socketService.addEventListener(AGENT_EVENTS.text, onText)
    socketService.joinProject(projectId)
    const offState = socketService.onConnectionStateChange?.((next, prev) => {
      setConnection(next)
      if (next === ConnectionState.CONNECTED && prev === ConnectionState.RECONNECTING) {
        socketService.joinProject(projectId)
        setByRun({})
        qc.invalidateQueries({ queryKey: agentKeys.all(projectId) })
      }
    })
    return () => {
      socketService.removeEventListener(AGENT_EVENTS.status, onStatus)
      socketService.removeEventListener(AGENT_EVENTS.step, onStep)
      socketService.removeEventListener(AGENT_EVENTS.proposal, onProposal)
      socketService.removeEventListener(AGENT_EVENTS.text, onText)
      offState?.()
    }
  }, [projectId, qc])

  return { byRun, connection }
}
