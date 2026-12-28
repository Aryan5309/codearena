import apiClient from './api';
import { DEFAULT_EXECUTION_CAPABILITIES } from '../utils/editorConfig';

/**
 * Fetches public, non-secret backend execution availability:
 * GET /api/execution/capabilities
 *
 * Always fails closed (execution disabled) when unreachable so the UI never fakes
 * compilation, acceptance, or live execution.
 */
export async function fetchExecutionCapabilities({ signal } = {}) {
  try {
    const response = await apiClient.get('/api/execution/capabilities', {
      signal,
      timeout: 8000,
    });
    const data = response?.data;
    if (!data || typeof data !== 'object') {
      return DEFAULT_EXECUTION_CAPABILITIES;
    }
    return {
      codeExecutionEnabled: Boolean(data.codeExecutionEnabled),
      submissionQueueEnabled: Boolean(data.submissionQueueEnabled),
      sqlExecutionEnabled: Boolean(data.sqlExecutionEnabled),
      runSupported: Boolean(data.runSupported),
      submitSupported: Boolean(data.submitSupported),
      supportedLanguages: Array.isArray(data.supportedLanguages)
        ? data.supportedLanguages
        : DEFAULT_EXECUTION_CAPABILITIES.supportedLanguages,
      unavailableReason:
        typeof data.unavailableReason === 'string' && data.unavailableReason.trim()
          ? data.unavailableReason.trim()
          : null,
    };
  } catch (error) {
    if (error?.name === 'CanceledError' || error?.code === 'ERR_CANCELED') {
      throw error;
    }
    return {
      ...DEFAULT_EXECUTION_CAPABILITIES,
      unavailableReason:
        'Could not verify live execution availability right now. Execution buttons stay safely disabled.',
    };
  }
}
