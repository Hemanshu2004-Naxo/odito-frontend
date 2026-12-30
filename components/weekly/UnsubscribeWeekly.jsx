"use client"

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import weeklyTasksService from '@/services/weeklyTasksService'

/**
 * Public page behind the weekly email's unsubscribe link (/unsubscribe/weekly?token=…). No sign-in: the signed token
 * only turns the weekly tasks email off for that one project. Called once per page load.
 */
export default function UnsubscribeWeekly() {
  const params = useSearchParams()
  const token = params?.get('token') || ''
  const [state, setState] = useState(token ? 'working' : 'invalid')
  const sent = useRef(false)
  useEffect(() => {
    if (!token || sent.current) return
    sent.current = true
    weeklyTasksService.unsubscribe(token).then(() => setState('done')).catch(() => setState('failed'))
  }, [token])
  return (
    <main className="mx-auto flex min-h-[60vh] w-full max-w-[560px] flex-col justify-center gap-4 p-6 text-center" data-testid="unsubscribe-weekly">
      <h1 className="m-0 text-[22px] font-extrabold">Weekly tasks email</h1>
      {state === 'working' && <p className="m-0 text-[14px]">Turning the email off…</p>}
      {state === 'done' && <p className="m-0 text-[14px]">Done. You will no longer get the weekly tasks email for this project. You can turn it back on in This week → Weekly settings.</p>}
      {(state === 'failed' || state === 'invalid') && (
        <p className="m-0 text-[14px]">This link did not work. Sign in and turn the email off in This week → Weekly settings.</p>
      )}
      <p className="m-0"><Link className="font-bold underline" href="/app/weekly">Open This week</Link></p>
    </main>
  )
}
