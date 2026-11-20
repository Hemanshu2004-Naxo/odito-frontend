"use client"

import Link from "next/link"
import { cn } from "@/lib/utils"
import { BACKLINK_OVERVIEW_HREF } from "./KpiCards"
import OverviewCard, { FooterLink } from "./OverviewCard"
import { SectionBoundary, Skel } from "./SectionState"
import { MISSING, formatCompact, formatExact, formatPercent1 } from "./format"
import { ANCHORS, BACKLINKS_LIST, BROKEN_BACKLINKS, REFERRING_DOMAINS, referringDomainsHref } from "./hubLinks"

const BAND_STYLE = {
  low: "bg-good-surface-strong text-good-ink-strong",
  medium: "bg-fair-surface text-fair-ink",
  high: "bg-poor-surface text-poor-ink",
}

const FOCUS = "focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40"

/** A tile. With an `href` the WHOLE tile is the link (keyboard focusable, visible focus ring). */
function Stat({ label, value, exact, caption, tone, testId, href, linkLabel, children }) {
  const body = (
    <>
      <div className="text-[12px] font-bold text-text-soft">{label}</div>
      <div className={cn("flex flex-wrap items-baseline gap-1.5 text-[24px] font-extrabold tabular-nums", tone === "bad" && "text-poor-ink")}>
        <span title={exact}>{value}</span>
        {children}
      </div>
      {caption ? <div className="text-[11px] text-text-faint">{caption}</div> : null}
    </>
  )
  const box = "flex min-w-0 flex-col gap-1 rounded-lg border border-line-subtle p-3 text-foreground"
  if (!href) return <div className={box} data-testid={testId}>{body}</div>
  return (
    <Link href={href} className={cn(box, "transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-0.5 hover:border-line-hover hover:shadow-stat-hover motion-reduce:hover:translate-y-0", FOCUS)} data-testid={testId} aria-label={`${label}: ${value}. ${linkLabel}`}>
      {body}
    </Link>
  )
}

const Skeleton = () => (
  <div className="space-y-3" aria-hidden>
    <div className="grid grid-cols-2 gap-2.5 @min-[900px]/main:grid-cols-5">{Array.from({ length: 5 }, (_, i) => <Skel key={i} className="h-[84px] rounded-lg" />)}</div>
    <Skel className="h-6 w-full" />
  </div>
)

const MINUS = "−"

/** "+17 new · −14 lost linking sites, last 30 days" — new and lost each open that tab of Referring Domains. */
export function RdLast30({ last30 }) {
  const d = last30?.data
  if (!last30 || last30.status === "loading") return <Skel className="h-4 w-48" />
  if (last30.status === "error") {
    return (
      <div data-testid="do-rd-last30">
        <p role="alert" className="m-0 flex items-center gap-2 text-[12px] text-text-faint">
          Last 30 days unavailable
          <button type="button" onClick={last30.refetch} className={cn("rounded font-medium text-foreground underline-offset-2 hover:underline", FOCUS)}>Retry</button>
        </p>
      </div>
    )
  }
  if (!d) return null
  return (
    <p className="m-0 text-[13px] font-bold tabular-nums" data-testid="do-rd-last30" title={d.since ? `Since ${d.since}` : undefined}>
      {d.new === null ? MISSING : (
        <Link href={referringDomainsHref("new")} className={cn("rounded text-good-ink-strong hover:underline", FOCUS)} aria-label={`${formatExact(d.new)} new referring domains. Open the New tab`} data-testid="do-rd-new">+{formatCompact(d.new)} new</Link>
      )}
      <span aria-hidden> · </span>
      {d.lost === null ? MISSING : (
        <Link href={referringDomainsHref("lost")} className={cn("rounded text-poor-ink hover:underline", FOCUS)} aria-label={`${formatExact(d.lost)} lost referring domains. Open the Lost tab`} data-testid="do-rd-lost">{MINUS}{formatCompact(d.lost)} lost</Link>
      )}
      {" "}<span className="font-medium text-text-faint">linking sites, last 30 days</span>
    </p>
  )
}

/** "Link text mix": one 100% bar of linking-site share by anchor type. Only PEEKED from the cache: when it is not there, a line says where to get it. */
export function AnchorMix({ anchorMix }) {
  const { status, data } = anchorMix
  const heading = <div className="mb-2 text-[13px] font-bold">Link text mix (share of linking sites)</div>
  if (status === "loading") return <div>{heading}<Skel className="h-3.5 w-full rounded-[6px]" /></div>
  if (status === "error") return <div>{heading}<p className="m-0 text-[12px] text-text-faint" data-testid="do-anchor-mix-error">The link text mix is unavailable right now.</p></div>
  if (status === "uncached" || !data) {
    return (
      <div>
        {heading}
        <p className="m-0 text-[12px] text-text-faint" data-testid="do-anchor-mix-empty">
          <Link href={ANCHORS} className={cn("rounded font-bold text-indigo hover:text-indigo-hover", FOCUS)}>Open Anchors to analyse your anchor mix</Link>
        </p>
      </div>
    )
  }
  const summary = data.segments.map((s) => `${s.label} ${formatPercent1(s.percent)}`).join(", ")
  return (
    <Link href={ANCHORS} className={cn("block rounded-lg", FOCUS)} aria-label={`Link text mix: ${summary}. Open Anchors`} data-testid="do-anchor-mix">
      {heading}
      <div className="flex h-3.5 w-full gap-0.5 overflow-hidden rounded-[6px] bg-track" role="img" aria-label={`Link text mix: ${summary}`}>
        {data.segments.map((s) => <div key={s.key} className="h-full" style={{ width: `${s.percent}%`, backgroundColor: s.color }} title={`${s.label}: ${formatPercent1(s.percent)}`} data-testid="do-anchor-segment" data-type={s.key} />)}
      </div>
      <ul className="m-0 mt-2 flex list-none flex-wrap gap-x-3 gap-y-1 p-0 text-[12px] text-text-soft">
        {data.segments.map((s) => (
          <li key={s.key} className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-[2px]" style={{ backgroundColor: s.color }} aria-hidden />
            {s.label} <span className="tabular-nums">{formatPercent1(s.percent)}</span>
          </li>
        ))}
      </ul>
    </Link>
  )
}

/**
 * "Backlink health" on the Domain Overview: a short summary of the backlink profile, from the SAME backlinks response the cards above
 * already use (so it costs no extra request), with a link to the full Backlink Overview page. Every tile opens the page that shows its
 * numbers; the last-30-days line and the link text mix come from the hub. `summary` is mapBacklinkSummary() of the backlinks section.
 */
export default function BacklinksCard({ state, summary: s, last30, anchorMix }) {
  const empty = s?.hasBacklinks === false
  const dofollow = s?.derived.dofollowDomainsPercent ?? null
  const since = s?.age?.short ? `profile ${s.age.short.charAt(0).toLowerCase()}${s.age.short.slice(1)}` : null

  return (
    <OverviewCard
      title="Backlink health"
      description={["Off-page summary", since].filter(Boolean).join(" · ")}
      action={<RdLast30 last30={last30} />}
      footer={state?.status === "success" && !empty ? <FooterLink href={BACKLINK_OVERVIEW_HREF} testId="do-backlinks-link">Full backlink overview</FooterLink> : null}
    >
      <SectionBoundary state={state} skeleton={<Skeleton />} empty={empty} emptyMessage="No backlinks found for this domain yet.">
        <div className="flex flex-col gap-3.5" data-testid="do-backlinks">
          <div className="grid gap-2.5" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(150px, 100%), 1fr))" }}>
            <Stat label="Domain rank" value={formatCompact(s?.rank ?? null)} exact={formatExact(s?.rank ?? null)} caption="out of 1,000" href={BACKLINK_OVERVIEW_HREF} linkLabel="Open the Backlink Overview" testId="do-bl-rank" />
            <Stat label="Spam score" value={s?.spam.score ?? MISSING} caption="out of 100" href={referringDomainsHref("toxic")} linkLabel="Open the high-spam referring domains" testId="do-bl-spam">
              {s?.spam.band ? <span className={cn("rounded-md px-1.5 py-0.5 text-[11px] font-semibold", BAND_STYLE[s.spam.band.key])} data-band={s.spam.band.key}>{s.spam.band.label}</span> : null}
            </Stat>
            <Stat label="Linking pages" value={formatCompact(s?.totals.referringPages)} exact={formatExact(s?.totals.referringPages)} caption={s?.totals.referringIps === null || s?.totals.referringIps === undefined ? MISSING : `from ${formatCompact(s.totals.referringIps)} IPs`} href={BACKLINKS_LIST} linkLabel="Open the Backlinks list" testId="do-bl-pages" />
            <Stat
              label="Dofollow sites"
              value={dofollow === null ? MISSING : formatPercent1(dofollow)}
              caption={s?.derived.dofollowDomains === null || s?.derived.dofollowDomains === undefined ? MISSING : `${formatExact(s.derived.dofollowDomains)} of ${formatExact(s.totals.referringDomains)} sites`}
              href={REFERRING_DOMAINS}
              linkLabel="Open Referring Domains"
              testId="do-bl-dofollow"
            />
            <Stat
              label="Broken backlinks"
              value={formatCompact(s?.totals.brokenBacklinks)}
              exact={formatExact(s?.totals.brokenBacklinks)}
              tone={(s?.totals.brokenBacklinks ?? 0) > 0 ? "bad" : null}
              caption={s?.derived.brokenBacklinksPercent === null || s?.derived.brokenBacklinksPercent === undefined ? MISSING : `${formatPercent1(s.derived.brokenBacklinksPercent)} of links`}
              href={BROKEN_BACKLINKS}
              linkLabel="Open the broken backlinks"
              testId="do-bl-broken"
            />
          </div>

          <AnchorMix anchorMix={anchorMix} />
        </div>
      </SectionBoundary>
    </OverviewCard>
  )
}
