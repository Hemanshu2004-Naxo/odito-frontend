"use client"

import { useState } from "react"
import { AlertTriangle, Check, Copy } from "lucide-react"
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet"
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { useAiUsageRun } from "@/hooks/system-admin/aiUsage"
import { formatUsd, formatTokens } from "@/lib/system-admin/aiUsageFormat"
import { RUN_STATUS_VARIANT } from "../tables/AiUsageRunTable"

const NUM = "text-right tabular-nums text-muted-foreground"

function CopyId({ value }) {
  const [copied, setCopied] = useState(false)
  if (!value) return <span className="text-muted-foreground">—</span>
  const copy = async () => {
    try { await navigator.clipboard.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 1500) } catch { /* clipboard blocked */ }
  }
  return (
    <button
      type="button"
      onClick={copy}
      className="inline-flex max-w-40 items-center gap-1 font-mono text-xs text-muted-foreground hover:text-foreground"
      aria-label={`Copy request id ${value}`}
      title={value}
    >
      <span className="truncate">{value}</span>
      {copied ? <Check className="h-3 w-3 shrink-0 text-emerald-600 dark:text-emerald-400" /> : <Copy className="h-3 w-3 shrink-0" />}
    </button>
  )
}

function Fact({ label, children }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium text-foreground">{children}</dd>
    </div>
  )
}

/** Slide-over: one agent run and every Claude call it made, in time order. */
export function AiUsageRunSheet({ runId, onClose }) {
  const { data: response, isLoading, isError, error, refetch } = useAiUsageRun(runId)
  const detail = response?.data
  const run = detail?.run

  return (
    <Sheet open={!!runId} onOpenChange={(open) => { if (!open) onClose() }}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-4xl">
        <SheetHeader>
          <SheetTitle>Run cost breakdown</SheetTitle>
          <SheetDescription className="whitespace-pre-wrap break-words">
            {run?.query || (isLoading ? "Loading…" : "No query text stored for this run.")}
          </SheetDescription>
        </SheetHeader>

        {isLoading && (
          <div className="mt-6 space-y-3">
            {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-8 w-full" />)}
          </div>
        )}

        {isError && !isLoading && (
          <div className="mt-6 rounded-xl border border-destructive/30 bg-destructive/5 p-6 text-center space-y-3">
            <AlertTriangle className="mx-auto h-6 w-6 text-destructive" />
            <p className="text-foreground font-medium">Couldn&apos;t load this run</p>
            <p className="text-sm text-muted-foreground">{error?.message || "Something went wrong while fetching the run."}</p>
            <button
              onClick={() => refetch()}
              className="rounded-lg border border-border bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted"
            >
              Try again
            </button>
          </div>
        )}

        {!isLoading && !isError && detail && (
          <div className="mt-6 flex flex-col gap-6">
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <Fact label="User">{run?.user?.name || run?.user?.email || "—"}</Fact>
              <Fact label="Project">{run?.project?.domain || run?.project?.name || "—"}</Fact>
              <Fact label="Status">
                {run?.status ? <Badge variant={RUN_STATUS_VARIANT[run.status] || "secondary"} className="capitalize">{run.status.replace(/_/g, " ")}</Badge> : "—"}
              </Fact>
              <Fact label="Model"><span className="font-mono text-xs">{run?.model || "—"}</span></Fact>
              <Fact label="Calls">{detail.totals.calls}</Fact>
              <Fact label="Tokens">{formatTokens(detail.totals.tokens)}</Fact>
              <Fact label="Cost (sum of calls)">{formatUsd(detail.totals.cost)}</Fact>
              <Fact label="Run total">{formatUsd(run?.costEstimate?.usd)}</Fact>
            </dl>

            {detail.calls.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No Claude calls were logged for this run.</p>
            ) : (
              <div className="rounded-xl border border-border/50 overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>#</TableHead>
                      <TableHead>Purpose</TableHead>
                      <TableHead>Model</TableHead>
                      <TableHead className="text-right">Input</TableHead>
                      <TableHead className="text-right">Output</TableHead>
                      <TableHead className="text-right">Cache read</TableHead>
                      <TableHead className="text-right">Cache write</TableHead>
                      <TableHead className="text-right">Attempt</TableHead>
                      <TableHead className="text-right">Cost</TableHead>
                      <TableHead>Request id</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {detail.calls.map((c) => (
                      <TableRow key={c.id}>
                        <TableCell className="tabular-nums text-muted-foreground">{c.index}</TableCell>
                        <TableCell className="whitespace-nowrap">
                          <span className="text-foreground">{c.purpose}</span>
                          {c.step != null && <span className="text-xs text-muted-foreground"> · step {c.step}</span>}
                          {c.error && <Badge variant="critical" className="ml-2">{c.error}</Badge>}
                        </TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground">{c.model || "—"}</TableCell>
                        <TableCell className={NUM}>{formatTokens(c.inputTokens)}</TableCell>
                        <TableCell className={NUM}>{formatTokens(c.outputTokens)}</TableCell>
                        <TableCell className={NUM}>{formatTokens(c.cacheReadTokens)}</TableCell>
                        <TableCell className={NUM}>
                          {formatTokens(c.cacheWriteTokens)}
                          {c.cacheTtl && c.cacheWriteTokens > 0 && <span className="text-xs"> ({c.cacheTtl})</span>}
                        </TableCell>
                        <TableCell className={NUM}>{c.attempt}</TableCell>
                        <TableCell className="text-right tabular-nums font-medium">{formatUsd(c.costUsd)}</TableCell>
                        <TableCell><CopyId value={c.requestId} /></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}
