import { useEffect, useRef, useState } from "react";
import { Analytics } from "@vercel/analytics/react";
import { filterAnalyticsEvent } from "./analyticsPrivacy.js";

export function SiteAnalytics({ route }) {
  const allowed = useRef(false);
  const [started, setStarted] = useState(false);
  const beforeSend = useRef(event => filterAnalyticsEvent(event, allowed.current, window.location.origin));

  useEffect(() => {
    const update = choice => {
      allowed.current = choice === "accepted";
      if (allowed.current && window.location.origin === "https://www.rmnailsalon.com") setStarted(true);
    };
    try { update(window.localStorage.getItem("rm-cookie-consent")); } catch { /* Wait for a choice during this visit. */ }
    const onChoice = event => update(event.detail);
    window.addEventListener("rm-consent-changed", onChoice);
    return () => window.removeEventListener("rm-consent-changed", onChoice);
  }, []);

  // Keep beforeSend active after withdrawal: the downloaded SDK remains in the
  // page, so unmounting its component alone would not stop subsequent events.
  return started ? <Analytics mode="production" route={route} path={route} beforeSend={beforeSend.current} /> : null;
}
