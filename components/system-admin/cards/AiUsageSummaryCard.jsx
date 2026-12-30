"use client"

import { DollarSign, Bot, Search, MessageSquare, Calculator, Coins } from "lucide-react"
import { SystemStatCard } from "./SystemStatCard"
import { formatUsd, formatTokens } from "@/lib/system-admin/aiUsageFormat"

/**
 * AI Usage KPI row — the same <SystemStatCard> as the Dashboard and Jobs summary rows.
 * Total cost = AI cost (Claude) + DataForSEO cost (the envelope `cost` of each DataForSEO request).
 */
export function AiUsageSummaryCard({ summary }) {
  const unpriced = summary.unpricedCalls > 0 ? [{ label: "calls without a price", value: summary.unpricedCalls }] : undefined
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      <SystemStatCard icon={DollarSign} label="Total cost" value={formatUsd(summary.totalCost)} tone="green" breakdown={unpriced} />
      <SystemStatCard
        icon={Bot}
        label="AI cost (Claude)"
        value={formatUsd(summary.aiCost)}
        tone="violet"
        breakdown={[{ label: "calls", value: (summary.aiCalls ?? 0).toLocaleString("en-US") }]}
      />
      <SystemStatCard
        icon={Search}
        label="DataForSEO cost"
        value={formatUsd(summary.dataforseoCost ?? 0)}
        tone="blue"
        breakdown={[{ label: "requests", value: (summary.dataforseoCalls ?? 0).toLocaleString("en-US") }]}
      />
      <SystemStatCard
        icon={MessageSquare}
        label="Queries"
        value={summary.queries.toLocaleString("en-US")}
        tone="blue"
        breakdown={[{ label: "calls", value: summary.calls.toLocaleString("en-US") }]}
      />
      <SystemStatCard icon={Calculator} label="Avg cost / query" value={formatUsd(summary.avgCostPerQuery)} tone="amber" />
      <SystemStatCard
        icon={Coins}
        label="Tokens"
        value={formatTokens(summary.tokens)}
        tone="cyan"
        breakdown={[
          { label: "in", value: formatTokens(summary.tokenBreakdown?.input) },
          { label: "out", value: formatTokens(summary.tokenBreakdown?.output) },
          { label: "cache read", value: formatTokens(summary.tokenBreakdown?.cacheRead) },
          { label: "cache write", value: formatTokens(summary.tokenBreakdown?.cacheWrite) },
        ]}
      />
    </div>
  )
}
