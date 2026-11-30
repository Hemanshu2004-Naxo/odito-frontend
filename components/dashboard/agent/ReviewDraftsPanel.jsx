"use client"

import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import ReplyComposerDialog from '@/components/dashboard/google-visibility/business-profile/reviews/ReplyComposerDialog'
import { useReplyToBusinessProfileReview } from '@/hooks/useDashboardQueries'
import { useAgentReviewDrafts, useDiscardReviewDraft, agentKeys } from '@/hooks/useAgent'
import { agentErrorMessage } from '@/lib/agent/agentErrors'
import { shortDate } from '@/lib/agent/agentView'
import { Card, CardHead, LoadingRows, ErrorNote, EmptyNote, Pill } from './parts'

/**
 * The agent's review reply drafts. The agent NEVER posts: a person opens a draft in the existing reply form, edits it,
 * and posts it through the existing reply route (which re-checks the review's reply state and marks the draft posted),
 * or discards it.
 */
export default function ReviewDraftsPanel({ projectId, connected }) {
  const q = useAgentReviewDrafts(projectId)
  const discard = useDiscardReviewDraft(projectId)
  const reply = useReplyToBusinessProfileReview(projectId)
  const qc = useQueryClient()
  const [openDraft, setOpenDraft] = useState(null)
  const [message, setMessage] = useState(null)
  const drafts = q.data?.data?.drafts || []

  const post = (text) => {
    if (!openDraft?.review) return
    reply.mutate({ reviewId: openDraft.review.googleReviewId, reply: text, draftId: openDraft.id }, {
      onSuccess: () => { setOpenDraft(null); setMessage('Reply posted to Google.'); qc.invalidateQueries({ queryKey: [...agentKeys.all(projectId), 'drafts'] }) },
      onError: (e) => { if (e?.code === 'ALREADY_REPLIED' || e?.code === 'DRAFT_NOT_OPEN') qc.invalidateQueries({ queryKey: [...agentKeys.all(projectId), 'drafts'] }) },
    })
  }

  return (
    <Card aria-labelledby="agent-drafts-title">
      <CardHead id="agent-drafts-title" title="Review reply drafts" right={drafts.length ? <Pill tone="fair">{drafts.length} to review</Pill> : null} />
      {!connected && <EmptyNote title="Business Profile is not connected">Connect your Google Business Profile so the agent can read reviews and draft replies for you.</EmptyNote>}
      {connected && q.isLoading && <LoadingRows label="Loading drafts" rows={2} />}
      {connected && q.isError && !q.data && <ErrorNote message={agentErrorMessage(q.error, 'Could not load the drafts.')} onRetry={() => q.refetch()} />}
      {connected && !q.isLoading && !(q.isError && !q.data) && drafts.length === 0 && <EmptyNote>No drafts waiting. Ask the agent to draft replies to reviews that have none.</EmptyNote>}
      {message && <p role="status" className="m-0 px-4 py-2 text-[13px] font-bold text-good-ink">{message}</p>}
      <ul className="m-0 list-none p-0">
        {drafts.map((d) => (
          <li key={d.id} className="flex flex-col gap-1.5 border-t border-line-subtle px-4 py-3">
            <span className="flex flex-wrap items-center gap-2 text-[12px] text-text-soft">
              <strong className="text-[13px] text-foreground">{d.review?.reviewerName || 'Reviewer'}</strong>
              {d.review?.rating ? <span aria-label={`${d.review.rating} out of 5 stars`}>{'★'.repeat(d.review.rating)}</span> : null}
              <span>· drafted {shortDate(d.updatedAt)}</span>
            </span>
            {d.review?.comment && <p className="m-0 line-clamp-2 text-[12.5px] italic text-text-soft">“{d.review.comment}”</p>}
            <p className="m-0 whitespace-pre-wrap rounded-[10px] bg-surface-subtle px-3 py-2 text-[13px] text-foreground">{d.text}</p>
            <span className="flex flex-wrap gap-2">
              <Button size="sm" variant="accent" disabled={!d.review || d.review.hasReply} onClick={() => { setMessage(null); reply.reset(); setOpenDraft(d) }}>Review and post</Button>
              <Button size="sm" variant="outline" disabled={discard.isPending} onClick={() => discard.mutate(d.id, { onError: (e) => setMessage(agentErrorMessage(e)) })}>Discard<span className="sr-only"> the draft for {d.review?.reviewerName || 'this review'}</span></Button>
              {d.review?.hasReply && <span className="text-[12px] font-bold text-fair-ink">This review already has a reply.</span>}
            </span>
          </li>
        ))}
      </ul>
      {openDraft?.review && (
        <ReplyComposerDialog
          open={!!openDraft}
          onOpenChange={(v) => { if (!v) setOpenDraft(null) }}
          review={{ google_review_id: openDraft.review.googleReviewId, reviewer_name: openDraft.review.reviewerName, star_rating: openDraft.review.rating, comment: openDraft.review.comment }}
          initialText={openDraft.text}
          onSubmit={post}
          isPending={reply.isPending}
          error={reply.error}
        />
      )}
    </Card>
  )
}
