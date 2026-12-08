"use client"

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { DateTime } from 'luxon'
import { CalendarPlus, Loader2 } from 'lucide-react'
import { PLATFORM_LABELS } from '@/lib/socialMedia/aiStrategy'
import {
  POSTS_PER_WEEK_OPTIONS, DURATION_OPTIONS, MIN_MONTHS, MAX_MONTHS, DISTRIBUTION_OPTIONS, defaultStartDate, periodEndDate, dayCount, estimatePosts,
  defaultPostsPerWeek, recommendedLabel, formatPlanDate, platformsLabel, describeQuota,
} from '@/lib/socialMedia/contentCalendar'
import { useSocialContentCalendarPreview, useStartMetaConnection } from '@/hooks/useSocialMediaAI'
import { describeApiError } from '@/lib/socialMedia/failureMessages'
import { pluralize } from '@/lib/pluralize'

const ORDER = ['facebook', 'instagram']
const INPUT = 'rounded-control border border-line bg-card px-3 py-2 text-sm text-foreground  focus:border-indigo focus:outline-none focus:ring-2 focus:ring-indigo/20 disabled:opacity-60'

/**
 * The user's planning choices: start date, how many months (1-6), posts per week, platforms and how posts are shared between
 * platforms. These — and only these — are what the client sends; the strategy, profile and catalog the plan is built from are
 * always loaded by the server, and so is the END date: it is derived from the start and the number of months (start inclusive,
 * start + N months exclusive, month ends clamped), so a person never types a date range that could disagree with the length.
 * "Posts per week" is the TOTAL number of posts, not a number per platform. The exact number of posts comes from the server's
 * preview (no AI involved) before anything is generated. Any platform covered by the strategy can be chosen: an account is only needed
 * to schedule, so a customer can plan and design before connecting.
 *
 * The choices made with the strategy carry forward: the form asks only for a start date, and "Change settings" opens the rest.
 */
export function CalendarPlanForm({ projectId, strategy, connectedPlatforms, platformStates = null, limits, pending = false, submitLabel = 'Generate calendar', onSubmit, onCancel = null, error = null, initialStartDate, initialMonths, title = 'Plan your content calendar' }) {
  const available = useMemo(() => ORDER.filter((p) => (strategy?.platforms || []).includes(p)), [strategy])
  // The choice made when the strategy was created is where the first calendar starts (the person changes it only if they want to). A strategy
  // saved before the wizard has none, and the form falls back to the strategy's recommendation as before.
  const saved = strategy?.planning || null
  const [postsPerWeek, setPostsPerWeek] = useState(() => saved?.postsPerWeek ?? defaultPostsPerWeek(strategy?.recommended))
  const [platforms, setPlatforms] = useState(() => { const wanted = (saved?.platforms || []).filter((p) => available.includes(p)); return new Set(wanted.length ? wanted : available) })
  const reconnect = useStartMetaConnection(projectId)
  const [startDate, setStartDate] = useState(() => initialStartDate || defaultStartDate())
  const [months, setMonths] = useState(() => (Number.isInteger(initialMonths) ? initialMonths : saved && saved.months >= (limits?.minMonths ?? MIN_MONTHS) && saved.months <= (limits?.maxMonths ?? MAX_MONTHS) ? saved.months : MIN_MONTHS))
  const [mode, setMode] = useState('ai_optimized')
  // with saved strategy choices only the start date is asked; the person opens the rest on purpose
  const [customize, setCustomize] = useState(() => !saved)

  const minMonths = limits?.minMonths ?? MIN_MONTHS
  const maxMonths = limits?.maxMonths ?? MAX_MONTHS
  const endDate = periodEndDate(startDate, months)
  const days = dayCount(startDate, endDate)
  const today = DateTime.local().toFormat('yyyy-LL-dd')
  const selected = ORDER.filter((p) => platforms.has(p))
  const problems = []
  if (!selected.length) problems.push('Choose at least one platform.')
  if (!days) problems.push('Choose a valid start date.')
  if (months < minMonths || months > maxMonths) problems.push(`Choose between ${minMonths} and ${maxMonths} months.`)
  if (startDate && startDate < DateTime.local().minus({ days: 1 }).toFormat('yyyy-LL-dd')) problems.push('The calendar cannot start in the past.')

  // the server's exact answer (end date, days, post count); only asked once the local checks pass
  const preview = useSocialContentCalendarPreview(projectId, { startDate, months, postsPerWeek }, { enabled: problems.length === 0 })
  const previewData = preview.data
  const previewError = preview.isError ? describeApiError(preview.error, 'Could not work out this calendar.').message : null
  if (previewError && !preview.isFetching) problems.push(previewError)

  const togglePlatform = (p) => setPlatforms((prev) => { const next = new Set(prev); if (next.has(p)) next.delete(p); else next.add(p); return next })
  const rec = recommendedLabel(strategy?.recommended)
  const exact = previewData?.totalPosts ?? null
  const posts = exact ?? estimatePosts(postsPerWeek, days)
  const partialWeeks = previewData?.partialWeeks || []
  const calculating = preview.isFetching && !previewError
  // this month's allowance, only when a limit applies (no limit = nothing to say)
  const quota = previewData?.quota
  const quotaLine = describeQuota(quota)

  const splitText = (strategy?.platformSplit || []).filter((x) => selected.includes(x.platform) && x.postsPerWeek > 0).map((x) => `${PLATFORM_LABELS[x.platform]} ${x.postsPerWeek}`).join(', ')
  const sameAsStrategy = !!saved && saved.postsPerWeek === postsPerWeek && saved.months === months && [...saved.platforms].sort().join() === selected.join()

  function submit(e) {
    e.preventDefault()
    if (pending || problems.length) return
    onSubmit({ startDate, months, postsPerWeek, platforms: selected, distributionMode: selected.length === 1 ? 'balanced' : mode })
  }

  return (
    <form onSubmit={submit} className="rounded-card border border-line bg-card p-4 sm:p-5" data-testid="calendar-plan-form" aria-label="Plan a content calendar">
      <h2 className="text-base font-bold text-foreground">{title}</h2>
      <p className="mt-0.5 text-sm text-text-soft">Choose how much to post and where. Odito plans and writes every post from your strategy: topic, hook, caption, hashtags, call to action and creative direction, with a version for each platform. Nothing is published.</p>

      {saved && (
        <p role="note" data-testid="plan-strategy-note" className={`mt-3 rounded-control border px-3 py-2 text-sm ${sameAsStrategy ? 'border-info-border bg-indigo-surface text-indigo' : 'border-fair-border bg-fair-surface text-fair-ink'}`}>
          {sameAsStrategy
            ? `Using the settings from your strategy: ${pluralize(saved.postsPerWeek, 'post')} per week for ${pluralize(saved.months, 'month')}. You only need to choose a start date.`
            : `You changed the settings from your strategy (${saved.postsPerWeek} per week, ${pluralize(saved.months, 'month')}). This calendar will use your new settings. Your strategy is not changed.`}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-end gap-x-6 gap-y-3" data-testid="plan-start">
        <label className="flex flex-col gap-1 text-sm font-semibold text-foreground">Start date
          <input type="date" value={startDate} min={today} onChange={(e) => setStartDate(e.target.value)} className={INPUT} aria-label="Start date" data-testid="plan-start-date" />
        </label>
        {endDate && <p className="pb-2 text-sm text-text-soft" data-testid="plan-period">Runs {formatPlanDate(startDate, { year: true })} to {formatPlanDate(previewData?.endDate || endDate, { year: true })} ({previewData?.days || days} days)</p>}
        {saved && (
          <button type="button" onClick={() => setCustomize((v) => !v)} aria-expanded={customize} data-testid="plan-change-settings" className="pb-2 text-sm font-semibold text-indigo hover:text-indigo">
            {customize ? 'Hide settings' : 'Change settings'}
          </button>
        )}
      </div>

      {customize && <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-2" data-testid="plan-settings">
        <fieldset>
          <legend className="text-sm font-semibold text-foreground">How many posts per week?</legend>
          <p className="mt-0.5 text-xs text-text-soft">Total posts, not per platform.{rec ? ` Your strategy recommends ${rec}.` : ''}</p>
          <div role="radiogroup" aria-label="Posts per week" className="mt-2 flex flex-wrap gap-2" data-testid="posts-per-week">
            {POSTS_PER_WEEK_OPTIONS.map((n) => (
              <label key={n} className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-control border text-sm font-semibold transition-colors focus-within:ring-2 focus-within:ring-indigo/30 ${postsPerWeek === n ? 'border-indigo bg-ink text-white' : 'border-line bg-card text-text-soft hover:bg-surface-subtle'}`}>
                <input type="radio" name="posts-per-week" value={n} checked={postsPerWeek === n} onChange={() => setPostsPerWeek(n)} className="sr-only" aria-label={`${pluralize(n, 'post')} per week`} />
                {n}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="text-sm font-semibold text-foreground">Which platforms?</legend>
          <p className="mt-0.5 text-xs text-text-soft">You can plan and design before connecting; an account is needed to schedule.</p>
          <div className="mt-2 flex flex-col gap-2" data-testid="platforms">
            {ORDER.map((p) => {
              const inStrategy = (strategy?.platforms || []).includes(p)
              const connected = !!connectedPlatforms?.[p]
              const usable = inStrategy
              return (
                <label key={p} className={`flex items-center gap-2.5 text-sm ${usable ? 'cursor-pointer text-foreground' : 'cursor-not-allowed text-text-faint'}`}>
                  <input type="checkbox" checked={usable && platforms.has(p)} disabled={!usable} onChange={() => togglePlatform(p)} className="h-4 w-4 rounded border-line accent-[var(--ink)]" />
                  <span className="font-medium">{PLATFORM_LABELS[p]}</span>
                  {!connected && platformStates?.[p] === 'expired' && (
                    <span className="text-xs text-fair-ink" data-testid={`expired-${p}`}>
                      Connection expired or revoked ·{' '}
                      <button type="button" onClick={() => reconnect.mutate({ reconnect: true })} disabled={reconnect.isPending} data-testid={`reconnect-${p}`} className="font-semibold text-indigo underline hover:text-indigo disabled:opacity-60">
                        {reconnect.isPending ? 'Redirecting…' : 'Reconnect'}
                      </button>
                    </span>
                  )}
                  {!connected && platformStates?.[p] !== 'expired' && <span className="text-xs text-text-faint">Not connected yet · <Link href="/app/social-media/connect-accounts" className="font-semibold text-indigo hover:text-indigo">Connect</Link></span>}
                  {!inStrategy && <span className="text-xs">Not in your strategy. Regenerate the strategy to include it.</span>}
                </label>
              )
            })}
          </div>
        </fieldset>

        <fieldset className="lg:col-span-2">
          <legend className="text-sm font-semibold text-foreground">How long should the calendar run?</legend>
          <p className="mt-0.5 text-xs text-text-soft">Whole calendar months, counted from your start date.</p>
          <div className="mt-2 flex flex-wrap items-end gap-x-6 gap-y-3">
            <div role="radiogroup" aria-label="Calendar length in months" className="flex flex-wrap gap-2" data-testid="duration-months">
              {DURATION_OPTIONS.filter((o) => o.months >= minMonths && o.months <= maxMonths).map((o) => (
                <label key={o.months} className={`flex h-10 cursor-pointer items-center justify-center rounded-control border px-3 text-sm font-semibold transition-colors focus-within:ring-2 focus-within:ring-indigo/30 ${months === o.months ? 'border-indigo bg-ink text-white' : 'border-line bg-card text-text-soft hover:bg-surface-subtle'}`}>
                  <input type="radio" name="duration-months" value={o.months} checked={months === o.months} onChange={() => setMonths(o.months)} className="sr-only" aria-label={o.label} />
                  {o.label}
                </label>
              ))}
            </div>
          </div>
        </fieldset>

        {selected.length > 1 && (
          <fieldset className="lg:col-span-2">
            <legend className="text-sm font-semibold text-foreground">How should posts be shared between platforms?</legend>
            <div role="radiogroup" aria-label="Distribution" className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2" data-testid="distribution">
              {DISTRIBUTION_OPTIONS.map((o) => (
                <label key={o.value} className={`flex cursor-pointer flex-col gap-0.5 rounded-tile border p-3 transition-colors focus-within:ring-2 focus-within:ring-indigo/30 ${mode === o.value ? 'border-indigo bg-indigo-surface' : 'border-line bg-card hover:bg-surface-subtle'}`}>
                  <input type="radio" name="distribution" value={o.value} checked={mode === o.value} onChange={() => setMode(o.value)} className="sr-only" />
                  <span className="text-sm font-semibold text-foreground">{o.label}</span>
                  <span className="text-xs text-text-soft">{o.description}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
      </div>}

      <div className="mt-5 rounded-control bg-surface-subtle px-3 py-2 text-sm text-text-soft" data-testid="plan-summary" aria-live="polite">
        {posts && selected.length ? (
          <>
            <p>
              <strong>{exact !== null ? pluralize(exact, 'post') : `About ${pluralize(posts, 'post')}`}</strong> over {pluralize(months, 'month')} ({pluralize(days, 'day')}) · {postsPerWeek} per week · {platformsLabel(selected)}
              {calculating && <span className="text-text-faint"> · checking…</span>}
              {selected.length > 1 && mode === 'ai_optimized' && splitText ? `. Each week: ${splitText}.` : '.'}
            </p>
            <p className="mt-1 text-xs text-text-soft">
              {exact !== null ? 'This is the exact number: Odito sets the dates, so every full week gets your chosen number of posts.' : 'The exact number is confirmed once the dates are worked out.'}
              {partialWeeks.length > 0 && ` The ${partialWeeks.length === 1 ? 'week' : 'weeks'} at the ${partialWeeks.length === 1 ? 'edge' : 'edges'} of the period that only partly fall inside it get a proportional share (${partialWeeks.map((w) => `${w.posts} for ${pluralize(w.days, 'day')}`).join(', ')}).`}
              {previewData?.steps > 1 && ` Long calendars are planned in ${previewData.steps} steps, so they take longer to finish; you can leave the page meanwhile.`}
            </p>
            {quotaLine && <p className="mt-1 text-xs text-text-soft" data-testid="plan-quota">{quotaLine}</p>}
          </>
        ) : 'Choose your start date and platforms to see how many posts to expect.'}
      </div>

      {problems.length > 0 && (
        <ul className="mt-3 flex flex-col gap-1" role="alert" data-testid="plan-problems">
          {problems.map((p) => <li key={p} className="text-sm text-poor-ink">{p}</li>)}
        </ul>
      )}
      {error && <p role="alert" data-testid="plan-start-error" className="mt-3 rounded-control border border-poor-border bg-poor-surface px-3 py-2 text-sm text-poor-ink">{error}</p>}

      <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
        {onCancel && <button type="button" onClick={onCancel} disabled={pending} className="rounded-control border border-line bg-card px-4 py-2.5 text-sm font-semibold text-text-soft hover:bg-surface-subtle disabled:opacity-60">Cancel</button>}
        <button
          type="submit"
          disabled={pending || problems.length > 0}
          data-testid="generate-calendar-button"
          className="inline-flex items-center gap-2 rounded-control bg-ink px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-ink-hover  disabled:cursor-not-allowed disabled:opacity-60"
        >
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CalendarPlus className="h-4 w-4" />}
          {pending ? 'Starting…' : submitLabel}
        </button>
      </div>
    </form>
  )
}

export default CalendarPlanForm
