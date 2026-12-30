"use client"

import { CircleCheck, AlertTriangle, Loader2 } from 'lucide-react'
import { DateTime } from 'luxon'
import { Skeleton } from '@/components/ui/skeleton'
import { normalizeImageUrl } from '@/lib/security/sanitize'
import { ACCOUNT_STATE, accountStatusLabel } from '@/lib/socialMedia/accountViewModel'

/** "3 minutes ago" / "Never verified" for a backend ISO timestamp. */
export function formatVerified(iso) {
  if (!iso) return 'Not verified yet'
  const dt = DateTime.fromISO(String(iso))
  if (!dt.isValid) return 'Not verified yet'
  return `Verified ${dt.toRelative() || dt.toLocaleString(DateTime.DATETIME_MED)}`
}

/** Status pill used in both account cards' headers. Colors follow the backend state, not a prop. */
export function AccountStatusBadge({ vm }) {
  const label = accountStatusLabel(vm)
  const tone = vm.state === ACCOUNT_STATE.CONNECTED && !vm.needsPermission
    ? 'border-good-border bg-good-surface text-good-ink'
    : vm.state === ACCOUNT_STATE.EXPIRED || (vm.state === ACCOUNT_STATE.CONNECTED && vm.needsPermission)
      ? 'border-fair-border bg-fair-surface text-fair-ink'
      : vm.state === ACCOUNT_STATE.ERROR
        ? 'border-poor-border bg-poor-surface text-poor-ink'
        : 'border-line bg-card text-text-faint'
  return (
    <span data-testid={`${vm.platform}-status-badge`} className={`flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold ${tone}`}>
      {vm.state === ACCOUNT_STATE.CONNECTED && !vm.needsPermission && <CircleCheck className="h-3.5 w-3.5" />}
      {(vm.state === ACCOUNT_STATE.EXPIRED || (vm.state === ACCOUNT_STATE.CONNECTED && vm.needsPermission)) && <AlertTriangle className="h-3.5 w-3.5" />}
      {vm.state === ACCOUNT_STATE.LOADING && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
      {label}
    </span>
  )
}

/** Profile image from the backend (a Meta CDN URL) with an initial fallback — never a made-up image. */
export function AccountAvatar({ vm, fallbackClass }) {
  const src = normalizeImageUrl(vm.picture)
  const initial = (vm.name || vm.username || '?').trim().charAt(0).toUpperCase()
  return (
    <span className={`flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full text-sm font-bold text-white ${fallbackClass}`}>
      {src ? <img src={src} alt="" width={44} height={44} loading="lazy" decoding="async" className="h-full w-full object-cover" referrerPolicy="no-referrer" /> : initial}
    </span>
  )
}

/** Placeholder body shown while the status request is in flight (same height as a connected body). */
export function AccountBodySkeleton() {
  return (
    <div className="mt-4 flex items-center gap-3 rounded-tile border border-line bg-card p-3.5" aria-busy="true" aria-label="Loading account">
      <Skeleton className="h-11 w-11 shrink-0 rounded-full bg-track" />
      <div className="min-w-0 flex-1 space-y-2">
        <Skeleton className="h-3.5 w-2/5 bg-track" />
        <Skeleton className="h-3 w-3/5 bg-track" />
      </div>
    </div>
  )
}

/** Inline error body with a retry action, used when the status request itself failed. */
export function AccountErrorBody({ onRetry, retrying }) {
  return (
    <div role="alert" className="mt-4 flex flex-col items-start gap-2 rounded-tile border border-poor-border bg-poor-surface p-3.5">
      <p className="text-sm font-semibold text-poor-ink">Couldn&apos;t load this connection</p>
      <p className="text-xs text-poor-ink">The connection status could not be loaded from Odito. Nothing was changed.</p>
      <button
        type="button"
        onClick={onRetry}
        disabled={retrying}
        className="rounded-control border border-poor-border bg-card px-3 py-1.5 text-xs font-semibold text-poor-ink transition-colors hover:bg-poor-surface disabled:cursor-not-allowed disabled:opacity-70"
      >
        {retrying ? 'Retrying…' : 'Try again'}
      </button>
    </div>
  )
}

/** Amber "reconnect required" panel shown for an EXPIRED connection. */
export function ReconnectPanel({ platformLabel, onReconnect, reconnecting, children }) {
  return (
    <div className="mt-3 flex flex-col gap-3 rounded-tile border border-fair-border bg-fair-surface p-3.5" data-testid="reconnect-panel">
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-fair-ink" />
        <div className="min-w-0">
          <p className="text-sm font-semibold text-fair-ink">Reconnect {platformLabel}</p>
          <p className="mt-0.5 text-xs text-fair-ink/90">
            {children || 'This connection has expired or was revoked in Meta. Posts cannot be published until you reconnect.'}
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={onReconnect}
        disabled={reconnecting}
        className="inline-flex w-fit items-center gap-2 rounded-control bg-fair px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-ink disabled:cursor-not-allowed disabled:opacity-70"
      >
        {reconnecting && <Loader2 className="h-4 w-4 animate-spin" />}
        {reconnecting ? 'Redirecting…' : `Reconnect ${platformLabel}`}
      </button>
    </div>
  )
}
