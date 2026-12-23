import { seoPages } from "./seoData.js";

const origin = "https://www.rmnailsalon.com";
const knownPaths = new Set(seoPages.map(page => page.path));

export function filterAnalyticsEvent(event, allowed, pageOrigin) {
  if (!allowed || pageOrigin !== origin) return null;
  try {
    const url = new URL(event.url);
    if (url.origin !== origin) return null;
    // Only record public site routes. Discard query strings, fragments, and
    // unknown paths so contact details cannot accidentally enter page reports.
    const pathname = knownPaths.has(url.pathname) ? url.pathname : "/404";
    return { ...event, url: origin + pathname };
  } catch { return null; }
}
