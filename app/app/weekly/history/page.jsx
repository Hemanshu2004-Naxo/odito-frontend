import { Suspense } from "react"
import WeeklyHistory from "@/components/dashboard/weekly/WeeklyHistory"
import { PageSkeleton } from "@/components/dashboard/shared/parts"

export const metadata = { title: "Past weeks" }

export default function WeeklyHistoryRoute() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <WeeklyHistory />
    </Suspense>
  )
}
