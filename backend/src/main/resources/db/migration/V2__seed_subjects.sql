-- CodeArena V2 Seed Migration: Core Subjects
-- Target: TiDB Cloud Serverless (MySQL 8.0 compatible)

INSERT INTO subjects (slug, name, category, description, display_order, is_active)
VALUES
    (
        'dsa',
        'Data Structures & Algorithms',
        'Core CS',
        'Build algorithmic problem-solving skills across arrays, linked lists, trees, graphs, sorting, and dynamic programming.',
        1,
        TRUE
    ),
    (
        'java',
        'Java',
        'Programming',
        'Practice object-oriented design, collections, exception handling, streams, and Java 21 standard library fundamentals.',
        2,
        TRUE
    ),
    (
        'c',
        'C Programming',
        'Programming',
        'Master memory layout, pointers, structs, recursion, and low-level problem solving in C.',
        3,
        TRUE
    ),
    (
        'cpp',
        'C++ Programming',
        'Programming',
        'Strengthen fluency with STL containers, references, templates, and efficient systems-level coding in C++.',
        4,
        TRUE
    ),
    (
        'python',
        'Python',
        'Programming',
        'Write clean, idiomatic Python using lists, dictionaries, comprehensions, functions, and modular scripts.',
        5,
        TRUE
    ),
    (
        'html',
        'HTML',
        'Web',
        'Structure accessible, semantic web documents using proper landmarks, forms, and media elements.',
        6,
        TRUE
    ),
    (
        'css',
        'CSS',
        'Web',
        'Design responsive layouts with Flexbox, Grid, typography scale, and mobile-first media queries.',
        7,
        TRUE
    ),
    (
        'javascript',
        'JavaScript',
        'Web',
        'Practice DOM logic, asynchronous programming, closures, and modern ES6+ data transformations.',
        8,
        TRUE
    ),
    (
        'dbms',
        'Database Management Systems',
        'Core CS',
        'Explore relational modeling, normalization, SQL joins, indexing, and ACID transaction properties.',
        9,
        TRUE
    ),
    (
        'os',
        'Operating Systems',
        'Core CS',
        'Understand CPU scheduling, process synchronization, deadlocks, paging, and virtual memory management.',
        10,
        TRUE
    ),
    (
        'computer-networks',
        'Computer Networks',
        'Core CS',
        'Review OSI and TCP/IP layers, IP subnetting, HTTP fundamentals, routing protocols, and socket concepts.',
        11,
        TRUE
    );
