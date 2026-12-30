"use client"

import { useState, useEffect } from "react"
import { createPortal } from "react-dom"
import { useRouter, useSearchParams, usePathname } from "next/navigation"
import { useQueryClient } from "@tanstack/react-query"
import { IconBrandGoogle } from "@tabler/icons-react"
import { Link2, Loader2, Megaphone, Search, BarChart3, Building2, ChevronDown } from "lucide-react"
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip"
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
} from "@/components/ui/alert-dialog"
import { useProject } from "@/contexts/ProjectContext"
import {
  useGoogleServiceConnections,
  useConnectGoogleService,
  useDisconnectGoogleService,
  invalidateGoogleServiceStatusQueries,
} from "@/hooks/useDashboardQueries"
import WordPressProviderRow from "@/components/settings/profile/WordPressProviderRow"
import WixProviderRow from "@/components/settings/profile/WixProviderRow"

// Same error codes the existing /google-visibility page already translates —
// the OAuth callback (oauth.routes.js) can now land here too (returnTo=
// settings), so the same codes need the same friendly messages here.
const GOOGLE_ERROR_MESSAGES = {
  expired_or_invalid_request: "That connection request expired. Please try connecting again.",
  access_denied: "Access denied for this project.",
  no_refresh_token: "Google did not grant offline access. Please try again and approve all requested permissions.",
  save_failed: "We could not save your Google connection. Please try again.",
  connection_failed: "Google connection failed. Please try again.",
}

// Same local Toast pattern used elsewhere in the Profile module
// (PersonalInformationCard, SecurityCard, DangerZoneCard).
function Toast({ message, type = "success", onClose }) {
  useEffect(() => {
    const id = setTimeout(onClose, 4000)
    return () => clearTimeout(id)
  }, [onClose])
  const bg = type === "success" ? "rgba(0,245,160,0.12)" : "rgba(255,56,96,0.12)"
  const border = type === "success" ? "rgba(0,245,160,0.28)" : "rgba(255,56,96,0.28)"
  const color = type === "success" ? "#00f5a0" : "#ff3860"
  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        position: "fixed", bottom: 28, right: 28, zIndex: 9999,
        background: bg, border: `1px solid ${border}`, color,
        borderRadius: 10, padding: "11px 18px", fontSize: 13, fontWeight: 600,
        display: "flex", alignItems: "center", gap: 8,
        backdropFilter: "blur(8px)", boxShadow: "0 4px 24px rgba(0,0,0,0.3)",
      }}
    >
      <span>{type === "success" ? "✓" : "✕"}</span>
      {message}
    </div>
  )
}

/**
 * Future (comingSoon) providers only — Google is handled separately below
 * (GoogleServicesSection) since it's the one provider with real, live
 * connections to reflect. Add a future non-comingSoon provider by giving it
 * the same treatment Google gets, not by extending this array's shape.
 */
function formatDate(value) {
  if (!value) return null
  return new Date(value).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })
}

const GOOGLE_STATUS_BADGE = {
  connected: { label: "Connected", variant: "success" },
  expired: { label: "Expired", variant: "outline" },
  revoked: { label: "Reconnect Required", variant: "outline" },
  not_connected: { label: "Not Connected", variant: "outline" },
  error: { label: "Connection Error", variant: "critical" },
}

/**
 * The four independently-connectable Google services (Section 3). Each maps
 * to its own GoogleConnection.purpose and its own OAuth scope list on the
 * backend (see oauth.routes.js) - deliberately NOT a single "Google"
 * provider, so a different Google account can be used per service.
 */
const GOOGLE_SERVICES = [
  {
    id: "google_ads",
    name: "Google Ads",
    description: "Manage campaigns, advertising performance and optimization.",
    icon: Megaphone,
  },
  {
    id: "search_console",
    name: "Search Console",
    description: "Monitor search visibility, queries and indexing.",
    icon: Search,
  },
  {
    id: "analytics",
    name: "Analytics",
    description: "Analyze traffic and user behavior.",
    icon: BarChart3,
  },
  {
    id: "business_profile",
    name: "Business Profile",
    description: "Manage business profile data, locations and reviews.",
    icon: Building2,
  },
]

/**
 * One service's row within Google Services. Fully independent lifecycle -
 * Connect/Change Account/Disconnect here only ever touch this one service's
 * GoogleConnection row (purpose-scoped on the backend), never any other
 * service's. `status` is this service's slice of the single
 * useGoogleServiceConnections(activeProjectId) response the parent section
 * fetches once for all four rows (Section 34: no per-row network calls).
 */
function GoogleServiceRow({ service, activeProjectId, status, isLoading }) {
  const Icon = service.icon
  const connectService = useConnectGoogleService(activeProjectId, service.id)
  const disconnectMutation = useDisconnectGoogleService(activeProjectId, service.id)
  const [connecting, setConnecting] = useState(false)
  const [connectError, setConnectError] = useState(null)
  const [confirmDisconnectOpen, setConfirmDisconnectOpen] = useState(false)

  const badge = isLoading ? null : (GOOGLE_STATUS_BADGE[status?.status] || GOOGLE_STATUS_BADGE.not_connected)
  const needsReconnect = status?.status === "expired" || status?.status === "revoked"

  const handleConnect = async () => {
    if (!activeProjectId) return
    setConnectError(null)
    setConnecting(true)
    try {
      await connectService("settings")
      // On success the browser navigates away to Google - nothing left to do.
    } catch (err) {
      setConnectError(err.message || `Failed to start ${service.name} connection.`)
      setConnecting(false)
    }
  }

  const handleDisconnect = async () => {
    try {
      await disconnectMutation.mutateAsync()
      setConfirmDisconnectOpen(false)
    } catch {
      // Inline error already surfaced via disconnectMutation.isError below;
      // dialog stays open so the user can see it and retry.
    }
  }

  return (
    <li className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border/60 bg-muted/40 text-foreground">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="space-y-0.5">
          <h4 className="text-sm font-semibold text-foreground">{service.name}</h4>
          <p className="text-xs text-muted-foreground">{service.description}</p>

          {!isLoading && status?.connected && (
            <dl className="mt-1.5 space-y-0.5 text-xs text-muted-foreground">
              {status.email && <div>{status.email}</div>}
              {status.connectedAt && <div>Connected on {formatDate(status.connectedAt)}</div>}
              <div>Last sync: {status.lastSync ? formatDate(status.lastSync) : "Never"}</div>
            </dl>
          )}

          {!isLoading && !status?.connected && needsReconnect && status?.email && (
            <p className="mt-1.5 text-xs text-muted-foreground">
              Previously connected as {status.email}. Reconnect to resume syncing.
            </p>
          )}

          {connectError && <p className="mt-1.5 text-xs text-destructive" role="alert">{connectError}</p>}
        </div>
      </div>

      <div className="flex items-center gap-2 pl-13 sm:pl-0">
        {isLoading ? (
          <Badge variant="secondary">Loading...</Badge>
        ) : (
          <Badge variant={badge.variant} className={badge.variant === "outline" ? "text-muted-foreground" : undefined}>
            {badge.label}
          </Badge>
        )}

        {!isLoading && status?.connected && (
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleConnect}
              disabled={connecting || !activeProjectId}
              className="gap-1.5"
            >
              {connecting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {connecting ? "Redirecting..." : "Change Account"}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setConfirmDisconnectOpen(true)}
              disabled={disconnectMutation.isPending}
            >
              {disconnectMutation.isPending ? "Disconnecting..." : "Disconnect"}
            </Button>
          </>
        )}

        {!isLoading && !status?.connected && (
          <Tooltip>
            <TooltipTrigger asChild>
              <span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleConnect}
                  disabled={connecting || !activeProjectId}
                  className="gap-1.5"
                >
                  {connecting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {connecting ? "Redirecting..." : needsReconnect ? "Reconnect" : "Connect Google Account"}
                </Button>
              </span>
            </TooltipTrigger>
            {!activeProjectId && (
              <TooltipContent>Select or create a project first.</TooltipContent>
            )}
          </Tooltip>
        )}
      </div>

      <AlertDialog open={confirmDisconnectOpen} onOpenChange={setConfirmDisconnectOpen}>
        <AlertDialogContent className="gap-0 overflow-hidden p-0 sm:max-w-110">
          <div className="px-7 pt-7 pb-6 space-y-3">
            <AlertDialogHeader className="space-y-3 text-left sm:text-left">
              <AlertDialogTitle className="text-xl font-bold text-foreground">
                Disconnect {service.name}?
              </AlertDialogTitle>
              <AlertDialogDescription className="text-sm leading-relaxed text-foreground">
                Odito will stop accessing {service.name} data from this Google account. Your other
                Google service connections for this project will remain unchanged. You can
                reconnect at any time.
              </AlertDialogDescription>
            </AlertDialogHeader>
            {disconnectMutation.isError && (
              <p className="text-sm text-destructive" role="alert">
                {disconnectMutation.error?.message || "Failed to disconnect. Please try again."}
              </p>
            )}
          </div>

          <div className="border-t border-border" />

          <div className="flex items-center justify-end gap-3 px-7 py-4">
            <button
              type="button"
              onClick={() => setConfirmDisconnectOpen(false)}
              disabled={disconnectMutation.isPending}
              className="rounded-lg border border-border bg-background px-5 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleDisconnect}
              disabled={disconnectMutation.isPending}
              className="rounded-lg bg-destructive px-5 py-2 text-sm font-semibold text-white transition-all hover:opacity-90 active:scale-[0.98] disabled:opacity-50"
            >
              {disconnectMutation.isPending ? "Disconnecting..." : `Disconnect ${service.name}`}
            </button>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </li>
  )
}

/**
 * Google Services - Section 5/16: a separate, independently-manageable
 * Google account per service, scoped to whichever project is currently
 * active (same activeProjectId pattern WordPressProviderRow below already
 * uses). One network call (useGoogleServiceConnections) backs all four
 * rows - Settings never calls a live Google API just to render a status
 * badge (Section 34).
 */
function GoogleServicesSection() {
  const { activeProjectId } = useProject()
  const { data: connectionsResponse, isLoading } = useGoogleServiceConnections(activeProjectId)
  const connections = connectionsResponse?.data || {}
  const [expanded, setExpanded] = useState(false)

  return (
    <li className="flex flex-col gap-1 py-4 first:pt-0 last:pb-0">
      <button
        type="button"
        className="flex w-full items-start justify-between gap-3 text-left"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
      >
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border/60 bg-muted/40 text-foreground">
            <IconBrandGoogle className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h4 className="text-sm font-semibold text-foreground">Google Services</h4>
            <p className="text-xs text-muted-foreground">
              Connect a separate Google account for each Odito service.
            </p>
          </div>
        </div>
        <ChevronDown
          className={`mt-2 h-4 w-4 shrink-0 text-muted-foreground transition-transform ${expanded ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>

      {expanded && (
        !activeProjectId ? (
          <p className="mt-3 pl-13 text-xs text-muted-foreground">Select or create a project first.</p>
        ) : (
          <ul className="mt-2 divide-y divide-border/60 pl-13 sm:pl-13">
            {GOOGLE_SERVICES.map((service) => (
              <GoogleServiceRow
                key={service.id}
                service={service}
                activeProjectId={activeProjectId}
                status={connections[service.id]}
                isLoading={isLoading}
              />
            ))}
          </ul>
        )
      )}
    </li>
  )
}

/**
 * Connected Accounts. Google Services reflects four fully independent
 * GoogleConnection rows, one per service (live status, Connect/Change
 * Account/Disconnect per service — reusing the existing OAuth start/
 * callback flow and token-revocation service, never a second OAuth
 * implementation). Microsoft/LinkedIn remain static placeholders until real
 * linking exists for them.
 */
export default function ConnectedAccountsCard() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const queryClient = useQueryClient()
  const [toast, setToast] = useState(null)

  // Reads the redirect-back query params the OAuth callback attaches
  // (?google_connected=1 or ?google_error=<code>, plus ?projectId= when a
  // project-scoped flow redirected here) when it lands here (returnTo=
  // settings) instead of on /google-visibility — same pattern that page
  // already uses, just landing on a different route now.
  //
  // Invalidating only googleServices.connections here (as this used to)
  // fixes THIS card's own Google Services row, but every dedicated
  // service page (search-console/analytics/business-profile/google-ads)
  // keeps its own separate, persisted, 5-minute-stale-tolerant status
  // query — none of them are mounted right now to pick this up, so their
  // pre-connection "not connected" cache entry would otherwise keep being
  // served as "fresh" the next time the user opens one of those pages.
  // invalidateGoogleServiceStatusQueries covers all four (see its own doc
  // comment in useDashboardQueries.js) so connecting from here propagates
  // everywhere immediately, exactly like connecting from the Google
  // Visibility overview page already does for the queries it mounts.
  useEffect(() => {
    const connected = searchParams.get("google_connected")
    const error = searchParams.get("google_error")
    const projectId = searchParams.get("projectId")

    if (connected) {
      setToast({ message: "Google account connected successfully.", type: "success" })
      if (projectId) {
        invalidateGoogleServiceStatusQueries(queryClient, projectId)
      }
    } else if (error) {
      setToast({ message: GOOGLE_ERROR_MESSAGES[error] || "Failed to connect Google account.", type: "error" })
    }

    if (connected || error) {
      const params = new URLSearchParams(searchParams.toString())
      params.delete("google_connected")
      params.delete("google_error")
      params.delete("projectId")
      const query = params.toString()
      router.replace(query ? `${pathname}?${query}` : pathname)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Link2 className="h-4 w-4 text-muted-foreground" />
          Connected Accounts
        </CardTitle>
        <CardDescription>
          Manage the external accounts connected to your Odito account.
        </CardDescription>
      </CardHeader>

      <CardContent>
        <ul className="divide-y divide-border/60">
          <GoogleServicesSection />
          <WordPressProviderRow />
          <WixProviderRow />
        </ul>
      </CardContent>

      {toast && typeof document !== "undefined" && createPortal(
        <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />,
        document.body
      )}
    </Card>
  )
}
