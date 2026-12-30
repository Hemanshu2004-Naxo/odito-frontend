"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { History, Plus } from 'lucide-react'
import { useProject } from '@/contexts/ProjectContext'
import { usePageHeader } from '@/components/layout/page-header-context'
import { Button } from '@/components/ui/button'
import { useAgentRuns, useAgentRun, useAgentTools, useAgentLive } from '@/hooks/useAgent'
import { isActiveRun, siteConnection } from '@/lib/agent/agentView'
import { RunTurn } from './AgentConversation'
import AgentComposer from './AgentComposer'
import AgentHistory from './AgentHistory'
import AgentSettingsPanel from './AgentSettingsPanel'
import ReviewDraftsPanel from './ReviewDraftsPanel'
import { AgentTasksPanel, AgentConnectionsPanel, BridgeNotice } from './AgentSidePanels'
import { AgentAvatar, Notice, EmptyNote } from './parts'

/** The header (design: crumb, title, "N of 3 tools connected", Task history, + New chat). Handlers via a ref. */
function useAgentHeader({ connected, total, onHistory, onNew }) {
  const handlers = useRef({ onHistory, onNew })
  useEffect(() => { handlers.current = { onHistory, onNew } })
  const history = useCallback(() => handlers.current.onHistory?.(), [])
  const fresh = useCallback(() => handlers.current.onNew?.(), [])
  const header = useMemo(() => ({
    title: 'odito Agent',
    breadcrumb: [{ label: 'Dashboard', href: '/app/dashboard' }, { label: 'odito Agent', current: true }],
    meta: total === null ? null : (
      <span className="inline-flex items-center gap-2 text-[12px] text-text-soft" data-testid="agent-connected-count">
        <span aria-hidden="true" className={`size-2 rounded-full ${connected ? 'bg-good' : 'bg-text-faint'}`} />{connected} of {total} tools connected
      </span>
    ),
    actions: (
      <>
        <Button variant="outline" size="lg" onClick={history}><History className="size-4" aria-hidden="true" />Task history</Button>
        <Button variant="accent" size="lg" onClick={fresh}><Plus className="size-4" aria-hidden="true" />New chat</Button>
      </>
    ),
  }), [connected, total, history, fresh])
  usePageHeader(header)
}

function Intro() {
  return (
    <div className="flex items-start gap-3">
      <AgentAvatar />
      <div className="flex min-w-0 flex-1 flex-col gap-2 text-[14px] leading-[1.6] text-foreground">
        <span>Hi, I&apos;m the odito Agent. I read your SEO issues, your pages and your Google data, then <strong>propose</strong> fixes. Nothing changes on your site until you approve it, and every applied change can be undone from Task history.</span>
        <span className="text-[13px] text-text-soft">Choose <strong>Fix my issues</strong> below, or ask me something specific.</span>
      </div>
    </div>
  )
}

/**
 * /app/agent — the AI SEO agent (design frame "Agent"). Left: the chat card for the selected run (request, work log,
 * approval cards, summary) with the composer. Right: this run's changes, connections, agent settings, review drafts.
 * Everything happens on this page: start, approve/reject, undo (Task history) and history.
 */
export default function AgentPage() {
  const { activeProject } = useProject()
  const projectId = activeProject?._id
  const [selectedRunId, setSelectedRunId] = useState(null)
  const [userPicked, setUserPicked] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const runsQ = useAgentRuns(projectId, { page: 1, limit: 10 })
  const toolsQ = useAgentTools(projectId)
  const { byRun } = useAgentLive(projectId)
  const runQ = useAgentRun(projectId, selectedRunId)

  // Default view: the newest run (until the user picks one or starts a new chat).
  const latest = runsQ.data?.data?.runs?.[0]?.id || null
  useEffect(() => { if (!userPicked && latest && !selectedRunId) setSelectedRunId(latest) }, [latest, userPicked, selectedRunId])
  useEffect(() => { setSelectedRunId(null); setUserPicked(false) }, [projectId])

  const tools = toolsQ.data?.data
  const conn = tools?.connections
  const websiteKey = siteConnection(tools).isWix ? 'wix' : 'wordpress'
  const connectedCount = conn ? [websiteKey, 'searchConsole', 'businessProfile'].filter((k) => conn[k]?.connected).length : 0
  useAgentHeader({
    connected: connectedCount, total: conn ? 3 : null,
    onHistory: () => setHistoryOpen(true),
    onNew: () => { setSelectedRunId(null); setUserPicked(true) },
  })

  const run = runQ.data?.data?.run
  const proposals = runQ.data?.data?.proposals || []
  const live = selectedRunId ? byRun[selectedRunId] : null
  const activeElsewhere = (runsQ.data?.data?.runs || []).filter((r) => isActiveRun(r)).length

  if (!projectId) {
    return <main className="mx-auto w-full max-w-[1280px] p-6"><EmptyNote title="Choose a project">Select a project to use the odito Agent.</EmptyNote></main>
  }

  return (
    <main className="mx-auto flex w-full max-w-[1280px] flex-col gap-[18px] px-4 pb-12 pt-6 sm:px-7">
      <div className="flex flex-wrap items-start gap-[18px]">
        <section aria-label="Chat with odito Agent" className="flex min-w-0 flex-[1_1_560px] flex-col overflow-hidden rounded-[22px] border border-line bg-card">
          <div className="flex flex-col gap-[18px] px-4 pb-3 pt-[22px] sm:px-[22px]">
            {!selectedRunId && <Intro />}
            {selectedRunId && <RunTurn projectId={projectId} runId={selectedRunId} live={live} />}
            {tools && siteConnection(tools).isWix && !siteConnection(tools).wixConnected && (
              <Notice tone="info" title="Connect Wix to let the agent update your pages">
                Your website is built on Wix. Connect it in <a className="font-bold text-indigo underline" href="/app/settings/profile">Settings → Connected accounts</a> and the agent&apos;s SEO titles and meta descriptions can be published on Wix after your approval.
              </Notice>
            )}
            {tools && !siteConnection(tools).isWix && !conn?.wordpress?.connected && (
              <Notice tone="info" title="Connect WordPress to let the agent propose fixes">
                Without WordPress the agent can read your issues but cannot propose changes to your pages. Connect it in <a className="font-bold text-indigo underline" href="/app/settings/profile">Settings → Connected accounts</a>.
              </Notice>
            )}
            {tools && conn?.wordpress?.connected && <BridgeNotice bridge={tools.bridge} problem={conn.wordpress.problem} />}
          </div>
          <AgentComposer
            projectId={projectId}
            onStarted={(id) => { if (id) { setSelectedRunId(id); setUserPicked(true) } }}
            disabledReason={activeElsewhere >= 2 ? 'Two runs are already in progress on this project. Wait for one to finish.' : null}
            disabled={activeElsewhere >= 2}
          />
        </section>

        <aside aria-label="Changes and settings" className="flex min-w-0 flex-[1_1_300px] flex-col gap-3.5 lg:max-w-[380px]">
          <AgentTasksPanel proposals={proposals} loading={!!selectedRunId && runQ.isLoading} />
          <AgentConnectionsPanel toolsQuery={toolsQ} />
          <AgentSettingsPanel projectId={projectId} />
          <ReviewDraftsPanel projectId={projectId} connected={!!conn?.businessProfile?.connected} />
        </aside>
      </div>
      <p className="m-0 text-[12px] text-text-soft">The agent runs on Claude with the tools your connections allow. It only proposes; every change waits for your approval, is logged, and can be undone.{run?.model?.includes('fake') ? ' (Development: this run used the scripted fake model, not Claude.)' : ''}</p>
      <AgentHistory projectId={projectId} open={historyOpen} onOpenChange={setHistoryOpen} currentRunId={selectedRunId} onSelectRun={(id) => { setSelectedRunId(id); setUserPicked(true) }} />
    </main>
  )
}
