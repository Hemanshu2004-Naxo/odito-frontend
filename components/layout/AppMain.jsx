"use client"

import { usePathname } from "next/navigation"

/**
 * The content frame every /app/* page renders in.
 *
 * Design reference: `main` is centred, max 1280px wide, padded 24px top,
 * 28px sides, 48px bottom. The reference has no breakpoints, so the same
 * padding applies at every width.
 *
 * The Social Media AI module (/app/social-media/*) is not part of the
 * reference and keeps the frame it was built against.
 *
 * @param {{ children: React.ReactNode }} props
 */
export function AppMain({ children }) {
  const pathname = usePathname()
  const isSocialMediaModule = pathname?.startsWith("/app/social-media")

  if (isSocialMediaModule) {
    return (
      <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
        <div className="px-2 sm:px-4 lg:px-6">{children}</div>
      </div>
    )
  }

  return (
    <main className="mx-auto box-border flex w-full max-w-[1280px] flex-col gap-[18px] px-7 pt-6 pb-12">
      {children}
    </main>
  )
}

export default AppMain
