"use client"

import { useMemo, useState } from "react"
import { AlertTriangle } from "lucide-react"
import { AdminPagePlaceholder } from "@/components/system-admin/shared/AdminPagePlaceholder"
import { AdminPagination } from "@/components/system-admin/shared/AdminPagination"
import { UserSearch } from "@/components/system-admin/search/UserSearch"
import { AiUsageRangeFilter } from "@/components/system-admin/filters/AiUsageRangeFilter"
import { AiUsageSummaryCard } from "@/components/system-admin/cards/AiUsageSummaryCard"
import { AiUsageCostChart } from "@/components/system-admin/charts/AiUsageCostChart"
import { AiUsageModelTable } from "@/components/system-admin/tables/AiUsageModelTable"
import { AiUsageUserTable } from "@/components/system-admin/tables/AiUsageUserTable"
import { AiUsageRunTable } from "@/components/system-admin/tables/AiUsageRunTable"
import { AiUsageRunSheet } from "@/components/system-admin/dialogs/AiUsageRunSheet"
import { AiUsageCallTable } from "@/components/system-admin/tables/AiUsageCallTable"
import { AiUsageCallFilters, AiUsageTypeFilter } from "@/components/system-admin/filters/AiUsageCallFilters"
import { useAiUsageSummary, useAiUsageUsers, useAiUsageRuns, useAiUsageCalls, useAiUsageFilters } from "@/hooks/system-admin/aiUsage"
import { formatUsd } from "@/lib/system-admin/aiUsageFormat"
import { rangeParams, customRangeError } from "@/lib/system-admin/aiUsageFormat"
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"

function SummarySkeleton() {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      {Array.from({ length: 6 }).map((_, i) => (
        <Card key={i}>
          <CardHeader>
            <Skeleton className="h-4 w-24" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-8 w-16" />
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

function TableSkeleton({ rows = 6 }) {
  return (
    <Card>
      <CardHeader>
        <Skeleton className="h-4 w-32" />
      </CardHeader>
      <CardContent className="space-y-3">
        {Array.from({ length: rows }).map((_, i) => (
          <Skeleton key={i} className="h-10 w-full" />
        ))}
      </CardContent>
    </Card>
  )
}

function ErrorBox({ title, error, onRetry }) {
  return (
    <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-8 text-center space-y-3">
      <AlertTriangle className="mx-auto h-6 w-6 text-destructive" />
      <p className="text-foreground font-medium">{title}</p>
      <p className="text-sm text-muted-foreground">{error?.message || "Something went wrong while fetching AI usage."}</p>
      <button
        onClick={() => onRetry()}
        className="rounded-lg border border-border bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted"
      >
        Try again
      </button>
    </div>
  )
}

function EmptyBox({ children }) {
  return (
    <div className="rounded-xl border border-border/50 p-8 text-center text-sm text-muted-foreground">{children}</div>
  )
}

export default function SystemAdminAiUsagePage() {
  const [preset, setPreset] = useState("7d")
  const [custom, setCustom] = useState({ from: "", to: "" })
  const rangeError = preset === "custom" ? customRangeError(custom) : null
  // Computed once per change: a fresh "now" on every render would change the query keys and refetch forever.
  const range = useMemo(() => rangeParams(preset, custom), [preset, custom])
  const rangeReady = !rangeError

  const [search, setSearch] = useState("")
  const [sort, setSort] = useState({ key: "cost", dir: "desc" })
  const [userPage, setUserPage] = useState(1)
  const [selectedUser, setSelectedUser] = useState(null) // userId, or "none" for calls without a user
  const [runPage, setRunPage] = useState(1)
  const [openRunId, setOpenRunId] = useState(null)

  const [type, setType] = useState("all") // all | ai (Claude) | dataforseo
  const [callFilters, setCallFilters] = useState({ model: "", purpose: "", projectId: "", status: "" })
  const [callPage, setCallPage] = useState(1)

  const resetLists = () => { setUserPage(1); setRunPage(1); setCallPage(1); setSelectedUser(null) }

  const typed = useMemo(() => ({ ...range, type: type === "all" ? undefined : type }), [range, type])
  const summaryQ = useAiUsageSummary(typed, { enabled: rangeReady })
  const usersParams = useMemo(() => ({ ...typed, search, sort: sort.key, dir: sort.dir, page: userPage, limit: 20 }), [typed, search, sort, userPage])
  const usersQ = useAiUsageUsers(usersParams, { enabled: rangeReady })
  const runsParams = useMemo(() => ({ ...range, userId: selectedUser, page: runPage, limit: 20 }), [range, selectedUser, runPage])
  const runsQ = useAiUsageRuns(runsParams, { enabled: rangeReady && type !== "dataforseo" && !!selectedUser && selectedUser !== "none" })
  const callsParams = useMemo(
    () => ({ ...typed, ...callFilters, userId: selectedUser || undefined, page: callPage, limit: 25 }),
    [typed, callFilters, selectedUser, callPage],
  )
  const callsQ = useAiUsageCalls(callsParams, { enabled: rangeReady })
  const filtersQ = useAiUsageFilters(range, { enabled: rangeReady })
  const calls = callsQ.data?.data?.calls || []
  const callsPagination = callsQ.data?.data?.pagination
  const callsTotals = callsQ.data?.data?.totals
  const onCallFilter = (key, value) => {
    setCallFilters((prev) => (key === "__reset__" ? { model: "", purpose: "", projectId: "", status: "" } : { ...prev, [key]: value }))
    setCallPage(1)
  }

  const summary = summaryQ.data?.data
  const users = usersQ.data?.data?.users || []
  const usersPagination = usersQ.data?.data?.pagination
  const runs = runsQ.data?.data?.runs || []
  const runsPagination = runsQ.data?.data?.pagination
  const selectedRow = users.find((u) => (u.userId || "none") === selectedUser)

  const onSort = (key) => {
    setSort((prev) => ({ key, dir: prev.key === key ? (prev.dir === "desc" ? "asc" : "desc") : (key === "email" ? "asc" : "desc") }))
    setUserPage(1)
  }

  return (
    <>
      <AdminPagePlaceholder
        title="AI Usage"
        description="Claude and DataForSEO calls, tokens and cost per user, per agent query and per request. Only calls made since cost tracking was switched on are included."
      >
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
        <AiUsageTypeFilter value={type} onChange={(v) => { setType(v); resetLists(); setCallFilters({ model: "", purpose: "", projectId: "", status: "" }) }} />
        <AiUsageRangeFilter
          preset={preset}
          custom={custom}
          onPresetChange={(v) => { setPreset(v); resetLists() }}
          onCustomChange={(v) => { setCustom(v); resetLists() }}
          error={rangeError}
        />
        </div>
      </AdminPagePlaceholder>

      {rangeError ? (
        <EmptyBox>{rangeError}</EmptyBox>
      ) : (
        <div className="flex flex-col gap-6">
          {/* (2) KPIs */}
          {summaryQ.isError && !summaryQ.isLoading ? (
            <ErrorBox title="Couldn't load AI usage" error={summaryQ.error} onRetry={summaryQ.refetch} />
          ) : summaryQ.isLoading || !summary ? (
            <SummarySkeleton />
          ) : (
            <AiUsageSummaryCard summary={summary} />
          )}

          {/* (3) cost by model + cost per day */}
          {summary && !summaryQ.isError && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <AiUsageModelTable models={summary.byModel} />
              <AiUsageCostChart byDay={summary.byDay} />
            </div>
          )}

          {/* (4) users */}
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h3 className="text-foreground text-base font-semibold">Users</h3>
              <UserSearch value={search} onChange={(v) => { setSearch(v); setUserPage(1); setSelectedUser(null) }} />
            </div>

            {usersQ.isLoading && <TableSkeleton />}
            {usersQ.isError && !usersQ.isLoading && <ErrorBox title="Couldn't load users" error={usersQ.error} onRetry={usersQ.refetch} />}
            {!usersQ.isLoading && !usersQ.isError && (
              users.length === 0 ? (
                <EmptyBox>{search ? "No user matches this search in the selected range." : "No AI usage in the selected range."}</EmptyBox>
              ) : (
                <>
                  <AiUsageUserTable
                    users={users}
                    sort={sort.key}
                    dir={sort.dir}
                    onSort={onSort}
                    selectedUserId={selectedUser}
                    onSelect={(id) => { setSelectedUser((prev) => (prev === id ? null : id)); setRunPage(1); setCallPage(1) }}
                  />
                  {usersPagination && (
                    <AdminPagination
                      page={usersPagination.page}
                      pages={usersPagination.pages}
                      total={usersPagination.total}
                      limit={usersPagination.limit}
                      onPageChange={setUserPage}
                    />
                  )}
                </>
              )
            )}
          </div>

          {/* (5) agent queries for the selected user (Claude only; background and DataForSEO calls are in the calls list below) */}
          {selectedUser && selectedUser !== "none" && type !== "dataforseo" && (
            <div className="flex flex-col gap-4">
              <h3 className="text-foreground text-base font-semibold">
                Queries{selectedRow ? ` — ${selectedRow.name || selectedRow.email || "background"}` : ""}
              </h3>
              {(
                <>
                  {runsQ.isLoading && <TableSkeleton rows={4} />}
                  {runsQ.isError && !runsQ.isLoading && <ErrorBox title="Couldn't load queries" error={runsQ.error} onRetry={runsQ.refetch} />}
                  {!runsQ.isLoading && !runsQ.isError && (
                    runs.length === 0 ? (
                      <EmptyBox>No agent queries for this user in the selected range. Their other calls are in the calls list below.</EmptyBox>
                    ) : (
                      <>
                        <AiUsageRunTable runs={runs} onOpen={setOpenRunId} />
                        {runsPagination && (
                          <AdminPagination
                            page={runsPagination.page}
                            pages={runsPagination.pages}
                            total={runsPagination.total}
                            limit={runsPagination.limit}
                            onPageChange={setRunPage}
                          />
                        )}
                      </>
                    )
                  )}
                </>
              )}
            </div>
          )}

          {/* (6) every call (Claude + DataForSEO), with filters */}
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
              <h3 className="text-foreground text-base font-semibold">Calls</h3>
              {callsTotals && (
                <p className="text-sm text-muted-foreground">
                  {callsTotals.calls.toLocaleString("en-US")} {callsTotals.calls === 1 ? "call" : "calls"} · {formatUsd(callsTotals.cost)}
                </p>
              )}
            </div>
            <AiUsageCallFilters
              filters={callFilters}
              onChange={onCallFilter}
              options={filtersQ.data?.data}
              type={type}
              userLabel={selectedUser ? (selectedUser === "none" ? "Background (no user)" : selectedRow?.name || selectedRow?.email || "selected user") : null}
              onClearUser={() => { setSelectedUser(null); setCallPage(1) }}
            />
            {callsQ.isLoading && <TableSkeleton rows={5} />}
            {callsQ.isError && !callsQ.isLoading && <ErrorBox title="Couldn't load calls" error={callsQ.error} onRetry={callsQ.refetch} />}
            {!callsQ.isLoading && !callsQ.isError && (
              calls.length === 0 ? (
                <EmptyBox>No calls match these filters in the selected range.</EmptyBox>
              ) : (
                <>
                  <AiUsageCallTable calls={calls} onOpenRun={setOpenRunId} />
                  {callsPagination && (
                    <AdminPagination
                      page={callsPagination.page}
                      pages={callsPagination.pages}
                      total={callsPagination.total}
                      limit={callsPagination.limit}
                      onPageChange={setCallPage}
                    />
                  )}
                </>
              )
            )}
          </div>
        </div>
      )}

      {/* (7) per-call breakdown */}
      <AiUsageRunSheet runId={openRunId} onClose={() => setOpenRunId(null)} />
    </>
  )
}
