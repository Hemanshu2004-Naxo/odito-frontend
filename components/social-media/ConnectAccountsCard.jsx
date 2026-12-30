"use client"

import Link from 'next/link'
import { ArrowRight, Link2 } from 'lucide-react'
import { ACCOUNT_STATE } from '@/lib/socialMedia/accountViewModel'

const LABEL = { facebook: 'Facebook', instagram: 'Instagram' }
const CONNECT = '/app/social-media/connect-accounts'

/**
 * What the Overview says about the project's Facebook / Instagram connections, from the real account status, or null when there is
 * nothing to say (both connected, or the status is still loading / could not be read: never a guess).
 */
export function connectNoticeFor(accounts) {
  const models = [accounts?.facebook, accounts?.instagram].filter(Boolean)
  if (models.length < 2 || models.some((m) => m.state === ACCOUNT_STATE.LOADING || m.state === ACCOUNT_STATE.ERROR)) return null
  const missing = models.filter((m) => m.state === ACCOUNT_STATE.NOT_CONNECTED).map((m) => LABEL[m.platform])
  const expired = models.filter((m) => m.state === ACCOUNT_STATE.EXPIRED).map((m) => LABEL[m.platform])
  if (missing.length === 2) {
    return {
      title: 'Connect your social accounts first',
      text: 'Facebook and Instagram are not connected for this project. Connect them so Odito can schedule and publish your posts. You can plan and design posts in the meantime.',
      cta: 'Connect accounts',
    }
  }
  if (missing.length || expired.length) {
    const parts = [
      missing.length ? `${missing.join(' and ')} ${missing.length === 1 ? 'is' : 'are'} not connected` : null,
      expired.length ? `${expired.join(' and ')} ${expired.length === 1 ? 'needs' : 'need'} to be reconnected` : null,
    ].filter(Boolean)
    return {
      title: `${parts.join('; ')}`.replace(/^./, (c) => c.toUpperCase()),
      text: 'Posts for that platform cannot be scheduled or published until it is connected.',
      cta: expired.length && !missing.length ? 'Reconnect' : 'Connect accounts',
    }
  }
  return null
}

/** A card at the top of the Overview when an account is not connected yet: connect first, then schedule. */
export function ConnectAccountsCard({ accounts }) {
  const notice = connectNoticeFor(accounts)
  if (!notice) return null
  return (
    <section className="flex flex-col gap-3 rounded-card border border-fair-border bg-fair-surface p-[18px] sm:flex-row sm:items-center sm:justify-between" data-testid="connect-accounts-card" aria-labelledby="connect-accounts-title">
      <div className="flex min-w-0 items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-card text-fair-ink"><Link2 className="h-4 w-4" aria-hidden /></span>
        <div className="min-w-0">
          <h2 id="connect-accounts-title" className="m-0 text-[15px] font-extrabold leading-tight text-fair-ink">{notice.title}</h2>
          <p className="mt-1 text-[13px] text-fair-ink">{notice.text}</p>
        </div>
      </div>
      <Link href={CONNECT} data-testid="connect-accounts-link" className="inline-flex h-10 shrink-0 items-center justify-center gap-2 self-start rounded-control bg-ink px-4 text-[13px] font-extrabold text-white transition hover:bg-ink-hover sm:self-center">
        {notice.cta}<ArrowRight className="size-4" aria-hidden />
      </Link>
    </section>
  )
}

export default ConnectAccountsCard
