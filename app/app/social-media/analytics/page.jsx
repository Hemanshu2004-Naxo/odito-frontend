"use client"

import { useMemo, useState } from 'react'
import { AnalyticsToolbar } from '@/components/social-media/AnalyticsToolbar'
import { MetricCard } from '@/components/social-media/MetricCard'
import { TopPerformingContent } from '@/components/social-media/TopPerformingContent'
import { AIRecommendations } from '@/components/social-media/AIRecommendations'
import { LeadTrackingCard } from '@/components/social-media/LeadTrackingCard'
import { StrategyUpdateBanner } from '@/components/social-media/StrategyUpdateBanner'
import SocialMediaToastStack from '@/components/social-media/SocialMediaToastStack'
import { useToastQueue } from '@/hooks/useToastQueue'
import {
  ANALYTICS_DEFAULT_DATE_RANGE,
  ANALYTICS_SUMMARY_BY_PLATFORM,
  TOP_PERFORMING_POSTS,
  AI_RECOMMENDATIONS,
  LEAD_TRACKING,
  STRATEGY_UPDATE,
} from '@/lib/socialMediaAIDummyData'
import { SocialPageHeader } from '@/components/social-media/SocialPageHeader'
import { StatGrid } from '@/components/ui/stat-box'

// the whole page is sample data until analytics are wired: say so in the header (a constant, so the header stays stable)
const SAMPLE_CHIP = (
  <span className="w-fit rounded-full border border-fair-border bg-fair-surface px-3 py-1 text-xs font-bold text-fair-ink" data-testid="analytics-sample-chip">
    Sample data
  </span>
)

/**
 * Social Media AI - Analytics. Entirely frontend-only, same as the rest of
 * the module: every figure comes from lib/socialMediaAIDummyData.js, no
 * Facebook/Instagram API, no real report generation. Changing the platform
 * filter swaps in a different (still static) set of mock numbers rather
 * than duplicating page state.
 */
export default function AnalyticsPage() {
  const [dateRange, setDateRange] = useState(ANALYTICS_DEFAULT_DATE_RANGE)
  const [platform, setPlatform] = useState('all')
  const { toasts, notify, dismiss } = useToastQueue()

  const summaryMetrics = ANALYTICS_SUMMARY_BY_PLATFORM[platform] || ANALYTICS_SUMMARY_BY_PLATFORM.all
  const filteredPosts = useMemo(
    () => (platform === 'all' ? TOP_PERFORMING_POSTS : TOP_PERFORMING_POSTS.filter((p) => p.platform === platform)),
    [platform]
  )

  function handleExport() {
    notify('Report ready to download (preview only).', 'success')
  }

  function handleSelectRecommendation(rec) {
    notify(`"${rec.title}" - detailed guidance is on the roadmap.`, 'default')
  }

  function handleRowAction(post, action) {
    notify(`${action} for "${post.title}" is on the roadmap.`, 'default')
  }

  function handleStrategyApplied() {
    notify("Strategy applied to next month's calendar.", 'success')
  }

  return (
    <div className="flex flex-1 flex-col gap-[18px] pb-16">
      <SocialPageHeader title="Analytics" subtitle="Turn social performance into your next strategy." actions={SAMPLE_CHIP} />

      <div className="flex justify-end">
        <AnalyticsToolbar
          dateRange={dateRange}
          onDateRangeChange={setDateRange}
          platform={platform}
          onPlatformChange={setPlatform}
          onExport={handleExport}
        />
      </div>

      <StatGrid label="Analytics key numbers" min={200}>
        {summaryMetrics.map((metric) => (
          <MetricCard key={metric.id} metric={metric} />
        ))}
      </StatGrid>

      <div className="grid grid-cols-1 gap-5 @min-[1000px]/main:grid-cols-3">
        <div className="@min-[1000px]/main:col-span-2">
          <TopPerformingContent
            posts={filteredPosts}
            onViewDetails={(post) => handleRowAction(post, 'Post details')}
            onOpenInStudio={(post) => handleRowAction(post, 'Opening in Creative Studio')}
            onDuplicate={(post) => handleRowAction(post, 'Duplicating')}
          />
        </div>

        <div className="flex flex-col gap-5">
          <AIRecommendations recommendations={AI_RECOMMENDATIONS} onSelectRecommendation={handleSelectRecommendation} />
          <LeadTrackingCard tracking={LEAD_TRACKING} />
        </div>
      </div>

      <StrategyUpdateBanner update={STRATEGY_UPDATE} onApplied={handleStrategyApplied} />

      <SocialMediaToastStack toasts={toasts} onDismiss={dismiss} />
    </div>
  )
}
