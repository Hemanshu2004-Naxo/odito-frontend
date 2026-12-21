"use client";

import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Info } from "lucide-react";

/**
 * Small "i" icon that explains a score on hover, on keyboard focus (Tab) and on tap.
 * The bubble is placed when it opens: under the icon, pushed back inside the screen (12px margin) and flipped above the icon
 * when there is no room below. Fixed positioning, so no card's overflow can clip it and closed bubbles never widen the page.
 * The text is always in the DOM (aria-describedby), so screen readers read it with the icon.
 */
const MARGIN = 12, GAP = 8, MAX_W = 288;

export default function InfoTip({ title, what, why, label }) {
  const id = useId();
  const btn = useRef(null), tip = useRef(null);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null);

  const place = useCallback(() => {
    const b = btn.current, t = tip.current;
    if (!b || !t) return;
    const r = b.getBoundingClientRect();
    const vw = document.documentElement.clientWidth, vh = window.innerHeight;
    const width = Math.min(MAX_W, vw - 2 * MARGIN);
    t.style.width = `${width}px`;
    const h = t.offsetHeight;
    const left = Math.min(Math.max(r.left + r.width / 2 - width / 2, MARGIN), vw - width - MARGIN);
    const below = r.bottom + GAP + h <= vh - MARGIN || r.top - GAP - h < MARGIN;
    setPos({ left, top: below ? r.bottom + GAP : r.top - GAP - h, width });
  }, []);

  useLayoutEffect(() => { if (open) place(); else setPos(null); }, [open, place]);

  useEffect(() => {
    if (!open) return undefined;
    // Scrolling or resizing moves the bubble with its icon (closing on scroll would close it at once when keyboard focus scrolls
    // the icon into view). Escape closes it.
    let frame = 0;
    const follow = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(place); };
    const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("scroll", follow, true);
    window.addEventListener("resize", follow);
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", follow, true);
      window.removeEventListener("resize", follow);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, place]);

  return (
    <span className="relative inline-flex align-middle" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button
        ref={btn}
        type="button"
        aria-label={label || `What is ${title}?`}
        aria-describedby={id}
        aria-expanded={open}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={() => setOpen((o) => !o)}
        className="inline-flex items-center justify-center rounded-full text-slate-400 hover:text-cyan-600 dark:hover:text-cyan-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
      >
        <Info className="w-3.5 h-3.5" />
      </button>
      <span
        ref={tip}
        id={id}
        role="tooltip"
        style={pos ? { left: pos.left, top: pos.top, width: pos.width } : { left: 0, top: 0 }}
        className={`pointer-events-none fixed z-50 rounded-xl border border-slate-200 dark:border-[#263244] bg-white dark:bg-[#0B1220] p-4 text-left normal-case tracking-normal shadow-xl
          ${open ? (pos ? "block" : "block invisible") : "hidden"}`}
      >
        <span className="block text-sm font-semibold text-slate-900 dark:text-white">{title}</span>
        <span className="mt-1 block text-[13px] font-normal leading-5 text-slate-600 dark:text-slate-300">{what}</span>
        {why && (
          <span className="mt-2 block text-[13px] font-normal leading-5 text-slate-600 dark:text-slate-300">
            <span className="font-semibold text-cyan-700 dark:text-cyan-400">Why it matters: </span>{why}
          </span>
        )}
      </span>
    </span>
  );
}

/** What each Quick Audit score means and why it matters (plain words, for business owners). */
export const SCORE_INFO = {
  overall: {
    title: "Overall score",
    what: "One number for your homepage, combining all the checks below: AI visibility, technical, speed, accessibility, on-page and security.",
    why: "It's the quickest way to see how healthy your homepage is. 85+ is excellent, 70+ good, 50+ needs improvement.",
  },
  ai: {
    title: "AI visibility",
    what: "How easily AI assistants like ChatGPT, Gemini and Google's AI Overviews can read, understand and quote your site.",
    why: "More people now ask AI instead of searching. If AI can't read your site, it won't recommend your business.",
  },
  technical: {
    title: "Technical",
    what: "The behind-the-scenes basics search engines need: the page can be found and indexed, HTTPS, sitemap, robots.txt and clean code.",
    why: "If these break, Google may not show your page at all, however good the content is.",
  },
  performance: {
    title: "Performance",
    what: "How fast your homepage loads on a phone, measured by Google PageSpeed.",
    why: "Slow pages lose visitors in seconds, and Google ranks faster pages higher.",
  },
  accessibility: {
    title: "Accessibility",
    what: "How usable your page is for everyone, including people using screen readers, keyboards or zoom: alt text, colour contrast, labels.",
    why: "Around 1 in 6 people live with a disability. An accessible site reaches more customers and lowers legal risk.",
  },
  onPage: {
    title: "On page",
    what: "The SEO content of the page itself: title, meta description, headings, image alt text, links and structured data.",
    why: "This is what Google reads to decide what your page is about and which searches to show it for.",
  },
  totalIssues: {
    title: "Total issues",
    what: "Every check on your homepage that didn't pass, critical problems and warnings together.",
    why: "It shows how much there is to fix. Start with the critical ones; they hurt the most.",
  },
  critical: {
    title: "Critical",
    what: "Problems that can stop Google, AI or visitors from finding or using your page, like a missing title, blocked indexing or no HTTPS.",
    why: "These cost you rankings and customers right now. Fix them first.",
  },
  warnings: {
    title: "Warnings",
    what: "Things that work but could be better, like a long title, missing alt text or a slow image.",
    why: "Each one is small, but together they hold your page back from ranking higher.",
  },
  passed: {
    title: "Passed",
    what: "Checks your homepage already gets right.",
    why: "Keep these in place when you change your site, so you don't lose what's already working.",
  },
  security: {
    title: "Security",
    what: "Whether your server sends the security settings browsers expect (security headers), plus HTTPS and safe links.",
    why: "Missing settings leave visitors open to attacks and reduce trust. Most are a one-time server change.",
  },
};
