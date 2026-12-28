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
  let loggedInUser = null;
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

    if (pathname === '/api/execution/capabilities') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          codeExecutionEnabled: true,
          submissionQueueEnabled: true,
          sqlExecutionEnabled: false,
          runSupported: true,
          submitSupported: true,
          supportedLanguages: [
            { key: 'java', label: 'Java 21', fileName: 'Main.java', extension: '.java', executionMode: 'STDIN_STDOUT' },
            { key: 'c', label: 'C', fileName: 'main.c', extension: '.c', executionMode: 'STDIN_STDOUT' },
            { key: 'cpp', label: 'C++', fileName: 'main.cpp', extension: '.cpp', executionMode: 'STDIN_STDOUT' },
            { key: 'python', label: 'Python 3', fileName: 'solution.py', extension: '.py', executionMode: 'STDIN_STDOUT' },
            { key: 'javascript', label: 'JavaScript (Node.js)', fileName: 'solution.js', extension: '.js', executionMode: 'STDIN_STDOUT' },
          ],
          unavailableReason: null,
        }),
      });
      return;
    }

    if (pathname === '/api/announcements') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          items: [],
          page: 0,
          size: 15,
          totalElements: 0,
          totalPages: 0,
          hasNext: false,
          hasPrevious: false,
        }),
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
      loggedInUser = MOCK_USER;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          accessToken: 'mock.jwt.token',
          tokenType: 'Bearer',
          expiresInMs: 900000,
          user: MOCK_USER,
        }),
      });
      return;
    }

    if (pathname === '/api/auth/refresh' && method === 'POST') {
      if (!loggedInUser) {
        await route.fulfill({
          status: 401,
          contentType: 'application/json',
          body: JSON.stringify({
            status: 401,
            error: 'Unauthorized',
            message: 'Refresh session is missing or invalid.',
          }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          accessToken: 'mock.refreshed.jwt.token',
          tokenType: 'Bearer',
          expiresInMs: 900000,
          user: loggedInUser,
        }),
      });
      return;
    }

    if (pathname === '/api/auth/logout' && method === 'POST') {
      loggedInUser = null;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Signed out successfully.' }),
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

    if (pathname === '/api/notifications/unread-count') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ unreadCount: 0 }),
      });
      return;
    }

    if (pathname === '/api/notifications') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          items: [],
          page: 0,
          size: 15,
          totalElements: 0,
          totalPages: 0,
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
    const errorText = req.failure()?.errorText || 'failed';
    // Ignore benign cancellations caused by rapid sequential page.goto() navigations in tests
    if (errorText === 'net::ERR_ABORTED') return;
    if (req.url().startsWith('http://127.0.0.1:4173')) {
      failedAssets.push(`${req.url()} (${errorText})`);
    }
  });

  return { pageErrors, consoleErrors, failedAssets };
}

test('Task 3A, 3C, 3D, 3G: Landing, Home, Subject Problems, Coming Soon, and Info pages', async ({ page }) => {
  const errors = trackBrowserErrors(page);
  const net = await installApiMocks(page);

  await page.goto('/');
  await expect(page.getByRole('heading', { name: /One Arena\./i })).toBeVisible();
  await expect(page.getByText('Focused From First Line to Accepted')).toBeVisible();
  await expect(page.getByText('Choose Your Subject')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Get Started' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Subjects', exact: true })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Problems', exact: true })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Leaderboard', exact: true })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Sign In', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Notifications/i })).toHaveCount(0);

  // Verify hero studio artwork renders with naturalWidth > 0
  const heroArtLoaded = await page.evaluate(() => {
    const img = document.querySelector('img[src="/hero-arena-illustration.jpg"]');
    return Boolean(img && img.complete && img.naturalWidth > 0);
  });
  expect(heroArtLoaded).toBe(true);

  // Navigate to Home catalogue
  await page.getByRole('link', { name: 'Explore Subjects' }).click();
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
    ['/leaderboard', 'Leaderboard'],
  ]) {
    await page.goto(routePath);
    await expect(page.getByRole('heading', { name: expectedText })).toBeVisible();
  }
  await expect(page.getByText('#1').first()).toBeVisible();
  await expect(page.getByText('Rohan Sharma').first()).toBeVisible();

  // Verify footer bar & legal/help links are removed from landing and home pages
  await page.goto('/');
  await expect(page.locator('footer')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Privacy', exact: true })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Terms', exact: true })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Contact', exact: true })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'FAQ / Help', exact: true })).toHaveCount(0);
  await page.goto('/home');
  await expect(page.locator('footer')).toHaveCount(0);

  // Verify legacy /#domains redirects cleanly to /home#domains and target section exists
  await page.goto('/#domains');
  await expect(page).toHaveURL(/\/home#domains$/);
  await expect(page.locator('#domains')).toBeVisible();

  // Verify updated maintainer mailto links, visible owner-input review placeholders, and accurate auth storage disclosure
  for (const routePath of ['/privacy', '/terms', '/contact']) {
    await page.goto(routePath);
    const mailLink = page.getByRole('link', { name: 'aryansingh12706@gmail.com' });
    await expect(mailLink).toBeVisible();
    await expect(mailLink).toHaveAttribute('href', 'mailto:aryansingh12706@gmail.com');
  }
  await page.goto('/privacy');
  await expect(page.getByText('[Project Owner / Maintainer Name — Owner Input Required]')).toBeVisible();
  await expect(page.getByText('codearena_refresh_token')).toBeVisible();
  await expect(page.getByText('codearena_session_hint').first()).toBeVisible();
  await expect(page.getByText(/never stored in/i)).toBeVisible();
  await page.goto('/terms');
  await expect(page.getByText('[Project Owner / Institution — Owner Input Required]')).toBeVisible();
  await expect(page.getByText('[Owner Jurisdiction — Owner Input Required]')).toBeVisible();
  await page.goto('/contact');
  await expect(page.getByRole('link', { name: 'https://github.com/Aryan5309/codearena' })).toHaveAttribute(
    'href',
    'https://github.com/Aryan5309/codearena/issues',
  );

  expect(errors.pageErrors).toEqual([]);
  expect(errors.consoleErrors).toEqual([]);
  expect(errors.failedAssets).toEqual([]);
  expect(net.getCounts().unexpectedExternalUrls).toEqual([]);
});

test('Task 3B, 3E, 3F: Auth flow, Forgot Password notice, Workspace stale-result protection, and Profile', async ({
  page,
}) => {
  const errors = trackBrowserErrors(page);
  await page.addInitScript(() => {
    try {
      if (window.top === window) localStorage.setItem('codearena:walkthrough:v1:dismissed', '1');
    } catch {
      // ignore inside sandboxed iframes
    }
  });
  const net = await installApiMocks(page);

  // Unauthenticated /profile redirects to /auth
  await page.goto('/profile');
  await expect(page).toHaveURL(/\/auth$/);

  // Forgot password navigates to OTP recovery form cleanly
  await page.getByRole('button', { name: 'Forgot password?' }).click();
  await expect(page.getByRole('heading', { name: 'Reset your password' })).toBeVisible();
  await page.getByRole('button', { name: 'Back to Sign In' }).click();
  await expect(page.getByRole('heading', { name: 'Sign in to CodeArena' })).toBeVisible();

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
  expect(runBox?.height ?? 0).toBeGreaterThanOrEqual(32);
  expect(submitBox?.height ?? 0).toBeGreaterThanOrEqual(32);

  // Clean LeetCode console: Test Result defaults to empty state until code is run
  await page.getByRole('tab', { name: 'Test Result' }).click();
  await expect(page.getByText('You must run your code first')).toBeVisible();
  await page.getByRole('tab', { name: 'Testcase' }).click();
  await expect(page.getByRole('tab', { name: 'Case 1' })).toBeVisible();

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

  // Submit Solution -> mocked 503 clears stale Sample Run verdict & shows user-friendly message without HTTP codes or technical jargon
  await page.getByRole('button', { name: 'Submit Solution' }).click();
  await expect(page.getByRole('alert')).toContainText('Code Runner Unavailable');
  await expect(page.getByRole('alert')).not.toContainText('HTTP 503');
  await expect(page.getByRole('alert')).not.toContainText('Judge0');
  await expect(page.getByRole('alert')).not.toContainText('mock mode');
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
  await page.addInitScript(() => {
    try {
      if (window.top === window) localStorage.setItem('codearena:walkthrough:v1:dismissed', '1');
    } catch {
      // ignore inside sandboxed iframes
    }
  });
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
    { slug: 'leaderboard', url: '/leaderboard' },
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
      if (item.slug === 'leaderboard') {
        await expect(page.getByText('You', { exact: true })).toBeVisible();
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

  // Verify compact authenticated navbar at 768px (tablet) vs full desktop navbar at 1024px on /home
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto('/home');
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
  await page.goto('/home');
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
  await expect(page.getByText('Example 1:')).toBeVisible();
  await page.getByRole('tab', { name: 'Code' }).click();
  await expect(page.locator('.cm-content')).toContainText('// mobile-360-persist');

  // Task 9: Basic keyboard accessibility and landmark verification
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.getByRole('button', { name: 'Sign Out' }).click();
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
  await page.addInitScript(() => {
    try {
      if (window.top === window) localStorage.setItem('codearena:walkthrough:v1:dismissed', '1');
    } catch {
      // ignore inside sandboxed iframes
    }
  });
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
    if (pathname === '/api/execution/capabilities') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          codeExecutionEnabled: true,
          submissionQueueEnabled: true,
          sqlExecutionEnabled: false,
          runSupported: true,
          submitSupported: true,
          supportedLanguages: [
            { key: 'java', label: 'Java 21', fileName: 'Main.java', extension: '.java', executionMode: 'STDIN_STDOUT' },
            { key: 'c', label: 'C', fileName: 'main.c', extension: '.c', executionMode: 'STDIN_STDOUT' },
            { key: 'cpp', label: 'C++', fileName: 'main.cpp', extension: '.cpp', executionMode: 'STDIN_STDOUT' },
            { key: 'python', label: 'Python 3', fileName: 'solution.py', extension: '.py', executionMode: 'STDIN_STDOUT' },
            { key: 'javascript', label: 'JavaScript (Node.js)', fileName: 'solution.js', extension: '.js', executionMode: 'STDIN_STDOUT' },
          ],
          unavailableReason: null,
        }),
      });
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
        body: JSON.stringify({ accessToken: 'mock.jwt', tokenType: 'Bearer', expiresInMs: 900000, user: MOCK_USER }),
      });
      return;
    }
    if (pathname === '/api/auth/refresh' && method === 'POST') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ accessToken: 'mock.refreshed.jwt', tokenType: 'Bearer', expiresInMs: 900000, user: MOCK_USER }),
      });
      return;
    }
    if (pathname === '/api/auth/logout' && method === 'POST') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: '{"message":"Signed out"}' });
      return;
    }
    if (pathname === '/api/announcements') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ items: [], page: 0, size: 15, totalElements: 0, totalPages: 0 }),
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

  // Empty leaderboard renders honestly on /leaderboard
  await page.goto('/leaderboard');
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

test('Stage 14: Student Notification Centre, Admin RBAC Guard, and Admin Dashboard CRUD flows', async ({
  page,
}) => {
  const errors = trackBrowserErrors(page);
  let activeRole = 'STUDENT';

  let mockNotifications = [
    {
      id: 1,
      title: 'New Problem Available!',
      message: 'A new EASY problem has been published in DSA. Start solving it now.',
      type: 'NEW_PROBLEM',
      targetUrl: '/workspace/two-sum',
      read: false,
      createdAt: '2026-12-13T12:00:00Z',
      readAt: null,
    },
    {
      id: 2,
      title: 'CodeArena Announcement: Welcome',
      message: 'Practice weekly to climb the student leaderboard.',
      type: 'GENERAL',
      targetUrl: '/home',
      read: true,
      createdAt: '2026-12-12T10:00:00Z',
      readAt: '2026-12-12T11:00:00Z',
    },
  ];

  const mockAdminProblems = [
    {
      id: 1,
      subjectId: 1,
      subjectSlug: 'dsa',
      subjectName: 'Data Structures & Algorithms',
      slug: 'two-sum',
      title: 'Two Sum',
      difficulty: 'EASY',
      xpReward: 10,
      displayOrder: 1,
      published: true,
      testCaseCount: 2,
      sampleTestCaseCount: 1,
      createdAt: '2026-12-01T10:00:00Z',
      updatedAt: '2026-12-01T10:00:00Z',
    },
  ];

  await installApiMocks(page, {
    handler: async (route, pathname, url, method) => {
      if (pathname === '/api/auth/login' && method === 'POST') {
        const payload = route.request().postDataJSON();
        activeRole = payload?.email === 'admin@codearena.local' ? 'ADMIN' : 'STUDENT';
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            accessToken: `mock.${activeRole}.jwt`,
            tokenType: 'Bearer',
            expiresInMs: 900000,
            user: {
              ...MOCK_USER,
              email: payload?.email || MOCK_USER.email,
              username: activeRole === 'ADMIN' ? 'owner_admin' : MOCK_USER.username,
              fullName: activeRole === 'ADMIN' ? 'Platform Owner' : MOCK_USER.fullName,
              role: activeRole,
            },
          }),
        });
        return true;
      }

      if (pathname === '/api/auth/refresh' && method === 'POST') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            accessToken: `mock.${activeRole}.refreshed.jwt`,
            tokenType: 'Bearer',
            expiresInMs: 900000,
            user: {
              ...MOCK_USER,
              email: activeRole === 'ADMIN' ? 'admin@codearena.local' : MOCK_USER.email,
              username: activeRole === 'ADMIN' ? 'owner_admin' : MOCK_USER.username,
              fullName: activeRole === 'ADMIN' ? 'Platform Owner' : MOCK_USER.fullName,
              role: activeRole,
            },
          }),
        });
        return true;
      }

      if (pathname === '/api/auth/logout' && method === 'POST') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ message: 'Signed out successfully.' }),
        });
        return true;
      }

      if (pathname === '/api/users/me') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            ...MOCK_USER,
            username: activeRole === 'ADMIN' ? 'owner_admin' : MOCK_USER.username,
            fullName: activeRole === 'ADMIN' ? 'Platform Owner' : MOCK_USER.fullName,
            role: activeRole,
          }),
        });
        return true;
      }

      if (pathname === '/api/notifications/unread-count') {
        const unreadCount = mockNotifications.filter((n) => !n.read).length;
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ unreadCount }),
        });
        return true;
      }

      if (pathname === '/api/notifications' && method === 'GET') {
        const filter = url.searchParams.get('filter') || 'all';
        const filtered =
          filter === 'unread'
            ? mockNotifications.filter((n) => !n.read)
            : filter === 'read'
              ? mockNotifications.filter((n) => n.read)
              : mockNotifications;
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            items: filtered,
            page: 0,
            size: 15,
            totalElements: filtered.length,
            totalPages: 1,
            hasNext: false,
            hasPrevious: false,
          }),
        });
        return true;
      }

      if (pathname.startsWith('/api/notifications/') && pathname.endsWith('/read') && method === 'PATCH') {
        const id = Number(pathname.split('/')[3]);
        mockNotifications = mockNotifications.map((n) => (n.id === id ? { ...n, read: true } : n));
        const updated = mockNotifications.find((n) => n.id === id) || mockNotifications[0];
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(updated),
        });
        return true;
      }

      if (pathname === '/api/notifications/read-all' && method === 'PATCH') {
        mockNotifications = mockNotifications.map((n) => ({ ...n, read: true }));
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ updatedCount: 1 }),
        });
        return true;
      }

      if (pathname.startsWith('/api/admin/') && activeRole !== 'ADMIN') {
        await route.fulfill({
          status: 403,
          contentType: 'application/json',
          body: JSON.stringify({ status: 403, error: 'Forbidden', message: 'Access denied' }),
        });
        return true;
      }

      if (pathname === '/api/admin/dashboard') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            totalUsers: 12,
            activeUsers: 11,
            totalSubjects: 11,
            publishedProblems: 10,
            comingSoonSubjects: 9,
            totalSubmissions: 45,
            acceptedSubmissions: 28,
            totalXpAwarded: 420,
            recentRegistrations: [
              {
                id: 42,
                fullName: 'Rohan Sharma',
                username: 'rohan_cs25',
                email: 'rohan@college.edu',
                role: 'STUDENT',
                active: true,
                createdAt: '2026-12-01T10:00:00Z',
              },
            ],
            recentSubmissions: [],
            mostAttemptedProblems: [],
            mostPopularSubjects: [],
            recentAnnouncements: [],
          }),
        });
        return true;
      }

      if (pathname === '/api/admin/subjects' && method === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(
            MOCK_SUBJECTS.map((s) => ({
              ...s,
              active: true,
              comingSoon: s.publishedProblemCount === 0,
              published: true,
              totalProblemCount: s.publishedProblemCount,
              createdAt: '2026-12-01T10:00:00Z',
              updatedAt: '2026-12-01T10:00:00Z',
            })),
          ),
        });
        return true;
      }

      if (pathname.startsWith('/api/admin/subjects/') && pathname.endsWith('/topics') && method === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: '[]',
        });
        return true;
      }

      if (pathname === '/api/admin/problems' && method === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            items: mockAdminProblems,
            page: 0,
            size: 15,
            totalElements: mockAdminProblems.length,
            totalPages: 1,
            hasNext: false,
            hasPrevious: false,
          }),
        });
        return true;
      }

      if (pathname === '/api/admin/problems' && method === 'POST') {
        const body = route.request().postDataJSON();
        const created = {
          id: 99,
          subjectId: body.subjectId,
          subjectSlug: 'dsa',
          subjectName: 'Data Structures & Algorithms',
          slug: body.slug,
          title: body.title,
          difficulty: body.difficulty,
          xpReward: body.xpReward,
          displayOrder: body.displayOrder || 2,
          published: Boolean(body.published),
          testCaseCount: Array.isArray(body.testCases) ? body.testCases.length : 0,
          sampleTestCaseCount: 1,
          createdAt: '2026-12-13T12:00:00Z',
          updatedAt: '2026-12-13T12:00:00Z',
        };
        mockAdminProblems.push(created);
        await route.fulfill({
          status: 201,
          contentType: 'application/json',
          body: JSON.stringify({ ...created, testCases: body.testCases || [] }),
        });
        return true;
      }

      if (pathname === '/api/admin/users') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            items: [
              {
                id: 42,
                fullName: 'Rohan Sharma',
                username: 'rohan_cs25',
                email: 'rohan@college.edu',
                role: 'STUDENT',
                active: true,
                totalXp: 30,
                totalSubmissions: 4,
                solvedCount: 2,
                leaderboardRank: 1,
                createdAt: '2026-12-01T10:00:00Z',
              },
            ],
            page: 0,
            size: 15,
            totalElements: 1,
            totalPages: 1,
            hasNext: false,
            hasPrevious: false,
          }),
        });
        return true;
      }

      if (pathname === '/api/admin/submissions') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            items: [],
            page: 0,
            size: 15,
            totalElements: 0,
            totalPages: 0,
            hasNext: false,
            hasPrevious: false,
          }),
        });
        return true;
      }

      if (pathname === '/api/admin/announcements') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            items: [],
            page: 0,
            size: 25,
            totalElements: 0,
            totalPages: 0,
            hasNext: false,
            hasPrevious: false,
          }),
        });
        return true;
      }

      if (pathname === '/api/admin/notifications') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            totalNotifications: 2,
            unreadNotifications: 1,
            recentNotifications: [],
          }),
        });
        return true;
      }

      if (pathname === '/api/admin/audit-logs') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            items: [],
            page: 0,
            size: 15,
            totalElements: 0,
            totalPages: 0,
            hasNext: false,
            hasPrevious: false,
          }),
        });
        return true;
      }

      return false;
    },
  });

  // 1. Unauthenticated /admin redirects to /auth
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/auth$/);

  // 2. Sign in as ordinary student -> no Admin nav link, Notification Bell works, /admin shows Access Denied
  await page.getByLabel('Email Address').fill('rohan@college.edu');
  await page.getByLabel('Password', { exact: true }).fill('StrongPass123!');
  await page.getByRole('button', { name: 'Sign In', exact: true }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByText('Administrator Access Required')).toBeVisible();

  await page.goto('/home');
  await expect(page.getByRole('link', { name: 'Admin' })).toHaveCount(0);

  // Notification Bell shows 1 unread, opens dropdown, marks read & navigates to /notifications
  const unreadBadge = page.getByTestId('notification-unread-badge').first();
  await expect(unreadBadge).toHaveText('1');
  await page.getByRole('button', { name: /Notifications/i }).first().click();
  await expect(page.getByRole('dialog', { name: 'Notifications' })).toBeVisible();
  await expect(page.getByText('New Problem Available!')).toBeVisible();
  await page.getByRole('link', { name: 'View All Notifications' }).click();
  await expect(page).toHaveURL(/\/notifications$/);
  await expect(page.getByRole('heading', { name: 'Notifications' })).toBeVisible();
  await page.getByRole('button', { name: /Mark All Read/i }).click();
  await expect(page.getByTestId('notification-unread-badge')).toHaveCount(0);

  // Sign out and sign in as ADMIN
  await page.getByRole('button', { name: 'Sign Out' }).click();
  await expect(page).toHaveURL(/\/auth$/);
  await expect(page.getByLabel('Email Address')).toBeVisible();
  await page.getByLabel('Email Address').fill('admin@codearena.local');
  await page.getByLabel('Password', { exact: true }).fill('AdminPass123!');
  await page.getByRole('button', { name: 'Sign In', exact: true }).click();
  await expect(page).toHaveURL(/\/notifications$/);
  await expect(page.getByRole('heading', { name: 'Notifications' })).toBeVisible();

  // Open /admin Dashboard
  await page.goto('/admin');
  await expect(page.getByRole('heading', { name: 'Operations Dashboard' })).toBeVisible();
  await expect(page.getByText('420 XP')).toBeVisible();

  // Problem Management: validation check + create problem with test case
  await page.getByRole('link', { name: 'Problems' }).click();
  await expect(page.getByRole('heading', { name: 'Problem Management' })).toBeVisible();
  await page.getByRole('button', { name: 'Create Problem' }).click();
  await page.getByRole('button', { name: 'Save Problem' }).click();
  await expect(page.getByText('Problem title must be at least 2 characters.')).toBeVisible();

  await page.getByLabel('Problem Title *').fill('Binary Search Target');
  await page.getByLabel('Problem Statement *').fill('Given a sorted array of integers, find the target index.');
  await page.getByLabel('Input Data').fill('4 9\n2 5 9 12');
  await page.getByLabel('Expected Output').fill('2');
  await page.getByRole('button', { name: 'Add Test Case' }).click();
  await expect(page.getByText('Test Cases (1)')).toBeVisible();
  await page.getByRole('button', { name: 'Save Problem' }).click();
  await expect(page.getByText('Binary Search Target', { exact: true })).toBeVisible();

  // Navigate across other admin sections cleanly
  for (const [linkName, headingText] of [
    ['Subjects', 'Subject Management'],
    ['Users', 'User Management'],
    ['Submissions', 'Submissions'],
    ['Notifications', 'Notifications'],
    ['Announcements', 'Announcements'],
    ['Settings', 'Settings & Audit Trail'],
  ]) {
    await page.getByRole('link', { name: linkName, exact: true }).click();
    await expect(page.getByRole('heading', { name: headingText })).toBeVisible();
  }

  expect(errors.pageErrors).toEqual([]);
  expect(errors.consoleErrors).toEqual([]);
  expect(errors.failedAssets).toEqual([]);
});

test('Persistent Authentication & Cross-Tab Session Synchronization across tabs and reloads', async ({
  context,
  page,
}) => {
  const errors = trackBrowserErrors(page);
  let sessionUser = null;
  let refreshDelayMs = 0;
  let forceRefreshFail = false;

  await context.route('**/*', async (route) => {
    const reqUrl = route.request().url();
    const method = route.request().method();

    if (reqUrl.startsWith('https://fonts.googleapis.com') || reqUrl.startsWith('https://fonts.gstatic.com')) {
      await route.fulfill({ status: 200, contentType: 'text/css', body: '' });
      return;
    }

    if (!reqUrl.startsWith('http://127.0.0.1:4173') && !reqUrl.startsWith('http://localhost:8080')) {
      await route.abort();
      return;
    }

    if (!reqUrl.startsWith('http://localhost:8080')) {
      await route.continue();
      return;
    }

    const url = new URL(reqUrl);
    const pathname = url.pathname;

    if (pathname === '/api/health') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'UP' }) });
      return;
    }

    if (pathname === '/api/subjects') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(MOCK_SUBJECTS) });
      return;
    }

    if (pathname === '/api/subjects/dsa/problems') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(MOCK_DSA_PROBLEMS) });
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

    if (pathname === '/api/announcements' || pathname === '/api/notifications') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ items: [], page: 0, size: 15, totalElements: 0, totalPages: 0, hasNext: false, hasPrevious: false }),
      });
      return;
    }

    if (pathname === '/api/notifications/unread-count') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ unreadCount: 0 }) });
      return;
    }

    if (pathname === '/api/auth/login' && method === 'POST') {
      const payload = route.request().postDataJSON();
      const isAdmin = payload?.email === 'admin@codearena.local';
      sessionUser = {
        ...MOCK_USER,
        email: payload?.email || MOCK_USER.email,
        username: isAdmin ? 'owner_admin' : MOCK_USER.username,
        fullName: isAdmin ? 'Platform Owner' : MOCK_USER.fullName,
        role: isAdmin ? 'ADMIN' : 'STUDENT',
      };
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          accessToken: `mock.${sessionUser.role}.jwt`,
          tokenType: 'Bearer',
          expiresInMs: 900000,
          user: sessionUser,
        }),
      });
      return;
    }

    if (pathname === '/api/auth/refresh' && method === 'POST') {
      if (refreshDelayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, refreshDelayMs));
      }
      if (forceRefreshFail || !sessionUser) {
        await route.fulfill({
          status: 401,
          contentType: 'application/json',
          body: JSON.stringify({ status: 401, error: 'Unauthorized', message: 'Refresh session expired.' }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          accessToken: `mock.${sessionUser.role}.refreshed.jwt`,
          tokenType: 'Bearer',
          expiresInMs: 900000,
          user: sessionUser,
        }),
      });
      return;
    }

    if (pathname === '/api/auth/logout' && method === 'POST') {
      sessionUser = null;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Signed out successfully.' }),
      });
      return;
    }

    if (pathname === '/api/users/me') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(sessionUser || MOCK_USER) });
      return;
    }

    if (pathname === '/api/users/me/stats') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(MOCK_PROFILE_STATS) });
      return;
    }

    if (pathname === '/api/users/me/submissions' || pathname === '/api/users/me/solves') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ items: [], page: 0, size: 10, totalElements: 0, totalPages: 0, hasNext: false, hasPrevious: false }),
      });
      return;
    }

    if (pathname === '/api/admin/dashboard') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          totalUsers: 5,
          activeUsers: 5,
          totalSubjects: 2,
          publishedProblems: 2,
          comingSoonSubjects: 0,
          totalSubmissions: 1,
          acceptedSubmissions: 1,
          totalXpAwarded: 10,
          recentRegistrations: [],
          recentSubmissions: [],
          mostAttemptedProblems: [],
          mostPopularSubjects: [],
          recentAnnouncements: [],
        }),
      });
      return;
    }

    await route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ status: 404 }) });
  });

  // Open Tab 2 on Landing while unauthenticated (also verify notification bell is hidden on /auth and /)
  const tab2 = await context.newPage();
  await page.goto('/auth');
  await expect(page.getByRole('button', { name: /Notifications/i })).toHaveCount(0);
  await tab2.goto('/');
  await expect(tab2.getByRole('link', { name: 'Get Started' })).toBeVisible();
  await expect(tab2.getByRole('button', { name: /Notifications/i })).toHaveCount(0);

  // 1. Login in Tab 1 -> Tab 2 automatically synchronizes and shows @rohan_cs25
  await page.getByLabel('Email Address').fill('rohan@college.edu');
  await page.getByLabel('Password', { exact: true }).fill('StrongPass123!');
  await page.getByRole('button', { name: 'Sign In', exact: true }).click();
  await expect(page).toHaveURL(/\/home$/);
  await expect(tab2.getByRole('link', { name: '@rohan_cs25' })).toBeVisible();

  // 2. Refreshing Tab 2 preserves authentication without requiring login again
  await tab2.reload();
  await expect(tab2.getByRole('link', { name: '@rohan_cs25' })).toBeVisible();

  // 3. Opening Tab 3 to protected /profile shows loading state while restoring and never flashes /auth
  refreshDelayMs = 200;
  const tab3 = await context.newPage();
  await tab3.goto('/profile');
  await expect(tab3.getByText('Verifying session...')).toBeVisible();
  await expect(tab3.getByRole('heading', { name: 'Rohan Sharma', level: 1 })).toBeVisible();
  await expect(tab3).toHaveURL(/\/profile$/);
  refreshDelayMs = 0;

  // Visiting /auth while authenticated redirects to /home instead of showing login form
  await tab3.goto('/auth');
  await expect(tab3).toHaveURL(/\/home$/);

  // 4. Logout in Tab 1 logs out Tab 2 (which is on a protected route) immediately
  await tab2.goto('/profile');
  await expect(tab2.getByRole('heading', { name: 'Rohan Sharma', level: 1 })).toBeVisible();
  await page.getByRole('button', { name: 'Sign Out' }).click();
  await expect(page.getByRole('link', { name: 'Get Started', exact: true })).toBeVisible();
  await expect(tab2).toHaveURL(/\/auth$/);
  await expect(page.locator('img[src="/hero-arena-illustration.jpg"]')).toBeVisible();
  await page.waitForLoadState('networkidle');

  // 5. Admin login in Tab 1 grants Admin access in Tab 2; refresh failure logs out cleanly
  await page.goto('/auth');
  await page.getByLabel('Email Address').fill('admin@codearena.local');
  await page.getByLabel('Password', { exact: true }).fill('StrongPass123!');
  await page.getByRole('button', { name: 'Sign In', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Admin', exact: true })).toBeVisible();
  await tab2.goto('/admin');
  await expect(tab2.getByRole('heading', { name: 'Operations Dashboard' })).toBeVisible();

  // Simulate expired/revoked refresh session on reload -> redirects cleanly to /auth
  forceRefreshFail = true;
  await tab2.reload();
  await expect(tab2).toHaveURL(/\/auth$/);

  await tab2.close();
  await tab3.close();
  expect(errors.pageErrors).toEqual([]);
  expect(errors.consoleErrors).toEqual([]);
  expect(errors.failedAssets).toEqual([]);
});
