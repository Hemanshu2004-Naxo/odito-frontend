"use client"

/**
 * The content frame every /app/* page renders in.
 *
 * Design reference: `main` is centred, max 1280px wide, padded 24px top,
 * 28px sides, 48px bottom. The reference has no breakpoints, so the same
 * padding applies at every width.
 *
 * The Social Media AI module (/app/social-media/*) uses the same frame.
 *
 * @param {{ children: React.ReactNode }} props
 */
export function AppMain({ children }) {
  return (
    <main className="mx-auto box-border flex w-full max-w-[1280px] flex-col gap-[18px] px-7 pt-6 pb-12">
      {children}
    </main>
  )
}

export default AppMain
