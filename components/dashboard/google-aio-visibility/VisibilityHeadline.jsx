"use client"

import { Panel } from "../shared/parts"
import { sumCounts, snapshotLabel, placeName } from "./format"

const list = (rows, name) => (
  <ol className="m-0 mt-2 list-none divide-y divide-line-row p-0 text-sm">
    {rows.map((r) => (
      <li key={r[name]} className="flex items-baseline justify-between gap-4 py-2">
        <span className="min-w-0 break-words">{r[name]}{r.isOwned ? <span className="ml-2 text-xs font-bold text-good-ink-strong">Your site</span> : null}</span>
        <span className="shrink-0 tabular-nums text-text-soft">{r.answers} {r.answers === 1 ? "answer" : "answers"}</span>
      </li>
    ))}
  </ol>
)

/** One platform in one sentence: "Google: named in 1 of 4, website cited in 0 of 3". Counts only; one run is too small for a percentage. */
function Platform({ label, t, noun }) {
  if (!t?.answers) return <li><span className="font-bold">{label}:</span> <span className="text-text-soft">no {noun} yet</span></li>
  const extra = [
    t.possible ? `${t.possible} with a similar name we could not confirm` : null,
    t.noSearch ? `${t.noSearch} answered without searching the web` : null,
    t.foundNotCited ? `your website was found but not cited in ${t.foundNotCited}` : null,
  ].filter(Boolean)
  return (
    <li>
      <span className="font-bold">{label}:</span> named in {t.named} of {t.scored}, website cited in {t.withSources ? `${t.cited} of ${t.withSources}` : "none (no sources shown)"}
      {extra.length ? <span className="block text-[13px] text-text-soft">{extra.join(" · ")}</span> : null}
    </li>
  )
}

/**
 * What the page opens with. Named: in how many answers. Not named: who was, and which websites the answers relied on.
 * `overview.total / companies / sites / places` come from the server (analysis/insights.js); an older API without them shows nothing.
 */
export default function VisibilityHeadline({ overview }) {
  const total = overview?.total
  if (!total) return null
  const all = sumCounts(total)
  if (!all.answers) return null
  const companies = overview.companies || []
  const sites = overview.sites || []
  const places = (overview.places || []).filter((p) => p.level)
  const others = sites.filter((s) => !s.isOwned)
  const claude = overview.claude || total.claude.answers > 0
  return (
    <Panel
      title={all.named ? `Named in ${all.named} of ${all.scored} answers` : "Your business was not named"}
      description={`${snapshotLabel(overview.comparableRuns)}. AI answers change from day to day, so this shows one moment, not a score.`}
    >
      <div className="flex flex-col gap-6" data-testid="aiv-headline">
        {!all.named ? <p className="m-0 max-w-2xl text-sm">{companies.length ? "These businesses were named instead, and these websites were used as sources." : `None of the ${all.scored} answers named your business. These websites were used as sources.`}</p> : null}
        <ul className="m-0 flex list-none flex-col gap-2 p-0 text-sm">
          <Platform label="Google AI Overview" t={total.google} noun="AI Overviews" />
          {claude ? <Platform label="Claude" t={total.claude} noun="answers" /> : null}
        </ul>
        {companies.length || others.length ? (
          <div className="grid grid-cols-1 gap-x-10 gap-y-6 md:grid-cols-2">
            {companies.length ? <div><h3 className="m-0 text-[15px]">{all.named ? "Also named" : "Who was named"}</h3>{list(companies.slice(0, 8), "name")}</div> : null}
            {sites.length ? <div><h3 className="m-0 text-[15px]">Websites cited</h3>{list(sites.slice(0, 8), "host")}</div> : null}
          </div>
        ) : null}
        {places.length ? (
          <div>
            <h3 className="m-0 text-[15px]">By place</h3>
            <ul className="m-0 mt-2 list-none divide-y divide-line-row p-0 text-sm">
              {places.map((p) => {
                const c = sumCounts(p)
                return (
                  <li key={`${p.level}-${p.location}`} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2">
                    <span>{p.level === "city" ? "City questions" : "Country questions"} <span className="text-text-soft">{placeName(p.location, p.level)}</span></span>
                    <span className="tabular-nums text-text-soft">{c.scored ? `named in ${c.named} of ${c.scored}` : "no answers yet"}{c.withSources ? `, cited in ${c.cited} of ${c.withSources}` : ""}</span>
                  </li>
                )
              })}
            </ul>
          </div>
        ) : null}
      </div>
    </Panel>
  )
}
