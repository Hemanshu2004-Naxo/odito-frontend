"use client";

/**
 * Cloudflare Turnstile (CAPTCHA) for public forms: sign-up, forgot password, Quick Audit.
 * The backend checks the token (odito_backend/src/middleware/turnstile.js); this only gets one.
 *
 *   const turnstile = useTurnstile("register");
 *   ...{turnstile.widget}                      // place inside the form; invisible unless Cloudflare wants a click
 *   const token = await turnstile.getToken();  // before the request; null when no site key is set
 *   ...finally turnstile.reset();              // tokens are single-use
 *
 * NEXT_PUBLIC_TURNSTILE_SITE_KEY (frontend .env) turns it on. Without it nothing is shown and no token is sent,
 * which the backend accepts only outside production.
 */
import { useCallback, useEffect, useRef, useState } from "react";

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "";
const SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
const NOT_DONE = "Please complete the security check and try again.";

let scriptPromise = null;
function loadTurnstile() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  scriptPromise ||= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_SRC;
    script.async = true;
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error("Turnstile did not load")));
    script.onerror = () => {
      scriptPromise = null;
      reject(new Error("Turnstile did not load"));
    };
    document.head.appendChild(script);
  });
  return scriptPromise;
}

export function useTurnstile(action) {
  const containerRef = useRef(null);
  const widgetIdRef = useRef(null);
  const tokenRef = useRef(null);
  const waitersRef = useRef([]);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    if (!SITE_KEY) return undefined;
    let cancelled = false;
    const settle = (token) => {
      tokenRef.current = token;
      if (token) waitersRef.current.splice(0).forEach((resolve) => resolve(token));
    };
    loadTurnstile()
      .then((turnstile) => {
        if (cancelled || !containerRef.current) return;
        widgetIdRef.current = turnstile.render(containerRef.current, {
          sitekey: SITE_KEY,
          action,
          appearance: "interaction-only",
          callback: settle,
          "expired-callback": () => settle(null),
          "error-callback": () => settle(null),
        });
      })
      .catch(() => {
        if (!cancelled) setLoadFailed(true);
      });
    return () => {
      cancelled = true;
      if (widgetIdRef.current != null) {
        try { window.turnstile?.remove(widgetIdRef.current); } catch { /* already gone */ }
        widgetIdRef.current = null;
      }
      tokenRef.current = null;
    };
  }, [action]);

  /** Resolves to a fresh token (waits for Cloudflare, up to timeoutMs), or null when Turnstile is not configured. */
  const getToken = useCallback((timeoutMs = 20000) => {
    if (!SITE_KEY) return Promise.resolve(null);
    if (tokenRef.current) return Promise.resolve(tokenRef.current);
    return new Promise((resolve, reject) => {
      const done = (token) => {
        clearTimeout(timer);
        resolve(token);
      };
      const timer = setTimeout(() => {
        waitersRef.current = waitersRef.current.filter((w) => w !== done);
        reject(new Error(NOT_DONE));
      }, timeoutMs);
      waitersRef.current.push(done);
    });
  }, []);

  /** Call after every request that used a token: Cloudflare accepts each token once. */
  const reset = useCallback(() => {
    tokenRef.current = null;
    if (widgetIdRef.current != null) {
      try { window.turnstile?.reset(widgetIdRef.current); } catch { /* widget removed */ }
    }
  }, []);

  const widget = SITE_KEY ? (
    <div className="flex flex-col items-center">
      <div ref={containerRef} />
      {loadFailed && (
        <p className="mt-2 text-xs text-red-400" role="alert">
          The security check could not load. Please disable any blocker for challenges.cloudflare.com and reload the page.
        </p>
      )}
    </div>
  ) : null;

  return { widget, getToken, reset };
}
