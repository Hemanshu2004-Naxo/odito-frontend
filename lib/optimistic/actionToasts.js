"use client"

import { create } from 'zustand'

/**
 * App-wide action toasts for optimistic updates: "Couldn't save … Retry" and "Deleted … Undo".
 * Rendered once by <ActionToaster /> (mounted in QueryProvider), so any hook can raise one without
 * the page wiring a toast queue. Pages that already have their own toasts keep them for success copy.
 */
let nextId = 1
const timers = new Map()

export const useActionToastStore = create((set) => ({
  toasts: [],
  _add: (toast) => set((s) => ({ toasts: [...s.toasts, toast] })),
  _update: (id, patch) => set((s) => ({ toasts: s.toasts.map((t) => (t.id === id ? { ...t, ...patch } : t)) })),
  _remove: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}))

export function dismissActionToast(id) {
  clearTimeout(timers.get(id))
  timers.delete(id)
  useActionToastStore.getState()._remove(id)
}

function arm(id, duration) {
  clearTimeout(timers.get(id))
  if (duration > 0) timers.set(id, setTimeout(() => dismissActionToast(id), duration))
}

/**
 * @param {{ message: string, tone?: 'error'|'default'|'success', action?: { label: string, onClick: () => void }, duration?: number, onExpire?: () => void }} toast
 * @returns {number} toast id
 */
export function pushActionToast({ message, tone = 'error', action = null, duration, onExpire } = {}) {
  const id = nextId++
  const ms = duration ?? (action ? 8000 : 4000)
  useActionToastStore.getState()._add({ id, message, tone, action })
  clearTimeout(timers.get(id))
  timers.set(id, setTimeout(() => { dismissActionToast(id); onExpire?.() }, ms))
  return id
}

export function updateActionToast(id, patch, { duration } = {}) {
  useActionToastStore.getState()._update(id, patch)
  if (duration !== undefined) arm(id, duration)
}
