import { expect, test } from '@playwright/test';

const API_ORIGIN = 'http://localhost:8080';

async function installBasicMocks(context) {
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

    const cors = {
      'Access-Control-Allow-Origin': 'http://127.0.0.1:4173',
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type, X-Requested-With, Accept',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    };
    if (method === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: cors });
      return;
    }

    const url = new URL(reqUrl);
    const json = (body) =>
      route.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: JSON.stringify(body) });

    if (url.pathname === '/api/subjects') {
      await json([
        {
          id: 1,
          slug: 'dsa',
          name: 'Data Structures & Algorithms',
          category: 'Core CS',
          description: 'Arrays, trees, graphs, and DP.',
          displayOrder: 1,
          publishedProblemCount: 10,
        },
        {
          id: 2,
          slug: 'java',
          name: 'Java',
          category: 'Programming',
          description: 'OOP and core Java.',
          displayOrder: 2,
          publishedProblemCount: 10,
        },
      ]);
      return;
    }
    if (url.pathname === '/api/subjects/dsa/problems') {
      await json([
        { id: 1, slug: 'two-sum', title: 'Two Sum', difficulty: 'EASY', xpReward: 10, subjectSlug: 'dsa', subjectName: 'Data Structures & Algorithms' },
      ]);
      return;
    }
    if (url.pathname === '/api/problems/two-sum') {
      await json({
        id: 1,
        slug: 'two-sum',
        title: 'Two Sum',
        difficulty: 'EASY',
        xpReward: 10,
        subjectSlug: 'dsa',
        subjectName: 'Data Structures & Algorithms',
        acceptedLanguages: ['java', 'python'],
        statement: 'Return indices adding to target.',
        sampleTestCases: [],
      });
      return;
    }
    if (url.pathname === '/api/execution/capabilities') {
      await json({
        codeExecutionEnabled: false,
        submissionQueueEnabled: false,
        sqlExecutionEnabled: false,
        runSupported: false,
        submitSupported: false,
        supportedLanguages: [
          { key: 'java', label: 'Java 21', fileName: 'Main.java', extension: '.java', executionMode: 'STDIN_STDOUT' },
          { key: 'python', label: 'Python 3', fileName: 'solution.py', extension: '.py', executionMode: 'STDIN_STDOUT' },
        ],
      });
      return;
    }
    if (url.pathname === '/api/leaderboard') {
      await json({ items: [], page: 0, size: 20, totalElements: 0, totalPages: 0 });
      return;
    }
    if (url.pathname === '/api/notifications' || url.pathname === '/api/announcements') {
      await json({ items: [], page: 0, size: 6, totalElements: 0, totalPages: 0 });
      return;
    }
    if (url.pathname === '/api/notifications/unread-count') {
      await json({ unreadCount: 0 });
      return;
    }
    await json({});
  });
}

test('BUG-07 & BUG-08: Compact single-row mobile editor toolbar and accessible touch targets at 375x667', async ({
  context,
}) => {
  await installBasicMocks(context);
  const page = await context.newPage();
  await page.setViewportSize({ width: 375, height: 667 });
  await page.addInitScript(() => {
    try {
      if (window.top === window) localStorage.setItem('codearena:walkthrough:v1:dismissed', '1');
    } catch {
      // ignore
    }
  });

  await page.goto('/workspace/two-sum');
  await page.getByRole('tab', { name: 'Code' }).click();

  const langSelect = page.locator('#workspace-language');
  await expect(langSelect).toBeVisible();
  const selectBox = await langSelect.boundingBox();
  const copyBox = await page.getByRole('button', { name: 'Copy code' }).boundingBox();
  expect(copyBox.width).toBeGreaterThanOrEqual(36);
  expect(copyBox.height).toBeGreaterThanOrEqual(36);
  // Same single row on mobile (centers within 10px vertically)
  expect(Math.abs(selectBox.y + selectBox.height / 2 - (copyBox.y + copyBox.height / 2))).toBeLessThanOrEqual(10);

  // Auth touch targets >= 44px
  await page.goto('/auth?mode=signin');
  expect(Math.round((await page.getByRole('button', { name: 'Forgot password?' }).boundingBox()).height)).toBeGreaterThanOrEqual(44);
  expect(Math.round((await page.getByRole('button', { name: 'Sign up for free' }).boundingBox()).height)).toBeGreaterThanOrEqual(44);
  expect(Math.round((await page.locator('label', { hasText: 'Remember me for 30 days' }).boundingBox()).height)).toBeGreaterThanOrEqual(44);
});

test('BUG-09: Eyebrow labels render at >= 12px on mobile', async ({ context }) => {
  await installBasicMocks(context);
  const page = await context.newPage();
  await page.setViewportSize({ width: 375, height: 667 });

  for (const path of ['/', '/home', '/subjects/dsa', '/leaderboard']) {
    await page.goto(path);
    const minSize = await page.evaluate(() => {
      const els = Array.from(document.querySelectorAll('.eyebrow-label'));
      return els.length > 0 ? Math.min(...els.map((el) => parseFloat(getComputedStyle(el).fontSize))) : 12;
    });
    expect(minSize, `Minimum eyebrow font size on ${path}`).toBeGreaterThanOrEqual(12);
  }
});

test('BUG-10: /dashboard redirects to /home and unknown routes render friendly 404', async ({
  context,
}) => {
  await installBasicMocks(context);
  const page = await context.newPage();
  await page.setViewportSize({ width: 375, height: 667 });

  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.getByRole('heading', { name: 'Subject Catalogue' })).toBeVisible();

  await page.goto('/does-not-exist-qa-check');
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
  const cta = page.getByRole('link', { name: 'Browse Subjects' });
  await expect(cta).toBeVisible();
  expect((await cta.boundingBox()).height).toBeGreaterThanOrEqual(44);
});

test('BUG-11: Landing workflow cards are immediately visible (opacity: 1) before scrolling', async ({
  context,
}) => {
  await installBasicMocks(context);
  const page = await context.newPage();
  await page.setViewportSize({ width: 375, height: 667 });

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Choose Your Subject' })).toBeVisible();
  const cardOpacities = await page.evaluate(() =>
    ['Choose Your Subject', 'Code & Run Test Cases', 'Earn XP & Rank Up'].map((title) => {
      const h = Array.from(document.querySelectorAll('h3')).find((el) => el.textContent?.trim() === title);
      return h?.parentElement ? parseFloat(getComputedStyle(h.parentElement).opacity) : 0;
    }),
  );
  expect(cardOpacities).toEqual([1, 1, 1]);
});

test('Sprint 3 P3 polish (BUG-12 to BUG-19): mobile font cycle, placeholder, ids/names, deduped unread-count, hero', async ({
  context,
}) => {
  let unreadCalls = 0;
  await context.route('**/api/notifications/unread-count', async (route) => {
    unreadCalls += 1;
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: {
        'Access-Control-Allow-Origin': 'http://127.0.0.1:4173',
        'Access-Control-Allow-Credentials': 'true',
      },
      body: JSON.stringify({ unreadCount: 0 }),
    });
  });
  await installBasicMocks(context);
  const page = await context.newPage();
  await page.setViewportSize({ width: 375, height: 667 });
  await page.addInitScript(() => {
    try {
      if (window.top === window) localStorage.setItem('codearena:walkthrough:v1:dismissed', '1');
    } catch {
      // ignore
    }
  });

  // BUG-15 & BUG-19: /home placeholder & form id/name
  await page.goto('/home');
  const homeSearch = page.locator('#home-subject-search');
  await expect(homeSearch).toHaveAttribute('name', 'subjectSearch');
  await expect(homeSearch).toHaveAttribute('placeholder', 'Search subjects or topics...');

  // BUG-19: /subjects/dsa search id/name
  await page.goto('/subjects/dsa');
  const subjSearch = page.locator('#subject-problem-search');
  await expect(subjSearch).toHaveAttribute('name', 'problemSearch');

  // BUG-19: /auth remember me id/name
  await page.goto('/auth?mode=signin');
  const remember = page.locator('#auth-remember-me');
  await expect(remember).toHaveAttribute('name', 'rememberMe');

  // BUG-12 & BUG-13: mobile font-size cycle button + tab preserved on reload
  await page.goto('/workspace/two-sum');
  await page.getByRole('tab', { name: 'Code' }).click();
  const fontCycle = page.getByRole('button', { name: /Cycle editor font size/i });
  await expect(fontCycle).toBeVisible();
  await fontCycle.click();
  await expect(fontCycle).toHaveText('16');
  await page.reload();
  await expect(page.getByRole('tab', { name: 'Code' })).toHaveAttribute('aria-selected', 'true');

  // BUG-14: unread-count deduplicated cleanly across dual mobile/desktop bells
  expect(unreadCalls).toBeLessThanOrEqual(1);
});
