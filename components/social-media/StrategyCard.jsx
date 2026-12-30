import { Target, Loader2 } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import { DashCard, HeaderLink, Meter, CardFooterLink } from '@/components/dashboard/home/parts'
import { MIX_LABELS, sortedMix } from '@/lib/socialMedia/aiStrategy'

const STRATEGY = '/app/social-media/ai-strategy'
const MIX_COLOR = {
  informational: 'var(--blue)',
  educational: 'var(--good)',
  soft_sell: 'var(--accent-violet)',
  hard_sell: 'var(--ink)',
  engagement: 'var(--fair)',
  behind_the_scenes: 'var(--teal)',
}

/**
 * The Overview's ONE strategy card, from the REAL AI strategy (GET /social/ai-strategy): primary goal, summary,
 * the top recommendation and the content mix. With no strategy it is a single honest empty state that links to
 * Strategy — never sample figures. (It replaces the separate "AI insight" card, which repeated the same empty state.)
 */
export function StrategyCard({ state, isLoading = false, isError = false, onRetry }) {
  const shell = (children, testId, extra = {}) => (
    <DashCard icon={Target} iconColor="var(--accent-violet)" title="AI strategy" action={<HeaderLink href={STRATEGY}>{extra.link || 'Open'}</HeaderLink>} className="h-full" as="div">
      <div data-testid={testId} role={extra.role} className="flex flex-col gap-3.5">{children}</div>
    </DashCard>
  )

  if (isLoading) {
    return shell(<><Skeleton className="h-9 w-40" aria-label="Loading strategy" /><Skeleton className="h-24" /></>, 'overview-strategy-loading')
  }
  if (isError) {
    return shell(
      <>
        <p className="text-[14px] font-bold text-foreground">Strategy unavailable</p>
        <p className="text-[13px] text-text-soft">Your AI strategy could not be loaded.</p>
        <button type="button" onClick={onRetry} className="w-fit text-[13px] font-bold text-indigo hover:text-indigo-hover">Try again</button>
      </>,
      'overview-strategy-error', { role: 'alert' },
    )
  }

  const strategy = state?.strategy?.strategy
  if (!strategy) {
    const generating = state?.status === 'generating'
    return shell(
      <>
        <p className="flex items-center gap-2 text-[14px] font-bold text-foreground">
          {generating && <Loader2 className="size-4 animate-spin text-indigo" aria-hidden="true" />}
          {generating ? 'Generating your strategy…' : 'No AI strategy yet'}
        </p>
        <p className="text-[13px] leading-relaxed text-text-soft" data-testid="overview-insight-body">
          {generating
            ? 'Your strategy is being generated from your Business profile.'
            : 'Generate an AI strategy from your Business profile to see your goal, content mix and recommendations here.'}
        </p>
        {!generating && <CardFooterLink href={STRATEGY}>Create strategy</CardFooterLink>}
      </>,
      'overview-strategy-empty', { link: generating ? 'View progress' : 'Open' },
    )
  }

  const goal = strategy.goals?.[0]?.goal
  const recommendation = strategy.recommendations?.[0]
  return shell(
    <>
      <div className="flex flex-col gap-0.5">
        <span className="text-[12px] font-bold text-text-faint">Primary goal</span>
        <span className="text-[15px] font-extrabold text-foreground" data-testid="overview-strategy-goal">{goal || 'No goal defined yet'}</span>
      </div>
      {strategy.summary && <p className="text-[13px] leading-relaxed text-text-soft">{strategy.summary}</p>}

      <div className="rounded-tile border border-good-border bg-good-surface px-3.5 py-3">
        <p className="text-[11px] font-extrabold uppercase tracking-[0.07em] text-good-ink">Top recommendation</p>
        <p className="mt-1 text-[13px] leading-relaxed text-foreground" data-testid="overview-insight-body">
          {recommendation || 'Your strategy has no recommendations. Regenerate it after updating your Business profile.'}
        </p>
      </div>

      <div className="flex flex-col gap-2.5 border-t border-line-row pt-3.5">
        <p className="text-[11px] font-extrabold uppercase tracking-[0.07em] text-text-faint">Content mix</p>
        {sortedMix(strategy.contentMix).map((item) => (
          <div key={item.type} className="flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2 text-[13px]">
              <span className="truncate font-bold text-foreground">{MIX_LABELS[item.type] || item.type}</span>
              <span className="font-extrabold tabular-nums text-foreground">{item.percentage}%</span>
            </div>
            <Meter percent={item.percentage} color={MIX_COLOR[item.type] || 'var(--ink)'} />
          </div>
        ))}
      </div>
    </>,
    'overview-strategy',
  )
}

export default StrategyCard
