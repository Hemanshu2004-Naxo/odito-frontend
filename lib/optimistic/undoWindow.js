"use client"

import { dismissActionToast, pushActionToast, updateActionToast } from './actionToasts'

/** Thrown from onMutate when the user pressed Undo: the delete was never sent, nothing to report. */
export class UndoneError extends Error {
  constructor() {
    super('Undone by the user')
    this.name = 'UndoneError'
    this.undone = true
  }
}

export const isUndoneError = (err) => !!err?.undone

const batches = new Map()

function close(groupKey, undone) {
  const batch = batches.get(groupKey)
  if (!batch) return
  batches.delete(groupKey)
  clearTimeout(batch.timer)
  dismissActionToast(batch.toastId)
  batch.waiters.forEach((resolve) => resolve(undone))
}

/**
 * Hold a delete for a few seconds behind an "Undo" toast. Deletes of the same group that start while the
 * toast is open join it ("3 leads deleted · Undo") and are undone or sent together.
 * Resolves true when the user pressed Undo, false when the window ran out (or the page is being left: the
 * delete is sent rather than silently dropped).
 * @param {string} groupKey
 * @param {{ message: (count: number) => string, ms?: number }} opts
 * @returns {Promise<boolean>}
 */
export function waitForUndoWindow(groupKey, { message, ms = 5000 }) {
  return new Promise((resolve) => {
    const open = batches.get(groupKey)
    if (open) {
      open.count += 1
      open.waiters.push(resolve)
      updateActionToast(open.toastId, { message: message(open.count) })
      return
    }
    const batch = { count: 1, waiters: [resolve], toastId: null, timer: null }
    batches.set(groupKey, batch)
    batch.toastId = pushActionToast({
      message: message(1),
      tone: 'default',
      action: { label: 'Undo', onClick: () => close(groupKey, true) },
      duration: ms + 1000, // the timer below closes it; this is only a fallback
    })
    batch.timer = setTimeout(() => close(groupKey, false), ms)
  })
}

/** Leaving the page sends every held delete at once instead of losing it. */
export function flushUndoWindows() {
  ;[...batches.keys()].forEach((key) => close(key, false))
}

let leaving = false
/** True while the page is being left: requests must be sent with `keepalive` or the browser drops them (lib/apiService.js). */
export const isLeavingPage = () => leaving

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => { leaving = true; flushUndoWindows() })
  window.addEventListener('pageshow', () => { leaving = false })
}
