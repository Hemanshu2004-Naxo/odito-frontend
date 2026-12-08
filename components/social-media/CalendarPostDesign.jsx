"use client"

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { DateTime } from 'luxon'
import { AlertTriangle, Loader2, Palette } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { DateSelector } from './DateSelector'
import { TimeSelector } from './TimeSelector'
import { TimezoneSelector } from './TimezoneSelector'
import { Pill } from './StrategyParts'
import { useSocialAIDesign, useReschedulePost } from '@/hooks/useSocialMediaAI'
import { describeApiError } from '@/lib/socialMedia/failureMessages'
import { scheduleFormToUtcIso } from '@/lib/socialMedia/postMapper'
import { todayInTimezone } from '@/lib/scheduleTime'
import { SCHEDULE_TIMEZONE_OPTIONS } from '@/lib/socialMediaAIDummyData'
import { STAGE_LABELS, STAGE_TONE } from '@/lib/socialMedia/contentCalendar'
import { PLATFORM_LABEL } from '@/lib/socialMedia/calendarItemForm'
import { saveScheduleResume, clearScheduleResume } from '@/lib/socialMedia/scheduleResume'

/**
 * The Design area of ONE linked post (one platform) inside the calendar post editor: the visual beside the approved caption.
 * Everything is the server's: the media on the post, whether a design job runs (polled only while it does), why the last one
 * failed. An out-of-date design stays visible with a clear label; nothing is regenerated without a click.
 */
export function PostDesignArea({ projectId, item, pub, onShortenSlide, onRegenerate, regenerating = false }) {
  const design = useSocialAIDesign(projectId, pub.id, { enabled: !!pub.approvalId })
  const generating = pub.designing || design.data?.status === 'generating'
  const failure = design.data?.status === 'failed' ? design.data.generation?.failure : null
  const media = pub.media || []
  const carousel = media.length > 1
  const canRegenerate = !generating && media.length > 0 && ['design_ready', 'ready_to_schedule'].includes(pub.stage)

  return (
    <div className="rounded-tile border border-line p-4" data-testid={`design-area-${pub.platform}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-foreground">{PLATFORM_LABEL[pub.platform]}</p>
        <span className="flex items-center gap-2">
          <span data-testid={`design-stage-${pub.platform}`}><Pill tone={STAGE_TONE[pub.stage] || 'slate'}>{STAGE_LABELS[pub.stage] || pub.stage}</Pill></span>
          {pub.socialAccountId == null && <span className="text-xs text-text-faint">No account yet</span>}
        </span>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div>
          <p className="mb-1 text-xs font-semibold text-text-soft">Design</p>
          {generating ? (
            <div role="status" className="flex h-48 flex-col items-center justify-center gap-2 rounded-control border border-dashed border-info-border bg-indigo-surface text-sm text-indigo" data-testid={`design-generating-${pub.platform}`}>
              <Loader2 className="h-5 w-5 animate-spin" />Making your design from the approved words…
            </div>
          ) : media.length ? (
            <div className="relative">
              {pub.designOutOfDate && (
                <p className="mb-2 flex items-start gap-1.5 rounded-md border border-fair-border bg-fair-surface px-2 py-1.5 text-xs font-medium text-fair-ink" data-testid={`design-out-of-date-${pub.platform}`}>
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />Out of date: the text on the image changed. This design still shows the old words until you regenerate it.
                </p>
              )}
              <ul className={`flex gap-2 ${carousel ? 'overflow-x-auto pb-1' : ''}`} data-testid={`design-media-${pub.platform}`}>
                {media.map((m, i) => (
                  <li key={`${m.url}-${i}`} className={`relative shrink-0 overflow-hidden rounded-control border border-line bg-surface-subtle ${carousel ? 'w-36' : 'w-full max-w-xs'} ${pub.designOutOfDate ? 'opacity-70' : ''}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={m.url} alt={carousel ? `${PLATFORM_LABEL[pub.platform]} slide ${i + 1}` : `${PLATFORM_LABEL[pub.platform]} design`} className="h-auto w-full object-cover" />
                    {carousel && <span className="absolute left-1 top-1 rounded bg-ink/70 px-1.5 text-[10px] font-semibold text-white">{i + 1}</span>}
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="flex h-32 items-center justify-center rounded-control border border-dashed border-line bg-surface-subtle px-3 text-center text-sm text-text-faint" data-testid={`design-empty-${pub.platform}`}>
              {pub.approvalId ? 'No design yet. Generate it when you are ready.' : 'Approve the post first: the design uses exactly the approved words.'}
            </p>
          )}
          {failure && !generating && (
            <div role="alert" className="mt-2 rounded-md border border-poor-border bg-poor-surface px-2.5 py-2 text-xs text-poor-ink" data-testid={`design-failed-${pub.platform}`}>
              <p>{failure.message}</p>
              {failure.slide && onShortenSlide && (
                <button type="button" onClick={() => onShortenSlide(failure.slide)} data-testid={`design-shorten-${pub.platform}`} className="mt-1 font-semibold text-poor-ink underline">Shorten this text</button>
              )}
            </div>
          )}
        </div>
        <div>
          <p className="mb-1 text-xs font-semibold text-text-soft">Approved caption</p>
          <p className="max-h-60 overflow-y-auto whitespace-pre-wrap rounded-control bg-surface-subtle px-3 py-2 text-sm text-text-soft" data-testid={`design-caption-${pub.platform}`}>{pub.content || 'No caption.'}</p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        {canRegenerate && onRegenerate && (
          <button type="button" onClick={() => onRegenerate(pub)} disabled={regenerating} data-testid={`design-regenerate-${pub.platform}`} className="inline-flex items-center gap-1.5 rounded-control border border-line bg-card px-3 py-1.5 text-xs font-semibold text-text-soft hover:bg-surface-subtle disabled:opacity-60">
            {regenerating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}Regenerate design
          </button>
        )}
        {pub.approvalId && (
          <Link href={`/app/social-media/creative-studio?publicationId=${encodeURIComponent(pub.id)}`} data-testid={`open-studio-${pub.platform}`} className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo hover:text-indigo">
            <Palette className="h-3.5 w-3.5" />Open in Creative Studio
          </Link>
        )}
      </div>
    </div>
  )
}

function timezoneOptions(zone) {
  const list = [...SCHEDULE_TIMEZONE_OPTIONS]
  for (const z of [zone, DateTime.local().zoneName]) if (z && !list.some((o) => o.value === z)) list.push({ value: z, label: z })
  return list
}

/**
 * "Schedule post": the date, time and timezone, the DESTINATION account shown by name, and an explicit confirmation. With no
 * account connected the customer is sent to connect one; the chosen date, time and timezone are kept and the post reopens with
 * them afterwards (scheduleResume.js). The server binds the post to the confirmed account in the same write that schedules it,
 * and refuses an account of another project or platform.
 */
export function PostScheduleDialog({ projectId, item, pub, account, defaultTimezone, initial = null, onClose, onScheduled }) {
  const router = useRouter()
  const schedule = useReschedulePost(projectId)
  const zone = initial?.timezone || pub.timezone || defaultTimezone || DateTime.local().zoneName
  const [date, setDate] = useState(initial?.date || item.date || '')
  const [time, setTime] = useState(initial?.time || '')
  const [timezone, setTimezone] = useState(zone)
  const [confirmed, setConfirmed] = useState(false)
  const [error, setError] = useState(null)
  const options = useMemo(() => timezoneOptions(zone), [zone])
  const label = PLATFORM_LABEL[pub.platform]
  const connected = !!account?.connected && !!account?.socialAccountId
  const boundElsewhere = pub.socialAccountId && account?.socialAccountId && pub.socialAccountId !== account.socialAccountId

  function connect() {
    saveScheduleResume({ itemId: item.id, topic: item.topic, platform: pub.platform, date, time, timezone })
    router.push('/app/social-media/connect-accounts')
  }

  function submit() {
    const scheduledAt = scheduleFormToUtcIso({ date, time, timezone })
    if (!scheduledAt) { setError('Choose a valid date and time.'); return }
    setError(null)
    schedule.mutate({ publicationId: pub.id, scheduledAt, timezone, socialAccountId: account.socialAccountId }, {
      onSuccess: () => { clearScheduleResume(); onScheduled?.({ scheduledAt, timezone, account }) },
      onError: (e) => setError(describeApiError(e, 'Could not schedule the post.').message),
    })
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !schedule.isPending) onClose() }}>
      <DialogContent className="border-line bg-card text-foreground sm:max-w-lg" data-testid="schedule-dialog">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold text-foreground">Schedule post</DialogTitle>
          <DialogDescription className="text-sm text-text-soft">{item.topic}</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <DateSelector value={date} onChange={setDate} min={todayInTimezone(timezone)} disabled={schedule.isPending} />
          <TimeSelector value={time} onChange={setTime} disabled={schedule.isPending} />
          <div className="sm:col-span-2"><TimezoneSelector options={options} value={timezone} onChange={setTimezone} /></div>
        </div>

        {connected && !boundElsewhere ? (
          <div className="rounded-control border border-line bg-surface-subtle px-3 py-2.5" data-testid="schedule-destination">
            <p className="text-xs font-semibold text-text-soft">Posts to</p>
            <p className="text-sm font-semibold text-foreground">{account.name || account.username || `Your ${label} account`}{account.username ? ` (@${account.username})` : ''} on {label}</p>
            <label className="mt-2 flex items-start gap-2 text-sm text-text-soft">
              <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} data-testid="schedule-confirm-account" className="mt-0.5 h-4 w-4 rounded border-line accent-[var(--ink)]" />
              <span>Yes, publish this post to {account.name || account.username || `this ${label} account`}.</span>
            </label>
          </div>
        ) : boundElsewhere ? (
          <p role="alert" className="rounded-control border border-fair-border bg-fair-surface px-3 py-2 text-sm text-fair-ink">This post belongs to a different {label} account than the one connected now. Reconnect that account, or remove the post and plan it again.</p>
        ) : (
          <div className="rounded-control border border-info-border bg-indigo-surface px-3 py-2.5 text-sm text-indigo" data-testid="schedule-connect">
            <p>Connect {label} to schedule this post. Your date, time and timezone are kept, and you come back to this post.</p>
            <button type="button" onClick={connect} data-testid="schedule-connect-button" className="mt-2 inline-flex items-center rounded-control bg-ink px-4 py-2 text-sm font-semibold text-white hover:bg-ink-hover">Connect {label}</button>
          </div>
        )}

        {error && <p role="alert" className="rounded-control border border-poor-border bg-poor-surface px-3 py-2 text-sm text-poor-ink">{error}</p>}

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={schedule.isPending} className="rounded-control border border-line bg-card px-4 py-2.5 text-sm font-semibold text-text-soft hover:bg-surface-subtle disabled:opacity-60">Cancel</button>
          {connected && !boundElsewhere && (
            <button type="button" onClick={submit} disabled={schedule.isPending || !confirmed || !date || !time} data-testid="schedule-submit" className="inline-flex items-center gap-2 rounded-control bg-ink px-4 py-2.5 text-sm font-semibold text-white hover:bg-ink-hover disabled:cursor-not-allowed disabled:opacity-60">
              {schedule.isPending && <Loader2 className="h-4 w-4 animate-spin" />}Schedule post
            </button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
