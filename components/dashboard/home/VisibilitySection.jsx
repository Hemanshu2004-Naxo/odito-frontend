"use client"

import { useState } from "react"
import Link from "next/link"
import { AlertCircle, AlertTriangle } from "lucide-react"
import { StatBox, StatGrid } from "@/components/ui/stat-box"
import { SegmentedControl } from "@/components/ui/segmented-control"
import { changeTextClass } from "@/lib/score-tone"
import { cn } from "@/lib/utils"
import { CardFooterLink, Dot, EmptyNote, GridLines, PlainCard } from "./parts"
import { areaPath, formatCompact, formatInt, isNum, linePath } from "./homeData"

const POSITION_COLORS = ["#16A34A", "#16A34A", "#16A34A", "#0A86A0", "#7286F5", "#7286F5"]

function pct(change) {
  if (!change || !isNum(change.percent)) return null
  return `${change.percent > 0 ? "↑" : "↓"} ${Math.abs(change.percent).toFixed(1)}% ${change.basis ?? ""}`.trim()
}

/**
 * Reference "Rankings, traffic & backlinks". Everything comes from the Domain
 * Overview data the server already stores (database-first reads: opening the
 * Dashboard never asks DataForSEO for anything).
 *
 * @param {{ domain: string|null, market: string|null, updatedAt: string|null, vm: any, issues: any, topPages: any,
 *   summary: any, anchorMix: any, last30: any, loading: boolean }} props
 */
export function VisibilitySection({ domain, market, updatedAt, vm, issues, topPages, summary, anchorMix, last30, loading }) {
  const [tab, setTab] = useState("traffic")
  const k = vm.kpis
  const nothing = !loading && !vm.hasRankingData && !summary
  const meta = [domain, market, updatedAt ? `updated ${updatedAt}` : null, "estimates from DataForSEO"].filter(Boolean).join(" · ")

  return (
    <section id="visibility" aria-labelledby="vis-h" className="flex flex-col gap-[18px]">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 id="vis-h" className="m-0 text-[20px]">Rankings, traffic &amp; backlinks</h2>
          <span className="text-[13px] text-text-faint">{meta}</span>
        </div>
        <Link href="/app/domain-overview" className="inline-flex h-10 items-center gap-2 rounded-control bg-ink px-3.5 text-[13px] font-bold text-white hover:bg-ink-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40">
          Domain overview <span aria-hidden="true">→</span>
        </Link>
      </div>

      {nothing ? (
        <EmptyNote href="/app/domain-overview" cta="Open Domain overview">No search or backlink data is stored for this project yet. Open Domain overview to load it.</EmptyNote>
      ) : (
        <>
          <StatGrid min={140} label="Search and backlink numbers">
            <StatBox label="Organic traffic" value={formatCompact(k.traffic)} unit="/mo" href="/app/traffic-history" accent={k.trafficChange?.direction === "down" ? "#B91C1C" : "#0B1E4B"}
              delta={pct(k.trafficChange) ?? "Estimated visits from Google"} deltaClassName={isNum(k.trafficChange?.percent) ? changeTextClass(k.trafficChange.percent > 0) : "text-text-soft"} />
            <StatBox label="Organic keywords" value={formatCompact(k.keywords)} href="/app/organic-keywords" accent={k.keywordsChange?.direction === "down" ? "#B91C1C" : "#0B1E4B"}
              delta={pct(k.keywordsChange) ?? "In Google's top 100"} deltaClassName={isNum(k.keywordsChange?.percent) ? changeTextClass(k.keywordsChange.percent > 0) : "text-text-soft"} />
            <StatBox label="Traffic value" value={isNum(k.trafficValue) ? `$${formatCompact(k.trafficValue)}` : "—"} unit="/mo" href="/app/traffic-history" accent="#4A5064" delta="Cost to buy as ads" />
            <StatBox label="Domain rank" value={formatInt(k.domainRank)} unit="/1000" href="/app/backlinks/overview" accent="#4A5064" delta="Link strength score" />
            <StatBox label="Backlinks" value={formatCompact(k.backlinks)} href="/app/backlinks/list" accent={summary?.derived?.brokenBacklinksPercent > 10 ? "#B91C1C" : "#4A5064"}
              delta={isNum(summary?.totals?.brokenBacklinks) ? `${formatInt(summary.totals.brokenBacklinks)} broken (${(summary.derived?.brokenBacklinksPercent ?? 0).toFixed(1)}%)` : "Links to your site"}
              deltaClassName={summary?.derived?.brokenBacklinksPercent > 10 ? "text-poor-ink" : "text-text-soft"} />
            <StatBox label="Linking sites" value={formatCompact(k.referringDomains)} href="/app/referring-domains" accent="#4A5064"
              delta={last30 && (isNum(last30.new) || isNum(last30.lost)) ? `+${formatInt(last30.new)} new · −${formatInt(last30.lost)} lost` : "Referring domains"} />
          </StatGrid>

          <FixFirst issues={issues} />

          <div className="grid gap-5" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(400px, 100%), 1fr))" }}>
            <TrendCard trend={vm.trend} tab={tab} setTab={setTab} />
            <PositionsCard positions={vm.positions} movement={vm.movement} total={k.keywords} />
          </div>

          <div className="grid gap-5" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(400px, 100%), 1fr))" }}>
            <TopKeywordsCard topKeywords={vm.topKeywords} total={k.keywords} />
            <TopPagesCard topPages={topPages} />
          </div>

          <CompetitorsCard rows={vm.competitors} ourTraffic={k.traffic} ourKeywords={k.keywords} domain={domain} />

          <BacklinksCard summary={summary} anchorMix={anchorMix} />
        </>
      )}
    </section>
  )
}

function FixFirst({ issues }) {
  const list = issues?.issues ?? []
  if (issues?.pending?.length && list.length === 0) return null
  return (
    <PlainCard title="Fix first" aside={<span className="text-[12px] text-text-faint">{list.length ? `${list.length} problem${list.length === 1 ? "" : "s"} found in your search and link data` : "Nothing urgent found in your search and link data"}</span>}>
      {list.length > 0 && (
        <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
          {list.map((i) => {
            const bad = i.severity === "critical"
            return (
              <li key={i.id} className={cn("flex flex-wrap items-center gap-3 rounded-lg border px-3.5 py-3", bad ? "border-poor-border bg-poor-surface-soft" : "border-fair-border bg-fair-surface-soft")}>
                <span aria-hidden="true" className={cn("flex size-[30px] flex-none items-center justify-center rounded-full bg-card", bad ? "text-poor-ink" : "text-fair-ink")}>
                  {bad ? <AlertCircle className="size-4" strokeWidth={2.2} /> : <AlertTriangle className="size-4" strokeWidth={2.2} />}
                </span>
                <span className="flex min-w-[220px] flex-1 flex-col gap-0.5">
                  <span className="text-[14px] font-bold">{i.title}</span>
                  <span className="text-[12px] text-text-soft">{i.why}</span>
                </span>
                {i.cta?.href && (
                  <Link href={i.cta.href} className="inline-flex h-[34px] items-center gap-1.5 whitespace-nowrap rounded-md border border-line bg-card px-3 text-[12px] font-bold text-foreground hover:border-line-hover">
                    {i.cta.label}
                  </Link>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </PlainCard>
  )
}

function TrendCard({ trend, tab, setTab }) {
  const isKw = tab === "keywords"
  const values = trend.map((t) => (isKw ? t.count : t.etv))
  const known = values.filter(isNum)
  const max = known.length ? Math.max(...known) : 0
  const first = trend[0]
  const last = trend[trend.length - 1]
  const labels = trend.length ? [0, 0.25, 0.5, 0.75, 1].map((f) => trend[Math.round(f * (trend.length - 1))]?.label ?? "") : []
  return (
    <PlainCard
      title={isKw ? "Ranking keywords: last 12 months" : "Organic traffic: last 12 months"}
      subtitle={isKw ? "Keywords in Google top 100, by month" : "Estimated monthly visits from Google"}
      aside={<SegmentedControl size="sm" label="Metric" value={tab} onChange={setTab} options={[{ value: "traffic", label: "Traffic" }, { value: "keywords", label: "Keywords" }]} />}
    >
      {trend.length < 2 ? (
        <EmptyNote href="/app/traffic-history" cta="Open Traffic">No monthly history stored yet.</EmptyNote>
      ) : (
        <>
          <div className="flex gap-2">
            <div className="flex w-9 flex-col justify-between pt-1 pb-0.5 text-right text-[11px] text-text-faint" aria-hidden="true">
              <span>{formatCompact(max)}</span><span>{formatCompact(max / 2)}</span><span>0</span>
            </div>
            <svg width="100%" height="200" viewBox="0 0 600 200" preserveAspectRatio="none" role="img"
              aria-label={`${isKw ? "Ranking keywords" : "Estimated organic traffic"} went from ${formatCompact(isKw ? first.count : first.etv)} in ${first.label} to ${formatCompact(isKw ? last.count : last.etv)} in ${last.label}`}>
              <GridLines w={600} ys={[10, 100, 190]} />
              <path d={areaPath(values, 600, 200, { max, top: 10, bottom: 10 })} fill={isKw ? "var(--indigo-surface)" : "var(--good-surface-strong)"} />
              <path d={linePath(values, 600, 200, { max, top: 10, bottom: 10 })} fill="none" stroke={isKw ? "#4256D6" : "#16A34A"} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            </svg>
          </div>
          <div className="flex justify-between pl-11 text-[11px] text-text-faint" aria-hidden="true">{labels.map((l, i) => <span key={`${l}-${i}`}>{l}</span>)}</div>
        </>
      )}
      <CardFooterLink href="/app/traffic-history">Traffic history</CardFooterLink>
    </PlainCard>
  )
}

function PositionsCard({ positions, movement, total }) {
  const buckets = positions.buckets.filter((b) => b.label)
  const max = Math.max(1, ...buckets.map((b) => b.value ?? 0))
  const moves = [
    ["New", movement.new, true], ["Improved", movement.improved, true], ["Declined", movement.declined, false], ["Lost", movement.lost, false],
  ]
  return (
    <PlainCard title="Where your keywords rank"
      subtitle={isNum(total) ? `${formatInt(total)} keywords by Google position${positions.top10 ? ` · ${formatInt(positions.top10.count)} in the top 10` : ""}` : "Keywords by Google position"}>
      <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
        {buckets.map((b, i) => (
          <li key={b.key} className="grid items-center gap-2.5 text-[13px]" style={{ gridTemplateColumns: "62px minmax(0,1fr) 34px" }}>
            <span className="font-semibold text-text-soft">{b.label}</span>
            <span className="block h-[18px] rounded-[5px] bg-track"><span className="block h-[18px] rounded-[5px]" style={{ width: `${Math.max(2, Math.round(((b.value ?? 0) / max) * 100))}%`, background: POSITION_COLORS[i] ?? "#7286F5" }} /></span>
            <strong className="text-right">{formatInt(b.value)}</strong>
          </li>
        ))}
      </ul>
      <div className="grid grid-cols-4 gap-2 border-t border-line-row pt-3">
        {moves.map(([label, v, good]) => (
          <div key={label} className={cn("flex flex-col gap-0.5 rounded-control p-2.5", good ? "bg-good-surface-strong" : "bg-poor-surface")}>
            <span className={cn("text-[11px] font-bold", good ? "text-good-ink-strong" : "text-poor-ink")}>{label}</span>
            <span className="text-[22px] font-extrabold tracking-[-0.03em]">{formatInt(v)}</span>
          </div>
        ))}
      </div>
      {[movement.new, movement.improved, movement.declined, movement.lost].every(isNum) && (
        <span className="text-[12px] text-text-soft">
          This month: {movement.new} new and {movement.improved} improved, {movement.declined} declined and {movement.lost} lost (net {movement.new + movement.improved - movement.declined - movement.lost >= 0 ? "+" : "−"}{Math.abs(movement.new + movement.improved - movement.declined - movement.lost)}).
        </span>
      )}
      <CardFooterLink href="/app/organic-keywords">All keywords</CardFooterLink>
    </PlainCard>
  )
}

const TH = "px-1 py-2 text-left text-[11px] font-bold uppercase tracking-[0.05em] text-text-faint"
const TD = "px-1 py-[11px]"

function TopKeywordsCard({ topKeywords, total }) {
  const rows = topKeywords?.rows ?? []
  return (
    <PlainCard title="Top keywords" subtitle="Keywords that bring the most estimated traffic">
      {rows.length === 0 ? <EmptyNote>No ranked keywords stored yet.</EmptyNote> : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] text-[13px]">
            <caption className="sr-only">Top keywords by estimated traffic</caption>
            <thead><tr className="border-b border-line"><th scope="col" className={TH}>Keyword</th><th scope="col" className={cn(TH, "w-[70px]")}>Position</th><th scope="col" className={cn(TH, "w-[60px]")}>Volume</th><th scope="col" className={cn(TH, "w-10")}>KD</th><th scope="col" className={cn(TH, "w-14")}>Traffic</th></tr></thead>
            <tbody>
              {rows.slice(0, 5).map((r) => {
                const ch = r.change
                const isNew = ch?.kind === "new"
                const delta = ch?.kind === "up" ? ch.amount : ch?.kind === "down" ? -ch.amount : null
                return (
                  <tr key={`${r.keyword}-${r.path}`} className="border-b border-line-row">
                    <td className={cn(TD, "max-w-0")}><span className="flex min-w-0 flex-col gap-px"><strong className="truncate">{r.keyword}</strong>{r.path && <span className="truncate text-[11px] text-indigo">{r.path}</span>}</span></td>
                    <td className={TD}><span className="flex items-center gap-1"><strong>{r.position ?? "—"}</strong>
                      {isNew ? <span className="rounded-[5px] bg-indigo-surface px-[5px] py-px text-[10px] font-extrabold text-indigo">NEW</span>
                        : delta ? <span className={cn("rounded-[5px] px-[5px] py-px text-[10px] font-extrabold", delta > 0 ? "bg-good-surface-strong text-good-ink-strong" : "bg-poor-surface text-poor-ink")}>{delta > 0 ? "▲" : "▼"}{Math.abs(delta)}</span> : null}</span></td>
                    <td className={TD}>{formatCompact(r.volume)}</td>
                    <td className={TD}>{r.difficulty ?? "—"}</td>
                    <td className={TD}><strong>{formatCompact(r.traffic)}</strong></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      <CardFooterLink href="/app/organic-keywords">{isNum(total) ? `All ${formatInt(total)} keywords` : "All keywords"}</CardFooterLink>
    </PlainCard>
  )
}

function TopPagesCard({ topPages }) {
  const rows = topPages?.rows ?? []
  const pinned = rows.find((r) => r.pinned)
  return (
    <PlainCard title="Top pages" subtitle="Pages that bring the most estimated traffic">
      {rows.length === 0 ? <EmptyNote>{topPages?.status === "loading" ? "Loading stored pages…" : "No page data stored yet."}</EmptyNote> : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] text-[13px]">
            <caption className="sr-only">Top pages by estimated traffic</caption>
            <thead><tr className="border-b border-line"><th scope="col" className={TH}>Page</th><th scope="col" className={cn(TH, "w-[92px]")}>Status</th><th scope="col" className={cn(TH, "w-[60px]")}>Traffic</th><th scope="col" className={cn(TH, "w-[70px]")}>Linking sites</th></tr></thead>
            <tbody>
              {rows.map((r) => {
                const ok = !r.pinned && (r.statusCode ?? 200) < 400
                return (
                  <tr key={r.id ?? r.address} className="border-b border-line-row">
                    <td className={cn(TD, "max-w-0")}><span className="flex min-w-0 flex-col gap-px"><strong className="truncate" title={r.heading}>{r.heading}</strong><span className="truncate text-[11px] text-indigo">{r.address}</span></span></td>
                    <td className={TD}><span className={cn("whitespace-nowrap rounded-full px-2 py-[3px] text-[11px] font-extrabold", ok ? "bg-good-surface-strong text-good-ink-strong" : "bg-poor-surface text-poor-ink")}>{r.statusLabel ?? (ok ? "OK" : "Error")}</span></td>
                    <td className={TD}>{formatCompact(r.traffic)}</td>
                    <td className={TD}>{formatCompact(r.referringDomains)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      {pinned && isNum(pinned.referringDomains) && (
        <span className="text-[12px] text-text-soft">{pinned.address} has {formatInt(pinned.referringDomains)} linking sites but returns a {pinned.statusCode} error, so that link value is lost.</span>
      )}
      <CardFooterLink href="/app/backlinks/top-pages">All pages</CardFooterLink>
    </PlainCard>
  )
}

function CompetitorsCard({ rows, ourTraffic, ourKeywords, domain }) {
  const list = rows ?? []
  const ahead = list.filter((c) => isNum(c.theirTotalTraffic) && isNum(ourTraffic) && c.theirTotalTraffic > ourTraffic).length
  return (
    <PlainCard title="Your competitors"
      subtitle={list.length ? `${list.length} competitors · ${ahead} ahead of you, ${list.length - ahead} behind` : "Sites competing for the same keywords"}
      aside={<Link href="/app/competitors" className="text-[13px] font-bold text-indigo hover:text-indigo-hover">+ Add competitor</Link>}>
      {list.length === 0 ? <EmptyNote href="/app/competitors" cta="Open Competitors">No competitor data stored yet.</EmptyNote> : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-[13px]">
            <caption className="sr-only">Your site compared with competitors</caption>
            <thead><tr className="border-b border-line"><th scope="col" className={TH}>Competitor</th><th scope="col" className={cn(TH, "w-[190px]")}>Compared with you</th><th scope="col" className={cn(TH, "w-[90px]")}>Traffic</th><th scope="col" className={cn(TH, "w-[90px]")}>Keywords</th><th scope="col" className={cn(TH, "w-[90px]")}>Shared keywords</th></tr></thead>
            <tbody>
              <tr className="border-b border-line-row bg-zebra">
                <td className={TD}><span className="flex flex-col gap-px"><strong>You</strong><span className="text-[11px] text-text-faint">{domain}</span></span></td>
                <td className={TD}><span className="rounded-full bg-meter-track px-2 py-0.5 text-[11px] font-extrabold text-text-soft">Your site</span></td>
                <td className={TD}><strong>{formatCompact(ourTraffic)}</strong></td><td className={TD}>{formatCompact(ourKeywords)}</td><td className={TD}>—</td>
              </tr>
              {list.map((c) => {
                const isAhead = isNum(c.theirTotalTraffic) && isNum(ourTraffic) && c.theirTotalTraffic > ourTraffic
                const ratio = isNum(c.theirTotalTraffic) && isNum(ourTraffic) && ourTraffic > 0 && c.theirTotalTraffic > 0
                  ? (isAhead ? c.theirTotalTraffic / ourTraffic : ourTraffic / c.theirTotalTraffic) : null
                return (
                  <tr key={c.domain} className="border-b border-line-row">
                    <td className={TD}><strong>{c.domain}</strong></td>
                    <td className={TD}><span className="flex flex-col items-start gap-[3px]">
                      <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-extrabold", isAhead ? "bg-poor-surface text-poor-ink" : "bg-good-surface-strong text-good-ink-strong")}>{isAhead ? "↑ Ahead of you" : "↓ Behind you"}</span>
                      {ratio && <span className="text-[11px] text-text-soft">{isAhead ? `${ratio.toFixed(ratio >= 10 ? 0 : 1)}× your traffic` : `You have ${ratio.toFixed(ratio >= 10 ? 0 : 1)}× their traffic`}</span>}
                    </span></td>
                    <td className={TD}><strong>{formatCompact(c.theirTotalTraffic)}</strong></td>
                    <td className={TD}>{formatCompact(c.theirTotalKeywords)}</td>
                    <td className={TD}>{formatCompact(c.sharedKeywords)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      <CardFooterLink href="/app/competitors">Compare competitors</CardFooterLink>
    </PlainCard>
  )
}

const BL_LINKS = [["Backlink overview", "/app/backlinks/overview"], ["Backlinks", "/app/backlinks/list"], ["Anchors", "/app/backlinks/anchors"], ["Linking sites", "/app/referring-domains"], ["Top linked pages", "/app/backlinks/top-pages"]]

function BacklinksCard({ summary, anchorMix }) {
  if (!summary) return null
  const t = summary.totals ?? {}
  const d = summary.derived ?? {}
  const s = summary.summary ?? summary
  const spam = s.spam ?? {}
  const spamLabel = typeof spam.band === "string" ? spam.band : spam.band?.label
  const tiles = [
    { l: "Domain rank", v: formatInt(s.rank), sub: "out of 1,000", href: "/app/backlinks/overview" },
    { l: "Spam score", v: formatInt(spam.score), sub: "out of 100", tag: spamLabel, href: "/app/referring-domains?tab=toxic" },
    { l: "Linking pages", v: formatCompact(t.referringPages), sub: isNum(t.referringIps) ? `from ${formatInt(t.referringIps)} IPs` : null, href: "/app/backlinks/list" },
    { l: "Dofollow sites", v: isNum(d.dofollowDomainsPercent) ? `${d.dofollowDomainsPercent.toFixed(1)}%` : "—", sub: isNum(d.dofollowDomains) && isNum(t.referringDomains) ? `${formatInt(d.dofollowDomains)} of ${formatInt(t.referringDomains)} sites` : null, href: "/app/referring-domains" },
    { l: "Broken backlinks", v: formatInt(t.brokenBacklinks), sub: isNum(d.brokenBacklinksPercent) ? `${d.brokenBacklinksPercent.toFixed(1)}% of links` : null, bad: (d.brokenBacklinksPercent ?? 0) > 10, href: "/app/backlinks/list?broken=true" },
  ]
  const countries = (summary.breakdowns?.countries?.entries ?? []).filter((c) => !c.isOthers).slice(0, 3)
  return (
    <PlainCard title="Off-page: backlinks" subtitle={`Quality and health of the links pointing to your site${s.age?.label ? ` · ${s.age.label}` : ""}`}>
      <div className="grid gap-2.5" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(150px, 100%), 1fr))" }}>
        {tiles.map((b) => (
          <Link key={b.l} href={b.href} className="flex flex-col gap-1 rounded-lg border border-line-subtle p-3 text-foreground transition-[transform,box-shadow] duration-200 hover:-translate-y-[3px] hover:shadow-lift motion-reduce:hover:translate-y-0">
            <span className="text-[12px] font-bold text-text-soft">{b.l}</span>
            <span className="flex flex-wrap items-baseline gap-1.5"><span className={cn("text-[24px] font-extrabold tracking-[-0.03em]", b.bad && "text-poor-ink")}>{b.v}</span>
              {b.tag && <span className="rounded-full bg-fair-surface px-[7px] py-0.5 text-[11px] font-extrabold text-fair-ink">{b.tag}</span>}</span>
            {b.sub && <span className="text-[11px] text-text-faint">{b.sub}</span>}
          </Link>
        ))}
      </div>
      <div className="grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(300px, 100%), 1fr))" }}>
        {anchorMix?.segments?.length > 0 && (
          <div className="flex flex-col gap-2">
            <span className="text-[13px] font-bold">Link text used (anchor mix)</span>
            <div className="flex h-3.5 gap-0.5 overflow-hidden rounded-[6px]" role="img" aria-label={`Anchor mix: ${anchorMix.segments.map((a) => `${a.label} ${a.percent.toFixed(1)}%`).join(", ")}`}>
              {anchorMix.segments.map((a) => <div key={a.key} style={{ flex: a.percent, background: a.color }} />)}
            </div>
            <div className="flex flex-wrap gap-3 text-[12px] text-text-soft">
              {anchorMix.segments.map((a) => <span key={a.key} className="flex items-center gap-[5px]"><Dot color={a.color} />{a.label} {a.percent.toFixed(1)}%</span>)}
            </div>
          </div>
        )}
        {countries.length > 0 && (
          <div className="flex flex-col gap-2">
            <span className="text-[13px] font-bold">Where linking sites are (known countries)</span>
            {countries.map((c) => (
              <div key={c.key} className="grid items-center gap-2.5 text-[12px]" style={{ gridTemplateColumns: "110px minmax(0,1fr) 46px" }}>
                <span className="truncate">{c.label}</span>
                <span className="block h-2.5 rounded-[4px] bg-track"><span className="block h-2.5 rounded-[4px] bg-teal" style={{ width: `${Math.min(100, c.percent ?? 0)}%` }} /></span>
                <strong className="text-right">{(c.percent ?? 0).toFixed(1)}%</strong>
              </div>
            ))}
          </div>
        )}
      </div>
      <nav aria-label="Off-page pages" className="flex flex-wrap gap-2">
        {BL_LINKS.map(([l, href]) => (
          <Link key={href} href={href} className="inline-flex h-[34px] items-center rounded-md border border-line px-3 text-[12px] font-bold text-foreground hover:border-line-hover">{l} →</Link>
        ))}
      </nav>
    </PlainCard>
  )
}
