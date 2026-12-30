"use client"

import { useMemo, useState } from 'react'
import { CalendarPlus, Loader2, Minus, Plus, Trash2 } from 'lucide-react'
import { useMonthPlanPreview } from '@/hooks/useMonthPlan'
import { describeApiError } from '@/lib/socialMedia/failureMessages'
import { FORMATS, FORMAT_PLURALS, KEY_DATE_TYPES, TIME_NOTE, defaultMix, scaleMix, mixTotal, describePillars, browserTimeZone, linesOf, languagesOf } from '@/lib/socialMedia/monthPlan'

const INPUT = 'rounded-control border border-line bg-card px-3 py-2 text-sm text-foreground focus:border-indigo focus:outline-none focus:ring-2 focus:ring-indigo/20 disabled:opacity-60'
const PLATFORM_LABELS = { facebook: 'Facebook', instagram: 'Instagram' }

const firstOfNextMonth = () => {
  const d = new Date()
  const next = new Date(d.getFullYear(), d.getMonth() + 1, 1)
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-01`
}

/**
 * Calendar v5 month plan request. Everything the AI does not decide is chosen here or by the server's code:
 * the start date, posts per week, platforms, the format mix (Statics and Carousels; v5 has no Reels), the timezone,
 * key dates and this month's offers. Caption languages and compliance limits are saved on the business profile.
 */
export function MonthPlanForm({ projectId, state, pending = false, error = null, onSubmit }) {
  const settings = state?.settings || {}
  const platformsAvailable = (state?.strategyPlatforms?.length ? state.strategyPlatforms : ['instagram', 'facebook'])
  const [startDate, setStartDate] = useState(firstOfNextMonth)
  const [postsPerWeek, setPostsPerWeek] = useState(state?.defaults?.postsPerWeek || 3)
  const [platforms, setPlatforms] = useState(() => new Set(platformsAvailable.includes('instagram') ? ['instagram'] : platformsAvailable.slice(0, 1)))
  const [mixEdit, setMixEdit] = useState(null)
  const [timezone, setTimezone] = useState(settings.timezone || browserTimeZone() || '')
  const [languages, setLanguages] = useState((settings.captionLanguages || []).join(', '))
  const [compliance, setCompliance] = useState((settings.complianceLimits || []).join('\n'))
  const [keyDates, setKeyDates] = useState([])
  const [offers, setOffers] = useState([])

  const selected = ['instagram', 'facebook'].filter((p) => platforms.has(p))
  const base = { startDate, postsPerWeek, platforms: selected, timezone }
  const preview = useMonthPlanPreview(projectId, { ...base, keyDates: keyDates.filter((k) => k.date && k.name.trim()), offers: offers.filter((o) => o.name.trim()), ...(mixEdit ? { formatMix: mixEdit } : {}) }, { enabled: selected.length > 0 && !!timezone })
  const total = preview.data?.request?.totalPosts || null
  const mix = useMemo(() => mixEdit || (total ? scaleMix(defaultMix(), total) : defaultMix()), [mixEdit, total])
  const previewError = preview.isError ? describeApiError(preview.error, 'Could not work out this month.').message : null

  const problems = []
  if (!selected.length) problems.push('Choose at least one platform.')
  if (!timezone) problems.push('Choose your timezone.')
  if (total && mixTotal(mix) !== total) problems.push(`The formats add up to ${mixTotal(mix)}, but this month has ${total} posts.`)
  if (previewError && !preview.isFetching && !problems.length) problems.push(previewError)

  const step = (f, delta) => setMixEdit({ ...mix, [f]: Math.max(0, (mix[f] || 0) + delta) })

  const submit = (e) => {
    e.preventDefault()
    if (problems.length || pending) return
    onSubmit?.({
      request: {
        startDate, postsPerWeek, platforms: selected, formatMix: mix, timezone,
        keyDates: keyDates.filter((k) => k.date && k.name.trim()).map((k) => ({ date: k.date, name: k.name.trim(), type: k.type, ...(k.details?.trim() ? { details: k.details.trim() } : {}) })),
        offers: offers.filter((o) => o.name.trim()).map((o) => ({ name: o.name.trim(), ...(o.details?.trim() ? { details: o.details.trim() } : {}) })),
      },
      settings: { timezone, captionLanguages: languagesOf(languages), complianceLimits: linesOf(compliance) },
    })
  }

  return (
    <form onSubmit={submit} className="rounded-card border border-line bg-card p-5" data-testid="month-plan-form">
      <h2 className="text-base font-semibold text-foreground">Plan next month</h2>
      <p className="mt-0.5 text-sm text-text-soft">Odito sets the dates, times and formats. The AI suggests a short plan for each post; you check it and approve it before any post is written.</p>

      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-sm font-semibold text-foreground">
          Month starts on
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className={INPUT} data-testid="mp-start" />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold text-foreground">
          Posts per week
          <select value={postsPerWeek} onChange={(e) => { setPostsPerWeek(Number(e.target.value)); setMixEdit(null) }} className={INPUT} data-testid="mp-ppw">
            {[1, 2, 3, 4, 5, 6, 7].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>

        <fieldset>
          <legend className="text-sm font-semibold text-foreground">Platforms</legend>
          <div className="mt-2 flex gap-4">
            {['instagram', 'facebook'].map((p) => (
              <label key={p} className="flex items-center gap-2 text-sm text-foreground">
                <input type="checkbox" checked={platforms.has(p)} disabled={!platformsAvailable.includes(p)} onChange={() => setPlatforms((s) => { const n = new Set(s); n.has(p) ? n.delete(p) : n.add(p); return n })} className="h-4 w-4 accent-[var(--ink)]" />
                {PLATFORM_LABELS[p]}
              </label>
            ))}
          </div>
        </fieldset>

        <label className="flex flex-col gap-1.5 text-sm font-semibold text-foreground">
          Timezone your posts go out in
          <input value={timezone} onChange={(e) => setTimezone(e.target.value.trim())} placeholder="Asia/Kolkata" className={INPUT} data-testid="mp-timezone" />
          <span className="text-xs font-normal text-text-soft">Saved on your business profile. {TIME_NOTE}</span>
        </label>


        <fieldset className="lg:col-span-2" data-testid="mp-mix">
          <legend className="text-sm font-semibold text-foreground">Formats this month</legend>
          <div className="mt-2 flex flex-wrap items-center gap-4">
            {FORMATS.map((f) => (
              <div key={f} className="flex items-center gap-2">
                <span className="w-20 text-sm text-foreground">{FORMAT_PLURALS[f]}</span>
                <button type="button" aria-label={`Fewer ${FORMAT_PLURALS[f]}`} onClick={() => step(f, -1)} disabled={!mix[f]} className="rounded-control border border-line p-1.5 text-text-soft hover:bg-surface-subtle disabled:opacity-40"><Minus className="h-3.5 w-3.5" /></button>
                <span className="w-6 text-center text-sm font-semibold tabular-nums" data-testid={`mp-mix-${f}`}>{mix[f]}</span>
                <button type="button" aria-label={`More ${FORMAT_PLURALS[f]}`} onClick={() => step(f, 1)} className="rounded-control border border-line p-1.5 text-text-soft hover:bg-surface-subtle disabled:opacity-40"><Plus className="h-3.5 w-3.5" /></button>
              </div>
            ))}
            <span className={`text-sm ${total && mixTotal(mix) !== total ? 'text-poor-ink' : 'text-text-soft'}`} data-testid="mp-mix-total">
              {mixTotal(mix)} of {total ?? '…'} posts
            </span>
          </div>
        </fieldset>

        <fieldset className="lg:col-span-2">
          <legend className="text-sm font-semibold text-foreground">Key dates this month <span className="font-normal text-text-soft">(optional)</span></legend>
          <p className="mt-0.5 text-xs text-text-soft">Events, launches or holidays you want a post about. Odito puts each one on the nearest post.</p>
          <div className="mt-2 flex flex-col gap-2">
            {keyDates.map((k, i) => (
              <div key={i} className="flex flex-wrap items-center gap-2" data-testid="mp-keydate">
                <input type="date" value={k.date} onChange={(e) => setKeyDates((l) => l.map((x, j) => (j === i ? { ...x, date: e.target.value } : x)))} className={INPUT} aria-label="Key date" />
                <input value={k.name} maxLength={80} onChange={(e) => setKeyDates((l) => l.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} placeholder="Name" className={`${INPUT} min-w-[12rem] flex-1`} aria-label="Key date name" />
                <select value={k.type} onChange={(e) => setKeyDates((l) => l.map((x, j) => (j === i ? { ...x, type: e.target.value } : x)))} className={INPUT} aria-label="Key date type">
                  {KEY_DATE_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
                <button type="button" aria-label="Remove key date" onClick={() => setKeyDates((l) => l.filter((_, j) => j !== i))} className="rounded-control p-2 text-text-soft hover:bg-surface-subtle"><Trash2 className="h-4 w-4" /></button>
              </div>
            ))}
            {keyDates.length < 10 && <button type="button" onClick={() => setKeyDates((l) => [...l, { date: startDate, name: '', type: 'event' }])} className="self-start text-sm font-semibold text-indigo hover:underline">Add a key date</button>}
          </div>
        </fieldset>

        <fieldset className="lg:col-span-2">
          <legend className="text-sm font-semibold text-foreground">Offers this month <span className="font-normal text-text-soft">(optional)</span></legend>
          <p className="mt-0.5 text-xs text-text-soft">The only offers a post may mention. Leave empty and no post will promise a discount or a free service.</p>
          <div className="mt-2 flex flex-col gap-2">
            {offers.map((o, i) => (
              <div key={i} className="flex flex-wrap items-center gap-2" data-testid="mp-offer">
                <input value={o.name} maxLength={80} onChange={(e) => setOffers((l) => l.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} placeholder="Offer name" className={`${INPUT} min-w-[12rem]`} aria-label="Offer name" />
                <input value={o.details} maxLength={240} onChange={(e) => setOffers((l) => l.map((x, j) => (j === i ? { ...x, details: e.target.value } : x)))} placeholder="Details (who, when, conditions)" className={`${INPUT} min-w-[16rem] flex-1`} aria-label="Offer details" />
                <button type="button" aria-label="Remove offer" onClick={() => setOffers((l) => l.filter((_, j) => j !== i))} className="rounded-control p-2 text-text-soft hover:bg-surface-subtle"><Trash2 className="h-4 w-4" /></button>
              </div>
            ))}
            {offers.length < 5 && <button type="button" onClick={() => setOffers((l) => [...l, { name: '', details: '' }])} className="self-start text-sm font-semibold text-indigo hover:underline">Add an offer</button>}
          </div>
        </fieldset>

        <label className="flex flex-col gap-1.5 text-sm font-semibold text-foreground">
          Caption languages
          <input value={languages} onChange={(e) => setLanguages(e.target.value)} placeholder="en, mr" className={INPUT} data-testid="mp-languages" />
          <span className="text-xs font-normal text-text-soft">Language codes, up to 3. Saved on your business profile.</span>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold text-foreground">
          Compliance limits
          <textarea value={compliance} onChange={(e) => setCompliance(e.target.value)} rows={3} placeholder={'One per line, e.g.\nNo before/after photos'} className={INPUT} data-testid="mp-compliance" />
          <span className="text-xs font-normal text-text-soft">Rules every post must follow. Saved on your business profile.</span>
        </label>
      </div>

      <div className="mt-5 rounded-control bg-surface-subtle px-3 py-2 text-sm text-text-soft" data-testid="mp-summary" aria-live="polite">
        {total ? (
          <>
            <p><strong>{total} posts</strong> from {preview.data.request.startDate} to {preview.data.request.endDate} · posted at {preview.data.postTime} {preview.data.request.timezone} (starting estimate)</p>
            {preview.data.pillarDistribution?.length > 0 && <p className="mt-1 text-xs">Pillars: {describePillars(preview.data.pillarDistribution)}</p>}
            {preview.data.unplacedKeyDates?.length > 0 && <p className="mt-1 text-xs text-fair-ink">No post is within 3 days of: {preview.data.unplacedKeyDates.map((k) => k.name).join(', ')}.</p>}
          </>
        ) : (preview.isFetching ? 'Working out the month…' : 'Choose your start date, platforms and timezone to see the month.')}
      </div>

      {problems.length > 0 && <ul className="mt-3 flex flex-col gap-1" role="alert" data-testid="mp-problems">{problems.map((p) => <li key={p} className="text-sm text-poor-ink">{p}</li>)}</ul>}
      {error && <p role="alert" className="mt-3 rounded-control border border-poor-border bg-poor-surface px-3 py-2 text-sm text-poor-ink" data-testid="mp-error">{error}</p>}

      <div className="mt-4 flex justify-end">
        <button type="submit" disabled={pending || problems.length > 0} data-testid="mp-submit" className="inline-flex items-center gap-2 rounded-control bg-ink px-5 py-2.5 text-sm font-semibold text-white hover:bg-ink-hover disabled:cursor-not-allowed disabled:opacity-60">
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CalendarPlus className="h-4 w-4" />}
          {pending ? 'Starting…' : 'Make the month plan'}
        </button>
      </div>
    </form>
  )
}

export default MonthPlanForm
