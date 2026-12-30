"use client"

import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import AuthorSchemaFixPanel from '@/components/dashboard/issues/AuthorSchemaFixPanel'
import { pathOf } from '@/components/dashboard/issues/onPageModel'
import { PAGE_STATUS_LABELS, fixCardsSummary, pageStatusOfPlan } from '@/components/dashboard/issues/authorSchemaFix'
import { useAuthorSchemaFixPlans } from '@/hooks/useAuthorSchemaFix'
import { cn } from '@/lib/utils'

/**
 * The fix cards of a "Fix with AI" chat (author & schema issues from the On-Page list): one per page the chat is about.
 * Each card is the same fix panel as on the issue page: the plan (before/after headings, schema changes), the author
 * profile form, Approve, Apply, Check again and Roll back, all through the existing task routes. The agent only
 * previews and explains in the chat; every change is the owner's click here.
 * The first page is open; the others open on click (their preview starts from the card, or when the agent gets there).
 * The heading and each row show the page's ONE status from the server (pageStatus), the same the card and the chat use.
 */
const ROW_TONE = {
  ok: 'bg-good-surface text-good-ink', info: 'bg-indigo/10 text-indigo', warn: 'bg-fair-surface text-fair-ink', bad: 'bg-poor-surface text-poor-ink', muted: 'bg-muted text-text-soft',
}

export default function AuthorFixCards({ projectId, fix }) {
  const pages = Array.isArray(fix?.pages) ? fix.pages : []
  const [open, setOpen] = useState(() => new Set(pages.length ? [pages[0].taskId] : []))
  const plans = useAuthorSchemaFixPlans(projectId, pages.map((p) => p.taskId))
  if (!pages.length) return null
  // null while a page's plan is loading (or failed to load): left out of the counts, never guessed
  const statuses = pages.map((p, i) => (plans[i]?.isSuccess ? pageStatusOfPlan(plans[i].data) : null))
  const toggle = (id) => setOpen((cur) => { const n = new Set(cur); if (n.has(id)) n.delete(id); else n.add(id); return n })
  return (
    <section aria-label="Fix cards" className="flex flex-col gap-2.5">
      <span className="text-[12px] font-extrabold uppercase tracking-[0.06em] text-text-faint">
        Review fixes: {fixCardsSummary(statuses)}
      </span>
      {pages.map((p, i) => {
        const isOpen = open.has(p.taskId)
        const st = statuses[i] && PAGE_STATUS_LABELS[statuses[i]]
        return (
          <div key={p.taskId} className="overflow-hidden rounded-tile border border-line bg-card">
            <button type="button" onClick={() => toggle(p.taskId)} aria-expanded={isOpen}
              className={cn('flex min-h-11 w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-[14px] font-bold text-foreground hover:bg-row-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-indigo/40', isOpen && 'border-b border-line')}>
              <ChevronRight className="size-4 shrink-0 text-text-faint transition-transform duration-200" style={{ transform: isOpen ? 'rotate(90deg)' : 'none' }} aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate">{pathOf(p.url) === '/' ? 'Home page' : pathOf(p.url)}</span>
              {st && <span data-testid={`fix-row-status-${p.taskId}`} className={cn('shrink-0 rounded-full px-2 py-0.5 text-[12px] font-bold', ROW_TONE[st.tone] || ROW_TONE.muted)}>{st.label}</span>}
            </button>
            {isOpen && (
              <div className="p-3.5">
                <AuthorSchemaFixPanel projectId={projectId} task={{ _id: p.taskId, issueKey: fix.issueCode, pageUrl: p.url }} />
              </div>
            )}
          </div>
        )
      })}
    </section>
  )
}
