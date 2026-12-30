"use client"

import { useEffect } from "react"
import { Switch } from "@/components/ui/switch"
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card"
import { useProject } from "@/contexts/ProjectContext"
import { useUpdateScrapeFrequency } from "@/hooks/useDashboardQueries"

/**
 * Weekly Recheck card — toggles scrape_frequency ('manual' | 'weekly') on
 * the existing SeoProject document via the existing project update
 * endpoint. The scheduled operation is the Quick Recheck pipeline (refreshes
 * SEO, Accessibility and AI Visibility) and never uses manual recrawl
 * credits — this card only reflects and edits the stored preference.
 */
export default function WeeklyRecheckCard({ project }) {
  const { refreshProjects } = useProject()
  const mutation = useUpdateScrapeFrequency(project?._id)
  const { reset } = mutation
  // Switching projects forgets the other project's last change.
  useEffect(() => { reset() }, [project?._id, reset])

  // TanStack's `variables` pattern: while a change is in flight (or after it succeeded) the switch shows the value that
  // was sent; after a failure it falls back to the saved value, so the rollback needs no code. The app-wide toast
  // offers Retry (useUpdateScrapeFrequency). Every click is sent in order and the last one wins.
  const saved = project?.scrape_frequency === "weekly"
  const isWeekly = mutation.isPending || mutation.isSuccess ? mutation.variables === "weekly" : saved

  const handleToggle = (checked) => {
    mutation.mutate(checked ? "weekly" : "manual", { onSuccess: () => { refreshProjects() } })
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-6">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <CardTitle className="text-lg">Weekly Recheck</CardTitle>
            <Badge variant={isWeekly ? "success" : "secondary"}>
              {isWeekly ? "ON" : "OFF"}
            </Badge>
          </div>
          <CardDescription>
            When enabled, ODITO automatically refreshes SEO, Accessibility and AI Visibility every 7 days.
            It runs automatically and does not use manual recrawl credits.
          </CardDescription>
        </div>
        <Switch
          checked={isWeekly}
          onCheckedChange={handleToggle}
          disabled={!project?._id}
          aria-label="Toggle weekly recheck"
        />
      </CardHeader>

    </Card>
  )
}
