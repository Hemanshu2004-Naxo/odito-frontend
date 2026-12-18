"use client"

import { useRef } from 'react'
import { hashKey, matchQuery, notifyManager, useMutation, useQueryClient } from '@tanstack/react-query'
import { pushActionToast } from './actionToasts'
import { UndoneError, isUndoneError, waitForUndoWindow } from './undoWindow'

/**
 * Optimistic updates on TanStack Query's own mutation lifecycle (onMutate / onError / onSuccess / onSettled):
 *  1. cancel in-flight refetches of the touched queries   2. keep the server's data aside   3. show the change
 *  4. the request runs   5. on success the server's answer replaces the guess (temp id -> real id)
 *  6. on error the change is taken off again and a toast offers Retry   7. once nothing in the group is in flight, refetch.
 *
 * What is on screen is always "server data + every change still pending, in click order". Rolling one change back takes
 * only that change off, so a failure on one row never undoes another row's pending change, and a refetch that lands while
 * a change is pending (e.g. during the 5 s Undo window) is shown with the change still applied.
 *
 * Out-of-order answers: every change gets a sequence number per entity ("lead:<id>", "policy:<tool>"). Only the latest
 * change of an entity may write the server's answer or raise an error toast, and an older answer that arrives after a
 * newer one is ignored (toggles: last click wins). Changes that should each report their own failure need their own entity.
 */

export const TEMP_ID_PREFIX = 'temp_'

export function makeTempId() {
  const uuid = globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`
  return `${TEMP_ID_PREFIX}${uuid}`
}

export const isTempId = (id) => typeof id === 'string' && id.startsWith(TEMP_ID_PREFIX)

/** Class for an item that is not confirmed yet: faded, not clickable. */
export const PENDING_ITEM_CLASS = 'opacity-60 pointer-events-none select-none'

// Queries holding an unconfirmed optimistic write are not persisted to localStorage (see lib/queryPersistence.js),
// so a reload never resurrects a temp item or a rolled-back change.
const pendingQueryHashes = new Map()
export const hasPendingOptimisticWrite = (queryHash) => (pendingQueryHashes.get(queryHash) ?? 0) > 0
const holdHash = (h) => pendingQueryHashes.set(h, (pendingQueryHashes.get(h) ?? 0) + 1)
const releaseHash = (h) => {
  const n = (pendingQueryHashes.get(h) ?? 0) - 1
  if (n > 0) pendingQueryHashes.set(h, n)
  else pendingQueryHashes.delete(h)
}

// ── pending changes per client ───────────────────────────────────────────
/** @typedef {{ seq: number, entity: string, group: string, patches: any[], vars: any }} Layer */

function createState(queryClient) {
  const cache = queryClient.getQueryCache()
  /** @type {Layer[]} pending changes, in click order */
  let layers = []
  /** queryHash -> the server's data for that query, without the pending changes */
  const bases = new Map()
  let nextSeq = 1

  const matching = (layer, query) => layer.patches.filter((p) => matchQuery({ queryKey: p.queryKey, exact: !!p.exact }, query))
  const applyLayer = (layer, query, data) => matching(layer, query).reduce((d, p) => (d === undefined ? d : p.update(d, layer.vars)), data)
  // Only a query that is still cached is written: after a logout / cache clear, old data must not come back.
  const liveQuery = (hash) => {
    const query = cache.get(hash)
    return query && query.state.data !== undefined ? query : null
  }
  const dropBase = (hash) => { if (bases.delete(hash)) releaseHash(hash) }

  /** Shows server data + pending changes for one query; forgets the base once no change touches it. */
  const render = (hash) => {
    const query = liveQuery(hash)
    if (!query || !bases.has(hash)) { dropBase(hash); return }
    const touching = layers.filter((l) => matching(l, query).length)
    queryClient.setQueryData(query.queryKey, touching.reduce((d, l) => applyLayer(l, query, d), bases.get(hash)))
    if (!touching.length) dropBase(hash)
  }

  // A refetch that lands while changes are pending becomes the new base, with the changes shown on top of it.
  cache.subscribe((event) => {
    if (!layers.length || event.type !== 'updated' || event.action.type !== 'success' || event.action.manual) return
    const { query } = event
    if (!layers.some((l) => matching(l, query).length)) return
    if (!bases.has(query.queryHash)) holdHash(query.queryHash)
    bases.set(query.queryHash, query.state.data)
    render(query.queryHash)
  })

  return {
    latest: new Map(), // entity -> seq of its newest change
    inFlight: new Map(), // group -> number of unsettled changes
    refetchKeys: new Map(), // group -> Map(hash -> query key) to refetch once the group is idle
    takeSeq: () => nextSeq++,

    add(layer) {
      notifyManager.batch(() => {
        layers = [...layers, layer].sort((a, b) => a.seq - b.seq)
        cache.getAll().forEach((query) => {
          if (query.state.data === undefined || !matching(layer, query).length) return
          if (!bases.has(query.queryHash)) {
            bases.set(query.queryHash, query.state.data)
            holdHash(query.queryHash)
          }
          render(query.queryHash)
        })
      })
    },

    /** The change failed or was undone: take it off, keep every other pending change. */
    remove(layer) {
      if (!layers.includes(layer)) return
      notifyManager.batch(() => {
        layers = layers.filter((l) => l !== layer)
        ;[...bases.keys()].forEach(render)
      })
    },

    /** The server accepted the change: it becomes part of the base, `write` puts the server's answer in, the rest stays on top. */
    commit(layer, write) {
      if (!layers.includes(layer)) return // a newer change of this entity was already confirmed
      notifyManager.batch(() => {
        const done = layers.filter((l) => l === layer || (l.entity === layer.entity && l.seq < layer.seq))
        layers = layers.filter((l) => !done.includes(l))
        ;[...bases.keys()].forEach((hash) => {
          const query = liveQuery(hash)
          if (query) queryClient.setQueryData(query.queryKey, done.reduce((d, l) => applyLayer(l, query, d), bases.get(hash)))
        })
        write?.()
        ;[...bases.keys()].forEach((hash) => {
          const query = liveQuery(hash)
          if (query) bases.set(hash, query.state.data)
          render(hash)
        })
      })
    },
  }
}

const stateByClient = new WeakMap()
function stateFor(queryClient) {
  if (!stateByClient.has(queryClient)) stateByClient.set(queryClient, createState(queryClient))
  return stateByClient.get(queryClient)
}

/** A short, non-blaming message: what failed, then why (offline / the server's own validation message) or that it was undone. */
export function friendlyError(err, base = "Couldn't save your change.") {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return `${base} You're offline, so the change was undone.`
  const status = typeof err?.status === 'number' ? err.status : null
  if (status && status >= 400 && status < 500 && status !== 401 && err?.message) return `${base} ${err.message}`
  return `${base} The change was undone.`
}

const toArray = (x) => (Array.isArray(x) ? x : x ? [x] : [])

/**
 * The lifecycle handlers, without React. `retry(vars)` is called by the toast's Retry button.
 * @param {import('@tanstack/react-query').QueryClient} queryClient
 * @param {{
 *   group: (vars: any) => string,
 *   entity?: (vars: any) => string,
 *   patches: (vars: any) => Array<{ queryKey: unknown[], exact?: boolean, update: (old: any, vars: any) => any }>,
 *   reconcile?: (data: any, vars: any, queryClient: any, ctx: any) => void,
 *   invalidate?: (vars: any, data: any) => unknown[][],
 *   errorMessage?: string | ((vars: any, err: any) => string),
 *   toast?: boolean | ((vars: any, err: any) => boolean),
 *   undo?: { group: (vars: any) => string, message: (count: number) => string, ms?: number },
 * }} cfg
 * @param {(vars: any) => void} [retry]
 */
export function optimisticHandlers(queryClient, cfg, retry) {
  const state = stateFor(queryClient)

  /** Marks a change settled. Its queries are refetched once nothing else in its group is in flight, together with everyone else's. */
  const settle = (ctx, keys) => {
    if (!ctx) { keys.forEach((queryKey) => queryClient.invalidateQueries({ queryKey })); return }
    if (ctx.released) return
    ctx.released = true
    const waiting = state.refetchKeys.get(ctx.group) ?? new Map()
    keys.forEach((k) => waiting.set(hashKey(k), k))
    state.refetchKeys.set(ctx.group, waiting)
    const left = (state.inFlight.get(ctx.group) ?? 1) - 1
    if (left > 0) { state.inFlight.set(ctx.group, left); return }
    state.inFlight.delete(ctx.group)
    state.refetchKeys.delete(ctx.group)
    waiting.forEach((queryKey) => queryClient.invalidateQueries({ queryKey }))
  }
  const keysFor = (vars, data) => toArray(cfg.invalidate?.(vars, data))
  const isLatest = (ctx) => state.latest.get(ctx.entity) === ctx.seq

  return {
    onMutate: async (vars) => {
      const patches = toArray(cfg.patches(vars))
      const group = cfg.group(vars)
      const entity = cfg.entity ? cfg.entity(vars) : group
      // Taken before the first await, so the order is the click order however long each cancel below takes.
      const ctx = { seq: state.takeSeq(), entity, group, patches, vars, released: false }
      state.latest.set(entity, ctx.seq)
      state.inFlight.set(group, (state.inFlight.get(group) ?? 0) + 1)

      await Promise.all(patches.map((p) => queryClient.cancelQueries({ queryKey: p.queryKey, exact: !!p.exact })))
      state.add(ctx)

      if (cfg.undo) {
        const undone = await waitForUndoWindow(cfg.undo.group(vars), { message: cfg.undo.message, ms: cfg.undo.ms })
        if (undone) {
          // onMutate throwing means onError gets no context, so the rollback happens here.
          state.remove(ctx)
          settle(ctx, keysFor(vars)) // step 1 may have cancelled a refetch
          throw new UndoneError()
        }
      }
      return ctx
    },

    onSuccess: (data, vars, ctx) => {
      if (!ctx) return
      state.commit(ctx, cfg.reconcile && isLatest(ctx) ? () => cfg.reconcile(data, vars, queryClient, ctx) : null)
    },

    onError: (err, vars, ctx) => {
      if (isUndoneError(err)) return
      if (ctx) state.remove(ctx)
      if ((ctx && !isLatest(ctx)) || cfg.toast === false || (typeof cfg.toast === 'function' && !cfg.toast(vars, err))) return
      const base = typeof cfg.errorMessage === 'function' ? cfg.errorMessage(vars, err) : cfg.errorMessage
      pushActionToast({
        message: friendlyError(err, base || undefined),
        tone: 'error',
        action: retry ? { label: 'Retry', onClick: () => retry(vars) } : null,
      })
    },

    onSettled: (data, err, vars, ctx) => {
      if (isUndoneError(err)) return
      settle(ctx, keysFor(vars, data))
    },
  }
}

/**
 * Each call's own functions, keyed by the context object TanStack creates per call and hands to every callback.
 * TanStack swaps a pending mutation's functions for the latest render's. A delete held for 5 s (or a Retry pressed later)
 * would then run with whatever project / task is open by that time, so every call keeps the ones it was clicked with.
 */
const callsByContext = new WeakMap()

/**
 * useMutation with optimistic handlers. The caller's own onSuccess / onError / onSettled run after ours.
 * Example: useOptimisticMutation({ mutationFn, optimistic: { group, patches, invalidate, errorMessage } })
 */
export function useOptimisticMutation({ optimistic, onSuccess, onError, onSettled, onMutate, mutationFn, ...options }) {
  const queryClient = useQueryClient()
  const mutateRef = useRef(null)
  const retryCallRef = useRef(null)

  const call = { mutationFn, onMutate, onSuccess, onError, onSettled }
  call.handlers = optimisticHandlers(queryClient, optimistic, (vars) => {
    // mutate() reaches onMutate synchronously, so the retried call picks up its original functions there.
    retryCallRef.current = call
    try { mutateRef.current?.(vars) } finally { retryCallRef.current = null }
  })
  const callFor = (context) => callsByContext.get(context) ?? call

  const mutation = useMutation({
    // TanStack pauses mutations while offline by default: the change would stay on screen unsaved, with no error. Sending
    // it anyway makes it fail at once, so it rolls back and offers Retry.
    networkMode: 'always',
    ...options,
    mutationFn: (vars, context) => callFor(context).mutationFn(vars, context),
    onMutate: async (vars, context) => {
      const own = retryCallRef.current ?? call
      callsByContext.set(context, own)
      const ctx = await own.handlers.onMutate(vars)
      if (own.onMutate) ctx.user = await own.onMutate(vars, context)
      return ctx
    },
    onSuccess: async (data, vars, ctx, context) => {
      const own = callFor(context)
      own.handlers.onSuccess(data, vars, ctx)
      await own.onSuccess?.(data, vars, ctx, context)
    },
    onError: async (err, vars, ctx, context) => {
      const own = callFor(context)
      own.handlers.onError(err, vars, ctx)
      if (!isUndoneError(err)) await own.onError?.(err, vars, ctx, context)
    },
    onSettled: async (data, err, vars, ctx, context) => {
      const own = callFor(context)
      own.handlers.onSettled(data, err, vars, ctx)
      if (!isUndoneError(err)) await own.onSettled?.(data, err, vars, ctx, context)
    },
  })
  mutateRef.current = mutation.mutate
  return mutation
}

export { isUndoneError }
