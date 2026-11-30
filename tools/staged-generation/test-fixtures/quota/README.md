Redacted fixtures from local quota-experiment records (2026-11-23). ASCII, no ids.
claude-c1-usage-report.json   /usage usage_report object (weekly_all, weekly_scoped:Fable)
claude-c1-stream-json.json    {version, stdout}: stream-json lines as the CLI prints them
claude-c4-rate-limit-event.json  rate_limit_event info (seven_day utilization)
claude-c7b-429-events.json    assistant + result events of a 429 "Usage limit reached"
claude-i1-statusline.json     status-line payload with rate_limits.seven_day
agy-a1-usage.json             agy -p /usage --output-format json stdout
agy-a7-usage-per-run.json     per-run usage tokens (work[].usage)
agy-a8-status-error.json      {exit, out} status ERROR (bad model)
agy-i2-statusline.json        status-line payload; has fake email (must never be copied)
zai-z1-body.json              quota/limit body (limits[], level lite)
zai-z3a-error-events.json     5 hour limit error, code 1308, reset time in text
zai-z3b-error-events.json     weekly/monthly limit error, code 1310
opencode-o1c-retry-events.json  step_start + retry only (silent retry)
opencode-o1e-usage-limit-error.json  provider.quota "usage limit has been reached", retryAfterMs
opencode-o1f-go-limit-error.json  provider.go-limit, "5 hour"
opencode-o1g-free-limit-error.json  provider.free-limit
opencode-o2a-retry-scheduled.json  session.retry.scheduled events (attempt, at, error)
openrouter-p2-key-body.json   GET /api/v1/key body (data picked fields)
openrouter-p2-step-finish.json  {out}: opencode run step_finish line (part.tokens)
openrouter-p2-limit-429.json  {status, body} upstream rpm 429
