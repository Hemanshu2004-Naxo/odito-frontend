"use client"

import { useEffect, useRef, useState } from "react"
import { ChevronDown, ExternalLink, Loader2, RefreshCw, Undo2 } from "lucide-react"
import { IconBrandWix } from "@tabler/icons-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip"
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog"
import {
  AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription,
} from "@/components/ui/alert-dialog"
import { useProject } from "@/contexts/ProjectContext"
import {
  useWixStatus, useConnectWix, useTestWixConnection, useDisconnectWix, useWixHomepageSeo, useProposeWixHomepageSeo, useRecheckWixChange,
} from "@/hooks/useWix"
import { useAgentChange, useUndoChange } from "@/hooks/useAgent"
import { agentErrorMessage } from "@/lib/agent/agentErrors"
import { canUndo, wixLiveOutcome, wixWords, NOINDEX_WARNING } from "@/lib/agent/agentView"
import ApprovalCard from "@/components/dashboard/agent/ApprovalCard"
import { ConfirmDialog } from "@/components/dashboard/agent/parts"

const WIX_STATUS_BADGE = {
  connected: { label: "Connected", variant: "success" },
  not_tested: { label: "Not Tested", variant: "warning" },
  test_failed: { label: "Test Failed", variant: "critical" },
  not_connected: { label: "Not Connected", variant: "outline" },
}

// Search-snippet guidance only (the server allows up to 120 / 320).
const TITLE_HINT = 60
const DESCRIPTION_HINT = 160
const TITLE_MAX = 120
const DESCRIPTION_MAX = 320

function formatDateTime(value) {
  if (!value) return null
  return new Date(value).toLocaleString(undefined, { year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
}

/** Same address, ignoring case and a trailing slash. */
const sameAddress = (a, b) => !!a && !!b && String(a).trim().replace(/\/+$/, "").toLowerCase() === String(b).trim().replace(/\/+$/, "").toLowerCase()

/** Errors from the Wix routes: the server's message is already the specific, safe explanation. */
const wixError = (error, fallback) => error?.message || agentErrorMessage(error, fallback)

/**
 * Connect form: Wix Site ID + Wix API key. The key goes to the backend once and is stored encrypted for this project;
 * it is never shown again (the row shows its last 4 characters only).
 */
function ConnectWixDialog({ open, onOpenChange, projectId, onSaved }) {
  const [siteId, setSiteId] = useState("")
  const [apiKey, setApiKey] = useState("")
  const connect = useConnectWix(projectId)

  useEffect(() => {
    if (open) { setSiteId(""); setApiKey(""); connect.reset() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const submit = async (e) => {
    e.preventDefault()
    try {
      await connect.mutateAsync({ siteId: siteId.trim(), apiKey: apiKey.trim() })
      setApiKey("")
      onOpenChange(false)
      onSaved?.()
    } catch { /* shown below */ }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-120">
        <form onSubmit={submit}>
          <DialogHeader>
            <DialogTitle>Connect Wix</DialogTitle>
            <DialogDescription>
              Odito uses a Wix API key to read and update your homepage&apos;s SEO title, meta description, canonical URL and robots settings. The key is
              encrypted, stored for this project only, and never shown again.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-1.5">
              <Label htmlFor="wix-site-id">Wix Site ID</Label>
              <Input id="wix-site-id" placeholder="1a2b3c4d-1234-5678-9abc-1234567890ab" value={siteId} onChange={(e) => setSiteId(e.target.value)} required autoComplete="off" spellCheck={false} />
              <p className="text-xs text-muted-foreground">In your Wix dashboard URL: manage.wix.com/dashboard/<strong>site-id</strong>/…</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="wix-api-key">Wix API Key</Label>
              <Input id="wix-api-key" type="password" value={apiKey} onChange={(e) => setApiKey(e.target.value)} required autoComplete="off" spellCheck={false} />
              <p className="text-xs text-muted-foreground">
                Create it in the Wix API Keys Manager with the &quot;Manage SEO Settings&quot; permission and access to this site.
              </p>
            </div>
            {connect.isError && <p className="text-sm text-destructive" role="alert">{wixError(connect.error, "Could not save the Wix connection.")}</p>}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={connect.isPending}>Cancel</Button>
            <Button type="submit" disabled={connect.isPending} className="gap-1.5">
              {connect.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {connect.isPending ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function CharCount({ value, hint, max }) {
  const n = Array.from(value || "").length
  const tone = n > max ? "text-destructive" : n > hint ? "text-amber-600 dark:text-amber-500" : "text-muted-foreground"
  return <span className={`text-xs tabular-nums ${tone}`}>{n} / {hint}{n > hint && n <= max ? " (may be cut off in search results)" : ""}</span>
}

/** The change being reviewed / last applied, with Undo and "Check again" next to its outcome. */
function WixChangeCard({ projectId, changeId, onReview }) {
  const { data, isLoading } = useAgentChange(projectId, changeId)
  const undo = useUndoChange(projectId)
  const recheck = useRecheckWixChange(projectId)
  const [confirmUndo, setConfirmUndo] = useState(false)
  const [actionError, setActionError] = useState(null)
  const undoRef = useRef(null)
  const change = data?.data

  if (isLoading || !change) return <p className="text-xs text-muted-foreground">Loading the change...</p>

  const words = wixWords(change)
  const changedInWix = change.status === "failed" && change.error?.code === "LIVE_VALUE_CHANGED"
  const outcome = change.status === "executed" ? wixLiveOutcome(change) : null
  const recheckable = change.status === "executed" || (change.status === "rolled_back" && change.rollback?.error)
  const run = (mutation, after) => {
    setActionError(null)
    mutation.mutate(change.id, {
      onSuccess: () => after?.(),
      onError: (e) => { after?.(); setActionError(wixError(e, "That did not work. Try again.")) },
    })
  }

  return (
    <ApprovalCard projectId={projectId} change={change}>
      {(canUndo(change) || recheckable) && (
        <span className="flex flex-wrap gap-2">
          {recheckable && (
            <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={() => run(recheck)} disabled={recheck.isPending}>
              {recheck.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
              {recheck.isPending ? "Checking the live page..." : outcome?.kind === "draft_only" ? "I published it in Wix: check again" : "Check the live page again"}
            </Button>
          )}
          {canUndo(change) && (
            <Button ref={undoRef} type="button" variant="outline" size="sm" className="gap-1.5" onClick={() => setConfirmUndo(true)} disabled={undo.isPending}>
              <Undo2 className="h-3.5 w-3.5" />
              Undo
            </Button>
          )}
        </span>
      )}
      {changedInWix && onReview && (
        <span>
          <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={onReview}>
            <RefreshCw className="h-3.5 w-3.5" /> Review the updated values
          </Button>
        </span>
      )}
      {actionError && <p role="alert" className="m-0 text-[13px] font-bold text-poor-ink">{actionError}</p>}
      <ConfirmDialog
        open={confirmUndo}
        onOpenChange={setConfirmUndo}
        title={words.values === "title and meta description" ? "Put the previous title and description back?" : `Put the previous ${words.values} back?`}
        description="Odito restores the homepage's previous SEO tags in Wix and publishes them. If the page was edited in Wix since, nothing is overwritten."
        confirmLabel={undo.isPending ? "Undoing..." : "Undo"}
        busy={undo.isPending}
        onConfirm={() => run(undo, () => setConfirmUndo(false))}
        returnFocusRef={undoRef}
      />
    </ApprovalCard>
  )
}

/** Live homepage title + description, the editor, and the approval card for the edit. */
function WixHomepageSeoPanel({ projectId }) {
  const { data, isLoading, isFetching, error, refetch } = useWixHomepageSeo(projectId)
  const propose = useProposeWixHomepageSeo(projectId)
  const seo = data?.data
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [canonicalMode, setCanonicalMode] = useState("keep")
  const [canonicalUrl, setCanonicalUrl] = useState("")
  const [noindex, setNoindex] = useState(false)
  const [nofollow, setNofollow] = useState(false)
  const [changeId, setChangeId] = useState(null)
  const seeded = useRef(false)
  const indexing = seo?.indexing || null
  const saved = indexing?.saved || null

  useEffect(() => {
    if (seo && !seeded.current) {
      setTitle(seo.live?.title || "")
      setDescription(seo.live?.description || "")
      setCanonicalMode("keep")
      setCanonicalUrl(seo.indexing?.saved?.canonical || "")
      setNoindex(seo.indexing?.saved?.noindex === true)
      setNofollow(seo.indexing?.saved?.nofollow === true)
      seeded.current = true
    }
  }, [seo])

  // Another edit in Wix made the preview stale: read Wix and the live page again and start from the new values.
  const reviewUpdated = () => { seeded.current = false; setChangeId(null); propose.reset(); refetch() }

  // Only the controls the person changed are sent; one left alone keeps its value and its inheritance.
  const changes = {}
  if (seo) {
    if (title.trim() !== (seo.live?.title || "")) changes.title = title.trim()
    if (description.trim() !== (seo.live?.description || "")) changes.description = description.trim()
    if (saved) {
      if (canonicalMode === "custom" && canonicalUrl.trim() && canonicalUrl.trim() !== (saved.canonical || "")) changes.canonical = { mode: "custom", url: canonicalUrl.trim() }
      if (canonicalMode === "default") changes.canonical = { mode: "default" }
      if (noindex !== (saved.noindex === true)) changes.noindex = noindex
      if (nofollow !== (saved.nofollow === true)) changes.nofollow = nofollow
    }
  }
  const unchanged = Object.keys(changes).length === 0
  const canonicalError = canonicalMode === "custom" && canonicalUrl.trim() && !/^https?:\/\/[^\s/?#]+\.[^\s/?#]+(?:[/?][^\s#]*)?$/i.test(canonicalUrl.trim())
    ? "Enter a full address starting with https:// (no spaces, no #fragment)." : null
  const canonicalElsewhere = changes.canonical?.mode === "custom" && !sameAddress(changes.canonical.url, seo?.homepage?.url)
  const shownChangeId = changeId || seo?.openChangeId || seo?.lastChangeId || null
  const blocked = seo && !seo.reconcile?.safe
  const emptyText = ("title" in changes && !changes.title) || ("description" in changes && !changes.description)

  const submit = async (e) => {
    e.preventDefault()
    try {
      const res = await propose.mutateAsync(changes)
      setChangeId(res?.data?.id || null)
    } catch { /* shown below */ }
  }

  if (isLoading) return <p className="text-xs text-muted-foreground">Reading the live homepage and Wix...</p>
  if (error) {
    return (
      <div className="space-y-2 text-xs">
        <p className="text-destructive" role="alert">{wixError(error, "Could not read the homepage SEO.")}</p>
        <Button type="button" variant="outline" size="sm" onClick={() => refetch()}>Try again</Button>
      </div>
    )
  }
  if (!seo) return null

  return (
    <div className="space-y-4" data-testid="wix-homepage-seo">
      <div className="space-y-1.5 text-xs text-muted-foreground">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium text-foreground">Live on the homepage now</span>
          <Button type="button" variant="ghost" size="sm" className="h-6 gap-1 px-2 text-xs" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={`h-3 w-3 ${isFetching ? "animate-spin" : ""}`} /> Refresh
          </Button>
        </div>
        <dl className="grid gap-1 sm:grid-cols-[9rem_1fr]">
          <dt>SEO title</dt><dd className="text-foreground" data-testid="wix-live-title">{seo.live?.title || "(none)"}{seo.source?.title === "inherited" ? <span className="text-muted-foreground"> · from the site&apos;s default pattern</span> : null}</dd>
          <dt>Meta description</dt><dd className="text-foreground" data-testid="wix-live-description">{seo.live?.description || "(none)"}{seo.source?.description === "inherited" ? <span className="text-muted-foreground"> · from the site&apos;s default pattern</span> : null}</dd>
          {indexing && (
            <>
              <dt>Canonical URL</dt>
              <dd className="break-all text-foreground" data-testid="wix-live-canonical">
                {indexing.live?.canonical || "(none)"}
                {saved?.canonicalSource === "inherited" ? <span className="text-muted-foreground"> · Wix default</span> : saved?.canonicalSource === "page" ? <span className="text-muted-foreground"> · set on this page</span> : null}
              </dd>
              <dt>Search engines</dt>
              <dd className="text-foreground" data-testid="wix-live-robots">
                {indexing.live?.noindex ? "Noindex (asked not to show the homepage)" : "Indexable"} · {indexing.live?.nofollow ? "Nofollow (links not followed)" : "Links followed"}
                <span className="block text-muted-foreground">
                  Robots tag: {indexing.live?.robots || "(none)"}
                  {saved?.robotsSource === "inherited" ? " · from the site's defaults" : saved?.robotsSource === "page" ? " · set on this page" : ""}
                  {indexing.live?.xRobotsTag ? ` · X-Robots-Tag header: ${indexing.live.xRobotsTag}` : ""}
                </span>
              </dd>
            </>
          )}
        </dl>
        {seo.hasOverride && <p>This page has {seo.overrideCount} SEO tag{seo.overrideCount === 1 ? "" : "s"} of its own in Wix; Odito changes only the values you edit below and keeps every other tag.</p>}
        {indexing?.notes?.length > 0 && (
          <ul className="list-disc space-y-0.5 pl-4" data-testid="wix-indexing-notes">
            {indexing.notes.map((n) => <li key={n.code}>{n.text}</li>)}
          </ul>
        )}
      </div>

      {blocked && (
        <div role="alert" className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300" data-testid="wix-reconcile-conflict">
          <p className="font-semibold">Odito will not change this page right now.</p>
          <p className="mt-1">{seo.reconcile?.explanation}</p>
        </div>
      )}

      <form onSubmit={submit} className="space-y-3">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="wix-seo-title">New SEO title</Label>
            <CharCount value={title} hint={TITLE_HINT} max={TITLE_MAX} />
          </div>
          <Input id="wix-seo-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={TITLE_MAX} />
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="wix-seo-description">New meta description</Label>
            <CharCount value={description} hint={DESCRIPTION_HINT} max={DESCRIPTION_MAX} />
          </div>
          <Textarea id="wix-seo-description" rows={3} value={description} onChange={(e) => setDescription(e.target.value.replace(/[\r\n]+/g, " "))} maxLength={DESCRIPTION_MAX} />
        </div>

        {saved && (
          <>
            <fieldset className="space-y-1.5" data-testid="wix-canonical-control">
              <legend className="text-sm font-medium">Canonical URL</legend>
              <div className="flex flex-col gap-1 text-xs">
                <label className="inline-flex items-center gap-2">
                  <input type="radio" name="wix-canonical" value="keep" checked={canonicalMode === "keep"} onChange={() => setCanonicalMode("keep")} />
                  Leave as it is{saved.canonical ? <span className="break-all text-muted-foreground">({saved.canonical}{saved.canonicalSource === "inherited" ? ", Wix default" : ""})</span> : null}
                </label>
                <label className="inline-flex items-center gap-2">
                  <input type="radio" name="wix-canonical" value="custom" checked={canonicalMode === "custom"} onChange={() => setCanonicalMode("custom")} />
                  Set a canonical URL
                </label>
                {saved.canonicalSource === "page" && (
                  <label className="inline-flex items-center gap-2">
                    <input type="radio" name="wix-canonical" value="default" checked={canonicalMode === "default"} onChange={() => setCanonicalMode("default")} />
                    Restore the Wix default (remove this page&apos;s own canonical)
                  </label>
                )}
              </div>
              {canonicalMode === "custom" && (
                <div className="space-y-1">
                  <Label htmlFor="wix-canonical-url" className="sr-only">Canonical URL address</Label>
                  <Input id="wix-canonical-url" type="url" inputMode="url" placeholder="https://www.example.com/" value={canonicalUrl} onChange={(e) => setCanonicalUrl(e.target.value)} spellCheck={false} autoComplete="off" aria-invalid={!!canonicalError} aria-describedby="wix-canonical-help" />
                  <p id="wix-canonical-help" className={`text-xs ${canonicalError ? "text-destructive" : "text-muted-foreground"}`}>{canonicalError || "An absolute address, e.g. your homepage's own URL."}</p>
                  {canonicalElsewhere && !canonicalError && (
                    <p role="note" className="text-xs text-amber-700 dark:text-amber-400" data-testid="wix-canonical-warning">
                      This points search engines to another address, so they may show {changes.canonical.url} instead of your homepage.
                    </p>
                  )}
                </div>
              )}
            </fieldset>

            <fieldset className="space-y-2" data-testid="wix-robots-control">
              <legend className="text-sm font-medium">Search engine settings</legend>
              <div className="flex items-start gap-2">
                <Checkbox id="wix-noindex" checked={noindex} onCheckedChange={(v) => setNoindex(v === true)} className="mt-0.5" />
                <div className="space-y-0.5">
                  <Label htmlFor="wix-noindex">Noindex</Label>
                  <p className="text-xs text-muted-foreground">Ask search engines not to show the homepage in results.</p>
                </div>
              </div>
              {noindex && saved.noindex !== true && (
                <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-2.5 py-1.5 text-xs font-semibold text-destructive" data-testid="wix-noindex-warning">{NOINDEX_WARNING}</p>
              )}
              <div className="flex items-start gap-2">
                <Checkbox id="wix-nofollow" checked={nofollow} onCheckedChange={(v) => setNofollow(v === true)} className="mt-0.5" />
                <div className="space-y-0.5">
                  <Label htmlFor="wix-nofollow">Nofollow</Label>
                  <p className="text-xs text-muted-foreground">Ask search engines not to follow the links on the homepage.</p>
                </div>
              </div>
              {nofollow && saved.nofollow !== true && (
                <p role="note" className="text-xs text-amber-700 dark:text-amber-400">Search engines may stop discovering your other pages through the homepage&apos;s links.</p>
              )}
              <p className="text-xs text-muted-foreground">Other robots directives (for example max-image-preview) are kept as they are.</p>
            </fieldset>
          </>
        )}

        {propose.isError && <p className="text-xs text-destructive" role="alert">{wixError(propose.error, "Could not prepare this change.")}</p>}
        <Button type="submit" size="sm" disabled={propose.isPending || unchanged || blocked || emptyText || !!canonicalError} className="gap-1.5">
          {propose.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          {propose.isPending ? "Checking Wix and the live page..." : "Review change"}
        </Button>
        <p className="text-xs text-muted-foreground">Nothing is written to Wix until you approve it in the card below.</p>
      </form>

      {shownChangeId && <WixChangeCard key={shownChangeId} projectId={projectId} changeId={shownChangeId} onReview={reviewUpdated} />}
    </div>
  )
}

/**
 * Wix row of Connected Accounts — project-scoped like WordPress: Connect (Site ID + API key), Test Connection (matches
 * the published homepage to its Wix page id and shows the URL to confirm), Disconnect, and the homepage SEO editor.
 */
export default function WixProviderRow() {
  const { activeProjectId } = useProject()
  const { data: statusResponse, isLoading } = useWixStatus(activeProjectId)
  const test = useTestWixConnection(activeProjectId)
  const disconnect = useDisconnectWix(activeProjectId)
  const [connectOpen, setConnectOpen] = useState(false)
  const [confirmDisconnect, setConfirmDisconnect] = useState(false)
  const [expanded, setExpanded] = useState(false)

  const status = statusResponse?.data
  const saved = !!status?.saved
  const badge = isLoading ? null : (WIX_STATUS_BADGE[status?.status] || WIX_STATUS_BADGE.not_connected)

  const runTest = () => { test.reset(); test.mutate(undefined, { onSuccess: () => setExpanded(true) }) }

  return (
    <li className="flex flex-col gap-1 py-4 first:pt-0 last:pb-0" data-testid="wix-row">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border/60 bg-muted/40 text-foreground">
            <IconBrandWix className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 space-y-0.5">
            <h4 className="text-sm font-semibold text-foreground">Wix</h4>
            <p className="text-xs text-muted-foreground">Update your Wix homepage&apos;s SEO title, meta description, canonical URL and robots settings from Odito.</p>

            {!isLoading && saved && (
              <dl className="mt-1.5 space-y-0.5 text-xs text-muted-foreground">
                <div>Site ID: <span className="font-mono">{status.siteId}</span></div>
                <div>API key: <span className="font-mono">••••{status.apiKeyLast4}</span></div>
                {status.homepage && (
                  <div className="space-y-0.5 pt-1" data-testid="wix-matched-homepage">
                    <div>
                      Matched homepage:{" "}
                      <a href={status.homepage.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 break-all font-medium text-primary hover:underline">
                        {status.homepage.url}<ExternalLink className="h-3 w-3" aria-hidden="true" /><span className="sr-only">(opens in a new tab)</span>
                      </a>
                    </div>
                    <div>Wix page id: <span className="font-mono">{status.homepage.itemId}</span>{status.staticPageCount != null ? ` · ${status.staticPageCount} page${status.staticPageCount === 1 ? "" : "s"} found in Wix` : ""}</div>
                    {(status.homepage.evidence || []).map((line) => <div key={line}>· {line}</div>)}
                    <div className="text-foreground">Is this your site? If not, disconnect and check the Site ID.</div>
                  </div>
                )}
                <div>Last tested: {status.lastTestedAt ? formatDateTime(status.lastTestedAt) : "Never"}</div>
              </dl>
            )}
            {!isLoading && status?.status === "test_failed" && status.lastError && !test.isError && (
              <p className="mt-1.5 text-xs text-destructive" role="alert">{status.lastError}</p>
            )}
            {test.isError && <p className="mt-1.5 text-xs text-destructive" role="alert">{wixError(test.error, "Test Connection failed.")}</p>}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pl-13 sm:pl-0">
          {isLoading ? <Badge variant="secondary">Loading...</Badge> : (
            <Badge variant={badge.variant} className={badge.variant === "outline" ? "text-muted-foreground" : undefined}>{badge.label}</Badge>
          )}
          {!isLoading && saved && (
            <>
              <Button type="button" variant="outline" size="sm" onClick={runTest} disabled={test.isPending} className="gap-1.5">
                {test.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {test.isPending ? "Testing..." : "Test Connection"}
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => setConfirmDisconnect(true)} disabled={disconnect.isPending}>
                {disconnect.isPending ? "Disconnecting..." : "Disconnect"}
              </Button>
            </>
          )}
          {!isLoading && !saved && (
            <Tooltip>
              <TooltipTrigger asChild>
                <span>
                  <Button type="button" variant="outline" size="sm" onClick={() => setConnectOpen(true)} disabled={!activeProjectId}>Connect Wix</Button>
                </span>
              </TooltipTrigger>
              {!activeProjectId && <TooltipContent>Select or create a project first.</TooltipContent>}
            </Tooltip>
          )}
          {!isLoading && status?.connected && (
            <button
              type="button"
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
              onClick={() => setExpanded((v) => !v)}
              aria-expanded={expanded}
              aria-label={expanded ? "Hide Wix homepage SEO" : "Show Wix homepage SEO"}
            >
              <ChevronDown className={`h-4 w-4 transition-transform ${expanded ? "rotate-180" : ""}`} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {expanded && status?.connected && (
        <div className="mt-3 pl-13">
          <h5 className="mb-2 text-sm font-semibold text-foreground">Homepage SEO</h5>
          <WixHomepageSeoPanel projectId={activeProjectId} />
        </div>
      )}

      <ConnectWixDialog open={connectOpen} onOpenChange={setConnectOpen} projectId={activeProjectId} onSaved={runTest} />

      <AlertDialog open={confirmDisconnect} onOpenChange={setConfirmDisconnect}>
        <AlertDialogContent className="sm:max-w-110">
          <AlertDialogHeader className="text-left">
            <AlertDialogTitle>Disconnect Wix?</AlertDialogTitle>
            <AlertDialogDescription>
              This deletes the Wix Site ID and API key Odito stored for this project. Nothing on your Wix site is changed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {disconnect.isError && <p className="text-sm text-destructive" role="alert">{wixError(disconnect.error, "Could not disconnect.")}</p>}
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => setConfirmDisconnect(false)} disabled={disconnect.isPending}>Cancel</Button>
            <Button type="button" variant="destructive" disabled={disconnect.isPending}
              onClick={() => disconnect.mutate(undefined, { onSuccess: () => { setConfirmDisconnect(false); setExpanded(false) } })}>
              {disconnect.isPending ? "Disconnecting..." : "Disconnect"}
            </Button>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </li>
  )
}
