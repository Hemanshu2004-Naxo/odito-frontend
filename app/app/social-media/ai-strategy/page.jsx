"use client"

import { useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { Loader2, Sparkles, XCircle, RefreshCw, Wand2 } from 'lucide-react'
import { StrategyStatusCard } from '@/components/social-media/StrategyStatusCard'
import { StrategyProfileChangedBanner } from '@/components/social-media/StrategyProfileChangedBanner'
import { StrategyBusinessContext } from '@/components/social-media/StrategyBusinessContext'
import { StrategyBusinessSummary } from '@/components/social-media/StrategyBusinessSummary'
import { StrategyGapsCard } from '@/components/social-media/StrategyGapsCard'
import { StrategyOverview } from '@/components/social-media/StrategyOverview'
import { StrategyHighlights } from '@/components/social-media/StrategyHighlights'
import { StrategyDetails } from '@/components/social-media/StrategyDetails'
import { StrategyInputs } from '@/components/social-media/StrategyInputs'
import { StrategyWizard } from '@/components/social-media/StrategyWizard'
import { PlanEndedBanner } from '@/components/social-media/CalendarPlanSummary'
import { Skeleton } from '@/components/ui/skeleton'
import { useProject } from '@/contexts/ProjectContext'
import { useSocialAIStrategy, useGenerateSocialAIStrategy, useSocialContentCalendar } from '@/hooks/useSocialMediaAI'
import { describeApiError } from '@/lib/socialMedia/failureMessages'
import { statusView, formatDateTime } from '@/lib/socialMedia/aiStrategy'
import { planHasEnded } from '@/lib/socialMedia/contentCalendar'
import { pluralize } from '@/lib/pluralize'
import { SocialPageHeader } from '@/components/social-media/SocialPageHeader'

/**
 * Social Media AI — AI Strategy, driven entirely by the backend.
 *
 * Creating a strategy starts with a short wizard (platforms, posting frequency, planning duration, review). Nothing is generated until the
 * last step is confirmed; the choice is validated and counted by the server's calendar planner, saved with the strategy version, sent to the
 * AI, and becomes the default of the first content calendar. Editing or regenerating re-opens the same wizard and creates the NEXT version -
 * the strategy that exists, and any calendar made from it, are never modified.
 *
 * The page shows a short overview and the few things a business owner needs (summary, goals, audience, content mix, posting plan, success
 * measures); everything else the strategy stores is one click away under "Detailed insights". Generation is asynchronous: the server owns
 * the state (this page polls a cheap status endpoint while it says "generating"). There is no client-side progress and no sample data. If
 * generation fails, the last good strategy stays visible, the real failure is shown, and "Try again" re-opens the wizard with the same choices.
 */
/** The shell header for this page; the strategy status sits in its actions (memoised on what it shows, so the header stays stable). */
function StrategyHeader({ view }) {
  const tone = view?.tone, title = view?.title, subtitle = view?.subtitle
  const actions = useMemo(() => (title ? <StrategyStatusCard view={{ tone, title, subtitle }} /> : null), [tone, title, subtitle])
  return <SocialPageHeader title="AI Strategy" subtitle="Who you are, who you talk to and what you say. The content calendar turns it into posts." actions={actions} />
}

export default function AIStrategyPage() {
  const { activeProject, activeProjectId } = useProject()
  const query = useSocialAIStrategy(activeProjectId)
  const calendarQuery = useSocialContentCalendar(activeProjectId)
  const generate = useGenerateSocialAIStrategy(activeProjectId)
  const [wizard, setWizard] = useState(null) // null | 'create' | 'edit' | 'regenerate'
  // Set synchronously on the first confirmation, so a fast double-click can never start two requests before React re-renders the disabled button.
  const startInFlight = useRef(false)

  const header = (view) => <StrategyHeader view={view} />

  if (!activeProjectId) {
    return (
      <div className="flex-1 space-y-6 pb-16">
        {header(null)}
        <div className="rounded-card border border-line bg-card px-6 py-10 text-center " data-testid="no-project">
          <p className="text-sm font-semibold text-text-soft">No project selected</p>
          <p className="mt-1 text-sm text-text-soft">Select or create a project to generate its social strategy.</p>
        </div>
      </div>
    )
  }

  if (query.isLoading) {
    return (
      <div className="flex-1 space-y-6 pb-16">
        {header(null)}
        <div className="space-y-4" data-testid="strategy-loading" aria-busy="true">
          <Skeleton className="h-28 rounded-card bg-track" aria-label="Loading AI strategy" />
          <Skeleton className="h-64 rounded-card bg-track" />
        </div>
      </div>
    )
  }

  if (query.isError && !query.data) {
    return (
      <div className="flex-1 space-y-6 pb-16">
        {header(null)}
        <div role="alert" data-testid="strategy-error" className="flex flex-col items-center gap-2 rounded-card border border-poor-border bg-poor-surface px-4 py-10 text-center">
          <p className="text-sm font-semibold text-poor-ink">Couldn&apos;t load your AI strategy</p>
          <p className="max-w-md text-sm text-poor-ink">{describeApiError(query.error, 'The request to Odito failed. Nothing was changed.').message}</p>
          <button type="button" onClick={() => query.refetch()} disabled={query.isFetching} className="mt-1 rounded-control border border-poor-border bg-card px-4 py-2 text-sm font-semibold text-poor-ink transition-colors hover:bg-poor-surface disabled:opacity-60">
            {query.isFetching ? 'Retrying…' : 'Try again'}
          </button>
        </div>
      </div>
    )
  }

  const state = query.data
  if (!state) return null
  const { strategy, generation, profile } = state
  const serverGenerating = state.status === 'generating'
  const busy = generate.isPending || serverGenerating
  const failedAttempt = state.status === 'failed' ? generation : null
  const blockers = profile?.blockers || []
  const canGenerate = profile?.canGenerate !== false
  const startError = generate.isError ? describeApiError(generate.error, 'Could not start the strategy generation.').message : null
  const businessName = strategy?.profileSnapshot?.data?.business?.name || activeProject?.project_name || ''
  const calendar = calendarQuery.data?.calendar ? { ...calendarQuery.data.calendar } : null
  // the plan made from THIS strategy has ended: said here too, with the next step
  const planEnded = !!calendar && !!strategy && calendar.strategy?.id === strategy.id && planHasEnded(calendar.config)

  const openWizard = (mode) => { if (busy || !canGenerate) return; generate.reset(); setWizard(mode) }

  function handleConfirm(options) {
    if (startInFlight.current || busy || !canGenerate) return
    startInFlight.current = true
    generate.mutate(options, {
      onSuccess: () => setWizard(null),
      onSettled: () => { startInFlight.current = false },
    })
  }

  const wizardMode = wizard
  const retryChoice = wizard === 'regenerate' && failedAttempt?.planning ? failedAttempt.planning : null

  return (
    <div className="flex-1 space-y-6 pb-16">
      {header(strategy && !serverGenerating && !failedAttempt ? null : statusView(state))}

      {profile?.changed && strategy && (
        <StrategyProfileChangedBanner changes={profile.changes} busy={busy} onRegenerate={() => openWizard('regenerate')} />
      )}

      {serverGenerating && (
        <div role="status" data-testid="strategy-generating" className="flex items-start gap-3 rounded-card border border-info-border bg-indigo-surface p-5">
          <Loader2 className="mt-0.5 h-5 w-5 shrink-0 animate-spin text-indigo" />
          <div>
            <p className="text-sm font-semibold text-foreground">Generating your strategy from your Business profile…</p>
            <p className="mt-0.5 text-sm text-text-soft">
              This runs on the server and usually takes a minute or two. You can leave this page — it will be here when it&apos;s done.
              {generation?.startedAt ? ` Started ${formatDateTime(generation.startedAt)}.` : ''}
            </p>
          </div>
        </div>
      )}

      {failedAttempt && (
        <div role="alert" data-testid="strategy-failed" className="flex flex-col gap-3 rounded-card border border-poor-border bg-poor-surface p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-poor-ink" />
            <div>
              <p className="text-sm font-semibold text-poor-ink">The last attempt to generate a strategy failed.</p>
              <p className="mt-0.5 text-sm text-poor-ink" data-testid="strategy-failed-message">{failedAttempt.failure?.message}</p>
              {strategy && <p className="mt-0.5 text-sm text-poor-ink">Your previous strategy (version {strategy.version}) is shown below and is unchanged.</p>}
              {failedAttempt.planning && <p className="mt-0.5 text-sm text-poor-ink" data-testid="strategy-failed-choice">Your choices were kept: {pluralize(failedAttempt.planning.postsPerWeek, 'post')} per week for {pluralize(failedAttempt.planning.months, 'month')}.</p>}
            </div>
          </div>
          <button type="button" onClick={() => openWizard('regenerate')} disabled={busy || !canGenerate} data-testid="retry-strategy" className="inline-flex shrink-0 items-center justify-center gap-2 rounded-control border border-poor-border bg-card px-4 py-2 text-sm font-semibold text-poor-ink hover:bg-poor-surface disabled:opacity-60">
            <RefreshCw className="h-4 w-4" /> Try again
          </button>
        </div>
      )}

      {!canGenerate && (
        <div role="status" data-testid="strategy-blocked" className="rounded-card border border-fair-border bg-fair-surface p-4 text-sm text-fair-ink">
          {blockers.map((b) => <p key={b.field}>{b.reason}</p>)}
          <Link href="/app/social-media/business-profile" className="mt-1 inline-block font-semibold underline">Open Business profile</Link>
        </div>
      )}

      {activeProjectId && !serverGenerating && <StrategyBusinessSummary projectId={activeProjectId} />}
      {activeProjectId && !serverGenerating && <StrategyInputs projectId={activeProjectId} strategy={strategy?.strategy || null} />}

      {strategy ? (
        <>
          {!serverGenerating && <StrategyOverview strategy={strategy} businessName={businessName} calendar={calendar} busy={busy} onEdit={() => openWizard('edit')} onRegenerate={() => openWizard('regenerate')} />}
          {!serverGenerating && planEnded && <PlanEndedBanner endDate={calendar.config.endDate} planNextHref="/app/social-media/content-calendar?plan=next" />}
          <StrategyHighlights
            strategy={strategy.strategy}
            planning={strategy.planning}
            improve={<StrategyGapsCard gaps={strategy.strategyGaps} title="Improve this strategy" subtitle="Add these and regenerate for a more specific strategy." />}
          />
          <StrategyDetails strategy={strategy.strategy} basedOn={<StrategyBusinessContext snapshot={strategy.profileSnapshot} />} />
          {!serverGenerating && (
            <p className="flex items-center gap-2 text-sm text-text-soft" data-testid="generate-post-link">
              <Wand2 className="h-4 w-4 text-indigo" aria-hidden="true" />
              Want a single post now? <Link href="/app/social-media/content-calendar" className="font-semibold text-indigo underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo/40">Generate one from the Content Calendar</Link> (Add post).
            </p>
          )}
        </>
      ) : (
        !serverGenerating && (
          <>
            <div data-testid="strategy-empty" className="flex flex-col items-center gap-2 rounded-card border border-line bg-card px-4 py-14 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-indigo-surface text-indigo"><Sparkles className="h-6 w-6" /></span>
              <p className="text-base font-semibold text-foreground">You don&apos;t have an AI strategy yet</p>
              <p className="max-w-md text-sm text-text-soft">Odito will use your Business profile — what it knows about your business, audience, goals and brand — to propose what to publish. First you choose how often to post and for how long.</p>
              <button
                type="button" onClick={() => openWizard('create')} disabled={busy || !canGenerate} data-testid="generate-button"
                className="mt-3 inline-flex items-center justify-center gap-2 rounded-control bg-ink px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-ink-hover  disabled:cursor-not-allowed disabled:opacity-60"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                {busy ? 'Generating…' : 'Create AI Strategy'}
              </button>
            </div>
            <StrategyGapsCard gaps={profile?.gaps} title="Make your strategy more specific" subtitle="These details are missing from your Business profile, Brand kit or the inputs above. You can generate without them, but the strategy will be more generic." />
          </>
        )
      )}

      <StrategyWizard
        open={!!wizard}
        onOpenChange={(open) => { if (!open) setWizard(null) }}
        projectId={activeProjectId}
        businessName={businessName}
        connectedPlatforms={profile?.connectedPlatforms}
        current={strategy?.planning || null}
        currentVersion={strategy?.version || 0}
        retryChoice={retryChoice}
        mode={wizardMode || 'create'}
        pending={generate.isPending}
        error={startError}
        onConfirm={handleConfirm}
      />
    </div>
  )
}
