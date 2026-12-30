"use client"

import { useState, useEffect, useRef } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { IconBrandWordpress } from "@tabler/icons-react"
import { AlertTriangle, Check, CheckCircle2, ChevronDown, Copy, Download, Inbox, Info, Loader2, Wand2 } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription } from "@/components/ui/alert-dialog"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog"
import { useProject } from "@/contexts/ProjectContext"
import {
  useWordPressStatus,
  useConnectWordPress,
  useVerifyWordPressConnection,
  useDisconnectWordPress,
  useDisconnectWordPressPlugin,
  useRotateWordPressPluginKey,
  useWordPressPluginStatus,
  useGenerateWordPressPairingToken,
  useWordPressForms,
  useWordPressCapabilities,
} from "@/hooks/useDashboardQueries"
import { queryKeys } from "@/lib/query/keys"
import { wordPressConnectionView } from "@/lib/wordpress/connectionView"
import apiService from "@/lib/apiService"

// Human-readable labels for the capability object's field keys — mirrors
// odito_backend's seoProviderAdapter.js capability shape exactly
// (title/metaDescription/canonical/robots/openGraph/schema/slug/altText).
const SEO_FIELD_LABELS = {
  title: "Title",
  metaDescription: "Meta description",
  canonical: "Canonical URL",
  robots: "Robots meta",
  openGraph: "Open Graph",
  schema: "Schema markup",
  slug: "Slug",
  altText: "Image alt text",
}

const SEO_PROVIDER_LABELS = {
  none: "WordPress Core",
  aioseo: "AIOSEO",
  seopress: "SEOPress",
  rank_math: "Rank Math",
  yoast: "Yoast SEO",
}

/**
 * Connect-form modal for WordPress Application Passwords. NOT an OAuth
 * redirect (WordPress core has no OAuth flow of its own) — the user enters
 * their site URL, WordPress username, and Application Password directly,
 * and the backend verifies them against the live WordPress REST API before
 * anything is stored (see wordPressService.connectWordPress).
 */
function ConnectWordPressDialog({ open, onOpenChange, projectId, onConnected }) {
  const [siteUrl, setSiteUrl] = useState("")
  const [username, setUsername] = useState("")
  const [applicationPassword, setApplicationPassword] = useState("")
  const connectMutation = useConnectWordPress(projectId)

  useEffect(() => {
    if (open) {
      setSiteUrl("")
      setUsername("")
      setApplicationPassword("")
      connectMutation.reset()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const handleSubmit = async (e) => {
    e.preventDefault()
    try {
      await connectMutation.mutateAsync({ siteUrl: siteUrl.trim(), username: username.trim(), applicationPassword: applicationPassword.trim() })
      onConnected?.()
      onOpenChange(false)
    } catch {
      // Inline error surfaced via connectMutation.isError below; dialog stays open.
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-110">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Connect with an Application Password</DialogTitle>
            <DialogDescription>
              The older way to connect, for sites that cannot use the Odito plugin. The password is stored encrypted and
              never shown again.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-1.5">
              <Label htmlFor="wp-site-url">Website URL</Label>
              <Input
                id="wp-site-url"
                type="url"
                placeholder="https://www.yourwebsite.com"
                value={siteUrl}
                onChange={(e) => setSiteUrl(e.target.value)}
                required
                autoComplete="url"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="wp-username">WordPress Username</Label>
              <Input
                id="wp-username"
                type="text"
                placeholder="admin"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                autoComplete="username"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="wp-app-password">Application Password</Label>
              <Input
                id="wp-app-password"
                type="password"
                placeholder="xxxx xxxx xxxx xxxx xxxx xxxx"
                value={applicationPassword}
                onChange={(e) => setApplicationPassword(e.target.value)}
                required
                autoComplete="off"
              />
              <p className="text-xs text-muted-foreground">
                This is not your normal WordPress login password. Generate one under your WordPress
                profile → Application Passwords.
              </p>
            </div>

            {connectMutation.isError && (
              <p className="text-sm text-destructive" role="alert">
                {connectMutation.error?.message || "Failed to connect to WordPress. Please try again."}
              </p>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={connectMutation.isPending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={connectMutation.isPending} className="gap-1.5">
              {connectMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {connectMutation.isPending ? "Connecting..." : "Connect"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function formatDateTime(value) {
  if (!value) return null
  return new Date(value).toLocaleString(undefined, { year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
}

/** Downloads the Odito plugin; shared by every "Download" button in this file. */
function DownloadPluginButton({ label = "Download the Odito plugin" }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const download = async () => {
    setBusy(true); setError(null)
    try { await apiService.downloadWordPressPlugin() } catch (err) { setError(err.message || "The plugin could not be downloaded. Try again.") } finally { setBusy(false) }
  }
  return (
    <span className="flex flex-col items-start gap-1.5">
      <Button type="button" variant="outline" size="sm" onClick={download} disabled={busy} className="gap-1.5">
        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Download className="h-3.5 w-3.5" aria-hidden="true" />}
        {label}
      </Button>
      {error && <span className="text-xs text-destructive" role="alert">{error}</span>}
    </span>
  )
}

/**
 * Connects the site through the Odito plugin: download, pairing token, paste. WordPress has no safe way to install a
 * plugin for a user from outside, so the upload is done by hand. While the token is waiting, the row polls the plugin
 * status, so this dialog turns to "connected" by itself.
 */
function PluginPairingDialog({ open, onOpenChange, projectId, connected, onWaiting }) {
  const [copied, setCopied] = useState(false)
  const generateMutation = useGenerateWordPressPairingToken(projectId)
  const token = generateMutation.data?.data?.token
  const expiresAt = generateMutation.data?.data?.expiresAt

  useEffect(() => {
    if (open) {
      setCopied(false)
      generateMutation.reset()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const waiting = open && !!token && !connected
  useEffect(() => { onWaiting(waiting) }, [waiting, onWaiting])

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(token)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Clipboard can be unavailable (insecure context); the token can still be selected by hand.
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-125">
        <DialogHeader>
          <DialogTitle>Connect WordPress</DialogTitle>
          <DialogDescription>
            Install the Odito plugin and paste a token. This lets Odito show your issues in WordPress and apply the SEO
            changes you approve, in WordPress or in Odito. No WordPress password is needed.
          </DialogDescription>
        </DialogHeader>

        {connected ? (
          <div className="flex items-start gap-2 rounded-lg bg-good-surface p-3 text-sm text-good-ink" role="status">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Your WordPress site is connected.</span>
          </div>
        ) : (
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <p className="text-sm font-medium text-foreground">1. Install the plugin</p>
              <DownloadPluginButton />
              <p className="text-xs text-muted-foreground">
                In WordPress, open Plugins → Add New → Upload Plugin, choose the downloaded file, then activate it.
              </p>
            </div>

            <div className="space-y-2 border-t border-border pt-4">
              <p className="text-sm font-medium text-foreground">2. Create a pairing token</p>
              {!token ? (
                <Button type="button" variant="outline" size="sm" onClick={() => generateMutation.mutate()} disabled={generateMutation.isPending}>
                  {generateMutation.isPending ? "Creating..." : "Create pairing token"}
                </Button>
              ) : (
                <>
                  <div className="flex items-center gap-2">
                    <Input readOnly aria-label="Pairing token" value={token} className="font-mono text-xs" onFocus={(e) => e.target.select()} />
                    <Button type="button" variant="outline" size="sm" onClick={handleCopy} className="shrink-0 gap-1.5">
                      {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
                      {copied ? "Copied" : "Copy"}
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Works once and expires {expiresAt ? `at ${formatDateTime(expiresAt)}` : "in 15 minutes"}.
                  </p>
                </>
              )}
              {generateMutation.isError && (
                <p className="text-xs text-destructive" role="alert">
                  {generateMutation.error?.message || "The pairing token could not be created. Try again."}
                </p>
              )}
            </div>

            <div className="space-y-2 border-t border-border pt-4">
              <p className="text-sm font-medium text-foreground">3. Paste it in WordPress</p>
              <p className="text-xs text-muted-foreground">
                Sign in to WordPress as an administrator, open Settings → Odito, paste the token and connect.
              </p>
              {waiting && (
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground" role="status">
                  <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                  Waiting for your site to connect...
                </p>
              )}
            </div>
          </div>
        )}

        <DialogFooter>
          <Button type="button" variant={connected ? "default" : "outline"} onClick={() => onOpenChange(false)}>
            {connected ? "Done" : "Close"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function ConfirmDialog({ open, onOpenChange, title, children, confirmLabel, pendingLabel, mutation, onConfirm }) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="gap-0 overflow-hidden p-0 sm:max-w-110">
        <div className="space-y-3 px-7 pt-7 pb-6">
          <AlertDialogHeader className="space-y-3 text-left sm:text-left">
            <AlertDialogTitle className="text-xl font-bold text-foreground">{title}</AlertDialogTitle>
            <AlertDialogDescription className="text-sm leading-relaxed text-foreground">{children}</AlertDialogDescription>
          </AlertDialogHeader>
          {mutation.isError && (
            <p className="text-sm text-destructive" role="alert">{mutation.error?.message || "That did not work. Try again."}</p>
          )}
        </div>
        <div className="flex items-center justify-end gap-3 border-t border-border px-7 py-4">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={mutation.isPending}>Cancel</Button>
          <Button type="button" variant="destructive" onClick={onConfirm} disabled={mutation.isPending}>
            {mutation.isPending ? pendingLabel : confirmLabel}
          </Button>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  )
}

const NOTICE_TONE = {
  critical: "border-poor/30 bg-poor-surface text-poor-ink",
  warning: "border-fair/40 bg-fair-surface text-fair-ink",
  info: "border-border bg-muted/40 text-foreground",
}

/** What stands in the way (or could be better), with the steps that solve it. */
function ConnectionNotice({ notice, onPair, onCheck, checking }) {
  if (!notice) return null
  const Icon = notice.tone === "info" ? Info : AlertTriangle
  const problem = notice.tone !== "info"
  return (
    <div className={`mt-3 rounded-lg border p-3.5 ${NOTICE_TONE[notice.tone]}`} role={problem ? "alert" : "note"} data-testid="wordpress-notice">
      <div className="flex items-start gap-2">
        <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <div className="min-w-0 space-y-2">
          <p className="text-sm font-semibold">{notice.title}</p>
          <p className="text-[13px] leading-relaxed text-foreground">{notice.message}</p>
          {notice.steps.length > 0 && (
            <ol className="list-decimal space-y-1 pl-4 text-[13px] leading-relaxed text-foreground">
              {notice.steps.map((step) => <li key={step} className="wrap-anywhere">{step}</li>)}
            </ol>
          )}
          <div className="flex flex-wrap items-start gap-2">
            {notice.action === "download" && <DownloadPluginButton />}
            {notice.action === "pair" && <Button type="button" variant="outline" size="sm" onClick={onPair}>Connect the plugin</Button>}
            {onCheck && (
              <Button type="button" variant="outline" size="sm" onClick={onCheck} disabled={checking}>{checking ? "Checking..." : "Check again"}</Button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function Feature({ icon: Icon, title, description, badge, children }) {
  return (
    <li className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex min-w-0 items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border/60 bg-muted/40 text-foreground">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="min-w-0 space-y-0.5">
          <h4 className="text-sm font-semibold text-foreground">{title}</h4>
          <p className="text-xs text-muted-foreground">{description}</p>
          <div className="mt-1.5 space-y-1.5 text-xs text-muted-foreground">{children}</div>
        </div>
      </div>
      <div className="flex items-center gap-2 pl-13 sm:pl-0"><Badge variant={badge.variant}>{badge.label}</Badge></div>
    </li>
  )
}

/** Which SEO fixes this site accepts, from the live capabilities check. */
function SeoFixes({ usable, loading, capabilities }) {
  const fields = Object.entries(capabilities?.capabilities || {}).filter(([, c]) => c.write).map(([field]) => SEO_FIELD_LABELS[field] || field)
  const active = !!capabilities?.bridgeActive
  const outdated = active && (capabilities.bridgeVersionSupported === false || capabilities.bridgeUpdateAvailable)

  let badge = { label: "Not available", variant: "outline" }
  if (usable && loading) badge = { label: "Checking...", variant: "secondary" }
  else if (usable && capabilities?.ambiguous) badge = { label: "Multiple SEO plugins", variant: "warning" }
  else if (usable && outdated) badge = { label: "Update available", variant: "warning" }
  else if (usable && active) badge = { label: "Active", variant: "success" }

  return (
    <Feature icon={Wand2} title="SEO fixes" description="Odito applies the changes you approve to your site." badge={badge}>
      {!usable && <p>Available once Odito can reach your site.</p>}
      {usable && !loading && capabilities?.ambiguous && (
        <p>
          Your site has more than one SEO plugin: {(capabilities.providers || []).map((p) => SEO_PROVIDER_LABELS[p] || p).join(", ")}.
          Keep one active so Odito knows where to write.
        </p>
      )}
      {usable && !loading && !capabilities?.ambiguous && !active && (
        <>
          <p>Install and activate the Odito plugin on your site to apply fixes.</p>
          <DownloadPluginButton />
        </>
      )}
      {usable && !loading && !capabilities?.ambiguous && active && capabilities.bridgeVersionSupported !== false && (
        <>
          <p>SEO plugin: <span className="font-medium text-foreground">{capabilities.providerLabel || "WordPress Core"}</span></p>
          <p>{fields.length > 0 ? `Can apply: ${fields.join(", ")}` : "This SEO plugin's fields cannot be changed from Odito yet."}</p>
        </>
      )}
      {usable && !loading && outdated && (
        <div className="space-y-1.5" data-testid="wordpress-plugin-update">
          <p>
            A newer Odito plugin is available. Upload it in WordPress under Plugins → Add New → Upload Plugin and replace the
            current version. If you still have the separate Odito SEO Bridge plugin, deactivate it afterwards.
          </p>
          <DownloadPluginButton />
        </div>
      )}
    </Feature>
  )
}

function LeadCapture({ plugin, projectId }) {
  const [formsOpen, setFormsOpen] = useState(false)
  const connected = !!plugin?.connected
  const { data: formsResponse } = useWordPressForms(projectId, { enabled: connected && formsOpen })
  const forms = formsResponse?.data || []
  const count = plugin?.formsDetected || 0
  return (
    <Feature icon={Inbox} title="Lead capture" description="Collects leads from the forms on your site." badge={connected ? { label: "Active", variant: "success" } : { label: "Needs the plugin", variant: "outline" }}>
      {!connected && <p>Connect the Odito plugin to detect Contact Form 7, Divi and other forms.</p>}
      {connected && (
        <>
          <p>{count} form{count === 1 ? "" : "s"} detected</p>
          <p>Last sync: {formatDateTime(plugin.lastFormSyncAt) || "Never"}</p>
          {count > 0 && (
            <button type="button" className="text-primary underline-offset-2 hover:underline" aria-expanded={formsOpen} onClick={() => setFormsOpen((v) => !v)}>
              {formsOpen ? "Hide detected forms" : "Show detected forms"}
            </button>
          )}
          {formsOpen && (
            <ul className="space-y-1.5 border-t border-border/60 pt-1.5">
              {forms.map((form) => (
                <li key={form._id}>
                  <div className="font-medium text-foreground">{form.name || "Untitled form"} <span className="text-muted-foreground">({form.provider.replace(/_/g, " ")})</span></div>
                  <div>{form.fields?.length || 0} field{form.fields?.length === 1 ? "" : "s"}: {(form.fields || []).map((f) => f.name).join(", ") || "none"}</div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Feature>
  )
}

/** "Advanced / legacy": the Application Password, and a new security key for the plugin. */
function AdvancedSection({ projectId, status, plugin }) {
  const [open, setOpen] = useState(false)
  const [connectOpen, setConnectOpen] = useState(false)
  const [removeOpen, setRemoveOpen] = useState(false)
  const verifyMutation = useVerifyWordPressConnection(projectId)
  const removeMutation = useDisconnectWordPress(projectId)
  const rotateMutation = useRotateWordPressPluginKey(projectId)

  const saved = status?.applicationPassword?.saved
    ? status.applicationPassword
    : null
  const failed = saved?.status === "verification_failed"

  const remove = async () => {
    try { await removeMutation.mutateAsync(); setRemoveOpen(false) } catch { /* shown in the dialog */ }
  }

  return (
    <div className="mt-3">
      <button
        type="button"
        className="inline-flex items-center gap-1 rounded text-xs font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        Advanced / legacy
        <ChevronDown className={`h-3.5 w-3.5 transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>

      {open && (
        <div className="mt-3 space-y-4 rounded-lg border border-border/60 p-3.5" data-testid="wordpress-advanced">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h5 className="text-sm font-semibold text-foreground">Application Password</h5>
              <Badge variant={failed ? "critical" : saved ? "success" : "outline"}>{failed ? "Not working" : saved ? "Saved" : "Not used"}</Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              The older way to connect. {plugin?.connected ? "Odito uses it only when the plugin connection cannot be used." : "We recommend the Odito plugin instead."}
            </p>
            {saved && <p className="text-xs text-muted-foreground wrap-anywhere">{saved.siteUrl}</p>}
            <div className="flex flex-wrap gap-2">
              {!saved && (
                <Button type="button" variant="outline" size="sm" onClick={() => setConnectOpen(true)} disabled={!projectId}>Use an Application Password</Button>
              )}
              {saved && (
                <>
                  <Button type="button" variant="outline" size="sm" onClick={() => verifyMutation.mutate()} disabled={verifyMutation.isPending}>{verifyMutation.isPending ? "Checking..." : "Check password"}</Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => setRemoveOpen(true)}>Remove password</Button>
                </>
              )}
            </div>
            {verifyMutation.isError && <p className="text-xs text-destructive" role="alert">{verifyMutation.error?.message || "The password could not be checked. Try again."}</p>}
            {verifyMutation.isSuccess && <p className="text-xs text-good-ink" role="status">The password works.</p>}
          </div>

          {plugin?.fixes?.allowed && (
            <div className="space-y-2 border-t border-border/60 pt-4">
              <h5 className="text-sm font-semibold text-foreground">Security key</h5>
              <p className="text-xs text-muted-foreground">
                Odito signs every request to your site with a private key. Replace it if someone else may have seen it.
              </p>
              <Button type="button" variant="outline" size="sm" onClick={() => rotateMutation.mutate()} disabled={rotateMutation.isPending || rotateMutation.isSuccess}>
                {rotateMutation.isPending ? "Requesting..." : "Replace the key"}
              </Button>
              {rotateMutation.isSuccess && <p className="text-xs text-good-ink" role="status">Your site gets a new key the next time the plugin checks in. The current key works until then.</p>}
              {rotateMutation.isError && <p className="text-xs text-destructive" role="alert">{rotateMutation.error?.message || "The key could not be replaced. Try again."}</p>}
            </div>
          )}
        </div>
      )}

      <ConnectWordPressDialog open={connectOpen} onOpenChange={setConnectOpen} projectId={projectId} />
      <ConfirmDialog
        open={removeOpen} onOpenChange={setRemoveOpen} mutation={removeMutation} onConfirm={remove}
        title="Remove the Application Password?" confirmLabel="Remove password" pendingLabel="Removing..."
      >
        Odito deletes its saved copy.{" "}
        {plugin?.connected ? "The Odito plugin stays connected." : "Odito can then no longer apply fixes to this site until you connect the plugin."}{" "}
        You can also revoke the password in your WordPress profile.
      </ConfirmDialog>
    </div>
  )
}

/**
 * WordPress in Connected accounts, for the active project. The Odito plugin is the connection; the Application Password
 * lives under "Advanced / legacy" and stays available for sites that already use it.
 */
export default function WordPressProviderRow() {
  const queryClient = useQueryClient()
  const { activeProjectId } = useProject()
  const [pairingOpen, setPairingOpen] = useState(false)
  const [waiting, setWaiting] = useState(false)
  const [disconnectOpen, setDisconnectOpen] = useState(false)
  const [detailsOpen, setDetailsOpen] = useState(false)

  const statusQuery = useWordPressStatus(activeProjectId, { fresh: true })
  const pluginQuery = useWordPressPluginStatus(activeProjectId, { fresh: true, pollMs: waiting ? 5000 : false })
  const checkMutation = useVerifyWordPressConnection(activeProjectId)
  const disconnectMutation = useDisconnectWordPressPlugin(activeProjectId)

  const status = statusQuery.data?.data
  const plugin = pluginQuery.data?.data
  const loading = statusQuery.isLoading || pluginQuery.isLoading
  const failed = !loading && (statusQuery.isError || pluginQuery.isError) && !(status && plugin)
  const view = wordPressConnectionView(status, plugin)
  const pluginConnected = !!plugin?.connected
  // While the site refuses Odito a live capabilities check would only fail slowly.
  const usable = !!status?.connected && view.state !== "problem"
  const capabilitiesQuery = useWordPressCapabilities(activeProjectId, { enabled: usable && detailsOpen })

  // Paired, or allowed in WordPress, while this page is open: everything else about the site has to be read again.
  const signature = plugin ? `${activeProjectId}|${pluginConnected}|${!!plugin.fixes?.allowed}` : null
  const previous = useRef(null)
  useEffect(() => {
    if (!signature) return
    if (previous.current && previous.current !== signature && previous.current.split("|")[0] === signature.split("|")[0]) {
      queryClient.invalidateQueries({ queryKey: queryKeys.wordpress.status(activeProjectId) })
      queryClient.invalidateQueries({ queryKey: queryKeys.wordpress.capabilities(activeProjectId) })
    }
    previous.current = signature
  }, [signature, activeProjectId, queryClient])

  const check = () => checkMutation.mutate("plugin")
  const disconnect = async () => {
    try { await disconnectMutation.mutateAsync(); checkMutation.reset(); setDisconnectOpen(false) } catch { /* shown in the dialog */ }
  }
  const canCheck = pluginConnected && !!plugin.fixes?.allowed && plugin.fixes?.available !== false
  // A refused check is already explained by the notice; say it here only when there is no notice for it.
  const checkError = checkMutation.isError && !view.notice

  return (
    <li className="flex flex-col py-4 first:pt-0 last:pb-0">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border/60 bg-muted/40 text-foreground">
            <IconBrandWordpress className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 space-y-0.5">
            <h4 className="text-sm font-semibold text-foreground">WordPress</h4>
            <p className="text-xs text-muted-foreground">Connect your site with the Odito plugin to see issues in WordPress and apply fixes you approve.</p>
            {!loading && (status?.connected || pluginConnected) && (
              <div className="mt-1.5 space-y-0.5 text-xs text-muted-foreground">
                <p className="wrap-anywhere">{status?.siteName || plugin?.siteUrl || status?.siteUrl}</p>
                {pluginConnected
                  ? <p>Odito plugin{plugin.pluginVersion ? ` ${plugin.pluginVersion}` : ""} · last seen {formatDateTime(plugin.lastSeenAt) || "never"}</p>
                  : <p>Application Password · last checked {formatDateTime(status?.lastVerifiedAt) || "never"}</p>}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pl-13 sm:flex-nowrap sm:pl-0">
          {loading
            ? <Badge variant="secondary">Loading...</Badge>
            : !failed && <Badge variant={view.badge.variant} className={view.badge.variant === "outline" ? "text-muted-foreground" : undefined}>{view.badge.label}</Badge>}
          {!loading && !failed && view.state === "none" && (
            <Button type="button" size="sm" onClick={() => setPairingOpen(true)} disabled={!activeProjectId}>Connect WordPress</Button>
          )}
          {!loading && view.state === "connected" && (
            <Button type="button" variant="outline" size="sm" onClick={check} disabled={checkMutation.isPending}>{checkMutation.isPending ? "Checking..." : "Check connection"}</Button>
          )}
          {!loading && pluginConnected && (
            <Button type="button" variant="outline" size="sm" onClick={() => setDisconnectOpen(true)}>Disconnect</Button>
          )}
          {!loading && !failed && view.state !== "none" && (
            <button
              type="button"
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
              onClick={() => setDetailsOpen((v) => !v)}
              aria-expanded={detailsOpen}
              aria-label={detailsOpen ? "Hide WordPress details" : "Show WordPress details"}
            >
              <ChevronDown className={`h-4 w-4 transition-transform motion-reduce:transition-none ${detailsOpen ? "rotate-180" : ""}`} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <div className="sm:pl-13">
        {!activeProjectId && <p className="mt-2 text-xs text-muted-foreground">Select or create a project first.</p>}
        {failed && (
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-destructive" role="alert">
            The WordPress connection could not be loaded.
            <Button type="button" variant="outline" size="sm" onClick={() => { statusQuery.refetch(); pluginQuery.refetch() }}>Try again</Button>
          </div>
        )}
        {!loading && !failed && (
          <ConnectionNotice notice={view.notice} onPair={() => setPairingOpen(true)} onCheck={canCheck && view.notice ? check : null} checking={checkMutation.isPending} />
        )}
        {checkMutation.isSuccess && view.state === "connected" && <p className="mt-2 text-xs text-good-ink" role="status">The connection works.</p>}
        {checkError && <p className="mt-2 text-xs text-destructive" role="alert">{checkMutation.error?.message || "The connection could not be checked. Try again."}</p>}

        {detailsOpen && view.state !== "none" && (
          <ul className="mt-4 divide-y divide-border/60">
            <SeoFixes usable={usable} loading={capabilitiesQuery.isLoading} capabilities={capabilitiesQuery.data?.data} />
            <LeadCapture plugin={plugin} projectId={activeProjectId} />
          </ul>
        )}
        {!loading && !failed && activeProjectId && <AdvancedSection projectId={activeProjectId} status={status} plugin={plugin} />}
      </div>

      <PluginPairingDialog open={pairingOpen} onOpenChange={setPairingOpen} projectId={activeProjectId} connected={pluginConnected} onWaiting={setWaiting} />
      <ConfirmDialog
        open={disconnectOpen} onOpenChange={setDisconnectOpen} mutation={disconnectMutation} onConfirm={disconnect}
        title="Disconnect the Odito plugin?" confirmLabel="Disconnect" pendingLabel="Disconnecting..."
      >
        Your site stops showing Odito&apos;s issues, new form leads are no longer collected, and Odito can no longer apply fixes through the
        plugin. Changes already made to your site stay. You can connect again at any time.
      </ConfirmDialog>
    </li>
  )
}
