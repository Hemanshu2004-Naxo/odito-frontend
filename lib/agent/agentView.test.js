import { describe, it, expect } from 'vitest'
import {
  bulkApproval, changeOutcome, runStatusView, taskProgress, valueText, canUndo, canReapply, changeStatusView,
  groupRunsByDay, runMeta, workedLabel, agentPhase, agentStepDone, thoughtLabel, changesCsv, changeTimeline, isBlocked, SUGGESTION_CATEGORIES, SUGGESTION_TAGS, batchApprovalList, followUpsFor, chatTopic, changeMeta, changeValueText, writeVia,
  wixFieldText, wixWords, wixTurnsNoindexOn, wixLiveOutcome,
} from './agentView'

describe('follow-up chips follow the chat topic', () => {
  const run = (text) => ({ task: { kind: 'custom', text } })
  it('a Google Analytics question (typos too) gets Google Analytics follow-ups', () => {
    for (const q of ['how is my google analytics loosk like', 'how is my google analitycs', 'GA4 sessions?']) {
      expect(chatTopic([run(q)])).toBe('analytics')
      expect(followUpsFor([run(q)]).every((f) => /Google Analytics/.test(f.text))).toBe(true)
    }
  })
  it('a vague follow-up keeps the topic of the message before it', () => {
    expect(chatTopic([run('how is my google analytics loosk like'), run('and last month?')])).toBe('analytics')
    expect(chatTopic([run('how is my google analytics'), run('Summarise my Search Console data')])).toBe('search_console')
  })
  it('Search Console, reviews, rankings and backlinks get their own chips; anything else the defaults', () => {
    expect(chatTopic([run('whats my ctr')])).toBe('search_console')
    expect(chatTopic([run('Summarise my recent Google reviews')])).toBe('reviews')
    expect(chatTopic([run('tell me my domain rank')])).toBe('rankings')
    expect(chatTopic([run('show me my backlinks')])).toBe('backlinks')
    expect(followUpsFor([run('hello there')]).map((f) => f.label)).toEqual(['What should I fix first this week?', 'Summarise my open SEO issues'])
    expect(followUpsFor([{ task: { kind: 'fix_issues' } }])[1].label).toBe('Write missing meta descriptions')
    expect(followUpsFor([]).length).toBe(2)
  })
  it('step by step: when the answer asks about the next item AND the run made something, the first chip is "Yes, do the next one"', () => {
    const done = (finalSummary) => ({ status: 'completed', task: { kind: 'custom', text: 'Please help me fix the meta descriptions of these 10 pages:' }, finalSummary, counters: { suggestions: 1 }, proposalIds: [] })
    const chips = followUpsFor([done('Suggested one for /accelerate.\n\n9 more pages need a meta description. Shall I do the next one: /age-limit-for-lasik-surgery?')])
    expect(chips[0].label).toBe('Yes, do the next one'); expect(chips[0].text.length).toBeGreaterThanOrEqual(5)
    expect(followUpsFor([done('All 10 pages are done.')])[0].label).not.toBe('Yes, do the next one')
    expect(followUpsFor([{ ...done('Shall I do the next one?'), status: 'failed' }])[0].label).not.toBe('Yes, do the next one')
  })
  it('chips come from the run state: no "next one" when the run made nothing; a site-wide fix never has one', () => {
    // The infiniteglobal run: the agent could not fix BreadcrumbList, made nothing, and still asked about "4 left".
    const refused = { status: 'completed', focus: 'general', task: { kind: 'custom', text: 'Please help me fix this On-Page issue on my site: "BreadcrumbList Schema Missing".' }, proposalIds: [], counters: { suggestions: 0 }, finalSummary: 'My tools cannot add BreadcrumbList schema. 4 left. Shall I check /blockchain for other fixes?' }
    const chips = followUpsFor([refused])
    expect(chips.map((c) => c.label)).not.toContain('Yes, do the next one')
    expect(chips[0].label).toBe('Show me how to do it manually')
    // Site-wide breadcrumb run: one proposal for every page, never a "next one".
    const site = { status: 'completed', focus: 'breadcrumb', scope: 'site', task: { kind: 'custom', text: 'Fix my BreadcrumbList schema' }, proposalIds: ['c1'], finalSummary: 'I proposed breadcrumb schema for 5 pages. Shall I do the next one?' }
    expect(followUpsFor([site]).map((c) => c.label)).toEqual(['Show me how to do it manually', 'Summarise my open SEO issues'])
    const siteNothing = { ...site, proposalIds: [] }
    expect(followUpsFor([siteNothing]).map((c) => c.label)).toContain('Check breadcrumb schema again')
    // A Fix with AI chat with author fix cards keeps "next one" (the cards are what it made).
    const author = { ...refused, authorFix: { issueCode: 'article_schema', pages: [{ url: 'https://a.com/x', taskId: 't1' }] } }
    expect(followUpsFor([author])[0].label).toBe('Yes, do the next one')
  })
  it('an Organization schema change reads as the fields it changes; its run gets the Organization re-check chip, never "next one"', () => {
    const wire = JSON.stringify({ streetAddress: '12 MG Road', addressLocality: 'Ahmedabad', addressCountry: 'IN' })
    const change = { tool: 'organization_schema', target: { type: 'site' },
      before: { values: { name: 'Naxonify', logo: '', type: 'Organization', address: '' } },
      after: { values: { name: 'Naxonify', logo: '', type: 'Organization', address: wire }, labels: { address: '12 MG Road, Ahmedabad, IN' }, confirmAddress: { streetAddress: '12 MG Road' } } }
    expect(changeValueText(change, change.after)).toBe('Business address: 12 MG Road, Ahmedabad, IN')
    expect(changeValueText(change, change.before)).toBe('Business address: (empty)')
    const asked = { status: 'completed', focus: 'organization', scope: 'site', task: { kind: 'custom', text: 'Fix my Organization schema' }, proposalIds: [], finalSummary: 'What is your business address? Shall I do the next one?' }
    const labels = followUpsFor([asked]).map((c) => c.label)
    expect(labels).toEqual(['Show me how to do it manually', 'Check Organization schema again', 'Summarise my open SEO issues'])
    expect(labels).not.toContain('Yes, do the next one')
  })
  it('the breadcrumb approval card shows every page with its exact trail', () => {
    const value = { enabled: true, pages: [{ url: 'https://a.com/blog/', trail: [{ name: 'Home', url: 'https://a.com/' }, { name: 'Blog', url: 'https://a.com/blog/' }] }] }
    expect(changeValueText({ tool: 'breadcrumb_schema' }, value)).toBe('On for 1 page (one change for the whole site):\n/blog/: Home › Blog')
    expect(changeValueText({ tool: 'breadcrumb_schema' }, { enabled: false })).toMatch(/^Off/)
    const auto = { tool: 'breadcrumb_schema', status: 'rolled_back', after: value, history: [{ status: 'rolled_back', code: 'AUTO_ROLLBACK' }], verification: { live: { failed: [{ url: 'https://a.com/blog/', reasons: ['2 BreadcrumbList entities — a page should have one.'] }] } } }
    expect(changeOutcome(auto)).toEqual({ tone: 'poor', text: expect.stringMatching(/^Turned back off automatically: 1 page did not show exactly one correct trail after the change\. \/blog\/: 2 BreadcrumbList entities/) })
    expect(changeOutcome({ ...auto, status: 'verified' }).text).toMatch(/the page shows exactly one BreadcrumbList/)
  })
})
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
  it('reapply only for undone changes; a stopped reapply is reported, and the history names it', () => {
    expect(canReapply({ status: 'rolled_back' })).toBe(true)
    expect(['proposed', 'verified', 'executed', 'failed', 'rollback_conflict', 'rolling_back'].some((s) => canReapply({ status: s }))).toBe(false)
    const stopped = changeOutcome({ status: 'rolled_back', reapply: { error: { code: 'REAPPLY_CONFLICT' } } })
    expect(stopped.tone).toBe('poor')
    expect(stopped.text).toMatch(/^Reapply stopped: The page was edited after the undo/)
    const tl = changeTimeline({ history: [{ status: 'rolled_back' }, { status: 'executing', code: 'REAPPLY' }, { status: 'verified', code: 'REAPPLIED' }] })
    expect(tl.map((t) => t.label)).toEqual(['Undone', 'Reapplying', 'Verified'])
    expect(tl[2].detail).toMatch(/Reapplied/)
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
    expect(runStatusView({ status: 'failed', stopReason: 'model_error', error: { code: 'LLM_NO_CREDIT' } }).message).toMatch(/out of credit.*Nothing was changed/)
    expect(runStatusView({ status: 'failed', stopReason: 'model_error', error: { code: 'LLM_AUTH_ERROR' } }).message).toMatch(/API key/)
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

describe('batchApprovalList', () => {
  it('one per target and field, first wins; human-review and non-proposed rows are left out', () => {
    const a = ch({ id: 'a', tool: 'meta_title', target: { url: 'https://s/a', field: 'title' } })
    const a2 = ch({ id: 'a2', tool: 'meta_title', target: { url: 'https://s/a', field: 'title' } })
    const aMeta = ch({ id: 'am', tool: 'meta_description', target: { url: 'https://s/a', field: 'meta_description' } })
    const faq = ch({ id: 'f', tool: 'faq_schema', review: { humanRequired: true }, target: { url: 'https://s/f' } })
    const done = ch({ id: 'd', tool: 'meta_title', status: 'verified', target: { url: 'https://s/d', field: 'title' } })
    const { ready, duplicates } = batchApprovalList([a, a2, aMeta, faq, done])
    expect(ready.map((c) => c.id)).toEqual(['a', 'am'])
    expect(duplicates.map((c) => c.id)).toEqual(['a2'])
  })
})

describe('cost-control run states', () => {
  it('a run blocked before any AI call is "Blocked", not "Failed"', () => {
    const v = runStatusView({ status: 'blocked', stopReason: 'precheck', error: { code: 'BRIDGE_NOT_INSTALLED' } })
    expect(v.label).toBe('Blocked')
    expect(runMeta({ status: 'blocked', task: { kind: 'custom' } }).short).toBe('Blocked')
  })
  it('a run cut at its step cap or on a repeated call is "Partial"; other limits keep their label', () => {
    expect(runStatusView({ status: 'limit_reached', stopReason: 'max_steps' }).label).toBe('Partial')
    expect(runStatusView({ status: 'limit_reached', stopReason: 'repeat_tool_call' }).label).toBe('Partial')
    expect(runStatusView({ status: 'limit_reached', stopReason: 'token_budget' }).label).toBe('Stopped at a limit')
  })
  it('the daily budget refusal has a friendly message', () => {
    expect(agentErrorMessage({ code: 'DAILY_BUDGET_REACHED' })).toMatch(/today's usage limit/)
  })
})

describe('a Wix change that sets one field is shown as that field', () => {
  const wix = (changed) => ({ tool: 'wix_page_seo', before: { title: 'Cap | Store', description: 'Cap' }, after: { title: 'Cap | Store', description: 'A bright cap.', changed } })
  it('description only: labelled Meta description, values are just the descriptions', () => {
    const c = wix(['description'])
    expect(changeMeta(c).label).toBe('Meta description')
    expect(changeValueText(c, c.before)).toBe('Cap')
    expect(changeValueText(c, c.after)).toBe('A bright cap.')
    expect(changesCsv([c])).not.toMatch(/Title: /)
  })
  it('both fields (or an older change with no list) keep the pair', () => {
    for (const c of [wix(['title', 'description']), wix(undefined)]) {
      expect(changeMeta(c).label).toBe('SEO title and meta description')
      expect(changeValueText(c, c.after)).toMatch(/^Title: Cap \| Store\nDescription: A bright cap\.$/)
    }
  })
  it('other tools are unchanged', () => {
    expect(changeMeta({ tool: 'meta_title' }).label).toBe('Meta title')
    expect(changeValueText({ tool: 'meta_title' }, 'x')).toBe('x')
  })
})

describe('writeVia names how changes reach the site', () => {
  it('Wix only, WordPress only, and mixed', () => {
    expect(writeVia({ tool: 'wix_page_seo' })).toBe('through your Wix connection')
    expect(writeVia([{ tool: 'meta_title' }])).toBe('through the Odito SEO Bridge')
    expect(writeVia([{ tool: 'meta_title' }, { tool: 'wix_homepage_seo' }])).toMatch(/Bridge \(WordPress\) or your Wix connection/)
  })
})

describe('Wix canonical / noindex / nofollow changes', () => {
  const HOME = 'https://www.vibrant.example'
  const c = (changed, before = {}, after = {}, over = {}) => ({
    tool: 'wix_homepage_seo',
    before: { title: 'Home', description: 'D', canonical: HOME, canonicalSource: 'inherited', noindex: false, nofollow: false, ...before },
    after: { title: 'Home', description: 'D', canonical: HOME, canonicalSource: 'inherited', noindex: false, nofollow: false, changed, ...after },
    ...over,
  })
  it('labels and words follow the changed fields; turning noindex on is high risk', () => {
    expect(changeMeta(c(['canonical'], {}, { canonical: `${HOME}/shop`, canonicalSource: 'page' })).label).toBe('Canonical URL')
    const noindex = c(['noindex'], {}, { noindex: true })
    expect(changeMeta(noindex)).toMatchObject({ label: 'Noindex', risk: 'high' })
    expect(wixTurnsNoindexOn(noindex)).toBe(true)
    expect(wixTurnsNoindexOn(c(['noindex'], { noindex: true }, { noindex: false }))).toBe(false)
    expect(changeMeta(c(['title', 'nofollow'], {}, { nofollow: true })).label).toBe('SEO settings')
    expect(wixWords(c(['canonical', 'noindex'])).values).toBe('canonical URL and noindex setting')
  })
  it('values read as people would say them, and a restored default says so', () => {
    expect(wixFieldText('canonical', { canonical: HOME, canonicalSource: 'inherited' })).toBe(`${HOME} (Wix default)`)
    expect(wixFieldText('canonical', { canonical: null, canonicalMode: 'default' })).toBe("Wix's default canonical URL")
    expect(wixFieldText('noindex', { noindex: true })).toMatch(/^On/)
    expect(changeValueText(c(['nofollow'], {}, { nofollow: true }), { nofollow: true })).toMatch(/not to follow/)
    expect(changeValueText(c(['canonical', 'noindex'], {}, { canonical: `${HOME}/shop`, canonicalSource: 'page', noindex: true }), { canonical: `${HOME}/shop`, canonicalSource: 'page', noindex: true }))
      .toBe(`Canonical URL: ${HOME}/shop\nNoindex: On: asks search engines not to show the page`)
  })
  it('verification: per-field pending, an X-Robots-Tag header, and a preview made stale by an edit in Wix', () => {
    const pending = c(['canonical', 'noindex'], {}, {}, { status: 'executed', verification: { live: { state: 'pending', fields: [{ field: 'canonical', state: 'live' }, { field: 'noindex', state: 'pending' }] } } })
    expect(wixLiveOutcome(pending).text).toMatch(/new canonical URL but still the old noindex setting/)
    const header = c(['noindex'], { noindex: true }, { noindex: false }, { status: 'executed', verification: { live: { state: 'mismatch', observed: { xRobotsTag: 'noindex' }, fields: [{ field: 'noindex', state: 'header' }] } } })
    expect(wixLiveOutcome(header)).toMatchObject({ tone: 'poor', text: expect.stringMatching(/X-Robots-Tag header \("noindex"\)/) })
    expect(changeOutcome(c(['nofollow'], {}, {}, { status: 'failed', error: { code: 'LIVE_VALUE_CHANGED' } })).text).toMatch(/changed in Wix after this preview.*Review the updated values/)
  })
})
