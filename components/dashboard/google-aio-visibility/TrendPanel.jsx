"use client"

import { useGoogleAioTrend } from "@/hooks/useGoogleAioVisibility"
import { Panel, ErrorNote } from "../shared/parts"
import { formatDateTime } from "./format"

const cell = (m) => (m?.denominator ? `${m.count} of ${m.denominator}` : "—")

/** Runs of the SAME questions side by side. Shown from the third run on: two points are not a trend. */
export default function TrendPanel({ projectId, version }) {
  const { data, error } = useGoogleAioTrend(projectId, "365d")
  if (error) return <ErrorNote>Could not load the earlier runs. Try again shortly.</ErrorNote>
  const points = (data?.data?.points || []).filter((p) => p.questionSetVersion === version && p.counts).slice(-12).reverse()
  if (points.length < 3) return null
  return (
    <Panel title="Over time" description={`The same questions (v${version}), newest first. Small changes are normal and do not show a cause.`}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[34rem] text-left text-sm" data-testid="aiv-trend">
          <thead className="text-xs text-text-faint"><tr>{["Run", "Google names you", "Google cites you", "Claude names you", "Claude cites you"].map((h) => <th key={h} scope="col" className="py-2 pr-3 font-medium">{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-line-row tabular-nums">
            {points.map((p) => (
              <tr key={p.runId}><td className="py-2 pr-3">{formatDateTime(p.at)}</td><td className="py-2 pr-3">{cell(p.counts.mention)}</td><td className="py-2 pr-3">{cell(p.counts.citation)}</td><td className="py-2 pr-3">{cell(p.counts.claudeMention)}</td><td className="py-2">{cell(p.counts.claudeCitation)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  )
}
