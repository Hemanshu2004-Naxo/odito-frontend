import { Suspense } from "react"
import UnsubscribeWeekly from "@/components/weekly/UnsubscribeWeekly"

export const metadata = { title: "Unsubscribe | Odito", robots: { index: false, follow: false } }

export default function UnsubscribeWeeklyRoute() {
  return (
    <Suspense fallback={null}>
      <UnsubscribeWeekly />
    </Suspense>
  )
}
