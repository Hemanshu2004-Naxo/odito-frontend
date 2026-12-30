import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import agentService from "@/services/agentService"
import apiService from "@/lib/apiService"
import { queryKeys } from "@/lib/query/keys"

const data = (r) => { if (!r?.success) throw new Error(r?.message || "Something went wrong. Try again."); return r.data }
const keyOf = (projectId, checkId) => queryKeys.wordpress.schemaTypeCheck(projectId, checkId)

/** The check of all affected pages; polled while the server works on it. */
export function useSchemaTypeCheck(projectId, checkId) {
  return useQuery({
    queryKey: keyOf(projectId, checkId),
    queryFn: () => agentService.getSchemaTypeCheck(projectId, checkId).then(data),
    enabled: !!projectId && !!checkId,
    staleTime: 0,
    refetchInterval: (q) => (q.state.data?.job?.running ? 1500 : false),
  })
}

export function useSchemaTypeActions(projectId, checkId) {
  const qc = useQueryClient()
  const key = keyOf(projectId, checkId)
  const show = (view) => { if (view?.pages) qc.setQueryData(key, view) }
  // the server checks each changed page again: the On-Page list and its counts must not come from the cache
  const issuesChanged = () => qc.invalidateQueries({ queryKey: queryKeys.issues.onpage(projectId) })
  const settled = () => {
    issuesChanged()
    qc.invalidateQueries({ queryKey: key })
    qc.invalidateQueries({ queryKey: queryKeys.wordpress.authorFixEligibility(projectId) })
  }
  const opts = { retry: false, onSuccess: show, onError: settled }
  return {
    issuesChanged,
    retry: useMutation({ ...opts, mutationFn: () => agentService.retrySchemaTypeCheck(projectId, checkId).then(data) }),
    preview: useMutation({ ...opts, mutationFn: (body) => agentService.previewSchemaTypes(projectId, checkId, body).then(data) }),
    apply: useMutation({ ...opts, mutationFn: (pages) => agentService.applySchemaTypes(projectId, checkId, pages).then(data) }),
    // the existing per-page rollback; the server then checks the page again
    undo: useMutation({ retry: false, onSettled: settled, mutationFn: ({ taskId }) => apiService.rollbackAuthorSchemaFix(taskId, { issueKeys: ["invalid_schema_type"] }).then(data) }),
    refreshSite: useMutation({ ...opts, mutationFn: () => agentService.getSchemaTypeCheck(projectId, checkId, { refresh: true }).then(data) }),
  }
}
