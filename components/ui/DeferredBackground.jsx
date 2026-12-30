"use client"

import { useEffect, useRef, useState } from "react"

/**
 * A div whose CSS background image is set only when it is needed, so the
 * image never competes with first-paint resources.
 *
 * mode="visible" (default): set when the element comes within `rootMargin`
 *   (200px) of the viewport, via IntersectionObserver. Use for below-the-fold
 *   sections with a background image.
 * mode="idle": set after the window `load` event, once the browser is idle.
 *   Use for fixed, purely decorative layers (noise/grain textures) that are
 *   always "in view" but carry no content.
 *
 * `optimize` (a target pixel width) routes a remote/static image through the
 * Next.js image optimizer (/_next/image) so the browser gets a resized
 * AVIF/WebP instead of the original file. The host must be allowed in
 * next.config.mjs `images.remotePatterns` (or be a local /public path), and
 * the width must be one of Next's configured image or device sizes.
 */
export default function DeferredBackground({
  src,
  mode = "visible",
  rootMargin = "200px",
  optimize = 0,
  quality = 60,
  className = "",
  style,
  children,
  ...rest
}) {
  const ref = useRef(null)
  const [on, setOn] = useState(false)

  useEffect(() => {
    if (on) return undefined
    if (mode === "idle") {
      let idleId
      let timer
      const go = () => {
        if (typeof window.requestIdleCallback === "function") {
          idleId = window.requestIdleCallback(() => setOn(true), { timeout: 3000 })
        } else {
          timer = window.setTimeout(() => setOn(true), 200)
        }
      }
      if (document.readyState === "complete") go()
      else window.addEventListener("load", go, { once: true })
      return () => {
        window.removeEventListener("load", go)
        if (idleId && typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(idleId)
        if (timer) window.clearTimeout(timer)
      }
    }
    const el = ref.current
    if (!el || typeof IntersectionObserver === "undefined") {
      setOn(true)
      return undefined
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setOn(true)
          io.disconnect()
        }
      },
      { rootMargin }
    )
    io.observe(el)
    return () => io.disconnect()
  }, [mode, rootMargin, on])

  const url = optimize
    ? `/_next/image?url=${encodeURIComponent(src)}&w=${optimize}&q=${quality}`
    : src

  return (
    <div
      ref={ref}
      className={className}
      style={on ? { ...style, backgroundImage: `url("${url}")` } : style}
      {...rest}
    >
      {children}
    </div>
  )
}
