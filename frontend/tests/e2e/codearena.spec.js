import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

const SCREENSHOT_DIR =
  'C:/Users/aryan/.gemini/antigravity/brain/eae7df1c-f2d7-47b0-a638-ccb028b67613/scratch/playwright-screenshots';

const MOCK_SUBJECTS = [
  {
    id: 1,
    slug: 'dsa',
    name: 'Data Structures & Algorithms',
    category: 'Core CS',
    description: 'Master arrays, hashing, stacks, sorting, and binary search.',
    displayOrder: 1,
    publishedProblemCount: 5,
  },
  {
    id: 2,
    slug: 'java',
    name: 'Java',
    category: 'Programming',
    description: 'Practice Java syntax, string manipulation, arrays, and OOP.',
    displayOrder: 2,
    publishedProblemCount: 5,
  },
  {
    id: 5,
    slug: 'python',
    name: 'Python',
    category: 'Programming',
    description: 'Develop clean problem-solving scripts in Python 3.',
    displayOrder: 5,
    publishedProblemCount: 0,
  },
  {
    id: 6,
    slug: 'html',
    name: 'HTML',
    category: 'Web',
    description: 'Structure semantic, accessible web documents.',
    displayOrder: 6,
    publishedProblemCount: 0,
  },
  {
    id: 9,
    slug: 'dbms',
    name: 'Database Management Systems',
    category: 'Core CS',
    description: 'Learn relational schemas, SQL queries, and indexing.',
    displayOrder: 9,
    publishedProblemCount: 0,
  },
];

const MOCK_DSA_PROBLEMS = [
  {
    id: 1,
    slug: 'two-sum',
    title: 'Two Sum',
    difficulty: 'EASY',
    xpReward: 10,
    subjectSlug: 'dsa',
    subjectName: 'Data Structures & Algorithms',
  },
  {
    id: 3,
    slug: 'maximum-subarray-sum',
    title: 'Maximum Subarray Sum',
    difficulty: 'MEDIUM',
    xpReward: 20,
    subjectSlug: 'dsa',
    subjectName: 'Data Structures & Algorithms',
  },
];

const MOCK_PROBLEM_DETAIL = {
  id: 1,
  slug: 'two-sum',
  title: 'Two Sum',
  difficulty: 'EASY',
  xpReward: 10,
  subjectSlug: 'dsa',
  subjectName: 'Data Structures & Algorithms',
  statement:
    'Given an array of integers nums and an integer target, print the 0-based indices of two distinct numbers adding up to target.',
  constraints: '2 <= n <= 10^4; Exactly one valid pair exists.',
  inputFormat: 'Line 1: n target. Line 2: n integers.',
  outputFormat: 'Two space-separated indices.',
  sampleInput: '4 9\n2 7 11 15',
  sampleOutput: '0 1',
  sampleTestCases: [
    {
      id: 10,
      orderIndex: 1,
      inputData: '4 9\n2 7 11 15',
      expectedOutput: '0 1',
    },
  ],
};

const MOCK_USER = {
  id: 42,
  fullName: 'Rohan Sharma',
  username: 'rohan_cs25',
  email: 'rohan@college.edu',
  role: 'STUDENT',
  totalXp: 30,
  createdAt: '2026-12-01T10:00:00Z',
};

const MOCK_PROFILE_STATS = {
  totalXp: 30,
  solvedCount: 2,
  totalSubmissions: 4,
  acceptedSubmissions: 2,
  accuracyPercent: 50.0,
  rank: 1,
  difficultyBreakdown: {
    easy: 1,
    medium: 1,
    hard: 0,
  },
  subjectProgress: [
    {
      subjectSlug: 'dsa',
      subjectName: 'Data Structures & Algorithms',
      solvedCount: 1,
      totalProblems: 5,
    },
    {
      subjectSlug: 'java',
      subjectName: 'Java',
      solvedCount: 1,
      totalProblems: 5,
    },
  ],
};

const MOCK_SUBMISSIONS = [
  {
    id: 101,
    problemSlug: 'two-sum',
    problemTitle: 'Two Sum',
    subjectSlug: 'dsa',
    subjectName: 'Data Structures & Algorithms',
    language: 'java',
    verdict: 'ACCEPTED',
    executionTimeMs: 22,
    memoryUsedKb: 4096,
    xpAwarded: 10,
    createdAt: '2026-12-10T10:00:00Z',
  },
];

const MOCK_SOLVES = [
  {
    problemSlug: 'two-sum',
    problemTitle: 'Two Sum',
    subjectSlug: 'dsa',
    subjectName: 'Data Structures & Algorithms',
    difficulty: 'EASY',
    language: 'java',
    xpAwarded: 10,
    solvedAt: '2026-12-10T10:00:00Z',
  },
];

async function installApiMocks(page, overrides = {}) {
  let runCalls = 0;
  let submitCalls = 0;
  const externalFontUrls = [];
  const unexpectedExternalUrls = [];

  await page.route('**/*', async (route) => {
    const reqUrl = route.request().url();
    const method = route.request().method();

    if (reqUrl.startsWith('https://fonts.googleapis.com') || reqUrl.startsWith('https://fonts.gstatic.com')) {
      externalFontUrls.push(reqUrl);
      await route.fulfill({ status: 200, contentType: 'text/css', body: '' });
      return;
    }

    if (!reqUrl.startsWith('http://127.0.0.1:4173') && !reqUrl.startsWith('http://localhost:8080')) {
      unexpectedExternalUrls.push(`${method} ${reqUrl}`);
      await route.abort();
      return;
    }

    if (!reqUrl.startsWith('http://localhost:8080')) {
      await route.continue();
      return;
    }

    const url = new URL(reqUrl);
    const pathname = url.pathname;

    if (overrides.handler) {
      const handled = await overrides.handler(route, pathname, url, method);
      if (handled) return;
    }

    if (pathname === '/api/health') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ status: 'UP', message: 'CodeArena backend is running' }),
      });
      return;
    }

    if (pathname === '/api/subjects') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(MOCK_SUBJECTS),
      });
      return;
    }

    if (pathname === '/api/subjects/dsa/problems') {
      const diff = (url.searchParams.get('difficulty') || '').toUpperCase();
      const filtered = diff ? MOCK_DSA_PROBLEMS.filter((p) => p.difficulty === diff) : MOCK_DSA_PROBLEMS;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(filtered),
      });
      return;
    }

    if (pathname === '/api/subjects/html/problems' || pathname === '/api/subjects/python/problems') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([]),
      });
      return;
    }

    if (pathname === '/api/problems/two-sum') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(MOCK_PROBLEM_DETAIL),
      });
      return;
    }

    if (pathname === '/api/problems/two-sum/submissions') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(
          MOCK_SUBMISSIONS.map((item) => ({
            id: item.id,
            problemSlug: item.problemSlug,
            language: item.language,
            verdict: item.verdict,
            executionTimeMs: item.executionTimeMs,
            memoryUsedKb: item.memoryUsedKb,
            xpAwarded: item.xpAwarded,
            createdAt: item.createdAt,
          })),
        ),
      });
      return;
    }

    if (pathname === '/api/problems/two-sum/run' && method === 'POST') {
      runCalls += 1;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          problemSlug: 'two-sum',
          language: 'java',
          overallVerdict: 'ACCEPTED',
          passedCount: 1,
          totalCount: 1,
          executionTimeMs: 14,
          memoryUsedKb: 2048,
          compileError: null,
          sampleResults: [
            {
              testCaseId: 10,
              orderIndex: 1,
              inputData: '4 9\n2 7 11 15',
              expectedOutput: '0 1',
              actualOutput: '0 1',
              verdict: 'ACCEPTED',
              stderr: null,
              executionTimeMs: 14,
              memoryUsedKb: 2048,
            },
          ],
        }),
      });
      return;
    }

    if (pathname === '/api/problems/two-sum/submit' && method === 'POST') {
      submitCalls += 1;
      await route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify({
          status: 503,
          error: 'Service Unavailable',
          message: 'Code execution is currently unavailable in mock mode (Judge0 execution is disabled).',
        }),
      });
      return;
    }

    if (pathname === '/api/leaderboard') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          items: [
            {
              rank: 1,
              username: 'rohan_cs25',
              fullName: 'Rohan Sharma',
              totalXp: 30,
              solvedCount: 2,
            },
          ],
          page: 0,
          size: 5,
          totalElements: 1,
          totalPages: 1,
          hasNext: false,
          hasPrevious: false,
        }),
      });
      return;
    }

    if (pathname === '/api/auth/login' && method === 'POST') {
      const payload = route.request().postDataJSON();
      if (payload?.password === 'wrong-pass') {
        await route.fulfill({
          status: 401,
          contentType: 'application/json',
          body: JSON.stringify({
            status: 401,
            error: 'Unauthorized',
            message: 'Invalid email or password.',
          }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          accessToken: 'mock.jwt.token',
          tokenType: 'Bearer',
          expiresInMs: 86400000,
          user: MOCK_USER,
        }),
      });
      return;
    }

    if (pathname === '/api/users/me') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(MOCK_USER),
      });
      return;
    }

    if (pathname === '/api/users/me/stats') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(MOCK_PROFILE_STATS),
      });
      return;
    }

    if (pathname === '/api/users/me/submissions') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          items: MOCK_SUBMISSIONS,
          page: 0,
          size: 10,
          totalElements: 1,
          totalPages: 1,
          hasNext: false,
          hasPrevious: false,
        }),
      });
      return;
    }

    if (pathname === '/api/users/me/solves') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          items: MOCK_SOLVES,
          page: 0,
          size: 10,
          totalElements: 1,
          totalPages: 1,
          hasNext: false,
          hasPrevious: false,
        }),
      });
      return;
    }

    await route.fulfill({
      status: 404,
      contentType: 'application/json',
      body: JSON.stringify({ status: 404, error: 'Not Found', message: `Unhandled mock: ${pathname}` }),
    });
  });

  return {
    getCounts: () => ({ runCalls, submitCalls, externalFontUrls, unexpectedExternalUrls }),
  };
}

function trackBrowserErrors(page) {
  const pageErrors = [];
  const consoleErrors = [];
  const failedAssets = [];

  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const text = msg.text();
      // Ignore expected 503/401/network log noise only if intentionally triggered? Track all for inspection.
      consoleErrors.push(text);
    }
  });
  page.on('requestfailed', (req) => {
    if (req.url().startsWith('http://127.0.0.1:4173')) {
      failedAssets.push(`${req.url()} (${req.failure()?.errorText || 'failed'})`);
    }
  });

  return { pageErrors, consoleErrors, failedAssets };
}

test('Task 3A, 3C, 3D, 3G: Landing, Home, Subject Problems, Coming Soon, and Info pages', async ({ page }) => {
  const errors = trackBrowserErrors(page);
  const net = await installApiMocks(page);

  await page.goto('/');
  await expect(page.getByRole('heading', { name: /One Arena\./i })).toBeVisible();
  await expect(page.getByText('10', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('Two Sum')).toBeVisible();
  await expect(page.getByText('Rohan Sharma')).toBeVisible();
  await expect(page.getByText('Coming Soon').first()).toBeVisible();

  // Verify hero SVG logo renders with naturalWidth > 0
  const logoLoaded = await page.evaluate(() => {
    const img = document.querySelector('img[src="/logo-wordmark.svg"]');
    return Boolean(img && img.complete && img.naturalWidth > 0);
  });
  expect(logoLoaded).toBe(true);

  // Navigate to Home catalogue
  await page.getByRole('link', { name: 'Open Catalogue' }).click();
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.getByRole('heading', { name: 'Subject Catalogue' })).toBeVisible();
  await expect(page.getByText('5 Problems').first()).toBeVisible();

  // Navigate to empty Coming Soon subject (/subjects/html)
  await page.getByRole('link', { name: /HTML/i }).first().click();
  await expect(page).toHaveURL(/\/subjects\/html$/);
  await expect(page.getByText('HTML Track Coming Soon')).toBeVisible();

  // Navigate to active DSA subject list & filter by MEDIUM
  await page.getByRole('link', { name: 'Practice DSA' }).click();
  await expect(page).toHaveURL(/\/subjects\/dsa$/);
  await expect(page.getByText('Two Sum')).toBeVisible();
  await page.getByRole('tab', { name: 'Medium' }).click();
  await expect(page.getByText('Maximum Subarray Sum')).toBeVisible();
  await expect(page.getByText('Two Sum')).toHaveCount(0);

  // Info & trust pages
  for (const [routePath, expectedText] of [
    ['/about', 'How CodeArena Works'],
    ['/architecture', 'How CodeArena Works'],
    ['/privacy', 'Privacy Policy'],
    ['/terms', 'Terms of Service'],
    ['/contact', 'Contact CodeArena'],
    ['/faq', 'Help & Frequently Asked Questions'],
    ['/help', 'Help & Frequently Asked Questions'],
  ]) {
    await page.goto(routePath);
    await expect(page.getByRole('heading', { name: expectedText })).toBeVisible();
  }

  // Verify updated maintainer mailto links and preserved owner placeholders
  for (const routePath of ['/privacy', '/terms', '/contact']) {
    await page.goto(routePath);
    const mailLink = page.getByRole('link', { name: 'aryansingh12706@gmail.com' });
    await expect(mailLink).toBeVisible();
    await expect(mailLink).toHaveAttribute('href', 'mailto:aryansingh12706@gmail.com');
  }
  await page.goto('/privacy');
  await expect(page.getByText('[Project Owner / Maintainer Name Placeholder]')).toBeVisible();
  await page.goto('/terms');
  await expect(page.getByText('[Project Owner / Institution Placeholder]')).toBeVisible();
  await expect(page.getByText('[Owner Jurisdiction Placeholder]', { exact: false })).toBeVisible();
  await page.goto('/contact');
  await expect(page.getByText('[GitHub Issues / Repository URL Placeholder]')).toBeVisible();

  expect(errors.pageErrors).toEqual([]);
  expect(errors.consoleErrors).toEqual([]);
  expect(errors.failedAssets).toEqual([]);
  expect(net.getCounts().unexpectedExternalUrls).toEqual([]);
});

test('Task 3B, 3E, 3F: Auth flow, Forgot Password notice, Workspace stale-result protection, and Profile', async ({
  page,
}) => {
  const errors = trackBrowserErrors(page);
  const net = await installApiMocks(page);

  // Unauthenticated /profile redirects to /auth
  await page.goto('/profile');
  await expect(page).toHaveURL(/\/auth$/);

  // Forgot password communicates unavailable & Contact link works
  await page.getByRole('button', { name: 'Forgot password?' }).click();
  await expect(page.getByText(/Self-service password reset is currently unavailable/i)).toBeVisible();

  // Invalid login displays clean 401 error
  await page.getByLabel('Email Address').fill('rohan@college.edu');
  await page.getByLabel('Password', { exact: true }).fill('wrong-pass');
  await page.getByRole('button', { name: 'Sign In', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Invalid email or password.');

  // Valid login succeeds and reaches /profile
  await page.getByLabel('Password', { exact: true }).fill('StrongPass123!');
  await page.getByRole('button', { name: 'Sign In', exact: true }).click();
  await expect(page).toHaveURL(/\/profile$/);
  await expect(page.getByText('30 XP', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('#1')).toBeVisible();
  await page.getByRole('tab', { name: 'Submissions' }).click();
  await expect(page.getByText('Submission History')).toBeVisible();
  await page.getByRole('tab', { name: 'Solved Problems' }).click();
  await expect(page.getByText('+10 XP')).toBeVisible();

  // Open Coding Workspace
  await page.goto('/workspace/two-sum');
  await expect(page.getByRole('heading', { name: 'Two Sum' })).toBeVisible();
  await expect(page.locator('.cm-editor')).toBeVisible();

  // Verify accessible control labels and >=40px minimum touch target height on primary action buttons
  const runBtn = page.getByRole('button', { name: 'Run Code' });
  const submitBtn = page.getByRole('button', { name: 'Submit Solution' });
  const runBox = await runBtn.boundingBox();
  const submitBox = await submitBtn.boundingBox();
  expect(runBox?.height ?? 0).toBeGreaterThanOrEqual(40);
  expect(submitBox?.height ?? 0).toBeGreaterThanOrEqual(40);

  // Edit Java code, switch to Python, switch back and verify code persists
  const editorContent = page.locator('.cm-content');
  await editorContent.click();
  await page.keyboard.type('\n// test-edit');
  await expect(editorContent).toContainText('// test-edit');
  await page.getByLabel('Programming language').selectOption('python');
  await expect(editorContent).toContainText('def solve():');
  await page.getByLabel('Programming language').selectOption('java');
  await expect(editorContent).toContainText('// test-edit');

  // Run Code -> mocked ACCEPTED renders
  await page.getByRole('button', { name: 'Run Code' }).click();
  await expect(page.getByText('Sample Run · java')).toBeVisible();

  // Submit Solution -> mocked 503 clears stale Sample Run verdict & shows 503 error
  await page.getByRole('button', { name: 'Submit Solution' }).click();
  await expect(page.getByRole('alert')).toContainText('HTTP 503');
  await expect(page.getByText('Sample Run · java')).toHaveCount(0);

  // Check Submissions tab inside Workspace console
  await page.getByRole('tab', { name: /Submissions/i }).click();
  await expect(page.getByRole('cell', { name: '22 ms' })).toBeVisible();

  expect(net.getCounts().runCalls).toBe(1);
  expect(net.getCounts().submitCalls).toBe(1);
  expect(errors.pageErrors).toEqual([]);
  expect(errors.failedAssets).toEqual([]);
});

test('Task 4: Responsive layout verification across 360px-1440px and screenshots', async ({ page }) => {
  test.setTimeout(90000);
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  await installApiMocks(page);

  // Authenticate quickly for protected pages (/profile)
  await page.goto('/auth');
  await page.getByLabel('Email Address').fill('rohan@college.edu');
  await page.getByLabel('Password', { exact: true }).fill('StrongPass123!');
  await page.getByRole('button', { name: 'Sign In', exact: true }).click();
  await expect(page).toHaveURL(/\/home$/);

  const viewports = [
    { name: '360', width: 360, height: 800, capture: true },
    { name: '375', width: 375, height: 812, capture: false },
    { name: '390', width: 390, height: 844, capture: false },
    { name: '768', width: 768, height: 1024, capture: true },
    { name: '1024', width: 1024, height: 768, capture: true },
    { name: '1440', width: 1440, height: 900, capture: true },
  ];

  const routesToCheck = [
    { slug: 'landing', url: '/' },
    { slug: 'home', url: '/home' },
    { slug: 'subject-dsa', url: '/subjects/dsa' },
    { slug: 'workspace', url: '/workspace/two-sum' },
    { slug: 'auth', url: '/auth' },
    { slug: 'profile', url: '/profile' },
    { slug: 'privacy', url: '/privacy' },
  ];

  for (const vp of viewports) {
    await page.setViewportSize({ width: vp.width, height: vp.height });

    for (const item of routesToCheck) {
      await page.goto(item.url);
      await expect(page.locator('h1').first()).toBeVisible();
      if (item.slug === 'workspace') {
        await expect(page.getByRole('heading', { name: 'Two Sum' })).toBeVisible();
      }
      if (item.slug === 'profile') {
        await expect(page.getByText('30 XP', { exact: true }).first()).toBeVisible();
      }

      const overflowPx = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflowPx, `Overflow on ${item.url} at ${vp.width}px`).toBeLessThanOrEqual(1);

      if (vp.capture) {
        await page.screenshot({
          path: path.join(SCREENSHOT_DIR, `${item.slug}-${vp.name}px.png`),
          fullPage: false,
        });
      }
    }
  }

  // Verify compact authenticated navbar at 768px (tablet) vs full desktop navbar at 1024px
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto('/');
  await expect(page.getByRole('navigation', { name: 'Primary navigation' })).toBeHidden();
  const menuBtn768 = page.getByRole('button', { name: 'Open navigation menu' });
  await expect(menuBtn768).toBeVisible();
  await menuBtn768.click();
  await expect(page.locator('#mobile-nav-drawer')).toBeVisible();
  await expect(page.locator('#mobile-nav-drawer')).toContainText('Signed in as @rohan_cs25');
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, 'landing-768px-drawer.png'),
    fullPage: false,
  });
  await page.getByRole('button', { name: 'Close navigation menu' }).click();

  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto('/');
  const primaryNav1024 = page.getByRole('navigation', { name: 'Primary navigation' });
  await expect(primaryNav1024).toBeVisible();
  await expect(page.getByRole('button', { name: 'Open navigation menu' })).toBeHidden();
  await expect(page.getByRole('link', { name: '@rohan_cs25' })).toBeVisible();
  const navSpacing1024 = await page.evaluate(() => {
    const header = document.querySelector('header');
    const brand = header?.querySelector('a[href="/"]');
    const nav = header?.querySelector('nav[aria-label="Primary navigation"]');
    const profilePill = header?.querySelector('a[href="/profile"]:not(nav a)');
    if (!brand || !nav || !profilePill) return null;
    const bRect = brand.getBoundingClientRect();
    const nRect = nav.getBoundingClientRect();
    const pRect = profilePill.getBoundingClientRect();
    return {
      leftGap: nRect.left - bRect.right,
      rightGap: pRect.left - nRect.right,
    };
  });
  expect(navSpacing1024).not.toBeNull();
  expect(navSpacing1024.leftGap).toBeGreaterThanOrEqual(8);
  expect(navSpacing1024.rightGap).toBeGreaterThanOrEqual(8);

  // Mobile 360px Workspace tab preservation test
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/workspace/two-sum');
  await page.getByRole('tab', { name: 'Code' }).click();
  await expect(page.locator('.cm-editor')).toBeVisible();
  await page.locator('.cm-content').click();
  await page.keyboard.type('\n// mobile-360-persist');
  await page.getByRole('tab', { name: 'Problem' }).click();
  await expect(page.getByText('Sample Input / Output')).toBeVisible();
  await page.getByRole('tab', { name: 'Code' }).click();
  await expect(page.locator('.cm-content')).toContainText('// mobile-360-persist');

  // Task 9: Basic keyboard accessibility and landmark verification
  await page.goto('/auth');
  await expect(page.locator('main')).toBeVisible();
  await page.getByLabel('Email Address').focus();
  await page.keyboard.press('Tab');
  const activeTag = await page.evaluate(() => document.activeElement?.tagName || '');
  expect(['INPUT', 'BUTTON', 'A']).toContain(activeTag);
});

test('Task 3D, 3E, 3F, 5: API error states, empty leaderboard, and failed Run never triggers Submit', async ({
  page,
}) => {
  const errors = trackBrowserErrors(page);
  let submitCallsOnErrorTest = 0;

  await page.route('**/*', async (route) => {
    const reqUrl = route.request().url();
    const method = route.request().method();

    if (reqUrl.startsWith('https://fonts.googleapis.com') || reqUrl.startsWith('https://fonts.gstatic.com')) {
      await route.fulfill({ status: 200, contentType: 'text/css', body: '' });
      return;
    }
    if (!reqUrl.startsWith('http://localhost:8080')) {
      await route.continue();
      return;
    }

    const pathname = new URL(reqUrl).pathname;
    if (pathname === '/api/health') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: '{"status":"UP"}' });
      return;
    }
    if (pathname === '/api/subjects') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(MOCK_SUBJECTS) });
      return;
    }
    if (pathname === '/api/leaderboard') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ items: [], page: 0, size: 5, totalElements: 0, totalPages: 0 }),
      });
      return;
    }
    if (pathname === '/api/subjects/dsa/problems') {
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ status: 500, error: 'Internal Server Error', message: 'Simulated catalog outage' }),
      });
      return;
    }
    if (pathname === '/api/auth/login' && method === 'POST') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ accessToken: 'mock.jwt', tokenType: 'Bearer', expiresInMs: 86400000, user: MOCK_USER }),
      });
      return;
    }
    if (pathname === '/api/users/me') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(MOCK_USER) });
      return;
    }
    if (pathname === '/api/problems/two-sum') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(MOCK_PROBLEM_DETAIL) });
      return;
    }
    if (pathname === '/api/problems/two-sum/submissions') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
      return;
    }
    if (pathname === '/api/problems/two-sum/run' && method === 'POST') {
      await route.fulfill({
        status: 400,
        contentType: 'application/json',
        body: JSON.stringify({ status: 400, error: 'Bad Request', message: 'Source code validation failed.' }),
      });
      return;
    }
    if (pathname === '/api/problems/two-sum/submit' && method === 'POST') {
      submitCallsOnErrorTest += 1;
      await route.fulfill({ status: 500, body: '{}' });
      return;
    }
    await route.fulfill({ status: 404, body: '{}' });
  });

  // Landing empty leaderboard renders honestly
  await page.goto('/');
  await expect(page.getByText('No active student standings recorded yet.')).toBeVisible();

  // Subject problems API 500 error renders Retry control
  await page.goto('/subjects/dsa');
  await expect(page.getByRole('alert')).toContainText('Simulated catalog outage');
  await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible();

  // Failed Run (HTTP 400) displays error cleanly without calling Submit
  await page.goto('/auth');
  await page.getByLabel('Email Address').fill('rohan@college.edu');
  await page.getByLabel('Password', { exact: true }).fill('StrongPass123!');
  await page.getByRole('button', { name: 'Sign In', exact: true }).click();
  await expect(page).toHaveURL(/\/home$/);

  await page.goto('/workspace/two-sum');
  await expect(page.getByRole('heading', { name: 'Two Sum' })).toBeVisible();
  await page.getByRole('button', { name: 'Run Code' }).click();
  await expect(page.getByRole('alert')).toContainText('Source code validation failed.');
  expect(submitCallsOnErrorTest).toBe(0);
  expect(errors.pageErrors).toEqual([]);
});
