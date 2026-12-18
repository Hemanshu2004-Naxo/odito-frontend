"use client"

import { useCallback, useMemo, useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import referringDomainSettingsService from "@/services/referringDomainSettingsService"
import { normalizeDomain } from "@/lib/normalizeDomain"
import { queryKeys } from "@/lib/query/keys"
import { staleTimes } from "@/lib/query/stale-times"
import { useOptimisticMutation } from "@/lib/optimistic/optimistic"

/**
 * The project's two saved lists of referring domains: `disavowed` (marked to disavow) and `reviewed` (marked "OK / keep"). They live in OUR
 * database, never in the data provider's cached answers, so a change updates the screen from the saved lists alone and NEVER refetches the
 * provider (this hook does not so much as know the query keys of the Domain Overview).
 *
 * Changes are optimistic (lib/optimistic): the flags change at once, applying the server's own rule (the two lists are kept apart:
 * disavowing a domain takes it out of "reviewed" and the other way round). The server's answer, both lists as saved, then replaces the
 * guess; a refusal puts the old lists back and the app-wide toast offers Retry (the result then carries `toasted: true`).
 * Every domain is cleaned with the shared normalizeDomain and de-duplicated here too, and a change that would do nothing sends nothing.
 *
 * Every action resolves to { ok: true } or { ok: false, message, code } and never throws.
 */

const fail = (message, code = null) => ({ ok: false, message, code })
const describe = (err) => ({
  message: err && typeof err.status === "number" && err.message ? err.message : "Couldn't save the change. Check your connection and try again.",
  code: err?.code ?? null,
})

/** Clean, unique domains from whatever was given; `bad` = the ones that are not domains. */
export function cleanDomains(input) {
  const list = Array.isArray(input) ? input : [input]
  const out = []
  const bad = []
  for (const raw of list) {
    const d = normalizeDomain(raw)
    if (!d) bad.push(String(raw)); else if (!out.includes(d)) out.push(d)
  }
  return { domains: out, bad }
}

/** The lists after `change` ({ disavowed?: { add?, remove? }, reviewed?: { add?, remove? } }), as the server would save them. */
export function applyListChange(data, change) {
  const lists = { disavowed: [...(data?.disavowed ?? [])], reviewed: [...(data?.reviewed ?? [])] }
  for (const [list, ops] of Object.entries(change)) {
    const other = list === "disavowed" ? "reviewed" : "disavowed"
    for (const d of ops.add ?? []) {
      if (!lists[list].includes(d)) lists[list].push(d)
      lists[other] = lists[other].filter((x) => x !== d)
    }
    if (ops.remove?.length) lists[list] = lists[list].filter((x) => !ops.remove.includes(x))
  }
  return { ...data, ...lists }
}

export function useDomainLists(projectId) {
  const queryClient = useQueryClient()
  const key = queryKeys.domainLists.detail(projectId)
  const [pending, setPending] = useState(0)
  const mutation = useOptimisticMutation({
    mutationFn: (change) => referringDomainSettingsService.change(projectId, change),
    scope: { id: `domain-lists:${projectId}` },
    optimistic: {
      group: () => `domain-lists:${projectId}`,
      // Per set of domains, so a failed change to one domain is reported even when another was changed right after it.
      entity: (change) => `domain-lists:${projectId}:${Object.values(change).flatMap((ops) => [...(ops.add ?? []), ...(ops.remove ?? [])]).sort()}`,
      patches: (change) => [{ queryKey: key, exact: true, update: (old) => (old?.data ? { ...old, data: applyListChange(old.data, change) } : old) }],
      reconcile: (res) => { if (res?.data) queryClient.setQueryData(key, res) },
      invalidate: () => [key],
      errorMessage: "Couldn't save the change to your lists.",
    },
  })
  const { mutateAsync } = mutation

  const q = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => referringDomainSettingsService.get(projectId, { signal }),
    enabled: !!projectId,
    staleTime: staleTimes.STANDARD,
    retry: false,
    refetchOnWindowFocus: false,
  })
  const data = q.data?.data ?? null
  const disavowed = useMemo(() => data?.disavowed ?? [], [data])
  const reviewed = useMemo(() => data?.reviewed ?? [], [data])
  const disavowedSet = useMemo(() => new Set(disavowed), [disavowed])
  const reviewedSet = useMemo(() => new Set(reviewed), [reviewed])
  const limits = data?.limits ?? { perList: 10000, perChange: 1000 }

  /** One request for one change, shown at once; the saved lists come back and replace the guess. */
  const send = useCallback(async (change) => {
    setPending((n) => n + 1)
    try {
      await mutateAsync(change)
      return { ok: true }
    } catch (err) {
      const d = describe(err)
      return { ...fail(d.message, d.code), toasted: true }
    } finally {
      setPending((n) => n - 1)
    }
  }, [mutateAsync])

  /** list = "disavowed" | "reviewed"; op = "add" | "remove". Only what would actually change is sent. */
  const change = useCallback(async (list, op, input) => {
    const { domains, bad } = cleanDomains(input)
    if (bad.length) return fail(`"${bad[0].slice(0, 60)}" is not a valid domain.`, "INVALID_DOMAIN")
    const current = list === "disavowed" ? disavowedSet : reviewedSet
    // Adding what is already there, or removing what is not, is nothing: nothing is sent. (A domain is never in both lists, so adding one
    // that is in the OTHER list is a real change — the server moves it.)
    const effective = domains.filter((d) => (op === "add" ? !current.has(d) : current.has(d)))
    if (effective.length === 0) return { ok: true, unchanged: true }
    if (effective.length > limits.perChange) return fail(`You can change at most ${limits.perChange.toLocaleString("en-US")} domains at once.`, "CHANGE_TOO_BIG")
    return send({ [list]: { [op]: effective } })
  }, [disavowedSet, reviewedSet, limits.perChange, send])

  return {
    status: q.isError ? "error" : data ? "success" : "loading",
    error: q.isError ? { message: describe(q.error).message } : null,
    disavowed,
    reviewed,
    disavowedSet,
    reviewedSet,
    limits,
    saving: pending > 0,
    /** Marks domain(s) to disavow (and takes them out of "reviewed"). */
    disavow: useCallback((domains) => change("disavowed", "add", domains), [change]),
    /** Takes domain(s) out of the disavow list. */
    undisavow: useCallback((domains) => change("disavowed", "remove", domains), [change]),
    /** Marks domain(s) "OK / keep" (and takes them out of the disavow list). */
    markOk: useCallback((domains) => change("reviewed", "add", domains), [change]),
    unmarkOk: useCallback((domains) => change("reviewed", "remove", domains), [change]),
  }
}
