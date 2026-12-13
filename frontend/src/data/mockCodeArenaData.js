/**
 * Mock data for CodeArena Day 1 Landing & Home views.
 * Structured to map cleanly to future Spring Boot REST API responses.
 */

export const DOMAIN_CATEGORIES = ['All', 'Programming', 'Core CS', 'Web'];

export const SUBJECT_DOMAINS = [
  {
    id: 'java',
    name: 'Java Programming',
    category: 'Programming',
    topics: 'Classes, OOP, Exception Handling, Collections.',
    problemCount: 28,
    solvedCount: 8,
    difficultyLabel: 'Easy - Medium',
    xpLabel: '10-30 XP',
    ctaLabel: 'Practice Java',
  },
  {
    id: 'dsa',
    name: 'Data Structures & Algorithms',
    category: 'Core CS',
    topics: 'Arrays, Trees, Graphs, Sorting, Dynamic Programming.',
    problemCount: 42,
    solvedCount: 6,
    difficultyLabel: 'Easy - Hard',
    xpLabel: '10-50 XP',
    ctaLabel: 'Practice DSA',
  },
  {
    id: 'python',
    name: 'Python Development',
    category: 'Programming',
    topics: 'Syntax, File I/O, OOP, Comprehensions, Scripts.',
    problemCount: 35,
    solvedCount: 12,
    difficultyLabel: 'Easy - Medium',
    xpLabel: '10-30 XP',
    ctaLabel: 'Practice Python',
  },
  {
    id: 'c',
    name: 'C Programming',
    category: 'Programming',
    topics: 'Pointers, Memory Layout, Structs, Recursion.',
    problemCount: 20,
    solvedCount: 0,
    difficultyLabel: 'Easy - Hard',
    xpLabel: '10-40 XP',
    ctaLabel: 'Practice C',
  },
  {
    id: 'cpp',
    name: 'C++',
    category: 'Programming',
    topics: 'STL Containers, References, Templates, Memory.',
    problemCount: 26,
    solvedCount: 4,
    difficultyLabel: 'Medium - Hard',
    xpLabel: '20-50 XP',
    ctaLabel: 'Practice C++',
  },
  {
    id: 'html',
    name: 'HTML',
    category: 'Web',
    topics: 'Semantic Markup, Forms, Landmarks, Accessibility.',
    problemCount: 14,
    solvedCount: 6,
    difficultyLabel: 'Easy',
    xpLabel: '10-20 XP',
    ctaLabel: 'Practice HTML',
  },
  {
    id: 'css',
    name: 'CSS',
    category: 'Web',
    topics: 'Responsive Layouts, Flexbox, Grid, Media Queries.',
    problemCount: 18,
    solvedCount: 5,
    difficultyLabel: 'Easy - Medium',
    xpLabel: '10-25 XP',
    ctaLabel: 'Practice CSS',
  },
  {
    id: 'javascript',
    name: 'JavaScript',
    category: 'Web',
    topics: 'DOM Logic, Async/Await, Closures, ES6+ Methods.',
    problemCount: 30,
    solvedCount: 9,
    difficultyLabel: 'Easy - Medium',
    xpLabel: '10-30 XP',
    ctaLabel: 'Practice JS',
  },
  {
    id: 'dbms',
    name: 'DBMS',
    category: 'Core CS',
    topics: 'SQL Joins, Normalization, Indexing, ACID Transactions.',
    problemCount: 15,
    solvedCount: 0,
    difficultyLabel: 'Easy - Medium',
    xpLabel: '10-30 XP',
    ctaLabel: 'Practice DBMS',
  },
  {
    id: 'os',
    name: 'Operating Systems',
    category: 'Core CS',
    topics: 'CPU Scheduling, Deadlocks, Paging, Concurrency.',
    problemCount: 16,
    solvedCount: 2,
    difficultyLabel: 'Medium',
    xpLabel: '20-35 XP',
    ctaLabel: 'Practice OS',
  },
  {
    id: 'cn',
    name: 'Computer Networks',
    category: 'Core CS',
    topics: 'TCP/IP, OSI Layers, Subnetting, HTTP & DNS.',
    problemCount: 14,
    solvedCount: 0,
    difficultyLabel: 'Easy - Medium',
    xpLabel: '15-30 XP',
    ctaLabel: 'Practice CN',
  },
];

export const PROBLEM_OF_THE_DAY = {
  id: 'potd-reverse-linked-list',
  title: 'Reverse Linked List',
  subject: 'DSA',
  difficulty: 'Easy',
  xp: 10,
  description:
    'Given the head of a singly linked list, reverse the list iteratively and return the new head.',
};

export const WEEKLY_LEADERBOARD = [
  { rank: 1, initials: 'JG', name: 'Jaryn Gumar', meta: 'Batch A · Campus Arena', xp: 480 },
  { rank: 2, initials: 'JM', name: 'Jonas Jau', meta: 'Batch B · Campus Arena', xp: 420 },
  { rank: 3, initials: 'JJ', name: 'Jarely Gumar', meta: 'Batch B · Campus Arena', xp: 390 },
];

export const HOME_LEARNER = {
  name: 'Rohan',
  level: 4,
  xp: 340,
  nextLevelXp: 500,
};

export const RECOMMENDED_PROBLEM = {
  id: 104,
  subject: 'Java Programming',
  title: 'Problem #104: BankAccount Class',
  difficulty: 'Easy',
  xp: 10,
  topic: 'OOP / Classes',
};
