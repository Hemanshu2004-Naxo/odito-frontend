import { describe, it, expect } from "vitest"
import "@testing-library/jest-dom/vitest"
import { render, screen } from "@testing-library/react"
import RulesUpdatedNote from "./RulesUpdatedNote"

const notice = { version: "2026-12-10.1", date: "2026-12-10", summary: "Author checks look at the visible page.", pagesNeedingRecrawl: 0, pagesTotal: 12 }

describe("RulesUpdatedNote", () => {
  it("renders nothing without a notice", () => {
    const { container } = render(<RulesUpdatedNote notice={null} />)
    expect(container).toBeEmptyDOMElement()
  })

  it("shows the date and summary", () => {
    render(<RulesUpdatedNote notice={notice} />)
    const note = screen.getByRole("note", { name: "Audit rules updated" })
    expect(note).toHaveTextContent("Audit rules updated Dec 10, 2026.")
    expect(note).toHaveTextContent("Author checks look at the visible page.")
    expect(note).not.toHaveTextContent("crawled before")
  })

  it("says how many pages still use the old checks", () => {
    render(<RulesUpdatedNote notice={{ ...notice, pagesNeedingRecrawl: 5 }} />)
    expect(screen.getByRole("note")).toHaveTextContent("5 of 12 pages were crawled before this change")
  })

  it("lists every recent update when there are several", () => {
    const changes = [
      { version: "2026-12-10.2", date: "2026-12-10", summary: "Structured data is read correctly." },
      { version: "2026-12-10.1", date: "2026-12-10", summary: "Author checks look at the visible page." },
    ]
    render(<RulesUpdatedNote notice={{ ...notice, changes, pagesNeedingRecrawl: 3 }} />)
    const items = screen.getAllByRole("listitem")
    expect(items.map((li) => li.textContent)).toEqual(["Structured data is read correctly.", "Author checks look at the visible page."])
    expect(screen.getByRole("note")).toHaveTextContent("3 of 12 pages were crawled before these changes")
  })
})
