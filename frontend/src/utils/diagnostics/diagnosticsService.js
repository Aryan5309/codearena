import apiClient from '../../services/api';
import { MAX_SOURCE_CHARS } from './diagnosticTypes';

const DIAGNOSTICS_TIMEOUT_MS = 4500;

/**
 * Fetches non-secret backend diagnostics capabilities (specifically whether JDK `javac`
 * is available in this runtime; JRE-only containers safely return `false`).
 */
export async function fetchDiagnosticsCapabilities({ signal } = {}) {
  try {
    const response = await apiClient.get('/api/diagnostics/capabilities', {
      signal,
      timeout: DIAGNOSTICS_TIMEOUT_MS,
    });
    const data = response?.data;
    if (!data || typeof data !== 'object') {
      return {
        javaCompilerAvailable: false,
        javaCompilerEngine: 'JAVAC_UNAVAILABLE',
        javaCompilerVersion: null,
        maxSourceChars: MAX_SOURCE_CHARS,
        notice: 'JDK compiler diagnostics unavailable; client-side syntax checks remain active.',
      };
    }
    return {
      javaCompilerAvailable: Boolean(data.javaCompilerAvailable),
      javaCompilerEngine: data.javaCompilerEngine || 'JAVAC_UNAVAILABLE',
      javaCompilerVersion: data.javaCompilerVersion || null,
      maxSourceChars: Number(data.maxSourceChars) || MAX_SOURCE_CHARS,
      notice: typeof data.notice === 'string' ? data.notice : null,
    };
  } catch (error) {
    if (error?.name === 'CanceledError' || error?.code === 'ERR_CANCELED') {
      throw error;
    }
    return {
      javaCompilerAvailable: false,
      javaCompilerEngine: 'JAVAC_UNAVAILABLE',
      javaCompilerVersion: null,
      maxSourceChars: MAX_SOURCE_CHARS,
      notice: 'Could not reach compiler diagnostics service; client-side syntax checks remain active.',
    };
  }
}

/**
 * Sends Java source for in-process `javac` parse + analyze diagnostics (zero code execution).
 * Always fails soft so offline or JRE-only environments keep client-side @lezer/java checks active.
 */
export async function requestJavaCompilerDiagnostics(
  { sourceCode, fileName = 'Main.java', requiredClass = null },
  { signal } = {},
) {
  const response = await apiClient.post(
    '/api/diagnostics/java',
    {
      sourceCode: String(sourceCode ?? ''),
      fileName: fileName || 'Main.java',
      requiredClass: requiredClass || null,
    },
    {
      signal,
      timeout: DIAGNOSTICS_TIMEOUT_MS,
    },
  );
  return response?.data || { available: false, engine: 'JAVAC_UNAVAILABLE', diagnostics: [] };
}
