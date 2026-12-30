"use client"

import { useState } from "react"
import Link from "next/link"
import { Check, Sparkles } from "lucide-react"
import { cn } from "@/lib/utils"
import OverviewCard from "../domain-overview/OverviewCard"
import { StatBox, StatGrid } from "@/components/ui/stat-box"
import { SectionBoundary, SectionError, Skel } from "../domain-overview/SectionState"
import { MISSING, formatCompact, formatExact, formatPercent1 } from "../domain-overview/format"
import { ReportDelta } from "../reporting/MetricDelta"
import { LINKS } from "./constants"
import { SOURCE_VIEWS, buildFixList, buildFollowRows, buildSourceView, mainAndIps, perSite } from "./backlinkInsights"

const FOCUS = "focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40"
// The spam band as the reference colours it: low green, medium dark yellow, high red.
const SPAM_TEXT = { low: "text-good-ink-strong", medium: "text-fair-ink", high: "text-poor-ink" }

const dash = (v) => (v === null || v === undefined ? MISSING : v)

/**
 * The six key-number boxes (design reference "Backlink overview"): Domain rank, Backlinks, Linking sites (with the new / lost count of the
 * last 30 days), Broken backlinks, Spam score, Anchors, each with its change since the start of the selected range (`comparison` is null for
 * the Lost / All / Dofollow views: only the default view is saved over time). Each box that has a list behind it is a link to it.
 */
export function KeyNumbers({ state, summary: s, extras, comparison }) {
  const loading = !state || state.status === "loading"
  if (state?.status === "error") return <SectionError message={state.error?.message} code={state.error?.code} onRetry={state.refetch} />
  const t = s?.totals ?? {}
  const d = s?.derived ?? {}
  const broken = (t.brokenBacklinks ?? 0) > 0
  const a = extras.anchors
  const l = extras.last30
  const net = l.data && typeof l.data.new === "number" && typeof l.data.lost === "number" ? l.data.new - l.data.lost : null
  const netText = net === null ? null : net === 0 ? "No net change in linking sites" : `Net ${net > 0 ? "gain" : "loss"} of ${formatExact(Math.abs(net))} linking site${Math.abs(net) === 1 ? "" : "s"}`
  const sk = <Skel className="h-8 w-20" />
  const spam = s?.spam
  return (
    <StatGrid label="Key numbers" className="[&>*]:min-w-0" testId="bo-kpis">
      <div className="grid" data-testid="bo-rank">
        <StatBox
          label="Domain rank"
          accent="var(--blue)"
          href={LINKS.referringDomains}
          ariaLabel="Domain rank: open the linking sites, strongest first"
          value={loading ? sk : <span title={formatExact(s?.rank)} data-testid="bo-rank-value">{formatCompact(s?.rank)}</span>}
          unit={`/ ${(s?.rankMax ?? 1000).toLocaleString("en-US")}`}
          delta={loading ? null : <ReportDelta comparison={comparison} part="backlinks" field="rank" current={s?.rank} percent={false} testId="bo-rank-delta" />}
          sub="Strength of sites linking to you"
        />
      </div>
      <StatBox
        label="Backlinks"
        accent="var(--ink)"
        href={LINKS.backlinksList}
        ariaLabel="Backlinks: open the Backlinks list"
        testId="bo-kpi-backlinks"
        value={loading ? sk : <span title={formatExact(t.backlinks)} data-testid="bo-kpi-backlinks-value">{formatCompact(t.backlinks)}</span>}
        delta={loading ? null : <ReportDelta comparison={comparison} part="backlinks" field="backlinks" current={t.backlinks} testId="bo-kpi-backlinks-delta" />}
        sub={loading ? "" : <span data-testid="bo-kpi-backlinks-caption">{perSite(d.backlinksPerDomain) ?? MISSING}</span>}
      />
      <StatBox
        label="Linking sites"
        accent="var(--good)"
        href={LINKS.referringDomains}
        ariaLabel="Linking sites: open the Referring Domains page"
        testId="bo-kpi-domains"
        value={loading ? sk : <span title={formatExact(t.referringDomains)} data-testid="bo-kpi-domains-value">{formatCompact(t.referringDomains)}</span>}
        delta={loading ? null : <ReportDelta comparison={comparison} part="backlinks" field="referring_domains" current={t.referringDomains} testId="bo-kpi-domains-delta" />}
        sub={loading ? "" : (
          <>
            <span data-testid="bo-kpi-domains-caption">{mainAndIps(t.referringMainDomains, t.referringIps) ?? MISSING}</span>
            {l.status === "success" && l.data ? <span className="block" title={netText ?? undefined} data-testid="bo-kpi-last30-value">+{formatExact(l.data.new)} new · −{formatExact(l.data.lost)} lost in 30 days</span> : null}
          </>
        )}
      />
      <StatBox
        label="Broken backlinks"
        accent="var(--poor)"
        href={LINKS.brokenBacklinks}
        ariaLabel="Broken backlinks: see the broken backlinks"
        testId="bo-kpi-broken"
        valueClassName={broken ? "text-poor-ink" : undefined}
        value={loading ? sk : <span title={formatExact(t.brokenBacklinks)} data-testid="bo-kpi-broken-value" className={broken ? "text-poor-ink" : undefined}>{formatCompact(t.brokenBacklinks)}</span>}
        delta={loading ? null : <ReportDelta comparison={comparison} part="backlinks" field="broken_backlinks" current={t.brokenBacklinks} good="down" testId="bo-kpi-broken-delta" />}
        sub={loading ? "" : <span data-testid="bo-kpi-broken-caption">{d.brokenBacklinksPercent === null || d.brokenBacklinksPercent === undefined ? MISSING : `${formatPercent1(d.brokenBacklinksPercent)} point to error pages`}</span>}
      />
      <div className="grid" data-testid="bo-spam">
        <StatBox
          label="Spam score"
          accent="var(--fair)"
          href={LINKS.referringDomains}
          ariaLabel="Spam score: open the Referring Domains page"
          value={loading ? sk : <span data-testid="bo-spam-value">{dash(spam?.score)}</span>}
          unit="/ 100"
          delta={loading ? null : <ReportDelta comparison={comparison} part="backlinks" field="backlinks_spam_score" current={spam?.score} good="down" percent={false} testId="bo-spam-delta" />}
          sub={loading ? "" : <span data-testid="bo-spam-site">{spam?.band ? <><strong className={SPAM_TEXT[spam.band.key]} data-testid="bo-spam-badge" data-band={spam.band.key}>{spam.band.label}</strong> · </> : null}From the sites linking to you · your own site scores {dash(spam?.siteScore)}</span>}
        />
      </div>
      <StatBox
        label="Anchors"
        accent="var(--accent-violet)"
        href={LINKS.anchors}
        ariaLabel="Anchors: open Anchors"
        testId="bo-kpi-anchors"
        value={a.status === "loading" ? sk : <span data-testid="bo-kpi-anchors-value">{a.status === "success" ? formatCompact(a.count) : MISSING}</span>}
        sub={a.status === "loading" ? "" : <span data-testid="bo-kpi-anchors-caption">{a.status === "success" ? `${formatPercent1(a.nakedPercent)} are just your web address` : a.status === "uncached" ? "Open Anchors to analyse your link text" : "Not available right now"}</span>}
      />
    </StatGrid>
  )
}

const LEVEL = {
  problem: { word: "Problem", box: "border-poor-border bg-poor-surface-soft", badge: "bg-poor-ink", text: "text-poor-ink" },
  warning: { word: "Warning", box: "border-fair-border bg-fair-surface-soft", badge: "bg-accent-amber", text: "text-fair-ink" },
}

/** "Fix these first": up to three numbered cards, worst first, each with a button to the list that fixes it, then the checks that passed. */
export function FixFirst({ state, summary }) {
  const { fixes, good } = buildFixList(summary)
  return (
    <OverviewCard title="Fix these first" action={fixes.length ? <span className="text-[12px] text-text-faint">In order of impact</span> : null} testId="bo-health">
      <SectionBoundary state={state} skeleton={<div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(260px, 100%), 1fr))" }}>{[0, 1, 2].map((i) => <Skel key={i} className="h-[200px] rounded-[16px]" />)}</div>}>
        {fixes.length === 0 ? (
          <p className="m-0 rounded-[12px] border border-good-border bg-good-surface px-4 py-3 text-[14px] font-bold text-good-ink-strong" data-testid="bo-fix-clear">Nothing urgent: this backlink profile passes every check.</p>
        ) : (
          <ol className="m-0 grid list-none gap-3 p-0" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(260px, 100%), 1fr))" }}>
            {fixes.map((f, i) => {
              const l = LEVEL[f.level]
              return (
                <li key={f.id} className={cn("flex flex-col gap-2.5 rounded-[16px] border p-4", l.box)} data-testid={`bo-health-${f.id}`} data-level={f.level}>
                  <div className="flex items-center gap-2.5">
                    <span className={cn("flex size-[30px] flex-none items-center justify-center rounded-[9px] text-[14px] font-extrabold text-white", l.badge)} aria-hidden>{i + 1}</span>
                    <span className={cn("text-[11px] font-extrabold uppercase tracking-[0.06em]", l.text)}>{l.word}</span>
                  </div>
                  <h3 className="m-0 text-[15px] leading-[1.35]">{f.title}</h3>
                  <p className="m-0 flex-1 text-[13px] leading-[1.5] text-text-soft">{f.body}</p>
                  <Link href={f.cta.href} className={cn("inline-flex h-[34px] items-center self-start rounded-[10px] bg-ink px-3 text-[12px] font-bold text-white hover:bg-ink-hover", FOCUS)} data-testid={`bo-health-${f.id}-link`}>{f.cta.label}</Link>
                </li>
              )
            })}
          </ol>
        )}
        {good.length ? (
          <div className="flex flex-wrap items-center gap-x-[18px] gap-y-2 pt-3 text-[13px] text-good-ink-strong" data-testid="bo-good">
            <strong className="text-foreground">Already good:</strong>
            {good.map((g) => (
              <span key={g.id} className="inline-flex items-center gap-1.5" data-testid={`bo-good-${g.id}`}><Check className="size-[15px] text-good" strokeWidth={2.6} aria-hidden />{g.text}</span>
            ))}
          </div>
        ) : null}
      </SectionBoundary>
    </OverviewCard>
  )
}

/** "Dofollow vs nofollow": one split bar for linking sites and one for linking pages. */
export function FollowBars({ state, summary }) {
  const rows = buildFollowRows(summary)
  return (
    <OverviewCard
      title="Dofollow vs nofollow"
      description="Only dofollow links pass ranking credit"
      action={(
        <ul className="m-0 flex list-none items-center gap-3.5 p-0 text-[12px] text-text-soft" aria-label="Colour key">
          <li className="inline-flex items-center gap-[5px]"><span className="size-3 rounded-[4px] bg-good" aria-hidden />Dofollow</li>
          <li className="inline-flex items-center gap-[5px]"><span className="size-3 rounded-[4px] bg-line-strong" aria-hidden />Nofollow</li>
        </ul>
      )}
      testId="bo-follow"
    >
      <SectionBoundary state={state} skeleton={<div className="space-y-3">{[0, 1].map((i) => <Skel key={i} className="h-[34px] w-full rounded-[10px]" />)}</div>} empty={rows.length === 0} emptyMessage="No data">
        <div className="space-y-3">
          {rows.map((r) => (
            <div key={r.id} className="grid items-center gap-3 @min-[640px]/main:grid-cols-[120px_minmax(0,1fr)]" data-testid={`bo-follow-${r.id}`}>
              <strong className="text-[13px]">{r.label}</strong>
              <div className="flex h-[34px] gap-0.5 overflow-hidden rounded-[10px] text-[12px] font-bold" role="img" aria-label={`${r.label}: ${formatExact(r.dofollow)} dofollow (${formatPercent1(r.percent)}), ${formatExact(r.nofollow)} nofollow`}>
                <div className="flex items-center whitespace-nowrap bg-good px-3 font-extrabold text-white" style={{ width: `${Math.max(r.percent, 0)}%` }}>{r.percent >= 25 ? `${formatExact(r.dofollow)} dofollow · ${formatPercent1(r.percent)}` : null}</div>
                <div className="flex flex-1 items-center justify-end whitespace-nowrap bg-line px-3 text-foreground">{100 - r.percent >= 15 ? `${formatExact(r.nofollow)} nofollow` : null}</div>
              </div>
            </div>
          ))}
        </div>
      </SectionBoundary>
    </OverviewCard>
  )
}

/** "Where your links come from": six views of the breakdowns, each a 100% bar with a ranked legend of counts and shares. */
export function LinkSources({ state, summary }) {
  const [key, setKey] = useState("countries")
  const { view, rows, note } = buildSourceView(summary, key)
  return (
    <OverviewCard title="Where your links come from" description="Pick a view" testId="bo-sources">
      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Link source views">
        {SOURCE_VIEWS.map((v) => (
          <button key={v.key} type="button" role="tab" aria-selected={key === v.key} onClick={() => setKey(v.key)} className={cn("h-9 rounded-full border px-3.5 text-[13px] font-bold transition-colors", FOCUS, key === v.key ? "border-ink bg-ink text-white" : "border-line bg-card text-ink hover:border-line-hover")} data-testid={`bo-view-${v.key}`}>
            {v.label}
          </button>
        ))}
      </div>
      <div className="mt-4">
        <SectionBoundary state={state} skeleton={<Skel className="h-[200px] w-full rounded-lg" />} empty={rows.length === 0} emptyMessage="No data">
          <div className="grid items-start gap-5" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(320px, 100%), 1fr))" }} data-testid={`bo-chart-${view.key}`} data-labels={rows.map((r) => r.label).join("|")} data-counts={rows.map((r) => r.count).join("|")}>
            <div className="min-w-0">
              <p className="m-0 text-[13px] text-text-soft">{view.caption}</p>
              <div className="mt-3 flex h-12 w-full gap-0.5 overflow-hidden rounded-[12px]" role="img" aria-label={`${view.label}: ${rows.slice(0, 5).map((r) => `${r.label} ${formatPercent1(r.percent)}`).join(", ")}`}>
                {rows.map((r) => <div key={r.key} className="h-full" style={{ width: `${r.width}%`, background: r.color }} title={`${r.label}: ${formatExact(r.count)} (${formatPercent1(r.percent)})`} />)}
              </div>
              {note ? (
                <p className="m-0 mt-3 flex items-start gap-2 rounded-[12px] border border-info-border bg-info-surface p-3 text-[13px] leading-[1.5] text-[#1E40AF] dark:text-indigo" data-testid="bo-unknown-note">
                  <Sparkles className="mt-0.5 size-4 shrink-0" strokeWidth={2.2} aria-hidden />{note}
                </p>
              ) : null}
            </div>
            <ul className="m-0 flex min-w-0 list-none flex-col p-0">
              {rows.map((r) => (
                <li key={r.key} className="grid items-center gap-2.5 border-b border-line-row py-[9px] text-[13px]" style={{ gridTemplateColumns: "14px minmax(0,1fr) 60px 56px" }} title={r.description ?? undefined} data-testid="bo-source-row">
                  <span className="size-3 rounded-[4px]" style={{ background: r.color }} aria-hidden />
                  <span className="truncate font-semibold">{r.label}</span>
                  <strong className="text-right tabular-nums" title={formatExact(r.count)}>{formatCompact(r.count)}</strong>
                  <span className="text-right tabular-nums text-text-faint">{formatPercent1(r.percent)}</span>
                </li>
              ))}
            </ul>
          </div>
        </SectionBoundary>
      </div>
    </OverviewCard>
  )
}

/** "About your site": what the provider knows about the site itself, as chips. Unknown facts are left out. */
export function AboutSite({ state, summary: s }) {
  if (!state || state.status !== "success" || !s) return null
  const chips = [
    ["cms", "CMS", s.site.cms],
    ["server", "Server", s.site.server],
    ["ip", "IP", s.site.ipAddress],
    ["country", "Hosted in", s.site.country?.name ?? null],
    ["crawled", "Crawled pages", s.totals.crawledPages === null ? null : formatCompact(s.totals.crawledPages)],
    ["internal", "Internal links", s.totals.internalLinks === null ? null : formatCompact(s.totals.internalLinks)],
    ["external", "Outgoing links", s.totals.externalLinks === null ? null : formatCompact(s.totals.externalLinks)],
  ].filter(([, , v]) => v)
  if (!chips.length) return null
  return (
    <div className="flex flex-wrap items-center gap-2 text-[12px] text-text-soft" data-testid="bo-site">
      <strong className="mr-1 text-[13px] text-foreground">About your site:</strong>
      {chips.map(([id, label, v]) => (
        <span key={id} className="rounded-full border border-line bg-card px-2.5 py-[5px]" data-testid={`bo-site-${id}`}>{label} <strong className="text-foreground">{v}</strong></span>
      ))}
    </div>
  )
}
