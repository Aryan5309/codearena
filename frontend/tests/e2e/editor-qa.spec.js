import { expect, test } from '@playwright/test';

const API_BASE = 'http://localhost:8080';

const MOCK_SQL_CHALLENGE = {
  id: 9001,
  slug: 'sql-qa-select-students',
  title: 'List Active CSE Students',
  difficulty: 'EASY',
  xpReward: 10,
  subjectSlug: 'dbms',
  subjectName: 'Database Management Systems',
  topicSlug: 'sql-basics',
  topicName: 'SQL Basics',
  challengeMode: 'SELECT_QUERY',
  statement: 'Return id and full_name for all students enrolled in CSE ordered by id ascending.',
  starterQuery: 'SELECT id, full_name\nFROM students\n-- Add WHERE and ORDER BY\n;',
  schemaSummaryJson: JSON.stringify({
    tables: [
      {
        name: 'students',
        description: 'Enrolled engineering students',
        columns: [
          { name: 'id', type: 'INT', primaryKey: true, nullable: false },
          { name: 'full_name', type: 'VARCHAR(100)', nullable: false },
          { name: 'branch', type: 'VARCHAR(20)', nullable: false },
        ],
        sampleRows: [
          [1, 'Aarav Kumar', 'CSE'],
          [2, 'Priya Singh', 'ECE'],
          [3, 'Rohan Das', 'CSE'],
        ],
      },
    ],
  }),
  sampleTestCases: [
    {
      id: 1,
      name: 'Sample 1',
      orderIndex: 1,
      expectedResultJson: JSON.stringify({
        columns: ['id', 'full_name'],
        rows: [
          [1, 'Aarav Kumar'],
          [3, 'Rohan Das'],
        ],
      }),
    },
  ],
  orderSensitive: true,
  caseSensitiveColumns: false,
  maxExecutionMs: 2000,
  maxRows: 100,
  solved: false,
};

function trackErrors(page) {
  const pageErrors = [];
  const consoleErrors = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  return { pageErrors, consoleErrors };
}

async function dismissWalkthroughIfOpen(page) {
  const skipBtn = page.getByRole('button', { name: 'Skip' });
  if (await skipBtn.isVisible({ timeout: 500 }).catch(() => false)) {
    await skipBtn.click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  }
}

async function checkNoToolbarOverlap(page, containerSelector) {
  const overlaps = await page.evaluate((sel) => {
    const root = document.querySelector(sel);
    if (!root) return ['Toolbar container missing'];
    const buttons = Array.from(root.querySelectorAll('button, select')).filter((el) => {
      const style = window.getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return style.display !== 'none' && style.visibility !== 'hidden' && r.width > 0 && r.height > 0;
    });
    const issues = [];
    for (let i = 0; i < buttons.length; i += 1) {
      for (let j = i + 1; j < buttons.length; j += 1) {
        const a = buttons[i].getBoundingClientRect();
        const b = buttons[j].getBoundingClientRect();
        if (buttons[i].contains(buttons[j]) || buttons[j].contains(buttons[i])) continue;
        const xOverlap = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        const yOverlap = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (xOverlap > 2 && yOverlap > 2) {
          issues.push(
            `Overlap (${Math.round(xOverlap)}x${Math.round(yOverlap)}px): "${buttons[i].getAttribute('aria-label') || buttons[i].textContent?.trim()}" vs "${buttons[j].getAttribute('aria-label') || buttons[j].textContent?.trim()}"`,
          );
        }
      }
    }
    return issues;
  }, containerSelector);
  return overlaps;
}

async function checkSyntaxHighlightClassesPresent(page) {
  return page.evaluate(() => {
    const content = document.querySelector('.cm-content');
    if (!content) return { hasContent: false, styledSpanCount: 0, distinctColors: 0 };
    const spans = Array.from(content.querySelectorAll('span'));
    const colors = new Set(spans.map((s) => window.getComputedStyle(s).color));
    return {
      hasContent: true,
      styledSpanCount: spans.length,
      distinctColors: colors.size,
    };
  });
}

test('Live Preview API Security & Execution Capability Gate', async ({ request }) => {
  const capRes = await request.get(`${API_BASE}/api/execution/capabilities`);
  expect(capRes.status()).toBe(200);
  const caps = await capRes.json();
  expect(caps.codeExecutionEnabled).toBe(false);
  expect(caps.submissionQueueEnabled).toBe(false);
  expect(caps.sqlExecutionEnabled).toBe(false);
  expect(caps.runSupported).toBe(false);
  expect(caps.submitSupported).toBe(false);
  expect(caps.supportedLanguages.map((l) => l.key).sort()).toEqual([
    'c',
    'cpp',
    'java',
    'javascript',
    'python',
  ]);
  const capBody = JSON.stringify(caps);
  expect(capBody).not.toMatch(/apiKey|internalToken|secret|password/i);

  const slugs = [
    'c-pointer-swap-and-sum',
    'cpp-vector-unique-sort',
    'dsa-merge-intervals',
    'java-abstract-shape-hierarchy',
    'py-string-title-slugify',
    'js-array-chunk-paginate',
    'html-semantic-page-landmarks',
    'css-flexbox-navbar',
    'two-sum',
  ];

  for (const slug of slugs) {
    const res = await request.get(`${API_BASE}/api/problems/${slug}`);
    expect(res.status(), `Problem ${slug} should be reachable`).toBe(200);
    const data = await res.json();
    const raw = JSON.stringify(data);
    expect(raw, `${slug} must not expose referenceSolution`).not.toContain('referenceSolution');
    expect(raw, `${slug} must not expose referenceSolutions`).not.toContain('referenceSolutions');
    expect(raw, `${slug} must not expose hidden test cases`).not.toContain('"hidden"');
    if (slug === 'css-flexbox-navbar') {
      expect(data.previewHtml.toLowerCase()).not.toContain('<script');
    }
  }
});

test('Beginner Walkthrough Lifecycle + All 8 Live Coding/Practical Problems', async ({ page, context }) => {
  test.setTimeout(120000);
  const errors = trackErrors(page);
  await context.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});

  const blockedExecRequests = [];
  page.on('request', (req) => {
    if (/\/(run|submit)$/.test(new URL(req.url()).pathname)) {
      blockedExecRequests.push(req.url());
    }
  });

  // 1. Fresh visit shows 5-step walkthrough dialog
  await page.goto('/workspace/c-pointer-swap-and-sum');
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByText('Quick Guide · Step 1 of 5')).toBeVisible();
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByText('Quick Guide · Step 2 of 5')).toBeVisible();
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByText('Quick Guide · Step 1 of 5')).toBeVisible();
  for (let i = 0; i < 4; i += 1) {
    await page.getByRole('button', { name: 'Next' }).click();
  }
  await expect(page.getByText('Quick Guide · Step 5 of 5')).toBeVisible();
  await page.getByRole('button', { name: 'Finish' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  // Verify dismissed persisted in localStorage
  const dismissedVal = await page.evaluate(() => localStorage.getItem('codearena:walkthrough:v1:dismissed'));
  expect(dismissedVal).toBe('1');

  // Reopen walkthrough via Help button and close via Escape
  await page.getByRole('button', { name: 'Open beginner walkthrough' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);

  // --- C: c-pointer-swap-and-sum ---
  await expect(page.getByText('main.c', { exact: true })).toBeVisible();
  await expect(page.locator('.cm-content')).toContainText('swap_ints');
  await page.getByRole('button', { name: /Understand the starter code/i }).click();
  await expect(page.getByText(/Passing &x and &y passes memory addresses/i)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Run Code' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Submit Solution' })).toBeDisabled();
  const cHl = await checkSyntaxHighlightClassesPresent(page);
  expect(cHl.distinctColors).toBeGreaterThanOrEqual(2);

  // Copy button works (shows check icon / no crash)
  await page.getByRole('button', { name: 'Copy code' }).click();

  // Ctrl+S saves locally without triggering browser download
  let downloadFired = false;
  page.on('download', () => {
    downloadFired = true;
  });
  await page.locator('.cm-content').click();
  await page.keyboard.type('\n/* c-qa-draft-marker */');
  await page.keyboard.press('Control+s');
  await expect(page.getByText(/Saved locally|Draft saved/)).toBeVisible();
  expect(downloadFired).toBe(false);

  // --- C++: cpp-vector-unique-sort & dsa-merge-intervals (switch to cpp) ---
  await page.goto('/workspace/cpp-vector-unique-sort');
  await expect(page.getByRole('dialog')).toHaveCount(0); // stays dismissed!
  await expect(page.getByText('main.cpp', { exact: true })).toBeVisible();
  await expect(page.locator('.cm-content')).toContainText('#include');
  await expect(page.locator('.cm-content')).not.toContainText('c-qa-draft-marker'); // no stale code!
  await expect(page.getByRole('button', { name: 'Run Code' })).toBeDisabled();
  const cppHl = await checkSyntaxHighlightClassesPresent(page);
  expect(cppHl.distinctColors).toBeGreaterThanOrEqual(2);

  await page.goto('/workspace/dsa-merge-intervals');
  await page.getByLabel('Programming language').selectOption('cpp');
  await expect(page.getByText('main.cpp', { exact: true })).toBeVisible();
  await expect(page.locator('.cm-content')).toContainText('#include');

  // --- Java OOP: java-abstract-shape-hierarchy ---
  await page.goto('/workspace/java-abstract-shape-hierarchy');
  await expect(page.getByText('Main.java', { exact: true })).toBeVisible();
  await expect(page.getByText('OOP Class Exercise').first()).toBeVisible();
  await expect(page.locator('.cm-content')).toContainText('abstract class Employee');
  // CodeMirror 6 virtualizes off-screen lines; scroll editor to bottom to inspect full Main class
  await page.locator('.cm-scroller').evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  await expect(page.locator('.cm-content')).toContainText('public class Main');
  await page.locator('.cm-scroller').evaluate((el) => {
    el.scrollTop = 0;
  });
  await page.getByRole('button', { name: /Understand the starter code/i }).click();
  await expect(page.getByText(/abstract class Employee defines the shared contract/i)).toBeVisible();
  const javaHl = await checkSyntaxHighlightClassesPresent(page);
  expect(javaHl.distinctColors).toBeGreaterThanOrEqual(2);

  // --- Python multi-language: py-string-title-slugify ---
  await page.goto('/workspace/py-string-title-slugify');
  await expect(page.getByText('solution.py', { exact: true })).toBeVisible();
  const pyOptions = await page.getByLabel('Programming language').locator('option').allTextContents();
  expect(pyOptions).toEqual(['Python 3', 'JavaScript (Node.js)', 'Java 21']);
  await expect(page.locator('.cm-content')).toContainText('def solve():');
  const pyHl = await checkSyntaxHighlightClassesPresent(page);
  expect(pyHl.distinctColors).toBeGreaterThanOrEqual(2);

  // --- JavaScript multi-language: js-array-chunk-paginate ---
  await page.goto('/workspace/js-array-chunk-paginate');
  await expect(page.getByText('solution.js', { exact: true })).toBeVisible();
  const jsOptions = await page.getByLabel('Programming language').locator('option').allTextContents();
  expect(jsOptions).toEqual(['JavaScript (Node.js)', 'Python 3']);
  await expect(page.locator('.cm-content')).toContainText('readFileSync');
  const jsHl = await checkSyntaxHighlightClassesPresent(page);
  expect(jsHl.distinctColors).toBeGreaterThanOrEqual(2);

  // --- HTML practical: html-semantic-page-landmarks ---
  await page.goto('/workspace/html-semantic-page-landmarks');
  await expect(page.getByText('index.html').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Run Code' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Submit Solution' })).toHaveCount(0);
  const htmlIframe = page.locator('iframe[sandbox=""]');
  await expect(htmlIframe).toBeVisible();
  expect(await htmlIframe.getAttribute('sandbox')).toBe('');
  const htmlHl = await checkSyntaxHighlightClassesPresent(page);
  expect(htmlHl.distinctColors).toBeGreaterThanOrEqual(2);
  await page.getByRole('tab', { name: /Checklist/i }).click();
  await expect(page.getByText(/Self-check your markup or styles/i)).toBeVisible();

  // --- CSS practical: css-flexbox-navbar ---
  await page.goto('/workspace/css-flexbox-navbar');
  await expect(page.getByText('styles.css').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Run Code' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Submit Solution' })).toHaveCount(0);
  const cssIframe = page.locator('iframe[sandbox=""]');
  await expect(cssIframe).toBeVisible();
  const srcDocBefore = await cssIframe.getAttribute('srcdoc');
  expect(srcDocBefore).toContain('Content-Security-Policy');
  expect(srcDocBefore).toContain('class="nav"');
  await page.getByRole('tab', { name: 'Reference HTML' }).click();
  await expect(page.getByRole('region', { name: 'Read-only reference HTML markup' })).toBeVisible();
  await page.getByRole('tab', { name: 'Live Preview' }).click();
  await page.getByRole('region', { name: 'CSS3 source editor' }).locator('.cm-content').click();
  await page.keyboard.type('\n.nav { background: #fdf1ea; }');
  await expect
    .poll(async () => cssIframe.getAttribute('srcdoc'))
    .toContain('.nav { background: #fdf1ea; }');

  // --- Legacy V3: two-sum ---
  await page.goto('/workspace/two-sum');
  await expect(page.getByText('Main.java', { exact: true })).toBeVisible();
  await expect(page.locator('.cm-content')).toContainText('public class Main');
  await expect(page.locator('.cm-content')).not.toContainText('abstract class Employee');
  await expect(page.getByRole('button', { name: 'Run Code' })).toBeDisabled();

  // --- Draft restoration & Reset confirmation check on c-pointer-swap-and-sum ---
  await page.goto('/workspace/c-pointer-swap-and-sum');
  await expect(page.locator('.cm-content')).toContainText('/* c-qa-draft-marker */');
  await page.getByRole('button', { name: 'Reset starter code' }).click();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.locator('.cm-content')).toContainText('/* c-qa-draft-marker */');
  await page.getByRole('button', { name: 'Reset starter code' }).click();
  await page.getByRole('button', { name: 'Confirm Reset' }).click();
  await expect(page.locator('.cm-content')).not.toContainText('/* c-qa-draft-marker */');

  // --- No overwriting customized student code when starterHash changes ---
  await page.evaluate(() => {
    localStorage.setItem(
      'codearena:draft:v1:two-sum:java',
      JSON.stringify({
        code: '// CUSTOM_PROTECTED_STUDENT_CODE\npublic class Main {}',
        starterHash: 'deadbeef',
        isCustomized: true,
        savedAt: '2026-12-28T04:00:00.000Z',
      }),
    );
  });
  await page.goto('/workspace/two-sum');
  await expect(page.locator('.cm-content')).toContainText('CUSTOM_PROTECTED_STUDENT_CODE');
  await expect(page.getByText(/newer starter template is available, but your saved draft was kept intact/i)).toBeVisible();

  // --- Editor preferences: Font size, Word wrap, Line numbers, Theme toggle ---
  await page.getByRole('button', { name: '16', exact: true }).click();
  await page.getByRole('button', { name: 'Toggle word wrap' }).click();
  await page.getByRole('button', { name: 'Toggle line numbers' }).click();
  await page.getByRole('button', { name: 'Toggle editor theme' }).click();
  await expect(page.locator('.cm-editor')).toHaveCSS('background-color', 'rgb(24, 24, 27)');

  // Verify zero Run/Submit network calls were fired while disabled
  expect(blockedExecRequests).toEqual([]);
  expect(errors.pageErrors).toEqual([]);
  expect(errors.consoleErrors).toEqual([]);
});

test('SQL Workspace QA (Mocked SqlChallengeDetailResponse, live H2 student auth)', async ({ page }) => {
  const errors = trackErrors(page);
  await page.addInitScript(() => {
    try {
      if (window.top === window) {
        localStorage.setItem('codearena:walkthrough:v1:dismissed', '1');
      }
    } catch {
      // ignore inside strict sandboxed preview iframes
    }
  });

  // Intercept SQL challenge detail & submissions ONLY (auth & capabilities run against live H2 backend)
  await page.route('**/api/sql/challenges/sql-qa-select-students', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(MOCK_SQL_CHALLENGE),
    });
  });
  await page.route('**/api/sql/challenges/sql-qa-select-students/submissions', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: '[]',
    });
  });

  // Sign in via real local preview H2 account
  await page.goto('/auth');
  await page.getByLabel('Email Address').fill('preview-student@local.test');
  await page.getByLabel('Password', { exact: true }).fill('LocalPreview#2026');
  await page.getByRole('button', { name: 'Sign In', exact: true }).click();
  await expect(page).toHaveURL(/\/home$/);

  const authResponses = [];
  page.on('response', (res) => {
    if (res.url().includes('/api/auth/') || res.url().includes('/api/sql/')) {
      authResponses.push(`${res.status()} ${res.url()}`);
    }
  });
  await page.goto('/subjects/dbms/sql-practice/sql-qa-select-students');
  await page.waitForTimeout(1000);
  if (page.url().endsWith('/auth')) {
    throw new Error(`Unexpected /auth redirect; responses: ${JSON.stringify(authResponses)}`);
  }
  await expect(page.getByRole('heading', { name: 'List Active CSE Students' })).toBeVisible();
  await expect(page.getByText('query.sql', { exact: true })).toBeVisible();
  await expect(page.getByText('Sandbox Disabled')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Run', exact: true })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Submit', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: /Understand the starter code/i }).click();
  await expect(page.getByText(/MySQL 8.0 query matching the schema/i)).toBeVisible();
  const sqlHl = await checkSyntaxHighlightClassesPresent(page);
  expect(sqlHl.distinctColors).toBeGreaterThanOrEqual(2);

  // Edit SQL draft, save locally, reload, verify preserved
  await page.locator('.cm-content').click();
  await page.keyboard.type('\n-- sql-qa-persisted');
  await page.keyboard.press('Control+s');
  await expect(page.getByText(/Saved locally|Draft saved/)).toBeVisible();
  await page.reload();
  await expect(page.locator('.cm-content')).toContainText('-- sql-qa-persisted');

  expect(errors.pageErrors).toEqual([]);
  expect(errors.consoleErrors).toEqual([]);
});

test('Responsive Layout Matrix (1440x900, 1366x768, 768x1024, 375x812) — zero overflow or overlap', async ({ page }) => {
  test.setTimeout(120000);
  const errors = trackErrors(page);
  await page.addInitScript(() => {
    try {
      if (window.top === window) {
        localStorage.setItem('codearena:walkthrough:v1:dismissed', '1');
      }
    } catch {
      // ignore inside strict sandboxed preview iframes
    }
  });

  const viewports = [
    { name: 'desktop-1440x900', width: 1440, height: 900, mobile: false },
    { name: 'laptop-1366x768', width: 1366, height: 768, mobile: false },
    { name: 'tablet-768x1024', width: 768, height: 1024, mobile: true },
    { name: 'mobile-375x812', width: 375, height: 812, mobile: true },
  ];

  for (const vp of viewports) {
    await page.setViewportSize({ width: vp.width, height: vp.height });

    // 1. Java OOP coding workspace
    await page.goto('/workspace/java-abstract-shape-hierarchy');
    await expect(page.getByRole('heading', { name: 'Abstract Class Payroll Hierarchy' })).toBeVisible();
    await dismissWalkthroughIfOpen(page);
    const codingOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(codingOverflow, `Horizontal overflow on Java OOP at ${vp.name}`).toBeLessThanOrEqual(1);

    if (vp.mobile) {
      await page.getByRole('tab', { name: 'Code' }).click();
    }
    await expect(page.locator('.cm-editor')).toBeVisible();
    const toolbarSelector = 'section[aria-label="Code editor and output"] .border-b';
    const codingOverlaps = await checkNoToolbarOverlap(page, toolbarSelector);
    expect(codingOverlaps, `Toolbar overlap on Java OOP at ${vp.name}`).toEqual([]);

    if (vp.mobile) {
      await page.getByRole('tab', { name: 'Output' }).click();
      await expect(page.getByRole('button', { name: 'Run Code' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Run Code' })).toBeDisabled();
      await page.getByRole('tab', { name: 'Problem' }).click();
    }

    // 2. CSS practical workspace
    await page.goto('/workspace/css-flexbox-navbar');
    await expect(page.getByRole('heading', { name: 'Responsive Flexbox Navigation Bar' })).toBeVisible();
    const cssOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(cssOverflow, `Horizontal overflow on CSS at ${vp.name}`).toBeLessThanOrEqual(1);
    if (vp.mobile) {
      await page.getByRole('tab', { name: 'Editor & Preview' }).click();
    }
    const iframe = page.locator('iframe[sandbox=""]');
    await expect(iframe).toBeVisible();
    const box = await iframe.boundingBox();
    expect(box?.height ?? 0, `CSS preview usable height at ${vp.name}`).toBeGreaterThanOrEqual(120);
    const cssOverlaps = await checkNoToolbarOverlap(page, toolbarSelector);
    expect(cssOverlaps, `Toolbar overlap on CSS at ${vp.name}`).toEqual([]);
  }

  expect(errors.pageErrors).toEqual([]);
  expect(errors.consoleErrors).toEqual([]);
});
