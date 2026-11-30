import { describe, it, expect } from 'vitest'
import {
  bulkApproval, changeOutcome, runStatusView, taskProgress, valueText, canUndo, changeStatusView,
  groupRunsByDay, runMeta, workedLabel, agentPhase, agentStepDone, thoughtLabel, changesCsv, changeTimeline, isBlocked, SUGGESTION_CATEGORIES, SUGGESTION_TAGS,
} from './agentView'
import { agentErrorMessage } from './agentErrors'

const ch = (over = {}) => ({ id: Math.random().toString(36).slice(2), tool: 'image_alt', status: 'proposed', review: { humanRequired: false }, ...over })

describe('bulk approval rules', () => {
  it('allows only low-risk open proposals without human review, at least two', () => {
    const a = ch(); const b = ch(); const c = ch({ tool: 'meta_title' }); const d = ch({ review: { humanRequired: true } }); const e = ch({ status: 'verified' })
    const r = bulkApproval([a, b, c, d, e])
    expect(r.allowed).toBe(true)
    expect(r.ids).toEqual([a.id, b.id])
  })
  it('never across risk levels: medium-risk proposals are never bulk-approved, one low is not enough', () => {
    expect(bulkApproval([ch({ tool: 'meta_title' }), ch({ tool: 'meta_description' })]).allowed).toBe(false)
    expect(bulkApproval([ch(), ch({ tool: 'canonical' })]).allowed).toBe(false)
  })
})

describe('change outcomes and states', () => {
  it('explains every result after approve and undo', () => {
    expect(changeOutcome({ status: 'verified' }).tone).toBe('good')
    expect(changeOutcome({ status: 'executed' }).text).toMatch(/could not be confirmed/)
    expect(changeOutcome({ status: 'failed', error: { code: 'LIVE_VALUE_CHANGED' } }).text).toMatch(/edited since/)
    expect(changeOutcome({ status: 'apply_uncertain' }).text).toMatch(/did not confirm/)
    expect(changeOutcome({ status: 'rollback_conflict' }).text).toMatch(/nothing was changed/)
    expect(changeOutcome({ status: 'rolled_back' }).text).toMatch(/original value is back/)
    expect(changeOutcome({ status: 'proposed' })).toBe(null)
  })
  it('undo only for applied changes', () => {
    expect(['verified', 'executed'].every((s) => canUndo({ status: s }))).toBe(true)
    expect(['proposed', 'rolled_back', 'failed', 'rollback_conflict'].some((s) => canUndo({ status: s }))).toBe(false)
    expect(changeStatusView('proposed').label).toBe('Needs your OK')
  })
  it('FAQ pairs and empty values as text', () => {
    expect(valueText(null)).toBe(null)
    expect(valueText([{ question: 'Q1?', answer: 'A1.' }])).toBe('Q: Q1?\nA: A1.')
  })
  it('task progress counts settled changes', () => {
    expect(taskProgress([{ status: 'verified' }, { status: 'proposed' }, { status: 'rejected' }, { status: 'executing' }])).toEqual({ done: 2, total: 4, pct: 50 })
  })
})

describe('run states', () => {
  it('has a clear message for failed, cancelled, interrupted and each limit', () => {
    expect(runStatusView({ status: 'cancelled' }).message).toMatch(/cancelled/)
    expect(runStatusView({ status: 'interrupted' }).message).toMatch(/interrupted/)
    expect(runStatusView({ status: 'limit_reached', stopReason: 'token_budget' }).message).toMatch(/usage budget/)
    expect(runStatusView({ status: 'limit_reached', stopReason: 'wall_clock' }).message).toMatch(/time limit/)
    expect(runStatusView({ status: 'failed', error: { code: 'LLM_NOT_CONFIGURED' } }).message).toMatch(/not set up/)
    expect(runStatusView({ status: 'failed', stopReason: 'refusal' }).message).toMatch(/declined/)
    expect(runStatusView({ status: 'running' }).busy).toBe(true)
  })
  it('error codes become readable messages; nothing raw is shown', () => {
    expect(agentErrorMessage({ code: 'BRIDGE_REQUIRED' })).toMatch(/Odito SEO Bridge/)
    expect(agentErrorMessage({ code: 'LIMIT_REACHED', details: { limit: 'proposals_per_15_minutes' } })).toMatch(/per 15 minutes/)
    expect(agentErrorMessage({ code: 'IMAGE_NOT_ON_SITE' })).toMatch(/CDN/)
    expect(agentErrorMessage({ code: 'ALREADY_REPLIED' })).toMatch(/already has a reply/)
    expect(agentErrorMessage({ message: 'TypeError at x.js:12 6b0588cea159370aab99f4c3', status: 500 })).toBe('Something went wrong. Try again.')
  })
})

describe('design v2 helpers', () => {
  it('groups runs by day (Today / Yesterday / Last 7 days / Older)', () => {
    const now = new Date('2026-11-27T15:00:00')
    const g = groupRunsByDay([
      { id: 'a', createdAt: '2026-11-27T09:00:00' }, { id: 'b', createdAt: '2026-11-26T22:00:00' },
      { id: 'c', createdAt: '2026-11-22T10:00:00' }, { id: 'd', createdAt: '2026-10-01T10:00:00' },
    ], now)
    expect(g.map((x) => [x.label, x.items.map((i) => i.id)])).toEqual([['Today', ['a']], ['Yesterday', ['b']], ['Last 7 days', ['c']], ['Older', ['d']]])
  })
  it('run meta: open proposals mean waiting for your OK; active means working', () => {
    expect(runMeta({ status: 'completed', task: { kind: 'fix_issues' } }, 2).short).toBe('Waiting for your OK')
    expect(runMeta({ status: 'running', task: { kind: 'custom' } }).meta).toBe('Request · working')
    expect(runMeta({ status: 'completed', task: { kind: 'custom' } }).short).toBe('Done')
  })
  it('worked label from start/finish', () => {
    expect(workedLabel({ status: 'completed', startedAt: '2026-11-27T10:00:00Z', finishedAt: '2026-11-27T10:00:18Z' }, 3)).toBe('Worked for 18 seconds · 3 steps')
    expect(workedLabel({ status: 'completed' }, 1)).toBe('1 step')
  })
  it('CSV quotes every cell and neutralises formula-like values', () => {
    const csv = changesCsv([{ tool: 'meta_title', target: { url: 'https://a.com/x' }, before: '=HYPERLINK("bad")', after: 'New "title"', status: 'verified' }])
    const row = csv.split('\r\n')[1]
    expect(row).toContain('"\'=HYPERLINK(""bad"")"')
    expect(row).toContain('"New ""title"""')
    expect(row).toContain('"Applied and verified"')
  })
  it('timeline falls back to proposed -> current status when no history is stored', () => {
    expect(changeTimeline({ status: 'rejected', createdAt: 'x' }).map((t) => t.label)).toEqual(['Proposed', 'Rejected'])
  })
  it('blocked = failed because the live value changed', () => {
    expect(isBlocked({ status: 'failed', error: { code: 'LIVE_VALUE_CHANGED' } })).toBe(true)
    expect(isBlocked({ status: 'failed', error: { code: 'READ_FAILED' } })).toBe(false)
  })
  it('every suggestion has a known tag and either the fix task or a 5-1000 character prompt', () => {
    for (const c of SUGGESTION_CATEGORIES) {
      for (const s of c.items) {
        expect(SUGGESTION_TAGS[s.tag]).toBeTruthy()
        if (s.kind !== 'fix_issues') expect(s.prompt.length >= 5 && s.prompt.length <= 1000).toBe(true)
      }
    }
  })
})

describe('thinking line words', () => {
  it('one plain word per phase, never a tool name; past-tense lines; thought duration', () => {
    expect([undefined, 'read_issues', 'query_dataset', 'list_datasets', 'summarize_dataset', 'propose_meta_title', 'draft_review_reply'].map(agentPhase))
      .toEqual(['Thinking', 'Checking', 'Checking', 'Checking', 'Analyzing', 'Generating', 'Generating'])
    expect(['query_dataset', 'summarize_dataset', 'propose_canonical', 'draft_review_reply'].map(agentStepDone))
      .toEqual(['Checked your data', 'Analyzed the numbers', 'Generated a proposal', 'Drafted a reply'])
    expect(thoughtLabel({ startedAt: '2026-11-27T10:00:00Z', finishedAt: '2026-11-27T10:00:18Z' })).toBe('Thought for 18s')
    expect(thoughtLabel({ startedAt: '2026-11-27T10:00:00Z', finishedAt: '2026-11-27T10:03:00Z' })).toBe('Thought for 3 min')
    expect(thoughtLabel({})).toBe('Thought it through')
  })
})
