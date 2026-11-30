// noEngine - the --no-engine override belongs to the operator (P-087). A writer- or verifier-facing command
// (bank-check, blind-solve, mw-lint) accepts --no-engine only when the operator set KIT_ALLOW_NO_ENGINE="<why>" in the
// environment; otherwise the caller prints FAIL engine with the export line and stops. bank-close.mjs --no-engine "<why>"
// is the operator's own command and is not gated here.
export const ENGINE_EXPORT = 'export COAUTHOR_ENGINE=<coauthor checkout>';
export function noEngineAllowed() { return String(process.env.KIT_ALLOW_NO_ENGINE || '').trim(); }
export function noEngineRefusal(tool) {
  return `FAIL engine: ${tool} --no-engine is the operator's override, not an agent's: KIT_ALLOW_NO_ENGINE is not set. Stop and report this line. Fix: ${ENGINE_EXPORT} and run again (the operator alone may set KIT_ALLOW_NO_ENGINE="<why>")`;
}
