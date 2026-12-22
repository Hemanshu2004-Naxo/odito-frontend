/**
 * What Settings -> Connected accounts shows for WordPress. The paired Odito plugin is the main connection; a saved
 * Application Password is the older one and only a fallback.
 *
 *   status  GET /wordpress/status          { connected, status, method, applicationPassword, lastError, ... }
 *   plugin  GET /wordpress/plugin/status   { connected, pluginVersion, fixes: { available, allowed, needsUpdate, confirmed, problem } }
 */
export const MIN_PLUGIN_VERSION = "2.0.0"

const PROBLEM_BADGE = {
  SITE_BLOCKING_ODITO: { label: "Blocked by your site", variant: "critical" },
  SITE_CLOCK_WRONG: { label: "Site clock is wrong", variant: "critical" },
  RECONNECT_REQUIRED: { label: "Permission needed", variant: "warning" },
  PLUGIN_NOT_ACTIVE: { label: "Plugin not active", variant: "critical" },
}

const host = (url) => {
  try { return new URL(url).hostname.toLowerCase().replace(/^www\./, "") } catch { return null }
}

/** Odito only falls back to the password when it belongs to the same site as the plugin. */
export function passwordCovers(status, plugin) {
  const saved = status?.applicationPassword
  if (!saved?.saved || saved.status !== "connected") return false
  return !!host(saved.siteUrl) && host(saved.siteUrl) === host(plugin?.siteUrl)
}

const FALLBACK = "Until then, Odito uses your saved Application Password where it can."

/**
 * @returns {{ state: string, badge: { label: string, variant: string },
 *   notice: null|{ tone: 'warning'|'critical'|'info', title: string, message: string, steps: string[], action: null|'download'|'pair' } }}
 */
export function wordPressConnectionView(status, plugin) {
  const notice = (tone, title, message, steps = [], action = null) => ({
    tone, title, steps, action,
    message: plugin?.connected && passwordCovers(status, plugin) ? `${message} ${FALLBACK}` : message,
  })

  if (plugin?.connected) {
    const fixes = plugin.fixes || {}
    if (fixes.available === false) {
      return { state: "paused", badge: { label: "Connected", variant: "success" }, notice: notice("info", "Fixes through the plugin are paused", "Odito has switched this off for now. Your issues and leads still work.") }
    }
    if (!fixes.allowed && fixes.needsUpdate) {
      return {
        state: "update", badge: { label: "Update needed", variant: "warning" },
        notice: notice("warning", "Update the Odito plugin to apply fixes",
          `${plugin.pluginVersion ? `This site has version ${plugin.pluginVersion}. ` : ""}Fixes need version ${MIN_PLUGIN_VERSION} or newer.`,
          ["Download the Odito plugin.", "In WordPress, open Plugins → Add New → Upload Plugin, choose the file and replace the current version.", "Open Settings → Odito and click \"Allow Odito to apply fixes\"."], "download"),
      }
    }
    if (!fixes.allowed) {
      return {
        state: "permission", badge: { label: "Permission needed", variant: "warning" },
        notice: notice("warning", "Allow Odito to apply fixes", "The plugin is connected. A WordPress administrator still has to allow fixes. Odito only makes changes you approve here first.",
          ["Sign in to WordPress as an administrator.", "Open Settings → Odito.", "Click \"Allow Odito to apply fixes\"."]),
      }
    }
    if (fixes.problem) {
      const p = fixes.problem
      return {
        state: "problem", badge: PROBLEM_BADGE[p.code] || { label: "Connection problem", variant: "critical" },
        notice: notice(p.code === "RECONNECT_REQUIRED" ? "warning" : "critical", p.title || "Odito could not use your site", p.message || "", Array.isArray(p.steps) ? p.steps : []),
      }
    }
    return { state: "connected", badge: { label: "Connected", variant: "success" }, notice: null }
  }

  const password = status?.applicationPassword?.saved || (!!status && status.method !== "plugin" && ["connected", "verification_failed"].includes(status.status))
  if (password && status.status === "connected") {
    return { state: "legacy", badge: { label: "Connected", variant: "success" }, notice: notice("info", "Switch to the Odito plugin", "This site is connected with an Application Password. The plugin is the simpler way to connect: no password, and your issues show up inside WordPress.", [], "pair") }
  }
  if (password) {
    return { state: "legacy_failed", badge: { label: "Connection failed", variant: "critical" }, notice: notice("critical", "WordPress did not accept the saved password", `${status.lastError ? `${status.lastError} ` : ""}Connect the Odito plugin instead. It needs no password.`, [], "pair") }
  }
  return { state: "none", badge: { label: "Not connected", variant: "outline" }, notice: null }
}
