import { Suspense } from "react"
import WeeklyBoard from "@/components/dashboard/weekly/WeeklyBoard"
import { PageSkeleton } from "@/components/dashboard/shared/parts"

export const metadata = { title: "This week" }

export default function WeeklyRoute() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <WeeklyBoard />
    </Suspense>
  )
}
