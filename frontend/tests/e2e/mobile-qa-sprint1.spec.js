import { expect, test } from '@playwright/test';

const API_ORIGIN = 'http://localhost:8080';

const MOCK_USER = {
  id: 77,
  fullName: 'QA Student',
  username: 'qa_student',
  email: 'qa@college.edu',
  role: 'STUDENT',
  totalXp: 120,
  createdAt: '2026-12-01T10:00:00Z',
};

const MOCK_SUBJECTS = [
  {
    id: 1,
    slug: 'dsa',
    name: 'Data Structures & Algorithms',
    category: 'Core CS',
    description: 'Arrays, trees, graphs, and DP.',
    displayOrder: 1,
    publishedProblemCount: 60,
  },
  {
    id: 2,
    slug: 'java',
    name: 'Java',
    category: 'Programming',
    description: 'OOP and core Java.',
    displayOrder: 2,
    publishedProblemCount: 20,
  },
];

const MOCK_JAVA_OOP_PROBLEM = {
  id: 201,
  slug: 'java-abstract-shape-hierarchy',
  title: 'Abstract Class Payroll Hierarchy',
  difficulty: 'MEDIUM',
  xpReward: 20,
  subjectSlug: 'java',
  subjectName: 'Java',
  problemType: 'OOP_CLASS',
  acceptedLanguages: ['java'],
  statement: 'Implement Employee subclasses FullTime and PartTime.',
  constraints: 'Valid positive numeric inputs.',
  inputFormat: 'One line per employee.',
  outputFormat: 'Formatted salary.',
  starterTemplates: {
    java: Array.from(
      { length: 48 },
      (_, i) =>
        i === 0
          ? 'import java.util.*;'
          : i === 2
            ? 'abstract class Employee {'
            : i === 3
              ? '    abstract double calculatePay();'
              : i === 4
                ? '}'
                : i === 45
                  ? 'public class Main { public static void main(String[] args) {} }'
                  : `// line ${i + 1}: payroll hierarchy implementation detail with realistic length`,
    ).join('\n'),
  },
  sampleTestCases: [],
};

function makeSimpleProblem(slug, title, language, starter) {
  return {
    id: Math.floor(Math.random() * 10000) + 300,
    slug,
    title,
    difficulty: 'EASY',
    xpReward: 10,
    subjectSlug: language,
    subjectName: language.toUpperCase(),
    acceptedLanguages: [language],
    statement: `Solve ${title}.`,
    constraints: 'Standard constraints.',
    inputFormat: 'stdin',
    outputFormat: 'stdout',
    starterTemplates: { [language]: starter },
    sampleTestCases: [],
  };
}

const MOCK_PROBLEMS_BY_SLUG = {
  'java-abstract-shape-hierarchy': MOCK_JAVA_OOP_PROBLEM,
  'c-pointer-swap-and-sum': makeSimpleProblem(
    'c-pointer-swap-and-sum',
    'Swap Two Integers Using Pointers',
    'c',
    '#include <stdio.h>\nint main() { return 0; }\n',
  ),
  'cpp-vector-unique-sort': makeSimpleProblem(
    'cpp-vector-unique-sort',
    'Deduplicate and Sort Using STL Vector',
    'cpp',
    '#include <vector>\n#include <iostream>\nint main() { return 0; }\n',
  ),
  'py-list-comprehension-filter': makeSimpleProblem(
    'py-list-comprehension-filter',
    'Squares of Even Numbers via Comprehension',
    'python',
    'import sys\ndef solve():\n    data = sys.stdin.read().strip().split()\n    print(data)\nsolve()\n',
  ),
  'js-array-pipeline-reduce': makeSimpleProblem(
    'js-array-pipeline-reduce',
    'Transform & Aggregate Using Reduce',
    'javascript',
    "const fs = require('fs');\nconst input = fs.readFileSync(0, 'utf8').trim();\nconsole.log(input);\n",
  ),
  'two-sum': makeSimpleProblem(
    'two-sum',
    'Two Sum',
    'java',
    'import java.util.*;\npublic class Main { public static void main(String[] args) {} }\n',
  ),
  'html-responsive-pricing-table': {
    id: 401,
    slug: 'html-responsive-pricing-table',
    title: 'Accessible Plan Comparison Matrix Table',
    difficulty: 'EASY',
    xpReward: 10,
    subjectSlug: 'html',
    subjectName: 'HTML',
    problemType: 'PRACTICAL_FRONTEND',
    acceptedLanguages: ['html'],
    statement: 'Build a semantic accessible pricing table.',
    outputFormat: 'Use table, thead, tbody, scope attributes.',
    starterTemplates: {
      html: '<section class="pricing"><h1>Plans</h1><table><thead><tr><th>Plan</th><th>Price</th></tr></thead><tbody><tr><td>Free</td><td>$0</td></tr></tbody></table></section>',
    },
    sampleTestCases: [],
  },
  'css-responsive-sidebar-layout': {
    id: 402,
    slug: 'css-responsive-sidebar-layout',
    title: 'Responsive Sidebar and Main Grid Layout',
    difficulty: 'MEDIUM',
    xpReward: 20,
    subjectSlug: 'css',
    subjectName: 'CSS',
    problemType: 'PRACTICAL_FRONTEND',
    acceptedLanguages: ['css'],
    statement: 'Create a responsive sidebar and main content grid.',
    outputFormat: 'Mobile-first stacked grid; Two-column layout on wider screens.',
    previewHtml:
      '<div class="doc-shell"><aside class="sidebar">Sidebar Navigation</aside><main class="main">Documentation Main Area</main></div>',
    starterTemplates: {
      css: '.doc-shell { display: grid; gap: 12px; }\n.sidebar, .main { border: 1px solid #d6d3d1; border-radius: 8px; padding: 16px; }',
    },
    sampleTestCases: [],
  },
};

function createStatefulRefreshServer() {
  let tokenCounter = 1;
  let currentToken = null;
  let browserCookieJarToken = null; // Simulates HttpOnly cookie jar shared across tabs in same BrowserContext
  let familyRevoked = false;
  let activeRefreshCount = 0;
  let maxConcurrentRefreshes = 0;
  const refreshLog = [];
  const reuseDetected = [];
  let failNextRefreshStatus = null;

  return {
    issueInitial() {
      familyRevoked = false;
      currentToken = `rt-${tokenCounter++}`;
      browserCookieJarToken = currentToken;
      return currentToken;
    },
    revokeFamily() {
      familyRevoked = true;
      currentToken = null;
    },
    setFailNextRefresh(status) {
      failNextRefreshStatus = status;
    },
    getMetrics() {
      return {
        currentToken,
        familyRevoked,
        maxConcurrentRefreshes,
        refreshLog: [...refreshLog],
        reuseDetected: [...reuseDetected],
      };
    },
    async handleRefresh(route) {
      // Capture cookie value at REQUEST ARRIVAL (before async delay) so true concurrency
      // causes stale-token replay and family reuse revocation just like RefreshTokenService.java.
      const cookieHeader = route.request().headers().cookie || '';
      const match = cookieHeader.match(/codearena_refresh_token=([^;]+)/);
      const presented = match ? match[1] : browserCookieJarToken;

      activeRefreshCount += 1;
      maxConcurrentRefreshes = Math.max(maxConcurrentRefreshes, activeRefreshCount);
      try {
        // Small async delay to widen any concurrency race window deterministically
        await new Promise((r) => setTimeout(r, 80));

        if (failNextRefreshStatus) {
          const status = failNextRefreshStatus;
          failNextRefreshStatus = null;
          refreshLog.push({ outcome: `forced-${status}` });
          await route.fulfill({
            status,
            contentType: 'application/json',
            headers: {
              'Access-Control-Allow-Origin': 'http://127.0.0.1:4173',
              'Access-Control-Allow-Credentials': 'true',
            },
            body: JSON.stringify({ status, message: `Forced error ${status}` }),
          });
          return;
        }

        if (!presented || familyRevoked || presented !== currentToken) {
          if (presented && presented !== currentToken) {
            reuseDetected.push({ presented, expected: currentToken });
            familyRevoked = true;
            currentToken = null;
          }
          browserCookieJarToken = null;
          refreshLog.push({ presented, outcome: '401-revoked' });
          await route.fulfill({
            status: 401,
            contentType: 'application/json',
            headers: {
              'Access-Control-Allow-Origin': 'http://127.0.0.1:4173',
              'Access-Control-Allow-Credentials': 'true',
              'Set-Cookie': 'codearena_refresh_token=; Path=/api/auth; Max-Age=0; HttpOnly; SameSite=Lax',
            },
            body: JSON.stringify({
              status: 401,
              error: 'Unauthorized',
              message: 'Refresh session has been revoked. Please sign in again.',
            }),
          });
          return;
        }

        const nextToken = `rt-${tokenCounter++}`;
        currentToken = nextToken;
        browserCookieJarToken = nextToken;
        refreshLog.push({ presented, issued: nextToken, outcome: '200-rotated' });

        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          headers: {
            'Access-Control-Allow-Origin': 'http://127.0.0.1:4173',
            'Access-Control-Allow-Credentials': 'true',
            'Set-Cookie': `codearena_refresh_token=${nextToken}; Path=/api/auth; Max-Age=604800; HttpOnly; SameSite=Lax`,
          },
          body: JSON.stringify({
            accessToken: `jwt-${nextToken}`,
            tokenType: 'Bearer',
            expiresInMs: 900000,
            user: MOCK_USER,
          }),
        });
      } finally {
        activeRefreshCount -= 1;
      }
    },
  };
}

async function installCommonMocks(context, { refreshServer, solvesTotal = 0, onSolvesRequest } = {}) {
  const solvesItems = Array.from({ length: solvesTotal }, (_, i) => ({
    problemSlug: i < 2 ? `dsa-p-${i}` : `other-p-${i}`,
    problemTitle: `Problem ${i}`,
    subjectSlug: i < 2 ? 'dsa' : 'java',
    subjectName: i < 2 ? 'Data Structures & Algorithms' : 'Java',
    difficulty: 'EASY',
    language: 'java',
    xpAwarded: 10,
    solvedAt: '2026-12-10T10:00:00Z',
  }));

  await context.route('**/*', async (route) => {
    const reqUrl = route.request().url();
    const method = route.request().method();

    if (reqUrl.startsWith('https://fonts.googleapis.com') || reqUrl.startsWith('https://fonts.gstatic.com')) {
      await route.fulfill({ status: 200, contentType: 'text/css', body: '' });
      return;
    }

    if (!reqUrl.startsWith(API_ORIGIN)) {
      if (reqUrl.startsWith('http://127.0.0.1:4173')) {
        await route.continue();
      } else {
        await route.abort();
      }
      return;
    }

    const url = new URL(reqUrl);
    const corsHeaders = {
      'Access-Control-Allow-Origin': 'http://127.0.0.1:4173',
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type, X-Requested-With, Accept',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    };

    if (method === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: corsHeaders });
      return;
    }

    const json = (status, body, extraHeaders = {}) =>
      route.fulfill({
        status,
        contentType: 'application/json',
        headers: { ...corsHeaders, ...extraHeaders },
        body: JSON.stringify(body),
      });

    if (url.pathname === '/api/auth/login' && method === 'POST') {
      const tok = refreshServer.issueInitial();
      await json(
        200,
        {
          accessToken: `jwt-${tok}`,
          tokenType: 'Bearer',
          expiresInMs: 900000,
          user: MOCK_USER,
        },
        {
          'Set-Cookie': `codearena_refresh_token=${tok}; Path=/api/auth; Max-Age=604800; HttpOnly; SameSite=Lax`,
        },
      );
      return;
    }

    if (url.pathname === '/api/auth/refresh' && method === 'POST') {
      await refreshServer.handleRefresh(route);
      return;
    }

    if (url.pathname === '/api/auth/logout' && method === 'POST') {
      refreshServer.revokeFamily();
      await json(
        200,
        { message: 'Signed out successfully.' },
        {
          'Set-Cookie': 'codearena_refresh_token=; Path=/api/auth; Max-Age=0; HttpOnly; SameSite=Lax',
        },
      );
      return;
    }

    if (url.pathname === '/api/users/me') {
      await json(200, MOCK_USER);
      return;
    }

    if (url.pathname === '/api/users/me/stats') {
      await json(200, {
        totalXp: 120,
        solvedCount: solvesTotal,
        totalSubmissions: solvesTotal,
        acceptedSubmissions: solvesTotal,
        accuracyPercent: 100,
        rank: 1,
        difficultyBreakdown: { easy: solvesTotal, medium: 0, hard: 0 },
        subjectProgress: [],
      });
      return;
    }

    if (url.pathname === '/api/users/me/solves') {
      const pageNum = Number(url.searchParams.get('page') ?? 0);
      const size = Number(url.searchParams.get('size') ?? 10);
      onSolvesRequest?.({ page: pageNum, size });
      if (size < 1 || size > 50) {
        await json(400, {
          status: 400,
          error: 'Bad Request',
          message: 'Page size must be between 1 and 50.',
        });
        return;
      }
      const start = pageNum * size;
      const slice = solvesItems.slice(start, start + size);
      const totalPages = Math.ceil(solvesItems.length / size);
      await json(200, {
        items: slice,
        page: pageNum,
        size,
        totalElements: solvesItems.length,
        totalPages,
        hasNext: pageNum + 1 < totalPages,
        hasPrevious: pageNum > 0,
      });
      return;
    }

    if (url.pathname === '/api/subjects') {
      await json(200, MOCK_SUBJECTS);
      return;
    }

    if (url.pathname === '/api/subjects/dsa/problems') {
      await json(200, [
        { id: 1, slug: 'dsa-p-0', title: 'DSA Problem 0', difficulty: 'EASY', xpReward: 10, subjectSlug: 'dsa', subjectName: 'Data Structures & Algorithms' },
        { id: 2, slug: 'dsa-p-1', title: 'DSA Problem 1', difficulty: 'EASY', xpReward: 10, subjectSlug: 'dsa', subjectName: 'Data Structures & Algorithms' },
        { id: 3, slug: 'dsa-p-2', title: 'DSA Problem 2', difficulty: 'MEDIUM', xpReward: 20, subjectSlug: 'dsa', subjectName: 'Data Structures & Algorithms' },
      ]);
      return;
    }

    if (url.pathname.endsWith('/topics')) {
      await json(200, []);
      return;
    }

    if (url.pathname === '/api/execution/capabilities') {
      await json(200, {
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
        unavailableReason: 'Remote code execution is currently disabled in this environment.',
      });
      return;
    }

    if (url.pathname.startsWith('/api/problems/')) {
      const slug = url.pathname.replace('/api/problems/', '').split('/')[0];
      if (url.pathname.endsWith('/submissions')) {
        await json(200, []);
        return;
      }
      const found = MOCK_PROBLEMS_BY_SLUG[slug];
      if (found) {
        await json(200, found);
        return;
      }
    }

    if (url.pathname === '/api/notifications/unread-count') {
      await json(200, { unreadCount: 2 });
      return;
    }

    if (url.pathname === '/api/notifications' || url.pathname === '/api/announcements') {
      await json(200, {
        items: [
          {
            id: 901,
            type: 'MAINTENANCE',
            title: 'CodeArena Announcement: Testing',
            message: 'Scheduled beta maintenance check for mobile responsiveness.',
            createdAt: '2026-12-14T13:49:00Z',
            read: false,
          },
        ],
        page: 0,
        size: 6,
        totalElements: 1,
        totalPages: 1,
        hasNext: false,
        hasPrevious: false,
      });
      return;
    }

    await json(200, {});
  });
}

test('BUG-01: Subject page paginates /api/users/me/solves with size<=50 across 65 solved items', async ({
  context,
}) => {
  const refreshServer = createStatefulRefreshServer();
  const solvesCalls = [];
  await installCommonMocks(context, {
    refreshServer,
    solvesTotal: 65,
    onSolvesRequest: (call) => solvesCalls.push(call),
  });

  const page = await context.newPage();
  await page.setViewportSize({ width: 375, height: 667 });

  await page.goto('/auth?mode=signin');
  await page.getByLabel('Email Address').fill('qa@college.edu');
  await page.getByLabel('Password', { exact: true }).fill('StrongPass123!');
  await page.getByRole('button', { name: 'Sign In', exact: true }).click();
  await expect(page).toHaveURL(/\/home$/);

  await page.goto('/subjects/dsa');
  await expect(page.getByText('2/3 Solved')).toBeVisible();
  expect(solvesCalls.length).toBe(2);
  expect(solvesCalls.every((c) => c.size >= 1 && c.size <= 50)).toBe(true);
  expect(solvesCalls).toEqual([
    { page: 0, size: 50 },
    { page: 1, size: 50 },
  ]);
});

test('BUG-02: Auth signup inputs are visible, clickable, and unobstructed at 360x800 and 375x667', async ({
  context,
}) => {
  const refreshServer = createStatefulRefreshServer();
  await installCommonMocks(context, { refreshServer });

  const page = await context.newPage();
  for (const vp of [
    { width: 360, height: 800 },
    { width: 375, height: 667 },
  ]) {
    await page.setViewportSize(vp);
    await page.goto('/auth?mode=signup');

    // Immediately verify no decorative overlay blocks pointer events
    const overlaysWithPointerEvents = await page.evaluate(() =>
      Array.from(document.querySelectorAll('[data-testid="box-reveal-overlay"]')).filter(
        (el) => window.getComputedStyle(el).pointerEvents !== 'none',
      ).length,
    );
    expect(overlaysWithPointerEvents).toBe(0);

    // Wait for reveal fallback to settle and confirm all fields are visible & fillable
    await page.waitForTimeout(700);
    await expect(page.getByTestId('box-reveal-overlay')).toHaveCount(0);

    const confirmInput = page.locator('#auth-confirm-password');
    await expect(confirmInput).toBeVisible();
    await confirmInput.click();
    await confirmInput.fill('StrongPass123!');
    await expect(confirmInput).toHaveValue('StrongPass123!');
  }
});

test('BUG-03: Mobile CodeMirror editor caps height and keeps symbol bar reachable across languages & viewports', async ({
  context,
}) => {
  const refreshServer = createStatefulRefreshServer();
  await installCommonMocks(context, { refreshServer });

  const page = await context.newPage();
  await page.addInitScript(() => {
    try {
      if (window.top === window) localStorage.setItem('codearena:walkthrough:v1:dismissed', '1');
    } catch {
      // ignore
    }
  });

  // Check Java OOP across all requested viewports + simulated keyboard height
  for (const vp of [
    { width: 360, height: 800, mobile: true, maxEditorH: 382 },
    { width: 375, height: 667, mobile: true, maxEditorH: 312 },
    { width: 390, height: 844, mobile: true, maxEditorH: 382 },
    { width: 412, height: 915, mobile: true, maxEditorH: 382 },
    { width: 768, height: 1024, mobile: true, maxEditorH: 382 },
    { width: 375, height: 380, mobile: true, maxEditorH: 185 },
    { width: 1366, height: 768, mobile: false, maxEditorH: 768 },
  ]) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto('/workspace/java-abstract-shape-hierarchy');
    if (vp.mobile) {
      await page.getByRole('tab', { name: 'Code' }).click();
    }
    const editor = page.locator('.cm-editor').first();
    await expect(editor).toBeVisible();
    const box = await editor.boundingBox();
    expect(box.height, `Java OOP editor height at ${vp.width}x${vp.height}`).toBeLessThanOrEqual(
      vp.maxEditorH,
    );

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow, `No doc overflow at ${vp.width}x${vp.height}`).toBeLessThanOrEqual(1);

    if (vp.mobile) {
      const symbolBar = page.locator('[aria-label="Quick code symbols"]');
      await expect(symbolBar).toBeVisible();
      // Internal vertical scroll must work for the 48-line Java file
      const canScrollInternally = await page.evaluate(() => {
        const scroller = document.querySelector('.cm-scroller');
        return scroller ? scroller.scrollHeight > scroller.clientHeight : false;
      });
      expect(canScrollInternally, `Internal scroll at ${vp.width}x${vp.height}`).toBe(true);
    }
  }

  // Spot-check C, C++, Python, JavaScript, and DSA at 375x667
  for (const slug of [
    'c-pointer-swap-and-sum',
    'cpp-vector-unique-sort',
    'py-list-comprehension-filter',
    'js-array-pipeline-reduce',
    'two-sum',
  ]) {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto(`/workspace/${slug}`);
    await page.getByRole('tab', { name: 'Code' }).click();
    const box = await page.locator('.cm-editor').first().boundingBox();
    expect(box.height, `${slug} height at 375x667`).toBeLessThanOrEqual(325);
  }
});

test('BUG-04: HTML/CSS practical preview keeps empty sandbox, strict CSP, and viewport meta tag', async ({
  context,
}) => {
  const refreshServer = createStatefulRefreshServer();
  await installCommonMocks(context, { refreshServer });

  const page = await context.newPage();
  await page.addInitScript(() => {
    try {
      if (window.top === window) localStorage.setItem('codearena:walkthrough:v1:dismissed', '1');
    } catch {
      // ignore
    }
  });

  for (const slug of ['html-responsive-pricing-table', 'css-responsive-sidebar-layout']) {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto(`/workspace/${slug}`);
    await page.getByRole('tab', { name: 'Editor & Preview' }).click();
    const iframe = page.locator('iframe[sandbox=""]');
    await expect(iframe).toBeVisible();
    expect(await iframe.getAttribute('sandbox')).toBe('');
    const srcDoc = await iframe.getAttribute('srcdoc');
    expect(srcDoc).toContain('name="viewport" content="width=device-width, initial-scale=1"');
    expect(srcDoc).toContain("default-src 'none'; style-src 'unsafe-inline'; img-src data:;");
    expect(srcDoc).not.toMatch(/<script/i);
    const box = await iframe.boundingBox();
    expect(box.width).toBeGreaterThanOrEqual(320);
  }
});

test('BUG-05: Notifications popover stays inside viewport at 360px, 375px, 390px and closes on Escape', async ({
  context,
}) => {
  const refreshServer = createStatefulRefreshServer();
  await installCommonMocks(context, { refreshServer });

  const page = await context.newPage();
  await page.goto('/auth?mode=signin');
  await page.getByLabel('Email Address').fill('qa@college.edu');
  await page.getByLabel('Password', { exact: true }).fill('StrongPass123!');
  await page.getByRole('button', { name: 'Sign In', exact: true }).click();
  await expect(page).toHaveURL(/\/home$/);

  for (const vp of [
    { width: 360, height: 800 },
    { width: 375, height: 667 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(vp);
    await page.getByRole('button', { name: /Notifications/i }).click();
    const dialog = page.getByRole('dialog', { name: 'Notifications' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText('CodeArena Announcement: Testing')).toBeVisible();
    await expect(dialog.getByRole('link', { name: 'View All Notifications' })).toBeVisible();

    const box = await dialog.boundingBox();
    expect(box.x, `Left edge at ${vp.width}px`).toBeGreaterThanOrEqual(8);
    expect(box.x + box.width, `Right edge at ${vp.width}px`).toBeLessThanOrEqual(vp.width - 8);

    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
  }
});

test('BUG-06: Multi-tab concurrent refresh (2 & 3 tabs), transient 503, revoked 401, and cross-tab sign out', async ({
  context,
}) => {
  const refreshServer = createStatefulRefreshServer();
  await installCommonMocks(context, { refreshServer, solvesTotal: 2 });

  // 1. Sign in on Tab 1
  const tab1 = await context.newPage();
  await tab1.goto('/auth?mode=signin');
  await tab1.getByLabel('Email Address').fill('qa@college.edu');
  await tab1.getByLabel('Password', { exact: true }).fill('StrongPass123!');
  await tab1.getByRole('button', { name: 'Sign In', exact: true }).click();
  await expect(tab1).toHaveURL(/\/home$/);

  // 2. Open Tab 2 and Tab 3 simultaneously (3 tabs navigating protected routes with cold in-memory token)
  const [tab2, tab3] = await Promise.all([context.newPage(), context.newPage()]);
  await Promise.all([
    tab2.goto('/subjects/dsa'),
    tab3.goto('/home'),
  ]);

  await expect(tab2.getByText('2/3 Solved')).toBeVisible();
  await expect(tab3.getByText('Welcome back,')).toBeVisible();

  const metricsAfterThreeTabs = refreshServer.getMetrics();
  expect(metricsAfterThreeTabs.maxConcurrentRefreshes).toBe(1);
  expect(metricsAfterThreeTabs.reuseDetected).toEqual([]);
  expect(metricsAfterThreeTabs.familyRevoked).toBe(false);

  // 3. Transient 503 refresh failure must NOT clear session hint across tabs
  refreshServer.setFailNextRefresh(503);
  const tab4 = await context.newPage();
  await tab4.goto('/home');
  const hintAfter503 = await tab4.evaluate(() => localStorage.getItem('codearena_session_hint'));
  expect(hintAfter503).toBe('1');
  await tab4.close();

  // 4. Sign out in Tab 1 clears session across Tab 2 & Tab 3
  await tab1.setViewportSize({ width: 1366, height: 768 });
  await tab1.getByRole('button', { name: 'Sign Out' }).click();
  await expect(tab1).toHaveURL(/\/$/);
  await expect.poll(async () => tab2.evaluate(() => localStorage.getItem('codearena_session_hint'))).toBeNull();
  await expect(tab3.getByRole('link', { name: 'Sign In to Track XP' })).toBeVisible();

  // 5. Re-sign in, then simulate genuinely expired/revoked refresh token -> clears session cleanly
  await tab1.goto('/auth?mode=signin');
  await tab1.getByLabel('Email Address').fill('qa@college.edu');
  await tab1.getByLabel('Password', { exact: true }).fill('StrongPass123!');
  await tab1.getByRole('button', { name: 'Sign In', exact: true }).click();
  await expect(tab1).toHaveURL(/\/home$/);

  refreshServer.revokeFamily();
  const tab5 = await context.newPage();
  await tab5.goto('/home');
  await expect.poll(async () => tab5.evaluate(() => localStorage.getItem('codearena_session_hint'))).toBeNull();
  await expect(tab5.getByRole('link', { name: 'Sign In to Track XP' })).toBeVisible();

  await tab2.close();
  await tab3.close();
  await tab5.close();
});

test('Forgot Password OTP flow: send code, enter OTP, reset password, and return to sign in', async ({
  context,
}) => {
  const refreshServer = createStatefulRefreshServer();
  let resetPayload = null;
  await installCommonMocks(context, { refreshServer });
  await context.route('**/api/auth/forgot-password', async (route) => {
    const body = route.request().postDataJSON();
    if (body?.email === 'missing@college.edu') {
      await route.fulfill({
        status: 404,
        contentType: 'application/json',
        headers: {
          'Access-Control-Allow-Origin': 'http://127.0.0.1:4173',
          'Access-Control-Allow-Credentials': 'true',
        },
        body: JSON.stringify({
          status: 404,
          error: 'Not Found',
          message:
            'No CodeArena account was found with this email address. Please sign up first to create an account.',
        }),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: {
        'Access-Control-Allow-Origin': 'http://127.0.0.1:4173',
        'Access-Control-Allow-Credentials': 'true',
      },
      body: JSON.stringify({
        message: "We've sent a 6-digit verification code from CodeArena to your email address.",
        expiresInSeconds: 600,
        resendCooldownSeconds: 60,
      }),
    });
  });
  await context.route('**/api/auth/reset-password', async (route) => {
    resetPayload = route.request().postDataJSON();
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: {
        'Access-Control-Allow-Origin': 'http://127.0.0.1:4173',
        'Access-Control-Allow-Credentials': 'true',
      },
      body: JSON.stringify({
        message:
          'Your password has been reset successfully. You can now sign in with your new password.',
      }),
    });
  });

  const page = await context.newPage();
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto('/auth?mode=signin');
  await page.getByRole('button', { name: 'Forgot password?' }).click();
  await expect(page.getByRole('heading', { name: 'Reset your password' })).toBeVisible();

  await page.getByLabel('Registered Email Address').fill('missing@college.edu');
  await page.getByRole('button', { name: 'Send Verification Code' }).click();
  await expect(page.getByRole('alert')).toContainText('No CodeArena account was found');
  await expect(page.getByRole('button', { name: 'Create an account' })).toBeVisible();

  await page.getByLabel('Registered Email Address').fill('qa@college.edu');
  await page.getByRole('button', { name: 'Send Verification Code' }).click();
  await expect(page.getByLabel('6-Digit Verification Code (OTP)')).toBeVisible();

  await page.getByLabel('6-Digit Verification Code (OTP)').fill('482910');
  await page.getByLabel('New Password', { exact: true }).fill('NewStrongPass123!');
  await page.getByLabel('Confirm New Password', { exact: true }).fill('NewStrongPass123!');
  await page.getByRole('button', { name: 'Reset Password' }).click();

  await expect(page.getByText('Password Reset Successful')).toBeVisible();
  expect(resetPayload).toEqual({
    email: 'qa@college.edu',
    otp: '482910',
    newPassword: 'NewStrongPass123!',
  });

  await page.getByRole('button', { name: 'Sign In with New Password' }).click();
  await expect(page.getByRole('heading', { name: 'Sign in to CodeArena' })).toBeVisible();
});
