"use client"

import { Loader2 } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Section } from './CalendarItemFields'
import { TIME_NOTE } from '@/lib/socialMedia/monthPlan'

/**
 * Calendar v5 posts (written from an approved month plan) carry `postDetails`. The words printed on the picture are edited in the
 * modal's own fields (headline -> image text, slides, call to action); this panel shows the rest of what stage C wrote, read-only:
 * the subline / kicker / save line (printed by the PART 2 templates, not built yet), the picture idea, SEO keywords, the engagement
 * line, Facebook notes and the planned time.
 */

const FUNNEL = { tofu: 'Reach new people', mofu: 'Build trust', bofu: 'Ask for action' }
const ENGAGEMENT = { question: 'Question', poll: 'Poll', share_prompt: 'Share prompt', save_prompt: 'Save prompt', tag_a_friend: 'Tag a friend' }
const STYLE = { photo: 'Photo', illustration: 'Illustration', flat_graphic: 'Flat graphic', '3d_render': '3D render' }

function Row({ label, children, testId }) {
  if (children === null || children === undefined || children === '' || children === false) return null
  return (
    <div className="grid grid-cols-1 gap-0.5 py-1.5 sm:grid-cols-[10rem_1fr] sm:gap-3" data-testid={testId}>
      <dt className="text-sm text-text-faint">{label}</dt>
      <dd className="text-sm text-foreground">{children}</dd>
    </div>
  )
}

export function V5PostDetails({ item }) {
  const d = item?.postDetails
  if (!d) return null
  const carousel = item.format === 'carousel'
  const scene = [d.scene?.object, d.scene?.action, d.scene?.setting].filter(Boolean).join(' · ')
  return (
    <Section id="v5-details" title="Post details" description="Written with the post from your approved month plan. The picture text above is what gets printed.">
      <dl className="divide-y divide-line-row" data-testid="v5-details">
        <Row label="Format" testId="v5-format">{carousel ? `Carousel · ${item.slideTexts.length + 2} slides (cover, ${item.slideTexts.length} points, last slide)` : 'Static post'}</Row>
        {carousel ? (
          <>
            <Row label="Cover label" testId="v5-kicker">{d.kicker}</Row>
            <Row label="Last slide line" testId="v5-save-line">{d.lastSlide?.saveShareLine}</Row>
          </>
        ) : (
          <Row label="Subline" testId="v5-subline">{d.subline}</Row>
        )}
        <Row label="Picture idea" testId="v5-scene">{scene ? <>{scene}{d.pictureStyle ? <span className="text-text-faint"> · {STYLE[d.pictureStyle] || d.pictureStyle}</span> : null}</> : null}</Row>
        <Row label="Engagement" testId="v5-engagement">{d.engagement?.text ? <><span className="text-text-faint">{ENGAGEMENT[d.engagement.type] || 'Prompt'}: </span>{d.engagement.text}</> : null}</Row>
        <Row label="SEO keywords" testId="v5-seo">{d.seoKeywords?.length ? d.seoKeywords.join(' · ') : null}</Row>
        <Row label="Facebook notes" testId="v5-facebook">{d.facebookNotes}</Row>
        <Row label="Funnel" testId="v5-funnel">{d.funnel ? FUNNEL[d.funnel] : null}</Row>
        <Row label="Posting time" testId="v5-time">{d.postTime ? <>{d.postTime}{d.timeBasis === 'starting_estimate' ? <span className="text-text-faint"> · {TIME_NOTE}</span> : null}</> : null}</Row>
        <Row label="Offer" testId="v5-offer">{d.offerRef}</Row>
      </dl>
      {d.warnings?.length > 0 && (
        <ul className="mt-2 space-y-1 rounded-control border border-fair-border bg-fair-surface px-3 py-2 text-sm text-fair-ink" data-testid="v5-warnings">
          {d.warnings.map((w) => <li key={w}>{w}</li>)}
        </ul>
      )}
    </Section>
  )
}

/** Labels of the fields a rewrite replaces (the server's V5_WRITTEN_FIELDS), for the "you edited ..." warning. */
const WRITTEN_LABELS = { angle: 'angle', hook: 'hook', onCreativeText: 'image text', slideTexts: 'slides', creativeDirection: 'picture idea', contentBrief: 'brief', primaryCta: 'call to action', engagementPrompt: 'engagement line', caption: 'caption', hashtags: 'hashtags', platformContent: 'platform copy', requiresReview: 'review flag', approvalNotes: 'approval notes', footerDisclaimer: 'disclaimer' }

/** "Write this post again?" - one AI call for this post only; edited words are named before they are replaced. */
export function V5RewriteDialog({ item, pending = false, error = null, onCancel, onConfirm }) {
  const edited = (item?.editedFields || []).filter((f) => WRITTEN_LABELS[f])
  return (
    <Dialog open onOpenChange={(open) => { if (!open && !pending) onCancel() }}>
      <DialogContent className="max-w-md border-line bg-card text-foreground" data-testid="v5-rewrite-dialog">
        <DialogHeader>
          <DialogTitle className="text-foreground">Write this post again?</DialogTitle>
          <DialogDescription className="text-text-faint">
            Odito writes a new caption, picture text and picture idea for this post only, from the same approved plan row (same date, topic and format). Every other post stays exactly as it is.
          </DialogDescription>
        </DialogHeader>
        {edited.length > 0 && (
          <p role="alert" data-testid="v5-rewrite-overwrite" className="rounded-control border border-fair-border bg-fair-surface px-3 py-2 text-sm text-fair-ink">
            This replaces your edits to the {edited.map((f) => WRITTEN_LABELS[f]).join(', ')}.
          </p>
        )}
        {error && <p role="alert" className="rounded-control border border-poor-border bg-poor-surface px-3 py-2 text-sm text-poor-ink" data-testid="v5-rewrite-error">{error}</p>}
        <DialogFooter className="gap-2">
          <button type="button" onClick={onCancel} disabled={pending} className="rounded-control border border-line bg-card px-3.5 py-2 text-sm font-semibold text-foreground hover:bg-surface-subtle disabled:opacity-60">Cancel</button>
          <button type="button" onClick={() => onConfirm({ overwriteEdited: edited.length > 0 })} disabled={pending} data-testid="v5-rewrite-confirm" className="inline-flex items-center gap-2 rounded-control bg-ink px-3.5 py-2 text-sm font-semibold text-white hover:bg-ink-hover disabled:opacity-60">
            {pending && <Loader2 className="h-4 w-4 animate-spin" />}Write it again
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default V5PostDetails
