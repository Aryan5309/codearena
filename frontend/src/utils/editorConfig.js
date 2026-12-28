/**
 * Centralized, problem-aware editor configuration, template resolver, validator,
 * and safe local draft/preference persistence for all 11 CodeArena subjects.
 *
 * Pure JS (zero React/DOM dependency) so it stays directly unit-testable under `node --test`.
 * NEVER infers templates from problem titles using fragile keyword matching.
 * Uses only explicit metadata (problemId/slug, problemType, subjectSlug, language, executionMode).
 */

export const STORAGE_KEYS = {
  draftPrefix: 'codearena:draft:v1:',
  prefs: 'codearena:editor-prefs:v1',
  walkthroughDismissed: 'codearena:walkthrough:v1:dismissed',
  checklistPrefix: 'codearena:checklist:v1:',
};

export const FONT_SIZE_PRESETS = [13, 14, 16, 18];

export const DEFAULT_EDITOR_PREFS = {
  fontSize: 14,
  wordWrap: false,
  lineNumbers: true,
  theme: 'light',
};

export const DEFAULT_EXECUTION_CAPABILITIES = {
  codeExecutionEnabled: false,
  submissionQueueEnabled: false,
  sqlExecutionEnabled: false,
  runSupported: false,
  submitSupported: false,
  supportedLanguages: [
    { key: 'java', label: 'Java 21', fileName: 'Main.java', extension: '.java', executionMode: 'STDIN_STDOUT' },
    { key: 'c', label: 'C', fileName: 'main.c', extension: '.c', executionMode: 'STDIN_STDOUT' },
    { key: 'cpp', label: 'C++', fileName: 'main.cpp', extension: '.cpp', executionMode: 'STDIN_STDOUT' },
    { key: 'python', label: 'Python 3', fileName: 'solution.py', extension: '.py', executionMode: 'STDIN_STDOUT' },
    { key: 'javascript', label: 'JavaScript (Node.js)', fileName: 'solution.js', extension: '.js', executionMode: 'STDIN_STDOUT' },
  ],
  unavailableReason:
    'Remote code execution is currently disabled in this environment. You can write code, explore starter templates, and save drafts locally.',
};

export const EXECUTABLE_LANGUAGE_IDS = ['java', 'python', 'cpp', 'c', 'javascript'];

export const LANGUAGE_CONFIGS = {
  c: {
    id: 'c',
    label: 'C',
    shortLabel: 'C',
    fileName: 'main.c',
    extension: '.c',
    cmMode: 'cpp',
    category: 'executable',
    executionMode: 'STDIN_STDOUT',
    entryPoint: 'main()',
    commentSyntax: '//',
    defaultStarterCode: `#include <stdio.h>

int main(void) {
    // Write your solution here reading from stdin and printing to stdout.

    return 0;
}
`,
    mobileQuickKeys: [
      { label: '{', insert: '{}' },
      { label: '}', insert: '}' },
      { label: '(', insert: '()' },
      { label: ';', insert: ';' },
      { label: '*', insert: '*' },
      { label: '&', insert: '&' },
      { label: 'Tab', insert: '    ' },
    ],
    starterExplanation: [
      '#include <stdio.h> brings in standard input/output functions such as scanf() and printf().',
      'int main(void) is the program entry point where execution always begins.',
      'Read inputs with scanf(...) matching the Input Format, write your logic, and print with printf(...).',
      'return 0; tells the evaluator your program finished normally.',
    ],
  },
  cpp: {
    id: 'cpp',
    label: 'C++',
    shortLabel: 'C++',
    fileName: 'main.cpp',
    extension: '.cpp',
    cmMode: 'cpp',
    category: 'executable',
    executionMode: 'STDIN_STDOUT',
    entryPoint: 'main()',
    commentSyntax: '//',
    defaultStarterCode: `#include <iostream>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);

    // Write your solution here using cin and cout.

    return 0;
}
`,
    mobileQuickKeys: [
      { label: '{', insert: '{}' },
      { label: '}', insert: '}' },
      { label: '(', insert: '()' },
      { label: ';', insert: ';' },
      { label: '<<', insert: ' << ' },
      { label: '>>', insert: ' >> ' },
      { label: 'Tab', insert: '    ' },
    ],
    starterExplanation: [
      '#include <iostream> provides cin (input) and cout (output). Add <vector>, <algorithm>, etc. as needed.',
      'using namespace std; lets you write cin/cout instead of std::cin/std::cout.',
      'ios::sync_with_stdio(false); cin.tie(nullptr); speeds up input/output for large test cases.',
      'int main() is where execution begins — read from cin, compute your answer, print to cout, and return 0.',
    ],
  },
  java: {
    id: 'java',
    label: 'Java 21',
    shortLabel: 'Java',
    fileName: 'Main.java',
    extension: '.java',
    cmMode: 'java',
    category: 'executable',
    executionMode: 'STDIN_STDOUT',
    entryPoint: 'Main.main(String[] args)',
    requiredClass: 'public class Main',
    commentSyntax: '//',
    defaultStarterCode: `import java.util.*;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);

        // Write your solution reading from System.in and printing to System.out.
    }
}
`,
    mobileQuickKeys: [
      { label: '{', insert: '{}' },
      { label: '}', insert: '}' },
      { label: '(', insert: '()' },
      { label: ';', insert: ';' },
      { label: '"', insert: '""' },
      { label: 'Tab', insert: '    ' },
    ],
    starterExplanation: [
      'import java.util.*; loads Scanner, ArrayList, HashMap, Arrays, and other core utility classes.',
      'public class Main must keep the exact name Main because the evaluator compiles and runs Main.java.',
      'public static void main(String[] args) is the entry point where the JVM starts running your code.',
      'Scanner sc = new Scanner(System.in); reads input values — print your final answer with System.out.println(...).',
    ],
  },
  python: {
    id: 'python',
    label: 'Python 3',
    shortLabel: 'Python',
    fileName: 'solution.py',
    extension: '.py',
    cmMode: 'python',
    category: 'executable',
    executionMode: 'STDIN_STDOUT',
    entryPoint: 'solve()',
    commentSyntax: '#',
    defaultStarterCode: `import sys


def solve():
    data = sys.stdin.read().strip().split()
    # Write your solution here and print the result to stdout.


if __name__ == "__main__":
    solve()
`,
    mobileQuickKeys: [
      { label: ':', insert: ':' },
      { label: '(', insert: '()' },
      { label: '[', insert: '[]' },
      { label: '"', insert: '""' },
      { label: '_', insert: '_' },
      { label: 'Tab', insert: '    ' },
    ],
    starterExplanation: [
      'def solve(): groups your solution logic cleanly into a function (use consistent 4-space indentation).',
      'sys.stdin.read() reads all input from standard input at once — handy for multi-line test cases.',
      'print(...) writes your answer to standard output matching the exact Output Format.',
      'if __name__ == "__main__": ensures solve() runs when this file is executed directly.',
    ],
  },
  javascript: {
    id: 'javascript',
    label: 'JavaScript (Node.js)',
    shortLabel: 'JavaScript',
    fileName: 'solution.js',
    extension: '.js',
    cmMode: 'javascript',
    category: 'executable',
    executionMode: 'STDIN_STDOUT',
    entryPoint: 'top-level stdin script',
    commentSyntax: '//',
    defaultStarterCode: `'use strict';
const fs = require('fs');

const input = fs.readFileSync(0, 'utf8').trim();

// Write your solution here and print output using console.log(...)
`,
    mobileQuickKeys: [
      { label: '{', insert: '{}' },
      { label: '}', insert: '}' },
      { label: '(', insert: '()' },
      { label: '=>', insert: ' => ' },
      { label: ';', insert: ';' },
      { label: 'Tab', insert: '  ' },
    ],
    starterExplanation: [
      "const fs = require('fs'); imports Node.js's built-in file system module to read standard input.",
      "fs.readFileSync(0, 'utf8') reads the full stdin text stream (file descriptor 0) as a UTF-8 string.",
      'Split input with input.split(/\\s+/) when reading space-separated numbers or tokens.',
      'Use console.log(...) to output your answer matching the Output Format exactly.',
    ],
  },
  sql: {
    id: 'sql',
    label: 'SQL (MySQL 8.0)',
    shortLabel: 'SQL',
    fileName: 'query.sql',
    extension: '.sql',
    cmMode: 'sql',
    category: 'sql',
    executionMode: 'SQL_QUERY',
    entryPoint: 'SELECT query',
    commentSyntax: '--',
    defaultStarterCode: `-- Write your MySQL 8.0 query below.
SELECT *
FROM table_name;
`,
    mobileQuickKeys: [
      { label: 'SELECT', insert: 'SELECT ' },
      { label: 'FROM', insert: 'FROM ' },
      { label: 'WHERE', insert: 'WHERE ' },
      { label: '*', insert: '*' },
      { label: ';', insert: ';' },
      { label: '(', insert: '()' },
    ],
    starterExplanation: [
      'Write a standard MySQL 8.0 query matching the schema and column names in the Tables tab.',
      'Use exact column aliases (AS name) whenever the challenge specifies required column headers.',
      'Only add ORDER BY when the Evaluation Rules say row order is strict.',
      'SQL queries are executed strictly inside an isolated remote sandbox — never against CodeArena production data.',
    ],
  },
  html: {
    id: 'html',
    label: 'HTML5',
    shortLabel: 'HTML',
    fileName: 'index.html',
    extension: '.html',
    cmMode: 'html',
    category: 'practical',
    executionMode: 'PRACTICAL_CHECKLIST',
    entryPoint: 'HTML document / fragment',
    commentSyntax: '<!-- -->',
    defaultStarterCode: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>CodeArena HTML Practice</title>
</head>
<body>
  <!-- Build your semantic HTML solution here -->
</body>
</html>
`,
    mobileQuickKeys: [
      { label: '<', insert: '<' },
      { label: '>', insert: '>' },
      { label: '</>', insert: '</>' },
      { label: '"', insert: '""' },
      { label: '=', insert: '=' },
      { label: 'Tab', insert: '  ' },
    ],
    starterExplanation: [
      'Write semantic HTML elements (<header>, <nav>, <main>, <article>, <table>, <form>, etc.) inside <body>.',
      'The live preview runs inside a locked sandboxed iframe with scripts disabled for safety.',
      'Use the self-review checklist to verify accessibility attributes, headings, landmarks, and required tags.',
      'HTML practical exercises are NOT sent to the stdin/stdout code judge.',
    ],
  },
  css: {
    id: 'css',
    label: 'CSS3',
    shortLabel: 'CSS',
    fileName: 'styles.css',
    extension: '.css',
    cmMode: 'css',
    category: 'practical',
    executionMode: 'PRACTICAL_CHECKLIST',
    entryPoint: 'CSS stylesheet rules',
    commentSyntax: '/* */',
    defaultStarterCode: `/* Write your CSS rules targeting the provided reference HTML markup. */
`,
    mobileQuickKeys: [
      { label: '{', insert: '{}' },
      { label: '}', insert: '}' },
      { label: ':', insert: ': ' },
      { label: ';', insert: ';' },
      { label: '.', insert: '.' },
      { label: '#', insert: '#' },
      { label: 'Tab', insert: '  ' },
    ],
    starterExplanation: [
      'Write CSS rules matching the class names and elements shown in the Reference HTML tab.',
      'Your stylesheet applies directly to the sandboxed local preview (scripts disabled).',
      'Check layout spacing, responsive behavior, and focus styles against the self-review checklist.',
      'CSS practical exercises are NOT sent to the stdin/stdout code judge.',
    ],
  },
};

const TYPE_LANGUAGE_TEMPLATES = {
  'OOP_CLASS:java': `import java.util.*;

// Define the helper class(es), interface(s), or record(s) required by the problem statement.
class SolutionModel {
    // Add private fields, constructor, and methods here.
}

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);

        // Parse input from System.in, instantiate your class(es), and print the exact required output.
    }
}
`,
  'OOP_CLASS:cpp': `#include <iostream>
using namespace std;

// Define the class(es) required by the problem statement.
class SolutionModel {
public:
    // Add fields, constructor, and member functions here.
};

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);

    // Parse input from cin, use your class(es), and print the required output.
    return 0;
}
`,
};

const SUBJECT_DEFAULT_LANGUAGE = {
  c: 'c',
  cpp: 'cpp',
  java: 'java',
  python: 'python',
  dsa: 'java',
  javascript: 'javascript',
  html: 'html',
  css: 'css',
  dbms: 'python',
  os: 'python',
  'computer-networks': 'python',
};

const SUBJECT_LANGUAGE_TEMPLATES = {
  'dsa:cpp': `#include <algorithm>
#include <iostream>
#include <vector>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);

    // Read input sizes and values, apply your algorithm, and print the answer.
    return 0;
}
`,
  'dsa:python': `import sys


def solve():
    tokens = sys.stdin.read().split()
    if not tokens:
        return
    # Parse tokens, apply your data structure / algorithm, and print the result.


if __name__ == "__main__":
    solve()
`,
};

export function getLanguageConfig(lang) {
  const key = String(lang || '').trim().toLowerCase();
  return LANGUAGE_CONFIGS[key] || null;
}

export function isPracticalFrontendProblem(problem) {
  if (!problem) return false;
  const subject = String(problem.subjectSlug || '').trim().toLowerCase();
  const cType = String(problem.challengeType || '').trim().toUpperCase();
  const pType = String(problem.problemType || '').trim().toUpperCase();
  const eMode = String(problem.executionMode || '').trim().toUpperCase();
  return (
    subject === 'html' ||
    subject === 'css' ||
    cType === 'PRACTICAL_FRONTEND' ||
    pType === 'PRACTICAL_FRONTEND' ||
    eMode === 'PRACTICAL_CHECKLIST'
  );
}

/**
 * Returns the genuinely supported languages for a given problem without implying
 * unconfigured runtimes can execute it.
 */
export function resolveAcceptedLanguages(problem, capabilities = DEFAULT_EXECUTION_CAPABILITIES) {
  if (isPracticalFrontendProblem(problem)) {
    const subject = String(problem?.subjectSlug || '').trim().toLowerCase();
    const explicit = Array.isArray(problem?.acceptedLanguages)
      ? problem.acceptedLanguages.map((l) => String(l).trim().toLowerCase()).filter((l) => l === 'html' || l === 'css')
      : [];
    if (explicit.length > 0) {
      return [...new Set(explicit)];
    }
    return [subject === 'css' ? 'css' : 'html'];
  }

  const runtimeAllowed = new Set(
    Array.isArray(capabilities?.supportedLanguages) && capabilities.supportedLanguages.length > 0
      ? capabilities.supportedLanguages.map((l) => String(l.key).toLowerCase())
      : EXECUTABLE_LANGUAGE_IDS,
  );

  const explicit = Array.isArray(problem?.acceptedLanguages)
    ? problem.acceptedLanguages
        .map((l) => String(l).trim().toLowerCase())
        .filter((l) => Boolean(LANGUAGE_CONFIGS[l]) && runtimeAllowed.has(l))
    : [];

  if (explicit.length > 0) {
    return [...new Set(explicit)];
  }

  // Fallback for legacy problems without explicit acceptedLanguages (Stage 20 / V3):
  // strictly use the backend-advertised executable runtime languages.
  return [...runtimeAllowed].filter((l) => Boolean(LANGUAGE_CONFIGS[l]));
}

export function resolveDefaultLanguage(problem, capabilities = DEFAULT_EXECUTION_CAPABILITIES) {
  const accepted = resolveAcceptedLanguages(problem, capabilities);
  const explicitDefault = String(problem?.defaultLanguage || '').trim().toLowerCase();
  if (explicitDefault && accepted.includes(explicitDefault)) {
    return explicitDefault;
  }
  if (isPracticalFrontendProblem(problem)) {
    const subject = String(problem?.subjectSlug || '').trim().toLowerCase();
    const target = subject === 'css' ? 'css' : 'html';
    return accepted.includes(target) ? target : accepted[0] || target;
  }
  const subject = String(problem?.subjectSlug || '').trim().toLowerCase();
  const subjectDefault = SUBJECT_DEFAULT_LANGUAGE[subject];
  if (subjectDefault && accepted.includes(subjectDefault)) {
    return subjectDefault;
  }
  return accepted[0] || 'java';
}

/**
 * Validates starter template metadata so incompatible/broken configs surface clearly.
 */
export function validateTemplateConfig({ language, fileName, starterCode, executionMode }) {
  const issues = [];
  const cfg = getLanguageConfig(language);
  if (!cfg) {
    issues.push(`Unsupported language "${language}".`);
    return { valid: false, issues };
  }
  if (fileName && !fileName.endsWith(cfg.extension)) {
    issues.push(`Filename "${fileName}" does not match expected extension "${cfg.extension}".`);
  }
  if (executionMode && executionMode !== cfg.executionMode) {
    issues.push(
      `Execution mode "${executionMode}" is incompatible with ${cfg.label} (${cfg.executionMode}).`,
    );
  }
  if (typeof starterCode === 'string' && starterCode.length > 0) {
    if (cfg.id === 'java') {
      const mainMatches = starterCode.match(/\bpublic\s+static\s+void\s+main\s*\(/g) || [];
      if (mainMatches.length > 1) {
        issues.push('Template contains duplicate Java main() entry points.');
      }
      const publicClassMatches = starterCode.match(/\bpublic\s+class\s+Main\b/g) || [];
      if (publicClassMatches.length > 1) {
        issues.push('Template contains duplicate public class Main declarations.');
      }
    } else if (cfg.id === 'c' || cfg.id === 'cpp') {
      const mainMatches = starterCode.match(/\bint\s+main\s*\(/g) || [];
      if (mainMatches.length > 1) {
        issues.push(`Template contains duplicate ${cfg.label} main() entry points.`);
      }
    }
  }
  return { valid: issues.length === 0, issues };
}

/**
 * Resolves the complete problem-aware editor configuration with strict template precedence:
 *   1. Problem-specific starterTemplates[lang]
 *   2. Explicit problemType + language template (never title-keyword guessing!)
 *   3. Subject + language default template
 *   4. Safe generic evaluator template
 */
export function resolveEditorConfig({
  problem,
  requestedLanguage,
  capabilities = DEFAULT_EXECUTION_CAPABILITIES,
}) {
  const acceptedLanguages = resolveAcceptedLanguages(problem, capabilities);
  const rawLang = String(requestedLanguage || '').trim().toLowerCase();
  const isRequestedUnsupported = Boolean(rawLang && !getLanguageConfig(rawLang));
  const language = isRequestedUnsupported
    ? resolveDefaultLanguage(problem, capabilities)
    : acceptedLanguages.includes(rawLang)
      ? rawLang
      : resolveDefaultLanguage(problem, capabilities);

  const langCfg = getLanguageConfig(language) || LANGUAGE_CONFIGS.java;
  const subjectSlug = String(problem?.subjectSlug || '').trim().toLowerCase();
  const explicitProblemType = String(problem?.problemType || '').trim().toUpperCase();
  const problemType = explicitProblemType || (isPracticalFrontendProblem(problem) ? 'PRACTICAL_FRONTEND' : 'STANDARD_IO');

  let starterCode = '';
  let templateSource = 'fallback';

  const problemSpecific = problem?.starterTemplates?.[language];
  const typeTemplate = TYPE_LANGUAGE_TEMPLATES[`${problemType}:${language}`];
  const subjectTemplate = SUBJECT_LANGUAGE_TEMPLATES[`${subjectSlug}:${language}`];

  if (typeof problemSpecific === 'string' && problemSpecific.trim().length > 0) {
    starterCode = problemSpecific;
    templateSource = 'problem';
  } else if (typeof typeTemplate === 'string' && typeTemplate.trim().length > 0) {
    starterCode = typeTemplate;
    templateSource = 'problem_type';
  } else if (typeof subjectTemplate === 'string' && subjectTemplate.trim().length > 0) {
    starterCode = subjectTemplate;
    templateSource = 'subject';
  } else if (langCfg.defaultStarterCode) {
    starterCode = langCfg.defaultStarterCode;
    templateSource = 'fallback';
  }

  const executionMode = langCfg.executionMode;
  const validation = validateTemplateConfig({
    language,
    fileName: langCfg.fileName,
    starterCode,
    executionMode,
  });

  const explanationLines =
    templateSource === 'problem' && Array.isArray(problem?.starterExplanation) && problem.starterExplanation.length > 0
      ? problem.starterExplanation
      : langCfg.starterExplanation;

  const isExecutable = langCfg.category === 'executable';
  const isSql = langCfg.category === 'sql';
  const canRun = isExecutable
    ? Boolean(capabilities?.runSupported)
    : isSql
      ? Boolean(capabilities?.sqlExecutionEnabled)
      : false;
  const canSubmit = isExecutable
    ? Boolean(capabilities?.submitSupported)
    : isSql
      ? Boolean(capabilities?.sqlExecutionEnabled)
      : false;

  return {
    language,
    languageLabel: langCfg.label,
    fileName: langCfg.fileName,
    extension: langCfg.extension,
    cmMode: langCfg.cmMode,
    category: langCfg.category,
    problemType,
    executionMode,
    entryPoint: (templateSource === 'problem' && problem?.entryPoint) || langCfg.entryPoint,
    requiredClass:
      (language === 'java' && problem?.requiredClass) || langCfg.requiredClass || null,
    requiredMethod: (language === problem?.defaultLanguage && problem?.requiredMethod) || null,
    inputMode: problem?.inputMode || (langCfg.category === 'practical' ? 'EDITOR_SOURCE' : 'STDIN'),
    outputMode:
      problem?.outputMode ||
      (langCfg.category === 'practical' ? 'PREVIEW_AND_CHECKLIST' : 'STDOUT'),
    starterCode,
    templateSource,
    templateVersion: problem?.templateVersion || '2026.1',
    starterExplanation: explanationLines,
    mobileQuickKeys: langCfg.mobileQuickKeys,
    acceptedLanguages,
    showLanguageSelector: acceptedLanguages.length > 1,
    isUnsupportedFallback: isRequestedUnsupported,
    canRun,
    canSubmit,
    validation,
    previewHtml: typeof problem?.previewHtml === 'string' ? problem.previewHtml : '',
  };
}

/**
 * Simple deterministic string hash for starter template versioning (non-cryptographic).
 */
export function hashTemplate(text) {
  const input = String(text || '');
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16);
}

function getSafeStorage(storageOverride) {
  if (storageOverride !== undefined) return storageOverride;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Loads a saved student draft without ever overwriting customized code when templates change.
 */
export function loadDraft(scopeKey, starterCode, storageOverride) {
  const storage = getSafeStorage(storageOverride);
  const currentHash = hashTemplate(starterCode);
  if (!storage || !scopeKey) {
    return { code: starterCode, isCustomized: false, hasTemplateUpdate: false, savedAt: null };
  }
  try {
    const raw = storage.getItem(`${STORAGE_KEYS.draftPrefix}${scopeKey}`);
    if (!raw) {
      return { code: starterCode, isCustomized: false, hasTemplateUpdate: false, savedAt: null };
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.code !== 'string') {
      return { code: starterCode, isCustomized: false, hasTemplateUpdate: false, savedAt: null };
    }
    const isCustomized =
      parsed.isCustomized === true ||
      (parsed.isCustomized !== false && parsed.code !== starterCode);
    if (!isCustomized && parsed.starterHash && parsed.starterHash !== currentHash) {
      return { code: starterCode, isCustomized: false, hasTemplateUpdate: false, savedAt: null };
    }
    return {
      code: parsed.code,
      isCustomized,
      hasTemplateUpdate: Boolean(isCustomized && parsed.starterHash && parsed.starterHash !== currentHash),
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : null,
    };
  } catch {
    return { code: starterCode, isCustomized: false, hasTemplateUpdate: false, savedAt: null };
  }
}

export function saveDraft(scopeKey, code, starterCode, storageOverride) {
  const storage = getSafeStorage(storageOverride);
  if (!storage || !scopeKey) return { saved: false, savedAt: null };
  const savedAt = new Date().toISOString();
  const payload = {
    code: String(code ?? ''),
    starterHash: hashTemplate(starterCode),
    isCustomized: String(code ?? '') !== String(starterCode ?? ''),
    savedAt,
  };
  try {
    storage.setItem(`${STORAGE_KEYS.draftPrefix}${scopeKey}`, JSON.stringify(payload));
    return { saved: true, savedAt };
  } catch {
    return { saved: false, savedAt: null };
  }
}

export function clearDraft(scopeKey, storageOverride) {
  const storage = getSafeStorage(storageOverride);
  if (!storage || !scopeKey) return;
  try {
    storage.removeItem(`${STORAGE_KEYS.draftPrefix}${scopeKey}`);
  } catch {
    // ignore storage errors
  }
}

export function loadEditorPrefs(storageOverride) {
  const storage = getSafeStorage(storageOverride);
  if (!storage) return { ...DEFAULT_EDITOR_PREFS };
  try {
    const raw = storage.getItem(STORAGE_KEYS.prefs);
    if (!raw) return { ...DEFAULT_EDITOR_PREFS };
    const parsed = JSON.parse(raw);
    const fontSize = FONT_SIZE_PRESETS.includes(Number(parsed?.fontSize))
      ? Number(parsed.fontSize)
      : DEFAULT_EDITOR_PREFS.fontSize;
    return {
      fontSize,
      wordWrap: Boolean(parsed?.wordWrap),
      lineNumbers: parsed?.lineNumbers !== false,
      theme: parsed?.theme === 'dark' ? 'dark' : 'light',
    };
  } catch {
    return { ...DEFAULT_EDITOR_PREFS };
  }
}

export function saveEditorPrefs(prefs, storageOverride) {
  const storage = getSafeStorage(storageOverride);
  if (!storage) return;
  const clean = {
    fontSize: FONT_SIZE_PRESETS.includes(Number(prefs?.fontSize))
      ? Number(prefs.fontSize)
      : DEFAULT_EDITOR_PREFS.fontSize,
    wordWrap: Boolean(prefs?.wordWrap),
    lineNumbers: prefs?.lineNumbers !== false,
    theme: prefs?.theme === 'dark' ? 'dark' : 'light',
  };
  try {
    storage.setItem(STORAGE_KEYS.prefs, JSON.stringify(clean));
  } catch {
    // ignore
  }
}

export function isWalkthroughDismissed(storageOverride) {
  const storage = getSafeStorage(storageOverride);
  if (!storage) return true;
  try {
    return storage.getItem(STORAGE_KEYS.walkthroughDismissed) === '1';
  } catch {
    return false;
  }
}

export function setWalkthroughDismissed(dismissed = true, storageOverride) {
  const storage = getSafeStorage(storageOverride);
  if (!storage) return;
  try {
    if (dismissed) {
      storage.setItem(STORAGE_KEYS.walkthroughDismissed, '1');
    } else {
      storage.removeItem(STORAGE_KEYS.walkthroughDismissed);
    }
  } catch {
    // ignore
  }
}

export function loadChecklistState(slug, storageOverride) {
  const storage = getSafeStorage(storageOverride);
  if (!storage || !slug) return {};
  try {
    const raw = storage.getItem(`${STORAGE_KEYS.checklistPrefix}${slug}`);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

export function saveChecklistState(slug, state, storageOverride) {
  const storage = getSafeStorage(storageOverride);
  if (!storage || !slug) return;
  try {
    storage.setItem(`${STORAGE_KEYS.checklistPrefix}${slug}`, JSON.stringify(state || {}));
  } catch {
    // ignore
  }
}

/**
 * Only allows http: / https: URLs on external reference links.
 */
export function isSafeHttpUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Extracts crisp self-review checklist items for HTML/CSS practical exercises from existing fields.
 */
export function extractChecklistItems(problem) {
  if (!problem) return [];
  const raw = [problem.outputFormat, problem.constraints]
    .filter((part) => typeof part === 'string' && part.trim().length > 0)
    .join('\n');
  const items = raw
    .split(/[\n;]+/)
    .map((line) => line.replace(/^[-*•\d.)\s]+/, '').trim())
    .filter((line) => line.length >= 6 && !/^\[?practical frontend challenge/i.test(line));
  return [...new Set(items)].slice(0, 8);
}

/**
 * Builds a strictly isolated preview document for HTML/CSS practical exercises.
 * Always rendered inside <iframe sandbox="" srcDoc={...} /> (zero scripts, zero same-origin).
 */
export function buildSafePreviewDoc({ language, code, previewHtml = '' }) {
  const viewportMeta = `<meta name="viewport" content="width=device-width, initial-scale=1" />`;
  const cspMeta = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:;" />`;
  const baseStyle = `
    html, body {
      width: 100%;
      max-width: 100%;
      margin: 0;
      padding: 0;
      overflow-x: auto;
    }
    body {
      font-family: system-ui, -apple-system, sans-serif;
      color: #18181b;
      padding: 16px;
      line-height: 1.5;
      background: #ffffff;
      overflow-wrap: break-word;
    }
    *, *::before, *::after { box-sizing: border-box; }
    img, svg, video, canvas { max-width: 100%; height: auto; }
  `;
  const stripScripts = (str) =>
    String(str || '')
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
      .replace(/\son[a-z]+\s*=\s*(?:(['"])[\s\S]*?\1|[^\s>]+)/gi, '')
      .replace(/\b(href|src|xlink:href|formaction)\s*=\s*(['"]?)\s*javascript:[^'"\s>]*\2/gi, '$1="#"');

  const buildHeadExtras = (html) =>
    /name\s*=\s*["']viewport["']/i.test(html) ? cspMeta : `${viewportMeta}${cspMeta}`;

  if (String(language).toLowerCase() === 'css') {
    const safeMarkup = stripScripts(previewHtml) || '<div class="demo"><p>Add preview HTML markup or inspect your CSS rules below.</p></div>';
    const safeCss = String(code || '').replace(/<\/style/gi, '');
    return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8" />${viewportMeta}${cspMeta}<style>${baseStyle}\n${safeCss}</style></head><body>${safeMarkup}</body></html>`;
  }

  const cleanedHtml = stripScripts(code);
  if (/<!DOCTYPE|<html/i.test(cleanedHtml)) {
    const headExtras = buildHeadExtras(cleanedHtml);
    if (/<head[^>]*>/i.test(cleanedHtml)) {
      return cleanedHtml.replace(/<head[^>]*>/i, (m) => `${m}${headExtras}`);
    }
    return cleanedHtml.replace(/<html[^>]*>/i, (m) => `${m}<head>${headExtras}</head>`);
  }
  return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8" />${viewportMeta}${cspMeta}<style>${baseStyle}</style></head><body>${cleanedHtml}</body></html>`;
}

export function getProblemTypeLabel(problemType, subjectSlug) {
  const pt = String(problemType || '').toUpperCase();
  if (pt === 'OOP_CLASS') return 'OOP Class Exercise';
  if (pt === 'PRACTICAL_FRONTEND' || subjectSlug === 'html' || subjectSlug === 'css') {
    return 'Practical HTML/CSS';
  }
  if (pt === 'SQL_QUERY') return 'SQL Query';
  return 'Standard I/O';
}
