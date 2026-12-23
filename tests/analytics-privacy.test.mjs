import assert from "node:assert/strict";
import { test } from "node:test";
import { filterAnalyticsEvent } from "../src/analyticsPrivacy.js";

const origin = "https://www.rmnailsalon.com";
test("visitor analytics requires consent and the canonical production site", () => {
  const event = { type: "pageview", url: origin + "/services" };
  assert.equal(filterAnalyticsEvent(event, false, origin), null);
  assert.equal(filterAnalyticsEvent(event, true, "http://127.0.0.1:5391"), null);
  assert.equal(filterAnalyticsEvent({ ...event, url: "https://other.example/services" }, true, origin), null);
  assert.equal(filterAnalyticsEvent({ ...event, url: "invalid" }, true, origin), null);
  assert.deepEqual(filterAnalyticsEvent(event, true, origin), event);
});
test("visitor analytics removes query strings, fragments and unknown paths", () => {
  assert.deepEqual(filterAnalyticsEvent({ type: "pageview", url: origin + "/services?email=private@example.com#phone" }, true, origin), { type: "pageview", url: origin + "/services" });
  assert.deepEqual(filterAnalyticsEvent({ type: "pageview", url: origin + "/private-personal-path" }, true, origin), { type: "pageview", url: origin + "/404" });
});
