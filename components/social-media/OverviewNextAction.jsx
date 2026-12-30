"use client"

import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import { useSocialAIStrategy, useSocialContentCalendar, useSocialAccounts } from '@/hooks/useSocialMediaAI'
import { stageOf } from '@/lib/socialMedia/contentCalendar'
import { pluralize } from '@/lib/pluralize'

const CAL = '/app/social-media/content-calendar'

/**
 * ONE next step, worked out from what is saved (strategy, calendar, each post's stage, connected accounts) - never from a guess.
 * The order follows the journey: fix what failed, review what waits for you, then move the earliest posts forward.
 */
export function nextActionFor({ strategy, calendar, items = [], connected = {} }) {
  if (!strategy) return { title: 'Create your AI strategy', text: 'Tell Odito about your business; it plans what to post from that.', href: '/app/social-media/ai-strategy', cta: 'Open Strategy' }
  if (!calendar) return { title: 'Create your content calendar', text: 'Choose a start date. Your strategy decides how often and where.', href: CAL, cta: 'Create content calendar' }
  const count = (stages) => items.filter((i) => stages.includes(stageOf(i))).length
  const failed = count(['failed'])
  if (failed) return { title: `${pluralize(failed, 'post')} failed to publish`, text: 'See why and retry.', href: '/app/social-media/scheduled-posts?tab=failed', cta: 'Open Publishing' }
  const designReady = count(['design_ready'])
  if (designReady) return { title: `Review ${pluralize(designReady, 'design')}`, text: 'Approve each design or regenerate it.', href: `${CAL}?status=in_review`, cta: 'Review designs' }
  const drafts = count(['draft'])
  if (drafts) return { title: `Approve ${pluralize(drafts, 'post')}`, text: 'Check the caption and the text on the image, then approve.', href: `${CAL}?status=draft`, cta: 'Review drafts' }
  const needDesign = count(['ready_for_design', 'design_out_of_date'])
  if (needDesign) return { title: `Generate ${pluralize(needDesign, 'design')}`, text: 'Approved posts are ready for their designs.', href: `${CAL}?status=design`, cta: 'Open calendar' }
  const ready = items.filter((i) => stageOf(i) === 'ready_to_schedule')
  if (ready.length) {
    const missing = [...new Set(ready.flatMap((i) => i.platforms || []))].filter((p) => !connected[p])
    if (missing.length) return { title: `Connect ${missing.map((p) => (p === 'instagram' ? 'Instagram' : 'Facebook')).join(' and ')} to schedule`, text: `${pluralize(ready.length, 'post')} ${ready.length === 1 ? 'is' : 'are'} ready to schedule.`, href: '/app/social-media/connect-accounts', cta: 'Connect accounts' }
    return { title: `Schedule ${pluralize(ready.length, 'post')}`, text: 'Pick a date and time for each.', href: `${CAL}?status=ready`, cta: 'Open calendar' }
  }
  if (count(['designing', 'wording_review'])) return { title: 'Posts are in progress', text: 'Designs are being made or wording is in review. Nothing needs you right now.', href: CAL, cta: 'Open calendar' }
  return { title: 'You are all caught up', text: 'Every planned post is scheduled or published.', href: CAL, cta: 'Open calendar' }
}

/** The navy "next step" band at the top of the Overview (dashboard style: ink band, mint primary button). */
export function OverviewNextAction({ projectId }) {
  const strategy = useSocialAIStrategy(projectId)
  const calendar = useSocialContentCalendar(projectId)
  const accounts = useSocialAccounts(projectId)
  if (strategy.isLoading || calendar.isLoading) return <Skeleton className="h-[104px] rounded-card" aria-label="Loading your next step" />
  const action = nextActionFor({
    strategy: strategy.data?.strategy || null,
    calendar: calendar.data?.calendar || null,
    items: calendar.data?.items || [],
    connected: { facebook: !!accounts.facebook?.connected, instagram: !!accounts.instagram?.connected },
  })
  return (
    <section className="flex flex-col gap-4 rounded-card bg-ink p-[22px] text-white sm:flex-row sm:items-center sm:justify-between" data-testid="next-action" aria-labelledby="next-action-title">
      <div className="flex min-w-0 flex-col gap-1">
        <p className="text-[11px] font-extrabold uppercase tracking-[0.07em] text-white/65">Next step</p>
        <h2 id="next-action-title" className="m-0 text-[20px] leading-tight font-extrabold text-white" data-testid="next-action-title">{action.title}</h2>
        <p className="text-[13px] text-white/80">{action.text}</p>
      </div>
      <Link href={action.href} data-testid="next-action-link" className="inline-flex h-[42px] shrink-0 items-center justify-center gap-2 self-start rounded-control bg-mint px-4 text-[13px] font-extrabold text-on-mint transition hover:brightness-95 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-white/50 sm:self-center">
        {action.cta}<ArrowRight className="size-4" />
      </Link>
    </section>
  )
}

export default OverviewNextAction
