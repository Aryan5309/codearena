/**
 * Pure helper controlling stale-response rejection for debounced diagnostics.
 * Kept DOM/React-free so both `useCodeDiagnostics` and `node --test` share it directly.
 */
export function shouldApplyDiagnosticResult(activeVersion, responseVersion, aborted = false) {
  return !aborted && activeVersion === responseVersion;
}
