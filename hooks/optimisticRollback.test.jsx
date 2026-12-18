import React from 'react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

/**
 * Every optimistic user action, through its real hook: the change is in the cache before the server answers, and a 500 puts
 * back exactly what was there. The rules themselves (ordering, Undo, offline) are covered in lib/optimistic/optimistic.test.jsx.
 */
const h = vi.hoisted(() => ({ request: null }))
// Any service method is the same controllable request.
const service = vi.hoisted(() => () => ({ default: new Proxy({}, { get: (_t, name) => (name === 'then' || name === '__esModule' ? undefined : (...args) => h.request(name, args)) }) }))
vi.mock('@/lib/apiConfig', () => ({ default: 'http://api.test' }))
vi.mock('@/lib/apiService', service)
vi.mock('@/services/agentService', service)
vi.mock('@/services/weeklyTasksService', service)
vi.mock('@/services/aiVisibilityQuestionService', service)
vi.mock('@/services/myCompetitorsService', service)
vi.mock('@/services/referringDomainSettingsService', service)

import { queryKeys } from '@/lib/query/keys'
import { useOptimisticMutation } from '@/lib/optimistic/optimistic'
import { taskImplementedOptimistic } from '@/lib/optimistic/taskImplemented'
import { flushUndoWindows } from '@/lib/optimistic/undoWindow'
import { dismissActionToast, useActionToastStore } from '@/lib/optimistic/actionToasts'
import { useCreateLead, useDeleteLead, useDeleteTask, useUpdateLead, useUpdateScrapeFrequency } from './useDashboardQueries'
import { useSaveWeeklySettings, useWeeklyAction, weeklyKeys } from './useWeeklyPlan'
import { agentKeys, useDiscardReviewDraft, useSetAgentPolicy } from './useAgent'
import { monthPlanKey, useUpdateMonthPlanRow } from './useMonthPlan'
import { useUpdateQuestion } from './useAiVisibilityQuestions'
import { useDeleteAiCampaignAutomationPolicy, useDeleteAiCampaignDraft, useSetAiCampaignAutomationPolicyEnabled } from './useAiCampaign'
import { useDomainLists } from './useDomainLists'
import { useMyCompetitors } from './useMyCompetitors'
import { useAddKeyword, useDeleteKeyword } from './useKeywordQueries'
import { useUpdateCustomPlanRequest } from './system-admin/customPlanRequests'
import {
  socialProductKey, socialProductsKey, useApproveContent, useCreateSocialProduct, useDeleteSocialProduct,
  useReorderSocialProductImages, useUpdateSocialProduct,
} from './useSocialMediaAI'

const P = 'p1'
const leads = [...queryKeys.leads.all(P), 'list', { page: 1 }]
const lead = { _id: 'l1', name: 'Asha', status: 'new' }
const requests = ['system-admin', 'custom-plan-requests', 'list', {}]
const images = [{ mediaId: 'i1' }, { mediaId: 'i2' }]

/** [name, hook, act on it, cache key, data before, what must show at once, options] */
const ACTIONS = [
  ['lead: edit', () => useUpdateLead(P), (m) => m.mutate({ leadId: 'l1', updates: { status: 'won' } }), leads, { data: [lead] }, (d) => d.data[0].status === 'won'],
  ['lead: add', () => useCreateLead(P), (m) => m.mutate({ name: 'Ravi' }), leads, { data: [lead] }, (d) => d.data.length === 2 && d.data[0]._pending && d.data[0].id.startsWith('temp_')],
  ['lead: delete', () => useDeleteLead(P), (m) => m.mutate('l1'), leads, { data: [lead] }, (d) => d.data.length === 0, { undo: true }],
  ['task: delete', () => useDeleteTask(P), (m) => m.mutate('t1'), ['tasks', P, 'list', {}], { data: { tasks: [{ _id: 't1' }] } }, (d) => d.data.tasks.length === 0, { undo: true }],
  ['task: mark implemented', () => useOptimisticMutation({ mutationFn: () => h.request('x', []), optimistic: taskImplementedOptimistic(P, 'h1') }), (m) => m.mutate('/a'), queryKeys.tasks.activeUrls(P, 'h1'), { data: { taskMap: {} } }, (d) => d.data.taskMap['/a'].status === 'implemented'],
  ['weekly recheck', () => useUpdateScrapeFrequency(P), (m) => m.mutate('weekly'), ['projects', 'list'], { data: [{ _id: P, scrape_frequency: 'manual' }] }, (d) => d.data[0].scrape_frequency === 'weekly'],
  ...[['markDone', undefined, 'in_progress'], ['unmark', undefined, 'suggested'], ['skip', { reason: 'other' }, 'skipped'], ['snooze', 2, 'snoozed']].map(([name, vars, status]) => (
    [`weekly task: ${name}`, () => useWeeklyAction(P, 'w1')[name], (m) => m.mutate(vars), weeklyKeys.current(P), { tasks: [{ id: 'w1', status: 'before' }] }, (d) => d.tasks[0].status === status]
  )),
  ['weekly settings', () => useSaveWeeklySettings(P), (m) => m.mutate({ dayOfWeek: 3 }), weeklyKeys.settings(P), { settings: { dayOfWeek: 1 } }, (d) => d.settings.dayOfWeek === 3],
  ['agent: policy', () => useSetAgentPolicy(P), (m) => m.mutate({ tool: 'x', mode: 'never' }), agentKeys.policies(P), { data: { policies: [{ tool: 'x', mode: 'ask' }] } }, (d) => d.data.policies[0].mode === 'never'],
  ['agent: discard draft', () => useDiscardReviewDraft(P), (m) => m.mutate('d1'), agentKeys.drafts(P, 'draft'), { data: { drafts: [{ id: 'd1' }] } }, (d) => d.data.drafts.length === 0, { undo: true }],
  ['product: edit', () => useUpdateSocialProduct(P), (m) => m.mutate({ productId: 'a', fields: { name: 'New' } }), socialProductsKey(P), { products: [{ id: 'a', name: 'Old' }], total: 1 }, (d) => d.products[0].name === 'New', { ownError: true }],
  ['product: add', () => useCreateSocialProduct(P), (m) => m.mutate({ name: 'New' }), socialProductsKey(P), { products: [], total: 0 }, (d) => d.products[0]._pending && d.total === 1, { ownError: true }],
  ['product: delete', () => useDeleteSocialProduct(P), (m) => m.mutate('a'), socialProductsKey(P), { products: [{ id: 'a' }], total: 1 }, (d) => d.products.length === 0, { undo: true }],
  ['product: reorder images', () => useReorderSocialProductImages(P), (m) => m.mutate({ productId: 'a', mediaIds: ['i2', 'i1'] }), socialProductKey(P, 'a'), { id: 'a', images }, (d) => d.images[0].mediaId === 'i2'],
  ['month plan: edit row', () => useUpdateMonthPlanRow(P), (m) => m.mutate({ planId: 'x', slot: 0, fields: { topic: 'New' } }), monthPlanKey(P), { plan: { rows: [{ slot: 0, topic: 'Old' }] } }, (d) => d.plan.rows[0].topic === 'New'],
  ['question: toggle', () => useUpdateQuestion(P, 's1'), (m) => m.mutate({ questionId: 'q1', changes: { enabled: false } }), queryKeys.aiVisibilityQuestions.set(P, 's1'), { data: { questions: [{ id: 'q1', enabled: true }], counts: { enabled: 1 } } }, (d) => !d.data.questions[0].enabled && d.data.counts.enabled === 0],
  ['question: edit text', () => useUpdateQuestion(P, 's1'), (m) => m.mutate({ questionId: 'q1', changes: { text: 'New' } }), queryKeys.aiVisibilityQuestions.set(P, 's1'), { data: { questions: [{ id: 'q1', text: 'Old' }] } }, (d) => d.data.questions[0].text === 'New', { ownError: true }],
  ['campaign: delete draft', () => useDeleteAiCampaignDraft(P), (m) => m.mutate('c1'), ['ai-campaign', P, 'list', {}], { data: [{ _id: 'c1' }] }, (d) => d.data.length === 0, { undo: true }],
  ['campaign: delete policy', () => useDeleteAiCampaignAutomationPolicy('c1'), (m) => m.mutate('r1'), queryKeys.aiCampaign.automationPolicies('c1'), { data: [{ _id: 'r1' }] }, (d) => d.data.length === 0, { undo: true }],
  ['campaign: policy off', () => useSetAiCampaignAutomationPolicyEnabled('c1'), (m) => m.mutate({ policyId: 'r1', enabled: false }), queryKeys.aiCampaign.automationPolicies('c1'), { data: [{ _id: 'r1', enabled: true }] }, (d) => !d.data[0].enabled],
  ['referring domain: disavow', () => useDomainLists(P), (m) => { m.disavow('x.com') }, queryKeys.domainLists.detail(P), { data: { disavowed: [], reviewed: ['x.com'] } }, (d) => d.data.disavowed.length === 1 && d.data.reviewed.length === 0],
  ['my competitor: remove', () => useMyCompetitors(P), (m) => { m.remove('k1') }, null, { data: { competitors: [{ id: 'k1' }] } }, (d) => d.data.competitors.length === 0, { undo: true }],
  ['admin: custom plan status', () => useUpdateCustomPlanRequest(), (m) => m.mutate({ id: 'q', status: 'closed' }), requests, { data: { requests: [{ id: 'q', status: 'new' }] } }, (d) => d.data.requests[0].status === 'closed'],
  ['keyword: add', () => useAddKeyword(P), (m) => m.mutate('shoes'), queryKeys.keywords.list(P), { data: [{ keywords: [] }] }, (d) => d.data[0].keywords[0].last_scan_status === 'pending', { ownError: true }],
  ['keyword: delete', () => useDeleteKeyword(P), (m) => m.mutate('shoes'), queryKeys.keywords.list(P), { data: [{ keywords: [{ keyword: 'shoes' }] }] }, (d) => d.data[0].keywords.length === 0, { undo: true }],
  ['post: approve content', () => useApproveContent(P), (m) => m.mutate({ publicationId: 'x', version: 1, nextState: 'design_review' }), ['social', 'publishing', P, {}], { publications: [{ id: 'x', approval: { state: 'content_review' } }] }, (d) => d.publications[0].approval.state === 'design_review', { ownError: true }],
]

let client
let reject
const toasts = () => useActionToastStore.getState().toasts
const wrapper = ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity, gcTime: Infinity } } })
  h.request = vi.fn(() => new Promise((_resolve, r) => { reject = r }))
})
afterEach(() => {
  flushUndoWindows()
  act(() => toasts().forEach((t) => dismissActionToast(t.id)))
  cleanup()
})

describe('a forced 500 puts back exactly what was there', () => {
  test.each(ACTIONS)('%s', async (_name, useHook, run, keyOrNull, before, shows, { undo = false, ownError = false } = {}) => {
    const key = keyOrNull ?? queryKeys.myCompetitors.list(P)
    client.setQueryData(key, before)
    const { result } = renderHook(useHook, { wrapper })
    act(() => { run(result.current) })
    await waitFor(() => expect(shows(client.getQueryData(key))).toBeTruthy())
    if (undo) {
      expect(h.request).not.toHaveBeenCalled()
      expect(toasts()[0].action.label).toBe('Undo')
      act(() => flushUndoWindows())
    }
    await waitFor(() => expect(h.request).toHaveBeenCalledTimes(1))
    expect(shows(client.getQueryData(key))).toBeTruthy() // still no answer, still on screen

    // The refetch after the failure stays unanswered, so what is checked is the rollback itself.
    const fail = reject
    await act(async () => { fail(Object.assign(new Error('boom'), { status: 500 })) })
    expect(client.getQueryData(key)).toEqual(before)
    expect(toasts().map((t) => t.action?.label)).toEqual(ownError ? [] : ['Retry'])
  })
})

test('turning an automation policy ON is not shown until the server confirms it (it acts on the live ad account)', async () => {
  const key = queryKeys.aiCampaign.automationPolicies('c1')
  client.setQueryData(key, { data: [{ _id: 'r1', enabled: false }] })
  h.request = vi.fn().mockResolvedValue({ data: { _id: 'r1', enabled: true } })
  const { result } = renderHook(() => useSetAiCampaignAutomationPolicyEnabled('c1'), { wrapper })
  const seen = []
  const stop = client.getQueryCache().subscribe(() => seen.push([h.request.mock.calls.length, client.getQueryData(key).data[0].enabled]))
  await act(async () => { await result.current.mutateAsync({ policyId: 'r1', enabled: true }) })
  stop()
  expect(client.getQueryData(key).data[0].enabled).toBe(true)
  expect(seen.filter(([calls, on]) => on && calls === 0)).toEqual([])
})
