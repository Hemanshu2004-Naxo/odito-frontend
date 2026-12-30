"use client"

import { Button } from '@/components/ui/button'
import { useCreateWeeklyVideo, useWeeklyVideo } from '@/hooks/useWeeklyPlan'
import { weeklyErrorMessage } from '@/lib/weekly/weeklyView'
import { useEffect, useRef, useState } from 'react'
import { Check, Download, Link2, Maximize, Play, RefreshCw, Video } from 'lucide-react'
import { Panel, Note } from './parts'

function minutesLabel(seconds) {
  if (!seconds) return ''
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return m ? `${m} min ${s ? `${s} s` : ''}`.trim() : `${s} s`
}

/**
 * "Weekly video": a narrated walkthrough of this week's tasks, rendered by the video worker.
 * States: none → making (polled progress) → ready (player) | failed (retry). "Tasks changed" offers an update.
 */
function dateLabel(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
}

const ACTION_BTN = 'inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-white/10 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400'

/** Ready state: the same dark, green-edged frame as the homepage audit video. */
function WeeklyVideoPlayer({ video, onUpdate, updating, updateError }) {
  const ref = useRef(null)
  const [copied, setCopied] = useState(false)
  const date = dateLabel(video.generatedAt)
  const length = minutesLabel(video.durationSeconds)

  const copyLink = () => {
    navigator.clipboard?.writeText(video.shareUrl || video.videoUrl).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }).catch(() => {})
  }
  const fullscreen = () => {
    const el = ref.current
    if (el?.requestFullscreen) el.requestFullscreen()
    else if (el?.webkitRequestFullscreen) el.webkitRequestFullscreen()
  }

  return (
    <section
      className="relative overflow-hidden rounded-2xl border border-emerald-400/20 bg-[#111827]"
      data-testid="weekly-video"
    >
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-emerald-400/[0.03] via-transparent to-transparent" />
      <div className="relative">
        <div className="flex items-center justify-between gap-3 px-5 pb-4 pt-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex size-8 flex-none items-center justify-center rounded-lg border border-emerald-400/20 bg-emerald-400/10 text-emerald-300">
              <Play aria-hidden="true" className="size-3.5 fill-current" />
            </div>
            <div className="min-w-0">
              <h2 className="m-0 text-sm font-bold leading-tight text-white">Weekly video</h2>
              <p className="m-0 text-[11px] text-slate-400">
                {[date && `Generated ${date}`, length].filter(Boolean).join(' · ') || "A narrated walkthrough of every task this week"}
              </p>
            </div>
          </div>
          <span className="flex-none rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
            ✔ READY
          </span>
        </div>

        {video.stale && (
          <p className="m-0 mx-5 mb-4 rounded-[10px] border border-amber-400/20 bg-amber-400/10 px-3 py-2 text-[12.5px] text-amber-200">
            Your tasks changed since this video was made. Update it to include the latest.
          </p>
        )}

        <div className="w-full bg-black">
          <video
            ref={ref}
            key={video.videoUrl}
            src={video.videoUrl}
            controls
            preload="metadata"
            playsInline
            className="mx-auto block aspect-video max-h-[540px] w-full"
            data-testid="weekly-video-player"
          >
            Your browser cannot play this video. <a href={video.videoUrl}>Download it</a> instead.
          </video>
        </div>

        <div className="flex flex-wrap gap-2 px-5 py-4">
          {video.stale && (
            <button type="button" onClick={onUpdate} disabled={updating} className={ACTION_BTN} data-testid="weekly-video-update">
              <RefreshCw aria-hidden="true" className="size-3.5" /> Update video
            </button>
          )}
          <a href={video.videoUrl} download target="_blank" rel="noopener noreferrer" className={ACTION_BTN}>
            <Download aria-hidden="true" className="size-3.5" /> Download
          </a>
          <button type="button" onClick={copyLink} className={ACTION_BTN}>
            {copied ? <><Check aria-hidden="true" className="size-3.5" /> Copied</> : <><Link2 aria-hidden="true" className="size-3.5" /> Copy link</>}
          </button>
          <button type="button" onClick={fullscreen} className={ACTION_BTN}>
            <Maximize aria-hidden="true" className="size-3.5" /> Fullscreen
          </button>
        </div>
        {updateError && <div className="px-5 pb-4"><Note tone="poor">{updateError}</Note></div>}
      </div>
    </section>
  )
}

export default function WeeklyVideoPanel({ projectId }) {
  const q = useWeeklyVideo(projectId)
  const create = useCreateWeeklyVideo(projectId)
  const video = q.data?.video
  const status = video?.status || null
  // No video yet for this week: start one as soon as the tab is opened (once per visit; a failure shows "Try again").
  const autoStarted = useRef(false)
  const neverMade = q.isSuccess && !status
  useEffect(() => {
    if (!neverMade || autoStarted.current || create.isPending || create.isError) return
    autoStarted.current = true
    create.mutate(false)
  }, [neverMade, create])
  const making = status === 'PENDING' || status === 'PROCESSING' || create.isPending || (neverMade && !create.isError)
  const progress = Math.max(create.isPending ? 2 : 0, Math.min(100, video?.progress || 0))

  if (q.isLoading) return null

  if (status === 'RENDERED' && video.videoUrl && !making) {
    return (
      <WeeklyVideoPlayer
        video={video}
        onUpdate={() => create.mutate(true)}
        updating={create.isPending}
        updateError={create.isError ? weeklyErrorMessage(create.error) : null}
      />
    )
  }

  return (
    <Panel className="flex flex-col gap-3 p-4" data-testid="weekly-video" aria-busy={making}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          <Video aria-hidden="true" className="mt-0.5 size-4 flex-none text-text-soft" />
          <div className="flex min-w-0 flex-col gap-0.5">
            <h2 className="m-0 text-[14px] font-extrabold">Weekly video</h2>
            <p className="m-0 text-[12.5px] text-text-soft">
              A short narrated video that walks through every task on this page: open, done, skipped and snoozed. Share it with your team or watch it on the go.
            </p>
          </div>
        </div>
        {!making && (
          <Button onClick={() => create.mutate(status === 'FAILED')} data-testid="weekly-video-create">
            {status === 'FAILED' || create.isError ? <><RefreshCw aria-hidden="true" /> Try again</> : 'Create video'}
          </Button>
        )}
      </div>

      {making && (
        <div className="flex flex-col gap-2" data-testid="weekly-video-progress">
          <div className="flex items-center justify-between gap-3 text-[12.5px]">
            <span className="font-bold text-foreground" aria-live="polite">{video?.step || 'Starting…'}</span>
            <span className="tabular-nums text-text-soft">{progress}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-track" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} aria-label="Video progress">
            <div className="h-full rounded-full bg-ink transition-[width] duration-500" style={{ width: `${progress}%` }} />
          </div>
          <p className="m-0 text-[12px] text-text-soft">This takes a few minutes. You can leave this page; the video keeps going.</p>
        </div>
      )}

      {status === 'FAILED' && !making && <Note tone="poor">{video?.error || 'The video could not be made. Try again.'}</Note>}
      {create.isError && <Note tone="poor">{weeklyErrorMessage(create.error)}</Note>}
    </Panel>
  )
}
