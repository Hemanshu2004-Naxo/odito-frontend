import { describe, expect, it } from "vitest"
import { passwordCovers, wordPressConnectionView as view } from "./connectionView"

const NONE = { connected: false, status: "not_connected" }
const PASSWORD = { connected: true, status: "connected", method: "application_password", applicationPassword: { saved: true, status: "connected", siteUrl: "https://www.example.com" } }
const plugin = (fixes = {}, over = {}) => ({ connected: true, pluginVersion: "2.0.0", siteUrl: "https://example.com", fixes: { available: true, allowed: true, needsUpdate: false, problem: null, ...fixes }, ...over })
const BLOCKED = { code: "SITE_BLOCKING_ODITO", title: "Your site is blocking Odito", message: "Nothing was changed.", steps: ["Open your firewall."] }

describe("wordPressConnectionView", () => {
  it("nothing connected, or nothing loaded yet", () => {
    for (const args of [[NONE, { connected: false }], [undefined, undefined]]) expect(view(...args)).toMatchObject({ state: "none", badge: { label: "Not connected" }, notice: null })
  })
  it("a working plugin needs no notice", () => {
    expect(view({ connected: true, status: "connected", method: "plugin", applicationPassword: { saved: false } }, plugin())).toMatchObject({ state: "connected", badge: { label: "Connected" }, notice: null })
  })
  it("an old plugin: update, with the version it has and the download", () => {
    const v = view(NONE, plugin({ allowed: false, needsUpdate: true }, { pluginVersion: "1.4.0" }))
    expect(v).toMatchObject({ state: "update", notice: { action: "download" } })
    expect(v.notice.message).toContain("1.4.0")
  })
  it("a current plugin without permission: the steps in WordPress", () => {
    const v = view(NONE, plugin({ allowed: false }))
    expect(v).toMatchObject({ state: "permission", badge: { label: "Permission needed" } })
    expect(v.notice.steps.join(" ")).toContain("Allow Odito to apply fixes")
    expect(v.notice.message).toContain("you approve here first")
  })
  it.each([
    [BLOCKED, "Blocked by your site", "critical"],
    [{ code: "SITE_CLOCK_WRONG", title: "Your site's clock is wrong", message: "10 minutes behind.", steps: [] }, "Site clock is wrong", "critical"],
    [{ code: "RECONNECT_REQUIRED", title: "WordPress needs to allow Odito again", message: "x", steps: [] }, "Permission needed", "warning"],
    [{ code: "SOMETHING_NEW", title: "T", message: "x" }, "Connection problem", "critical"],
  ])("a site problem keeps the server's title and steps: %o", (problem, label, tone) => {
    const v = view(NONE, plugin({ problem }))
    expect(v).toMatchObject({ state: "problem", badge: { label }, notice: { tone, title: problem.title, steps: problem.steps || [] } })
  })
  it("says the password is used meanwhile only when it is for the same site and works", () => {
    const say = (status) => view(status, plugin({ problem: BLOCKED })).notice.message.includes("saved Application Password")
    expect(say(PASSWORD)).toBe(true)
    expect(say({ ...PASSWORD, applicationPassword: { saved: true, status: "verification_failed", siteUrl: "https://example.com" } })).toBe(false)
    expect(say({ ...PASSWORD, applicationPassword: { saved: true, status: "connected", siteUrl: "https://other.com" } })).toBe(false)
    expect(say(NONE)).toBe(false)
    expect(passwordCovers({ applicationPassword: { saved: true, status: "connected" } }, plugin())).toBe(false)
  })
  it("switched off by Odito: no steps the user cannot do anything with", () => {
    expect(view(NONE, plugin({ available: false, allowed: false }))).toMatchObject({ state: "paused", notice: { tone: "info", steps: [], action: null } })
  })
  it("password only: works, but offers the plugin; a refused password offers it too", () => {
    expect(view(PASSWORD, { connected: false })).toMatchObject({ state: "legacy", badge: { label: "Connected" }, notice: { tone: "info", action: "pair" } })
    expect(view({ ...PASSWORD, connected: false, status: "verification_failed", lastError: "Wrong password." }, { connected: false })).toMatchObject({ state: "legacy_failed", notice: { tone: "critical", action: "pair", message: expect.stringContaining("Wrong password.") } })
  })
})
