const visitorKey = "jiwan-arcade:visitor";
const visitKey = "jiwan-arcade:visit";
const visitTimeout = 30 * 60 * 1000;
const maxVisitTime = 24 * 60 * 60 * 1000;
const uuidPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
let visitor;

export function communityUrl(path, service) {
  const isPreview = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
  return new URL(path, service && !isPreview ? new URL(service, location.href) : location.href);
}

export function visitorId() {
  if (visitor) return visitor;
  try {
    const saved = localStorage.getItem(visitorKey);
    if (saved && uuidPattern.test(saved)) {
      visitor = saved;
      return visitor;
    }
  } catch {
    // Keep the identifier in memory while browser storage is unavailable.
  }
  visitor = crypto.randomUUID();
  try {
    localStorage.setItem(visitorKey, visitor);
  } catch {}
  return visitor;
}

function readVisit() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(visitKey));
    if (saved && uuidPattern.test(saved.id) && Number.isFinite(saved.lastSeenAt)
      && Number.isInteger(saved.activeMs) && saved.activeMs >= 0) return saved;
  } catch {}
  return null;
}

export function startVisitTracking(service) {
  if (typeof crypto.randomUUID !== "function") return;
  const endpoint = communityUrl("/api/visit", service);
  const id = visitorId();
  let visit = readVisit();
  let visibleSince = null;

  function send(final) {
    if (visibleSince === null) return;
    const now = performance.now();
    visit.activeMs = Math.min(maxVisitTime, visit.activeMs + Math.round(now - visibleSince));
    visit.lastSeenAt = Date.now();
    visibleSince = now;
    try {
      sessionStorage.setItem(visitKey, JSON.stringify(visit));
    } catch {}

    const body = JSON.stringify({ sessionId: visit.id, visitorId: id, activeMs: visit.activeMs });
    if (final && navigator.sendBeacon?.(endpoint, body)) return;
    fetch(endpoint, { method: "POST", body, keepalive: true }).catch(() => {});
  }

  function resume() {
    if (document.visibilityState !== "visible" || visibleSince !== null) return;
    visit = readVisit() ?? visit;
    if (!visit || Date.now() - visit.lastSeenAt > visitTimeout || visit.activeMs >= maxVisitTime) {
      visit = { id: crypto.randomUUID(), activeMs: 0, lastSeenAt: Date.now() };
    }
    visibleSince = performance.now();
    send(false);
  }

  function pause() {
    send(true);
    visibleSince = null;
  }

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") resume();
    else pause();
  });
  window.addEventListener("pagehide", pause);
  window.addEventListener("pageshow", resume);
  window.setInterval(() => send(false), 15000);
  resume();
}
