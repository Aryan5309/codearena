/**
 * DAY 1 STATIC DEMONSTRATION DATA
 *
 * These subjects are static client-side examples used solely to preview the
 * multi-subject structure on Day 1. They do NOT represent live database
 * records. In later phases, subjects will be fetched from MySQL via the
 * Spring Boot REST API (/api/subjects).
 */
export const SUBJECT_CATEGORIES = ['All', 'Core CS', 'Programming', 'Web'];

export const DEMO_SUBJECTS = [
  {
    id: 'dsa',
    index: '01',
    shortCode: 'DSA',
    motif: 'O(n log n)',
    name: 'Data Structures & Algorithms',
    category: 'Core CS',
    primaryTone: '#4059C7',
    secondaryTone: '#D8785B',
    formType: 'tree',
    featured: true,
    summary:
      'Build algorithmic thinking across arrays, linked lists, trees, graphs, recursion, and dynamic programming.',
    focusAreas: ['Arrays & Strings', 'Trees & Graphs', 'Sorting & Searching'],
    codePreview: [
      'int mid = left + (right - left) / 2;',
      'if (nums[mid] == target) return mid;',
    ],
  },
  {
    id: 'java',
    index: '02',
    shortCode: 'JAVA',
    motif: 'public class',
    name: 'Java Programming',
    category: 'Programming',
    primaryTone: '#20283D',
    secondaryTone: '#D8785B',
    formType: 'strata',
    featured: false,
    summary:
      'Practice object-oriented design, collections, exception handling, streams, and standard library fundamentals.',
    focusAreas: ['OOP & Interfaces', 'Collections API', 'Exceptions & Streams'],
    codePreview: [
      'record Solution(int id, String status) {}',
      'list.stream().filter(Objects::nonNull).toList();',
    ],
  },
  {
    id: 'c',
    index: '03',
    shortCode: 'C',
    motif: '*ptr',
    name: 'C Programming',
    category: 'Programming',
    primaryTone: '#20283D',
    secondaryTone: '#4059C7',
    formType: 'blocks',
    featured: false,
    summary:
      'Master memory layout, pointers, structs, recursion, and low-level problem solving in C.',
    focusAreas: ['Pointers & Memory', 'Structs & Arrays', 'Bitwise Logic'],
    codePreview: [
      'void swap(int *a, int *b) {',
      '  int tmp = *a; *a = *b; *b = tmp;',
    ],
  },
  {
    id: 'cpp',
    index: '04',
    shortCode: 'C++',
    motif: 'std::vector',
    name: 'C++',
    category: 'Programming',
    primaryTone: '#4059C7',
    secondaryTone: '#20283D',
    formType: 'prisms',
    featured: false,
    summary:
      'Strengthen fluency with STL containers, references, templates, and efficient systems-level coding.',
    focusAreas: ['STL Containers', 'Templates', 'Memory & References'],
    codePreview: [
      'std::vector<int> dp(n + 1, 0);',
      'std::sort(dp.begin(), dp.end());',
    ],
  },
  {
    id: 'python',
    index: '05',
    shortCode: 'PY',
    motif: 'def solve():',
    name: 'Python',
    category: 'Programming',
    primaryTone: '#D8785B',
    secondaryTone: '#20283D',
    formType: 'loops',
    featured: false,
    summary:
      'Write clean, idiomatic Python using comprehensions, dictionaries, functions, and modular scripts.',
    focusAreas: ['Lists & Dicts', 'Functions & Modules', 'String Processing'],
    codePreview: [
      'freq = {ch: s.count(ch) for ch in set(s)}',
      'return max(freq, key=freq.get)',
    ],
  },
  {
    id: 'html',
    index: '06',
    shortCode: 'HTML',
    motif: '<main>',
    name: 'HTML',
    category: 'Web',
    primaryTone: '#D8785B',
    secondaryTone: '#4059C7',
    formType: 'frames',
    featured: false,
    summary:
      'Structure accessible, semantic web documents with proper landmarks, forms, and media elements.',
    focusAreas: ['Semantic Tags', 'Forms & Inputs', 'Accessibility'],
    codePreview: [
      '<main aria-labelledby="arena-title">',
      '  <section role="region">...</section>',
    ],
  },
  {
    id: 'css',
    index: '07',
    shortCode: 'CSS',
    motif: '@media',
    name: 'CSS',
    category: 'Web',
    primaryTone: '#4059C7',
    secondaryTone: '#D9D5CB',
    formType: 'planes',
    featured: false,
    summary:
      'Design responsive layouts using Flexbox, Grid, typography scale, and mobile-first media queries.',
    focusAreas: ['Flexbox & Grid', 'Responsive Design', 'Box Model'],
    codePreview: [
      '.grid-stage { display: grid;',
      '  grid-template-columns: repeat(12, 1fr); }',
    ],
  },
  {
    id: 'javascript',
    index: '08',
    shortCode: 'JS',
    motif: 'async/await',
    name: 'JavaScript',
    category: 'Web',
    primaryTone: '#20283D',
    secondaryTone: '#D8785B',
    formType: 'orbital',
    featured: true,
    summary:
      'Practice DOM logic, asynchronous programming, closures, and modern ES6+ data transformations.',
    focusAreas: ['ES6+ Fundamentals', 'Async & Promises', 'Array Methods'],
    codePreview: [
      'const res = await fetch("/api/health");',
      'const { status } = await res.json();',
    ],
  },
  {
    id: 'dbms',
    index: '09',
    shortCode: 'DBMS',
    motif: 'SELECT *',
    name: 'Database Management Systems',
    category: 'Core CS',
    primaryTone: '#4059C7',
    secondaryTone: '#D8785B',
    formType: 'cylinders',
    featured: false,
    summary:
      'Explore relational modeling, normalization, SQL joins, indexing, and transaction properties.',
    focusAreas: ['SQL Queries', 'Normalization', 'Transactions & ACID'],
    codePreview: [
      'SELECT u.handle, SUM(s.xp) AS total_xp',
      'FROM users u JOIN submissions s ON ...',
    ],
  },
  {
    id: 'os',
    index: '10',
    shortCode: 'OS',
    motif: 'fork()',
    name: 'Operating Systems',
    category: 'Core CS',
    primaryTone: '#D8785B',
    secondaryTone: '#20283D',
    formType: 'rings',
    featured: false,
    summary:
      'Understand process scheduling, synchronization, deadlocks, paging, and memory management.',
    focusAreas: ['CPU Scheduling', 'Concurrency', 'Virtual Memory'],
    codePreview: [
      'pthread_mutex_lock(&queue_lock);',
      'dispatch_next_process(ready_queue);',
    ],
  },
  {
    id: 'cn',
    index: '11',
    shortCode: 'CN',
    motif: 'TCP/IP',
    name: 'Computer Networks',
    category: 'Core CS',
    primaryTone: '#20283D',
    secondaryTone: '#4059C7',
    formType: 'mesh',
    featured: false,
    summary:
      'Review OSI/TCP-IP layers, subnetting, HTTP fundamentals, routing protocols, and socket concepts.',
    focusAreas: ['TCP/IP & OSI', 'IP Subnetting', 'HTTP & DNS'],
    codePreview: [
      'GET /api/health HTTP/1.1',
      'Host: localhost:8080 · 200 OK',
    ],
  },
];
