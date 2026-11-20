"use client"

import Link from "next/link"
import { AlertTriangle, Search, Sparkles } from "lucide-react"
import { StatBox, StatGrid } from "@/components/ui/stat-box"
import { EMPTY_ANCHOR_LABEL } from "@/lib/anchors/anchorConfig"
import { cn } from "@/lib/utils"
import OverviewCard from "../domain-overview/OverviewCard"
import { SectionBoundary, Skel } from "../domain-overview/SectionState"
import { MISSING, formatCompact, formatExact, formatPercent1 } from "../domain-overview/format"
import { backlinksHref } from "./backlinksHref"
import { VERDICT_LABEL, anchorVerdict, isSpamRow, mixLabel } from "./anchorMix"

const FOCUS = "focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40"
export const DISAVOW_HREF = "/app/referring-domains?tab=toxic"
const VERDICT_TONE = { too_high: "text-poor-ink", too_low: "text-fair-ink", ok: "text-good-ink-strong" }

/**
 * The five key-number boxes (design reference "Anchors"): how many anchors, then the share of Naked URL, Branded and Phrases against their
 * typical range, then the spammy anchors. A box is a filter for the cloud below; the one applied is bordered and tagged "Showing".
 */
const KPI_TYPES = [
  { key: "naked_url", label: "Naked URL", sub: "Just your web address", accent: "var(--accent-violet)" },
  { key: "branded", label: "Branded", sub: "Your brand name", accent: "var(--indigo)" },
  { key: "other", label: "Phrases", sub: "Descriptive words", accent: "var(--muted-pill)" },
]
export function AnchorKpis({ profile, rows, spam, total, typeFilter, onType }) {
  if (profile.status === "loading") return <StatGrid label="Key numbers">{Array.from({ length: 5 }, (_, i) => <Skel key={i} className="h-[118px] rounded-stat" />)}</StatGrid>
  if (profile.status !== "success") return null
  return (
    <StatGrid label="Key numbers" className="[&>*]:min-w-0" testId="an-kpis">
      <StatBox testId="an-kpi-total" label="Anchors" value={typeof total === "number" ? <span title={formatExact(total)}>{formatCompact(total)}</span> : MISSING} sub="Different link texts" accent="var(--ink)" />
      {KPI_TYPES.map((t) => {
        const r = rows.find((x) => x.key === t.key)
        const active = typeFilter === t.key
        return (
          <StatBox
            key={t.key}
            testId={`an-kpi-${t.key}`}
            label={t.label}
            value={r ? formatPercent1(r.percent) : MISSING}
            delta={r?.verdict ? `${VERDICT_LABEL[r.verdict]} · typical ${r.range[0]}–${r.range[1]}%` : null}
            deltaClassName={r?.verdict ? VERDICT_TONE[r.verdict] : undefined}
            sub={t.sub}
            accent={t.accent}
            pressed={active}
            tag={active ? "Showing" : undefined}
            onClick={() => onType(t.key)}
          />
        )
      })}
      <StatBox
        testId="an-kpi-spam"
        label="Spammy anchors"
        value={spam ? formatExact(spam.count) : "0"}
        valueClassName={spam ? "text-poor-ink" : undefined}
        sub={spam ? `From about ${formatCompact(spam.sites)} sites` : "None found"}
        accent="var(--poor)"
        pressed={typeFilter === "spam"}
        tag={typeFilter === "spam" ? "Showing" : undefined}
        onClick={spam ? () => onType("spam") : undefined}
      />
    </StatGrid>
  )
}

/** "Your anchor mix": a 100% bar of the types, then each type against its typical range with a verdict, then the advice. */
export function AnchorMix({ profile, rows, advice, typeFilter, onType }) {
  return (
    <OverviewCard title="Your anchor mix" description="Share of linking sites using each kind of anchor · click a type to filter the cloud" testId="an-mix">
      <SectionBoundary state={profile} skeleton={<div className="space-y-3"><Skel className="h-14 w-full rounded-[14px]" />{[0, 1, 2, 3].map((i) => <Skel key={i} className="h-10 w-full" />)}</div>} empty={rows.length === 0} emptyMessage="No anchors found for this domain yet.">
        <div className="flex h-14 w-full gap-0.5 overflow-hidden rounded-[14px]" role="img" aria-label={`Anchor mix: ${rows.map((r) => `${r.label} ${formatPercent1(r.percent)}`).join(", ")}`} data-testid="an-mix-bar">
          {rows.filter((r) => r.percent > 0).map((r) => (
            <button key={r.key} type="button" onClick={() => onType(r.key)} className={cn("flex h-full min-w-[6px] items-center overflow-hidden whitespace-nowrap px-3 text-[13px] font-extrabold text-white transition-opacity", FOCUS, typeFilter && typeFilter !== r.key && "opacity-35")} style={{ width: `${r.percent}%`, background: r.color }} title={`${r.label}: ${formatPercent1(r.percent)}`} aria-label={`Show ${r.label} anchors`}>
              {r.percent >= 12 ? `${r.label} ${formatPercent1(r.percent)}` : null}
            </button>
          ))}
        </div>

        <div className="-mx-1 mt-4 overflow-x-auto">
          <table className="w-full min-w-[640px] text-[13px]" data-testid="an-mix-table">
            <thead>
              <tr className="border-b border-line text-left text-[11px] font-extrabold uppercase tracking-[0.05em] text-text-faint">
                <th scope="col" className="px-1 py-2">Type</th>
                <th scope="col" className="px-2 py-2">Yours</th>
                <th scope="col" className="w-[45%] px-2 py-2">Yours vs typical range</th>
                <th scope="col" className="px-2 py-2">Verdict</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.key} className={cn("cursor-pointer border-b border-line-row last:border-0 hover:bg-row-hover", typeFilter === r.key && "bg-group-open")} onClick={() => onType(r.key)} data-testid="an-mix-row" data-type={r.key} data-verdict={r.verdict}>
                  <th scope="row" className="px-1 py-3 text-left font-normal">
                    <button type="button" onClick={(e) => { e.stopPropagation(); onType(r.key) }} aria-pressed={typeFilter === r.key} className={cn("flex items-start gap-3 rounded text-left", FOCUS)}>
                      <span className="mt-1 size-3 shrink-0 rounded-[4px]" style={{ background: r.color }} aria-hidden />
                      <span><span className="block text-[13px] font-extrabold">{r.label}</span><span className="block text-[11px] text-text-faint">{r.example}</span></span>
                    </button>
                  </th>
                  <td className="px-2 py-3 text-[15px] font-extrabold tabular-nums">{formatPercent1(r.percent)}</td>
                  <td className="px-2 py-3">
                    <div className="relative h-3.5 rounded-[7px] bg-track" role="img" aria-label={`${formatPercent1(r.percent)}; typical ${r.range[0]}–${r.range[1]}%`}>
                      <span className="absolute inset-y-0 box-border rounded-[7px] border border-dashed border-good bg-[#D9F5E9] dark:bg-good-surface" style={{ left: `${r.range[0]}%`, width: `${r.range[1] - r.range[0]}%` }} aria-hidden />
                      <span className="absolute -top-[3px] h-5 w-1.5 rounded-[3px] ring-2 ring-card" style={{ left: `calc(${Math.min(100, Math.max(0, r.percent))}% - 3px)`, background: r.color }} aria-hidden />
                    </div>
                  </td>
                  <td className={cn("px-2 py-3 text-[12px] font-extrabold", VERDICT_TONE[r.verdict])}>{VERDICT_LABEL[r.verdict]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="m-0 mt-3 flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[12px] text-text-soft">
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-[18px] rounded-[5px] border border-dashed border-good bg-[#D9F5E9] dark:bg-good-surface" aria-hidden />Typical range for a natural profile (rule of thumb, not a Google number)</span>
          <span>Scale 0–100%</span>
        </p>
        {advice ? (
          <p className="m-0 mt-4 flex items-start gap-2 rounded-[12px] border border-info-border bg-info-surface p-3 text-[13px] leading-[1.5] text-[#1E40AF] dark:text-indigo" data-testid="an-mix-advice">
            <Sparkles className="mt-0.5 size-4 shrink-0" strokeWidth={2.2} aria-hidden />{advice}
          </p>
        ) : null}
      </SectionBoundary>
    </OverviewCard>
  )
}

/** The red banner: how many spammy anchors, with "Show them" (filters the cloud) and "Disavow sites". */
export function SpamBanner({ spam, onShow }) {
  if (!spam) return null
  return (
    <section className="flex flex-wrap items-center gap-3.5 rounded-[18px] border border-poor-border bg-poor-surface-soft px-[18px] py-4" aria-label="Spammy anchors" data-testid="an-spam">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-[12px] bg-poor-ink text-white" aria-hidden><AlertTriangle className="size-5" strokeWidth={2.2} /></span>
      <div className="min-w-[240px] flex-1">
        <p className="m-0 text-[15px] font-extrabold" data-testid="an-spam-title">{spam.title}</p>
        <p className="m-0 mt-0.5 text-[13px] text-text-soft">
          {spam.example ? <>Phrases like &ldquo;{spam.example.length > 40 ? `${spam.example.slice(0, 39)}…` : spam.example}&rdquo; </> : "These anchors "}
          come from sites with a high spam score, not real recommendations. Disavow those sites so Google ignores them.
        </p>
      </div>
      <div className="flex shrink-0 flex-wrap gap-2">
        <button type="button" onClick={onShow} className={cn("h-10 rounded-[12px] border border-poor-border bg-card px-3.5 text-[13px] font-bold text-poor-ink hover:bg-poor-surface-soft", FOCUS)} data-testid="an-spam-show">Show them</button>
        <Link href={DISAVOW_HREF} className={cn("inline-flex h-10 items-center rounded-[12px] bg-poor-ink px-3.5 text-[13px] font-bold text-white hover:opacity-90", FOCUS)} data-testid="an-spam-disavow">Disavow sites</Link>
      </div>
    </section>
  )
}

/** "All anchors": the cloud. Bigger = more linking sites; colour = type (red = spam). A click opens the anchor in the panel. */
export function AnchorCloud({ profile, cloud, query, onQuery, typeFilter, onClearType, selectedId, onSelect, onMore, colors }) {
  const filterLabel = typeFilter === "spam" ? "Spammy anchors" : typeFilter ? mixLabel(typeFilter) : null
  return (
    <OverviewCard
      title="All anchors"
      description="Bigger = more sites use it. Click one for details."
      action={(
        <label className="relative w-full max-w-xs">
          <span className="sr-only">Search anchors</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-faint" aria-hidden />
          <input value={query} onChange={(e) => onQuery(e.target.value)} placeholder="Search anchors" className="h-10 w-full rounded-[12px] border border-line bg-surface-subtle pl-9 pr-3 text-[13px] placeholder:text-text-faint focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40" data-testid="an-search" />
        </label>
      )}
      className="h-full"
      testId="an-cloud-card"
    >
      <SectionBoundary state={profile} skeleton={<div className="flex flex-wrap gap-2">{Array.from({ length: 10 }, (_, i) => <Skel key={i} className="h-10 w-40 rounded-[12px]" />)}</div>} empty={profile.rows?.length === 0} emptyMessage="No anchors found for this domain yet.">
        {filterLabel ? (
          <p className="m-0 mb-3 flex items-center gap-2 text-[13px]" data-testid="an-type-filter">
            Showing <span className="font-semibold">{filterLabel}</span>
            <button type="button" onClick={onClearType} className={cn("rounded font-bold text-indigo underline-offset-2 hover:underline", FOCUS)}>Show all</button>
          </p>
        ) : null}
        {cloud.items.length === 0 ? <p className="m-0 rounded-[14px] bg-surface-subtle px-4 py-5 text-center text-[14px] text-text-soft">No anchor matches.</p> : (
          <ul className="m-0 flex list-none flex-wrap gap-2 p-0" data-testid="an-cloud">
            {cloud.items.map(({ row, size, spam }) => {
              const color = colors[row.type] ?? "#64748b"
              const selected = row.id === selectedId
              const label = row.isEmpty ? EMPTY_ANCHOR_LABEL : row.anchor
              return (
                <li key={row.id} className="max-w-full">
                  <button
                    type="button"
                    onClick={() => onSelect(row.id)}
                    aria-pressed={selected}
                    className={cn("max-w-full rounded-[12px] border-2 px-4 py-1.5 text-left font-bold leading-tight transition-shadow", FOCUS, selected ? "border-transparent" : "border-transparent", row.isEmpty && "italic")}
                    style={spam ? { background: selected ? "var(--poor)" : "var(--poor-surface)", color: selected ? "#fff" : "var(--poor-ink)", fontSize: size } : { background: selected ? color : `${color}1f`, color: selected ? "#fff" : color, fontSize: size }}
                    title={`${label} · ${formatExact(row.referringDomains)} linking sites`}
                    data-testid="an-cloud-item"
                    data-type={row.type}
                    data-spam={spam ? "1" : "0"}
                  >
                    <span className="line-clamp-1 break-all">{label.length > 48 ? `${label.slice(0, 47)}…` : label}</span>
                    <span className="ml-1.5 align-middle text-[11px] font-medium opacity-80">{formatExact(row.referringDomains)}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[12px] text-text-faint">
          <span data-testid="an-cloud-count">Showing {formatExact(cloud.items.length)} of {formatExact(cloud.total)} anchors, by number of linking sites{profile.truncated ? ` (the top ${formatExact(profile.rows.length)} of ${formatExact(profile.total)})` : ""}</span>
          {cloud.total > cloud.items.length ? <button type="button" onClick={onMore} className={cn("rounded font-bold text-indigo hover:underline", FOCUS)} data-testid="an-cloud-more">Show more</button> : null}
        </div>
      </SectionBoundary>
    </OverviewCard>
  )
}

const TONE_BOX = {
  bad: "border-poor-border bg-poor-surface-soft text-poor-ink",
  warn: "border-fair-border bg-fair-surface-soft text-fair-ink",
  good: "border-good-border bg-good-surface text-good-ink-strong",
  neutral: "border-line bg-zebra text-foreground",
}

/** The panel beside the cloud: the chosen anchor's numbers, what it means, and the next step. */
export function AnchorDetail({ row, status, colors }) {
  if (!row) return <div className="rounded-section border border-dashed border-line-hover bg-card p-6 text-[14px] text-text-soft" data-testid="an-detail-empty">Click an anchor to see its details.</div>
  const spam = isSpamRow(row)
  const v = anchorVerdict(row)
  const label = row.isEmpty ? EMPTY_ANCHOR_LABEL : row.anchor
  const tile = (name, value, tone, testId) => (
    <div className="rounded-[12px] bg-zebra px-3 py-2.5" data-testid={testId}>
      <div className="text-[11px] text-text-faint">{name}</div>
      <div className={cn("mt-0.5 text-[16px] font-extrabold tabular-nums", tone === "bad" && "text-poor-ink")}>{value}</div>
    </div>
  )
  return (
    <section className="sticky top-4 rounded-[22px] border border-line bg-card p-5 shadow-popover" aria-label="Anchor details" data-testid="an-detail">
      <span className="inline-block rounded-full px-[9px] py-[3px] text-[11px] font-extrabold" style={spam ? { background: "var(--poor-surface)", color: "var(--poor-ink)" } : { background: `${colors[row.type] ?? "#64748b"}1f`, color: colors[row.type] ?? "#64748b" }} data-testid="an-detail-type">
        {spam ? "Spam" : mixLabel(row.type)}
      </span>
      <h2 className="m-0 mt-3 text-[18px] leading-[1.35]" data-testid="an-detail-anchor">{row.isEmpty ? label : `“${label}”`}</h2>
      <div className="mt-4 grid grid-cols-2 gap-2">
        {tile("Linking sites", formatCompact(row.referringDomains), null, "an-detail-sites")}
        {tile("Backlinks", formatCompact(row.backlinks), null, "an-detail-backlinks")}
        {tile("Dofollow", row.dofollowPercent === null ? MISSING : formatPercent1(row.dofollowPercent).replace(".0%", "%"), null, "an-detail-dofollow")}
        {tile("Broken", formatCompact(row.brokenBacklinks), (row.brokenBacklinks ?? 0) > 0 ? "bad" : null, "an-detail-broken")}
        {tile("Spam score", row.spamScore === null ? MISSING : `${row.spamScore}${row.spamBand ? ` · ${row.spamBand.label}` : ""}`, spam ? "bad" : null, "an-detail-spam")}
        {tile("First seen", row.firstSeen?.label ?? MISSING, null, "an-detail-first")}
      </div>
      <div className={cn("mt-4 rounded-[14px] border px-3.5 py-3 text-[13px]", TONE_BOX[v.tone])} data-testid="an-detail-verdict" data-tone={v.tone}>
        <p className="m-0 font-extrabold">{v.title}</p>
        <p className="m-0 mt-1 leading-[1.5] text-text-soft">{v.text}</p>
      </div>
      <Link
        href={v.action === "disavow" ? DISAVOW_HREF : backlinksHref(row, status)}
        className={cn("mt-4 inline-flex h-9 items-center rounded-[10px] bg-ink px-3 text-[12px] font-bold text-white hover:bg-ink-hover", FOCUS)}
        data-testid="an-detail-action"
      >
        {v.action === "disavow" ? "Go to disavow" : "See these backlinks"}
      </Link>
    </section>
  )
}
