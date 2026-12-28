import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_EXECUTION_CAPABILITIES,
  LANGUAGE_CONFIGS,
  buildSafePreviewDoc,
  clearDraft,
  extractChecklistItems,
  isPracticalFrontendProblem,
  isSafeHttpUrl,
  isWalkthroughDismissed,
  loadDraft,
  loadEditorPrefs,
  resolveAcceptedLanguages,
  resolveDefaultLanguage,
  resolveEditorConfig,
  saveDraft,
  saveEditorPrefs,
  setWalkthroughDismissed,
  validateTemplateConfig,
} from './editorConfig.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem(k) {
      return map.has(k) ? map.get(k) : null;
    },
    setItem(k, v) {
      map.set(k, String(v));
    },
    removeItem(k) {
      map.delete(k);
    },
    clear() {
      map.clear();
    },
  };
}

test('all 8 supported languages define syntax mode, extension, filename, and explanation', () => {
  const expected = ['c', 'cpp', 'java', 'python', 'javascript', 'sql', 'html', 'css'];
  for (const id of expected) {
    const cfg = LANGUAGE_CONFIGS[id];
    assert.ok(cfg, `Missing config for ${id}`);
    assert.ok(cfg.fileName.endsWith(cfg.extension), `${id} filename must match extension`);
    assert.ok(cfg.cmMode, `${id} must declare cmMode`);
    assert.ok(cfg.defaultStarterCode.trim().length > 0, `${id} must have starter code`);
    assert.ok(Array.isArray(cfg.starterExplanation) && cfg.starterExplanation.length >= 3);
  }
});

test('template resolution obeys priority: problem-specific > problemType+lang > subject+lang > fallback', () => {
  // 1. Problem-specific wins over OOP_CLASS and subject default
  const p1 = resolveEditorConfig({
    problem: {
      slug: 'java-abstract-shape-hierarchy',
      subjectSlug: 'java',
      problemType: 'OOP_CLASS',
      starterTemplates: { java: '/* custom problem starter */\npublic class Main { public static void main(String[] args) {} }' },
      starterExplanation: ['Custom note'],
    },
    requestedLanguage: 'java',
  });
  assert.equal(p1.templateSource, 'problem');
  assert.match(p1.starterCode, /custom problem starter/);
  assert.deepEqual(p1.starterExplanation, ['Custom note']);

  // 2. Explicit OOP_CLASS type wins over subject default when no problem-specific template exists
  const p2 = resolveEditorConfig({
    problem: { slug: 'java-oop-custom', subjectSlug: 'java', problemType: 'OOP_CLASS' },
    requestedLanguage: 'java',
  });
  assert.equal(p2.templateSource, 'problem_type');
  assert.match(p2.starterCode, /class SolutionModel/);

  // 3. Subject+lang wins when no problem-specific or type template exists (e.g. dsa:cpp)
  const p3 = resolveEditorConfig({
    problem: { slug: 'dsa-arrays', subjectSlug: 'dsa', problemType: 'STANDARD_IO' },
    requestedLanguage: 'cpp',
  });
  assert.equal(p3.templateSource, 'subject');
  assert.match(p3.starterCode, /#include <vector>/);

  // 4. Generic fallback when none of the above match
  const p4 = resolveEditorConfig({
    problem: { slug: 'misc-problem', subjectSlug: 'os', problemType: 'STANDARD_IO' },
    requestedLanguage: 'python',
  });
  assert.equal(p4.templateSource, 'fallback');
  assert.match(p4.starterCode, /def solve\(\):/);
});

test('never guesses OOP template from problem title keywords alone', () => {
  const cfg = resolveEditorConfig({
    problem: {
      slug: 'random-problem',
      title: 'Java Abstract Class Interface Inheritance Demo',
      subjectSlug: 'java',
      problemType: 'STANDARD_IO',
    },
    requestedLanguage: 'java',
  });
  assert.equal(cfg.templateSource, 'fallback');
  assert.doesNotMatch(cfg.starterCode, /SolutionModel/);
});

test('default and accepted languages adapt properly across all 11 subjects', () => {
  assert.equal(resolveDefaultLanguage({ subjectSlug: 'c' }), 'c');
  assert.equal(resolveDefaultLanguage({ subjectSlug: 'cpp' }), 'cpp');
  assert.equal(resolveDefaultLanguage({ subjectSlug: 'java' }), 'java');
  assert.equal(resolveDefaultLanguage({ subjectSlug: 'python' }), 'python');
  assert.equal(resolveDefaultLanguage({ subjectSlug: 'dsa' }), 'java');
  assert.equal(resolveDefaultLanguage({ subjectSlug: 'javascript' }), 'javascript');
  assert.equal(resolveDefaultLanguage({ subjectSlug: 'html' }), 'html');
  assert.equal(resolveDefaultLanguage({ subjectSlug: 'css' }), 'css');
  assert.equal(resolveDefaultLanguage({ subjectSlug: 'dbms' }), 'python');
  assert.equal(resolveDefaultLanguage({ subjectSlug: 'os' }), 'python');
  assert.equal(resolveDefaultLanguage({ subjectSlug: 'computer-networks' }), 'python');

  // Single-language problem hides language selector
  const single = resolveEditorConfig({
    problem: {
      slug: 'java-sealed-shape-dispatch',
      subjectSlug: 'java',
      acceptedLanguages: ['java'],
    },
  });
  assert.equal(single.showLanguageSelector, false);
  assert.deepEqual(single.acceptedLanguages, ['java']);

  // Multi-language problem shows only genuinely supported languages
  const multi = resolveEditorConfig({
    problem: {
      slug: 'py-string-title-slugify',
      subjectSlug: 'python',
      acceptedLanguages: ['python', 'javascript', 'java', 'ruby'],
    },
  });
  assert.equal(multi.showLanguageSelector, true);
  assert.deepEqual(multi.acceptedLanguages, ['python', 'javascript', 'java']);
});

test('HTML and CSS exercises resolve as practical frontend mode, never fake stdin/stdout execution', () => {
  const htmlProblem = { slug: 'html-form', subjectSlug: 'html', challengeType: 'PRACTICAL_FRONTEND' };
  const cssProblem = { slug: 'css-grid', subjectSlug: 'css', challengeType: 'PRACTICAL_FRONTEND' };

  assert.equal(isPracticalFrontendProblem(htmlProblem), true);
  assert.equal(isPracticalFrontendProblem(cssProblem), true);
  assert.deepEqual(resolveAcceptedLanguages(htmlProblem), ['html']);
  assert.deepEqual(resolveAcceptedLanguages(cssProblem), ['css']);

  const cfg = resolveEditorConfig({
    problem: cssProblem,
    capabilities: { ...DEFAULT_EXECUTION_CAPABILITIES, runSupported: true, submitSupported: true },
  });
  assert.equal(cfg.language, 'css');
  assert.equal(cfg.cmMode, 'css');
  assert.equal(cfg.canRun, false);
  assert.equal(cfg.canSubmit, false);
  assert.equal(cfg.executionMode, 'PRACTICAL_CHECKLIST');
});

test('execution disabled capabilities keep Run and Submit honestly disabled', () => {
  const cfg = resolveEditorConfig({
    problem: { slug: 'two-sum', subjectSlug: 'dsa' },
    requestedLanguage: 'java',
    capabilities: DEFAULT_EXECUTION_CAPABILITIES,
  });
  assert.equal(cfg.canRun, false);
  assert.equal(cfg.canSubmit, false);

  const enabled = resolveEditorConfig({
    problem: { slug: 'two-sum', subjectSlug: 'dsa' },
    requestedLanguage: 'java',
    capabilities: { ...DEFAULT_EXECUTION_CAPABILITIES, runSupported: true, submitSupported: false },
  });
  assert.equal(enabled.canRun, true);
  assert.equal(enabled.canSubmit, false);
});

test('unsupported requested language safely falls back with explicit flag', () => {
  const cfg = resolveEditorConfig({
    problem: { slug: 'c-sum', subjectSlug: 'c' },
    requestedLanguage: 'cobol',
  });
  assert.equal(cfg.language, 'c');
  assert.equal(cfg.isUnsupportedFallback, true);
});

test('validateTemplateConfig catches wrong extensions, mismatched mode, and duplicate entry points', () => {
  const badExt = validateTemplateConfig({ language: 'java', fileName: 'main.py', starterCode: '' });
  assert.equal(badExt.valid, false);

  const dupMain = validateTemplateConfig({
    language: 'java',
    fileName: 'Main.java',
    starterCode: 'public class Main { public static void main(String[] a){} } public class Main { public static void main(String[] a){} }',
  });
  assert.equal(dupMain.valid, false);
  assert.ok(dupMain.issues.length >= 2);

  const badMode = validateTemplateConfig({
    language: 'css',
    fileName: 'styles.css',
    executionMode: 'STDIN_STDOUT',
    starterCode: '.a { color: red; }',
  });
  assert.equal(badMode.valid, false);
});

test('draft persistence never overwrites customized student code when starter template changes', () => {
  const storage = createMemoryStorage();
  saveDraft('two-sum:java', '// my custom edited code', 'starter v1', storage);

  const loaded = loadDraft('two-sum:java', 'starter v2 changed', storage);
  assert.equal(loaded.code, '// my custom edited code');
  assert.equal(loaded.isCustomized, true);
  assert.equal(loaded.hasTemplateUpdate, true);

  // Unedited starter refreshes safely when template updates
  saveDraft('two-sum:python', 'py starter v1', 'py starter v1', storage);
  const refreshed = loadDraft('two-sum:python', 'py starter v2', storage);
  assert.equal(refreshed.code, 'py starter v2');
  assert.equal(refreshed.isCustomized, false);

  // Separate drafts per language stay isolated
  assert.equal(loadDraft('two-sum:java', 'starter v2 changed', storage).code, '// my custom edited code');
  clearDraft('two-sum:java', storage);
  assert.equal(loadDraft('two-sum:java', 'starter v2 changed', storage).code, 'starter v2 changed');
});

test('editor prefs and walkthrough dismissal persist cleanly', () => {
  const storage = createMemoryStorage();
  saveEditorPrefs({ fontSize: 16, wordWrap: true, lineNumbers: false, theme: 'dark' }, storage);
  assert.deepEqual(loadEditorPrefs(storage), {
    fontSize: 16,
    wordWrap: true,
    lineNumbers: false,
    theme: 'dark',
  });

  // Invalid fontSize falls back safely
  saveEditorPrefs({ fontSize: 99, wordWrap: false, lineNumbers: true, theme: 'light' }, storage);
  assert.equal(loadEditorPrefs(storage).fontSize, 14);

  assert.equal(isWalkthroughDismissed(storage), false);
  setWalkthroughDismissed(true, storage);
  assert.equal(isWalkthroughDismissed(storage), true);
  setWalkthroughDismissed(false, storage);
  assert.equal(isWalkthroughDismissed(storage), false);
});

test('buildSafePreviewDoc strips scripts, inline handlers, and adds strict CSP + viewport + safe resets', () => {
  const htmlDoc = buildSafePreviewDoc({
    language: 'html',
    code: '<div onclick="alert(1)">Hello</div><script>alert(2)</script>',
  });
  assert.doesNotMatch(htmlDoc, /<script/i);
  assert.doesNotMatch(htmlDoc, /onclick=/i);
  assert.match(htmlDoc, /Content-Security-Policy/);
  assert.match(htmlDoc, /name="viewport" content="width=device-width, initial-scale=1"/i);
  assert.match(htmlDoc, /box-sizing:\s*border-box/i);
  assert.match(htmlDoc, /max-width:\s*100%/i);

  // Full HTML document without viewport gets one injected exactly once
  const fullHtml = buildSafePreviewDoc({
    language: 'html',
    code: '<!DOCTYPE html><html><head><title>Demo</title></head><body><h1>Hi</h1></body></html>',
  });
  assert.match(fullHtml, /name="viewport" content="width=device-width, initial-scale=1"/i);
  assert.match(fullHtml, /Content-Security-Policy/);

  // Full HTML document that already declares viewport does not get a duplicate meta tag
  const existingViewportHtml = buildSafePreviewDoc({
    language: 'html',
    code: '<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body><h1>Hi</h1></body></html>',
  });
  assert.equal((existingViewportHtml.match(/name="viewport"/gi) || []).length, 1);

  const cssDoc = buildSafePreviewDoc({
    language: 'css',
    code: '.box { color: #d95d24; }',
    previewHtml: '<div class="box" onmouseover="bad()" onclick=bad2()><a href="javascript:alert(1)">Box</a></div>',
  });
  assert.doesNotMatch(cssDoc, /onmouseover=/i);
  assert.doesNotMatch(cssDoc, /onclick=/i);
  assert.doesNotMatch(cssDoc, /javascript:/i);
  assert.match(cssDoc, /\.box \{ color: #d95d24; \}/);
  assert.match(cssDoc, /Content-Security-Policy/);
  assert.match(cssDoc, /name="viewport" content="width=device-width, initial-scale=1"/i);
  assert.match(cssDoc, /overflow-wrap:\s*break-word/i);
});

test('isSafeHttpUrl rejects javascript: and data: schemes', () => {
  assert.equal(isSafeHttpUrl('https://gate2026.iitg.ac.in/'), true);
  assert.equal(isSafeHttpUrl('http://localhost:5173/docs'), true);
  assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
  assert.equal(isSafeHttpUrl('data:text/html,hi'), false);
  assert.equal(isSafeHttpUrl('not a url'), false);
});

test('extractChecklistItems pulls clean unique review items without fabricating', () => {
  const items = extractChecklistItems({
    outputFormat: 'Include header landmark; Include nav with aria-label\nUse semantic main tag',
    constraints: 'Use semantic main tag; No inline styles',
  });
  assert.deepEqual(items, [
    'Include header landmark',
    'Include nav with aria-label',
    'Use semantic main tag',
    'No inline styles',
  ]);
});
