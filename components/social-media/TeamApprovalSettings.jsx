"use client"

import { useState } from 'react'
import { UserPlus } from 'lucide-react'
import { Switch } from '@/components/ui/switch'
import { TEAM_MEMBERS } from '@/lib/socialMediaAIDummyData'

const ROLE_BADGE = {
  Admin: 'bg-indigo-surface text-indigo border-info-border',
  'Content reviewer': 'bg-blue-surface text-blue-ink border-blue-border',
  Designer: 'bg-violet-surface text-foreground border-line',
}

function initialsFor(name) {
  return name.split(' ').map((n) => n[0]).join('').toUpperCase()
}

/** "Team & approvals" settings tab - mock team members with approval permission toggles. */
export function TeamApprovalSettings({ onInvite }) {
  const [members, setMembers] = useState(TEAM_MEMBERS)

  function togglePermission(id, key) {
    setMembers((prev) => prev.map((m) => (m.id === id ? { ...m, [key]: !m[key] } : m)))
  }

  return (
    <div className="rounded-card border border-line bg-card p-5 ">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-foreground">Team & approvals</h2>
          <p className="mt-1 text-sm text-text-faint">Decide who can approve content and designs before they go live.</p>
        </div>
        <button
          type="button"
          onClick={onInvite}
          className="inline-flex shrink-0 items-center gap-2 rounded-control bg-ink px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-ink-hover"
        >
          <UserPlus className="h-4 w-4" />
          Invite member
        </button>
      </div>

      <div className="mt-5 flex flex-col divide-y divide-line-row">
        {members.map((member) => (
          <div key={member.id} className="flex flex-col gap-4 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-surface text-sm font-semibold text-indigo">
                {initialsFor(member.name)}
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold text-foreground">{member.name}</p>
                  <span className={`rounded-full border px-2 py-0.5 text-xs font-medium ${ROLE_BADGE[member.role] || 'bg-surface-subtle text-text-soft border-line'}`}>
                    {member.role}
                  </span>
                </div>
                <p className="truncate text-xs text-text-faint">{member.email}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-6">
              <label className="flex items-center gap-2 text-sm text-text-soft">
                <Switch
                  checked={member.canApproveContent}
                  onCheckedChange={() => togglePermission(member.id, 'canApproveContent')}
                  className="data-[state=checked]:bg-good data-[state=unchecked]:bg-track [&>span]:bg-card"
                />
                Can approve content
              </label>
              <label className="flex items-center gap-2 text-sm text-text-soft">
                <Switch
                  checked={member.canApproveDesign}
                  onCheckedChange={() => togglePermission(member.id, 'canApproveDesign')}
                  className="data-[state=checked]:bg-good data-[state=unchecked]:bg-track [&>span]:bg-card"
                />
                Can approve designs
              </label>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export default TeamApprovalSettings
