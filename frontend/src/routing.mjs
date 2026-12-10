export const NAVIGATION_EVENT = "gst:navigation";
const decodePath = (path) => {
  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
};
export function routeFromLocation(location) {
  const path = location.hash?.startsWith("#/")
    ? location.hash.slice(1).split("?")[0]
    : location.pathname;
  return decodePath(path || "/").replace(/^\/+|\/+$/g, "") || "home";
}
export function routeHref(route) {
  const path = String(route || "home").replace(/^\/+|\/+$/g, "");
  return !path || path === "home" ? "/" : "/" + encodeURI(path);
}
export function migrateLegacyRoute(browser) {
  if (!browser.location.hash?.startsWith("#/")) return false;
  const legacy = new URL(
    browser.location.hash.slice(1),
    browser.location.origin,
  );
  const search = new URLSearchParams(browser.location.search);
  for (const [key, value] of legacy.searchParams) search.set(key, value);
  const query = search.toString();
  browser.history.replaceState(
    browser.history.state,
    "",
    routeHref(routeFromLocation(browser.location)) + (query ? "?" + query : ""),
  );
  return true;
}
export function navigateRoute(browser, route, { replace = false } = {}) {
  const href = routeHref(route);
  if (
    browser.location.pathname +
      browser.location.search +
      browser.location.hash ===
    href
  )
    return;
  browser.history[replace ? "replaceState" : "pushState"](
    browser.history.state,
    "",
    href,
  );
  browser.dispatchEvent(new Event(NAVIGATION_EVENT));
}
