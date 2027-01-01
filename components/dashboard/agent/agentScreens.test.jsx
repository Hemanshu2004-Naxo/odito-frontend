import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, cleanup, fireEvent, waitFor, within, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

// No network: the agent API module and the socket service are mocked; React Query is real.
const api = vi.hoisted(() => ({
  approveChange: vi.fn(), rejectChange: vi.fn(), undoChange: vi.fn(), reapplyChange: vi.fn(), listRunSuggestions: vi.fn(), dislikeSuggestion: vi.fn(), chooseSuggestion: vi.fn(), getRun: vi.fn(), cancelRun: vi.fn(), startRun: vi.fn(),
  getPolicies: vi.fn(), setPolicy: vi.fn(), listChanges: vi.fn(), countChanges: vi.fn(), listRuns: vi.fn(), getTools: vi.fn(), listReviewDrafts: vi.fn(),
  listConversations: vi.fn(), getConversation: vi.fn(),
}))
vi.mock('@/services/agentService', () => ({ default: api, agentService: api }))
const sock = vi.hoisted(() => {
  const handlers = new Map()
  return {
    handlers,
    addEventListener: vi.fn((e, h) => { handlers.set(e, h) }),
    removeEventListener: vi.fn((e) => { handlers.delete(e) }),
    joinProject: vi.fn(),
    onConnectionStateChange: vi.fn(() => () => {}),
    getState: () => 'connected',
  }
})
vi.mock('@/lib/socketService', () => ({ default: sock, ConnectionState: { CONNECTED: 'connected', RECONNECTING: 'reconnecting' } }))
vi.mock('@/lib/apiService', () => ({ default: { downloadWordPressPlugin: vi.fn() } }))
vi.mock('@/contexts/ProjectContext', () => ({ useProject: () => ({ activeProject: { _id: 'p1', main_url: 'https://shop.example/' } }) }))
vi.mock('@/components/layout/page-header-context', () => ({ usePageHeader: vi.fn() }))
vi.mock('@/hooks/useDashboardQueries', () => ({ useReplyToBusinessProfileReview: () => ({ mutate: vi.fn(), isPending: false, reset: vi.fn(), error: null }) }))
vi.mock('@/components/dashboard/google-visibility/business-profile/reviews/ReplyComposerDialog', () => ({ default: () => null }))
const nav = vi.hoisted(() => ({ push: vi.fn(), params: new URLSearchParams() }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: nav.push, replace: nav.push }), usePathname: () => '/app/agent', useSearchParams: () => nav.params }))

import RunProposals from './RunProposals'
import AgentConversation, { RunTurn } from './AgentConversation'
import AgentApprovalsPage from './AgentApprovalsPage'
import AgentChangeLogPage from './AgentChangeLogPage'
import AgentSettingsPage, { BridgeState } from './AgentSettingsPage'
import AgentChatPage from './AgentChatPage'
import { FIX_TEXT } from './ChatComposer'
import { useAgentLive } from '@/hooks/useAgent'

const wrap = (ui) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>)
}
const CHANGE = {
  id: 'c1', runId: 'r1', tool: 'meta_title', status: 'proposed', target: { url: 'https://shop.example/about', field: 'title' },
  before: 'Old title that is too long for search', after: 'About Shop Example | shop.example', reason: 'The old title is cut off in search results.',
  review: { humanRequired: false, note: null }, expiresAt: '2026-12-04T10:00:00Z', createdAt: '2026-11-27T09:00:00Z',
}
const ALT = (id, after) => ({ ...CHANGE, id, tool: 'image_alt', before: null, after, target: { url: `https://shop.example/${id}`, field: 'alt' } })
const FAQ = { ...CHANGE, id: 'f1', tool: 'faq_schema', after: [{ question: 'Is it safe?', answer: 'Ask your doctor.' }], review: { humanRequired: true, note: 'Medical content.' } }
const TOOLS = {
  connections: { wordpress: { connected: true }, searchConsole: { connected: true }, businessProfile: { connected: false } },
  bridge: { installed: true, version: '1.7.0', ok: true, requiredVersion: '1.5.0', latestVersion: '1.7.0' },
  tools: [
    { name: 'read_issues', kind: 'read', risk: 'low', available: true, reason: null, policy: 'ask' },
    { name: 'propose_meta_title', kind: 'propose', risk: 'medium', available: true, reason: null, policy: 'ask' },
    { name: 'draft_review_reply', kind: 'draft', risk: 'medium', available: false, reason: 'NOT_CONNECTED', connection: 'business_profile', policy: 'ask' },
  ],
}
/** listChanges mock: by status filter. countChanges (the status boxes) reads the same map's totals, see beforeEach. */
const changesBy = (map) => (pid, { status } = {}) => {
  const items = map[status || 'all'] || []
  return Promise.resolve({ data: { items, total: map[`${status || 'all'}Total`] ?? items.length } })
}

beforeEach(() => {
  Object.values(api).forEach((f) => f.mockReset())
  sock.handlers.clear(); nav.push.mockReset(); nav.params = new URLSearchParams()
  api.getTools.mockResolvedValue({ data: TOOLS })
  api.listRuns.mockResolvedValue({ data: { runs: [], total: 0 } })
  api.listConversations.mockResolvedValue({ data: { conversations: [], total: 0 } })
  api.listChanges.mockImplementation(changesBy({}))
  // One counts call answers every status from whatever listChanges mock the test installed.
  api.countChanges.mockImplementation(async (pid) => {
    const totalOf = async (status) => (await api.listChanges(pid, { status, page: 1, limit: 1 }))?.data?.total
    const byStatus = {}
    for (const s of ['proposed', 'verified', 'rolled_back', 'failed', 'rejected']) byStatus[s] = await totalOf(s)
    return { data: { total: await totalOf(undefined), byStatus } }
  })
  api.listReviewDrafts.mockResolvedValue({ data: { drafts: [] } })
})
afterEach(cleanup)

describe('RunProposals (chat permission card)', () => {
  it('"Allow and publish" covers low-risk changes only, confirms every exact value, then approves each', async () => {
    const list = [ALT('a1', 'A red bike'), ALT('a2', 'Blue shop front'), CHANGE]
    api.approveChange.mockResolvedValue({ data: { status: 'verified' } })
    wrap(<RunProposals projectId="p1" proposals={list} host="shop.example" />)
    const card = screen.getByTestId('permission-card')
    expect(card.textContent).toContain('Allow odito to publish 2 low-risk changes?')
    expect(card.textContent).toMatch(/1 other change is not included/)
    fireEvent.click(within(card).getByRole('button', { name: 'Allow and publish' }))
    const dialog = await screen.findByRole('alertdialog')
    expect(dialog.textContent).toContain('A red bike')
    expect(dialog.textContent).toContain('Blue shop front')
    expect(dialog.textContent).not.toContain('About Shop Example')
    expect(api.approveChange).not.toHaveBeenCalled()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Allow and publish' }))
    await waitFor(() => expect(api.approveChange).toHaveBeenCalledTimes(2))
    expect(api.approveChange.mock.calls.map((c) => c[1])).toEqual(['a1', 'a2'])
    expect((await screen.findByText(/2 changes published/)).textContent).toBeTruthy()
  })

  it('medium-risk only: no bulk button; "Don\'t allow" rejects every open proposal after a confirmation', async () => {
    api.rejectChange.mockResolvedValue({ data: {} })
    wrap(<RunProposals projectId="p1" proposals={[CHANGE, { ...CHANGE, id: 'c2' }]} host="shop.example" />)
    const card = screen.getByTestId('permission-card')
    expect(card.textContent).toContain('2 changes need your OK: press OK on each row')
    expect(within(card).queryByRole('button', { name: 'Allow and publish' })).toBe(null)
    expect(within(card).getByRole('link', { name: 'Review one by one' }).getAttribute('href')).toBe('/app/agent/approvals')
    fireEvent.click(within(card).getByRole('button', { name: "Don't allow" }))
    fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Reject all' }))
    await waitFor(() => expect(api.rejectChange).toHaveBeenCalledTimes(2))
    expect(await screen.findByText(/nothing was changed on your site/)).toBeTruthy()
  })

  it('every open row has its own OK: the same confirmation with the exact value, then only that change is approved', async () => {
    api.approveChange.mockResolvedValue({ data: { ...CHANGE, status: 'verified' } })
    wrap(<RunProposals projectId="p1" proposals={[CHANGE, { ...CHANGE, id: 'c2', target: { url: 'https://shop.example/team', field: 'title' }, after: 'Team | shop.example' }, { ...CHANGE, id: 'c3', status: 'verified' }]} host="shop.example" />)
    const oks = screen.getAllByRole('button', { name: /^OK: approve/ })
    expect(oks).toHaveLength(2) // the verified row has none
    fireEvent.click(screen.getByRole('button', { name: 'OK: approve Meta title for /team' }))
    const dialog = await screen.findByRole('alertdialog')
    expect(dialog.textContent).toContain('Team | shop.example')
    expect(api.approveChange).not.toHaveBeenCalled()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Approve and apply' }))
    await waitFor(() => expect(api.approveChange).toHaveBeenCalledTimes(1))
    expect(api.approveChange).toHaveBeenCalledWith('p1', 'c2')
    expect(await screen.findByText(/Approved: Meta title for \/team/)).toBeTruthy()
  })

  it('a breadcrumb row shows the exact JSON-LD for every page, in the row and in its OK confirmation', async () => {
    const trail = (name, path) => [{ name: 'Home', url: 'https://naxonify.com/' }, { name, url: `https://naxonify.com${path}` }]
    const crumbs = { ...CHANGE, id: 'bc1', tool: 'breadcrumb_schema', target: { type: 'site', id: 'breadcrumbs', url: 'https://naxonify.com/', field: 'breadcrumb_schema' }, before: { enabled: false },
      after: { enabled: true, pages: [{ url: 'https://naxonify.com/landing/', trail: trail('Landing Page', '/landing/') }, { url: 'https://naxonify.com/team/', trail: trail('Team', '/team/') }] } }
    wrap(<RunProposals projectId="p1" proposals={[crumbs]} host="naxonify.com" />)
    expect(screen.getByRole('cell', { name: 'Whole site' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Show the schema for the whole site' }))
    const details = screen.getByTestId('proposal-details-bc1')
    const landing = JSON.parse(within(details).getByLabelText('JSON-LD for /landing/').textContent)
    expect(landing).toEqual({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', '@id': 'https://naxonify.com/landing/#odito-breadcrumb',
      itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: 'https://naxonify.com/' }, { '@type': 'ListItem', position: 2, name: 'Landing Page', item: 'https://naxonify.com/landing/' }] })
    expect(within(details).getByLabelText('JSON-LD for /team/')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'OK: approve Breadcrumb schema (whole site) for the whole site' }))
    const dialog = await screen.findByRole('alertdialog')
    expect(dialog.textContent).toContain('Turn on breadcrumb schema for the whole site?')
    expect(within(dialog).getByLabelText('JSON-LD for /team/').textContent).toContain('"name": "Team"')
  })

  it('after publishing: done summary and "Undo all" shows the values it restores', async () => {
    api.undoChange.mockResolvedValue({ data: {} })
    wrap(<RunProposals projectId="p1" proposals={[{ ...CHANGE, status: 'verified' }, { ...CHANGE, id: 'c2', status: 'executed' }]} />)
    expect(screen.getByText(/Done\. 2 changes published\./)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Undo all' }))
    const dialog = await screen.findByRole('alertdialog')
    expect(dialog.textContent).toContain('Old title that is too long for search')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Undo all' }))
    await waitFor(() => expect(api.undoChange).toHaveBeenCalledTimes(2))
  })
})

describe('Approvals page', () => {
  it('groups by risk, counts in the boxes, human-review changes locked until confirmed, blocked rows offer a re-proposal', async () => {
    const blocked = { ...CHANGE, id: 'b1', status: 'failed', error: { code: 'LIVE_VALUE_CHANGED' }, updatedAt: new Date().toISOString() }
    api.listChanges.mockImplementation(changesBy({ proposed: [ALT('a1', 'A red bike'), CHANGE, FAQ], failed: [blocked] }))
    api.approveChange.mockResolvedValue({ data: { ...CHANGE, status: 'verified' } })
    api.startRun.mockResolvedValue({ data: { runId: 'r9' } })
    wrap(<AgentApprovalsPage />)
    expect((await screen.findByTestId('ap-kpi-all')).textContent).toContain('4')
    expect(screen.getByTestId('ap-kpi-low').textContent).toContain('1')
    expect(screen.getByTestId('ap-kpi-medium').textContent).toContain('3')
    expect(screen.getByTestId('ap-kpi-blocked').textContent).toContain('1')
    // Bulk approve exists for low and medium risk; the FAQ (human review) is never part of it.
    expect(screen.getByRole('button', { name: 'Approve 1 low risk change' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Approve 1 medium risk change' })).toBeTruthy()
    // FAQ (human review) is locked until the review box is ticked.
    const faqRow = screen.getAllByTestId('proposal-row').find((r) => r.textContent.includes('FAQ schema'))
    fireEvent.click(within(faqRow).getByRole('button', { name: 'Approve' }))
    expect(screen.queryByRole('alertdialog')).toBe(null)
    expect(screen.getByText(/Tick the human review box/)).toBeTruthy()
    fireEvent.click(screen.getByRole('checkbox'))
    fireEvent.click(within(faqRow).getByRole('button', { name: 'Approve' }))
    const dialog = await screen.findByRole('alertdialog')
    expect(dialog.textContent).toContain('Q: Is it safe?')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Approve and publish' }))
    await waitFor(() => expect(api.approveChange).toHaveBeenCalledWith('p1', 'f1'))
    // Blocked row: re-propose starts a one-change run and opens it in the chat.
    const bRow = screen.getAllByTestId('proposal-row').find((r) => r.textContent.includes('Live value changed'))
    fireEvent.click(within(bRow).getByRole('button', { name: 'Ask agent to re-propose' }))
    await waitFor(() => expect(api.startRun).toHaveBeenCalledWith('p1', expect.objectContaining({ kind: 'custom', maxProposals: 1 })))
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith('/app/agent?run=r9'))
  })

  it('medium risk: Approve all publishes one proposal per page and field, and leaves the duplicate for the owner', async () => {
    const t1 = { ...CHANGE, id: 'm1', target: { url: 'https://shop.example/a', field: 'title' }, after: 'Title A' }
    const t2 = { ...CHANGE, id: 'm2', target: { url: 'https://shop.example/b', field: 'title' }, after: 'Title B' }
    const dup = { ...CHANGE, id: 'm3', target: { url: 'https://shop.example/a', field: 'title' }, after: 'Title A, other wording' }
    api.listChanges.mockImplementation(changesBy({ proposed: [t1, t2, dup], failed: [] }))
    api.approveChange.mockResolvedValue({ data: { ...CHANGE, status: 'verified' } })
    wrap(<AgentApprovalsPage />)
    fireEvent.click(await screen.findByRole('button', { name: 'Approve all 2 medium risk changes' }))
    const dialog = await screen.findByRole('alertdialog')
    expect(dialog.textContent).toContain('Title A')
    expect(dialog.textContent).toContain('Title B')
    expect(dialog.textContent).toContain('1 other proposal for the same page and field is left for you to choose')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Approve and publish all' }))
    await waitFor(() => expect(api.approveChange).toHaveBeenCalledTimes(2))
    expect(api.approveChange.mock.calls.map((c) => c[1])).toEqual(['m1', 'm2'])
  })

  it('source filter: Weekly tasks shows only Weekly Tasks proposals (proposedBy.kind system), AI Agent the rest', async () => {
    const weekly = { ...CHANGE, id: 'w1', target: { url: 'https://shop.example/weekly-page', field: 'title' }, proposedBy: { kind: 'system' } }
    const mine = { ...CHANGE, id: 'g1', target: { url: 'https://shop.example/agent-page', field: 'title' }, proposedBy: { kind: 'agent' } }
    api.listChanges.mockImplementation(changesBy({ proposed: [weekly, mine], failed: [] }))
    wrap(<AgentApprovalsPage />)
    expect((await screen.findByTestId('ap-kpi-all')).textContent).toContain('2')
    fireEvent.click(screen.getByTestId('ap-source-weekly'))
    expect(screen.getByTestId('ap-source-weekly').getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByTestId('ap-kpi-all').textContent).toContain('1')
    expect(screen.getAllByTestId('proposal-row').map((r) => r.textContent).join(' ')).toContain('weekly-page')
    expect(screen.getAllByTestId('proposal-row').map((r) => r.textContent).join(' ')).not.toContain('agent-page')
    fireEvent.click(screen.getByTestId('ap-source-agent'))
    expect(screen.getAllByTestId('proposal-row').map((r) => r.textContent).join(' ')).toContain('agent-page')
    expect(screen.getAllByTestId('proposal-row').map((r) => r.textContent).join(' ')).not.toContain('weekly-page')
  })

  it('nothing waiting: the empty state', async () => {
    wrap(<AgentApprovalsPage />)
    expect(await screen.findByText('Nothing waiting for you')).toBeTruthy()
  })
})

describe('Change log page', () => {
  it('status boxes from the server totals; undo confirms the exact value inline; rollback_conflict says undo is blocked', async () => {
    const verified = { ...CHANGE, status: 'verified', approval: { at: '2026-11-27T10:00:00Z' }, history: [{ status: 'proposed', at: CHANGE.createdAt }, { status: 'approved' }, { status: 'executed' }, { status: 'verified' }] }
    api.listChanges.mockImplementation(changesBy({ all: [verified, { ...CHANGE, id: 'c2', status: 'rollback_conflict' }], allTotal: 12, verifiedTotal: 9, rolled_backTotal: 1, failedTotal: 1, rejectedTotal: 1 }))
    api.undoChange.mockResolvedValue({ data: { ...CHANGE, status: 'rolled_back' } })
    wrap(<AgentChangeLogPage />)
    await waitFor(() => expect(screen.getByTestId('log-kpi-all').textContent).toContain('12'))
    expect(screen.getByTestId('log-kpi-verified').textContent).toContain('9')
    expect(await screen.findByText('Undo blocked')).toBeTruthy()
    // First row starts open with its timeline.
    expect(screen.getByRole('list', { name: 'History' }).textContent).toMatch(/Proposed.*Approved.*Published.*Verified/)
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    const group = screen.getByRole('group', { name: 'Confirm undo' })
    expect(group.textContent).toContain('This will restore exactly:')
    expect(group.textContent).toContain('Old title that is too long for search')
    fireEvent.click(within(group).getByRole('button', { name: 'Confirm undo' }))
    await waitFor(() => expect(api.undoChange).toHaveBeenCalledWith('p1', 'c1'))
  })

  it('shows the full page URL as a link, and the open row says exactly what changed', async () => {
    const url = 'https://shop.example/services/white-label-website-design-agency/wordpress-website'
    const verified = { ...CHANGE, status: 'verified', target: { ...CHANGE.target, url }, after: 'White Label WordPress Website Design Services | Shop' }
    api.listChanges.mockImplementation(changesBy({ all: [verified], allTotal: 1 }))
    wrap(<AgentChangeLogPage />)
    const link = (await screen.findAllByTestId('log-url'))[0]
    expect(link.textContent).toBe(url)
    expect(link.getAttribute('href')).toBe(url)
    expect(link.getAttribute('target')).toBe('_blank')
    const box = screen.getByTestId('log-what-changed')
    expect(box.textContent).toContain(url)
    expect(box.textContent).toContain('Old title that is too long for search')
    expect(box.textContent).toContain('White Label WordPress Website Design Services | Shop')
  })

  it('an undone change offers Reapply (row and history); it confirms the exact value, then calls reapply', async () => {
    const undone = { ...CHANGE, status: 'rolled_back', approval: { at: '2026-11-27T10:00:00Z' }, history: [{ status: 'proposed', at: CHANGE.createdAt }, { status: 'approved' }, { status: 'executing' }, { status: 'verified' }, { status: 'rolling_back' }, { status: 'rolled_back' }] }
    const verified = { ...CHANGE, id: 'c2', status: 'verified' }
    api.listChanges.mockImplementation(changesBy({ all: [undone, verified], allTotal: 2 }))
    api.reapplyChange.mockResolvedValue({ data: { ...undone, status: 'verified' } })
    wrap(<AgentChangeLogPage />)
    expect(await screen.findByTestId('log-reapply')).toBeTruthy()
    expect(screen.getAllByTestId('log-reapply')).toHaveLength(1)
    expect(screen.getByTestId('log-reapply-detail')).toBeTruthy()
    fireEvent.click(screen.getByTestId('log-reapply-detail'))
    const group = screen.getByRole('group', { name: 'Confirm reapply' })
    expect(group.textContent).toContain('This will write again exactly:')
    expect(group.textContent).toContain('About Shop Example | shop.example')
    expect(api.reapplyChange).not.toHaveBeenCalled()
    fireEvent.click(within(group).getByRole('button', { name: 'Confirm reapply' }))
    await waitFor(() => expect(api.reapplyChange).toHaveBeenCalledWith('p1', 'c1'))
  })

  it('a reapply the server stopped (page edited after the undo) says so honestly; a request failure shows an error', async () => {
    const stopped = { ...CHANGE, status: 'rolled_back', reapply: { error: { code: 'REAPPLY_CONFLICT', message: 'x' } }, history: [{ status: 'rolled_back' }, { status: 'executing', code: 'REAPPLY' }, { status: 'rolled_back', code: 'REAPPLY_CONFLICT' }] }
    api.listChanges.mockImplementation(changesBy({ all: [stopped], allTotal: 1 }))
    api.reapplyChange.mockRejectedValue(Object.assign(new Error('nope'), { status: 409, code: 'NOT_REAPPLIABLE' }))
    wrap(<AgentChangeLogPage />)
    expect(await screen.findByText(/Reapply stopped: The page was edited after the undo/)).toBeTruthy()
    expect(screen.getByRole('list', { name: 'History' }).textContent).toContain('Reapplying')
    fireEvent.click(screen.getByTestId('log-reapply'))
    fireEvent.click(within(screen.getByRole('group', { name: 'Confirm reapply' })).getByRole('button', { name: 'Confirm reapply' }))
    expect((await screen.findByRole('alert')).textContent).toBe('Only an undone change can be reapplied.')
  })
})

describe('Settings page', () => {
  it('connections (only the ones the agent uses), tool permissions with Auto disabled, Never calls the policy route', async () => {
    api.getPolicies.mockResolvedValue({ data: { policies: [{ tool: 'read_issues', kind: 'read', mode: 'ask' }, { tool: 'propose_meta_title', kind: 'propose', mode: 'ask' }, { tool: 'draft_review_reply', kind: 'draft', mode: 'ask' }] } })
    api.setPolicy.mockResolvedValue({ data: { policies: [] } })
    wrap(<AgentSettingsPage />)
    expect((await screen.findByRole('link', { name: 'Connect Business Profile' })).getAttribute('href')).toBe('/app/google-visibility/business-profile')
    expect(screen.queryByText('Google Analytics')).toBe(null)
    expect(screen.queryByText(/cPanel/)).toBe(null)
    const write = await screen.findByRole('radiogroup', { name: 'Propose a meta title' })
    expect(within(write).getAllByRole('radio').map((r) => r.textContent)).toEqual(['Ask first', 'Auto', 'Never'])
    const auto = within(write).getByRole('radio', { name: 'Auto' })
    expect(auto.disabled).toBe(true)
    fireEvent.click(auto)
    expect(api.setPolicy).not.toHaveBeenCalled()
    const read = screen.getByRole('radiogroup', { name: 'Read SEO issues' })
    expect(within(read).getAllByRole('radio').map((r) => r.textContent)).toEqual(['Allowed', 'Never'])
    expect(screen.getByText('Needs Business Profile')).toBeTruthy()
    fireEvent.click(within(write).getByRole('radio', { name: 'Never' }))
    await waitFor(() => expect(api.setPolicy).toHaveBeenCalledWith('p1', 'propose_meta_title', 'never'))
  })

  it('Bridge states: install, out of date (version), connect WordPress, none when fine', () => {
    const { unmount, rerender } = wrap(<BridgeState tools={{ ...TOOLS, bridge: { installed: false, ok: false, requiredVersion: '1.5.0' } }} />)
    expect(screen.getByTestId('agent-state-bridge').textContent).toContain('Install the Odito plugin')
    unmount()
    wrap(<BridgeState tools={{ ...TOOLS, bridge: { installed: true, version: '1.2.0', ok: false, requiredVersion: '1.5.0' } }} />)
    expect(screen.getByTestId('agent-state-bridge').textContent).toContain('Odito plugin out of date')
    cleanup()
    wrap(<BridgeState tools={{ ...TOOLS, connections: { wordpress: { connected: true, problem: { code: 'SITE_BLOCKING_ODITO', title: 'Your site is blocking Odito', message: 'A firewall refused the request.', steps: ['x'] } } }, bridge: { installed: false, ok: false } }} />)
    expect(screen.queryByTestId('agent-state-bridge')).toBe(null)
    expect(screen.getByTestId('agent-state-site-problem').textContent).toMatch(/blocking Odito.*firewall refused/)
    expect(screen.getByRole('link', { name: 'See how to fix it' }).getAttribute('href')).toBe('/app/settings/profile')
    cleanup()
    wrap(<BridgeState tools={{ ...TOOLS, connections: { wordpress: { connected: false } } }} />)
    expect(screen.getByTestId('agent-state-connect')).toBeTruthy()
    cleanup()
    wrap(<BridgeState tools={TOOLS} />)
    expect(screen.queryByTestId('agent-state-bridge')).toBe(null)
    void rerender
  })
})

describe('Chat page', () => {
  it('home: a suggestion only fills the box; Send starts a custom run and opens it; the fix suggestion starts fix_issues', async () => {
    api.startRun.mockResolvedValue({ data: { runId: 'r5' } })
    wrap(<AgentChatPage />)
    expect(await screen.findByText(/What should we work on\?/)).toBeTruthy()
    // Not on the default tab: switch to "Ask & analyse" first.
    fireEvent.click(screen.getByRole('tab', { name: /Ask & analyse/ }))
    fireEvent.click(screen.getByRole('button', { name: /Are my important pages indexed\?/ }))
    const box = screen.getByRole('textbox', { name: 'Message odito' })
    expect(box.value).toMatch(/indexed by Google/)
    expect(api.startRun).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Send' }))
    await waitFor(() => expect(api.startRun).toHaveBeenCalledWith('p1', expect.objectContaining({ kind: 'custom', text: expect.stringMatching(/indexed/) })))
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith(expect.stringMatching(/^\/app\/agent\?chat=.+-r5$/)))
    fireEvent.click(screen.getByRole('tab', { name: /Fix issues/ }))
    fireEvent.click(screen.getByRole('button', { name: new RegExp(FIX_TEXT) }))
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Message odito' }), { key: 'Enter' })
    await waitFor(() => expect(api.startRun).toHaveBeenLastCalledWith('p1', { kind: 'fix_issues', maxProposals: 3 }))
  })

  it('home: a short message like "Hi" can be sent (only a blank box cannot)', async () => {
    api.startRun.mockResolvedValue({ data: { runId: 'r6' } })
    wrap(<AgentChatPage />)
    expect(await screen.findByText(/What should we work on\?/)).toBeTruthy()
    const box = screen.getByRole('textbox', { name: 'Message odito' })
    fireEvent.change(box, { target: { value: '   ' } })
    expect(screen.getByRole('button', { name: 'Send' }).disabled).toBe(true)
    fireEvent.change(box, { target: { value: 'Hi' } })
    expect(screen.getByRole('button', { name: 'Send' }).disabled).toBe(false)
    fireEvent.keyDown(box, { key: 'Enter' })
    await waitFor(() => expect(api.startRun).toHaveBeenCalledWith('p1', expect.objectContaining({ kind: 'custom', text: 'Hi' })))
  })

  it('rail: one row per chat, grouped by day with a status line; an open proposal in ANY message shows "Waiting for your OK"', async () => {
    const now = new Date().toISOString()
    api.listConversations.mockResolvedValue({ data: { conversations: [
      { id: 'r1', task: { kind: 'custom', text: 'Fix the homepage title' }, runCount: 2, runIds: ['r1', 'r1b'], createdAt: now, updatedAt: now, latestRun: { id: 'r1b', status: 'completed', task: { kind: 'custom', text: 'And the about page?' } } },
      { id: 'r2', task: { kind: 'fix_issues' }, runCount: 1, runIds: ['r2'], createdAt: '2020-01-01T00:00:00Z', updatedAt: '2020-01-01T00:00:00Z', latestRun: { id: 'r2', status: 'completed', task: { kind: 'fix_issues' } } },
    ], total: 2 } })
    // The open proposal belongs to the chat's FIRST message, not its latest.
    api.listChanges.mockImplementation(changesBy({ proposed: [{ ...CHANGE, runId: 'r1' }] }))
    wrap(<AgentChatPage />)
    const rail = await screen.findByRole('complementary', { name: 'Your chats' })
    await waitFor(() => expect(rail.textContent).toContain('Waiting for your OK'))
    expect(rail.textContent).toMatch(/Today.*Fix the homepage title.*Older.*Fix my most important SEO issues/)
    expect(rail.textContent).not.toContain('And the about page?')
    fireEvent.change(within(rail).getByRole('searchbox'), { target: { value: 'homepage' } })
    expect(rail.textContent).not.toContain('Fix my most important SEO issues')
    fireEvent.click(within(rail).getByRole('button', { name: /Fix the homepage title/ }))
    expect(nav.push).toHaveBeenCalledWith(expect.stringMatching(/^\/app\/agent\?chat=.+-r1$/))
  })

  const turn = (id, text, status = 'completed', finalSummary = `Answer to ${text}`) => ({ id, conversationId: 'r1', status, task: { kind: 'custom', text }, counters: {}, finalSummary })
  const openChat = (runs) => {
    nav.params = new URLSearchParams('run=r1')
    api.getConversation.mockResolvedValue({ data: { conversation: { id: 'r1', runCount: runs.length }, runs } })
    api.getRun.mockImplementation((pid, id) => Promise.resolve({ data: { run: runs.find((r) => r.id === id), steps: [], proposals: [] } }))
  }

  it('an open chat shows every message in order; the next message continues THIS chat (conversationId) and stays here', async () => {
    openChat([turn('r1', 'How many open issues do I have?'), turn('r1b', 'Which matter most?')])
    api.startRun.mockResolvedValue({ data: { runId: 'r1c', run: { id: 'r1c', conversationId: 'r1' } } })
    wrap(<AgentChatPage />)
    expect(await screen.findByText('Answer to Which matter most?')).toBeTruthy()
    expect(await screen.findByText('Answer to How many open issues do I have?')).toBeTruthy()
    const turns = screen.getAllByRole('region', { name: /^Message:/ })
    expect(turns.map((t) => t.getAttribute('aria-label'))).toEqual(['Message: How many open issues do I have?', 'Message: Which matter most?'])
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('How many open issues do I have?')
    expect(screen.queryByText(/A new message starts a new chat/)).toBe(null)
    fireEvent.change(screen.getByRole('textbox', { name: 'Message odito' }), { target: { value: 'Fix the first one please' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send' }))
    await waitFor(() => expect(api.startRun).toHaveBeenCalledWith('p1', { kind: 'custom', text: 'Fix the first one please', maxProposals: 3, conversationId: 'r1' }))
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Message odito' }).value).toBe(''))
    expect(nav.push).not.toHaveBeenCalled()
    // "New chat" leaves the chat; the next message from the home screen starts a new one (no conversationId).
    fireEvent.click(screen.getByRole('button', { name: 'New chat' }))
    expect(nav.push).toHaveBeenCalledWith('/app/agent')
  })

  it('an old ?run= link becomes the readable address once the chat is loaded', async () => {
    openChat([turn('r1', 'How many open issues do I have?')])
    wrap(<AgentChatPage />)
    await screen.findByText('Answer to How many open issues do I have?')
    await waitFor(() => expect(window.location.search).toBe('?chat=how-many-open-issues-do-i-have-r1'))
    window.history.replaceState(null, '', '/')
  })

  it('a sent message shows at once, before the server answers, and never turns into grey bars', async () => {
    openChat([turn('r1', 'How many open issues do I have?')])
    let answer
    api.startRun.mockReturnValue(new Promise((r) => { answer = r }))
    wrap(<AgentChatPage />)
    await screen.findByText('Answer to How many open issues do I have?')
    const box = screen.getByRole('textbox', { name: 'Message odito' })
    fireEvent.change(box, { target: { value: 'What first?' } })
    fireEvent.keyDown(box, { key: 'Enter' })
    expect(box.value).toBe('')
    expect(screen.getByRole('region', { name: 'Message: What first?' }).textContent).toContain('Thinking…')
    // The reloads never finish: the turn must stand on the start answer alone, and the slow tools check is not repeated.
    api.getConversation.mockReturnValue(new Promise(() => {})); api.getRun.mockReturnValue(new Promise(() => {}))
    const toolCalls = api.getTools.mock.calls.length
    await act(async () => { answer({ data: { runId: 'r2', run: { ...turn('r2', 'What first?', 'queued', null) } } }) })
    await waitFor(() => expect(screen.getByRole('button', { name: 'Stop' })).toBeTruthy())
    expect(screen.getAllByText('What first?').length).toBe(1)
    expect(screen.queryByText(/^Loading this/)).toBe(null)
    expect(api.getTools.mock.calls.length).toBe(toolCalls)
    // Finished, saved answer still loading: no empty "Thought it through".
    act(() => { sock.handlers.get('agent:run:status')({ projectId: 'p1', runId: 'r2', status: 'completed' }) })
    expect(within(screen.getByRole('region', { name: 'Message: What first?' })).getByText('Thinking…')).toBeTruthy()
  })

  it('home: the sent message replaces the home screen at once; a refusal puts the text back with the reason', async () => {
    let refuse
    api.startRun.mockReturnValue(new Promise((_, r) => { refuse = r }))
    wrap(<AgentChatPage />)
    const box = await screen.findByRole('textbox', { name: 'Message odito' })
    fireEvent.change(box, { target: { value: 'Hi there' } })
    fireEvent.keyDown(box, { key: 'Enter' })
    expect(screen.getByRole('region', { name: 'Message: Hi there' }).textContent).toContain('Thinking…')
    expect(screen.queryByText(/What should we work on\?/)).toBe(null)
    await act(async () => { refuse(Object.assign(new Error('x'), { status: 500 })) })
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Message odito' }).value).toBe('Hi there'))
    expect(screen.getByRole('alert')).toBeTruthy()
    expect(screen.queryByRole('region', { name: 'Message: Hi there' })).toBe(null)
  })

  it('while the newest message is still working, Send is Stop; the next message can be typed but not sent', async () => {
    openChat([turn('r1', 'How many open issues do I have?'), turn('r1b', 'Which matter most?', 'running', null)])
    wrap(<AgentChatPage />)
    expect(await screen.findByText(/odito is still answering/)).toBeTruthy()
    fireEvent.change(screen.getByRole('textbox', { name: 'Message odito' }), { target: { value: 'Another question here' } })
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Message odito' }), { key: 'Enter' })
    expect(api.startRun).not.toHaveBeenCalled()
    expect(screen.getByRole('textbox', { name: 'Message odito' }).value).toBe('Another question here')
    expect(screen.queryByRole('button', { name: 'Send' })).toBe(null)
    fireEvent.click(screen.getByRole('button', { name: 'Stop' }))
    await waitFor(() => expect(api.cancelRun).toHaveBeenCalled())
  })

  it('a chat that no longer exists says so and offers a new chat', async () => {
    nav.params = new URLSearchParams('run=gone')
    api.getConversation.mockRejectedValue(Object.assign(new Error('Not found'), { status: 404 }))
    wrap(<AgentChatPage />)
    expect(await screen.findByText('Chat not found')).toBeTruthy()
  })
})

describe('AgentMarkdown', () => {
  it('renders headings, rules, lists and bold as elements; never HTML from the text', async () => {
    const { AgentMarkdown } = await import('./parts')
    const { container } = render(<AgentMarkdown text={'Intro line\n\n---\n\n## Summary\n\n**What I checked**\n- **Title**: new one\n- second\n1. first\n<img src=x onerror=alert(1)>'} />)
    expect(container.querySelector('h3').textContent).toBe('Summary')
    expect(container.querySelector('hr')).toBeTruthy()
    expect(container.querySelectorAll('ul li').length).toBe(2)
    expect(container.querySelectorAll('ol li').length).toBe(1)
    expect(container.querySelector('strong').textContent).toBe('What I checked')
    expect(container.querySelector('img')).toBe(null)
    expect(container.textContent).not.toMatch(/\*\*|##/)
  })
  it('renders a Markdown table as a table (the GA comparison answer showed raw pipes)', async () => {
    const { AgentMarkdown } = await import('./parts')
    const { container } = render(<AgentMarkdown text={'**Per-day averages:**\n| | Users/day | Sessions/day |\n|--|--|--|\n| 27 Sep-16 Oct | ~81 | ~85 |\n| Last 30 days | **~57** | ~60 |\nSo users per day are down.'} />)
    expect(container.querySelectorAll('th').length).toBe(3)
    expect(container.querySelectorAll('tbody tr').length).toBe(2)
    expect(container.querySelector('tbody tr td').textContent).toBe('27 Sep-16 Oct')
    expect(container.querySelector('tbody strong').textContent).toBe('~57')
    expect(container.textContent).not.toMatch(/\||--/)
  })
})

describe('live socket updates', () => {
  function Live({ runId }) {
    const { byRun } = useAgentLive('p1')
    return <RunTurn projectId="p1" runId={runId} live={byRun[runId]} />
  }
  it('join the project room; status/step events refetch the run and move it through its states', async () => {
    const run = (status, extra = {}) => ({ data: { run: { id: 'r1', projectId: 'p1', status, task: { kind: 'fix_issues', maxProposals: 2 }, counters: { steps: 1, toolCalls: 1 }, ...extra }, steps: [{ index: 0, type: 'tool_result', toolName: 'read_issues' }], proposals: [] } })
    api.getRun.mockResolvedValue(run('running'))
    wrap(<Live runId="r1" />)
    // ChatGPT/Claude style: one word for what it is doing now, no tool names, no step boxes.
    expect(await screen.findByText('Thinking…')).toBeTruthy()
    expect(screen.queryByText(/read_issues|Read SEO issues/)).toBe(null)
    expect(sock.joinProject).toHaveBeenCalledWith('p1')
    act(() => { sock.handlers.get('agent:run:step')({ projectId: 'p1', runId: 'r1', index: 1, type: 'tool_use', toolName: 'read_page_seo' }) })
    expect(await screen.findByText('Checking…')).toBeTruthy()
    act(() => { sock.handlers.get('agent:run:step')({ projectId: 'p1', runId: 'r1', index: 2, type: 'tool_use', toolName: 'propose_meta_title' }) })
    expect(await screen.findByText('Generating…')).toBeTruthy()
    expect(screen.queryByRole('list', { name: 'Agent work log' })).toBe(null)
    act(() => { sock.handlers.get('agent:run:status')({ projectId: 'other', runId: 'r1', status: 'completed' }) })
    api.getRun.mockResolvedValue(run('completed', { finalSummary: 'I proposed a new title for /about.', stopReason: 'end_turn' }))
    act(() => { sock.handlers.get('agent:run:status')({ projectId: 'p1', runId: 'r1', status: 'completed' }) })
    expect(await screen.findByText('I proposed a new title for /about.')).toBeTruthy()
    expect(screen.queryByText(/…$/)).toBe(null)
    // Done: a quiet "Thought it through" that expands into plain lines.
    fireEvent.click(screen.getByRole('button', { name: /Thought/ }))
    expect(screen.getByRole('list', { name: 'Agent work log' }).textContent).toContain('Checked your data')
    api.getRun.mockResolvedValue(run('cancelled', { stopReason: 'cancelled' }))
    act(() => { sock.handlers.get('agent:run:status')({ projectId: 'p1', runId: 'r1', status: 'cancelled' }) })
    expect(await screen.findByText('Run stopped')).toBeTruthy()
  })

  it('shows the answer while it is written, and keeps it until the saved answer is loaded', async () => {
    const run = (status, extra = {}) => ({ data: { run: { id: 'r1', projectId: 'p1', status, task: { kind: 'custom', text: 'What are you?' }, counters: {}, ...extra }, steps: [], proposals: [] } })
    api.getRun.mockResolvedValue(run('running'))
    wrap(<Live runId="r1" />)
    await screen.findByText('Thinking…')
    const say = (p) => act(() => { sock.handlers.get('agent:run:text')({ projectId: 'p1', runId: 'r1', ...p }) })
    say({ turn: 1, offset: 0, text: 'Let me check' })
    await waitFor(() => expect(screen.getByTestId('agent-answer').textContent).toBe('Let me check'))
    expect(screen.queryByText(/…$/)).toBe(null) // the text itself shows it is writing
    act(() => { sock.handlers.get('agent:run:step')({ projectId: 'p1', runId: 'r1', index: 1, type: 'tool_use', toolName: 'read_page_seo' }) })
    expect(await screen.findByText('Checking…')).toBeTruthy()
    say({ turn: 2, offset: 0, text: 'I am ' })
    say({ turn: 2, offset: 5, text: 'the **agent**' })
    say({ projectId: 'other', turn: 2, offset: 0, text: 'Not mine' })
    await waitFor(() => expect(screen.getByTestId('agent-answer').textContent).toBe('I am the agent'))
    expect(document.querySelectorAll('.agent-word').length).toBe(4) // each word fades in
    expect(screen.queryByRole('button', { name: 'Copy answer' })).toBe(null)
    // Finished, but the saved answer is not here yet: the text stays.
    let land
    api.getRun.mockReturnValue(new Promise((r) => { land = r }))
    act(() => { sock.handlers.get('agent:run:status')({ projectId: 'p1', runId: 'r1', status: 'completed' }) })
    expect(screen.getByTestId('agent-answer').textContent).toBe('I am the agent')
    await act(async () => { land(run('completed', { finalSummary: 'I am the agent for your site.' })) })
    await waitFor(() => expect(screen.getByTestId('agent-answer').textContent).toBe('I am the agent for your site.'))
    expect(await screen.findByRole('button', { name: 'Copy answer' })).toBeTruthy()
    await waitFor(() => expect(document.querySelectorAll('[data-testid="agent-answer"] .agent-word').length).toBe(0)) // plain text once it is all in
  })

  it('an answer stopped half way stays, with a quiet note instead of the big card', async () => {
    api.getRun.mockResolvedValue({ data: { run: { id: 'r4', status: 'cancelled', stopReason: 'cancelled', finalSummary: 'The first half of **the pl', task: { kind: 'custom', text: 'Plan?' }, counters: {} }, steps: [], proposals: [] } })
    wrap(<RunTurn projectId="p1" runId="r4" onRetry={vi.fn()} />)
    expect((await screen.findByTestId('agent-answer')).textContent).toBe('The first half of the pl')
    expect(screen.getByText(/You stopped this answer/)).toBeTruthy()
    expect(screen.queryByText('Run stopped')).toBe(null)
    expect(screen.getByRole('button', { name: 'Ask again' })).toBeTruthy()
  })

  it('a failed run says no change was made and offers Try again', async () => {
    api.getRun.mockResolvedValue({ data: { run: { id: 'r3', status: 'failed', error: { code: 'AGENT_BUSY' }, task: { kind: 'custom', text: 'Check my titles' }, counters: {} }, steps: [], proposals: [] } })
    const onRetry = vi.fn()
    wrap(<RunTurn projectId="p1" runId="r3" onRetry={onRetry} />)
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('No changes were made to your site')
    fireEvent.click(within(alert).getByRole('button', { name: 'Try again' }))
    expect(onRetry).toHaveBeenCalledWith({ kind: 'custom', text: 'Check my titles' })
  })

  it('a failed background refresh keeps the conversation on screen (no full-page error)', async () => {
    api.getRun.mockResolvedValueOnce({ data: { run: { id: 'r2', status: 'running', task: { kind: 'custom', text: 'Fix the homepage title' }, counters: {} }, steps: [], proposals: [CHANGE] } })
    wrap(<Live runId="r2" />)
    expect(await screen.findByTestId('permission-card')).toBeTruthy()
    api.getRun.mockRejectedValue(Object.assign(new Error('Failed to fetch'), { status: 0 }))
    act(() => { sock.handlers.get('agent:run:status')({ projectId: 'p1', runId: 'r2', status: 'running' }) })
    expect(await screen.findByText(/Could not refresh this message just now/)).toBeTruthy()
    expect(screen.getByTestId('permission-card')).toBeTruthy()
    expect(screen.getAllByText('Fix the homepage title').length).toBeGreaterThan(0)
    expect(screen.queryByText('Could not load this message.')).toBe(null)
  })
})

describe('agent avatar', () => {
  it('shows the Odito mark (brand kit "on dark" file) on the navy tile, decorative for screen readers', async () => {
    const { AgentAvatar } = await import('./parts')
    const { container } = render(<AgentAvatar />)
    const img = container.querySelector('img')
    expect(decodeURIComponent(img.getAttribute('src'))).toContain('/logo/odito-mark-on-dark.png')
    expect(img.getAttribute('alt')).toBe('')
    expect(container.firstChild.getAttribute('aria-hidden')).toBe('true')
  })
})

describe('Apply-to-your-website card (suggest_change, no WordPress)', () => {
  const result = (over = {}) => ({ index: 7, type: 'tool_result', toolName: 'suggest_change', isError: false, contentPreview: JSON.stringify({
    pageUrl: 'https://krishna.example/age-limit-for-lasik-surgery', field: 'meta_description', fieldLabel: 'Meta description',
    value: 'Wondering if you are too old for LASIK? Learn what age limits apply.', chars: 68,
    currentValue: '<untrusted_evidence label="currentvalue">Is there an age limit?</untrusted_evidence>', reason: 'Too long now.', apply: 'manual_until_wordpress', ...over }) })
  it('shows the page, the new text, Copy text and Connect WordPress; site text unwrapped; errors and other tools ignored', async () => {
    const { default: RunSuggestions, runSuggestions } = await import('./SuggestionCards')
    expect(runSuggestions([result(), { ...result(), isError: true }, { ...result(), toolName: 'read_crawled_page' }, { ...result(), contentPreview: '{"cut' }]).length).toBe(1)
    wrap(<RunSuggestions steps={[result()]} />)
    const card = screen.getByTestId('suggestion-card')
    expect(within(card).getByText('/age-limit-for-lasik-surgery')).toBeTruthy()
    expect(within(card).getByText(/too old for LASIK/)).toBeTruthy()
    expect(card.textContent).toMatch(/Now: Is there an age limit\?/); expect(card.textContent).not.toMatch(/untrusted/)
    expect(within(card).getByRole('link', { name: /Connect WordPress/ }).getAttribute('href')).toBe('/app/settings/profile')
    const writeText = vi.fn(async () => {})
    Object.assign(navigator, { clipboard: { writeText } })
    fireEvent.click(within(card).getByRole('button', { name: /Copy text/ }))
    await waitFor(() => expect(writeText).toHaveBeenCalledWith('Wondering if you are too old for LASIK? Learn what age limits apply.'))
    await waitFor(() => expect(within(card).getByRole('button', { name: /Copied/ })).toBeTruthy())
  })
  it('on a Wix site (not connected): Connect Wix and Wix editor steps, never Connect WordPress', async () => {
    api.getTools.mockResolvedValue({ data: { ...TOOLS, site: { platform: 'wix', platformSource: 'address' }, connections: { wordpress: { connected: false }, wix: { connected: false }, searchConsole: { connected: false }, businessProfile: { connected: false } } } })
    const { default: RunSuggestions } = await import('./SuggestionCards')
    wrap(<RunSuggestions projectId="p1" steps={[result({ pageUrl: 'https://samir.wixsite.com/vibrant-online-store' })]} />)
    const card = screen.getByTestId('suggestion-card')
    expect(await within(card).findByRole('link', { name: /Connect Wix/ })).toBeTruthy()
    expect(within(card).queryByRole('link', { name: /Connect WordPress/ })).toBeNull()
    expect(within(card).getByTestId('manual-note').textContent).toMatch(/Wix editor.*SEO settings.*Or connect Wix/)
    expect(card.textContent).not.toMatch(/WordPress|SEO plugin/)
  })
  it('on a connected Wix site, image alt text: no connect button, says it is yours to paste', async () => {
    api.getTools.mockResolvedValue({ data: { ...TOOLS, site: { platform: 'wix', platformSource: 'connection' }, connections: { wordpress: { connected: false }, wix: { connected: true, homepageUrl: 'https://samir.wixsite.com/vibrant-online-store' }, searchConsole: { connected: false }, businessProfile: { connected: false } } } })
    const { default: RunSuggestions } = await import('./SuggestionCards')
    wrap(<RunSuggestions projectId="p1" steps={[result({ pageUrl: 'https://samir.wixsite.com/vibrant-online-store/blog', field: 'image_alt', fieldLabel: 'Image alt text', imageUrl: 'https://static.wixstatic.com/a.jpg' })]} />)
    const card = screen.getByTestId('suggestion-card')
    await waitFor(() => expect(within(card).getByTestId('manual-note').textContent).toMatch(/click the image.*this one is yours to paste/))
    expect(within(card).queryByRole('link', { name: /Connect/ })).toBeNull()
  })
  it('renders nothing when the run made no suggestion', async () => {
    const { default: RunSuggestions } = await import('./SuggestionCards')
    const { container } = wrap(<RunSuggestions steps={[]} />)
    expect(container.innerHTML).toBe('')
  })
})

describe('Suggestion review card (like / another one / pick one)', () => {
  const step = { index: 3, type: 'tool_result', toolName: 'suggest_change', isError: false, contentPreview: JSON.stringify({
    suggestionId: 's1', pageUrl: 'https://shop.example/shop', field: 'meta_title', fieldLabel: 'Meta title', value: 'Shop SEO Services | Shop', chars: 24, apply: 'like_to_propose' }) }
  const cand = (value) => ({ value, reason: 'Names the offer first.', source: 'agent', chars: value.length })
  const sugg = (over = {}) => ({ id: 's1', runId: 'r1', field: 'meta_title', fieldLabel: 'Meta title', pageUrl: 'https://shop.example/shop', imageUrl: null, currentValue: 'Shop - Infiniite',
    candidates: [cand('Shop SEO Services | Shop')], maxCandidates: 3, status: 'open', chosenIndex: null, changeId: null, lastError: null, ...over })
  const show = async (s, props = {}) => {
    api.listRunSuggestions.mockResolvedValue({ data: { items: [s] } })
    const { default: RunSuggestions } = await import('./SuggestionCards')
    wrap(<RunSuggestions projectId="p1" runId="r1" steps={[step]} {...props} />)
    return screen.findByTestId('review-card')
  }

  it('open: asks if they like it; Like it sends no value (the server uses the stored one); Don’t like it asks for another', async () => {
    api.chooseSuggestion.mockResolvedValue({ data: sugg({ status: 'accepted', chosenIndex: 0 }) })
    api.dislikeSuggestion.mockResolvedValue({ data: sugg() })
    const card = await show(sugg())
    expect(card.textContent).toContain('Do you like this meta title?')
    expect(card.textContent).toContain('Now: Shop - Infiniite')
    fireEvent.click(within(card).getByRole('button', { name: /try another \(2 left\)/ }))
    await waitFor(() => expect(api.dislikeSuggestion).toHaveBeenCalledWith('p1', 's1'))
    fireEvent.click(within(card).getByRole('button', { name: /Like it/ }))
    await waitFor(() => expect(api.chooseSuggestion).toHaveBeenCalledWith('p1', 's1', undefined))
  })

  it('the third one offers "show all 3"; choosing lets the owner pick one of the three', async () => {
    const three = [cand('First title for the shop page'), cand('Second title for the shop page'), cand('Third title for the shop page')]
    let card = await show(sugg({ candidates: three }))
    expect(card.textContent).toContain('Suggestion 3 of 3')
    expect(within(card).getByRole('button', { name: /show all 3/ })).toBeTruthy()
    cleanup()
    api.chooseSuggestion.mockResolvedValue({ data: sugg({ candidates: three, status: 'accepted', chosenIndex: 1 }) })
    card = await show(sugg({ candidates: three, status: 'choosing' }))
    const use = within(card).getByRole('button', { name: 'Use this one' })
    expect(use.disabled).toBe(true)
    expect(within(card).getAllByRole('radio')).toHaveLength(3)
    fireEvent.click(within(card).getByLabelText(/Second title/))
    fireEvent.click(use)
    await waitFor(() => expect(api.chooseSuggestion).toHaveBeenCalledWith('p1', 's1', 1))
  })

  it('accepted: says it waits for approval in the change log, and "Do the next one" sends the follow-up', async () => {
    const onNext = vi.fn()
    const card = await show(sugg({ status: 'accepted', chosenIndex: 0, changeId: 'c9' }), { onNext })
    expect(card.textContent).toContain('Added to the change log')
    expect(within(card).getByRole('link', { name: 'Review in Change log' }).getAttribute('href')).toBe('/app/agent/changes')
    fireEvent.click(within(card).getByTestId('suggestion-next'))
    expect(onNext).toHaveBeenCalled()
  })

  it('accepted without WordPress: copy card; a failed action shows an honest error', async () => {
    let card = await show(sugg({ status: 'accepted_manual', chosenIndex: 0 }))
    expect(within(card).getByRole('button', { name: /Copy text/ })).toBeTruthy()
    expect(within(card).queryByTestId('suggestion-next')).toBe(null)
    cleanup()
    api.dislikeSuggestion.mockRejectedValue(Object.assign(new Error('x'), { code: 'REGENERATE_FAILED' }))
    card = await show(sugg())
    fireEvent.click(within(card).getByRole('button', { name: /try another/ }))
    expect((await within(card).findByRole('alert')).textContent).toMatch(/could not be written just now/)
  })
})

describe('Wix approval card for any page (wix_page_seo)', () => {
  const PRODUCT = 'https://samir.wixsite.com/vibrant-online-store/product-page/baseball-cap'
  const wixChange = (over = {}) => ({ ...CHANGE, id: 'w1', tool: 'wix_page_seo', target: { type: 'page', id: 'STORES_PRODUCT:prod-1', url: PRODUCT, field: 'seo_tags' },
    before: { title: 'Baseball Cap | Vibrant Online Store', description: 'A cap.', hasOverride: false, tags: [] },
    after: { title: 'Baseball Cap | Vibrant Online Store', description: 'A bright cotton baseball cap with an adjustable strap.', hasOverride: true, tags: [], changed: ['description'] }, ...over })
  it('a description-only change shows just the description pair, says the title is not changed, and asks to publish the meta description on the page', async () => {
    const { default: ApprovalCard } = await import('./ApprovalCard')
    wrap(<ApprovalCard projectId="p1" change={wixChange()} />)
    const values = screen.getByTestId('wix-approval-values')
    expect(values.textContent).toMatch(/Meta description now.*A cap\..*New meta description.*adjustable strap/)
    expect(values.textContent).not.toMatch(/SEO title now/)
    expect(values.textContent).toMatch(/The SEO title is not changed/)
    fireEvent.click(screen.getByRole('button', { name: 'Approve and apply' }))
    expect(await screen.findByText('Publish this meta description on your Wix page?')).toBeTruthy()
  })
  it('verified: "Live and verified" names the page and the meta description', async () => {
    const { default: ApprovalCard } = await import('./ApprovalCard')
    wrap(<ApprovalCard projectId="p1" change={wixChange({ status: 'verified', verification: { ok: true, live: { ok: true, state: 'live' } } })} />)
    expect(screen.getByText('Live and verified: the public page shows the new meta description.')).toBeTruthy()
  })
})

describe('Organization schema: Person -> Company needs its own explicit yes', () => {
  const PERSON_TO_COMPANY = {
    ...CHANGE, id: 'org1', tool: 'organization_schema', target: { type: 'site', id: 'organization', url: 'https://naxonify.com/', field: 'organization_schema' },
    before: { values: { kind: 'person', localSeo: 'off', name: 'Naxonify', logo: '', type: '', address: '' } },
    after: { values: { kind: 'company', localSeo: 'on', name: 'Naxonify', logo: '', type: '', address: '{"streetAddress":"12 MG Road","addressLocality":"Ahmedabad"}' }, labels: { kind: 'Company', localSeo: 'On', address: '12 MG Road, Ahmedabad' }, identityChange: true, pages: ['https://naxonify.com/team'] },
  }

  it('the OK confirmation shows Person -> Company and stays disabled until "this site represents a company" is ticked', async () => {
    api.approveChange.mockResolvedValue({ data: { ...PERSON_TO_COMPANY, status: 'verified' } })
    wrap(<RunProposals projectId="p1" proposals={[PERSON_TO_COMPANY]} host="naxonify.com" />)
    fireEvent.click(screen.getByRole('button', { name: /^OK: approve/ }))
    const dialog = await screen.findByRole('alertdialog')
    expect(dialog.textContent).toContain('Site represents: Company')
    expect(dialog.textContent).toContain('Rank Math Local SEO module: On')
    expect(dialog.textContent).toContain('Business address: 12 MG Road, Ahmedabad')
    expect(dialog.textContent).toContain('and 1 more page')
    expect(within(dialog).getByTestId('identity-change').textContent).toContain('Google will identify the whole site as this organization')
    const confirm = within(dialog).getByRole('button', { name: 'Approve and apply' })
    expect(confirm.disabled).toBe(true)
    fireEvent.click(confirm)
    expect(api.approveChange).not.toHaveBeenCalled()
    fireEvent.click(within(dialog).getByRole('checkbox', { name: /this site represents a company/ }))
    expect(confirm.disabled).toBe(false)
    fireEvent.click(confirm)
    await waitFor(() => expect(api.approveChange).toHaveBeenCalledWith('p1', 'org1'))
  })

  it('an ordinary Organization change (no identity switch) needs no extra tick', async () => {
    const plain = { ...PERSON_TO_COMPANY, id: 'org2', before: { values: { kind: 'company', name: 'N', address: '' } }, after: { values: { kind: 'company', name: 'N', address: '{"streetAddress":"12 MG Road","addressLocality":"Ahmedabad"}' } } }
    wrap(<RunProposals projectId="p1" proposals={[plain]} host="naxonify.com" />)
    fireEvent.click(screen.getByRole('button', { name: /^OK: approve/ }))
    const dialog = await screen.findByRole('alertdialog')
    expect(within(dialog).queryByTestId('identity-change')).toBe(null)
    expect(within(dialog).getByRole('button', { name: 'Approve and apply' }).disabled).toBe(false)
  })
})
