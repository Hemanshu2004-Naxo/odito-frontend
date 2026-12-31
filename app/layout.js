import localFont from "next/font/local";

import "./globals.css";

import { AuthProvider } from "@/contexts/AuthContext";

import { QueryProvider } from "@/lib/queryClient";

import { WebVitals } from "@/lib/monitoring/web-vitals";

import { siteConfig } from "@/config/site";

import JsonLd from "@/components/seo/JsonLd";

import { getOrganizationJsonLd } from "@/lib/seo/organizationSchema";

const inter = localFont({
  src: [
    {
      path: "../public/fonts/Inter/Inter-Regular.ttf",
      weight: "400",
      style: "normal",
    },
    {
      path: "../public/fonts/Inter/Inter-Medium.ttf",
      weight: "500",
      style: "normal",
    },
    {
      path: "../public/fonts/Inter/Inter-SemiBold.ttf",
      weight: "600",
      style: "normal",
    },
    {
      path: "../public/fonts/Inter/Inter-Bold.ttf",
      weight: "700",
      style: "normal",
    },
  ],
  variable: "--font-inter",
});

const dmSans = localFont({
  src: [
    {
      path: "../public/fonts/DM_Sans/DMSans-Regular.ttf",
      weight: "400",
      style: "normal",
    },
    {
      path: "../public/fonts/DM_Sans/DMSans-Medium.ttf",
      weight: "500",
      style: "normal",
    },
    {
      path: "../public/fonts/DM_Sans/DMSans-SemiBold.ttf",
      weight: "600",
      style: "normal",
    },
    {
      path: "../public/fonts/DM_Sans/DMSans-Bold.ttf",
      weight: "700",
      style: "normal",
    },
  ],
  variable: "--font-dm-sans",
});

// Dashboard typeface from the odito.ai design reference (Manrope 400–800).
// Only exposed as a variable here; styles/tokens/typography.css applies it
// inside .odito-app so the marketing pages keep Inter / DM Sans.
// The files are in the repo, not loaded with next/font/google: that downloads
// them during `next build`, so a changed answer from Google breaks the build.
const manrope = localFont({
  src: "../public/fonts/Manrope/Manrope-Variable-latin.woff2",
  weight: "400 800",
  style: "normal",
  variable: "--font-manrope",
  display: "swap",
});

// Accented letters and currency signs such as ₹. The browser fetches it only
// for a page that uses one of these characters.
const manropeExt = localFont({
  src: "../public/fonts/Manrope/Manrope-Variable-latin-ext.woff2",
  weight: "400 800",
  style: "normal",
  variable: "--font-manrope-ext",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF",
    },
  ],
});

export const metadata = {
  // Resolves every relative `alternates.canonical` (and relative OG/Twitter
  // image/url) set by any page or layout in the app into an absolute URL
  // against the single configured production origin — see config/site.js.
  // This is what makes `alternates: { canonical: "/about" }` on an
  // individual page render as `<link rel="canonical" href="https://oditoai.com/about" />`
  // without that page ever hardcoding the domain itself.
  metadataBase: new URL(siteConfig.url),

  title: "Odito AI - SEO Analytics Platform",

  description: "Advanced SEO analytics and auditing platform powered by AI",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <link
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200"
          rel="stylesheet"
        />
        {/* Organization + WebSite JSON-LD, site-wide — see lib/seo/organizationSchema.js
            for the single canonical Organization entity (@id: {siteUrl}/#organization)
            every page shares. Server-rendered here so it's present in the
            initial HTML for any crawler that only fetches/parses HTML. */}
        <JsonLd data={getOrganizationJsonLd()} />
        {/* Chat widget. `async` so it never blocks rendering; the widget reads
            data-owner-id from its own script tag. */}
        
      </head>

      <body className={`${inter.variable} ${dmSans.variable} ${manrope.variable} ${manropeExt.variable} antialiased`}>
        <WebVitals />

        <QueryProvider>
          <AuthProvider>
            {children}
          </AuthProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
