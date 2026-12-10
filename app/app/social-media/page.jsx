"use client"

import { useMemo } from 'react'
import Link from 'next/link'
import { AlertTriangle, BarChart3, CalendarClock, FileText, ImagePlus, Send } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { StatBox, StatGrid } from '@/components/ui/stat-box'
import { Skeleton } from '@/components/ui/skeleton'
import { DashCard, HeaderLink, EmptyNote } from '@/components/dashboard/home/parts'
import { ConnectedAccountCard } from '@/components/social-media/ConnectedAccountCard'
import { AttentionPostCard } from '@/components/social-media/AttentionPostCard'
import { UpcomingPostCard } from '@/components/social-media/UpcomingPostCard'
import { StrategyCard } from '@/components/social-media/StrategyCard'
import { OverviewNextAction } from '@/components/social-media/OverviewNextAction'
import { ConnectAccountsCard } from '@/components/social-media/ConnectAccountsCard'
import { PostListSkeleton, PostListError } from '@/components/social-media/ScheduledPostList'
import { SocialPageHeader } from '@/components/social-media/SocialPageHeader'
import { useProject } from '@/contexts/ProjectContext'
import { useSocialAccounts, useOverviewData, useFailedPosts, useSocialAIStrategy } from '@/hooks/useSocialMediaAI'
import { describeApiError } from '@/lib/socialMedia/failureMessages'
import { OVERVIEW_STATS } from '@/lib/socialMediaAIDummyData'

const ATTENTION_LIMIT = 3

// Key-number boxes: dashboard accents, icons per box (the labels and links are in OVERVIEW_STATS).
const STAT_STYLE = {
  'content-reviews': { accent: 'var(--accent-violet)', icon: FileText },
  'designs-to-approve': { accent: 'var(--fair)', icon: ImagePlus },
  scheduled: { accent: 'var(--blue)', icon: Send },
  published: { accent: 'var(--good)', icon: BarChart3 },
}

/** The page's header buttons: connection status per platform and Analytics. Loads its own data, so the header config stays stable. */
function OverviewHeaderActions({ projectId }) {
  const accounts = useSocialAccounts(projectId)
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      {projectId && <ConnectedAccountCard account={accounts.facebook} />}
      {projectId && <ConnectedAccountCard account={accounts.instagram} />}
      <Button asChild variant="outline" size="lg">
        <Link href="/app/social-media/analytics" data-testid="overview-analytics-link">
          <BarChart3 />
          Analytics
        </Link>
      </Button>
    </div>
  )
}

/**
 * Social Media AI - Overview, in the dashboard style (dashboard shell header, StatBox key numbers, DashCards).
 * What has a real backend is real:
 *  - connection chips            <- GET /social/accounts (the real account status)
 *  - Scheduled / Published boxes <- GET /social/publishing totals
 *  - Upcoming posts              <- the next real scheduled publications
 *  - Needs your attention        <- real failed publications
 *  - Content reviews / Designs to approve <- the approval workflow's database
 *    counts (GET /social/publishing/approvals/summary), refreshed whenever an
 *    approval action runs
 *  - AI strategy card            <- the project's real AI strategy (GET /social/ai-strategy);
 *    with no strategy it is one honest empty state pointing to Strategy.
 */
export default function SocialMediaOverviewPage() {
  const { activeProjectId } = useProject()
  const overview = useOverviewData(activeProjectId)
  const failed = useFailedPosts(activeProjectId)
  const aiStrategy = useSocialAIStrategy(activeProjectId)
  const accounts = useSocialAccounts(activeProjectId)
  const actions = useMemo(() => <OverviewHeaderActions projectId={activeProjectId} />, [activeProjectId])

  const statValue = {
    scheduled: overview.scheduledCount,
    published: overview.publishedCount,
    contentReview: overview.contentReviewCount,
    designReview: overview.designReviewCount,
  }
  const isApprovalStat = (stat) => stat.source === 'contentReview' || stat.source === 'designReview'

  return (
    <div className="flex flex-1 flex-col gap-[18px]">
      <SocialPageHeader title="Overview" subtitle="Your social media workspace at a glance" actions={actions} />

      {!activeProjectId ? (
        <div className="rounded-card border border-line bg-card px-6 py-10 text-center" data-testid="no-project">
          <p className="text-[14px] font-bold text-foreground">No project selected</p>
          <p className="mt-1 text-[13px] text-text-soft">Select or create a project to see its social media overview.</p>
        </div>
      ) : (
        <>
          <ConnectAccountsCard accounts={accounts} />
          <OverviewNextAction projectId={activeProjectId} />

          <StatGrid label="Social media key numbers" min={180}>
            {OVERVIEW_STATS.map((stat) => {
              const style = STAT_STYLE[stat.id] || {}
              const unavailable = stat.source === 'unavailable'
              const loading = !unavailable && (isApprovalStat(stat) ? overview.approvalLoading : overview.isLoading)
              const v = statValue[stat.source] ?? null
              return (
                <StatBox
                  key={stat.id}
                  testId={`stat-${stat.id}`}
                  label={stat.label}
                  href={stat.href}
                  icon={style.icon}
                  accent={style.accent}
                  value={loading
                    ? <Skeleton className="h-8 w-12" aria-label="Loading count" />
                    : <span data-testid={`stat-${stat.id}-value`}>{v === null || unavailable ? '—' : v}</span>}
                  sub={unavailable ? 'Not available yet' : undefined}
                />
              )
            })}
          </StatGrid>

          <div className="grid grid-cols-1 gap-[18px] @min-[900px]/main:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <div className="flex min-w-0 flex-col gap-[18px]">
              <DashCard
                icon={AlertTriangle}
                iconColor="var(--poor)"
                title="Needs your attention"
                subtitle="Posts that failed to publish or need you to act"
                action={<HeaderLink href="/app/social-media/scheduled-posts?tab=failed">View all</HeaderLink>}
                gap="gap-1"
              >
                <div className="flex flex-col divide-y divide-line-row">
                  {failed.isLoading ? (
                    <PostListSkeleton rows={2} />
                  ) : failed.isError ? (
                    <PostListError message={describeApiError(failed.error).message} onRetry={() => failed.refetch()} retrying={failed.isFetching} />
                  ) : failed.posts.length === 0 ? (
                    <div className="pt-2.5" data-testid="attention-empty"><EmptyNote>Nothing needs your attention right now.</EmptyNote></div>
                  ) : (
                    failed.posts.slice(0, ATTENTION_LIMIT).map((post) => <AttentionPostCard key={post.id} post={post} />)
                  )}
                </div>
              </DashCard>

              <DashCard
                icon={CalendarClock}
                iconColor="var(--blue)"
                title="Upcoming posts"
                subtitle="The next posts scheduled to go live"
                action={<HeaderLink href="/app/social-media/scheduled-posts">View all</HeaderLink>}
              >
                {overview.isLoading ? (
                  <div className="grid grid-cols-1 gap-3 @min-[560px]/main:grid-cols-3">
                    {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-44 rounded-tile" aria-label="Loading upcoming post" />)}
                  </div>
                ) : overview.isError ? (
                  <PostListError message="Upcoming posts could not be loaded." onRetry={() => overview.refetch()} />
                ) : overview.upcoming.length === 0 ? (
                  <div data-testid="upcoming-empty">
                    <EmptyNote href="/app/social-media/content-calendar" cta="Open calendar">No upcoming posts. Posts you schedule will appear here.</EmptyNote>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3 @min-[560px]/main:grid-cols-3">
                    {overview.upcoming.map((post) => <UpcomingPostCard key={post.id} post={post} />)}
                  </div>
                )}
              </DashCard>
            </div>

            <div className="min-w-0">
              <StrategyCard state={aiStrategy.data} isLoading={aiStrategy.isLoading} isError={aiStrategy.isError && !aiStrategy.data} onRetry={() => aiStrategy.refetch()} />
            </div>
          </div>
        </>
      )}
    </div>
  )
}
