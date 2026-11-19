"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

export const ODITO_APP_CLASS = "odito-app";

/**
 * Puts the `.odito-app` design scope (Manrope + the reference type scale,
 * styles/tokens/typography.css) on <body> while the /app/* shell is mounted.
 *
 * The shell's own root already carries the class for the server render;
 * this effect covers what Radix renders in portals on <body> (dialogs,
 * dropdowns, popovers, the mobile nav drawer), which sit outside that root.
 * Removed on unmount so the marketing pages keep their own type.
 *
 * The Social Media AI module (/app/social-media/*) is not part of the design
 * reference and keeps its own type, so the scope is lifted there.
 */
export function OditoAppScope() {
  const pathname = usePathname();
  const inScope = !pathname?.startsWith("/app/social-media");

  useEffect(() => {
    if (!inScope) return undefined;
    document.body.classList.add(ODITO_APP_CLASS);
    return () => document.body.classList.remove(ODITO_APP_CLASS);
  }, [inScope]);
  return null;
}
