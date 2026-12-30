"use client"

import { useState } from 'react'
import { useAgentPolicies, useSetAgentPolicy } from '@/hooks/useAgent'
import { agentErrorMessage } from '@/lib/agent/agentErrors'
import { agentToolLabel } from '@/lib/agent/agentView'
import { Card, CardHead, LoadingRows, ErrorNote } from './parts'

/**
 * Design: "Always ask me before" -> per-tool agent settings. Each action is "Ask before" (the agent may propose it;
 * a person approves every change) or "Never" (the agent does not get the action). Reads show "Allow" instead of
 * "Ask before" because reading changes nothing. There is NO automatic option: the server refuses it.
 */
export const POLICY_CHOICES = Object.freeze({
  read: [{ value: 'ask', label: 'Allow' }, { value: 'never', label: 'Never' }],
  propose: [{ value: 'ask', label: 'Ask before' }, { value: 'never', label: 'Never' }],
  draft: [{ value: 'ask', label: 'Ask before' }, { value: 'never', label: 'Never' }],
})

function PolicyRow({ policy, onSet, pending }) {
  const choices = POLICY_CHOICES[policy.kind] || POLICY_CHOICES.propose
  const label = agentToolLabel(policy.tool).label
  const groupId = `pol-${policy.tool}`
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 border-t border-line-subtle px-4 py-2">
      <span id={groupId} className="text-[13px] font-semibold">{label}</span>
      <span role="radiogroup" aria-labelledby={groupId} className="inline-flex rounded-[10px] bg-segment-track p-[3px]">
        {choices.map((c) => {
          const active = policy.mode === c.value
          return (
            <button
              key={c.value}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={pending}
              onClick={() => { if (!active) onSet(policy.tool, c.value) }}
              className={`h-7 rounded-[8px] px-2.5 text-[12px] font-bold focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40 ${active ? (c.value === 'never' ? 'bg-poor-surface text-poor-ink shadow-segment' : 'bg-card text-foreground shadow-segment') : 'text-text-soft'}`}
            >
              {c.label}
            </button>
          )
        })}
      </span>
    </li>
  )
}

export default function AgentSettingsPanel({ projectId }) {
  const q = useAgentPolicies(projectId)
  const set = useSetAgentPolicy(projectId)
  const [error, setError] = useState(null)
  const policies = q.data?.data?.policies || []
  const onSet = (tool, mode) => {
    setError(null)
    set.mutate({ tool, mode }) // optimistic: a refusal rolls back and the app-wide toast offers Retry
  }
  const groups = [
    ['Changes to your website', policies.filter((p) => p.kind === 'propose')],
    ['Google reviews', policies.filter((p) => p.kind === 'draft')],
    ['Reading data', policies.filter((p) => p.kind === 'read')],
  ]
  return (
    <Card aria-labelledby="agent-settings-title">
      <CardHead id="agent-settings-title" title="Always ask me before" />
      <p className="m-0 px-4 pt-3 text-[12.5px] leading-[1.5] text-text-soft">Every change the agent proposes waits for your approval. Turn an action off with Never and the agent will not use it on this project.</p>
      {q.isLoading && <LoadingRows label="Loading settings" rows={4} />}
      {q.isError && !q.data && <ErrorNote message={agentErrorMessage(q.error, 'Could not load the agent settings.')} onRetry={() => q.refetch()} />}
      {groups.map(([title, rows]) => rows.length > 0 && (
        <div key={title} className="pt-2">
          <h3 className="m-0 px-4 pb-1 text-[11px] font-extrabold uppercase tracking-[0.06em] text-text-faint">{title}</h3>
          <ul className="m-0 list-none p-0">{rows.map((p) => <PolicyRow key={p.tool} policy={p} onSet={onSet} pending={false} />)}</ul>
        </div>
      ))}
      {error && <p role="alert" className="m-0 px-4 py-2 text-[13px] font-bold text-poor-ink">{error}</p>}
      <span className="block h-2" />
    </Card>
  )
}
