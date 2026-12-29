import { useEffect, useMemo, useRef, useState } from 'react';
import {
  DIAGNOSTICS_DEBOUNCE_MS,
  ENGINE_METADATA,
  computeLineStarts,
  makeDiagnostic,
  normalizeLanguageId,
  sortAndCapDiagnostics,
  summarizeDiagnostics,
} from '../utils/diagnostics/diagnosticTypes';
import { analyzeCodeSyntax } from '../utils/diagnostics/syntaxCheckers';
import {
  fetchDiagnosticsCapabilities,
  requestJavaCompilerDiagnostics,
} from '../utils/diagnostics/diagnosticsService';
import { hashTemplate } from '../utils/editorConfig';
import { shouldApplyDiagnosticResult } from '../utils/diagnostics/staleGuard';

const MAX_CACHE_ENTRIES = 60;
const resultCache = new Map();

function getCacheKey(language, fileName, requiredClass, schemaHash, sourceCode) {
  return `${language}:${fileName || ''}:${requiredClass || ''}:${schemaHash}:${hashTemplate(sourceCode)}:${sourceCode.length}`;
}

function storeCache(key, value) {
  if (resultCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = resultCache.keys().next().value;
    if (oldestKey !== undefined) resultCache.delete(oldestKey);
  }
  resultCache.set(key, value);
}

export { shouldApplyDiagnosticResult };

/**
 * Real-time debounced diagnostics hook with monotonic request versioning, AbortController
 * cancellation, safe caching, and layered Java 21 `javac` semantic enrichment.
 *
 * Uses derived `completedKey !== activeKey` pending state to avoid cascading renders
 * (`react(set-state-in-effect)` safe).
 */
export function useCodeDiagnostics({
  language,
  sourceCode = '',
  fileName = null,
  requiredClass = null,
  schemaSummaryJson = null,
  enabled = true,
  debounceMs = DIAGNOSTICS_DEBOUNCE_MS,
}) {
  const normLang = normalizeLanguageId(language);
  const code = String(sourceCode ?? '');
  const schemaHash = schemaSummaryJson ? hashTemplate(typeof schemaSummaryJson === 'string' ? schemaSummaryJson : JSON.stringify(schemaSummaryJson)) : '';
  const activeKey = enabled ? getCacheKey(normLang, fileName, requiredClass, schemaHash, code) : 'disabled';

  const [javaCap, setJavaCap] = useState({
    checked: false,
    javaCompilerAvailable: false,
    javaCompilerEngine: 'JAVAC_UNAVAILABLE',
    javaCompilerVersion: null,
    notice: null,
  });

  const [analysisState, setAnalysisState] = useState({
    key: '',
    diagnostics: [],
    engine: '',
    engineLabel: '',
    scopeNote: '',
    semantic: false,
    truncated: false,
    notice: null,
  });

  const versionRef = useRef(0);
  const abortRef = useRef(null);
  const prevLangRef = useRef(normLang);

  // Discover JDK javac availability once per mount (JRE-only containers return false gracefully).
  useEffect(() => {
    if (!enabled || normLang !== 'java' || javaCap.checked) return undefined;
    const controller = new AbortController();
    fetchDiagnosticsCapabilities({ signal: controller.signal })
      .then((cap) => {
        if (!controller.signal.aborted) {
          setJavaCap({
            checked: true,
            javaCompilerAvailable: Boolean(cap.javaCompilerAvailable),
            javaCompilerEngine: cap.javaCompilerEngine,
            javaCompilerVersion: cap.javaCompilerVersion,
            notice: cap.notice,
          });
        }
      })
      .catch(() => {
        // Abort or network error; fail soft to @lezer/java
      });
    return () => controller.abort();
  }, [enabled, normLang, javaCap.checked]);

  const cachedResult = enabled ? resultCache.get(activeKey) : null;

  useEffect(() => {
    if (!enabled) return undefined;

    // Cancel any previous in-flight request whenever editor state changes
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }

    const cached = resultCache.get(activeKey);
    if (cached && !(normLang === 'java' && javaCap.javaCompilerAvailable && !cached.semantic)) {
      return undefined;
    }

    const version = versionRef.current + 1;
    versionRef.current = version;

    // Instant check on initial mount / language switch; debounced during typing.
    const isLangSwitch = prevLangRef.current !== normLang;
    prevLangRef.current = normLang;
    const delay = isLangSwitch || analysisState.key === '' ? 0 : debounceMs;

    const controller = new AbortController();
    abortRef.current = controller;

    const timer = window.setTimeout(async () => {
      try {
        // Layer 1: Always run safe local parser first (instant feedback for all 8 languages)
        const localResult = await analyzeCodeSyntax(normLang, code, {
          schemaSummaryJson,
        });
        if (!shouldApplyDiagnosticResult(versionRef.current, version, controller.signal.aborted)) {
          return;
        }

        const shouldRunJavac =
          normLang === 'java'
          && javaCap.javaCompilerAvailable
          && code.trim().length > 0
          && localResult.engine !== 'size-guard';

        if (!shouldRunJavac) {
          const finalState = {
            key: activeKey,
            diagnostics: localResult.diagnostics,
            engine: localResult.engine,
            engineLabel: localResult.engineLabel,
            scopeNote: localResult.scopeNote,
            semantic: localResult.semantic,
            truncated: localResult.truncated,
            notice:
              normLang === 'java' && javaCap.checked && !javaCap.javaCompilerAvailable
                ? javaCap.notice
                : null,
          };
          storeCache(activeKey, finalState);
          setAnalysisState(finalState);
          return;
        }

        // Layer 2 (Java only when JDK is available): publish local syntax check immediately
        // if syntax errors exist, and still run javac parse+analyze for exact compiler errors.
        if (localResult.diagnostics.length > 0) {
          setAnalysisState({
            key: activeKey,
            diagnostics: localResult.diagnostics,
            engine: localResult.engine,
            engineLabel: localResult.engineLabel,
            scopeNote: localResult.scopeNote,
            semantic: false,
            truncated: localResult.truncated,
            notice: 'Running JDK Java 21 compiler verification...',
          });
        }

        try {
          const javacRes = await requestJavaCompilerDiagnostics(
            {
              sourceCode: code,
              fileName: fileName || 'Main.java',
              requiredClass: requiredClass || null,
            },
            { signal: controller.signal },
          );
          if (!shouldApplyDiagnosticResult(versionRef.current, version, controller.signal.aborted)) {
            return;
          }

          if (javacRes?.available && Array.isArray(javacRes.diagnostics)) {
            const lineStarts = computeLineStarts(code);
            const normalized = javacRes.diagnostics.map((item) =>
              makeDiagnostic(code, lineStarts, {
                source: 'javac',
                language: 'java',
                engine: ENGINE_METADATA.javaJavac.id,
                severity: item.severity,
                errorType: item.errorType,
                line: item.line,
                column: item.column,
                endLine: item.endLine,
                endColumn: item.endColumn,
                code: item.code,
                message: item.message,
              }),
            );
            const { items, truncated } = sortAndCapDiagnostics(normalized);
            const javacState = {
              key: activeKey,
              diagnostics: items,
              engine: ENGINE_METADATA.javaJavac.id,
              engineLabel: ENGINE_METADATA.javaJavac.label,
              scopeNote: ENGINE_METADATA.javaJavac.scopeNote,
              semantic: true,
              truncated: Boolean(truncated || javacRes.truncated),
              notice: javacRes.notice || null,
            };
            storeCache(activeKey, javacState);
            setAnalysisState(javacState);
            return;
          }

          // Backend compiler busy/unavailable/timeout — degrade safely to local @lezer/java
          const fallbackState = {
            key: activeKey,
            diagnostics: localResult.diagnostics,
            engine: localResult.engine,
            engineLabel: localResult.engineLabel,
            scopeNote: localResult.scopeNote,
            semantic: false,
            truncated: localResult.truncated,
            notice: javacRes?.notice || 'JDK compiler unavailable; showing syntax parser diagnostics.',
          };
          setAnalysisState(fallbackState);
        } catch (err) {
          if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED' || controller.signal.aborted) {
            return;
          }
          if (!shouldApplyDiagnosticResult(versionRef.current, version, false)) {
            return;
          }
          setAnalysisState({
            key: activeKey,
            diagnostics: localResult.diagnostics,
            engine: localResult.engine,
            engineLabel: localResult.engineLabel,
            scopeNote: localResult.scopeNote,
            semantic: false,
            truncated: localResult.truncated,
            notice: 'Compiler service unreachable; showing client-side syntax parser diagnostics.',
          });
        }
      } catch {
        if (!shouldApplyDiagnosticResult(versionRef.current, version, controller.signal.aborted)) {
          return;
        }
        setAnalysisState({
          key: activeKey,
          diagnostics: [],
          engine: 'error',
          engineLabel: 'Diagnostics Unavailable',
          scopeNote: 'Syntax analyzer failed to load for this language.',
          semantic: false,
          truncated: false,
          notice: 'Diagnostics could not complete; please check your browser connection.',
        });
      }
    }, delay);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [
    activeKey,
    analysisState.key,
    code,
    debounceMs,
    enabled,
    fileName,
    javaCap.checked,
    javaCap.javaCompilerAvailable,
    javaCap.notice,
    normLang,
    requiredClass,
    schemaSummaryJson,
  ]);

  const effective = useMemo(() => {
    if (!enabled) {
      return {
        status: 'idle',
        diagnostics: [],
        errorCount: 0,
        warningCount: 0,
        infoCount: 0,
        engine: '',
        engineLabel: '',
        scopeNote: '',
        semantic: false,
        truncated: false,
        notice: null,
      };
    }
    const source =
      analysisState.key === activeKey
        ? analysisState
        : cachedResult && !(normLang === 'java' && javaCap.javaCompilerAvailable && !cachedResult.semantic)
          ? cachedResult
          : null;

    if (!source) {
      const meta = ENGINE_METADATA[normLang];
      return {
        status: 'pending',
        diagnostics: analysisState.diagnostics,
        ...summarizeDiagnostics(analysisState.diagnostics),
        engine: meta?.id || '',
        engineLabel: meta?.label || '',
        scopeNote: meta?.scopeNote || '',
        semantic: false,
        truncated: false,
        notice: null,
      };
    }

    return {
      status: 'ready',
      diagnostics: source.diagnostics,
      ...summarizeDiagnostics(source.diagnostics),
      engine: source.engine,
      engineLabel: source.engineLabel,
      scopeNote: source.scopeNote,
      semantic: source.semantic,
      truncated: source.truncated,
      notice: source.notice,
    };
  }, [
    activeKey,
    analysisState,
    cachedResult,
    enabled,
    javaCap.javaCompilerAvailable,
    normLang,
  ]);

  return effective;
}
