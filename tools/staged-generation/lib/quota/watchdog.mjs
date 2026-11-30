// watchdog - OpenCode silent-retry watchdog, pure (docs/sprints/wip/a3-quota-design-2026-11-23.md sec 8).
// Fires once when the last event is a retry (run json `retry`, server `session.retry.scheduled`) and nothing has
// arrived for silenceMs. Any later event clears the retry; the silence clock starts at the last event.
export const isRetryEvent = (e) => !!e && typeof e === 'object' && (e.type === 'retry' || e.type === 'session.retry.scheduled');

export function createWatchdog({ silenceMs = 3 * 60000 } = {}) {
  let lastAt = null, lastRetry = null, fired = false;
  return {
    feed(event, now = Date.now()) {
      lastAt = now;
      lastRetry = isRetryEvent(event) ? event : null;
    },
    tick(now = Date.now()) {
      if (fired || !lastRetry || lastAt == null || now - lastAt < silenceMs) return null;
      fired = true;
      return { fire: true, reason: `no output for ${Math.round((now - lastAt) / 60000)} min after a retry`, lastRetry };
    },
    get fired() { return fired; },
  };
}
