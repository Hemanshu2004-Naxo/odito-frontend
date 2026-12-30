"use client"

import Link from 'next/link'
import { CalendarPlus, Check, Pencil, RefreshCw, Loader2, Sparkles, CalendarCheck } from 'lucide-react'
import { formatDateTime } from '@/lib/socialMedia/aiStrategy'
import { postsPerWeekLabel, monthsLabel, platformList } from '@/lib/socialMedia/strategyPlanning'
import { formatPlanDate, planHasEnded } from '@/lib/socialMedia/contentCalendar'
import { pluralize } from '@/lib/pluralize'
import { Button } from '@/components/ui/button'
import { StatBox, StatGrid } from '@/components/ui/stat-box'

const CALENDAR_HREF = '/app/social-media/content-calendar'
// the existing calendar is from an older strategy: go straight to the (prefilled) form that makes a calendar from THIS one
const NEW_CALENDAR_HREF = `${CALENDAR_HREF}?plan=new`

function Stat({ label, value, hint, testId, accent }) {
  return <StatBox label={label} value={value} sub={hint || undefined} accent={accent} testId={testId} valueClassName="text-[20px] leading-tight tracking-[-0.01em] break-words" />
}

/**
 * The top of the strategy page: the ONE place that says the strategy is ready (with its date), what it plans, and what to do next. Four
 * facts only: platforms, posts per week, planning period and planned posts - the real count and dates once a calendar exists for it.
 *
 * A strategy saved before the planning wizard has no frequency or duration; it says so and offers to set them (a new version) instead of inventing numbers.
 */
export function StrategyOverview({ strategy, businessName, calendar, busy, onEdit, onRegenerate }) {
  const planning = strategy.planning
  const s = strategy.strategy
  const platforms = planning?.platforms?.length ? planning.platforms : (s.platformStrategy || []).map((p) => p.platform)
  const calendarForThis = calendar && calendar.strategy?.id === strategy.id && ['ready', 'archived'].includes(calendar.status) ? calendar : null
  const olderCalendar = !calendarForThis && calendar && ['ready', 'archived'].includes(calendar.status) ? calendar : null
  const ended = calendarForThis && planHasEnded(calendarForThis.config)
  const name = `${businessName || 'Your business'} social strategy`
  const generated = formatDateTime(strategy.generatedAt)

  const plannedPosts = calendarForThis
    ? { value: pluralize(calendarForThis.plan?.totalItems ?? 0, 'post'), hint: `${formatPlanDate(calendarForThis.config.startDate)} – ${formatPlanDate(calendarForThis.config.endDate, { year: true })}${ended ? ' · ended' : ''}` }
    : { value: planning?.estimatedPosts != null ? `About ${planning.estimatedPosts}` : '—', hint: planning ? 'Exact once you create the calendar' : null }

  return (
    <section className="rounded-card border border-line bg-card p-[18px] sm:p-[22px]" data-testid="strategy-overview" aria-labelledby="strategy-ready-title">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-good text-white" aria-hidden="true"><Check className="h-5 w-5" strokeWidth={3} /></span>
          <div className="min-w-0">
            <h2 id="strategy-ready-title" className="text-[17px] font-extrabold leading-tight text-foreground" data-testid="strategy-ready-title">Your AI strategy is ready</h2>
            <p className="mt-0.5 text-[13px] text-text-faint" data-testid="strategy-name">{name} · version {strategy.version}{generated ? ` · generated ${generated}` : ''}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2" data-testid="strategy-actions">
          <Button type="button" variant="outline" size="lg" onClick={onEdit} disabled={busy} data-testid="edit-strategy">
            <Pencil aria-hidden="true" /> Edit strategy
          </Button>
          <Button type="button" variant="outline" size="lg" onClick={onRegenerate} disabled={busy} data-testid="regenerate-strategy">
            {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <RefreshCw aria-hidden="true" />} Regenerate strategy
          </Button>
          {calendarForThis ? (
            <Button asChild variant={ended ? 'outline' : 'default'} size="lg">
              <Link href={CALENDAR_HREF} data-testid="create-calendar-cta"><CalendarCheck aria-hidden="true" /> View content calendar</Link>
            </Button>
          ) : (
            <Button asChild size="lg">
              <Link href={olderCalendar ? NEW_CALENDAR_HREF : CALENDAR_HREF} data-testid="create-calendar-cta" aria-disabled={busy}><CalendarPlus aria-hidden="true" /> Create content calendar</Link>
            </Button>
          )}
        </div>
      </div>

      <StatGrid testId="strategy-stats" label="Strategy plan" min={170} className="mt-[18px]">
        <Stat label="Platforms" value={platformList(platforms) || '—'} testId="stat-platforms" accent="var(--accent-violet)" />
        <Stat label="Posts per week" value={planning ? String(planning.postsPerWeek) : 'Not set'} hint={planning ? null : 'Set it with Edit strategy'} testId="stat-frequency" accent="var(--blue)" />
        <Stat label="Planning period" value={planning ? monthsLabel(planning.months) : 'Not set'} testId="stat-duration" accent="var(--teal)" />
        <Stat label="Planned posts" value={plannedPosts.value} hint={plannedPosts.hint} testId="stat-posts" accent="var(--good)" />
      </StatGrid>

      {!planning ? (
        <p className="mt-3 flex items-start gap-2 text-sm text-text-soft" data-testid="no-planning-note">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-indigo" aria-hidden="true" />
          This strategy was made before you could choose a posting frequency and period. It still works; choose them when you create the calendar, or use Edit strategy to build a new version around them.
        </p>
      ) : !calendarForThis && (
        <p className="mt-3 text-sm text-text-soft" data-testid="calendar-handoff-note">
          Your calendar starts from {postsPerWeekLabel(planning.postsPerWeek)} for {monthsLabel(planning.months)} on {platformList(planning.platforms)}. You only choose a start date.{olderCalendar ? ` Your current calendar was made from strategy version ${olderCalendar.strategy?.version}; this creates a new one and keeps the old one in history.` : ''}
        </p>
      )}
    </section>
  )
}

export default StrategyOverview
