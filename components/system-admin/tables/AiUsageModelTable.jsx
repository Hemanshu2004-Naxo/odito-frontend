"use client"

import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table"
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
import { formatUsd, formatTokens } from "@/lib/system-admin/aiUsageFormat"

/** Cost by model for the selected range; the "dataforseo" row is DataForSEO requests (no tokens). */
export function AiUsageModelTable({ models = [] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm font-medium text-muted-foreground">Cost by model</CardTitle>
      </CardHeader>
      <CardContent>
        {models.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">No calls in this range.</p>
        ) : (
          <div className="rounded-xl border border-border/50 overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Model</TableHead>
                  <TableHead className="text-right">Calls</TableHead>
                  <TableHead className="text-right">Tokens</TableHead>
                  <TableHead className="text-right">Cost</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {models.map((m) => (
                  <TableRow key={m.model || "unknown"}>
                    <TableCell className="font-mono text-xs">{m.model === "dataforseo" ? "DataForSEO" : m.model || "—"}</TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">{m.calls.toLocaleString("en-US")}</TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">{formatTokens(m.tokens)}</TableCell>
                    <TableCell className="text-right tabular-nums font-medium">{formatUsd(m.cost)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
