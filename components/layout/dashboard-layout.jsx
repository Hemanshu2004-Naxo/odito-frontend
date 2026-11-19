"use client"

import { usePathname } from "next/navigation"
import { ElevenSidebar } from "@/components/sidebar/ElevenSidebar"
import SocialMediaSidebar from "@/components/social-media/SocialMediaSidebar"
import { SocialMediaHeader } from "@/components/social-media/SocialMediaHeader"
import { SiteHeader } from "@/components/site-header"
import { PageHeaderProvider } from "@/components/layout/page-header-context"
import { useAuth } from '@/contexts/AuthContext'
import { useProject } from '@/contexts/ProjectContext'

export function DashboardLayout({
  children,
  user,
  headerProps = {},
  showHeader = true
}) {
  const { user: authUser, isLoading } = useAuth()
  const { isSwitchingProject } = useProject()
  const pathname = usePathname()
  // Social Media AI is a separate, frontend-only mock module (see
  // components/social-media/**) with its own sidebar AND its own header
  // (SocialMediaHeader, rendered right here as SiteHeader's sibling so it
  // sits flush at the top the same way SiteHeader does everywhere else -
  // rendering it from inside {children} instead left an awkward gutter
  // above it, since {children} sits inside padded wrapper divs that
  // SiteHeader itself is never subject to). The global SiteHeader carries
  // audit-tool-specific actions (Add project, Export PDF) that don't apply
  // here, so it's swapped out entirely rather than reused. This module
  // always renders on its own light background, independent of the
  // dashboard's dark/light theme toggle, since it's a deliberately
  // distinct visual identity, not the audit tool.
  const isSocialMediaModule = pathname?.startsWith('/app/social-media')
  
  // Use auth user if no user prop provided (preferred approach)
  const currentUser = user || authUser
  
  // Show loading skeleton if auth is still loading
  if (isLoading) {
    return (
      <div className="flex min-h-screen w-full">
        <div className="flex flex-1 items-center justify-center">
          <div className="animate-pulse flex flex-col items-center space-y-4">
            <div className="h-8 w-8 bg-muted rounded"></div>
            <div className="h-4 w-32 bg-muted rounded"></div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <>
      {/* 🔒 PHASE 4: Full-screen project switching overlay */}
      {isSwitchingProject && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-background">
          <div className="flex flex-col items-center gap-4">
            <div className="h-10 w-10 animate-spin rounded-full border-4 border-muted border-t-primary" />
            <p className="text-base font-medium text-muted-foreground animate-pulse">
              Switching project…
            </p>
          </div>
        </div>
      )}

      {/* odito-app: the design-reference scope (Manrope + type scale, styles/tokens/typography.css),
          on this root for the server render; OditoAppScope adds it to <body> for portals. */}
      <div className={`flex min-h-screen w-full ${isSocialMediaModule ? 'bg-[#f7f7fb]' : 'odito-app bg-background text-foreground'}`}>
        {isSocialMediaModule ? (
          <SocialMediaSidebar />
        ) : (
          <ElevenSidebar user={currentUser} />
        )}

        <PageHeaderProvider>
          <div className="flex flex-1 flex-col min-w-0">
            {showHeader && (isSocialMediaModule ? <SocialMediaHeader /> : <SiteHeader user={currentUser} {...headerProps} />)}
            {/* The reference content frame (padding, max width) lives in AppMain; the
                Social Media module keeps the gutter it was built against. */}
            <div className={`flex flex-1 flex-col ${isSocialMediaModule ? 'gap-4 p-2 pt-0 sm:p-4 sm:pt-0' : ''}`}>
              {children}
            </div>
          </div>
        </PageHeaderProvider>
      </div>
    </>
  )
}

export default DashboardLayout
