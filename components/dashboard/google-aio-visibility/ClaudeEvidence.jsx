"use client"

import { ExternalLink } from "lucide-react"
import { Pill } from "../shared/parts"
import { errorText, formatDateTime, hostOf, safeHref } from "./format"

const Yes = ({ v }) => (v == null ? <>—</> : <span className={v ? "font-bold text-good-ink-strong" : "font-medium"}>{v ? "Yes" : "No"}</span>)

const STATUS = {
  succeeded: { label: "Answered", tone: "success" },
  failed: { label: "Request failed", tone: "danger" },
  skipped: { label: "Not sent", tone: "warn" },
  running: { label: "Asking…", tone: "neutral" },
  pending: { label: "Pending", tone: "neutral" },
}

/**
 * "Pages Claude Found (Not Cited)": pages Claude came across while searching the web but did not cite. A separate, collapsed section: they are
 * not sources, and they are never counted as citations, website citations or mentions. `found` is null for an answer captured before found
 * pages were recorded (nothing is shown: it is unknown, not "none").
 */
function FoundPages({ found }) {
  if (!found) return null
  const items = found.items || []
  return (
    <details className="rounded-lg border border-line px-3 py-2" data-testid="claude-found">
      <summary className="cursor-pointer text-sm font-medium">
        Pages Claude Found (Not Cited) <span className="font-normal text-text-faint tabular-nums">· {items.length}</span>
      </summary>
      <p className="mt-2 text-xs text-text-faint">Pages Claude came across while searching the web but did not cite in its answer. They are not counted as citations or mentions.</p>
      {items.length ? (
        <ul className="mt-2 divide-y divide-line-row" data-testid="claude-found-list">
          {items.map((p, i) => {
            const href = safeHref(p.url)
            const label = p.title || p.domain || hostOf(p.url)
            return (
              <li key={`${p.url}-${i}`} className="py-2 text-sm" data-testid="claude-found-item">
                {href ? (
                  <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex max-w-full items-center gap-1.5 font-medium hover:underline">
                    <span className="truncate">{label}</span><ExternalLink className="size-3 shrink-0 text-text-faint" aria-hidden />
                  </a>
                ) : <span className="font-medium">{label}</span>}
                <div className="text-xs text-text-faint">
                  <span data-testid="claude-found-domain">{p.domain || p.host || hostOf(p.url)}</span>
                  {p.publishedAt ? <span> · {formatDateTime(p.publishedAt)}</span> : null}
                </div>
                {p.snippet ? <p className="mt-0.5 text-xs text-text-soft">{p.snippet}</p> : null}
              </li>
            )
          })}
        </ul>
      ) : <p className="mt-2 text-sm text-text-faint">Claude found no pages beyond the ones it cited.</p>}
      {found.alsoCited ? <p className="mt-2 text-xs text-text-faint">{found.alsoCited} other found {found.alsoCited === 1 ? "page is" : "pages are"} already listed under “Sources Claude cited”.</p> : null}
    </details>
  )
}

/**
 * Claude's answer to one question (the `claude` part of the evidence): same question, answered by Claude with web search. Shown under
 * Google's AI Overview. Everything is rendered as TEXT (React escapes it), links only for http(s) URLs, and a failed or unsent question
 * is described as such: it is left out of Claude's counts, never counted as "not mentioned".
 *
 * @param {{ c: any }} props  `evidence.claude` from the API (null when the run did not ask Claude)
 */
export default function ClaudeEvidence({ c }) {
  if (!c) return null
  const s = STATUS[c.status] || STATUS.pending
  const succeeded = c.status === "succeeded"
  const owned = (c.references || []).filter((r) => r.isOwned)
  return (
    <section className="space-y-4 border-t border-line pt-5" aria-label="Claude's answer" data-testid="claude-evidence">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="m-0 text-sm font-semibold">Claude&apos;s answer</h3>
        <Pill tone={s.tone}>{s.label}</Pill>
        {c.model ? <Pill>{c.model}</Pill> : null}
        {succeeded && c.searchLocation?.set === false ? <Pill tone="warn">Claude location not set</Pill> : null}
        {succeeded ? <span className="text-xs text-text-faint">retrieved {formatDateTime(c.retrievedAt)}</span> : null}
      </div>

      {succeeded ? (
        <>
          {c.searchLocation?.set === false ? <p className="text-xs text-text-faint">The data provider cannot search from this project&apos;s country for Claude, so no country or city was sent. The answer may not reflect what customers there see.</p> : null}
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
            <div><dt className="text-text-faint">Business mentioned</dt><dd><Yes v={c.brandMentioned} />{c.mentionStatus === "possible" ? <span className="ml-1 text-xs text-text-faint">(a similar name that may be another company; not counted)</span> : c.mentionStatus === "ambiguous" ? <span className="ml-1 text-xs text-text-faint">(name too generic to confirm)</span> : null}</dd></div>
            <div><dt className="text-text-faint">Your website cited</dt><dd>{c.searched === false ? <span className="text-text-faint">Claude answered without searching the web</span> : c.referencesStatus === "unavailable" ? <span className="text-text-faint">No source links returned</span> : <Yes v={c.websiteCited} />}</dd></div>
            <div><dt className="text-text-faint">Sources listed</dt><dd className="font-medium tabular-nums">{c.referenceCount}</dd></div>
            <div><dt className="text-text-faint">Web searches Claude ran</dt><dd className="font-medium tabular-nums">{c.usage?.webSearchCalls ?? "—"}</dd></div>
            {c.searchLocation?.set ? <div><dt className="text-text-faint">Claude searched from</dt><dd className="font-medium">{[c.searchLocation.city, c.searchLocation.country].filter(Boolean).join(", ")}</dd></div> : null}
            <div><dt className="text-text-faint">Provider cost</dt><dd className="font-medium tabular-nums">{c.cost == null ? "Not reported" : `${c.cost.toFixed(4)}${c.costUnit ? ` ${c.costUnit}` : ""}`}</dd></div>
            {Array.isArray(c.companies) ? <div className="col-span-2"><dt className="text-text-faint">Businesses named</dt><dd>{c.companies.length ? c.companies.join(", ") : "None"}</dd></div> : null}
            {c.competitors?.length ? (
              <div className="col-span-2">
                <dt className="text-text-faint">Competitors</dt>
                <dd className="space-y-0.5">
                  {c.competitors.map((x) => (
                    <div key={x.name} className="text-sm">{x.name}: <span className="text-text-faint">{x.mentioned ? "mentioned" : x.mentioned === false ? "not mentioned" : "mentions unknown"} · {x.cited ? "cited" : x.cited === false ? "not cited" : "citations unknown"}</span></div>
                  ))}
                </dd>
              </div>
            ) : null}
          </dl>

          <div>
            {c.text || c.markdown ? (
              <p className="whitespace-pre-line text-sm leading-relaxed" data-testid="claude-answer">{c.text || c.markdown}</p>
            ) : <p className="text-sm text-text-faint">Claude answered but the provider returned no readable text.</p>}
            {c.mentionExcerpt ? <p className="mt-2 border-l-2 border-good pl-3 text-xs text-text-faint">Mention: “{c.mentionExcerpt}”</p> : null}
          </div>

          {c.fanOutQueries?.length ? (
            <div>
              <h4 className="text-xs font-medium text-text-faint">Claude searched the web for</h4>
              <ul className="mt-1 list-inside list-disc text-sm" data-testid="claude-queries">
                {c.fanOutQueries.map((q) => <li key={q}>{q}</li>)}
              </ul>
            </div>
          ) : null}

          <div>
            <h4 className="text-xs font-medium text-text-faint">Sources Claude cited</h4>
            {c.references?.length ? (
              <ul className="mt-1 divide-y divide-line-row" data-testid="claude-sources">
                {c.references.map((r, i) => {
                  const href = safeHref(r.url)
                  const label = r.title || hostOf(r.url)
                  return (
                    <li key={`${r.url}-${i}`} className="flex items-center justify-between gap-3 py-1.5 text-sm">
                      {href ? (
                        <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="flex min-w-0 items-center gap-1.5 hover:underline">
                          <span className="truncate">{label}</span><ExternalLink className="size-3 shrink-0 text-text-faint" aria-hidden />
                        </a>
                      ) : <span className="truncate">{label}</span>}
                      <span className={`shrink-0 text-xs ${r.isOwned ? "font-bold text-good-ink-strong" : "text-text-faint"}`}>{r.isOwned ? "Your site" : r.host || hostOf(r.url)}</span>
                    </li>
                  )
                })}
              </ul>
            ) : <p className="mt-1 text-sm text-text-faint">Claude&apos;s answer came back without source links, so citations could not be checked for this question.</p>}
            {owned.length ? <p className="mt-2 text-xs text-text-faint">{owned.length} {owned.length === 1 ? "link points" : "links point"} to your website.</p> : null}
            {c.rejectedReferences ? <p className="mt-1 text-xs text-text-faint">{c.rejectedReferences} source {c.rejectedReferences === 1 ? "link was" : "links were"} ignored because {c.rejectedReferences === 1 ? "its" : "their"} address was not a normal web address.</p> : null}
          </div>

          <FoundPages found={c.pagesFound} />
        </>
      ) : (
        <div className="rounded-lg border border-line p-3 text-sm">
          <p className="font-medium">{c.status === "failed" ? "The Claude request failed." : c.status === "skipped" ? "This question was not sent to Claude." : "This question has not been sent to Claude yet."}</p>
          {c.errorCode ? <p className="mt-1 text-text-faint" data-testid="claude-error">{c.skipCause ? `${errorText(c.errorCode)} (${errorText(c.skipCause)})` : errorText(c.errorCode)}</p> : null}
          {c.status !== "pending" && c.status !== "running" ? <p className="mt-1 text-xs text-text-faint">It is left out of Claude&apos;s counts rather than counted as “not mentioned”.{c.retryable ? " Use Retry failed to ask it again." : ""}</p> : null}
          {c.diagnostics ? (
            <details className="mt-3 text-xs text-text-faint">
              <summary className="cursor-pointer font-medium text-foreground">Provider diagnostics</summary>
              <dl className="mt-2 grid grid-cols-[9rem_1fr] gap-x-3 gap-y-1">
                <dt>HTTP status</dt><dd>{c.diagnostics.httpStatus ?? "none (no HTTP response)"}</dd>
                <dt>Provider code</dt><dd>{c.diagnostics.providerCode ?? "none"}</dd>
                <dt>Provider message</dt><dd>{c.diagnostics.providerMessage || "none"}</dd>
                <dt>Requests sent</dt><dd>{c.diagnostics.attempts?.length || c.attempts}{c.diagnostics.attempts?.length ? ` (${c.diagnostics.attempts.map((a) => `${a.durationMs ?? "?"} ms`).join(", ")})` : ""}</dd>
                <dt>Total time</dt><dd>{c.durationMs != null ? `${c.durationMs} ms` : "—"}</dd>
              </dl>
            </details>
          ) : null}
        </div>
      )}
    </section>
  )
}
