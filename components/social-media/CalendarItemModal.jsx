"use client"

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { AlertTriangle, CheckCircle2, ChevronDown, Loader2, Plus, RefreshCw, ShieldAlert, Trash2, Undo2, X } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { ConfirmActionDialog } from './ConfirmActionDialog'
import { CalendarRegenerateDialog } from './CalendarRegenerateDialog'
import { V5PostDetails, V5RewriteDialog } from './V5PostPanel'
import { Field, TextInput, TextArea, SelectInput, Section, HashtagInput } from './CalendarItemFields'
import { PostDesignArea, PostScheduleDialog } from './CalendarPostDesign'
import { Pill } from './StrategyParts'
import {
  useSocialCalendarOptions, useUpdateSocialCalendarItem, useCreateSocialCalendarItem, useSocialCalendarItemApproval, useRegenerateSocialCalendarItem, useRegenerateV5Post, useUpgradeSocialCalendarDirection,
  useSocialCalendarItemApprovalRecord, useRemoveSocialCalendarItem, useGenerateSocialAIDesign, useApproveDesign, useSocialAccounts,
} from '@/hooks/useSocialMediaAI'
import { describeApiError } from '@/lib/socialMedia/failureMessages'
import { FORMAT_LABELS, OBJECTIVE_LABELS, KPI_LABELS, ASSET_LABELS, STAGE_LABELS, STAGE_TONE, formatPlanDate, weekdayName } from '@/lib/socialMedia/contentCalendar'
import { pluralize } from '@/lib/pluralize'
import {
  PLATFORM_LABEL, itemToForm, newItemForm, formToPatch, isDirty, validateForm, serverFieldErrors, supportedFormats, textLength, hookIndexOf,
  isCarouselFormat, SLIDES_MIN, SLIDES_MAX, SLIDE_TEXT_MAX, imageWebAddressNote,
} from '@/lib/socialMedia/calendarItemForm'

/**
 * The workspace of ONE calendar post, as a centered modal. The journey of a post happens here:
 *
 *   Save changes -> Approve post -> Generate design -> Approve design -> Schedule post
 *
 * with exactly ONE primary action for the post's current stage (the server's `stage`). Before approval everything is editable:
 * the social caption, the text printed on the image (the cover; the carousel slides under "Review slides") and, under "More
 * options", the plan. "Approve post" records exactly what was approved and by whom (immutable); the design is made only from those
 * approved words, and only on an explicit click. An edit after approval makes a new revision that must be approved again: a
 * caption-only edit can keep the current design, a change of the printed text marks the design "Out of date" (it stays visible
 * until the customer regenerates it), and an edit that would withdraw a schedule is explained first and only saved once confirmed.
 *
 * `item` null = a NEW manual item. The server owns every rule; the checks here only save a round trip, and the server's own
 * messages are shown where they belong. Nothing is refreshed with a page reload: the hooks update the caches.
 */

const DIALOG = 'flex h-[100dvh] max-h-[100dvh] w-screen max-w-none flex-col gap-0 overflow-hidden rounded-none border-line bg-card p-0 text-foreground sm:h-auto sm:max-h-[90vh] sm:w-[calc(100vw-2rem)] sm:max-w-[1100px] sm:rounded-card'
const PRIMARY = 'inline-flex items-center gap-2 rounded-control bg-ink px-4 py-2.5 text-sm font-semibold text-white  hover:bg-ink-hover disabled:cursor-not-allowed disabled:opacity-60'
const SECONDARY = 'inline-flex items-center gap-2 rounded-control border border-line bg-card px-3.5 py-2 text-sm font-semibold text-text-soft  hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-60'

export function StatusBadge({ stage }) {
  return <Pill tone={STAGE_TONE[stage] || 'slate'}>{STAGE_LABELS[stage] || stage}</Pill>
}

const blank = itemToForm({ date: '', platforms: [], format: '', contentPillar: '', objective: '', primaryKpi: '', platformContent: [] })

function ModalShell({ onClose, title, description, children }) {
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent className={DIALOG} data-testid="item-modal">
        <DialogHeader className="border-b border-line-row px-5 py-4 sm:px-6">
          <DialogTitle className="text-lg font-bold text-foreground" data-testid="item-modal-title">{title}</DialogTitle>
          <DialogDescription className="text-sm text-text-faint">{description}</DialogDescription>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  )
}

/** Loads the editor's options (the real strategy / catalog / connections), then hands over to the editor. */
export function CalendarItemModal({ projectId, item = null, onClose, resumeSchedule = null }) {
  const options = useSocialCalendarOptions(projectId)
  const title = item ? 'Post' : 'Add a post to the plan'

  if (options.isLoading) {
    return (
      <ModalShell onClose={onClose} title={title} description="Loading the planning options…">
        <div className="space-y-3 p-6" data-testid="item-loading" aria-busy="true"><Skeleton className="h-8 w-1/3 bg-track" /><Skeleton className="h-40 bg-track" /><Skeleton className="h-40 bg-track" /></div>
      </ModalShell>
    )
  }
  if (options.isError || !options.data) {
    return (
      <ModalShell onClose={onClose} title={title} description="The planning options could not be loaded.">
        <div role="alert" data-testid="item-options-error" className="flex flex-col items-center gap-2 px-6 py-10 text-center">
          <p className="max-w-md text-sm font-medium text-poor-ink">{describeApiError(options.error, 'Could not load the planning options.').message}</p>
          <div className="flex gap-2">
            <button type="button" onClick={() => options.refetch()} disabled={options.isFetching} className="rounded-control border border-poor-border bg-card px-4 py-2 text-sm font-semibold text-poor-ink hover:bg-poor-surface disabled:opacity-70">{options.isFetching ? 'Retrying…' : 'Try again'}</button>
            <button type="button" onClick={onClose} className="rounded-control border border-line bg-card px-4 py-2 text-sm font-semibold text-text-soft hover:bg-surface-subtle">Close</button>
          </div>
        </div>
      </ModalShell>
    )
  }
  return <ItemEditor projectId={projectId} item={item} options={options.data} onClose={onClose} resumeSchedule={resumeSchedule} />
}

/** Which slide a design failure names: 'hook' = the cover, 'p<n>' = slide text n+1, 'cta' = the last slide. */
function slideTarget(slide) {
  if (slide === 'hook') return 'cover-text'
  if (slide === 'cta') return 'cta-slide'
  const n = Number(String(slide).replace(/^p/, ''))
  return Number.isInteger(n) ? `slide-text-${n - 1}` : 'cover-text'
}

function ApprovalLine({ projectId, item }) {
  const record = useSocialCalendarItemApprovalRecord(projectId, item.id, { enabled: !!item.approvalId })
  if (!item.approvalId || !record.data) return null
  const a = record.data
  const who = a.approvedByYou ? 'you' : (a.approvedByName || 'a team member')
  return (
    <p className="mx-5 mt-4 flex items-center gap-1.5 text-xs text-text-faint sm:mx-6" data-testid="item-approval-record">
      <CheckCircle2 className="h-3.5 w-3.5 text-good-ink" />
      Approved by {who} on {new Date(a.approvedAt).toLocaleString()} (revision {a.revision}). The design uses exactly these approved words.
    </p>
  )
}

function ItemEditor({ projectId, item, options, onClose, resumeSchedule }) {
  const mode = item ? 'edit' : 'create'
  const update = useUpdateSocialCalendarItem(projectId)
  const create = useCreateSocialCalendarItem(projectId)
  const approval = useSocialCalendarItemApproval(projectId)
  const regenerate = useRegenerateSocialCalendarItem(projectId)
  const upgradeDirection = useUpgradeSocialCalendarDirection(projectId)
  const [upgradeError, setUpgradeError] = useState(null)
  const rewriteV5 = useRegenerateV5Post(projectId)
  const removal = useRemoveSocialCalendarItem(projectId)
  const approveDesign = useApproveDesign(projectId)
  const accounts = useSocialAccounts(projectId)

  const initial = useMemo(() => (item ? itemToForm(item) : newItemForm(options)), []) // eslint-disable-line react-hooks/exhaustive-deps
  const [form, setForm] = useState(initial)
  const [base, setBase] = useState(initial)
  const formRef = useRef(form); formRef.current = form
  const baseRef = useRef(base); baseRef.current = base
  const baseRevision = useRef(item?.revision ?? 0)

  const [serverErrors, setServerErrors] = useState({})
  const [showAll, setShowAll] = useState(false)
  const [banner, setBanner] = useState(null) // { kind: 'error' | 'success', text }
  const [changedElsewhere, setChangedElsewhere] = useState(false)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const [regenOpen, setRegenOpen] = useState(false)
  const [regenError, setRegenError] = useState(null)
  const [v5Open, setV5Open] = useState(false) // calendar v5: "Write this post again?"
  const [platformTab, setPlatformTab] = useState('shared')
  const [slidesOpen, setSlidesOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const [keepDesign, setKeepDesign] = useState(true)
  const [unscheduleConfirm, setUnscheduleConfirm] = useState(null) // the server's explanation of what saving would cancel
  const [removeConfirm, setRemoveConfirm] = useState(null)
  const [attention, setAttention] = useState(null) // design approval needs an explicit "approve anyway"
  const [scheduling, setScheduling] = useState(resumeSchedule ? { pubId: null, initial: resumeSchedule } : null)

  const dirty = isDirty(form, base)
  const patch = useMemo(() => formToPatch(form, base), [form, base])
  const clientErrors = useMemo(() => validateForm(form, options, { base: mode === 'edit' ? base : null }), [form, options, base, mode])
  const locked = !!item?.locked
  const stage = item?.stage || 'draft'
  const removed = stage === 'removed'
  const pubs = useMemo(() => (item?.publications || []).filter((p) => p.status !== 'cancelled'), [item])
  // with several platforms the least advanced post is the one the primary action moves on
  const target = pubs.find((p) => p.stage === stage) || pubs[0] || null
  const generate = useGenerateSocialAIDesign(projectId, target?.id)
  // a synchronous guard: a double click lands before React re-renders the disabled button, so it must not send a second request
  const acting = useRef(false)
  const once = (run) => (...args) => { if (acting.current) return; acting.current = true; run(...args) }
  const settle = { onSettled: () => { acting.current = false } }
  const busy = update.isPending || create.isPending || approval.isPending || regenerate.isPending || upgradeDirection.isPending || rewriteV5.isPending || removal.isPending || generate.isPending || approveDesign.isPending
  const carousel = isCarouselFormat(form.format)
  const v5 = !!item?.postDetails // written from an approved month plan: rewritten as a whole post, with its own details panel

  // the item changed under the editor (another tab, a finished design, an AI regeneration): follow it if nothing is unsaved, else say so
  useEffect(() => {
    if (!item || item.revision === baseRevision.current) return
    if (!isDirty(formRef.current, baseRef.current)) {
      const next = itemToForm(item)
      baseRevision.current = item.revision
      setBase(next); setForm(next); setChangedElsewhere(false)
    } else setChangedElsewhere(true)
  }, [item])

  useEffect(() => { if (platformTab !== 'shared' && !form.platforms.includes(platformTab)) setPlatformTab('shared') }, [form.platforms, platformTab])

  const set = (name, value) => {
    setForm((prev) => ({ ...prev, [name]: value }))
    setServerErrors((prev) => { if (!(name in prev)) return prev; const { [name]: _gone, ...rest } = prev; return rest })
    setBanner(null)
  }
  const setSlide = (index, value) => {
    setForm((prev) => ({ ...prev, slideTexts: prev.slideTexts.map((s, i) => (i === index ? value : s)) }))
    setServerErrors((prev) => { const { slideTexts: _a, [`slideTexts.${index}`]: _b, ...rest } = prev; return rest })
    setBanner(null)
  }
  const setPlatformCopy = (platform, key, value) => {
    setForm((prev) => ({ ...prev, platformContent: { ...prev.platformContent, [platform]: { ...prev.platformContent[platform], [key]: value } } }))
    setServerErrors((prev) => { const k = `platformContent.${platform}.${key}`; if (!(k in prev)) return prev; const { [k]: _gone, ...rest } = prev; return rest })
    setBanner(null)
  }

  const touched = new Set(Object.keys(patch))
  const errorFor = (field) => {
    const topLevel = field.split('.')[0]
    return serverErrors[field] || (showAll || touched.has(topLevel) || touched.has(field) ? clientErrors[field] : undefined)
  }
  const sharedError = (kind) => {
    const own = errorFor(kind)
    if (own) return own
    const visible = showAll || touched.has(kind)
    return form.platforms
      .filter((p) => !(kind === 'caption' ? form.platformContent[p]?.caption : form.platformContent[p]?.hashtags?.length))
      .map((p) => serverErrors[`platformContent.${p}.${kind}`] || (visible ? clientErrors[`platformContent.${p}.${kind}`] : undefined))
      .find(Boolean)
  }

  const togglePlatform = (platform) => {
    const has = form.platforms.includes(platform)
    const info = options.platforms.find((p) => p.platform === platform)
    if (!has && !info?.inStrategy) return // only the strategy decides; an account is needed later, to schedule
    const platforms = ['facebook', 'instagram'].filter((p) => (p === platform ? !has : form.platforms.includes(p)))
    setForm((prev) => {
      const formats = supportedFormats(platforms, options)
      return { ...prev, platforms, format: platforms.length && !formats.includes(prev.format) ? (formats[0] || prev.format) : prev.format }
    })
    setServerErrors((prev) => { const { platforms: _p, format: _f, ...rest } = prev; return rest })
    setBanner(null)
  }

  const setObjective = (value) => {
    const objective = options.objectives.find((o) => o.value === value)
    setForm((prev) => ({ ...prev, objective: value, primaryKpi: objective && !objective.kpis.includes(prev.primaryKpi) ? objective.kpis[0] : prev.primaryKpi }))
    setBanner(null)
  }
  const toggleList = (name, value) => set(name, form[name].includes(value) ? form[name].filter((v) => v !== value) : [...form[name], value])

  const reloadLatest = () => {
    if (!item) return
    const next = itemToForm(item)
    baseRevision.current = item.revision
    setBase(next); setForm(next); setChangedElsewhere(false); setServerErrors({}); setBanner(null); setShowAll(false)
  }

  const failMessage = (error, fallback) => {
    const { message, code } = describeApiError(error, fallback)
    setServerErrors(serverFieldErrors(error))
    if (code === 'ITEM_CONFLICT' || code === 'CONFLICT') {
      setBanner({ kind: 'error', text: `"${item?.topic || 'This post'}" was changed in another tab or by someone else, so your action was not applied. Review the latest version below.` })
      return code
    }
    setBanner({ kind: 'error', text: message, code })
    return code
  }

  /** Shows the field a design failure names (the cover, a slide, the last slide) and puts the cursor in it. */
  function focusField(slide) {
    const id = slideTarget(slide)
    if (id.startsWith('slide-text')) setSlidesOpen(true)
    if (id === 'cta-slide') setSlidesOpen(true)
    setTimeout(() => { const el = document.querySelector(`[data-testid="${id}"]`); el?.scrollIntoView?.({ block: 'center' }); el?.focus?.() }, 50)
  }

  function save({ confirmUnschedule = false } = {}) {
    setShowAll(true)
    if (Object.keys(clientErrors).length) { setBanner({ kind: 'error', text: 'Fix the highlighted fields before saving.' }); return }
    setBanner(null)
    if (mode === 'create') {
      create.mutate(formToPatch(form, blank), { onSuccess: () => onClose(), onError: (error) => failMessage(error, 'Could not add the post.') })
      return
    }
    if (!dirty) return
    update.mutate({
      itemId: item.id, expectedRevision: item.revision, ...patch, ...(confirmUnschedule ? { confirmUnschedule: true } : {}),
      // set BEFORE the cache learns the new revision, so the follow-the-item effect never mistakes our own save for someone else's
      onResponse: (res) => {
        const saved = res?.data?.item
        if (!saved) return
        const next = itemToForm(saved)
        baseRevision.current = saved.revision
        setBase(next); setForm(next); setServerErrors({}); setShowAll(false); setChangedElsewhere(false); setUnscheduleConfirm(null)
        const data = res.data
        const cancelled = data.scheduleCancelled?.length ? ' The schedule was cancelled: the old version will not be published.' : ''
        const outdated = (saved.publications || []).some((p) => p.designOutOfDate) ? ' The text on the image changed, so the design is marked out of date.' : ''
        setBanner({ kind: 'success', text: data.approvalRevoked ? `Saved. Approve the post again.${cancelled}${outdated}` : 'Changes saved.' })
      },
    }, {
      onError: (error) => {
        const { code, message } = describeApiError(error, '')
        if (code === 'SCHEDULE_WILL_BE_CANCELLED') { setUnscheduleConfirm(message); return }
        failMessage(error, 'Could not save the changes. Your edits are still here.')
      },
    })
  }

  // a caption-only edit after a design: the current visual still prints the approved words, so it can be kept
  const keepable = stage === 'draft' && pubs.some((p) => p.mediaCount > 0 && p.designPrintedKey && p.designPrintedKey === item?.printedKey && !p.designOutOfDate)

  const approvePost = once(() => {
    setBanner(null)
    approval.mutate({ itemId: item.id, expectedRevision: item.revision, keepDesign: keepable && keepDesign }, {
      ...settle,
      onSuccess: (res) => {
        const d = res?.data || {}
        const lead = d.alreadyApproved ? 'This post was already approved.' : 'Post approved.'
        const next = d.separateWordingReview ? ' It now waits for the wording review in Review.' : (keepable && keepDesign ? ' The current design was kept.' : ' Next: generate the design.')
        const notes = (d.notes || []).length ? ` ${d.notes.join(' ')}` : ''
        setBanner({ kind: 'success', text: `${lead}${d.alreadyApproved ? '' : next}${notes}` })
      },
      onError: (error) => failMessage(error, 'Could not approve the post.'),
    })
  })

  const generateDesign = once((pub = target) => {
    if (!pub) { acting.current = false; return }
    setBanner(null)
    generate.mutate({ contentVersion: pub.contentVersion, replaceApproved: pub.approvalState === 'design_approved' }, {
      ...settle,
      onError: (error) => failMessage(error, 'Could not start the design.'),
    })
  })

  function approveTheDesign(acknowledgeAttention = false) {
    if (!target) return
    setBanner(null)
    approveDesign.mutate({ publicationId: target.id, version: target.designVersion, acknowledgeAttention }, {
      onSuccess: () => { setAttention(null); setBanner({ kind: 'success', text: 'Design approved. Next: schedule the post.' }) },
      onError: (error) => {
        const code = error?.details?.code || error?.code
        if (code === 'DESIGN_NEEDS_ATTENTION') { setAttention(error.details?.attention || []); return }
        failMessage(error, 'Could not approve the design.')
      },
    })
  }

  function removePost({ confirmCancelSchedule = false, restore = false } = {}) {
    setBanner(null)
    removal.mutate({ itemId: item.id, expectedRevision: item.revision, restore, ...(restore ? {} : { confirmCancelSchedule }) }, {
      onSuccess: () => { setRemoveConfirm(null); setBanner({ kind: 'success', text: restore ? 'The post is back in your calendar.' : 'Removed from the calendar.' }) },
      onError: (error) => {
        const { code, message } = describeApiError(error, '')
        if (!restore && code === 'SCHEDULE_WILL_BE_CANCELLED') { setRemoveConfirm(message); return }
        failMessage(error, restore ? 'Could not bring the post back.' : 'Could not remove the post.')
      },
    })
  }

  function runUpgradeDirection() {
    setUpgradeError(null)
    upgradeDirection.mutate({ itemId: item.id, expectedRevision: item.revision }, {
      onSuccess: (res) => {
        const data = res?.data || {}
        const pending = data.printedWordsPending ? ' Its new extra words are printed only after the post is approved again.' : ''
        setBanner({ kind: 'success', text: `Creative direction upgraded: the design now has a planned scene.${pending}` })
      },
      onError: (error) => setUpgradeError(describeApiError(error, 'Could not upgrade the creative direction.').message),
    })
  }

  function confirmRegenerate({ fields, overwriteEdited }) {
    setRegenError(null)
    regenerate.mutate({ itemId: item.id, expectedRevision: item.revision, fields, overwriteEdited }, {
      onSuccess: (res) => {
        setRegenOpen(false)
        const data = res?.data || {}
        const warnings = data.warnings || []
        const count = (data.regenerated || []).length
        const lead = data.unchanged ? 'The AI wrote the same words as before, so nothing changed.' : `Regenerated: ${pluralize(count, 'field')} rewritten.`
        setBanner({ kind: 'success', text: `${lead}${warnings.length ? ` ${warnings.join(' ')}` : ''}` })
      },
      onError: (error) => setRegenError(describeApiError(error, 'Could not regenerate the plan.').message),
    })
  }

  function confirmV5Rewrite({ overwriteEdited }) {
    setRegenError(null)
    rewriteV5.mutate({ itemId: item.id, expectedRevision: item.revision, overwriteEdited }, {
      onSuccess: (res) => {
        setV5Open(false)
        const data = res?.data || {}
        const warnings = data.warnings || []
        setBanner({ kind: 'success', text: `${data.unchanged ? 'The AI wrote the same words as before, so nothing changed.' : 'The post was written again.'}${warnings.length ? ` ${warnings.join(' ')}` : ''}` })
      },
      onError: (error) => setRegenError(describeApiError(error, 'Could not write the post again.').message),
    })
  }

  const requestClose = () => { if (busy) return; if (dirty) setConfirmDiscard(true); else onClose() }

  // ── the ONE primary action of this stage ──
  const schedulePub = scheduling ? (pubs.find((p) => p.id === scheduling.pubId) || pubs.find((p) => p.stage === 'ready_to_schedule') || null) : null
  let primary = null
  if (mode === 'create') primary = { id: 'save', label: 'Add to plan', run: () => save(), pending: create.isPending }
  else if (!locked && !removed) {
    if (dirty) primary = { id: 'save', label: 'Save changes', run: () => save(), pending: update.isPending }
    else if (stage === 'draft') primary = { id: 'approve', label: 'Approve post', run: approvePost, pending: approval.isPending }
    else if (stage === 'ready_for_design') primary = target ? { id: 'generate', label: 'Generate design', run: () => generateDesign(), pending: generate.isPending } : { id: 'approve', label: 'Create the post', run: approvePost, pending: approval.isPending }
    else if (stage === 'design_out_of_date') primary = { id: 'generate', label: 'Regenerate design', run: () => generateDesign(), pending: generate.isPending }
    else if (stage === 'designing') primary = { id: 'designing', label: 'Generating design…', run: null, pending: true }
    else if (stage === 'design_ready') primary = { id: 'approve-design', label: 'Approve design', run: () => approveTheDesign(false), pending: approveDesign.isPending }
    else if (stage === 'ready_to_schedule') primary = { id: 'schedule', label: 'Schedule post', run: () => setScheduling({ pubId: target?.id || null, initial: null }), pending: false }
  }
  const stageNote = {
    wording_review: <>The wording is waiting for its extra review in <Link href="/app/social-media/content-approvals?tab=content-review" className="font-semibold text-indigo">Review</Link>. The design can be made once it is approved there.</>,
    scheduled: <>Scheduled. Manage it in <Link href="/app/social-media/scheduled-posts" className="font-semibold text-indigo">Publishing</Link>. Editing the wording here cancels the schedule (you are asked first).</>,
    published: <>Published. It stays in your calendar as history.</>,
    failed: <>Publishing failed. See why and retry in <Link href="/app/social-media/scheduled-posts?tab=failed" className="font-semibold text-indigo">Publishing</Link>.</>,
  }[stage]

  const formats = supportedFormats(form.platforms, options)
  const objective = options.objectives.find((o) => o.value === form.objective)
  const businessModel = options.businessModel
  const showServices = businessModel !== 'product' && options.services.length > 0
  const showProducts = businessModel !== 'service' && options.products.length > 0
  const product = options.products.find((p) => p.id === form.productId)
  const ctaSuggestions = [...new Set([...(options.ctas?.byObjective || []).filter((e) => e.objective === form.objective).flatMap((e) => e.ctas), ...(options.ctas?.preferred || [])])]
  const hookIndex = hookIndexOf(form.hook, options)
  const readOnly = locked || removed
  const caps = options.limits?.caption || {}
  const tagCaps = options.limits?.hashtags || {}
  const sched = options?.scheduling
  const dateHint = `The day it is planned for. You choose the exact time when you schedule it${sched?.timezone ? ` (${sched.timezone})` : ''}.${sched?.timeWindows?.length ? ` Your strategy suggests: ${sched.timeWindows.join('; ')}.` : ''}`
  const approved = !!item?.approvalId

  return (
    <>
      <Dialog open onOpenChange={(open) => { if (!open) requestClose() }}>
        <DialogContent className={DIALOG} data-testid="item-modal">
          <DialogHeader className="border-b border-line-row px-5 py-4 text-left sm:px-6">
            <DialogTitle className="text-lg font-bold text-foreground" data-testid="item-modal-title">{mode === 'edit' ? item.topic || 'Post' : 'Add a post to the plan'}</DialogTitle>
            <DialogDescription asChild>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-text-faint">
                {mode === 'edit' ? (
                  <>
                    <span data-testid="item-date-label">{formatPlanDate(item.date, { year: true })}</span>
                    <span data-testid="item-status"><StatusBadge stage={stage} /></span>
                    <span>{FORMAT_LABELS[item.format] || item.format}</span>
                    <span className="flex gap-1">{item.platforms.map((p) => <span key={p} className="rounded-full border border-line bg-surface-subtle px-2 py-0.5 text-[11px] font-semibold text-text-soft">{PLATFORM_LABEL[p]}</span>)}</span>
                    {item.requiresReview && <span className="inline-flex items-center gap-1 text-xs font-medium text-fair-ink"><ShieldAlert className="h-3.5 w-3.5" />Needs careful review</span>}
                  </>
                ) : <span>Plan a post yourself. It goes through the same steps as the AI-planned posts.</span>}
              </div>
            </DialogDescription>
          </DialogHeader>

          <div className="min-h-0 flex-1 overflow-y-auto" data-testid="item-modal-body">
            {banner && (
              <div role={banner.kind === 'error' ? 'alert' : 'status'} data-testid="item-banner" className={`mx-5 mt-4 flex items-start gap-2 rounded-control border px-3 py-2 text-sm sm:mx-6 ${banner.kind === 'error' ? 'border-poor-border bg-poor-surface text-poor-ink' : 'border-good-border bg-good-surface text-good-ink'}`}>
                {banner.kind === 'error' ? <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> : <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />}
                <span>{banner.text}</span>
              </div>
            )}
            {changedElsewhere && (
              <div role="alert" data-testid="item-changed-elsewhere" className="mx-5 mt-4 flex flex-wrap items-center justify-between gap-2 rounded-control border border-fair-border bg-fair-surface px-3 py-2 text-sm text-fair-ink sm:mx-6">
                <span>&ldquo;{item.topic}&rdquo; was changed in another tab or by someone else. It needs your review: your edits below are not saved.</span>
                <button type="button" onClick={reloadLatest} className="rounded-md border border-fair-border bg-card px-3 py-1 text-xs font-semibold text-fair-ink hover:bg-fair-surface">Discard my edits and load the latest</button>
              </div>
            )}
            {locked && !removed && <p role="status" data-testid="item-locked" className="mx-5 mt-4 rounded-control border border-line bg-surface-subtle px-3 py-2 text-sm text-text-soft sm:mx-6">This post is publishing or published, so it is read-only.</p>}
            {removed && (
              <div role="status" data-testid="item-removed" className="mx-5 mt-4 flex flex-wrap items-center justify-between gap-2 rounded-control border border-line bg-surface-subtle px-3 py-2 text-sm text-text-soft sm:mx-6">
                <span>This post was removed from the calendar.</span>
                <button type="button" onClick={() => removePost({ restore: true })} disabled={busy} data-testid="item-undo-remove" className={SECONDARY}><Undo2 className="h-4 w-4" />Undo</button>
              </div>
            )}
            {stageNote && !dirty && <p role="status" data-testid="item-stage-note" className="mx-5 mt-4 rounded-control border border-info-border bg-indigo-surface px-3 py-2 text-sm text-text-soft sm:mx-6">{stageNote}</p>}
            {mode === 'edit' && <ApprovalLine projectId={projectId} item={item} />}

            <fieldset disabled={readOnly} className="min-w-0 border-0 p-0">
              {/* 1 - the social caption */}
              <Section id="caption" title="Social caption" description="The words posted with the image.">
                <div role="tablist" aria-label="Caption for" className="mb-4 flex flex-wrap gap-1 border-b border-line" data-testid="copy-tabs">
                  {[{ id: 'shared', label: form.platforms.length > 1 ? 'Shared' : 'Caption' }, ...(form.platforms.length > 1 ? form.platforms.map((p) => ({ id: p, label: PLATFORM_LABEL[p] })) : [])].map((tab) => (
                    <button key={tab.id} type="button" role="tab" id={`copy-tab-${tab.id}`} aria-selected={platformTab === tab.id} data-testid={`copy-tab-${tab.id}`} onClick={() => setPlatformTab(tab.id)} className={`-mb-px border-b-2 px-3 pb-2 text-sm font-semibold ${platformTab === tab.id ? 'border-indigo text-indigo' : 'border-transparent text-text-faint hover:text-text-soft'}`}>{tab.label}</button>
                  ))}
                </div>
                {platformTab === 'shared' ? (
                  <div className="grid grid-cols-1 gap-4" role="tabpanel" aria-labelledby="copy-tab-shared">
                    <Field label="Social caption" error={sharedError('caption')} hint={form.platforms.length ? form.platforms.map((p) => `${PLATFORM_LABEL[p]} ${textLength(form, p)}/${caps[p] ?? '—'}`).join(' · ') : null}>
                      {(p) => <TextArea {...p} rows={6} value={form.caption} onChange={(e) => set('caption', e.target.value)} placeholder="The caption for this post" error={sharedError('caption')} data-testid="caption-input" />}
                    </Field>
                    <HashtagInput label="Hashtags" value={form.hashtags} onChange={(v) => set('hashtags', v)} max={form.platforms.length ? Math.min(...form.platforms.map((p) => tagCaps[p] ?? 30)) : 30} error={sharedError('hashtags')} testId="hashtags-shared" />
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4" role="tabpanel" aria-labelledby={`copy-tab-${platformTab}`} data-testid={`copy-panel-${platformTab}`}>
                    <p className="text-sm text-text-faint">Only for {PLATFORM_LABEL[platformTab]}. Leave a field empty to use the shared one.</p>
                    <Field label={`${PLATFORM_LABEL[platformTab]} caption`} error={errorFor(`platformContent.${platformTab}.caption`)} hint={`${textLength(form, platformTab)}/${caps[platformTab] ?? '—'} characters with hashtags`} optional>
                      {(p) => <TextArea {...p} rows={6} value={form.platformContent[platformTab].caption} onChange={(e) => setPlatformCopy(platformTab, 'caption', e.target.value)} placeholder={form.caption ? 'Uses the shared caption' : `The ${PLATFORM_LABEL[platformTab]} caption`} error={errorFor(`platformContent.${platformTab}.caption`)} />}
                    </Field>
                    <HashtagInput label={`${PLATFORM_LABEL[platformTab]} hashtags`} value={form.platformContent[platformTab].hashtags} onChange={(v) => setPlatformCopy(platformTab, 'hashtags', v)} max={tagCaps[platformTab]} placeholder={form.hashtags.length ? 'Uses the shared hashtags' : 'Add a hashtag'} error={errorFor(`platformContent.${platformTab}.hashtags`)} testId={`hashtags-${platformTab}`} />
                  </div>
                )}
              </Section>

              {/* 2 - the words printed on the image */}
              <Section id="image-text" title="Text on the image" description={carousel ? 'Printed on the slides exactly as written here: the cover, each slide and the last slide.' : 'Printed on the image exactly as written here.'}>
                <div className="grid grid-cols-1 gap-4">
                  <Field label={carousel ? 'Cover text (slide 1)' : 'Text on the image'} error={errorFor('onCreativeText')} hint="Short and clear. Web addresses go in the caption, not on the image.">
                    {(p) => <TextInput {...p} value={form.onCreativeText} onChange={(e) => set('onCreativeText', e.target.value)} error={errorFor('onCreativeText')} data-testid="cover-text" />}
                  </Field>
                  {imageWebAddressNote(form) && (
                    <p className="text-xs text-text-soft" data-testid="image-web-address-note">{imageWebAddressNote(form)}</p>
                  )}
                  {carousel && (
                    <div className="rounded-control border border-line" data-testid="review-slides">
                      <button type="button" onClick={() => setSlidesOpen((v) => !v)} aria-expanded={slidesOpen} data-testid="review-slides-toggle" className="flex w-full items-center justify-between px-3 py-2.5 text-left text-sm font-semibold text-foreground">
                        <span>Review slides <span className="font-normal text-text-faint">({form.slideTexts.length + 2} slides: cover, {pluralize(form.slideTexts.length, 'point')}, last slide)</span></span>
                        <ChevronDown className={`h-4 w-4 text-text-faint transition-transform ${slidesOpen ? 'rotate-180' : ''}`} />
                      </button>
                      {(errorFor('slideTexts') || Object.keys(serverErrors).some((k) => k.startsWith('slideTexts'))) && !slidesOpen && <p role="alert" className="px-3 pb-2 text-xs font-medium text-poor-ink">A slide needs your attention. Open Review slides.</p>}
                      {slidesOpen && (
                        <div className="flex flex-col gap-3 border-t border-line-row px-3 py-3">
                          {form.slideTexts.map((text, i) => (
                            <div key={i} className="flex items-start gap-2">
                              <div className="min-w-0 flex-1">
                                <Field label={`Slide ${i + 2}`} error={errorFor(`slideTexts.${i}`)} hint={`${(text || '').length}/${SLIDE_TEXT_MAX}`}>
                                  {(p) => <TextInput {...p} value={text} onChange={(e) => setSlide(i, e.target.value)} error={errorFor(`slideTexts.${i}`)} data-testid={`slide-text-${i}`} />}
                                </Field>
                              </div>
                              <button type="button" onClick={() => set('slideTexts', form.slideTexts.filter((_, j) => j !== i))} disabled={form.slideTexts.length <= SLIDES_MIN} aria-label={`Remove slide ${i + 2}`} className="mt-6 rounded-md p-1.5 text-text-faint hover:bg-track hover:text-text-soft disabled:opacity-40"><X className="h-4 w-4" /></button>
                            </div>
                          ))}
                          {form.slideTexts.length < SLIDES_MAX && (
                            <button type="button" onClick={() => set('slideTexts', [...form.slideTexts, ''])} data-testid="add-slide" className="inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-indigo hover:text-indigo"><Plus className="h-4 w-4" />Add a slide</button>
                          )}
                          {errorFor('slideTexts') && <p role="alert" className="text-xs font-medium text-poor-ink">{errorFor('slideTexts')}</p>}
                          {mode === 'edit' && item?.format === 'carousel' && !approved && (
                            <button type="button" onClick={() => { setRegenError(null); setRegenOpen(['slideTexts']) }} disabled={busy || dirty} title={dirty ? 'Save or discard your changes first' : undefined} data-testid="write-slides-ai" className="inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-indigo hover:text-indigo disabled:cursor-not-allowed disabled:opacity-50"><RefreshCw className="h-4 w-4" />Write the slides with AI</button>
                          )}
                          <Field label={`Last slide (slide ${form.slideTexts.length + 2}): call to action`} error={errorFor('primaryCta')}>
                            {(p) => (<><TextInput {...p} list="cta-suggestions" value={form.primaryCta} onChange={(e) => set('primaryCta', e.target.value)} error={errorFor('primaryCta')} data-testid="cta-slide" /><datalist id="cta-suggestions">{ctaSuggestions.map((c) => <option key={c} value={c} />)}</datalist></>)}
                          </Field>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </Section>
            </fieldset>

            {mode === 'edit' && v5 && <V5PostDetails item={item} />}

            {/* 3 - the design, beside the approved caption */}
            {mode === 'edit' && (
              <Section id="design" title="Design" description="Made only from the approved words, and only when you click Generate design.">
                {pubs.length === 0 ? (
                  <p className="text-sm text-text-faint" data-testid="design-not-yet">Approve the post first. The design then uses exactly the approved caption and image text.</p>
                ) : (
                  <div className="flex flex-col gap-3">
                    {pubs.map((pub) => (
                      <PostDesignArea key={pub.id} projectId={projectId} item={item} pub={pub} onShortenSlide={focusField} onRegenerate={(p) => generateDesign(p)} regenerating={generate.isPending} />
                    ))}
                  </div>
                )}
              </Section>
            )}

            {/* 4 - everything else */}
            <div className="border-t border-line-row px-5 py-4 sm:px-6">
              <button type="button" onClick={() => setMoreOpen((v) => !v)} aria-expanded={moreOpen} data-testid="more-options-toggle" className="flex items-center gap-2 text-sm font-semibold text-text-soft hover:text-foreground">
                <ChevronDown className={`h-4 w-4 transition-transform ${moreOpen ? 'rotate-180' : ''}`} />More options
              </button>
            </div>
            {moreOpen && (
              <fieldset disabled={readOnly} className="min-w-0 border-0 p-0" data-testid="more-options">
                <Section id="overview" title="When and where" description="The date is a planning date, not a publishing schedule.">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {mode === 'edit' && <div><p className="mb-1 text-xs font-semibold text-text-soft">Day</p><p className="rounded-control bg-surface-subtle px-3 py-2 text-sm text-text-soft" data-testid="item-day">{weekdayName(form.date) || '—'}</p></div>}
                    <Field label="Planned date" error={errorFor('date')} hint={dateHint}>
                      {(p) => <TextInput {...p} type="date" value={form.date} min={options.calendar.startDate} max={options.calendar.endDate} onChange={(e) => set('date', e.target.value)} error={errorFor('date')} />}
                    </Field>
                    <Field label="Format" error={errorFor('format')} hint={form.platforms.length ? 'Only formats every selected platform supports.' : null}>
                      {(p) => (
                        <SelectInput {...p} value={form.format} onChange={(e) => set('format', e.target.value)} error={errorFor('format')} data-testid="format-select">
                          {formats.map((f) => <option key={f} value={f}>{FORMAT_LABELS[f] || f}</option>)}
                          {!formats.includes(form.format) && form.format && <option value={form.format}>{FORMAT_LABELS[form.format] || form.format}</option>}
                        </SelectInput>
                      )}
                    </Field>
                  </div>
                  <fieldset className="mt-4" data-testid="platforms">
                    <legend className="mb-1 text-xs font-semibold text-text-soft">Platforms</legend>
                    <div className="flex flex-wrap gap-x-6 gap-y-2">
                      {options.platforms.map((info) => {
                        const checked = form.platforms.includes(info.platform)
                        return (
                          <label key={info.platform} className={`flex items-center gap-2 text-sm ${info.inStrategy || checked ? 'cursor-pointer text-foreground' : 'cursor-not-allowed text-text-faint'}`}>
                            <input type="checkbox" data-testid={`platform-${info.platform}`} checked={checked} disabled={!info.inStrategy && !checked} onChange={() => togglePlatform(info.platform)} className="h-4 w-4 rounded border-line accent-[var(--ink)]" />
                            <span className="font-medium">{PLATFORM_LABEL[info.platform]}</span>
                            {!info.connected && <span className="text-xs text-text-faint">Not connected yet (needed to schedule)</span>}
                            {!info.inStrategy && <span className="text-xs">Not in your strategy</span>}
                          </label>
                        )
                      })}
                    </div>
                    {errorFor('platforms') && <p role="alert" className="mt-1 text-xs font-medium text-poor-ink" data-testid="platforms-error">{errorFor('platforms')}</p>}
                  </fieldset>
                </Section>

                <Section id="plan" title="Content plan" description="What the post is about, who it is for and why.">
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <Field label="Content pillar" error={errorFor('contentPillar')}>
                      {(p) => (
                        <SelectInput {...p} value={form.contentPillar} onChange={(e) => set('contentPillar', e.target.value)} error={errorFor('contentPillar')}>
                          {options.pillars.map((pillar) => <option key={pillar.name} value={pillar.name}>{pillar.name}</option>)}
                          {!options.pillars.some((x) => x.name === form.contentPillar) && form.contentPillar && <option value={form.contentPillar}>{form.contentPillar}</option>}
                        </SelectInput>
                      )}
                    </Field>
                    <Field label="Objective" error={errorFor('objective')}>
                      {(p) => <SelectInput {...p} value={form.objective} onChange={(e) => setObjective(e.target.value)}>{options.objectives.map((o) => <option key={o.value} value={o.value}>{OBJECTIVE_LABELS[o.value] || o.value}</option>)}</SelectInput>}
                    </Field>
                    <Field label="Topic" error={errorFor('topic')} className="md:col-span-2">
                      {(p) => <TextInput {...p} value={form.topic} onChange={(e) => set('topic', e.target.value)} error={errorFor('topic')} />}
                    </Field>
                    <Field label="Hook" error={errorFor('hook')} hint={hookIndex >= 0 ? 'From your strategy\'s working hooks.' : null} className="md:col-span-2" optional>
                      {(p) => <TextInput {...p} value={form.hook} onChange={(e) => set('hook', e.target.value)} placeholder="The opening line" error={errorFor('hook')} />}
                    </Field>
                    <Field label="Angle" error={errorFor('angle')} className="md:col-span-2" optional>
                      {(p) => <TextInput {...p} value={form.angle} onChange={(e) => set('angle', e.target.value)} error={errorFor('angle')} />}
                    </Field>
                    <Field label="Target audience" error={errorFor('targetAudience')} optional>
                      {(p) => <TextInput {...p} value={form.targetAudience} onChange={(e) => set('targetAudience', e.target.value)} error={errorFor('targetAudience')} />}
                    </Field>
                    {(showServices || showProducts) && (
                      <Field label={showProducts && !showServices ? 'Product' : showServices && !showProducts ? 'Service' : 'Service or product'} error={errorFor('serviceId') || errorFor('productId')} optional>
                        {(p) => (
                          <SelectInput
                            {...p}
                            value={form.productId ? `product:${form.productId}` : form.serviceId ? `service:${form.serviceId}` : ''}
                            onChange={(e) => {
                              const [kind, id] = e.target.value.split(':')
                              setServerErrors((prev) => { const { serviceId: _s, productId: _p, ...rest } = prev; return rest })
                              setForm((prev) => ({ ...prev, serviceId: kind === 'service' ? id : '', productId: kind === 'product' ? id : '', selectedMediaIds: kind === 'product' && id === prev.productId ? prev.selectedMediaIds : [] }))
                            }}
                          >
                            <option value="">Brand-level</option>
                            {showServices && options.services.map((s) => <option key={s.id} value={`service:${s.id}`}>{s.name}</option>)}
                            {showProducts && options.products.map((pr) => <option key={pr.id} value={`product:${pr.id}`}>{pr.name}</option>)}
                          </SelectInput>
                        )}
                      </Field>
                    )}
                    <Field label="Occasion / trigger" error={errorFor('occasion')} optional>
                      {(p) => <TextInput {...p} value={form.occasion} onChange={(e) => set('occasion', e.target.value)} error={errorFor('occasion')} />}
                    </Field>
                    {!carousel && (
                      <Field label="Call to action" error={errorFor('primaryCta')} hint="Must suit the objective." optional>
                        {(p) => (<><TextInput {...p} list="cta-suggestions" value={form.primaryCta} onChange={(e) => set('primaryCta', e.target.value)} error={errorFor('primaryCta')} /><datalist id="cta-suggestions">{ctaSuggestions.map((c) => <option key={c} value={c} />)}</datalist></>)}
                      </Field>
                    )}
                    <Field label="Engagement prompt" error={errorFor('engagementPrompt')} optional>
                      {(p) => <TextInput {...p} value={form.engagementPrompt} onChange={(e) => set('engagementPrompt', e.target.value)} error={errorFor('engagementPrompt')} />}
                    </Field>
                    <Field label="Caption direction" error={errorFor('captionDirection')} className="md:col-span-2" optional>
                      {(p) => <TextArea {...p} rows={2} value={form.captionDirection} onChange={(e) => set('captionDirection', e.target.value)} error={errorFor('captionDirection')} />}
                    </Field>
                    <Field label="Creative direction" error={errorFor('creativeDirection')} hint="How the image should look. Approved with the post." className="md:col-span-2" optional>
                      {(p) => <TextArea {...p} rows={2} value={form.creativeDirection} onChange={(e) => set('creativeDirection', e.target.value)} error={errorFor('creativeDirection')} />}
                    </Field>
                    {item && item.format !== 'text_post' && (
                      <DesignPlanBlock plan={item.designPlan} busy={busy} dirty={dirty} pending={upgradeDirection.isPending} error={upgradeError} onUpgrade={runUpgradeDirection} />
                    )}
                    <Field label="Content brief" error={errorFor('contentBrief')} className="md:col-span-2" optional>
                      {(p) => <TextArea {...p} rows={3} value={form.contentBrief} onChange={(e) => set('contentBrief', e.target.value)} error={errorFor('contentBrief')} />}
                    </Field>
                  </div>
                  <fieldset className="mt-4">
                    <legend className="mb-1 text-xs font-semibold text-text-soft">Required assets</legend>
                    <div className="flex flex-wrap gap-2" data-testid="required-assets">
                      {options.assetTypes.map((asset) => {
                        const on = form.requiredAssets.includes(asset)
                        return (
                          <label key={asset} className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold ${on ? 'border-info-border bg-indigo-surface text-indigo' : 'border-line bg-card text-text-soft hover:bg-surface-subtle'}`}>
                            <input type="checkbox" className="sr-only" checked={on} onChange={() => toggleList('requiredAssets', asset)} aria-label={ASSET_LABELS[asset] || asset} />
                            {ASSET_LABELS[asset] || asset}
                          </label>
                        )
                      })}
                    </div>
                  </fieldset>
                  {product && (
                    <div className="mt-4" data-testid="product-images">
                      <p className="mb-1 text-xs font-semibold text-text-soft">Product images for {product.name}</p>
                      {product.images.length === 0 ? <p className="text-sm text-text-faint">This product has no images yet. Add them in the Business Profile.</p> : (
                        <ul className="flex flex-wrap gap-2">
                          {product.images.map((image) => {
                            const on = form.selectedMediaIds.includes(image.mediaId)
                            return (
                              <li key={image.mediaId}>
                                <button type="button" aria-pressed={on} data-testid={`product-image-${image.mediaId}`} onClick={() => toggleList('selectedMediaIds', image.mediaId)} className={`relative block h-20 w-20 overflow-hidden rounded-control border-2 ${on ? 'border-indigo ring-2 ring-indigo/30' : 'border-line opacity-80 hover:opacity-100'}`}>
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img src={image.url} alt={image.altText || `${product.name} image`} loading="lazy" decoding="async" className="h-full w-full object-cover" />
                                  {on && <CheckCircle2 className="absolute bottom-1 right-1 h-4 w-4 rounded-full bg-card text-indigo" />}
                                </button>
                              </li>
                            )
                          })}
                        </ul>
                      )}
                    </div>
                  )}
                </Section>

                <Section id="compliance" title="Measurement and review" description="How this post is judged, and what a reviewer must check.">
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <Field label="Primary KPI" error={errorFor('primaryKpi')}>
                      {(p) => (
                        <SelectInput {...p} value={form.primaryKpi} onChange={(e) => set('primaryKpi', e.target.value)} error={errorFor('primaryKpi')}>
                          {(objective?.kpis || [form.primaryKpi]).map((k) => <option key={k} value={k}>{KPI_LABELS[k] || k}</option>)}
                          {objective && !objective.kpis.includes(form.primaryKpi) && <option value={form.primaryKpi}>{KPI_LABELS[form.primaryKpi] || form.primaryKpi}</option>}
                        </SelectInput>
                      )}
                    </Field>
                    <label className="flex items-center gap-2 self-end pb-2 text-sm text-text-soft">
                      <input type="checkbox" checked={form.requiresReview} onChange={(e) => set('requiresReview', e.target.checked)} className="h-4 w-4 rounded border-line accent-[var(--ink)]" />
                      Needs a careful review before approval
                    </label>
                    <Field label="Approval / compliance notes" error={errorFor('approvalNotes')} className="md:col-span-2" optional>
                      {(p) => <TextArea {...p} rows={2} value={form.approvalNotes} onChange={(e) => set('approvalNotes', e.target.value)} error={errorFor('approvalNotes')} />}
                    </Field>
                    <Field label="Footer disclaimer" error={errorFor('footerDisclaimer')} hint="Only wording the business has approved." className="md:col-span-2" optional>
                      {(p) => <TextInput {...p} value={form.footerDisclaimer} onChange={(e) => set('footerDisclaimer', e.target.value)} error={errorFor('footerDisclaimer')} />}
                    </Field>
                  </div>
                </Section>

                {mode === 'edit' && (
                  <div className="flex flex-wrap items-center gap-2 border-t border-line-row px-5 py-4 sm:px-6">
                    {!approved && <button type="button" onClick={() => { setRegenError(null); if (v5) setV5Open(true); else setRegenOpen(true) }} disabled={busy || dirty} title={dirty ? 'Save or discard your changes first' : undefined} data-testid="item-regenerate" className={SECONDARY}><RefreshCw className="h-4 w-4" />Rewrite with AI</button>}
                    <button type="button" onClick={() => removePost()} disabled={busy || dirty} data-testid="item-remove" className="inline-flex items-center gap-2 rounded-control border border-poor-border bg-card px-3.5 py-2 text-sm font-semibold text-poor-ink hover:bg-poor-surface disabled:cursor-not-allowed disabled:opacity-60"><Trash2 className="h-4 w-4" />Remove from calendar</button>
                    <p className="basis-full text-xs text-text-faint" data-testid="item-provenance">{item.contentId} · planned from Strategy v{item.strategyVersion}{item.isManual ? ' · added by you' : ''}</p>
                  </div>
                )}
              </fieldset>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line-row bg-card px-5 py-3 sm:px-6" data-testid="item-footer">
            <div className="flex min-w-0 flex-wrap items-center gap-2 text-sm text-text-soft">
              {primary?.id === 'approve' && keepable && (
                <label className="flex items-center gap-2" data-testid="keep-design">
                  <input type="checkbox" checked={keepDesign} onChange={(e) => setKeepDesign(e.target.checked)} className="h-4 w-4 rounded border-line accent-[var(--ink)]" />
                  Keep current design (the text on the image did not change)
                </label>
              )}
              {primary?.id === 'approve' && !keepable && <span className="text-xs text-text-faint">Approving records exactly this caption and image text.</span>}
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button type="button" onClick={requestClose} disabled={busy} data-testid="item-cancel" className={SECONDARY}>{dirty ? 'Cancel' : 'Close'}</button>
              {primary && (
                <button type="button" onClick={primary.run || undefined} disabled={busy || !primary.run || (primary.id === 'save' && mode === 'edit' && !dirty)} data-testid={`item-primary-${primary.id}`} className={PRIMARY}>
                  {primary.pending && <Loader2 className="h-4 w-4 animate-spin" />}{primary.label}
                </button>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {v5Open && item && (
        <V5RewriteDialog item={item} pending={rewriteV5.isPending} error={regenError} onCancel={() => setV5Open(false)} onConfirm={confirmV5Rewrite} />
      )}
      {regenOpen && (
        <CalendarRegenerateDialog editedFields={item.editedFields} format={item.format} initialFields={Array.isArray(regenOpen) ? regenOpen : null} approved={false} contentLinked={pubs.length > 0} pending={regenerate.isPending} error={regenError} onCancel={() => setRegenOpen(false)} onConfirm={confirmRegenerate} />
      )}
      {scheduling && item && (schedulePub || target) && (
        <PostScheduleDialog
          projectId={projectId}
          item={item}
          pub={schedulePub || target}
          account={accounts[(schedulePub || target).platform]}
          defaultTimezone={sched?.timezone}
          initial={scheduling.initial}
          onClose={() => setScheduling(null)}
          onScheduled={({ account }) => { setScheduling(null); setBanner({ kind: 'success', text: `Scheduled to ${account?.name || 'your account'}.` }) }}
        />
      )}
      <ConfirmActionDialog
        open={!!unscheduleConfirm}
        onOpenChange={(open) => { if (!open) setUnscheduleConfirm(null) }}
        title="Save and cancel the schedule?"
        description={unscheduleConfirm || ''}
        confirmLabel="Save and cancel schedule"
        cancelLabel="Keep the scheduled post"
        destructive
        pending={update.isPending}
        onConfirm={() => save({ confirmUnschedule: true })}
      />
      <ConfirmActionDialog
        open={!!removeConfirm}
        onOpenChange={(open) => { if (!open) setRemoveConfirm(null) }}
        title="Remove and cancel the schedule?"
        description={removeConfirm || ''}
        confirmLabel="Remove and cancel schedule"
        cancelLabel="Keep it"
        destructive
        pending={removal.isPending}
        onConfirm={() => removePost({ confirmCancelSchedule: true })}
      />
      <ConfirmActionDialog
        open={!!attention}
        onOpenChange={(open) => { if (!open) setAttention(null) }}
        title="Approve this design anyway?"
        description={`The quality check flagged ${pluralize((attention || []).length, 'slide')}: ${(attention || []).map((a) => a.message || a.reason || a.slide).filter(Boolean).join('; ')}`}
        confirmLabel="Approve anyway"
        cancelLabel="Look again"
        pending={approveDesign.isPending}
        onConfirm={() => approveTheDesign(true)}
      />
      <ConfirmActionDialog
        open={confirmDiscard}
        onOpenChange={setConfirmDiscard}
        title="Discard your changes?"
        description="You have edits that are not saved. Closing now will lose them."
        confirmLabel="Discard changes"
        cancelLabel="Keep editing"
        destructive
        onConfirm={() => { setConfirmDiscard(false); onClose() }}
      />
    </>
  )
}

export default CalendarItemModal

const STYLE_LABEL = { '3d_render': '3D render', photo: 'Photo', photo_object: 'Product-style photo', flat_illustration: 'Flat illustration' }

/** The post's planned picture (calendar design plan) and the "Upgrade creative direction" action for posts planned before it existed. */
function DesignPlanBlock({ plan, busy, dirty, pending, error, onUpgrade }) {
  const scene = plan?.scene
  const extras = plan ? [...(plan.callouts || []), plan.badge, plan.subline].filter(Boolean) : []
  return (
    <div className="md:col-span-2 rounded-control border border-line bg-surface-subtle p-3 text-sm" data-testid="design-plan">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold text-text">Planned picture</p>
          {scene ? (
            <>
              <p className="mt-1 text-text-soft">{[scene.object, scene.action, scene.setting].filter(Boolean).join(', ')}</p>
              <p className="mt-1 text-xs text-text-muted">
                {STYLE_LABEL[plan.pictureStyle] || plan.pictureStyle} · Template {plan.template}
                {plan.accentWords?.length ? ` · Highlight: ${plan.accentWords.join(', ')}` : ''}
                {extras.length ? ` · Extra words: ${extras.join(' · ')}` : ''}
              </p>
            </>
          ) : (
            <p className="mt-1 text-text-soft">This post has no planned scene yet. The AI can plan one from its approved words and brief, without changing them.</p>
          )}
        </div>
        <button type="button" onClick={onUpgrade} disabled={busy || dirty} title={dirty ? 'Save or discard your changes first' : undefined} data-testid="item-upgrade-direction" className={SECONDARY}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          {scene ? 'Plan the picture again' : 'Upgrade creative direction'}
        </button>
      </div>
      {error && <p className="mt-2 text-xs font-medium text-poor-ink" role="alert">{error}</p>}
    </div>
  )
}
