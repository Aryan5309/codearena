/**
 * Centralized, unbypassable Run / Submit validation gate.
 * Pure JS so both React workspaces and unit tests verify the exact same contract.
 *
 * Rules:
 * - Warnings and info items do NOT block Run or Submit.
 * - Any blocking error (`severity === 'error'`), pending diagnostic state, empty source,
 *   unsupported language, or unavailable backend execution capability disables Run.
 * - Submit is ALWAYS disabled whenever Run is disabled due to validation, pending checks,
 *   language support, or execution restrictions (plus when `submitSupported === false`).
 */

import { isSupportedDiagnosticLanguage, summarizeDiagnostics } from './diagnosticTypes.js';

export function computeExecutionGateState({
  language,
  sourceCode = '',
  isPractical = false,
  diagnostics = [],
  diagnosticsStatus = 'idle', // 'idle' | 'pending' | 'ready' | 'unavailable' | 'error'
  capabilities = {},
  isSql = false,
  isExecuting = false,
  hasActiveJob = false,
  authLoading = false,
}) {
  const { errorCount, warningCount, infoCount } = summarizeDiagnostics(diagnostics);
  const languageSupported = isSupportedDiagnosticLanguage(language);
  const hasCode = String(sourceCode ?? '').trim().length > 0;
  const diagnosticsPending = diagnosticsStatus === 'pending';

  const runCapabilityAvailable = isPractical
    ? false
    : isSql
      ? Boolean(capabilities?.sqlExecutionEnabled)
      : Boolean(capabilities?.runSupported);

  const submitCapabilityAvailable = isPractical
    ? false
    : isSql
      ? Boolean(capabilities?.sqlExecutionEnabled)
      : Boolean(capabilities?.submitSupported);

  // Validation-level block (applies strictly to both Run and Submit)
  let validationBlockReason = null;
  if (isPractical) {
    validationBlockReason = 'Practical HTML/CSS exercises use live preview and self-review checklist rather than code judge execution.';
  } else if (!languageSupported) {
    validationBlockReason = `Language "${language || 'unknown'}" is not supported for execution.`;
  } else if (!hasCode) {
    validationBlockReason = 'Write code in the editor before running or submitting.';
  } else if (diagnosticsPending) {
    validationBlockReason = 'Waiting for real-time code diagnostics to finish...';
  } else if (errorCount > 0) {
    validationBlockReason = `Fix ${errorCount} blocking ${errorCount === 1 ? 'error' : 'errors'} before running or submitting.`;
  }

  let runBlockReason = validationBlockReason;
  if (!runBlockReason && !runCapabilityAvailable) {
    runBlockReason = isSql
      ? 'SQL execution sandbox is currently disabled in this environment.'
      : (capabilities?.unavailableReason || 'Remote code execution is currently disabled in this environment.');
  } else if (!runBlockReason && authLoading) {
    runBlockReason = 'Verifying session...';
  } else if (!runBlockReason && (isExecuting || hasActiveJob)) {
    runBlockReason = 'Code execution is already in progress.';
  }

  let submitBlockReason = validationBlockReason;
  if (!submitBlockReason && !runCapabilityAvailable) {
    submitBlockReason = isSql
      ? 'SQL execution sandbox is currently disabled in this environment.'
      : (capabilities?.unavailableReason || 'Remote code execution is currently disabled in this environment.');
  } else if (!submitBlockReason && !submitCapabilityAvailable) {
    submitBlockReason = isSql
      ? 'SQL execution sandbox is currently disabled in this environment.'
      : (capabilities?.unavailableReason || 'Graded submissions are currently disabled in this environment.');
  } else if (!submitBlockReason && authLoading) {
    submitBlockReason = 'Verifying session...';
  } else if (!submitBlockReason && (isExecuting || hasActiveJob)) {
    submitBlockReason = 'Code execution is already in progress.';
  }

  const canRun = runBlockReason === null;
  const canSubmit = submitBlockReason === null;

  return {
    canRun,
    canSubmit,
    runBlockReason,
    submitBlockReason,
    validationBlocked: validationBlockReason !== null,
    executionUnavailable: !isPractical && !runCapabilityAvailable,
    diagnosticsPending,
    languageSupported,
    hasCode,
    errorCount,
    warningCount,
    infoCount,
  };
}
