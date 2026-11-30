import { useContext, useEffect } from 'react'
import { QueryClientContext } from '@tanstack/react-query'

/** Server event: a Standard task's answer was saved for one device of one keyword (see serpStandardDelivery.js). */
export const RANK_UPDATED_EVENT = 'keyword:rank_updated'
/** While a device is "Checking…", refetch this often in case a socket event was missed (disconnected tab, other instance). */
export const PENDING_REFETCH_MS = 20_000

/** Loaded on first use: the socket module needs the browser environment (and NEXT_PUBLIC_API_URL) at import time. */
const loadSocket = () => import('@/lib/socketService')

/**
 * Keeps the tracked-keyword list live while ranking checks finish in the background: on `keyword:rank_updated` for this project the
 * list (and that keyword's details) are refetched, so the row updates without a page reload. Desktop and mobile arrive separately.
 * The event only says WHICH row changed; the data always comes from the API, never from the event.
 */
export function useKeywordRankLive(projectId, { hasPending = false, socketLoader = loadSocket } = {}) {
  // Tolerates a tree without a QueryClientProvider (some isolated renders): then there is nothing to refresh and the hook is a no-op.
  const queryClient = useContext(QueryClientContext)

  useEffect(() => {
    if (!projectId || !queryClient) return undefined
    let cancelled = false
    let cleanup = () => {}
    const refresh = () => queryClient.invalidateQueries({ queryKey: ['keywords', projectId] })
    const onUpdate = (payload) => {
      if (payload && String(payload.projectId) !== String(projectId)) return
      refresh()
    }
    socketLoader().then(({ default: socketService, ConnectionState }) => {
      if (cancelled || !socketService) return
      socketService.joinProject(projectId)
      socketService.addEventListener(RANK_UPDATED_EVENT, onUpdate)
      const unsubscribeState = socketService.onConnectionStateChange?.((next, prev) => {
        if (next === ConnectionState?.CONNECTED && prev && prev !== ConnectionState?.CONNECTING) {
          socketService.joinProject(projectId)
          refresh() // events sent while disconnected were missed
        }
      })
      cleanup = () => {
        socketService.removeEventListener(RANK_UPDATED_EVENT, onUpdate)
        if (typeof unsubscribeState === 'function') unsubscribeState()
      }
    }).catch(() => { /* no socket (tests, SSR, misconfiguration): the pending refetch below still updates the row */ })
    return () => { cancelled = true; cleanup() }
  }, [projectId, queryClient, socketLoader])

  useEffect(() => {
    if (!projectId || !hasPending || !queryClient) return undefined
    const timer = setInterval(() => queryClient.invalidateQueries({ queryKey: ['keywords', projectId] }), PENDING_REFETCH_MS)
    return () => clearInterval(timer)
  }, [projectId, hasPending, queryClient])
}
