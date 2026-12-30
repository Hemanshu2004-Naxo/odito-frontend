"use client"

import { Activity, FileText, Monitor, MonitorSmartphone, Radio, Smartphone, Sparkles, Tablet } from "lucide-react"
import { StatBox, StatGrid } from "@/components/ui/stat-box"
import { Skeleton } from "@/components/ui/skeleton"
import { TONE_CLASSES, changeTextClass } from "@/lib/score-tone"
import { CONVERSION_CATEGORY_STYLE, DEFAULT_CONVERSION_STYLE, METRIC_ICONS } from "@/lib/analyticsChartConfig"
import { cn } from "@/lib/utils"
import {
  MISSING, channelBoxes, engagementTone, formatCount, formatRate, formatShare, trendText, visitorsDelta,
} from "./analyticsView"

/**
 * The Analytics page's body from the design reference: Visitors + channel boxes, a one-sentence summary, and the Channels, Devices, Key actions
 * and Landing pages tables. Every figure is from data the page already fetched (see analyticsView.js); a section with nothing to show
 * says so instead of printing zeros.
 */

const HEAD = "bg-surface-subtle px-[18px] py-[9px] text-[11px] font-extrabold uppercase tracking-[0.05em] text-text-faint"

function Panel({ label, title, note, children, className, testId }) {
  return (
    <section aria-label={label || title} className={cn("min-w-0 overflow-hidden rounded-section border border-line bg-card", className)} data-testid={testId}>
      <div className="flex flex-wrap items-baseline justify-between gap-2.5 border-b border-line px-[18px] py-3.5">
        <h2 className="m-0 text-[18px]">{title}</h2>
        {note ? <span className="text-[12px] text-text-faint">{note}</span> : null}
      </div>
      {children}
    </section>
  )
}

function Empty({ icon: Icon, children }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-4 py-10 text-center text-text-faint">
      <Icon className="size-8 opacity-40" aria-hidden />
      <p className="m-0 text-[13px]">{children}</p>
    </div>
  )
}

const TableSkeleton = () => <div className="p-[18px]"><Skeleton className="h-40 w-full" /></div>

/** "Visitors" (all channels) and one box per channel. Static: GA4's breakdown has no per-channel pages, so a box cannot filter the tables. */
export function AnKpis({ visitors, visitorsKpi, channels, loading }) {
  if (loading) {
    return (
      <StatGrid testId="an-kpis">
        {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-[132px] w-full rounded-stat" />)}
      </StatGrid>
    )
  }
  if (visitors === null && !channels.length) return null
  const d = visitorsDelta(visitorsKpi)
  return (
    <StatGrid testId="an-kpis" label="Visitors by channel">
      <StatBox
        testId="an-kpi-visitors"
        label="Visitors"
        value={formatCount(visitors)}
        delta={d?.text}
        deltaClassName={d ? changeTextClass(d.good) : undefined}
        sub="All channels"
        accent="var(--ink)"
      />
      {channelBoxes(channels).map((c) => (
        <StatBox
          key={c.key}
          testId={`an-kpi-${c.key}`}
          label={c.label}
          value={formatCount(c.users)}
          sub={c.share === null ? undefined : `${formatShare(c.share)} of visitors`}
          accent={c.color}
        />
      ))}
    </StatGrid>
  )
}

/** The reference's blue summary line. Hidden when the sentence is empty. */
export function AnInsight({ text }) {
  if (!text) return null
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-blue-border bg-blue-surface px-4 py-3.5" data-testid="an-insight">
      <span className="flex size-8 flex-none items-center justify-center rounded-[10px] bg-blue text-white" aria-hidden>
        <Sparkles className="size-4" strokeWidth={2.2} />
      </span>
      <p className="m-0 text-[14px] leading-[1.55] text-blue-ink">{text}</p>
    </div>
  )
}

const CHANNEL_COLS = "grid grid-cols-[minmax(0,1fr)_110px_minmax(0,1fr)_100px_100px] gap-3"

/** Where visitors come from: users, share, and the engagement and conversions GA4 reports per channel. */
export function AnChannels({ rows, loading }) {
  return (
    <Panel title="Where visitors come from" note="Users by channel for the selected range" testId="an-channels">
      {loading ? <TableSkeleton /> : rows.length === 0 ? (
        <Empty icon={Radio}>No channel data yet.</Empty>
      ) : (
        <div className="overflow-x-auto">
          <div className="min-w-[760px]" role="table" aria-label="Visitors by channel">
            <div role="row" className={cn(CHANNEL_COLS, HEAD)}>
              <span role="columnheader">Channel</span><span role="columnheader">Visitors</span><span role="columnheader">Share</span>
              <span role="columnheader">Engagement</span><span role="columnheader">Conversions</span>
            </div>
            {rows.map((c) => (
              <div key={c.key} role="row" data-testid="an-channel-row" className={cn(CHANNEL_COLS, "items-center border-t border-line-row px-[18px] py-[11px] transition-colors hover:bg-zebra motion-reduce:transition-none")}>
                <span role="cell" className="flex items-center gap-2.5">
                  <span className="size-3 flex-none rounded-[4px]" style={{ background: c.color }} aria-hidden />
                  <strong className="text-[14px]">{c.label}</strong>
                </span>
                <strong role="cell" className="text-[14px] tabular-nums">{formatCount(c.users)}</strong>
                <span role="cell" className="flex items-center gap-2">
                  <span className="block h-2 flex-1 rounded bg-track" aria-hidden>
                    <span className="block h-2 rounded" style={{ width: `${c.share ? Math.max(2, Math.round(c.share)) : 0}%`, background: c.color }} />
                  </span>
                  <span className="w-12 text-[12px] font-bold tabular-nums">{formatShare(c.share)}</span>
                </span>
                <span role="cell" className="text-[13px] text-text-soft tabular-nums">{formatRate(c.engagementRate)}</span>
                <span role="cell" className="text-[13px] text-text-soft tabular-nums">{formatCount(c.conversions)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </Panel>
  )
}

const DEVICE_ICONS = { mobile: Smartphone, desktop: Monitor, tablet: Tablet }
const DEVICE_COLS = "grid grid-cols-[minmax(0,1fr)_100px_70px] gap-3"

/** Sessions by device category (GA4's breakdown measures sessions, not users). */
export function AnDevices({ rows, loading }) {
  return (
    <Panel title="Devices" note="Sessions by device" testId="an-devices">
      {loading ? <TableSkeleton /> : rows.length === 0 ? (
        <Empty icon={MonitorSmartphone}>No device data yet.</Empty>
      ) : (
        <div role="table" aria-label="Sessions by device">
          <div role="row" className={cn(DEVICE_COLS, HEAD)}><span role="columnheader">Device</span><span role="columnheader">Sessions</span><span role="columnheader">Share</span></div>
          {rows.map((d) => {
            const Icon = DEVICE_ICONS[d.key] || Monitor
            return (
              <div key={d.key} role="row" data-testid="an-device-row" className={cn(DEVICE_COLS, "items-center border-t border-line-row px-[18px] py-[11px]")}>
                <span role="cell" className="flex items-center gap-2.5"><Icon className="size-4" aria-hidden /><strong className="text-[14px]">{d.label}</strong></span>
                <strong role="cell" className="text-[14px] tabular-nums">{formatCount(d.sessions)}</strong>
                <span role="cell" className="text-[13px] tabular-nums">{formatShare(d.share)}</span>
              </div>
            )
          })}
        </div>
      )}
    </Panel>
  )
}

const ACTION_COLS = "grid grid-cols-[minmax(0,1fr)_80px_90px] gap-3"

/** Key actions = the GA4 conversion events the property reports. */
export function AnActions({ rows, loading }) {
  return (
    <Panel title="Key actions" note="Conversion events, selected range" testId="an-actions">
      {loading ? <TableSkeleton /> : rows.length === 0 ? (
        <Empty icon={Activity}>No key actions are being reported. Mark events as key events in Google Analytics to see them here.</Empty>
      ) : (
        <div role="table" aria-label="Key actions">
          <div role="row" className={cn(ACTION_COLS, HEAD)}><span role="columnheader">Action</span><span role="columnheader">Count</span><span role="columnheader">Change</span></div>
          {rows.map((a) => {
            const style = CONVERSION_CATEGORY_STYLE[a.label] || DEFAULT_CONVERSION_STYLE
            const Icon = METRIC_ICONS[style.icon] || Activity
            const t = trendText(a.trend)
            return (
              <div key={a.key} role="row" data-testid="an-action-row" className={cn(ACTION_COLS, "items-center border-t border-line-row px-[18px] py-[11px]")}>
                <span role="cell" className="flex items-center gap-2.5">
                  <span className="flex size-[30px] flex-none items-center justify-center rounded-[9px] bg-track" aria-hidden><Icon className="size-[15px]" /></span>
                  <strong className="text-[13px]">{a.label}</strong>
                </span>
                <strong role="cell" className="text-[15px] tabular-nums">{formatCount(a.count)}</strong>
                <span role="cell" className={cn("text-[12px] font-extrabold", changeTextClass(t.good))}>{t.text}</span>
              </div>
            )
          })}
        </div>
      )}
    </Panel>
  )
}

const PAGE_COLS = "grid grid-cols-[minmax(0,1.4fr)_100px_100px_120px] gap-3"

/** Top landing pages by users, with the engagement band from the reference (60%+ green, 40–59% yellow, under 40% red). */
export function AnLandingPages({ rows, loading }) {
  return (
    <Panel title="Top landing pages" note="Engagement: green 60%+, yellow 40–59%, red under 40%" testId="an-pages">
      {loading ? <TableSkeleton /> : rows.length === 0 ? (
        <Empty icon={FileText}>No page data yet.</Empty>
      ) : (
        <div className="overflow-x-auto">
          <div className="min-w-[640px]" role="table" aria-label="Top landing pages">
            <div role="row" className={cn(PAGE_COLS, HEAD)}>
              <span role="columnheader">Landing page</span><span role="columnheader">Visitors</span><span role="columnheader">Views</span><span role="columnheader">Engaged</span>
            </div>
            {rows.map((p) => {
              const tone = engagementTone(p.engagementRate)
              return (
                <div key={p.key} role="row" data-testid="an-page-row" className={cn(PAGE_COLS, "items-center border-t border-line-row px-[18px] py-[11px] transition-colors hover:bg-zebra motion-reduce:transition-none")}>
                  <span role="cell" className="min-w-0"><strong className="block truncate text-[13px]" title={p.path}>{p.path}</strong></span>
                  <strong role="cell" className="text-[13px] tabular-nums">{formatCount(p.users)}</strong>
                  <span role="cell" className="text-[13px] text-text-soft tabular-nums">{formatCount(p.views)}</span>
                  <span role="cell">
                    {tone ? (
                      <span className={cn("rounded-full px-2 py-[3px] text-[12px] font-extrabold tabular-nums", TONE_CLASSES[tone].pill)}>{formatRate(p.engagementRate)}</span>
                    ) : (
                      <span className="text-[13px] text-text-faint">{MISSING}</span>
                    )}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </Panel>
  )
}
