import { queryKeys } from '@/lib/query/keys'
import { isTempId, makeTempId } from './optimistic'

/**
 * Optimistic config for "Mark as implemented" on one page of an issue / technical check (useOptimisticMutation's
 * `optimistic`): the page's badge flips to Implemented at once (a page with no task yet gets a temp_ task), a refusal
 * puts the old badge back with a Retry toast, and the task lists + summary refetch when it settles.
 */
export function taskImplementedOptimistic(projectId, issueKey) {
  return {
    group: () => `tasks:${projectId}`,
    entity: (url) => `task-page:${issueKey}:${url}`,
    patches: (url) => [{
      queryKey: queryKeys.tasks.activeUrls(projectId, issueKey),
      exact: true,
      update: (old) => {
        if (!old?.data) return old
        const taskMap = old.data.taskMap || {}
        const existing = taskMap[url]
        const next = existing
          ? { ...existing, status: 'implemented' }
          : { _id: makeTempId(), pageUrl: url, issueKey, status: 'implemented', _pending: true }
        return { ...old, data: { ...old.data, taskMap: { ...taskMap, [url]: next } } }
      },
    }],
    invalidate: () => [queryKeys.tasks.activeUrls(projectId, issueKey), queryKeys.tasks.all(projectId), queryKeys.tasks.summary(projectId)],
    errorMessage: "Couldn't mark the page as implemented.",
  }
}

/** The page's saved task, or null when it has none yet (or only an unconfirmed temp_ one): then a new task is created. */
export const savedTask = (task) => (task?._id && !isTempId(task._id) ? task : null)
