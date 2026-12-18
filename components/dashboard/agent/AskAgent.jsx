"use client"

import Link from "next/link"
import { ArrowRight, Sparkles } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { agentAskHref, issueAskText } from "@/lib/agent/agentView"

/**
 * "How to fix" -> the AI Agent. Every How-to-fix button and box in the app links to /app/agent?ask=<message>: a new chat
 * that is sent at once with the issue's details (what it is, priority, pages, what the audit says, the recommended fix),
 * so the agent explains that issue and gives its fix. Nothing changes on the site: the message says the owner makes
 * the change.
 *
 * `issue` is the shape issueAskText() takes: { source, title, id, severity, area, pages, pageCount, description, recommendation }.
 */
export const askAgentHref = (issue) => agentAskHref(issueAskText(issue))

/** A button (link) that opens the agent on one issue. */
export function AskAgentButton({ issue, label = "How to fix", variant = "outline", size = "sm", className, testId }) {
  return (
    <Link
      href={askAgentHref(issue)}
      className={cn(buttonVariants({ variant, size }), "gap-1.5", className)}
      aria-label={`${label}: ask the AI Agent about ${issue?.title ?? "this issue"}`}
      data-testid={testId}
    >
      <Sparkles className="size-3.5" aria-hidden />
      {label}
    </Link>
  )
}

/**
 * A whole "How to fix" box that is clickable: its content, then an "Ask the AI Agent" line. Use only around content
 * without its own links or buttons (a link cannot hold another one).
 */
export function HowToFixLink({ issue, className, children, testId, cta = "Fix it with the AI Agent" }) {
  return (
    <Link
      href={askAgentHref(issue)}
      className={cn(
        "group flex flex-col gap-2 rounded-[14px] border border-line bg-card p-3.5 text-left text-foreground no-underline transition-[border-color,box-shadow] hover:border-indigo hover:shadow-stat-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40",
        className,
      )}
      aria-label={`How to fix ${issue?.title ?? "this issue"}: open the AI Agent`}
      data-testid={testId}
    >
      {children}
      <span className="mt-auto inline-flex items-center gap-1.5 pt-1 text-[13px] font-bold text-indigo group-hover:text-indigo-hover">
        <Sparkles className="size-3.5" aria-hidden />
        {cta}
        <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
      </span>
    </Link>
  )
}
