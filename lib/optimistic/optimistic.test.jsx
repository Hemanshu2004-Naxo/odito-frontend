import React from 'react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query'
import { useOptimisticMutation, hasPendingOptimisticWrite, isTempId, makeTempId, friendlyError } from './optimistic'
import { flushUndoWindows } from './undoWindow'
import { useActionToastStore, dismissActionToast } from './actionToasts'
import ActionToaster from '@/components/ui/action-toaster'

const KEY = ['items', 'p1']
const item = (id, extra = {}) => ({ id, on: false, name: id, ...extra })
const tick = () => act(async () => { await new Promise((r) => setTimeout(r, 0)) })
const toasts = () => useActionToastStore.getState().toasts
const deferred = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b }); return { promise, resolve, reject } }
const http = (status, message) => Object.assign(new Error(message), { status })

let client
let open = [] // every request of the current test
const rows = () => client.getQueryData(KEY)
const rowOf = (id) => rows().find((r) => r.id === id)
const wrapper = ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>

/** One request per call, settled by the test in any order. */
function setup({ optimistic = {}, ...options } = {}) {
  const requests = []
  const mutationFn = vi.fn((vars) => { const d = deferred(); requests.push({ vars, ...d }); open.push(d); return d.promise })
  const view = renderHook(() => useOptimisticMutation({
    mutationFn,
    optimistic: {
      group: () => 'items',
      entity: (v) => `item:${v.id}`,
      patches: (v) => [{ queryKey: KEY, exact: true, update: (old) => old.map((r) => (r.id === v.id ? { ...r, ...v } : r)) }],
      reconcile: (saved, _v, qc) => qc.setQueryData(KEY, (old) => old.map((r) => (r.id === saved.id ? saved : r))),
      invalidate: () => [KEY],
      errorMessage: "Couldn't save the item.",
      ...optimistic,
    },
    ...options,
  }), { wrapper })
  return { ...view, requests, mutationFn }
}

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  client.setQueryData(KEY, [item('a'), item('b')])
})
afterEach(async () => {
  act(() => flushUndoWindows())
  await tick()
  // Nothing stays pending into the next test (which queries hold unconfirmed writes is tracked per page, not per client).
  await act(async () => open.forEach((d) => d.reject(http(500, 'end of test'))))
  open = []
  act(() => toasts().forEach((t) => dismissActionToast(t.id)))
  onlineManager.setOnline(true)
  vi.restoreAllMocks()
  cleanup()
})

describe('rollback', () => {
  test('the change shows before the server answers; a 500 takes it off and offers Retry, which sends it again', async () => {
    const { result, requests } = setup()
    act(() => result.current.mutate({ id: 'a', on: true }))
    await waitFor(() => expect(rowOf('a').on).toBe(true))
    expect(requests).toHaveLength(1)
    await act(async () => requests[0].reject(http(500, 'stack trace')))
    expect(rowOf('a').on).toBe(false)
    expect(toasts()).toHaveLength(1)
    expect(toasts()[0].message).toBe("Couldn't save the item. The change was undone.") // never the raw 500 text

    render(<ActionToaster />)
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    await waitFor(() => expect(requests).toHaveLength(2))
    expect(rowOf('a').on).toBe(true)
    await act(async () => requests[1].resolve(item('a', { on: true, name: 'from server' })))
    expect(rowOf('a')).toEqual(item('a', { on: true, name: 'from server' }))
    expect(toasts()).toHaveLength(0)
  })

  test("a failure on one row keeps another row's pending change on screen", async () => {
    const { result, requests } = setup()
    act(() => result.current.mutate({ id: 'a', on: true }))
    act(() => result.current.mutate({ id: 'b', on: true }))
    await waitFor(() => expect(requests).toHaveLength(2))
    await act(async () => requests[0].reject(http(500, 'x')))
    expect([rowOf('a').on, rowOf('b').on]).toEqual([false, true])
  })

  test("a failure does not bring back the state from before another row's SAVED change", async () => {
    const { result, requests } = setup()
    act(() => result.current.mutate({ id: 'a', on: true }))
    act(() => result.current.mutate({ id: 'b', on: true }))
    await waitFor(() => expect(requests).toHaveLength(2))
    await act(async () => requests[1].resolve(item('b', { on: true, name: 'saved b' })))
    await act(async () => requests[0].reject(http(500, 'x')))
    expect(rowOf('a').on).toBe(false)
    expect(rowOf('b')).toEqual(item('b', { on: true, name: 'saved b' }))
  })

  test('two changes to one item that both fail end on what the server has', async () => {
    const { result, requests } = setup()
    act(() => result.current.mutate({ id: 'a', name: 'one' }))
    act(() => result.current.mutate({ id: 'a', name: 'two' }))
    await waitFor(() => expect(requests).toHaveLength(2))
    await act(async () => requests[0].reject(http(500, 'x')))
    expect(rowOf('a').name).toBe('two')
    await act(async () => requests[1].reject(http(500, 'x')))
    expect(rowOf('a').name).toBe('a')
    expect(toasts()).toHaveLength(1) // one for the change the user ended on
  })

  test('offline: the request is not parked; it fails, rolls back and says so', async () => {
    onlineManager.setOnline(false)
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    const { result, requests } = setup()
    act(() => result.current.mutate({ id: 'a', on: true }))
    await waitFor(() => expect(requests).toHaveLength(1))
    expect(result.current.isPaused).toBe(false)
    await act(async () => requests[0].reject(new TypeError('Failed to fetch')))
    expect(rowOf('a').on).toBe(false)
    expect(toasts()[0].message).toMatch(/You're offline/)
    await waitFor(() => expect(result.current.isPending).toBe(false))
  })

  test('cached data cleared while a change is pending (logout) does not come back on failure', async () => {
    const { result, requests } = setup()
    act(() => result.current.mutate({ id: 'a', on: true }))
    await waitFor(() => expect(requests).toHaveLength(1))
    act(() => client.removeQueries({ queryKey: KEY }))
    await act(async () => requests[0].reject(http(500, 'x')))
    expect(rows()).toBeUndefined()
  })
})

describe('out-of-order answers', () => {
  test('last click wins when the older answer arrives last', async () => {
    const { result, requests } = setup()
    act(() => result.current.mutate({ id: 'a', on: true }))
    act(() => result.current.mutate({ id: 'a', on: false }))
    await waitFor(() => expect(requests).toHaveLength(2))
    await act(async () => requests[1].resolve(item('a', { on: false, name: 'second' })))
    expect(rowOf('a')).toEqual(item('a', { on: false, name: 'second' }))
    await act(async () => requests[0].resolve(item('a', { on: true, name: 'first' })))
    expect(rowOf('a')).toEqual(item('a', { on: false, name: 'second' }))
  })

  test('an older answer never hides a newer pending change', async () => {
    const { result, requests } = setup()
    act(() => result.current.mutate({ id: 'a', on: true }))
    act(() => result.current.mutate({ id: 'a', on: false }))
    await waitFor(() => expect(requests).toHaveLength(2))
    await act(async () => requests[0].resolve(item('a', { on: true })))
    expect(rowOf('a').on).toBe(false)
    await act(async () => requests[1].resolve(item('a', { on: false, name: 'second' })))
    expect(rowOf('a').name).toBe('second')
  })

  test('the refetch waits for the whole group and then covers every settled change', async () => {
    const spy = vi.spyOn(client, 'invalidateQueries')
    const { result, requests } = setup({ optimistic: { invalidate: (v) => [['item', v.id]] } })
    act(() => result.current.mutate({ id: 'a', on: true }))
    act(() => result.current.mutate({ id: 'b', on: true }))
    await waitFor(() => expect(requests).toHaveLength(2))
    await act(async () => requests[0].resolve(item('a', { on: true })))
    expect(spy).not.toHaveBeenCalled()
    await act(async () => requests[1].resolve(item('b', { on: true })))
    expect(spy.mock.calls.map(([f]) => f.queryKey)).toEqual([['item', 'a'], ['item', 'b']])
  })
})

describe('adding: temp ids', () => {
  const add = {
    entity: (v) => `item:${v.tempId}`,
    patches: (v) => [{ queryKey: KEY, exact: true, update: (old) => [...old, item(v.tempId, { name: v.name })] }],
    reconcile: (saved, v, qc) => qc.setQueryData(KEY, (old) => old.map((r) => (r.id === v.tempId ? saved : r))),
  }

  test('the temp item becomes the saved one: no duplicate, not persisted while pending', async () => {
    const { result, requests } = setup({ optimistic: add })
    const hash = client.getQueryCache().find({ queryKey: KEY }).queryHash
    act(() => result.current.mutate({ tempId: makeTempId(), name: 'new' }))
    await waitFor(() => expect(requests).toHaveLength(1))
    expect(rows().filter((r) => isTempId(r.id))).toHaveLength(1)
    expect(hasPendingOptimisticWrite(hash)).toBe(true)
    await act(async () => requests[0].resolve(item('real', { name: 'new' })))
    expect(rows().map((r) => r.id)).toEqual(['a', 'b', 'real'])
    expect(hasPendingOptimisticWrite(hash)).toBe(false)
  })

  test("a confirmed add stays, with its real id, when another row's change then fails", async () => {
    const adding = setup({ optimistic: add })
    const editing = setup()
    act(() => adding.result.current.mutate({ tempId: makeTempId(), name: 'new' }))
    act(() => editing.result.current.mutate({ id: 'a', on: true }))
    await waitFor(() => expect(editing.requests).toHaveLength(1))
    await act(async () => adding.requests[0].resolve(item('real', { name: 'new' })))
    await act(async () => editing.requests[0].reject(http(500, 'x')))
    expect(rows().map((r) => r.id)).toEqual(['a', 'b', 'real'])
    expect(rowOf('a').on).toBe(false)
  })
})

describe('deleting behind Undo', () => {
  const del = {
    patches: (v) => [{ queryKey: KEY, exact: true, update: (old) => old.filter((r) => r.id !== v.id) }],
    reconcile: undefined,
    undo: { group: () => 'items-delete', message: (n) => `${n} deleted` },
  }

  test('Undo brings the row back, sends nothing and raises no error', async () => {
    const onError = vi.fn()
    const { result, mutationFn } = setup({ optimistic: del, onError })
    act(() => result.current.mutate({ id: 'a' }))
    await waitFor(() => expect(rows().map((r) => r.id)).toEqual(['b']))
    render(<ActionToaster />)
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    await waitFor(() => expect(rows().map((r) => r.id)).toEqual(['a', 'b']))
    await tick()
    expect(mutationFn).not.toHaveBeenCalled()
    expect(onError).not.toHaveBeenCalled()
    expect(toasts()).toHaveLength(0)
  })

  test('a refetch during the Undo window does not bring the row back; a refused delete does', async () => {
    const { result, requests } = setup({ optimistic: del })
    act(() => result.current.mutate({ id: 'a' }))
    await waitFor(() => expect(rows()).toHaveLength(1))
    await act(async () => { await client.fetchQuery({ queryKey: KEY, queryFn: async () => [item('a'), item('b', { name: 'fresh' })] }) })
    expect(rows()).toEqual([item('b', { name: 'fresh' })])
    act(() => flushUndoWindows())
    await waitFor(() => expect(requests).toHaveLength(1))
    await act(async () => requests[0].reject(http(403, 'You can only delete your own items.')))
    expect(rows()).toEqual([item('a'), item('b', { name: 'fresh' })])
    expect(toasts()[0].message).toBe("Couldn't save the item. You can only delete your own items.")
  })

  test('a list first loaded during the Undo window (new filter or page) also leaves the row out', async () => {
    const { result } = setup({ optimistic: { ...del, patches: (v) => [{ queryKey: ['items'], update: (old) => old.filter((r) => r.id !== v.id) }] } })
    act(() => result.current.mutate({ id: 'a' }))
    await waitFor(() => expect(rows()).toHaveLength(1))
    const other = ['items', 'p1', 'page 2']
    await act(async () => { await client.fetchQuery({ queryKey: other, queryFn: async () => [item('a'), item('c')] }) })
    expect(client.getQueryData(other).map((r) => r.id)).toEqual(['c'])
  })

  test('several deletes share one toast and are sent together', async () => {
    const { result, requests } = setup({ optimistic: del })
    act(() => { result.current.mutate({ id: 'a' }); result.current.mutate({ id: 'b' }) })
    await waitFor(() => expect(toasts().map((t) => t.message)).toEqual(['2 deleted']))
    expect(requests).toHaveLength(0)
    act(() => flushUndoWindows())
    await waitFor(() => expect(requests.map((r) => r.vars.id)).toEqual(['a', 'b']))
  })

  test('switching project during the Undo window, or before Retry, still acts on the project it was clicked in', async () => {
    const send = vi.fn().mockRejectedValueOnce(http(500, 'x')).mockResolvedValue({})
    const { result, rerender } = renderHook(({ project }) => useOptimisticMutation({
      mutationFn: (id) => send(project, id),
      optimistic: {
        group: () => `items:${project}`,
        patches: (id) => [{ queryKey: ['items', project], exact: true, update: (old) => old.filter((r) => r.id !== id) }],
        undo: { group: () => `items-delete:${project}`, message: () => 'deleted' },
      },
    }), { wrapper, initialProps: { project: 'p1' } })
    act(() => result.current.mutate('a'))
    await waitFor(() => expect(rows()).toHaveLength(1))
    rerender({ project: 'p2' })
    act(() => flushUndoWindows())
    await waitFor(() => expect(send).toHaveBeenCalledTimes(1))
    expect(send).toHaveBeenLastCalledWith('p1', 'a')
    await waitFor(() => expect(toasts().map((t) => t.action.label)).toEqual(['Retry']))
    expect(rows()).toHaveLength(2)

    act(() => toasts()[0].action.onClick())
    await waitFor(() => expect(rows()).toHaveLength(1))
    act(() => flushUndoWindows())
    await waitFor(() => expect(send).toHaveBeenCalledTimes(2))
    expect(send).toHaveBeenLastCalledWith('p1', 'a')
  })
})

test('friendlyError shows the server message only for a 4xx', () => {
  expect(friendlyError(http(409, 'This task changed.'), 'No.')).toBe('No. This task changed.')
  expect(friendlyError(http(500, 'MongoError'), 'No.')).toBe('No. The change was undone.')
  expect(friendlyError(http(401, 'jwt expired'), 'No.')).toBe('No. The change was undone.')
})
