"use client"

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
import { formatUsd } from "@/lib/system-admin/aiUsageFormat"

const shortDate = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })

function ChartTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const d = payload[0].payload
  return (
    <div className="rounded-lg border border-border bg-card px-3 py-2 text-xs shadow-popover">
      <p className="font-medium text-foreground">{shortDate(d.date)}</p>
      <p className="text-muted-foreground">
        <span className="font-medium text-foreground tabular-nums">{formatUsd(d.cost)}</span> · {d.calls} calls
      </p>
    </div>
  )
}

/** Cost per UTC day (recharts, already used by the Domain Overview cards). */
export function AiUsageCostChart({ byDay = [] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm font-medium text-muted-foreground">Cost per day (UTC)</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={byDay} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
              <XAxis dataKey="date" tickFormatter={shortDate} tickLine={false} axisLine={false} fontSize={11} minTickGap={16} stroke="var(--muted-foreground)" />
              <YAxis tickFormatter={(v) => formatUsd(v)} tickLine={false} axisLine={false} fontSize={11} width={64} stroke="var(--muted-foreground)" />
              <Tooltip content={<ChartTooltip />} cursor={{ fill: "var(--muted)", opacity: 0.4 }} />
              <Bar dataKey="cost" fill="#7C3AED" radius={[4, 4, 0, 0]} maxBarSize={32} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  )
}
