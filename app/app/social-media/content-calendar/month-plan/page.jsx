"use client"

import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { useProject } from '@/contexts/ProjectContext'
import { SocialPageHeader } from '@/components/social-media/SocialPageHeader'
import { MonthPlanSection } from '@/components/social-media/MonthPlanSection'

/** Calendar v5: the month plan (behind the server flag SOCIAL_AI_CALENDAR_V5). The v4 calendar page is unchanged apart from a link here. */
export default function MonthPlanPage() {
  const { activeProjectId } = useProject()
  return (
    <div className="flex-1 space-y-6 pb-16">
      <Link href="/app/social-media/content-calendar" className="inline-flex items-center gap-1.5 text-sm font-semibold text-text-soft hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Content Calendar</Link>
      <SocialPageHeader title="Month plan" subtitle="Plan a month of posts: check and approve the plan before any post is written." />
      {!activeProjectId ? (
        <div className="rounded-card border border-line bg-card px-6 py-10 text-center text-sm text-text-soft">Select or create a project first.</div>
      ) : (
        <MonthPlanSection projectId={activeProjectId} />
      )}
    </div>
  )
}
