export const LEADERBOARD_TABS = [
  { id: 'all-time', label: 'All-Time' },
  { id: 'top-solvers', label: 'Top Solvers' },
];

export const DEMO_LEADERBOARD_STUDENTS = [
  {
    username: 'aarav_codes',
    fullName: 'Aarav Sharma',
    specialization: 'DSA & C++',
    totalXp: 460,
    solvedCount: 26,
    submissionCount: 30,
    acceptanceRate: 86.7,
    avatarUrl: '/avatars/aarav-sharma.png',
    demo: true,
  },
  {
    username: 'priya_dev',
    fullName: 'Priya Verma',
    specialization: 'Java & Backend',
    totalXp: 410,
    solvedCount: 23,
    submissionCount: 28,
    acceptanceRate: 82.1,
    avatarUrl: '/avatars/priya-verma.png',
    demo: true,
  },
  {
    username: 'rohan_builds',
    fullName: 'Rohan Kumar',
    specialization: 'Web Development',
    totalXp: 350,
    solvedCount: 20,
    submissionCount: 26,
    acceptanceRate: 76.9,
    avatarUrl: '/avatars/rohan-kumar.png',
    demo: true,
  },
  {
    username: 'ananya_codes',
    fullName: 'Ananya Singh',
    specialization: 'Python & AI/ML',
    totalXp: 290,
    solvedCount: 17,
    submissionCount: 23,
    acceptanceRate: 73.9,
    avatarUrl: '/avatars/ananya-singh.png',
    demo: true,
  },
  {
    username: 'aditya_tech',
    fullName: 'Aditya Raj',
    specialization: 'Competitive Programming',
    totalXp: 230,
    solvedCount: 14,
    submissionCount: 20,
    acceptanceRate: 70.0,
    avatarUrl: '/avatars/aditya-raj.png',
    demo: true,
  },
];

/**
 * Merges real API leaderboard entries with the 5 dev-only demo students when running in dev mode.
 * Never overwrites real users and never duplicates demo profiles if the backend already injected them.
 */
export function mergeDevLeaderboardEntries(apiItems = [], includeDemo = true) {
  const safeApiItems = Array.isArray(apiItems) ? apiItems : [];
  if (!includeDemo) {
    return safeApiItems
      .filter((item) => !item?.demo)
      .map((item, idx) => ({ ...item, rank: idx + 1 }));
  }

  const backendAlreadyHasDemo = safeApiItems.some((item) => Boolean(item?.demo));
  if (backendAlreadyHasDemo) {
    return safeApiItems;
  }

  const seenUsernames = new Set(
    safeApiItems
      .map((item) => String(item?.username || '').trim().toLowerCase())
      .filter(Boolean),
  );

  const merged = [...safeApiItems];
  for (const demoUser of DEMO_LEADERBOARD_STUDENTS) {
    if (!seenUsernames.has(demoUser.username.toLowerCase())) {
      seenUsernames.add(demoUser.username.toLowerCase());
      merged.push(demoUser);
    }
  }

  merged.sort((a, b) => {
    const xpDiff = (b?.totalXp ?? 0) - (a?.totalXp ?? 0);
    if (xpDiff !== 0) return xpDiff;
    return (b?.solvedCount ?? 0) - (a?.solvedCount ?? 0);
  });

  return merged.map((entry, idx) => ({
    ...entry,
    rank: idx + 1,
  }));
}

export function formatAcceptanceRate(entry) {
  if (!entry) return '--';
  const rate = entry.acceptanceRate;
  const submissions = entry.submissionCount;
  if (typeof rate === 'number' && !Number.isNaN(rate)) {
    if (typeof submissions === 'number' && submissions === 0 && rate === 0) {
      return '--';
    }
    return `${rate.toFixed(1)}%`;
  }
  return '--';
}

export function splitLeaderboardPodium(items = [], currentPage = 0) {
  const safeItems = Array.isArray(items) ? items : [];
  if (currentPage !== 0 || safeItems.length < 3) {
    return { podium: [], remaining: safeItems };
  }
  return {
    podium: safeItems.slice(0, 3),
    remaining: safeItems.slice(3),
  };
}

export function filterAndSortLeaderboard(items = [], { query = '', tab = 'all-time' } = {}) {
  const safeItems = Array.isArray(items) ? items : [];
  const normalizedQuery = String(query || '').trim().toLowerCase();

  let result = safeItems;
  if (normalizedQuery) {
    result = safeItems.filter((entry) => {
      const name = String(entry?.fullName || '').toLowerCase();
      const username = String(entry?.username || '').toLowerCase();
      const spec = String(entry?.specialization || '').toLowerCase();
      return (
        name.includes(normalizedQuery) ||
        username.includes(normalizedQuery) ||
        spec.includes(normalizedQuery)
      );
    });
  }

  if (tab === 'top-solvers') {
    return [...result].sort((a, b) => {
      const solvedDiff = (b?.solvedCount ?? 0) - (a?.solvedCount ?? 0);
      if (solvedDiff !== 0) return solvedDiff;
      return (b?.totalXp ?? 0) - (a?.totalXp ?? 0);
    });
  }

  return [...result].sort((a, b) => {
    const rankDiff = (a?.rank ?? Number.MAX_SAFE_INTEGER) - (b?.rank ?? Number.MAX_SAFE_INTEGER);
    if (rankDiff !== 0) return rankDiff;
    return (b?.totalXp ?? 0) - (a?.totalXp ?? 0);
  });
}

export function computeXpBarPercent(totalXp, leaderXp) {
  if (typeof totalXp !== 'number' || typeof leaderXp !== 'number' || leaderXp <= 0 || totalXp <= 0) {
    return 0;
  }
  return Math.min(100, Math.max(0, Math.round((totalXp / leaderXp) * 100)));
}
