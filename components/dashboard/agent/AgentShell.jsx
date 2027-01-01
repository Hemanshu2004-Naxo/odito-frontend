"use client"

import { useCallback, useEffect, useMemo, useRef } from 'react'
import Link from 'next/link'
import { ArrowLeft, Download } from 'lucide-react'
import { useProject } from '@/contexts/ProjectContext'
import { usePageHeader } from '@/components/layout/page-header-context'
import { Button } from '@/components/ui/button'
import { useAgentTools, useAgentChangeCounts } from '@/hooks/useAgent'
import { siteHost, siteConnection } from '@/lib/agent/agentView'
import { EmptyNote } from './parts'

export const AGENT_SECTIONS = Object.freeze([
  { key: 'chat', label: 'Chat', title: 'odito Agent', href: '/app/agent' },
  { key: 'approvals', label: 'Approvals', title: 'Approvals', href: '/app/agent/approvals' },
  { key: 'changes', label: 'Change log', title: 'Change log', href: '/app/agent/changes' },
  { key: 'settings', label: 'Settings', title: 'Settings', href: '/app/agent/settings' },
])

/** WordPress connection pill from GET /agent/tools (null while loading). */
export function wordpressPill(tools) {
  if (!tools) return null
  const wp = tools.connections?.wordpress?.connected
  const site = siteConnection(tools)
  if (site.isWix) return site.wixConnected ? { label: 'Wix connected', tone: 'good' } : { label: 'Wix not connected', tone: 'muted' }
  if (!wp) return { label: 'WordPress not connected', tone: 'muted' }
  if (tools.connections.wordpress.problem) return { label: tools.connections.wordpress.problem.title || 'WordPress connection problem', tone: 'fair' }
  if (tools.bridge?.ok) return { label: 'WordPress connected', tone: 'good' }
  return { label: 'WordPress connected · plugin needs an update', tone: 'fair' }
}

const PILL = { good: 'bg-good-surface text-good-ink', fair: 'bg-fair-surface text-fair-ink', muted: 'bg-track text-text-soft' }

/**
 * An open chat ([data-chat-open] inside) takes the rest of the window, with less empty space around it.
 * The shell shared by the four agent pages (design frames 1-4): the page header (crumb "Dashboard / odito Agent /
 * <section>", title, site chip + WordPress pill on Chat, a two-line description on the others, and the section's
 * action) and the section tabs with the Approvals / Change log counts.
 *
 * The header config is built only from primitives; `onExport` is read through a ref so a new handler never re-renders
 * the header (usePageHeader re-runs when the config identity changes).
 */
export default function AgentShell({ section, description = null, action = null, onExport, children }) {
  const { activeProject } = useProject()
  const projectId = activeProject?._id
  const host = siteHost(activeProject?.main_url)
  const toolsQ = useAgentTools(projectId)
  const pill = wordpressPill(toolsQ.data?.data)
  const { counts } = useAgentChangeCounts(projectId, ['proposed', 'all'])
  const exportRef = useRef(onExport)
  useEffect(() => { exportRef.current = onExport })
  const doExport = useCallback(() => exportRef.current?.(), [])
  const current = AGENT_SECTIONS.find((s) => s.key === section) || AGENT_SECTIONS[0]

  const header = useMemo(() => {
    const crumbs = [{ label: 'Dashboard', href: '/app/dashboard' }, { label: 'odito Agent', href: '/app/agent' }, { label: current.label, current: true }]
    const meta = section === 'chat'
      ? (
        <span className="flex flex-wrap items-center gap-2">
          {host && (
            <span className="inline-flex h-[38px] items-center gap-2 rounded-[11px] border border-line bg-card px-3 text-[13px] font-bold text-foreground">
              <span aria-hidden="true" className="size-2 rounded-full bg-good" />{host}
            </span>
          )}
          {pill && <span data-testid="agent-wp-pill" className={`rounded-full px-2.5 py-1.5 text-[12px] font-bold ${PILL[pill.tone]}`}>{pill.label}</span>}
        </span>
      )
      : description && (
        <span className="flex flex-col text-left text-[12.5px] sm:text-right leading-[1.45] text-text-soft">
          {description.replace('{host}', host || 'this site').split('\n').map((l) => <span key={l}>{l}</span>)}
        </span>
      )
    const actions = action === 'back'
      ? <Button asChild variant="outline" size="lg"><Link href="/app/agent"><ArrowLeft className="size-4" aria-hidden="true" />Back to chat</Link></Button>
      : action === 'export'
        ? <Button variant="outline" size="lg" onClick={doExport}><Download className="size-4" aria-hidden="true" />Export CSV</Button>
        : null
    return { title: current.title, breadcrumb: crumbs, meta, actions }
  }, [section, current, host, pill?.label, pill?.tone, description, action, doExport]) // eslint-disable-line react-hooks/exhaustive-deps
  usePageHeader(header)

  if (!projectId) {
    return <main className="mx-auto w-full max-w-[1280px] p-6"><EmptyNote title="Choose a project">Select a project to use the odito Agent.</EmptyNote></main>
  }

  const badge = { approvals: counts.proposed, changes: counts.all }
  return (
    <main className="mx-auto flex w-full max-w-[1280px] flex-col gap-[18px] px-4 pb-12 pt-6 has-[[data-chat-open]]:-mb-12 has-[[data-chat-open]]:-mt-2 has-[[data-chat-open]]:pb-4 has-[[data-chat-open]]:pt-0 sm:px-7">
      <nav aria-label="odito Agent sections" className="flex flex-wrap gap-1.5 self-start rounded-[14px] border border-line bg-card p-1">
        {AGENT_SECTIONS.map((s) => {
          const on = s.key === section
          const n = badge[s.key]
          return (
            <Link
              key={s.key}
              href={s.href}
              aria-current={on ? 'page' : undefined}
              className={`inline-flex h-[38px] items-center gap-2 rounded-[10px] px-3.5 text-[13px] font-bold focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40 ${on ? 'bg-ink text-on-ink' : 'text-foreground hover:bg-nav-hover'}`}
            >
              {s.label}
              {Number.isFinite(n) && n > 0 && (
                <span className={`rounded-full px-[7px] py-px text-[11px] font-extrabold ${s.key === 'approvals' ? 'bg-fair-surface text-fair-ink' : 'bg-track text-text-strong'}`}>
                  {n}<span className="sr-only">{s.key === 'approvals' ? ' waiting' : ' changes'}</span>
                </span>
              )}
            </Link>
          )
        })}
      </nav>
      {children({ projectId, host, tools: toolsQ.data?.data || null, toolsQuery: toolsQ })}
    </main>
  )
}
