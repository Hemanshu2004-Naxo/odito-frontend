"use client"

import { ExternalLink } from "lucide-react"
import { Button } from "@/components/ui/button"
import InfoHint from "../referring-domains/InfoHint"
import { formatDateTime } from "../referring-domains/format"
import { MISSING, formatExact } from "../domain-overview/format"
import { formatBidRange, formatCompetition, formatCpc, formatShare } from "./format"
import MonthlyVolumeChart from "./MonthlyVolumeChart"
import { SerpFeatureIcons, UrlCell } from "./cells"

export function Fact({ label, hint, children }) {
  return (
    <div className="min-w-0 rounded-[12px] border border-line bg-card px-3 py-2">
      <dt className="flex items-center gap-1 text-[12px] font-bold text-text-faint">{label}{hint ? <InfoHint label={label} text={hint} /> : null}</dt>
      <dd className="mt-0.5 min-w-0 text-[13px] font-bold tabular-nums">{children}</dd>
    </div>
  )
}

/**
 * Everything about one keyword that does not fit a table cell: its 12-month search volume, the ranking page's title and URL, how
 * contested the paid side is, the ranking page's backlink profile, and a button to see the results in Google. A figure the provider
 * did not send is "—".
 */
export default function ExpandedKeywordDetails({ row, id }) {
  return (
    <div id={id} role="region" aria-label={`Details for ${row.keyword}`} className="grid gap-5 px-5 py-4 @min-[760px]/main:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]" data-testid="ok-details">
      <section className="min-w-0">
        <h3 className="mb-2 text-[14px] font-extrabold">Searches per month</h3>
        <MonthlyVolumeChart months={row.monthly} keyword={row.keyword} />
      </section>

      <div className="min-w-0 space-y-3">
        <section className="min-w-0">
          <h3 className="text-[14px] font-extrabold">Ranking page</h3>
          <p className="mt-1 break-words text-[13px]" data-testid="ok-serp-title">{row.title ?? MISSING}</p>
          <div className="mt-0.5 max-w-full text-xs"><UrlCell row={row} /></div>
        </section>

        <dl className="grid grid-cols-2 gap-2 @min-[560px]/main:grid-cols-3">
          <Fact label="Competition" hint="How many advertisers bid on this keyword in Google Ads (low, medium or high). It describes paid competition, not how hard it is to rank organically — see KD for that.">
            <span data-testid="ok-competition">{formatCompetition(row.competition)}</span>
          </Fact>
          <Fact label="Top-of-page bid" hint="The range advertisers pay per click to appear above the organic results for this keyword.">
            <span data-testid="ok-bid">{formatBidRange(row.lowBid, row.highBid)}</span>
          </Fact>
          <Fact label="CPC" hint="The average cost per click advertisers pay for this keyword."><span data-testid="ok-cpc">{formatCpc(row.cpc)}</span></Fact>
          <Fact label="Share of traffic" hint="This keyword's share of the whole domain's estimated organic visits.">
            <span data-testid="ok-share">{row.trafficShare !== null ? formatShare(row.trafficShare) : MISSING}</span>
          </Fact>
          <Fact label="Referring domains" hint="Websites that link to the ranking page.">
            <span data-testid="ok-referring-domains">{formatExact(row.referringDomains)}</span>
          </Fact>
          <Fact label="Backlinks" hint="Links pointing at the ranking page.">
            <span data-testid="ok-backlinks">{formatExact(row.backlinks)}</span>
          </Fact>
          <Fact label="Ranking checked">
            <span className="text-xs font-normal">{row.lastUpdated ? formatDateTime(row.lastUpdated.toISOString()) : MISSING}</span>
          </Fact>
        </dl>

        {row.serpFeatures.length ? (
          <div className="flex flex-wrap items-center gap-2 text-[12px] text-text-faint">
            <span>On this results page:</span>
            <SerpFeatureIcons features={row.serpFeatures} />
            <span className="sr-only">{row.serpFeatures.map((f) => f.label).join(", ")}</span>
          </div>
        ) : null}

        {row.googleUrl ? (
          <Button asChild variant="outline" size="sm">
            <a href={row.googleUrl} target="_blank" rel="noopener noreferrer" data-testid="ok-view-google">
              View in Google <ExternalLink className="size-3.5" aria-hidden /><span className="sr-only">(opens in a new tab)</span>
            </a>
          </Button>
        ) : null}
      </div>
    </div>
  )
}
