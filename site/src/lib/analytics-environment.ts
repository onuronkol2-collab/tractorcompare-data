// Never load production measurement IDs on preview hosts or authentication payloads.
// Loopback remains an inert, inspectable fixture for offline Playwright.
export type AnalyticsEnvironment = "production" | "local-fixture" | "off";
const AUTH_KEYS = new Set(["access_token", "refresh_token", "provider_token", "provider_refresh_token", "token_hash", "code", "error_code", "error_description"]);
export function analyticsEnvironment(href: string): AnalyticsEnvironment {
  let url: URL;
  try { url = new URL(href); } catch { return "off"; }
  if (url.username || url.password) return "off";
  // A shared field scenario carries explicitly disclosed physical inputs,
  // not tracking parameters. Keep the entire marked landing page unmeasured.
  // A physical-input fragment is private even if a link lands on a wrong route.
  if (url.hash.startsWith("#field-scenario-v1=")) return "off";
  if (/^\/(?:(?:tr|zh|hi|pt-br|fr|de|ru|ja|es)\/)?guides\/farm-cost-calculator\/?$/.test(url.pathname) &&
      [...url.searchParams.keys()].some(key=>key.toLowerCase()==="field-share")) return "off";
  // The forum handles standalone OAuth errors and password-recovery markers
  // even without a token. Never measure those authentication landings either.
  // Keep ordinary non-forum query parameters and public reply anchors intact.
  const forumRoute = /^\/(?:(?:tr|zh|hi|pt-br|fr|de|ru|ja|es)\/)?forum(?:\/|$)/.test(url.pathname);
  for (const params of [url.searchParams, new URLSearchParams(url.hash.slice(1))]) {
    for (const [rawKey, value] of params) {
      const key = rawKey.toLowerCase();
      if (AUTH_KEYS.has(key)) return "off";
      if (forumRoute && (key === "error" || (key === "type" && value.toLowerCase() === "recovery"))) return "off";
    }
  }
  if (url.origin === "https://tractorvs.com") return "production";
  if ((url.protocol === "http:" || url.protocol === "https:") &&
      (url.hostname === "localhost" || url.hostname === "127.0.0.1" || url.hostname === "[::1]")) return "local-fixture";
  return "off";
}
// Do not treat a Google account sign-in round trip as a new acquisition source.
// Do not suppress Google Search, AI referrals, or unrelated GitHub links.
export function isGoogleAccountReferral(referrer: string): boolean {
  try {
    const url = new URL(referrer);
    return !url.username && !url.password && url.origin === "https://accounts.google.com";
  } catch { return false; }
}

// The finder keeps public search text in its URL for navigation continuity.
// Limit explicitly configured GA4 page-location/referrer values for the
// same-origin Explore route to the path. This does not configure vendor-side
// Enhanced Measurement, which must be audited independently.
export function exploreAnalyticsPath(href: string, origin: string): string | undefined {
  try {
    const url = new URL(href);
    if (!/^https?:$/.test(url.protocol) || url.username || url.password || url.origin !== origin ||
        !/^\/(?:(?:tr|zh|hi|pt-br|fr|de|ru|ja|es)\/)?explore\/?$/.test(url.pathname)) return undefined;
    return url.origin + url.pathname;
  } catch { return undefined; }
}
