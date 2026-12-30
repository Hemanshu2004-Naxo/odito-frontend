"use client"

import { ExternalLink } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { CALENDAR_PLATFORM_META } from '@/lib/socialMediaAIDummyData'
import { SocialMediaImage } from './SocialMediaImage'

const STATUS_LABEL = { scheduled: 'Scheduled', publishing: 'Publishing…', published: 'Published', failed: 'Failed', draft: 'Draft' }

/** Read-only detail view of one REAL post: full caption, media, schedule, status and (if any) the backend's failure explanation. */
export function PostViewDialog({ post, open, onOpenChange }) {
  if (!post) return null
  const platform = CALENDAR_PLATFORM_META[post.platform]

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto border-line bg-card text-foreground sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-foreground">Post details</DialogTitle>
          <DialogDescription className="text-text-faint">
            {platform?.label || post.platform} · {STATUS_LABEL[post.status] || post.status}
          </DialogDescription>
        </DialogHeader>

        {post.imageSrc && <SocialMediaImage src={post.imageSrc} className="aspect-video w-full rounded-tile" />}
        {post.mediaType === 'video' && !post.imageSrc && (
          <p className="rounded-control border border-line bg-surface-subtle px-3 py-2 text-sm text-text-faint">This post includes a video.</p>
        )}

        <p className="whitespace-pre-wrap break-words text-sm text-text-soft" data-testid="post-view-content">{post.content || '(no text)'}</p>

        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
          <dt className="text-text-faint">{post.status === 'published' ? 'Published' : 'Scheduled for'}</dt>
          <dd className="text-text-soft">{post.date || '—'} · {post.time || '—'}{post.zone ? ` ${post.zone}` : ''}</dd>
          {post.timezone && (<><dt className="text-text-faint">Timezone</dt><dd className="text-text-soft">{post.timezone}</dd></>)}
          {post.attempts > 0 && (<><dt className="text-text-faint">Attempts</dt><dd className="text-text-soft">{post.attempts}</dd></>)}
        </dl>

        {post.status === 'published' && post.permalink && (
          <a href={post.permalink} target="_blank" rel="noopener noreferrer" data-testid="view-on-facebook" className="inline-flex w-fit items-center gap-1.5 rounded-control border border-info-border bg-indigo-surface px-3 py-1.5 text-sm font-semibold text-indigo transition-colors hover:bg-indigo-surface">
            View on Facebook
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}

        {post.failure && (
          <div role="note" className="rounded-control border border-fair-border bg-fair-surface px-3 py-2 text-sm text-fair-ink">
            <p className="font-semibold">{post.failure.headline}</p>
            {post.failure.detail && post.failure.detail !== post.failure.headline && <p className="mt-0.5 text-fair-ink">{post.failure.detail}</p>}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

export default PostViewDialog
