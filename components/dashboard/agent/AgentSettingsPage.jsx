"use client"

import { useState } from 'react'
import Link from 'next/link'
import { ArrowUpCircle, Check, Download, Loader2, Plug, ShieldAlert } from 'lucide-react'
import apiService from '@/lib/apiService'
import { Button } from '@/components/ui/button'
import { useAgentPolicies, useSetAgentPolicy, useAgentRuns } from '@/hooks/useAgent'
import { agentErrorMessage } from '@/lib/agent/agentErrors'
import { agentToolLabel, siteConnection } from '@/lib/agent/agentView'
import AgentShell from './AgentShell'
import { Card, Pill, LoadingRows, ErrorNote, StateCard, TableHead } from './parts'

/**
 * Design 5 "States" -> Setup ("Install the Odito plugin") / Update ("Odito plugin out of date") / Connect WordPress /
 * the site refuses Odito (blocked, wrong clock, not allowed any more). Shown on the chat home and in Settings; null when
 * WordPress and the plugin are fine. `tools.bridge` is the plugin's fix engine; its version is not the plugin's version.
 */
export function BridgeState({ tools, compact = false }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  if (!tools) return null
  const wp = tools.connections?.wordpress?.connected
  const bridge = tools.bridge || {}
  const site = siteConnection(tools)
  const wrap = (node) => <div className={compact ? 'w-full max-w-[780px]' : ''}>{node}</div>
  // A Wix site: WordPress and the Odito plugin do not apply. Connected Wix needs no card; otherwise offer Connect Wix.
  if (site.isWix) {
    if (site.wixConnected) return null
    return wrap(
      <StateCard tone="fair" icon={Plug} compact={compact} testId="agent-state-connect-wix" title="Connect Wix to let the agent update your pages" safe="The agent can still read your issues and Google data"
        actions={<Button asChild size="sm"><Link href="/app/settings/profile">Connect Wix</Link></Button>}>
        Your website is built on Wix. Connect it and the agent&apos;s SEO titles and meta descriptions (pages, blog posts and products) go to you for approval, then Odito publishes them on Wix.
      </StateCard>,
    )
  }
  if (!wp) {
    return wrap(
      <StateCard tone="fair" icon={Plug} compact={compact} testId="agent-state-connect" title="Connect WordPress to let the agent propose fixes" safe="The agent can still read your issues and Google data"
        actions={<Button asChild size="sm"><Link href="/app/settings/profile">Connect WordPress</Link></Button>}>
        Without WordPress the agent can read and answer, and Fix issues tells you each fix to make yourself, but it cannot change your pages for you.
      </StateCard>,
    )
  }
  // Before "install the plugin": an unreachable site also looks like one without the plugin.
  const problem = tools.connections.wordpress.problem
  if (problem) {
    return wrap(
      <StateCard tone="poor" icon={ShieldAlert} compact={compact} testId="agent-state-site-problem" title={problem.title || 'Odito cannot use your site right now'} safe="Nothing on your site was changed"
        actions={<Button asChild size="sm"><Link href="/app/settings/profile">{problem.steps?.length ? 'See how to fix it' : 'Open WordPress settings'}</Link></Button>}>
        {problem.message}
      </StateCard>,
    )
  }
  if (bridge.ok) return null
  const download = async () => {
    setBusy(true); setError(null)
    try { await apiService.downloadWordPressPlugin() } catch (e) { setError(agentErrorMessage(e, 'The plugin could not be downloaded. Try again.')) } finally { setBusy(false) }
  }
  const old = bridge.installed
  return wrap(
    <StateCard
      tone="fair" icon={old ? ArrowUpCircle : Plug} compact={compact} testId="agent-state-bridge"
      title={old ? 'Odito plugin out of date' : 'Install the Odito plugin'}
      safe="Nothing on your site changes until you install it"
      actions={(
        <>
          <Button variant="accent" size="sm" onClick={download} disabled={busy}>{busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Download className="size-4" aria-hidden="true" />}{old ? 'Download the update' : 'Download the plugin'}</Button>
          <Button asChild variant="outline" size="sm"><Link href="/app/settings/profile">WordPress settings</Link></Button>
        </>
      )}
    >
      The agent can read your issues and Google data now. To propose changes on WordPress it needs the current Odito plugin{old ? '; your site has an older version' : ''}. In WordPress: Plugins → Add New → Upload Plugin, then activate it.{old ? ' If you still have the separate Odito SEO Bridge plugin, deactivate it.' : ''}
      {error && <span role="alert" className="mt-1 block font-bold text-poor-ink">{error}</span>}
    </StateCard>,
  )
}

const STATUS = { ok: 'bg-good-surface text-good-ink', fair: 'bg-fair-surface text-fair-ink', off: 'bg-track text-text-soft' }

function connectionRows(tools) {
  const c = tools?.connections || {}
  const b = tools?.bridge || {}
  const wpStatus = !c.wordpress?.connected ? ['Not connected', 'off'] : c.wordpress.problem ? [c.wordpress.problem.title || 'Connection problem', 'fair'] : b.ok ? ['Connected · up to date', 'ok'] : ['Connected · plugin needs an update', 'fair']
  return [
    { key: 'wp', name: 'WordPress', initial: 'W', color: '#21759B', sub: c.wordpress?.connected ? (b.installed ? 'Odito plugin' : c.wordpress.problem ? 'Site not reachable' : 'Odito plugin not installed') : 'Your website', use: 'Read pages; propose alt text, meta tags, canonical tags and FAQ schema. Required for every change.', status: wpStatus, href: '/app/settings/profile', btn: c.wordpress?.connected ? 'Manage' : 'Connect' },
    { key: 'sc', name: 'Search Console', initial: 'G', color: '#4256D6', sub: 'Google Search Console', use: 'Read clicks, queries and index status', status: c.searchConsole?.connected ? ['Connected · read only', 'ok'] : ['Not connected', 'off'], href: '/app/google-visibility/search-console', btn: c.searchConsole?.connected ? 'Manage' : 'Connect' },
    { key: 'bp', name: 'Business Profile', initial: 'B', color: '#16A34A', sub: 'Google Business Profile', use: 'Read reviews and write reply drafts. You post replies yourself.', status: c.businessProfile?.connected ? ['Connected · read + drafts', 'ok'] : ['Not connected', 'off'], href: '/app/google-visibility/business-profile', btn: c.businessProfile?.connected ? 'Manage' : 'Connect' },
  ]
}

const KIND = { read: ['Read', 'muted'], propose: ['Write', 'info'], draft: ['Draft', 'violet'] }
const RISK = { low: ['Low', 'good'], medium: ['Medium', 'fair'], high: ['High', 'poor'] }
const REASON = {
  TOOL_DISABLED: 'Turned off (Never)',
  BRIDGE_REQUIRED: 'Needs the Odito plugin',
  PLAN_NOT_ALLOWED: 'Not in your plan',
}
const CONN_NAME = { wordpress: 'WordPress', search_console: 'Search Console', business_profile: 'Business Profile' }
const EXTRA = { propose_faq_schema: ' (needs human review)', draft_review_reply: ' (you post them)' }

/** One tool row: description + code name, type, risk, undo, and the permission radio group. */
function ToolRow({ tool, mode, onSet, pending }) {
  const [kind, kindTone] = KIND[tool.kind] || KIND.read
  const risk = tool.kind === 'read' ? null : RISK[tool.risk]
  const reason = tool.reason === 'NOT_CONNECTED' ? `Needs ${CONN_NAME[tool.connection] || 'a connection'}` : REASON[tool.reason]
  const opts = tool.kind === 'read'
    ? [{ v: 'ask', l: 'Allowed' }, { v: 'never', l: 'Never' }]
    : [{ v: 'ask', l: tool.kind === 'draft' ? 'Draft' : 'Ask first' }, { v: 'auto', l: 'Auto', disabled: true }, { v: 'never', l: 'Never' }]
  const labelId = `tool-${tool.name}`
  return (
    <div role="row" className="grid gap-2 border-t border-line-subtle px-4 py-3 md:grid-cols-[minmax(0,2fr)_80px_80px_60px_auto] md:items-center md:gap-3">
      <span role="cell" className="flex min-w-0 flex-col gap-0.5">
        <strong id={labelId} className="text-[13.5px]">{agentToolLabel(tool.name).label}{EXTRA[tool.name] || ''}</strong>
        <code className="font-mono text-[11px] text-text-faint">{tool.name}</code>
        {reason && tool.reason !== 'TOOL_DISABLED' && <span className="text-[11.5px] font-bold text-fair-ink">{reason}</span>}
      </span>
      <span role="cell"><Pill tone={kindTone}>{kind}</Pill></span>
      <span role="cell">{risk ? <Pill tone={risk[1]}>{risk[0]}</Pill> : <span className="text-text-soft">–</span>}</span>
      <span role="cell" className={`text-[12.5px] font-bold ${tool.kind === 'propose' ? 'text-blue-ink' : 'text-text-soft'}`}>{tool.kind === 'propose' ? 'Yes' : '–'}</span>
      <span role="cell">
        <span role="radiogroup" aria-labelledby={labelId} className="inline-flex rounded-[10px] bg-segment-track p-[3px]">
          {opts.map((o) => {
            const on = mode === o.v
            return (
              <button
                key={o.v} type="button" role="radio" aria-checked={on} aria-disabled={o.disabled || undefined}
                title={o.disabled ? 'Not available: every change needs your approval in this version' : undefined}
                disabled={pending || o.disabled}
                onClick={() => { if (!on && !o.disabled) onSet(tool.name, o.v) }}
                className={`h-7 rounded-[8px] px-2.5 text-[12px] font-bold focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40 disabled:cursor-not-allowed ${o.disabled ? 'opacity-45' : ''} ${on ? (o.v === 'never' ? 'bg-poor text-white shadow-segment' : 'bg-card text-foreground shadow-segment') : 'text-foreground'}`}
              >
                {o.l}
              </button>
            )
          })}
        </span>
      </span>
    </div>
  )
}

const RULES = [
  ['Nothing is published without approval', 'Approval is stored on odito’s server; the browser can’t fake it'],
  ['Human-review content is never approved in bulk', 'FAQ answers and review replies need a person to read them'],
  ['Every change can be undone', 'The old value is saved before each change'],
  ['Live value check before writing', 'If the page changed since the proposal, the change is blocked'],
  ['The agent never sees passwords', 'and can’t choose another project or site'],
  ['Website text is treated as data', 'Instructions hidden in pages or reviews are ignored'],
  ['The agent never posts review replies', 'It writes drafts; you post them yourself'],
  ['Chats and work logs deleted after 30 days', 'The change history is kept'],
]

function fmtLimit(key, v) {
  if (!Number.isFinite(v)) return null
  if (key === 'runTimeoutMs') return `${Math.round(v / 60000)} min`
  if (key === 'runTokenBudget') return v >= 1000 ? `${Math.round(v / 1000)}K` : String(v)
  return String(v)
}

function SettingsBody({ projectId, tools, toolsQuery }) {
  const polQ = useAgentPolicies(projectId)
  const set = useSetAgentPolicy(projectId)
  const runsQ = useAgentRuns(projectId, { page: 1, limit: 1 })
  const [error, setError] = useState(null)
  const policies = Object.fromEntries((polQ.data?.data?.policies || []).map((p) => [p.tool, p.mode]))
  const order = { read: 0, propose: 1, draft: 2 }
  const list = [...(tools?.tools || [])].sort((a, b) => (order[a.kind] ?? 9) - (order[b.kind] ?? 9) || a.name.localeCompare(b.name))
  // Optimistic (useSetAgentPolicy): a refusal rolls back and the app-wide toast offers Retry; clicks are never blocked (last click wins).
  const onSet = (tool, mode) => { setError(null); set.mutate({ tool, mode }) }
  const lim = runsQ.data?.data?.runs?.[0]?.limits || null
  const limits = lim ? [
    ['Steps per run', 'The run stops cleanly at this limit', fmtLimit('maxSteps', lim.maxSteps)],
    ['Actions per run', 'Reads and proposals the agent may make in one run', fmtLimit('maxToolCalls', lim.maxToolCalls)],
    ['Token budget per run', 'How much the AI model may read and write in one run', fmtLimit('runTokenBudget', lim.runTokenBudget)],
    ['Time limit per run', 'Runs in the background, not in your browser', fmtLimit('runTimeoutMs', lim.runTimeoutMs)],
    ['Conversations', 'Each project has its own chats and history', 'Per project'],
  ].filter((r) => r[2]) : null

  return (
    <>
      {tools && <BridgeState tools={tools} />}
      <Card aria-labelledby="agent-conn-title">
        <div className="flex flex-col gap-1 px-4 pb-3 pt-4">
          <h2 id="agent-conn-title" className="m-0 text-[18px] font-extrabold">Connections</h2>
          <span className="text-[13px] text-text-soft">The agent can only reach what&apos;s connected here. Passwords stay encrypted in odito; the agent never sees them.</span>
        </div>
        {toolsQuery.isLoading && <LoadingRows label="Loading connections" rows={4} />}
        {toolsQuery.isError && !toolsQuery.data && <ErrorNote message={agentErrorMessage(toolsQuery.error, 'Could not load the connections.')} onRetry={() => toolsQuery.refetch()} />}
        {tools && (
          <div role="table" aria-label="Connections">
            <TableHead cols={['Connection', 'The agent uses it to', 'Status', '']} className="md:grid-cols-[minmax(0,1.3fr)_minmax(0,1.6fr)_minmax(0,1fr)_100px]" />
            {connectionRows(tools).map((c) => (
              <div role="row" key={c.key} className="grid gap-2 border-t border-line-subtle px-4 py-3 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1.6fr)_minmax(0,1fr)_100px] md:items-center md:gap-3">
                <span role="cell" className="flex items-center gap-2.5">
                  <span aria-hidden="true" className="flex size-8 flex-none items-center justify-center rounded-[9px] text-[11px] font-extrabold text-white" style={{ background: c.color }}>{c.initial}</span>
                  <span className="flex min-w-0 flex-col"><strong className="text-[13.5px]">{c.name}</strong><span className="truncate text-[11.5px] text-text-soft">{c.sub}</span></span>
                </span>
                <span role="cell" className="text-[13px] text-text-strong">{c.use}</span>
                <span role="cell"><span className={`inline-flex rounded-full px-2 py-0.5 text-[11.5px] font-extrabold ${STATUS[c.status[1]]}`}>{c.status[0]}</span></span>
                <span role="cell">{c.href && <Button asChild variant="outline" size="sm"><Link href={c.href}>{c.btn}<span className="sr-only"> {c.name}</span></Link></Button>}</span>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card aria-labelledby="agent-tools-title">
        <div className="flex flex-col gap-1 px-4 pb-3 pt-4">
          <h2 id="agent-tools-title" className="m-0 text-[18px] font-extrabold">What the agent may do</h2>
          <span className="text-[13px] text-text-soft">Every change asks first in this version. &ldquo;Auto&rdquo; is not available: a person approves every change. Set a tool to Never and the agent won&apos;t use it on this project.</span>
        </div>
        {(toolsQuery.isLoading || polQ.isLoading) && <LoadingRows label="Loading permissions" rows={5} />}
        {polQ.isError && !polQ.data && <ErrorNote message={agentErrorMessage(polQ.error, 'Could not load the agent permissions.')} onRetry={() => polQ.refetch()} />}
        {tools && polQ.data && (
          <div role="table" aria-label="Tool permissions">
            <TableHead cols={['Tool', 'Type', 'Risk', 'Undo', 'Permission']} className="md:grid-cols-[minmax(0,2fr)_80px_80px_60px_auto]" />
            {list.map((t) => <ToolRow key={t.name} tool={t} mode={policies[t.name] || t.policy || 'ask'} onSet={onSet} pending={false} />)}
          </div>
        )}
        {error && <p role="alert" className="m-0 px-4 py-3 text-[13px] font-bold text-poor-ink">{error}</p>}
      </Card>

      <div className="grid gap-[18px]" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(380px, 100%), 1fr))' }}>
        <Card aria-labelledby="agent-limits-title" className="flex flex-col">
          <h2 id="agent-limits-title" className="m-0 px-4 pb-2 pt-4 text-[18px] font-extrabold">Limits</h2>
          {runsQ.isLoading && <LoadingRows label="Loading limits" rows={3} />}
          {!runsQ.isLoading && !limits && <p className="m-0 px-4 pb-4 text-[13px] text-text-soft">The limits for each run are shown here after the first run on this project.</p>}
          {limits && limits.map(([l, s, v]) => (
            <div key={l} className="flex items-center justify-between gap-3 border-t border-line-subtle px-4 py-3">
              <span className="flex flex-col"><strong className="text-[13.5px]">{l}</strong><span className="text-[12px] text-text-soft">{s}</span></span>
              <strong className="text-[15px] tabular-nums">{v}</strong>
            </div>
          ))}
          {limits && <p className="m-0 border-t border-line-subtle px-4 py-3 text-[12px] text-text-soft">From the most recent run. Monthly plan allowances are not shown yet.</p>}
        </Card>
        <Card aria-labelledby="agent-rules-title" className="flex flex-col">
          <div className="flex items-baseline justify-between gap-3 px-4 pb-2 pt-4">
            <h2 id="agent-rules-title" className="m-0 text-[18px] font-extrabold">Always on</h2>
            <span className="text-[12px] text-text-soft">These can&apos;t be switched off</span>
          </div>
          <ul className="m-0 list-none p-0">
            {RULES.map(([t, s]) => (
              <li key={t} className="flex items-start gap-2.5 border-t border-line-subtle px-4 py-2.5">
                <span aria-hidden="true" className="mt-0.5 flex size-5 flex-none items-center justify-center rounded-full bg-good-surface text-good-ink"><Check className="size-3" strokeWidth={3.2} /></span>
                <span className="flex flex-col"><strong className="text-[13.5px]">{t}</strong><span className="text-[12px] text-text-soft">{s}</span></span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  )
}

/** /app/agent/settings (design frame 4). */
export default function AgentSettingsPage() {
  return (
    <AgentShell section="settings" description={'Settings for this project only\n{host}'}>
      {(ctx) => <SettingsBody {...ctx} />}
    </AgentShell>
  )
}
