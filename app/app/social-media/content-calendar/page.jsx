"use client"

import { ContentPlanSection } from '@/components/social-media/ContentPlanSection'
import { useProject } from '@/contexts/ProjectContext'
import { SocialPageHeader } from '@/components/social-media/SocialPageHeader'
import Link from 'next/link'
import { useMonthPlan } from '@/hooks/useMonthPlan'

/**
 * Social Media AI - Content Calendar: ONE calendar of every post on its date. The plan Odito writes from the AI strategy and the real
 * scheduled / published posts are shown together and filtered by status (Draft, In approval, Approved, Scheduled, Published), so there is no
 * second "Scheduled & published" view to look in. Reviewing happens in Content Approvals; rescheduling, retrying and cancelling a real post
 * happen in Scheduled Posts (a post opened from here goes there).
 */
export default function ContentCalendarPage() {
  const { activeProjectId } = useProject()
  // calendar v5: a link to the month plan, shown only when the server has it switched on (GET says { enabled: false } otherwise)
  const monthPlan = useMonthPlan(activeProjectId)

  return (
    <div className="flex-1 space-y-6 pb-16">
      <SocialPageHeader title="Content Calendar" subtitle="Every planned, scheduled and published post, on its date." />
      {monthPlan.data?.enabled && (
        <Link href="/app/social-media/content-calendar/month-plan" data-testid="month-plan-link" className="flex items-center justify-between rounded-card border border-indigo/30 bg-indigo-surface px-5 py-3 text-sm text-indigo hover:bg-indigo-surface/70">
          <span><strong>New: month plan.</strong> Odito sets dates, times and formats; you approve a short plan before posts are written.</span>
          <span className="font-semibold">Open month plan →</span>
        </Link>
      )}

      {!activeProjectId ? (
        <div className="rounded-card border border-line bg-card px-6 py-10 text-center " data-testid="no-project">
          <p className="text-sm font-semibold text-foreground">No project selected</p>
          <p className="mt-1 text-sm text-text-soft">Select or create a project to see its calendar.</p>
        </div>
      ) : (
        <ContentPlanSection projectId={activeProjectId} />
      )}
    </div>
  )
}
