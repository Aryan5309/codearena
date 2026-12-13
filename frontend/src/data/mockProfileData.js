/**
 * Mock data for CodeArena Student Profile page.
 * Ready to be replaced with Spring Boot REST API data (/api/users/me, /api/submissions).
 */

export const PROFILE_STUDENT = {
  name: 'Rohan Sharma',
  initials: 'RS',
  handle: '@rohan_cs25',
  program: 'B.Tech CSE (AI & ML) · Year 3',
  institute: 'National Institute of Technology',
  level: 4,
  xp: 340,
  nextLevelXp: 500,
  rank: 14,
  totalLearners: 840,
  problemsSolved: 21,
  streakDays: 6,
  accuracy: '84.2%',
};

export const PROFILE_BADGES = [
  { id: 'java-novice', title: 'Java Novice', code: 'JV' },
  { id: 'oop-master', title: 'OOP Master', code: 'OOP' },
  { id: 'streak-7', title: '7-Day Streak', code: '7D' },
  { id: 'first-blood', title: 'First Blood', code: 'FB' },
];

export const SUBJECT_PROGRESS = [
  { id: 'java', name: 'Java Programming', solved: 12, total: 28 },
  { id: 'dsa', name: 'Data Structures & Algorithms', solved: 6, total: 42 },
  { id: 'web', name: 'HTML & CSS', solved: 3, total: 18 },
  { id: 'python', name: 'Python Development', solved: 0, total: 35 },
];

export const DIFFICULTY_BREAKDOWN = [
  { level: 'Easy', xpReward: 10, count: 14, barColor: 'bg-[#D95D24]', dotColor: 'bg-[#D95D24]' },
  { level: 'Medium', xpReward: 20, count: 6, barColor: 'bg-[#E5A93B]', dotColor: 'bg-[#E5A93B]' },
  { level: 'Hard', xpReward: 30, count: 1, barColor: 'bg-[#18181B]', dotColor: 'bg-[#18181B]' },
];

export const SUBMISSIONS_HISTORY = [
  {
    id: 'sub-1',
    problem: 'BankAccount Class',
    subject: 'Java',
    verdict: 'Accepted',
    language: 'Java 21',
    date: 'Today, 10:42 AM',
    xp: 10,
  },
  {
    id: 'sub-2',
    problem: 'Reverse Linked List',
    subject: 'DSA',
    verdict: 'Accepted',
    language: 'Java 21',
    date: 'Yesterday',
    xp: 20,
  },
  {
    id: 'sub-3',
    problem: 'Exception Handling Quiz',
    subject: 'Java',
    verdict: 'Runtime Error',
    language: 'Java 21',
    date: '2 days ago',
    xp: 0,
  },
  {
    id: 'sub-4',
    problem: 'Flexbox Layout',
    subject: 'HTML & CSS',
    verdict: 'Accepted',
    language: 'CSS',
    date: '3 days ago',
    xp: 10,
  },
  {
    id: 'sub-5',
    problem: 'Two Sum Sorted',
    subject: 'DSA',
    verdict: 'Time Limit Exceeded',
    language: 'C++ 20',
    date: '4 days ago',
    xp: 0,
  },
  {
    id: 'sub-6',
    problem: 'Binary Search Bounds',
    subject: 'DSA',
    verdict: 'Wrong Answer',
    language: 'Python 3',
    date: '5 days ago',
    xp: 0,
  },
  {
    id: 'sub-7',
    problem: 'Pointer Swap Utility',
    subject: 'C',
    verdict: 'Compilation Error',
    language: 'C17',
    date: '6 days ago',
    xp: 0,
  },
];

export const SOLVED_PROBLEMS_LIST = [
  { id: 'p-104', title: 'BankAccount Class', subject: 'Java Programming', difficulty: 'Easy', xp: 10, language: 'Java 21' },
  { id: 'p-201', title: 'Reverse Linked List', subject: 'DSA', difficulty: 'Medium', xp: 20, language: 'Java 21' },
  { id: 'p-305', title: 'Flexbox Layout', subject: 'HTML & CSS', difficulty: 'Easy', xp: 10, language: 'CSS' },
  { id: 'p-218', title: 'Balanced Parentheses', subject: 'DSA', difficulty: 'Easy', xp: 10, language: 'C++ 20' },
  { id: 'p-412', title: 'Merge K Sorted Lists', subject: 'DSA', difficulty: 'Hard', xp: 30, language: 'Java 21' },
];
