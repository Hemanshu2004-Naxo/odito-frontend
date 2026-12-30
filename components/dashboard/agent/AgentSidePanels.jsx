"use client"

import { useState } from 'react'
import Link from 'next/link'
import { Check, Download, Loader2, Minus, X } from 'lucide-react'
import apiService from '@/lib/apiService'
import { Button } from '@/components/ui/button'
import { changeMeta, changeStatusView, taskProgress, pagePath, siteConnection } from '@/lib/agent/agentView'
import { agentErrorMessage } from '@/lib/agent/agentErrors'
import { Card, CardHead, SourceTag, LoadingRows, ErrorNote, EmptyNote, Notice } from './parts'

const DOT = { good: 'bg-good', fair: 'bg-fair', poor: 'bg-poor', info: 'bg-blue', muted: 'bg-text-faint', violet: 'bg-accent-violet' }
const INK = { good: 'text-good-ink', fair: 'text-fair-ink', poor: 'text-poor-ink', info: 'text-blue-ink', muted: 'text-text-soft', violet: 'text-accent-violet' }

/** Design: "This week's tasks" -> the selected run's proposals with their status, and a progress bar. */
export function AgentTasksPanel({ proposals = [], loading }) {
  const p = taskProgress(proposals)
  return (
    <Card aria-labelledby="agent-tasks-title">
      <div className="flex flex-col gap-2 border-b border-line px-4 py-3.5">
        <span className="flex items-baseline justify-between gap-2">
          <h2 id="agent-tasks-title" className="m-0 text-[16px] font-extrabold">This run&apos;s changes</h2>
          <strong className="text-[13px]">{p.done} of {p.total} done</strong>
        </span>
        <span className="block h-2 rounded bg-track" role="progressbar" aria-label="Changes done" aria-valuemin={0} aria-valuemax={p.total || 1} aria-valuenow={p.done}>
          <span className="block h-2 rounded bg-good transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${p.pct}%` }} />
        </span>
      </div>
      {loading && <LoadingRows label="Loading changes" rows={2} />}
      {!loading && proposals.length === 0 && <EmptyNote>No changes proposed yet. Proposals appear here as the agent makes them.</EmptyNote>}
      <ul className="m-0 list-none p-0">
        {proposals.map((c) => {
          const s = changeStatusView(c.status)
          const meta = changeMeta(c)
          return (
            <li key={c.id} className={`grid grid-cols-[26px_minmax(0,1fr)] gap-2.5 border-t border-line-subtle px-4 py-2.5 ${c.status === 'proposed' ? 'bg-fair-surface-soft' : ''}`}>
              <span aria-hidden="true" className={`mt-0.5 flex size-[22px] items-center justify-center rounded-full text-white ${DOT[s.tone]}`}>
                {s.busy ? <Loader2 className="size-3 animate-spin motion-reduce:animate-none" /> : s.tone === 'good' ? <Check className="size-3" /> : s.tone === 'poor' ? <X className="size-3" /> : <Minus className="size-3" />}
              </span>
              <span className="flex min-w-0 flex-col gap-1">
                <strong className="break-words text-[13px] leading-[1.35]">{meta.label} · {pagePath(c.target?.url)}</strong>
                <span className="flex flex-wrap items-center gap-1.5"><SourceTag>{meta.source}</SourceTag><span className={`text-[11px] font-extrabold ${INK[s.tone]}`}>{s.label}</span></span>
              </span>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}

const WIX_CONNECTION = { key: 'wix', name: 'Wix', initial: 'Wx', color: '#111111', can: 'Publish SEO titles and meta descriptions after your approval', href: '/app/settings/profile' }
const CONNECTIONS = [
  { key: 'wordpress', name: 'WordPress', initial: 'W', color: '#21759B', can: 'Read pages; propose SEO fields, FAQ schema and alt text', href: '/app/settings/profile' },
  { key: 'searchConsole', name: 'Search Console', initial: 'G', color: '#4256D6', can: 'Read clicks, queries and indexing', href: '/app/google-visibility/search-console' },
  { key: 'businessProfile', name: 'Business Profile', initial: 'B', color: '#16A34A', can: 'Read reviews; draft replies for you to post', href: '/app/google-visibility/business-profile' },
]

/** Shown when WordPress is connected but the site refuses Odito, or its plugin is missing, unknown or too old. */
export function BridgeNotice({ bridge, problem = null }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  if (problem) {
    return (
      <Notice tone="poor" role="status" title={problem.title || 'Odito cannot use your site right now'} action={<Button asChild variant="outline" size="sm"><Link href="/app/settings/profile">Open WordPress settings</Link></Button>}>
        {problem.message}
      </Notice>
    )
  }
  if (!bridge || bridge.ok) return null
  const download = async () => {
    setBusy(true); setError(null)
    try { await apiService.downloadWordPressPlugin() } catch (e) { setError(agentErrorMessage(e, 'The plugin could not be downloaded. Try again from Settings.')) } finally { setBusy(false) }
  }
  const state = bridge.installed ? 'has an older version' : 'does not have it'
  return (
    <Notice
      tone="fair"
      role="status"
      title={bridge.installed ? 'Update the Odito plugin' : 'Install the Odito plugin'}
      action={(
        <>
          <Button variant="accent" size="sm" onClick={download} disabled={busy}>{busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Download className="size-4" aria-hidden="true" />}Download the plugin</Button>
          <Button asChild variant="outline" size="sm"><Link href="/app/settings/profile">Open WordPress settings</Link></Button>
        </>
      )}
    >
      The agent can only propose changes when the current Odito plugin is active on your WordPress site. Right now your site {state}. Download the plugin, then in WordPress go to Plugins → Add New → Upload Plugin, and activate it.{bridge.installed ? ' If you still have the separate Odito SEO Bridge plugin, deactivate it.' : ''}
      {error && <span role="alert" className="mt-1 block font-bold text-poor-ink">{error}</span>}
    </Notice>
  )
}

/** Design: "Connected tools" -> the three connections the agent can use, with a Connect link to the existing flow. */
export function AgentConnectionsPanel({ toolsQuery }) {
  const data = toolsQuery.data?.data
  return (
    <Card aria-labelledby="agent-conn-title">
      <CardHead id="agent-conn-title" title="Connected tools" />
      {toolsQuery.isLoading && <LoadingRows label="Loading connections" rows={3} />}
      {toolsQuery.isError && !toolsQuery.data && <ErrorNote message={agentErrorMessage(toolsQuery.error, 'Could not load the connections.')} onRetry={() => toolsQuery.refetch()} />}
      {data && (
        <ul className="m-0 list-none p-0">
          {(siteConnection(data).isWix ? [WIX_CONNECTION, ...CONNECTIONS.slice(1)] : CONNECTIONS).map((c) => {
            const on = !!data.connections?.[c.key]?.connected
            const bridgeLine = c.key === 'wordpress' && on ? (data.connections.wordpress.problem ? ` · ${data.connections.wordpress.problem.title || 'Connection problem'}` : data.bridge?.ok ? '' : ' · Plugin needs an update') : ''
            return (
              <li key={c.key} className="flex items-center gap-2.5 border-t border-line-subtle px-4 py-2.5">
                <span aria-hidden="true" className="flex size-8 flex-none items-center justify-center rounded-[9px] text-[12px] font-extrabold text-white" style={{ background: c.color }}>{c.initial}</span>
                <span className="flex min-w-0 flex-1 flex-col gap-px">
                  <strong className="text-[13px]">{c.name}</strong>
                  <span className="text-[11px] text-text-soft">{on ? `${c.can}${bridgeLine}` : 'Not connected'}</span>
                </span>
                {on
                  ? <span className="inline-flex h-[30px] items-center rounded-[9px] border border-good-border bg-good-surface px-2.5 text-[11px] font-extrabold text-good-ink">✓ Connected</span>
                  : <Link href={c.href} className="inline-flex h-[30px] items-center rounded-[9px] bg-ink px-2.5 text-[11px] font-extrabold text-on-ink focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40">Connect<span className="sr-only"> {c.name}</span></Link>}
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}
