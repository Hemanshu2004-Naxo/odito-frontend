import { Info, X } from "lucide-react"

/**
 * "Audit rules updated" note for the On-Page screen. `notice` comes from the on-page issues API
 * (rulesNotice: { version, date, summary, changes, pagesNeedingRecrawl, pagesTotal }; `changes`
 * lists every update still in the notice window, newest first) and is null when
 * there is nothing to say. `onDismiss` (optional) closes it for this user, for this version of the note only
 * (the server remembers it; a newer rules update shows again).
 */
export default function RulesUpdatedNote({ notice, onDismiss = null }) {
  if (!notice) return null
  const date = new Date(`${notice.date}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })
  const stale = notice.pagesNeedingRecrawl || 0
  const changes = Array.isArray(notice.changes) && notice.changes.length ? notice.changes : [{ version: notice.version, summary: notice.summary }]
  return (
    <div role="note" aria-label="Audit rules updated" className="flex items-start gap-3 rounded-tile border border-line bg-surface-subtle px-4 py-3 text-[13px] leading-[1.5]">
      <Info className="mt-0.5 size-4 shrink-0 text-text-faint" aria-hidden="true" />
      <div className="min-w-0 flex-1 space-y-1">
        <p>
          <strong>Audit rules updated {date}.</strong>
          {changes.length === 1 && <> {changes[0].summary}</>}
        </p>
        {changes.length > 1 && (
          <ul className="list-disc space-y-1 pl-4">
            {changes.map((c) => <li key={c.version}>{c.summary}</li>)}
          </ul>
        )}
        {stale > 0 && (
          <p>{stale.toLocaleString("en-US")} of {(notice.pagesTotal || stale).toLocaleString("en-US")} page{(notice.pagesTotal || stale) === 1 ? "" : "s"} were crawled before {changes.length > 1 ? "these changes" : "this change"} and keep the old checks until the next full audit.</p>
        )}
      </div>
      {onDismiss && (
        <button type="button" onClick={onDismiss} aria-label="Close the audit rules note"
          className="-my-2 -mr-2 flex size-11 shrink-0 items-center justify-center rounded-md text-text-faint hover:bg-row-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40">
          <X className="size-4" aria-hidden="true" />
        </button>
      )}
    </div>
  )
}
