import { Info } from "lucide-react"

/**
 * "Audit rules updated" note for the On-Page screen. `notice` comes from the on-page issues API
 * (rulesNotice: { version, date, summary, changes, pagesNeedingRecrawl, pagesTotal }; `changes`
 * lists every update still in the notice window, newest first) and is null when
 * there is nothing to say.
 */
export default function RulesUpdatedNote({ notice }) {
  if (!notice) return null
  const date = new Date(`${notice.date}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })
  const stale = notice.pagesNeedingRecrawl || 0
  const changes = Array.isArray(notice.changes) && notice.changes.length ? notice.changes : [{ version: notice.version, summary: notice.summary }]
  return (
    <div role="note" aria-label="Audit rules updated" className="flex items-start gap-3 rounded-tile border border-line bg-surface-subtle px-4 py-3 text-[13px] leading-[1.5]">
      <Info className="mt-0.5 size-4 shrink-0 text-text-faint" aria-hidden="true" />
      <div className="space-y-1">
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
    </div>
  )
}
