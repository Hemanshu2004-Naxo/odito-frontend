import React from "react"
import { describe, it, expect, vi } from "vitest"
import "@testing-library/jest-dom/vitest"
import { render, screen, fireEvent } from "@testing-library/react"

vi.mock("next/link", () => ({ default: ({ href, children, ...p }) => <a href={href} {...p}>{children}</a> }))

import { StatBox, StatGrid } from "./stat-box"

describe("StatBox", () => {
  it("static box: label, value, unit, delta and sub, no link or button", () => {
    render(<StatBox label="Organic traffic" value="354" unit="/mo" delta="↓ 55.8% vs Sep" sub="Estimated" />)
    expect(screen.getByText("Organic traffic")).toBeInTheDocument()
    expect(screen.getByText("354")).toBeInTheDocument()
    expect(screen.getByText("/mo")).toBeInTheDocument()
    expect(screen.getByText("↓ 55.8% vs Sep")).toBeInTheDocument()
    expect(screen.getByText("Estimated")).toBeInTheDocument()
    expect(screen.queryByRole("link")).toBeNull()
    expect(screen.queryByRole("button")).toBeNull()
  })

  it("href makes it a link with the → cue", () => {
    render(<StatBox label="Backlinks" value="2.1K" href="/app/backlinks/overview" />)
    expect(screen.getByRole("link", { name: /Backlinks/ })).toHaveAttribute("href", "/app/backlinks/overview")
    expect(screen.getByText("→")).toBeInTheDocument()
  })

  it("onClick makes it a toggle button that reports pressed", () => {
    const onClick = vi.fn()
    render(<StatBox label="Improved" value="4" onClick={onClick} pressed />)
    const btn = screen.getByRole("button", { name: /Improved/ })
    expect(btn).toHaveAttribute("aria-pressed", "true")
    fireEvent.click(btn)
    expect(onClick).toHaveBeenCalledOnce()
  })

  it("StatGrid is a labelled group", () => {
    render(<StatGrid label="Key highlights"><StatBox label="A" value="1" /></StatGrid>)
    expect(screen.getByRole("group", { name: "Key highlights" })).toBeInTheDocument()
  })
})
