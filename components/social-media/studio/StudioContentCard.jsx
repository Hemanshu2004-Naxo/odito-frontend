"use client"

import Link from 'next/link'
import { FileText } from 'lucide-react'
import { APPROVAL_STATE_LABEL } from '@/lib/socialMedia/studio'

const PLATFORM_LABEL = { facebook: 'Facebook', instagram: 'Instagram' }

/**
 * The approved content the designs are made for - the REAL publication's caption and hashtags, its content / design versions, its
 * approval state, and the product or service it is about. Read-only: the words are edited and approved in Content Approvals.
 */
export function StudioContentCard({ studio }) {
  const { content, product, service, plan } = studio
  const approval = APPROVAL_STATE_LABEL[content.approvalState] || 'Not in approval'
  return (
    <section className="rounded-card border border-line bg-card p-5 " data-testid="studio-content" aria-label="Approved content">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-track px-2.5 py-1 text-xs font-semibold text-text-soft" data-testid="studio-platform">{PLATFORM_LABEL[content.platform] || content.platform}</span>
          <span className="rounded-full bg-good-surface px-2.5 py-1 text-xs font-semibold text-good-ink" data-testid="studio-approval">{approval}</span>
          <span className="text-xs text-text-faint" data-testid="studio-versions">Content v{content.contentVersion} · Design v{content.designVersion}</span>
        </div>
        <Link href="/app/social-media/content-approvals" className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo hover:text-indigo">
          <FileText className="h-4 w-4" aria-hidden />View content details
        </Link>
      </div>

      <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-foreground" data-testid="studio-caption">{content.caption || 'This post has no caption.'}</p>

      {content.hashtags.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-1.5" data-testid="studio-hashtags" aria-label="Hashtags">
          {content.hashtags.map((tag) => <li key={tag} className="rounded-full bg-indigo-surface px-2.5 py-0.5 text-xs font-medium text-indigo">{tag}</li>)}
        </ul>
      )}

      {(product || service || plan) && (
        <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-1 border-t border-line-row pt-3 text-xs text-text-faint" data-testid="studio-about">
          {plan?.topic && <div className="flex gap-1.5"><dt className="font-semibold text-text-soft">Topic</dt><dd>{plan.topic}</dd></div>}
          {product && <div className="flex gap-1.5"><dt className="font-semibold text-text-soft">Product</dt><dd data-testid="studio-product-name">{product.name}</dd></div>}
          {service?.name && <div className="flex gap-1.5"><dt className="font-semibold text-text-soft">Service</dt><dd data-testid="studio-service-name">{service.name}</dd></div>}
        </dl>
      )}
    </section>
  )
}

export default StudioContentCard
