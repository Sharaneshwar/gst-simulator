import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  routeFromLocation,
  routeHref,
  migrateLegacyRoute,
  navigateRoute,
  NAVIGATION_EVENT,
} from "../src/routing.mjs";
function browserAt(url) {
  const browser = {
    location: new URL(url),
    events: [],
    dispatchEvent(event) {
      this.events.push(event.type);
    },
  };
  const entries = [url];
  let index = 0;
  browser.history = {
    state: { session: "preserved" },
    pushState(state, unused, href) {
      entries.splice(++index);
      browser.location = new URL(href, browser.location);
      entries.push(browser.location.href);
      this.state = state;
    },
    replaceState(state, unused, href) {
      browser.location = new URL(href, browser.location);
      entries[index] = browser.location.href;
      this.state = state;
    },
    back() {
      browser.location = new URL(entries[--index]);
      browser.dispatchEvent(new Event("popstate"));
    },
    get length() {
      return entries.length;
    },
  };
  return browser;
}
test("clean deep links resolve without hashes and malformed URLs cannot crash startup", () => {
  for (const [path, expected] of [
    ["/", "home"],
    ["/returns", "returns"],
    ["/gstr1/B2B/", "gstr1/B2B"],
    ["/gstr3b/table/4", "gstr3b/table/4"],
    ["/bad%zz", "bad%zz"],
  ])
    assert.equal(
      routeFromLocation(new URL("https://gst.scalive.co.in" + path)),
      expected,
    );
  assert.equal(routeHref("home"), "/");
  assert.equal(routeHref("gstr3b/table/4"), "/gstr3b/table/4");
});
test("old invitation and nested hash links migrate without dropping query parameters or adding history entries", () => {
  const browser = browserAt(
    "https://gst.scalive.co.in/?from=invite#/gstr3b/table/4?view=summary",
  );
  assert.equal(routeFromLocation(browser.location), "gstr3b/table/4");
  assert.equal(migrateLegacyRoute(browser), true);
  assert.equal(
    browser.location.href,
    "https://gst.scalive.co.in/gstr3b/table/4?from=invite&view=summary",
  );
  assert.equal(browser.history.length, 1);
  assert.deepEqual(browser.history.state, { session: "preserved" });
  assert.equal(migrateLegacyRoute(browser), false);
});
test("in-app navigation, browser back and login replacement retain correct clean routes", () => {
  const browser = browserAt("https://gst.scalive.co.in/");
  navigateRoute(browser, "returns");
  navigateRoute(browser, "gstr1/B2B");
  browser.history.back();
  assert.equal(routeFromLocation(browser.location), "returns");
  assert.deepEqual(browser.events, [
    NAVIGATION_EVENT,
    NAVIGATION_EVENT,
    "popstate",
  ]);
  navigateRoute(browser, "login", { replace: true });
  assert.equal(browser.location.pathname, "/login");
  assert.equal(browser.location.hash, "");
  const count = browser.events.length;
  navigateRoute(browser, "login");
  assert.equal(
    browser.events.length,
    count,
    "same route must not add a redundant history entry",
  );
});
test("SPA fallback includes deep links while leaving API, assets and access entry to their handlers", () => {
  const config = JSON.parse(
    fs.readFileSync(new URL("../vercel.json", import.meta.url)),
  );
  const fallback = config.rewrites.find(
    (rule) => rule.destination === "/index.html",
  );
  const pattern = new RegExp("^" + fallback.source + "$");
  for (const path of [
    "/",
    "/login",
    "/returns",
    "/gstr1/B2B",
    "/gstr3b/table/4",
  ])
    assert.ok(pattern.test(path), path);
  for (const path of [
    "/api",
    "/api/network",
    "/assets/index.js",
    "/godmode",
    "/godmode/",
  ])
    assert.equal(pattern.test(path), false, path);
});
