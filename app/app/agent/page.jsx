import { Suspense } from "react"
import AgentChatPage from "@/components/dashboard/agent/AgentChatPage"
import { PageSkeleton } from "@/components/dashboard/shared/parts"

export const metadata = { title: "odito Agent" }

export default function AgentRoute() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AgentChatPage />
    </Suspense>
  )
}
