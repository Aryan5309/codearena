-- CodeArena V12 Migration: Stage 18.2 Curated Topics & Initial MCQ Content Pack
-- Target: TiDB Cloud Serverless (MySQL 8.0 compatible) & H2 MySQL-mode tests
-- Additive & idempotent: never modifies V1-V11 or duplicates existing rows.
-- Coverage: 53 topics + 150 unique MCQs (30 each: DSA, Java, DBMS, OS, Computer Networks).
-- Note: DBMS includes both MCQ practice topics and future isolated SQL practical topics.

-- ==========================================
-- 1. DSA TOPICS (10)
-- ==========================================
INSERT INTO topics (subject_id, name, slug, description, display_order, is_published)
SELECT s.id, 'Arrays', 'arrays', 'Contiguous memory, two pointers, prefix sums, and subarray patterns.', 1, TRUE
FROM subjects s WHERE s.slug = 'dsa' AND NOT EXISTS (SELECT 1 FROM topics t WHERE t.subject_id = s.id AND t.slug = 'arrays');

INSERT INTO topics (subject_id, name, slug, description, display_order, is_published)
SELECT s.id, 'Strings', 'strings', 'Character manipulation, palindromes, sliding windows, and pattern matching.', 2, TRUE
FROM subjects s WHERE s.slug = 'dsa' AND NOT EXISTS (SELECT 1 FROM topics t WHERE t.subject_id = s.id AND t.slug = 'strings');

INSERT INTO topics (subject_id, name, slug, description, display_order, is_published)
SELECT s.id, 'Searching', 'searching', 'Linear search, binary search, search on answer, and boundary conditions.', 3, TRUE
FROM subjects s WHERE s.slug = 'dsa' AND NOT EXISTS (SELECT 1 FROM topics t WHERE t.subject_id = s.id AND t.slug = 'searching');

INSERT INTO topics (subject_id, name, slug, description, display_order, is_published)
SELECT s.id, 'Sorting', 'sorting', 'Comparison sorts, merge/quick/heap sort, stability, and time-space tradeoffs.', 4, TRUE
FROM subjects s WHERE s.slug = 'dsa' AND NOT EXISTS (SELECT 1 FROM topics t WHERE t.subject_id = s.id AND t.slug = 'sorting');

INSERT INTO topics (subject_id, name, slug, description, display_order, is_published)
SELECT s.id, 'Linked Lists', 'linked-lists', 'Singly/doubly linked lists, fast-slow pointers, reversal, and cycle detection.', 5, TRUE
FROM subjects s WHERE s.slug = 'dsa' AND NOT EXISTS (SELECT 1 FROM topics t WHERE t.subject_id = s.id AND t.slug = 'linked-lists');

INSERT INTO topics (subject_id, name, slug, description, display_order, is_published)
SELECT s.id, 'Stacks', 'stacks', 'LIFO structures, bracket matching, monotonic stacks, and expression evaluation.', 6, TRUE
FROM subjects s WHERE s.slug = 'dsa' AND NOT EXISTS (SELECT 1 FROM topics t WHERE t.subject_id = s.id AND t.slug = 'stacks');

INSERT INTO topics (subject_id, name, slug, description, display_order, is_published)
SELECT s.id, 'Queues', 'queues', 'FIFO queues, circular buffers, deques, and BFS scheduling.', 7, TRUE
FROM subjects s WHERE s.slug = 'dsa' AND NOT EXISTS (SELECT 1 FROM topics t WHERE t.subject_id = s.id AND t.slug = 'queues');

INSERT INTO topics (subject_id, name, slug, description, display_order, is_published)
SELECT s.id, 'Trees', 'trees', 'Binary trees, BSTs, traversals, balanced trees, and tree height properties.', 8, TRUE
FROM subjects s WHERE s.slug = 'dsa' AND NOT EXISTS (SELECT 1 FROM topics t WHERE t.subject_id = s.id AND t.slug = 'trees');

INSERT INTO topics (subject_id, name, slug, description, display_order, is_published)
SELECT s.id, 'Recursion', 'recursion', 'Base cases, call stacks, recurrence relations, and divide-and-conquer.', 9, TRUE
FROM subjects s WHERE s.slug = 'dsa' AND NOT EXISTS (SELECT 1 FROM topics t WHERE t.subject_id = s.id AND t.slug = 'recursion');

INSERT INTO topics (subject_id, name, slug, description, display_order, is_published)
SELECT s.id, 'Hashing', 'hashing', 'Hash functions, collision resolution, load factor, and constant-time lookups.', 10, TRUE
FROM subjects s WHERE s.slug = 'dsa' AND NOT EXISTS (SELECT 1 FROM topics t WHERE t.subject_id = s.id AND t.slug = 'hashing');

-- ==========================================
-- 2. JAVA TOPICS (11)
-- ==========================================
INSERT INTO topics (subject_id, name, slug, description, display_order, is_published)
SELECT s.id, 'Java Basics', 'java-basics', 'JVM/JRE/JDK architecture, entry point, compilation, and basic I/O.', 1, TRUE
FROM subjects s WHERE s.slug = 'java' AND NOT EXISTS (SELECT 1 FROM topics t WHERE t.subject_id = s.id AND t.slug = 'java-basics');

INSERT INTO topics (subject_id, name, slug, description, display_order, is_published)
SELECT s.id, 'Data Types', 'data-types', 'Primitives, reference types, Strings, autoboxing, and type casting.', 2, TRUE
FROM subjects s WHERE s.slug = 'java' AND NOT EXISTS (SELECT 1 FROM topics t WHERE t.subject_id = s.id AND t.slug = 'data-types');

INSERT INTO topics (subject_id, name, slug, description, display_order, is_published)
SELECT s.id, 'Operators', 'operators', 'Arithmetic, bitwise, logical short-circuiting, and operator precedence.', 3, TRUE
FROM subjects s WHERE s.slug = 'java' AND NOT EXISTS (SELECT 1 FROM topics t WHERE t.subject_id = s.id AND t.slug = 'operators');

INSERT INTO topics (subject_id, name, slug, description, display_order, is_published)
SELECT s.id, 'Control Flow', 'control-flow', 'Conditionals, switch expressions, loops, break, and continue.', 4, TRUE
FROM subjects s WHERE s.slug = 'java' AND NOT EXISTS (SELECT 1 FROM topics t WHERE t.subject_id = s.id AND t.slug = 'control-flow');

INSERT INTO topics (subject_id, name, slug, description, display_order, is_published)
SELECT s.id, 'OOP', 'oop', 'Classes, objects, constructors, encapsulation, this keyword, and static members.', 5, TRUE
FROM subjects s WHERE s.slug = 'java' AND NOT EXISTS (SELECT 1 FROM topics t WHERE t.subject_id = s.id AND t.slug = 'oop');

INSERT INTO topics (subject_id, name, slug, description, display_order, is_published)
SELECT s.id, 'Inheritance', 'inheritance', 'extends, super, constructor chaining, and final classes.', 6, TRUE
FROM subjects s WHERE s.slug = 'java' AND NOT EXISTS (SELECT 1 FROM topics t WHERE t.subject_id = s.id AND t.slug = 'inheritance');

INSERT INTO topics (subject_id, name, slug, description, display_order, is_published)
SELECT s.id, 'Polymorphism', 'polymorphism', 'Method overloading, overriding, and dynamic method dispatch.', 7, TRUE
FROM subjects s WHERE s.slug = 'java' AND NOT EXISTS (SELECT 1 FROM topics t WHERE t.subject_id = s.id AND t.slug = 'polymorphism');

INSERT INTO topics (subject_id, name, slug, description, display_order, is_published)
SELECT s.id, 'Abstraction', 'abstraction', 'Abstract classes, abstract methods, and partial implementation contracts.', 8, TRUE
FROM subjects s WHERE s.slug = 'java' AND NOT EXISTS (SELECT 1 FROM topics t WHERE t.subject_id = s.id AND t.slug = 'abstraction');

INSERT INTO topics (subject_id, name, slug, description, display_order, is_published)
SELECT s.id, 'Interfaces', 'interfaces', 'Multiple inheritance of type, default/static methods, and functional interfaces.', 9, TRUE
FROM subjects s WHERE s.slug = 'java' AND NOT EXISTS (SELECT 1 FROM topics t WHERE t.subject_id = s.id AND t.slug = 'interfaces');

INSERT INTO topics (subject_id, name, slug, description, display_order, is_published)
SELECT s.id, 'Collections', 'collections', 'List, Set, Queue, Map implementations, hashing contracts, and iterators.', 10, TRUE
FROM subjects s WHERE s.slug = 'java' AND NOT EXISTS (SELECT 1 FROM topics t WHERE t.subject_id = s.id AND t.slug = 'collections');

INSERT INTO topics (subject_id, name, slug, description, display_order, is_published)
SELECT s.id, 'Exception Handling', 'exception-handling', 'Checked vs unchecked exceptions, try-with-resources, and finally semantics.', 11, TRUE
FROM subjects s WHERE s.slug = 'java' AND NOT EXISTS (SELECT 1 FROM topics t WHERE t.subject_id = s.id AND t.slug = 'exception-handling');

-- ==========================================
-- 3. DBMS TOPICS (12) — Dual-mode: MCQs + future Practical SQL
-- ==========================================
INSERT INTO topics (subject_id, name, slug, description, display_order, is_published)
SELECT s.id, 'DBMS Fundamentals', 'dbms-fundamentals', 'Three-schema architecture, data independence, and DBMS vs file systems.', 1, TRUE
FROM subjects s WHERE s.slug = 'dbms' AND NOT EXISTS (SELECT 1 FROM topics t WHERE t.subject_id = s.id AND t.slug = 'dbms-fundamentals');

INSERT INTO topics (subject_id, name, slug, description, display_order, is_published)
SELECT s.id, 'ER Model', 'er-model', 'Entities, weak entities, cardinality ratios, participation, and attributes.', 2, TRUE
FROM subjects s WHERE s.slug = 'dbms' AND NOT EXISTS (SELECT 1 FROM topics t WHERE t.subject_id = s.id AND t.slug = 'er-model');

INSERT INTO topics (subject_id, name, slug, description, display_order, is_published)
SELECT s.id, 'Relational Model', 'relational-model', 'Relations, tuples, domains, relational algebra, and integrity rules.', 3, TRUE
FROM subjects s WHERE s.slug = 'dbms' AND NOT EXISTS (SELECT 1 FROM topics t WHERE t.subject_id = s.id AND t.slug = 'relational-model');

INSERT INTO topics (subject_id, name, slug, description, display_order, is_published)
SELECT s.id, 'Keys', 'keys', 'Superkeys, candidate keys, primary keys, alternate keys, and foreign keys.', 4, TRUE
FROM subjects s WHERE s.slug = 'dbms' AND NOT EXISTS (SELECT 1 FROM topics t WHERE t.subject_id = s.id AND t.slug = 'keys');

INSERT INTO topics (subject_id, name, slug, description, display_order, is_published)
SELECT s.id, 'Functional Dependencies', 'functional-dependencies', 'Attribute closure, Armstrong axioms, and minimal canonical covers.', 5, TRUE
FROM subjects s WHERE s.slug = 'dbms' AND NOT EXISTS (SELECT 1 FROM topics t WHERE t.subject_id = s.id AND t.slug = 'functional-dependencies');

INSERT INTO topics (subject_id, name, slug, description, display_order, is_published)
SELECT s.id, 'Normalization', 'normalization', '1NF, 2NF, 3NF, BCNF, lossless joins, and dependency preservation.', 6, TRUE
FROM subjects s WHERE s.slug = 'dbms' AND NOT EXISTS (SELECT 1 FROM topics t WHERE t.subject_id = s.id AND t.slug = 'normalization');

INSERT INTO topics (subject_id, name, slug, description, display_order, is_published)
SELECT s.id, 'SQL', 'sql', 'DDL, DML, WHERE, GROUP BY, HAVING, subqueries, and aggregates.', 7, TRUE
FROM subjects s WHERE s.slug = 'dbms' AND NOT EXISTS (SELECT 1 FROM topics t WHERE t.subject_id = s.id AND t.slug = 'sql');

INSERT INTO topics (subject_id, name, slug, description, display_order, is_published)
SELECT s.id, 'Joins', 'joins', 'INNER, LEFT, RIGHT, FULL OUTER, CROSS, and self joins.', 8, TRUE
FROM subjects s WHERE s.slug = 'dbms' AND NOT EXISTS (SELECT 1 FROM topics t WHERE t.subject_id = s.id AND t.slug = 'joins');

INSERT INTO topics (subject_id, name, slug, description, display_order, is_published)
SELECT s.id, 'Transactions', 'transactions', 'Transaction states, schedules, serializability, and recoverability.', 9, TRUE
FROM subjects s WHERE s.slug = 'dbms' AND NOT EXISTS (SELECT 1 FROM topics t WHERE t.subject_id = s.id AND t.slug = 'transactions');

INSERT INTO topics (subject_id, name, slug, description, display_order, is_published)
SELECT s.id, 'ACID Properties', 'acid-properties', 'Atomicity, Consistency, Isolation, Durability, and write-ahead logging.', 10, TRUE
FROM subjects s WHERE s.slug = 'dbms' AND NOT EXISTS (SELECT 1 FROM topics t WHERE t.subject_id = s.id AND t.slug = 'acid-properties');

INSERT INTO topics (subject_id, name, slug, description, display_order, is_published)
SELECT s.id, 'Concurrency Control', 'concurrency-control', '2PL, timestamps, phantom reads, isolation levels, and MVCC.', 11, TRUE
FROM subjects s WHERE s.slug = 'dbms' AND NOT EXISTS (SELECT 1 FROM topics t WHERE t.subject_id = s.id AND t.slug = 'concurrency-control');

INSERT INTO topics (subject_id, name, slug, description, display_order, is_published)
SELECT s.id, 'Indexing', 'indexing', 'B-Trees, B+ Trees, clustered vs secondary indexes, and hash indexing.', 12, TRUE
FROM subjects s WHERE s.slug = 'dbms' AND NOT EXISTS (SELECT 1 FROM topics t WHERE t.subject_id = s.id AND t.slug = 'indexing');

-- ==========================================
-- 4. OPERATING SYSTEMS TOPICS (10)
-- ==========================================
INSERT INTO topics (subject_id, name, slug, description, display_order, is_published)
SELECT s.id, 'OS Fundamentals', 'os-fundamentals', 'Kernel vs user mode, system calls, interrupts, and OS architectures.', 1, TRUE
FROM subjects s WHERE s.slug = 'os' AND NOT EXISTS (SELECT 1 FROM topics t WHERE t.subject_id = s.id AND t.slug = 'os-fundamentals');

INSERT INTO topics (subject_id, name, slug, description, display_order, is_published)
SELECT s.id, 'Process Management', 'process-management', 'PCB, process states, context switching, fork(), and zombies.', 2, TRUE
FROM subjects s WHERE s.slug = 'os' AND NOT EXISTS (SELECT 1 FROM topics t WHERE t.subject_id = s.id AND t.slug = 'process-management');

INSERT INTO topics (subject_id, name, slug, description, display_order, is_published)
SELECT s.id, 'CPU Scheduling', 'cpu-scheduling', 'FCFS, SJF, SRTF, Round Robin, priority scheduling, and starvation.', 3, TRUE
FROM subjects s WHERE s.slug = 'os' AND NOT EXISTS (SELECT 1 FROM topics t WHERE t.subject_id = s.id AND t.slug = 'cpu-scheduling');

INSERT INTO topics (subject_id, name, slug, description, display_order, is_published)
SELECT s.id, 'Threads', 'threads', 'User vs kernel threads, multithreading models, and shared address space.', 4, TRUE
FROM subjects s WHERE s.slug = 'os' AND NOT EXISTS (SELECT 1 FROM topics t WHERE t.subject_id = s.id AND t.slug = 'threads');

INSERT INTO topics (subject_id, name, slug, description, display_order, is_published)
SELECT s.id, 'Synchronization', 'synchronization', 'Critical section, mutexes, semaphores, monitors, and race conditions.', 5, TRUE
FROM subjects s WHERE s.slug = 'os' AND NOT EXISTS (SELECT 1 FROM topics t WHERE t.subject_id = s.id AND t.slug = 'synchronization');

INSERT INTO topics (subject_id, name, slug, description, display_order, is_published)
SELECT s.id, 'Deadlocks', 'deadlocks', 'Coffman conditions, Banker algorithm, detection, and recovery.', 6, TRUE
FROM subjects s WHERE s.slug = 'os' AND NOT EXISTS (SELECT 1 FROM topics t WHERE t.subject_id = s.id AND t.slug = 'deadlocks');

INSERT INTO topics (subject_id, name, slug, description, display_order, is_published)
SELECT s.id, 'Memory Management', 'memory-management', 'Contiguous allocation, fragmentation, paging, and segmentation.', 7, TRUE
FROM subjects s WHERE s.slug = 'os' AND NOT EXISTS (SELECT 1 FROM topics t WHERE t.subject_id = s.id AND t.slug = 'memory-management');

INSERT INTO topics (subject_id, name, slug, description, display_order, is_published)
SELECT s.id, 'Virtual Memory', 'virtual-memory', 'Demand paging, page replacement (LRU/FIFO/Optimal), TLB, and thrashing.', 8, TRUE
FROM subjects s WHERE s.slug = 'os' AND NOT EXISTS (SELECT 1 FROM topics t WHERE t.subject_id = s.id AND t.slug = 'virtual-memory');

INSERT INTO topics (subject_id, name, slug, description, display_order, is_published)
SELECT s.id, 'File Systems', 'file-systems', 'Inodes, allocation strategies, directory structures, and journaling.', 9, TRUE
FROM subjects s WHERE s.slug = 'os' AND NOT EXISTS (SELECT 1 FROM topics t WHERE t.subject_id = s.id AND t.slug = 'file-systems');

INSERT INTO topics (subject_id, name, slug, description, display_order, is_published)
SELECT s.id, 'Disk Scheduling', 'disk-scheduling', 'Seek time, FCFS, SSTF, SCAN, C-SCAN, and LOOK algorithms.', 10, TRUE
FROM subjects s WHERE s.slug = 'os' AND NOT EXISTS (SELECT 1 FROM topics t WHERE t.subject_id = s.id AND t.slug = 'disk-scheduling');

-- ==========================================
-- 5. COMPUTER NETWORKS TOPICS (10)
-- ==========================================
INSERT INTO topics (subject_id, name, slug, description, display_order, is_published)
SELECT s.id, 'Network Fundamentals', 'network-fundamentals', 'Topologies, bandwidth, latency, propagation delay, and switching.', 1, TRUE
FROM subjects s WHERE s.slug = 'computer-networks' AND NOT EXISTS (SELECT 1 FROM topics t WHERE t.subject_id = s.id AND t.slug = 'network-fundamentals');

INSERT INTO topics (subject_id, name, slug, description, display_order, is_published)
SELECT s.id, 'OSI Model', 'osi-model', 'Seven OSI layers, encapsulation, PDUs, and layer responsibilities.', 2, TRUE
FROM subjects s WHERE s.slug = 'computer-networks' AND NOT EXISTS (SELECT 1 FROM topics t WHERE t.subject_id = s.id AND t.slug = 'osi-model');

INSERT INTO topics (subject_id, name, slug, description, display_order, is_published)
SELECT s.id, 'TCP/IP', 'tcp-ip', 'Four-layer TCP/IP suite, mapping to OSI, and socket addressing.', 3, TRUE
FROM subjects s WHERE s.slug = 'computer-networks' AND NOT EXISTS (SELECT 1 FROM topics t WHERE t.subject_id = s.id AND t.slug = 'tcp-ip');

INSERT INTO topics (subject_id, name, slug, description, display_order, is_published)
SELECT s.id, 'Physical Layer', 'physical-layer', 'Guided/unguided media, bit rate, baud rate, and Nyquist/Shannon limits.', 4, TRUE
FROM subjects s WHERE s.slug = 'computer-networks' AND NOT EXISTS (SELECT 1 FROM topics t WHERE t.subject_id = s.id AND t.slug = 'physical-layer');

INSERT INTO topics (subject_id, name, slug, description, display_order, is_published)
SELECT s.id, 'Data Link Layer', 'data-link-layer', 'Framing, MAC addresses, CRC, CSMA/CD, ARP, and sliding window protocols.', 5, TRUE
FROM subjects s WHERE s.slug = 'computer-networks' AND NOT EXISTS (SELECT 1 FROM topics t WHERE t.subject_id = s.id AND t.slug = 'data-link-layer');

INSERT INTO topics (subject_id, name, slug, description, display_order, is_published)
SELECT s.id, 'Network Layer', 'network-layer', 'IPv4/IPv6 addressing, CIDR subnetting, NAT, fragmentation, and ICMP.', 6, TRUE
FROM subjects s WHERE s.slug = 'computer-networks' AND NOT EXISTS (SELECT 1 FROM topics t WHERE t.subject_id = s.id AND t.slug = 'network-layer');

INSERT INTO topics (subject_id, name, slug, description, display_order, is_published)
SELECT s.id, 'Transport Layer', 'transport-layer', 'TCP vs UDP, 3-way handshake, flow control, and congestion control.', 7, TRUE
FROM subjects s WHERE s.slug = 'computer-networks' AND NOT EXISTS (SELECT 1 FROM topics t WHERE t.subject_id = s.id AND t.slug = 'transport-layer');

INSERT INTO topics (subject_id, name, slug, description, display_order, is_published)
SELECT s.id, 'Application Layer', 'application-layer', 'HTTP/HTTPS, DNS, SMTP, FTP, DHCP, and default port numbers.', 8, TRUE
FROM subjects s WHERE s.slug = 'computer-networks' AND NOT EXISTS (SELECT 1 FROM topics t WHERE t.subject_id = s.id AND t.slug = 'application-layer');

INSERT INTO topics (subject_id, name, slug, description, display_order, is_published)
SELECT s.id, 'Routing', 'routing', 'Distance vector, link state, Dijkstra, Bellman-Ford, OSPF, and BGP.', 9, TRUE
FROM subjects s WHERE s.slug = 'computer-networks' AND NOT EXISTS (SELECT 1 FROM topics t WHERE t.subject_id = s.id AND t.slug = 'routing');

INSERT INTO topics (subject_id, name, slug, description, display_order, is_published)
SELECT s.id, 'Network Security', 'network-security', 'TLS, symmetric/asymmetric encryption, firewalls, DNS spoofing, and DDoS.', 10, TRUE
FROM subjects s WHERE s.slug = 'computer-networks' AND NOT EXISTS (SELECT 1 FROM topics t WHERE t.subject_id = s.id AND t.slug = 'network-security');

-- ==========================================
-- 6. LINK EXISTING V3 CODING PROBLEMS TO MATCHING TOPICS (safe, idempotent)
-- ==========================================
UPDATE problems SET topic_id = (SELECT t.id FROM topics t JOIN subjects s ON t.subject_id = s.id WHERE s.slug = 'dsa' AND t.slug = 'arrays') WHERE slug IN ('two-sum', 'reverse-an-array', 'maximum-subarray-sum') AND topic_id IS NULL;
UPDATE problems SET topic_id = (SELECT t.id FROM topics t JOIN subjects s ON t.subject_id = s.id WHERE s.slug = 'dsa' AND t.slug = 'stacks') WHERE slug = 'valid-parentheses' AND topic_id IS NULL;
UPDATE problems SET topic_id = (SELECT t.id FROM topics t JOIN subjects s ON t.subject_id = s.id WHERE s.slug = 'dsa' AND t.slug = 'searching') WHERE slug = 'binary-search' AND topic_id IS NULL;
UPDATE problems SET topic_id = (SELECT t.id FROM topics t JOIN subjects s ON t.subject_id = s.id WHERE s.slug = 'java' AND t.slug = 'java-basics') WHERE slug = 'hello-java' AND topic_id IS NULL;
UPDATE problems SET topic_id = (SELECT t.id FROM topics t JOIN subjects s ON t.subject_id = s.id WHERE s.slug = 'java' AND t.slug = 'data-types') WHERE slug IN ('reverse-a-string', 'palindrome-check') AND topic_id IS NULL;
UPDATE problems SET topic_id = (SELECT t.id FROM topics t JOIN subjects s ON t.subject_id = s.id WHERE s.slug = 'java' AND t.slug = 'collections') WHERE slug = 'find-duplicate-elements' AND topic_id IS NULL;
UPDATE problems SET topic_id = (SELECT t.id FROM topics t JOIN subjects s ON t.subject_id = s.id WHERE s.slug = 'java' AND t.slug = 'control-flow') WHERE slug = 'student-marks-calculator' AND topic_id IS NULL;

-- ==========================================
-- 7. DSA MCQs (30)
-- ==========================================
INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'What is the time complexity of accessing an element by index in a contiguous array?', 'O(1)', 'O(log n)', 'O(n)', 'O(n log n)', 'A', 'Arrays store elements contiguously, so base_address + index * element_size computes the location in constant time.', 5, 1, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dsa' AND t.slug = 'arrays'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'What is the time complexity of accessing an element by index in a contiguous array?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'Which algorithm finds the maximum contiguous subarray sum in O(n) time and O(1) space?', 'Binary Search', 'Kadane''s Algorithm', 'Kruskal''s Algorithm', 'Counting Sort', 'B', 'Kadane''s algorithm tracks the best subarray ending at each index in a single linear pass with constant extra memory.', 10, 2, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dsa' AND t.slug = 'arrays'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which algorithm finds the maximum contiguous subarray sum in O(n) time and O(1) space?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'What is the worst-case time complexity of inserting an element at index 0 of a dynamic array of size n?', 'O(1)', 'O(log n)', 'O(n)', 'O(n^2)', 'C', 'Inserting at the front requires shifting all n existing elements one position to the right.', 5, 3, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dsa' AND t.slug = 'arrays'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'What is the worst-case time complexity of inserting an element at index 0 of a dynamic array of size n?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'What is the worst-case time complexity of naive pattern matching for pattern length m in text length n?', 'O(n + m)', 'O(n log m)', 'O(n * m)', 'O(m^2)', 'C', 'Naive matching shifts the pattern by one character at a time and may compare up to m characters at each of roughly n alignments.', 10, 4, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dsa' AND t.slug = 'strings'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'What is the worst-case time complexity of naive pattern matching for pattern length m in text length n?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'HARD', 'Which string-matching algorithm precomputes a longest proper prefix-suffix (LPS) array to run in O(n + m) time?', 'KMP Algorithm', 'Bubble Match', 'Shell Search', 'Selection Scan', 'A', 'Knuth-Morris-Pratt (KMP) uses the LPS array to avoid re-scanning characters that already matched.', 15, 5, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dsa' AND t.slug = 'strings'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which string-matching algorithm precomputes a longest proper prefix-suffix (LPS) array to run in O(n + m) time?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'How many distinct substrings (excluding empty string) does a string of length n with all distinct characters have?', 'n', '2^n', 'n(n + 1) / 2', 'n!', 'C', 'There are n substrings of length 1, n-1 of length 2, ..., 1 of length n, summing to n(n+1)/2.', 5, 6, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dsa' AND t.slug = 'strings'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'How many distinct substrings (excluding empty string) does a string of length n with all distinct characters have?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'Which precondition is strictly required for standard binary search to work correctly?', 'Unique elements only', 'Array must be sorted', 'Array length must be a power of 2', 'All elements must be positive', 'B', 'Binary search discards half the search space based on ordering, so the input must be sorted.', 5, 7, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dsa' AND t.slug = 'searching'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which precondition is strictly required for standard binary search to work correctly?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'Why is mid = low + (high - low) / 2 preferred over mid = (low + high) / 2?', 'It executes faster on GPUs', 'It prevents signed integer overflow', 'It handles unsorted arrays', 'It avoids division by zero', 'B', 'When low + high exceeds Integer.MAX_VALUE, (low + high) overflows; subtracting first keeps the value in bounds.', 10, 8, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dsa' AND t.slug = 'searching'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Why is mid = low + (high - low) / 2 preferred over mid = (low + high) / 2?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'In the worst case, how many comparisons does binary search make on a sorted array of 1024 elements?', 'About 10', 'About 32', 'About 512', '1024', 'A', 'log2(1024) = 10, so binary search halves the array at most ~10–11 times.', 5, 9, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dsa' AND t.slug = 'searching'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'In the worst case, how many comparisons does binary search make on a sorted array of 1024 elements?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'Which sorting algorithm guarantees O(n log n) worst-case time complexity AND is stable?', 'Quick Sort', 'Heap Sort', 'Merge Sort', 'Selection Sort', 'C', 'Merge Sort always runs in O(n log n) and preserves the relative order of equal keys when implemented properly.', 10, 10, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dsa' AND t.slug = 'sorting'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which sorting algorithm guarantees O(n log n) worst-case time complexity AND is stable?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'What is the best-case time complexity of Insertion Sort on an already sorted array?', 'O(1)', 'O(n)', 'O(n log n)', 'O(n^2)', 'B', 'Each element is compared once against its predecessor and requires no shifts, taking O(n) total time.', 5, 11, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dsa' AND t.slug = 'sorting'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'What is the best-case time complexity of Insertion Sort on an already sorted array?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'HARD', 'What is the information-theoretic lower bound for any comparison-based sorting algorithm?', 'Omega(n)', 'Omega(n log n)', 'Omega(n^2)', 'Omega(log n)', 'B', 'A decision tree with n! leaves has height at least log2(n!) = Omega(n log n).', 15, 12, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dsa' AND t.slug = 'sorting'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'What is the information-theoretic lower bound for any comparison-based sorting algorithm?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'What is the time complexity to insert a new node at the head of a singly linked list?', 'O(1)', 'O(log n)', 'O(n)', 'O(n^2)', 'A', 'Pointing newNode.next to head and updating head takes constant time.', 5, 13, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dsa' AND t.slug = 'linked-lists'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'What is the time complexity to insert a new node at the head of a singly linked list?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'Which algorithm detects a cycle in a singly linked list using O(1) extra space?', 'Dijkstra''s Algorithm', 'Floyd''s Tortoise and Hare', 'Prim''s Algorithm', 'Radix Scan', 'B', 'Moving slow by 1 step and fast by 2 steps guarantees they meet inside a cycle if one exists.', 10, 14, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dsa' AND t.slug = 'linked-lists'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which algorithm detects a cycle in a singly linked list using O(1) extra space?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'Compared to a singly linked list, what extra operation does a doubly linked list support in O(1) given a node pointer?', 'Random index access', 'Binary search', 'Deleting that node without scanning from head', 'Sorting in place', 'C', 'With both prev and next pointers, a node can unlink itself directly in O(1) time.', 10, 15, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dsa' AND t.slug = 'linked-lists'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Compared to a singly linked list, what extra operation does a doubly linked list support in O(1) given a node pointer?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'Which principle does a stack follow?', 'FIFO', 'LIFO', 'Priority order', 'Random order', 'B', 'A stack is Last-In, First-Out (LIFO): the most recently pushed element is popped first.', 5, 16, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dsa' AND t.slug = 'stacks'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which principle does a stack follow?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'Which data structure pattern solves the Next Greater Element problem in O(n) time?', 'Monotonic Stack', 'Binary Heap', 'Adjacency Matrix', 'Disjoint Set Union', 'A', 'Each element is pushed and popped at most once on a decreasing monotonic stack, giving linear time.', 10, 17, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dsa' AND t.slug = 'stacks'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which data structure pattern solves the Next Greater Element problem in O(n) time?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'What is the postfix equivalent of the infix expression (A + B) * C?', 'A B + C *', 'A B C + *', '* + A B C', 'A + B C *', 'A', 'Add A and B first (A B +), then multiply the result by C (C *).', 5, 18, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dsa' AND t.slug = 'stacks'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'What is the postfix equivalent of the infix expression (A + B) * C?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'Which graph traversal relies on a standard FIFO queue?', 'Depth-First Search (DFS)', 'Breadth-First Search (BFS)', 'Postorder DFS', 'Topological DFS', 'B', 'BFS explores vertices level by level using a First-In, First-Out queue.', 5, 19, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dsa' AND t.slug = 'queues'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which graph traversal relies on a standard FIFO queue?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'In a circular array queue of capacity N, which condition avoids wasted shifts when advancing rear?', 'rear = rear + 1', 'rear = (rear + 1) % N', 'rear = rear * 2', 'rear = N - rear', 'B', 'Modulo arithmetic wraps the rear index back to 0 when it reaches the end of the buffer.', 10, 20, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dsa' AND t.slug = 'queues'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'In a circular array queue of capacity N, which condition avoids wasted shifts when advancing rear?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'What is the amortized time complexity of enqueue and dequeue when implementing a queue using two stacks?', 'O(1)', 'O(log n)', 'O(n)', 'O(n log n)', 'A', 'Each element is pushed to stack1, moved to stack2, and popped at most once — O(1) amortized per operation.', 10, 21, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dsa' AND t.slug = 'queues'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'What is the amortized time complexity of enqueue and dequeue when implementing a queue using two stacks?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'Which traversal of a Binary Search Tree (BST) visits keys in non-decreasing sorted order?', 'Preorder', 'Inorder', 'Postorder', 'Level-order', 'B', 'Inorder traversal visits left subtree, root, then right subtree, which yields BST keys in sorted order.', 5, 22, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dsa' AND t.slug = 'trees'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which traversal of a Binary Search Tree (BST) visits keys in non-decreasing sorted order?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'What is the worst-case height of an unbalanced BST storing n keys inserted in strictly ascending order?', 'O(1)', 'O(log n)', 'O(n)', 'O(n log n)', 'C', 'Sorted insertions degenerate the BST into a skewed chain of height O(n).', 10, 23, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dsa' AND t.slug = 'trees'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'What is the worst-case height of an unbalanced BST storing n keys inserted in strictly ascending order?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'HARD', 'What is the maximum allowed balance factor magnitude |height(L) - height(R)| for every node in an AVL tree?', '0', '1', '2', 'log n', 'B', 'An AVL tree maintains |BF| <= 1 at every node using LL, RR, LR, and RL rotations.', 15, 24, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dsa' AND t.slug = 'trees'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'What is the maximum allowed balance factor magnitude |height(L) - height(R)| for every node in an AVL tree?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'What happens when a recursive function lacks a reachable base case?', 'It compiles to a loop automatically', 'It causes a stack overflow error', 'It returns null by default', 'It runs in O(1) space', 'B', 'Each recursive call adds a frame to the call stack until stack memory is exhausted.', 5, 25, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dsa' AND t.slug = 'recursion'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'What happens when a recursive function lacks a reachable base case?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'By the Master Theorem, what is the solution to T(n) = 2T(n/2) + O(n)?', 'O(n)', 'O(n log n)', 'O(n^2)', 'O(log n)', 'B', 'Here a = 2, b = 2, so n^(log_b a) = n^1, matching f(n) = O(n) — Case 2 gives O(n log n).', 10, 26, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dsa' AND t.slug = 'recursion'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'By the Master Theorem, what is the solution to T(n) = 2T(n/2) + O(n)?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'HARD', 'What is the time complexity of naive recursive Fibonacci fib(n) = fib(n-1) + fib(n-2) without memoization?', 'O(n)', 'O(n^2)', 'O(2^n)', 'O(n log n)', 'C', 'Recomputing overlapping subproblems leads to an exponential recursion tree of roughly O(2^n) calls.', 15, 27, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dsa' AND t.slug = 'recursion'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'What is the time complexity of naive recursive Fibonacci fib(n) = fib(n-1) + fib(n-2) without memoization?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'What is the average-case lookup time complexity in a well-sized hash table with a uniform hash function?', 'O(1)', 'O(log n)', 'O(n)', 'O(n log n)', 'A', 'With a bounded load factor and uniform hashing, bucket chains stay constant length on average.', 5, 28, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dsa' AND t.slug = 'hashing'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'What is the average-case lookup time complexity in a well-sized hash table with a uniform hash function?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'Which collision-resolution technique suffers most from primary clustering?', 'Separate Chaining', 'Linear Probing', 'Double Hashing', 'Cuckoo Hashing', 'B', 'Linear probing scans consecutive slots (+1), causing occupied runs to grow and merge into long clusters.', 10, 29, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dsa' AND t.slug = 'hashing'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which collision-resolution technique suffers most from primary clustering?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'HARD', 'If a hash table stores n keys across m buckets, how is the load factor alpha defined?', 'm / n', 'n / m', 'n * m', 'log(n / m)', 'B', 'Load factor alpha = n / m measures the average number of keys per bucket and triggers rehashing when high.', 15, 30, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dsa' AND t.slug = 'hashing'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'If a hash table stores n keys across m buckets, how is the load factor alpha defined?');

-- ==========================================
-- 8. JAVA MCQs (30)
-- ==========================================
INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'Which component executes compiled Java bytecode (.class files)?', 'javac', 'JVM', 'Javadoc', 'JAR utility', 'B', 'The Java Virtual Machine (JVM) loads, verifies, and executes bytecode on the host platform.', 5, 1, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'java' AND t.slug = 'java-basics'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which component executes compiled Java bytecode (.class files)?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'What is the size of the primitive int type in Java on all platforms?', '2 bytes', '4 bytes', '8 bytes', 'Platform-dependent', 'B', 'Java strictly specifies int as a 32-bit (4-byte) signed two''s complement integer on every JVM.', 5, 2, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'java' AND t.slug = 'java-basics'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'What is the size of the primitive int type in Java on all platforms?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'Which JDK tool compiles .java source files into bytecode?', 'java', 'javac', 'javap', 'jdb', 'B', 'javac compiles Java source code into .class bytecode files.', 5, 3, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'java' AND t.slug = 'java-basics'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which JDK tool compiles .java source files into bytecode?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'Which statement accurately describes String objects in Java?', 'They are mutable character arrays', 'They are immutable once created', 'They are primitive types', 'They cannot be concatenated', 'B', 'java.lang.String is immutable; operations like concat or replace return a new String instance.', 5, 4, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'java' AND t.slug = 'data-types'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which statement accurately describes String objects in Java?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'What does Integer.valueOf(100) == Integer.valueOf(100) evaluate to in Java?', 'true', 'false', 'Compilation error', 'NullPointerException', 'A', 'Java caches boxed Integer instances from -128 to 127 by default, so both calls return the same object reference.', 10, 5, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'java' AND t.slug = 'data-types'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'What does Integer.valueOf(100) == Integer.valueOf(100) evaluate to in Java?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'Which primitive type is used to represent a single 16-bit UTF-16 code unit in Java?', 'byte', 'char', 'short', 'boolean', 'B', 'Java char is an unsigned 16-bit UTF-16 code unit (0 to 65535).', 5, 6, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'java' AND t.slug = 'data-types'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which primitive type is used to represent a single 16-bit UTF-16 code unit in Java?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'What is the difference between && and & when used with boolean operands?', '&& short-circuits; & evaluates both sides', '& short-circuits; && evaluates both sides', 'No difference at all', '&& works only on ints', 'A', 'Logical && skips evaluating the right operand when the left operand is false; & always evaluates both operands.', 5, 7, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'java' AND t.slug = 'operators'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'What is the difference between && and & when used with boolean operands?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'What does the unsigned right-shift operator >>> do in Java?', 'Shifts left filling with 1s', 'Shifts right filling leftmost bits with 0s', 'Preserves the sign bit', 'Performs arithmetic modulo', 'B', '>>> always fills high-order bits with 0 regardless of whether the value is positive or negative.', 10, 8, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'java' AND t.slug = 'operators'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'What does the unsigned right-shift operator >>> do in Java?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'What does "Java".equals(null) return?', 'true', 'false', 'NullPointerException', 'Compilation error', 'B', 'String.equals safely returns false when compared with null; calling null.equals(...) throws NullPointerException.', 10, 9, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'java' AND t.slug = 'operators'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'What does "Java".equals(null) return?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'Which loop guarantees that its body executes at least once?', 'for loop', 'while loop', 'do-while loop', 'Enhanced for loop', 'C', 'do-while evaluates its condition after executing the loop body.', 5, 10, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'java' AND t.slug = 'control-flow'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which loop guarantees that its body executes at least once?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'What does the continue statement do inside a loop?', 'Terminates the entire program', 'Exits the loop immediately', 'Skips the remainder of the current iteration', 'Restarts main()', 'C', 'continue jumps to the next iteration update/condition check of the enclosing loop.', 5, 11, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'java' AND t.slug = 'control-flow'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'What does the continue statement do inside a loop?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'Which OOP pillar bundles data and methods while restricting direct field access?', 'Encapsulation', 'Overloading', 'Serialization', 'Reflection', 'A', 'Encapsulation hides internal state behind private fields and controlled public methods.', 5, 12, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'java' AND t.slug = 'oop'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which OOP pillar bundles data and methods while restricting direct field access?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'When does Java provide a default no-argument constructor for a class?', 'Always, even if custom constructors exist', 'Only when no constructor is explicitly declared', 'Only for abstract classes', 'Only for records', 'B', 'The compiler synthesizes a default constructor only when the class defines zero constructors of its own.', 10, 13, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'java' AND t.slug = 'oop'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'When does Java provide a default no-argument constructor for a class?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'Can a static method directly access an instance field without an object reference?', 'Yes, always', 'No, because static methods have no this reference', 'Yes, if the field is final', 'Yes, inside main only', 'B', 'Static methods belong to the class rather than an instance, so no this object exists.', 10, 14, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'java' AND t.slug = 'oop'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Can a static method directly access an instance field without an object reference?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'Does Java allow a class to directly extend multiple classes?', 'Yes, up to two', 'Yes, unlimited', 'No, only single class inheritance is allowed', 'Only for static classes', 'C', 'Java forbids multiple class inheritance to avoid the diamond ambiguity; interfaces provide multiple inheritance of type.', 5, 15, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'java' AND t.slug = 'inheritance'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Does Java allow a class to directly extend multiple classes?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'Which keyword prevents a class from being subclassed in Java?', 'static', 'final', 'private', 'sealed', 'B', 'Declaring a class final prohibits any other class from extending it (e.g., java.lang.String).', 10, 16, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'java' AND t.slug = 'inheritance'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which keyword prevents a class from being subclassed in Java?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'What is the root superclass of all classes in Java?', 'java.lang.Class', 'java.lang.Object', 'java.lang.System', 'java.lang.Root', 'B', 'Every Java class implicitly or explicitly inherits from java.lang.Object.', 5, 17, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'java' AND t.slug = 'inheritance'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'What is the root superclass of all classes in Java?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'Which mechanism resolves an overridden instance method call at runtime?', 'Compile-time binding', 'Dynamic method dispatch', 'Static linking', 'Type erasure', 'B', 'The JVM invokes the overridden implementation based on the actual object type on the heap at runtime.', 10, 18, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'java' AND t.slug = 'polymorphism'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which mechanism resolves an overridden instance method call at runtime?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'What distinguishes method overloading from method overriding?', 'Overloading changes parameter lists in the same class', 'Overloading requires inheritance', 'Overriding uses different method names', 'Overriding happens at compile time', 'A', 'Overloading defines methods with the same name and different parameter lists; overriding redefines an inherited method signature.', 5, 19, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'java' AND t.slug = 'polymorphism'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'What distinguishes method overloading from method overriding?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'Can an abstract class in Java define a constructor?', 'No, compilation fails', 'Yes, called during subclass instantiation', 'Only if it has no abstract methods', 'Only private constructors are legal', 'B', 'Abstract classes cannot be instantiated directly, but their constructors initialize inherited fields for concrete subclasses.', 10, 20, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'java' AND t.slug = 'abstraction'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Can an abstract class in Java define a constructor?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'What must a concrete class do when extending an abstract class with abstract methods?', 'Mark itself final', 'Implement all inherited abstract methods', 'Avoid using constructors', 'Declare all methods static', 'B', 'A concrete subclass must provide bodies for every abstract method inherited from its superclass chain.', 5, 21, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'java' AND t.slug = 'abstraction'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'What must a concrete class do when extending an abstract class with abstract methods?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'Which modifiers are implicitly applied to fields declared inside a Java interface?', 'private static', 'public static final', 'protected final', 'default mutable', 'B', 'All interface fields are constants: implicitly public, static, and final.', 5, 22, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'java' AND t.slug = 'interfaces'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which modifiers are implicitly applied to fields declared inside a Java interface?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'What defines a @FunctionalInterface in Java?', 'Exactly one abstract method', 'Zero methods', 'At least two static methods', 'Cannot extend another interface', 'A', 'A functional interface has a single abstract method (SAM), making it usable as a lambda target.', 10, 23, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'java' AND t.slug = 'interfaces'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'What defines a @FunctionalInterface in Java?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'Which Map implementation preserves insertion order in Java?', 'HashMap', 'TreeMap', 'LinkedHashMap', 'WeakHashMap', 'C', 'LinkedHashMap maintains a doubly linked list across its entries to preserve insertion (or access) order.', 10, 24, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'java' AND t.slug = 'collections'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which Map implementation preserves insertion order in Java?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'HARD', 'If a.equals(b) is true for two HashMap keys, what MUST hold true about hashCode()?', 'a.hashCode() != b.hashCode()', 'a.hashCode() == b.hashCode()', 'hashCode() must return 0', 'No contract exists', 'B', 'Equal objects must produce equal hash codes so hash-based collections locate them in the same bucket.', 15, 25, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'java' AND t.slug = 'collections'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'If a.equals(b) is true for two HashMap keys, what MUST hold true about hashCode()?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'Which List implementation provides O(1) random access by index?', 'LinkedList', 'ArrayList', 'HashSet', 'PriorityQueue', 'B', 'ArrayList is backed by a contiguous array, offering O(1) get(index).', 10, 26, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'java' AND t.slug = 'collections'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which List implementation provides O(1) random access by index?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'Which of the following is an unchecked exception in Java?', 'IOException', 'SQLException', 'NullPointerException', 'ClassNotFoundException', 'C', 'NullPointerException extends RuntimeException, making it unchecked.', 5, 27, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'java' AND t.slug = 'exception-handling'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which of the following is an unchecked exception in Java?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'Which interface must a resource implement to be used in a try-with-resources statement?', 'Serializable', 'Cloneable', 'AutoCloseable', 'Comparable', 'C', 'try-with-resources automatically invokes close() on any object implementing AutoCloseable (or Closeable).', 10, 28, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'java' AND t.slug = 'exception-handling'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which interface must a resource implement to be used in a try-with-resources statement?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'HARD', 'When catching both ArithmeticException and Exception, in what order must catch blocks appear?', 'Exception first, then ArithmeticException', 'ArithmeticException first, then Exception', 'Order does not matter', 'Only one catch block is allowed', 'B', 'More specific exception subclasses must precede their superclasses, otherwise the subclass catch is unreachable.', 15, 29, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'java' AND t.slug = 'exception-handling'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'When catching both ArithmeticException and Exception, in what order must catch blocks appear?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'Does a finally block normally run if a try block returns a value?', 'Never', 'Yes, before the method returns to the caller', 'Only if an exception occurred', 'Only in debug mode', 'B', 'finally executes after try/catch completes (barring JVM termination via System.exit or fatal crash).', 5, 30, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'java' AND t.slug = 'exception-handling'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Does a finally block normally run if a try block returns a value?');

-- ==========================================
-- 9. DBMS MCQs (30)
-- ==========================================
INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'Which level of the three-schema architecture describes how data is physically stored on disk?', 'External level', 'Conceptual level', 'Internal level', 'View level', 'C', 'The internal (physical) schema specifies storage structures, indexes, and access paths.', 5, 1, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dbms' AND t.slug = 'dbms-fundamentals'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which level of the three-schema architecture describes how data is physically stored on disk?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'Changing an index without modifying the logical table schema demonstrates which property?', 'Logical data independence', 'Physical data independence', 'Referential integrity', 'Atomicity', 'B', 'Physical data independence isolates conceptual schemas from changes in physical storage or indexing.', 10, 2, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dbms' AND t.slug = 'dbms-fundamentals'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Changing an index without modifying the logical table schema demonstrates which property?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'What is a weak entity in an ER diagram?', 'An entity with no attributes', 'An entity that cannot be uniquely identified without an owner entity', 'An entity with only one row', 'An entity without relationships', 'B', 'A weak entity relies on a partial key combined with its identifying owner entity''s primary key.', 5, 3, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dbms' AND t.slug = 'er-model'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'What is a weak entity in an ER diagram?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'When mapping a many-to-many (M:N) relationship to relational tables, what is created?', 'Only one merged table', 'A separate junction table holding both primary keys as foreign keys', 'An array inside one entity', 'A view only', 'B', 'M:N relationships require a bridge/junction table referencing both entity primary keys.', 10, 4, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dbms' AND t.slug = 'er-model'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'When mapping a many-to-many (M:N) relationship to relational tables, what is created?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'In the relational model, what is the number of attributes (columns) in a relation called?', 'Cardinality', 'Degree (arity)', 'Domain', 'Tuple', 'B', 'Degree is the number of attributes/columns; cardinality is the number of tuples/rows.', 5, 5, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dbms' AND t.slug = 'relational-model'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'In the relational model, what is the number of attributes (columns) in a relation called?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'Which relational algebra operator filters rows based on a predicate?', 'Projection (pi)', 'Selection (sigma)', 'Cartesian product (x)', 'Rename (rho)', 'B', 'Selection (sigma) chooses tuples satisfying a condition; projection chooses columns.', 10, 6, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dbms' AND t.slug = 'relational-model'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which relational algebra operator filters rows based on a predicate?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'What is a minimal superkey called?', 'Foreign key', 'Candidate key', 'Partial key', 'Surrogate key', 'B', 'A candidate key uniquely identifies tuples and contains no redundant attributes.', 5, 7, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dbms' AND t.slug = 'keys'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'What is a minimal superkey called?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'Can a primary key column contain NULL values?', 'Yes, one NULL only', 'Yes, unlimited NULLs', 'No, entity integrity forbids NULL in primary keys', 'Only in SQLite', 'C', 'The entity integrity rule guarantees no attribute of a primary key may be NULL.', 5, 8, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dbms' AND t.slug = 'keys'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Can a primary key column contain NULL values?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'In functional dependency X -> Y, what is true when two tuples share the same X value?', 'They must have different Y values', 'They must have the same Y value', 'Y must be a primary key', 'X must be NULL', 'B', 'By definition of functional dependency, X uniquely determines Y.', 10, 9, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dbms' AND t.slug = 'functional-dependencies'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'In functional dependency X -> Y, what is true when two tuples share the same X value?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'HARD', 'Which Armstrong axiom states that if X -> Y and Y -> Z, then X -> Z?', 'Reflexivity', 'Augmentation', 'Transitivity', 'Decomposition', 'C', 'Transitivity derives X -> Z from X -> Y and Y -> Z.', 15, 10, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dbms' AND t.slug = 'functional-dependencies'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which Armstrong axiom states that if X -> Y and Y -> Z, then X -> Z?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'Which normal form specifically eliminates partial dependencies on a composite candidate key?', '1NF', '2NF', '3NF', 'BCNF', 'B', 'Second Normal Form (2NF) requires 1NF and that no non-prime attribute depends on a proper subset of any candidate key.', 10, 11, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dbms' AND t.slug = 'normalization'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which normal form specifically eliminates partial dependencies on a composite candidate key?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'HARD', 'A relation is in BCNF if for every non-trivial functional dependency X -> Y, what must be true?', 'Y is prime', 'X is a superkey', 'X and Y are disjoint', 'Relation has only 2 columns', 'B', 'BCNF requires the left-hand side X of every non-trivial functional dependency X -> Y to be a superkey.', 15, 12, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dbms' AND t.slug = 'normalization'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'A relation is in BCNF if for every non-trivial functional dependency X -> Y, what must be true?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'In SQL, which normal form eliminates transitive dependencies of non-prime attributes on candidate keys?', '1NF', '2NF', '3NF', '5NF', 'C', '3NF forbids non-prime attributes from transitively depending on a candidate key.', 10, 13, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dbms' AND t.slug = 'normalization'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'In SQL, which normal form eliminates transitive dependencies of non-prime attributes on candidate keys?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'Which SQL clause filters groups AFTER aggregation with GROUP BY?', 'WHERE', 'HAVING', 'ORDER BY', 'DISTINCT', 'B', 'WHERE filters individual rows before grouping; HAVING filters aggregated groups.', 5, 14, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dbms' AND t.slug = 'sql'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which SQL clause filters groups AFTER aggregation with GROUP BY?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'What does COUNT(column_name) exclude that COUNT(*) includes?', 'Zero values', 'Empty strings', 'NULL values', 'Duplicate values', 'C', 'COUNT(column_name) counts only non-NULL values, whereas COUNT(*) counts every row.', 5, 15, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dbms' AND t.slug = 'sql'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'What does COUNT(column_name) exclude that COUNT(*) includes?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'Which SQL command removes all rows from a table without logging individual row deletions in most RDBMSs?', 'DELETE', 'DROP', 'TRUNCATE', 'ALTER', 'C', 'TRUNCATE deallocates table data pages (DDL) while keeping the table schema intact.', 10, 16, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dbms' AND t.slug = 'sql'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which SQL command removes all rows from a table without logging individual row deletions in most RDBMSs?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'Which join returns all rows from the left table and matched rows from the right (NULL where unmatched)?', 'INNER JOIN', 'LEFT JOIN', 'RIGHT JOIN', 'CROSS JOIN', 'B', 'LEFT (OUTER) JOIN preserves every left-table row and fills unmatched right columns with NULL.', 5, 17, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dbms' AND t.slug = 'joins'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which join returns all rows from the left table and matched rows from the right (NULL where unmatched)?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'A CROSS JOIN between a table with 4 rows and a table with 5 rows produces how many rows?', '4', '5', '9', '20', 'D', 'CROSS JOIN computes the Cartesian product: 4 * 5 = 20 rows.', 5, 18, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dbms' AND t.slug = 'joins'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'A CROSS JOIN between a table with 4 rows and a table with 5 rows produces how many rows?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'Joining a table to itself (e.g., matching employees with their managers) is called what?', 'Self join', 'Natural join', 'Anti join', 'Semi join', 'A', 'A self join aliases the same table twice to relate rows within that table.', 10, 19, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dbms' AND t.slug = 'joins'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Joining a table to itself (e.g., matching employees with their managers) is called what?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'HARD', 'A schedule is conflict-serializable if and only if its precedence (serialization) graph is:', 'Complete', 'Acyclic (a DAG)', 'Bipartite', 'Weighted', 'B', 'Any cycle in the precedence graph indicates conflicting transactions depend on each other cyclically.', 15, 20, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dbms' AND t.slug = 'transactions'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'A schedule is conflict-serializable if and only if its precedence (serialization) graph is:');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'What problem occurs when a transaction reads uncommitted changes written by another transaction that later rolls back?', 'Phantom read', 'Dirty read', 'Lost update', 'Deadlock', 'B', 'Reading uncommitted data that is subsequently rolled back is a dirty read.', 10, 21, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dbms' AND t.slug = 'transactions'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'What problem occurs when a transaction reads uncommitted changes written by another transaction that later rolls back?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'Which ACID property guarantees that a transaction executes all its operations or none at all?', 'Atomicity', 'Consistency', 'Isolation', 'Durability', 'A', 'Atomicity is the "all-or-nothing" guarantee for transactions.', 5, 22, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dbms' AND t.slug = 'acid-properties'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which ACID property guarantees that a transaction executes all its operations or none at all?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'Which ACID property ensures committed changes survive a power failure or crash?', 'Atomicity', 'Consistency', 'Isolation', 'Durability', 'D', 'Durability persists committed transactions using mechanisms like write-ahead logs (WAL).', 5, 23, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dbms' AND t.slug = 'acid-properties'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which ACID property ensures committed changes survive a power failure or crash?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'In Strict Two-Phase Locking (Strict 2PL), when are exclusive (write) locks released?', 'Immediately after each write', 'Before the growing phase ends', 'Only after commit or abort', 'Randomly by scheduler', 'C', 'Strict 2PL holds all exclusive locks until commit/abort, preventing cascading rollbacks.', 10, 24, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dbms' AND t.slug = 'concurrency-control'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'In Strict Two-Phase Locking (Strict 2PL), when are exclusive (write) locks released?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'What does MVCC stand for in modern databases like MySQL InnoDB, PostgreSQL, and TiDB?', 'Multi-Value Column Compression', 'Multi-Version Concurrency Control', 'Managed View Cache Coordinator', 'Multi-Vector Cluster Check', 'B', 'MVCC keeps multiple row versions so readers do not block writers and see consistent snapshots.', 10, 25, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dbms' AND t.slug = 'concurrency-control'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'What does MVCC stand for in modern databases like MySQL InnoDB, PostgreSQL, and TiDB?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'HARD', 'Which SQL isolation level is the strictest and eliminates dirty reads, non-repeatable reads, and phantom reads?', 'READ UNCOMMITTED', 'READ COMMITTED', 'REPEATABLE READ', 'SERIALIZABLE', 'D', 'SERIALIZABLE guarantees equivalence to some serial execution order of transactions.', 15, 26, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dbms' AND t.slug = 'concurrency-control'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which SQL isolation level is the strictest and eliminates dirty reads, non-repeatable reads, and phantom reads?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'Which index structure is most widely used by relational databases for efficient range queries?', 'B+ Tree', 'Hash table', 'Stack', 'Unordered heap', 'A', 'B+ Trees link all leaf nodes sequentially, making range scans and ordered lookups fast.', 5, 27, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dbms' AND t.slug = 'indexing'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which index structure is most widely used by relational databases for efficient range queries?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'In a B+ Tree, where are actual data pointers (or row data in clustered indexes) stored?', 'Internal nodes only', 'Root node only', 'Leaf nodes only', 'Parent metadata only', 'C', 'Internal nodes hold routing keys; all record pointers/data live in leaf nodes linked together.', 10, 28, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dbms' AND t.slug = 'indexing'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'In a B+ Tree, where are actual data pointers (or row data in clustered indexes) stored?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'What is the main tradeoff of adding many secondary indexes to a write-heavy table?', 'SELECT queries become impossible', 'INSERT/UPDATE/DELETE operations become slower due to index maintenance', 'Primary keys stop working', 'Foreign keys are dropped', 'B', 'Every write must update all affected indexes and consumes additional storage.', 10, 29, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dbms' AND t.slug = 'indexing'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'What is the main tradeoff of adding many secondary indexes to a write-heavy table?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'HARD', 'Given a composite B+ Tree index on (a, b, c), which query predicate can best use the index via leftmost prefix?', 'WHERE c = 5', 'WHERE b = 2 AND c = 5', 'WHERE a = 1 AND b = 2', 'WHERE b = 2', 'C', 'Leftmost prefix rule means (a), (a, b), and (a, b, c) prefixes leverage the B+ Tree order.', 15, 30, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'dbms' AND t.slug = 'indexing'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Given a composite B+ Tree index on (a, b, c), which query predicate can best use the index via leftmost prefix?');

-- ==========================================
-- 10. OPERATING SYSTEMS MCQs (30)
-- ==========================================
INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'How does a user-mode program safely request a privileged OS service?', 'Direct hardware I/O instruction', 'System call (trap/software interrupt)', 'Overwriting the kernel page table', 'Disabling CPU interrupts', 'B', 'System calls trigger a controlled transition into kernel mode.', 5, 1, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'os' AND t.slug = 'os-fundamentals'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'How does a user-mode program safely request a privileged OS service?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'Which CPU mode allows execution of privileged instructions?', 'User mode', 'Kernel (supervisor) mode', 'Application mode', 'Guest idle mode', 'B', 'Only kernel/supervisor mode can run privileged instructions such as modifying interrupt vectors or page tables.', 5, 2, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'os' AND t.slug = 'os-fundamentals'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which CPU mode allows execution of privileged instructions?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'In a microkernel architecture, where do most services like file systems and device drivers run?', 'Directly inside kernel mode', 'In user space communicating via IPC', 'Inside CPU L1 cache', 'Inside the bootloader', 'B', 'Microkernels keep minimal functionality in kernel space and move services to isolated user-space processes.', 10, 3, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'os' AND t.slug = 'os-fundamentals'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'In a microkernel architecture, where do most services like file systems and device drivers run?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'Which OS data structure stores a process''s state, program counter, registers, and scheduling info?', 'File Descriptor Table', 'Process Control Block (PCB)', 'Inode Table', 'ARP Cache', 'B', 'The PCB holds all per-process metadata needed for scheduling and context switching.', 5, 4, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'os' AND t.slug = 'process-management'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which OS data structure stores a process''s state, program counter, registers, and scheduling info?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'What is a zombie process in UNIX/Linux?', 'A running process consuming 100% CPU', 'A terminated process whose parent has not yet read its exit status', 'A process waiting for disk I/O', 'A detached daemon', 'B', 'Its entry remains in the process table until the parent calls wait()/waitpid().', 10, 5, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'os' AND t.slug = 'process-management'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'What is a zombie process in UNIX/Linux?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'Which scheduling transition occurs when a running process requests disk I/O?', 'Running -> Ready', 'Running -> Waiting (Blocked)', 'Ready -> Terminated', 'New -> Running', 'B', 'The process yields the CPU and enters the waiting/blocked state until the I/O completes.', 10, 6, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'os' AND t.slug = 'process-management'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which scheduling transition occurs when a running process requests disk I/O?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'Which CPU scheduling algorithm minimizes average waiting time (theoretically)?', 'FCFS', 'Round Robin', 'Shortest Job First (SJF) / SRTF', 'Random', 'C', 'Running shorter bursts first minimizes the delay imposed on subsequent waiting processes.', 5, 7, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'os' AND t.slug = 'cpu-scheduling'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which CPU scheduling algorithm minimizes average waiting time (theoretically)?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'What happens in Round Robin scheduling when the time quantum becomes very large?', 'It behaves like SJF', 'It degenerates into FCFS', 'Context switches approach infinity', 'Deadlock occurs', 'B', 'If every burst finishes within one quantum, processes run to completion in arrival order (FCFS).', 10, 8, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'os' AND t.slug = 'cpu-scheduling'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'What happens in Round Robin scheduling when the time quantum becomes very large?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'Which technique prevents starvation in priority scheduling?', 'Paging', 'Aging', 'Thrashing', 'Spooling', 'B', 'Aging gradually boosts the priority of processes that have waited for a long time.', 5, 9, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'os' AND t.slug = 'cpu-scheduling'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which technique prevents starvation in priority scheduling?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'Which resource is NOT shared between threads belonging to the same process?', 'Code segment', 'Heap memory', 'Stack and registers', 'Open files', 'C', 'Each thread maintains its own execution stack, program counter, and register state.', 5, 10, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'os' AND t.slug = 'threads'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which resource is NOT shared between threads belonging to the same process?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'What is a key drawback of the many-to-one user-level threading model?', 'One blocking system call blocks the entire process', 'Cannot create more than 2 threads', 'Requires special GPU support', 'No shared heap', 'A', 'Because the kernel sees only one thread, a blocking call stalls all mapped user threads.', 10, 11, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'os' AND t.slug = 'threads'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'What is a key drawback of the many-to-one user-level threading model?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'Why is switching between threads of the same process usually faster than switching between processes?', 'Threads have no registers', 'Same virtual address space avoids flushing TLB/page tables', 'Threads bypass the CPU', 'Processes cannot be preempted', 'B', 'Sharing the address space eliminates page-table switch overhead and minimizes TLB invalidations.', 10, 12, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'os' AND t.slug = 'threads'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Why is switching between threads of the same process usually faster than switching between processes?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'Which three requirements must any correct critical-section solution satisfy?', 'Mutual exclusion, Progress, Bounded waiting', 'FIFO, LIFO, Priority', 'Paging, Segmentation, Swapping', 'Atomicity, Isolation, Indexing', 'A', 'Those three properties prevent concurrent entry, avoid indefinite delay, and prevent starvation.', 5, 13, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'os' AND t.slug = 'synchronization'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which three requirements must any correct critical-section solution satisfy?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'A binary semaphore initialized to 1 is primarily used to enforce:', 'Deadlock creation', 'Mutual exclusion', 'Disk caching', 'CPU pipelining', 'B', 'Only one thread can decrement 1 to 0 at a time, protecting a critical section.', 10, 14, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'os' AND t.slug = 'synchronization'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'A binary semaphore initialized to 1 is primarily used to enforce:');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'HARD', 'What is a spinlock?', 'A lock that puts threads to sleep immediately', 'A lock where waiting threads busy-wait in a loop checking the lock variable', 'A lock used only on files', 'A lock requiring two CPUs minimum to compile', 'B', 'Spinlocks avoid context-switch overhead for very short critical sections on multiprocessors.', 15, 15, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'os' AND t.slug = 'synchronization'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'What is a spinlock?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'Which of the following is NOT one of the four necessary (Coffman) conditions for deadlock?', 'Mutual exclusion', 'Hold and wait', 'Preemption', 'Circular wait', 'C', 'Deadlock requires NO preemption; allowing preemption breaks deadlock.', 5, 16, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'os' AND t.slug = 'deadlocks'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which of the following is NOT one of the four necessary (Coffman) conditions for deadlock?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'Banker''s Algorithm is used for:', 'Deadlock detection only', 'Deadlock avoidance', 'Page replacement', 'Disk scheduling', 'B', 'It checks whether granting a resource request leaves the system in a safe state.', 10, 17, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'os' AND t.slug = 'deadlocks'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Banker''s Algorithm is used for:');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'HARD', 'Breaking the circular wait condition is most commonly achieved by:', 'Disabling mutual exclusion', 'Imposing a global total ordering on resource acquisition', 'Buying more RAM', 'Increasing time quantum', 'B', 'If every process acquires resources strictly in increasing order, cycles cannot form.', 15, 18, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'os' AND t.slug = 'deadlocks'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Breaking the circular wait condition is most commonly achieved by:');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'What problem does paging primarily eliminate?', 'Internal fragmentation', 'External fragmentation', 'Page faults', 'TLB misses', 'B', 'Fixed-size frames allow non-contiguous allocation, removing external fragmentation (small internal waste remains on the last page).', 5, 19, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'os' AND t.slug = 'memory-management'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'What problem does paging primarily eliminate?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'In a 32-bit virtual address space with 4 KB pages, how many bits represent the page offset?', '10 bits', '12 bits', '20 bits', '32 bits', 'B', '4 KB = 2^12 bytes, so 12 bits index the byte within a page.', 10, 20, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'os' AND t.slug = 'memory-management'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'In a 32-bit virtual address space with 4 KB pages, how many bits represent the page offset?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'Which hardware cache accelerates virtual-to-physical page translation?', 'ALU', 'TLB (Translation Lookaside Buffer)', 'DMA controller', 'ROM', 'B', 'The TLB caches recent page-table mappings directly on the CPU MMU.', 10, 21, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'os' AND t.slug = 'memory-management'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which hardware cache accelerates virtual-to-physical page translation?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'What occurs when a running process accesses a virtual page not currently loaded in physical RAM?', 'Segmentation fault always', 'Page fault', 'Cache flush', 'System halt', 'B', 'The OS handles the page fault by loading the page from backing store into a free frame.', 5, 22, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'os' AND t.slug = 'virtual-memory'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'What occurs when a running process accesses a virtual page not currently loaded in physical RAM?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'HARD', 'Which phenomenon describes the system spending more time swapping pages than executing actual work?', 'Belady''s anomaly', 'Thrashing', 'Compaction', 'Aging', 'B', 'Thrashing occurs when active working sets exceed physical frames, causing constant page faults.', 15, 23, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'os' AND t.slug = 'virtual-memory'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which phenomenon describes the system spending more time swapping pages than executing actual work?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'HARD', 'Which page replacement algorithm can exhibit Belady''s anomaly (more frames causing more page faults)?', 'LRU', 'Optimal', 'FIFO', 'LFU stack', 'C', 'FIFO lacks the stack property, so adding frames can occasionally increase page faults.', 15, 24, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'os' AND t.slug = 'virtual-memory'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which page replacement algorithm can exhibit Belady''s anomaly (more frames causing more page faults)?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'In UNIX file systems, what stores file metadata (permissions, size, block pointers) separately from its name?', 'Inode', 'Swap file', 'Page frame', 'Pipe', 'A', 'Directory entries map filenames to inode numbers; the inode holds metadata and block addresses.', 5, 25, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'os' AND t.slug = 'file-systems'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'In UNIX file systems, what stores file metadata (permissions, size, block pointers) separately from its name?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'Which file allocation method allows efficient random access without requiring contiguous disk blocks?', 'Contiguous allocation', 'Linked allocation', 'Indexed allocation', 'Sequential tape', 'C', 'Indexed allocation stores all block pointers together in an index block for O(1) offset lookup.', 10, 26, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'os' AND t.slug = 'file-systems'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which file allocation method allows efficient random access without requiring contiguous disk blocks?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'What is the main purpose of journaling in modern file systems like ext4 or NTFS?', 'Encrypting all files', 'Recovering metadata consistency quickly after crashes', 'Removing file permissions', 'Compressing RAM', 'B', 'Writing intended metadata updates to a journal log allows fast crash recovery without full fsck.', 10, 27, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'os' AND t.slug = 'file-systems'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'What is the main purpose of journaling in modern file systems like ext4 or NTFS?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'Which disk scheduling algorithm services the pending request closest to the current head position?', 'FCFS', 'SSTF', 'SCAN', 'C-SCAN', 'B', 'Shortest Seek Time First (SSTF) greedily picks the nearest cylinder to minimize immediate seek.', 5, 28, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'os' AND t.slug = 'disk-scheduling'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which disk scheduling algorithm services the pending request closest to the current head position?');

-- Two additional disk scheduling MCQs
INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'Why is the SCAN disk scheduling algorithm also called the Elevator algorithm?', 'It moves requests vertically in RAM', 'The head sweeps back and forth across the disk servicing requests in direction order', 'It prioritizes root users', 'It skips outer tracks', 'B', 'Like an elevator, the arm travels to one end serving requests along the way, then reverses direction.', 10, 29, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'os' AND t.slug = 'disk-scheduling'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Why is the SCAN disk scheduling algorithm also called the Elevator algorithm?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'HARD', 'How does C-SCAN improve upon SCAN regarding request wait times?', 'Services requests in one direction only, jumping back to the start for uniform wait times', 'Deletes duplicate tracks', 'Uses zero seek time', 'Ignores cylinder order', 'A', 'Circular SCAN treats cylinders as a circular list so newly arrived requests behind the head do not wait unevenly.', 15, 30, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'os' AND t.slug = 'disk-scheduling'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'How does C-SCAN improve upon SCAN regarding request wait times?');

-- ==========================================
-- 11. COMPUTER NETWORKS MCQs (30)
-- ==========================================
INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'What is the formula for transmission delay of a packet of size L bits over a link of bandwidth B bps?', 'L * B', 'L / B', 'B / L', 'L + B', 'B', 'Transmission delay is the time to push all L bits onto the link: L / B seconds.', 5, 1, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'computer-networks' AND t.slug = 'network-fundamentals'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'What is the formula for transmission delay of a packet of size L bits over a link of bandwidth B bps?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'Which network topology connects every node directly to a central switch or hub?', 'Bus', 'Ring', 'Star', 'Mesh', 'C', 'In a star topology, all hosts connect via point-to-point links to a central device.', 5, 2, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'computer-networks' AND t.slug = 'network-fundamentals'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which network topology connects every node directly to a central switch or hub?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'How many links are required in a fully connected mesh topology with n nodes?', 'n', 'n - 1', 'n(n - 1) / 2', '2^n', 'C', 'Each of the n nodes connects directly to the other n - 1 nodes, giving n(n-1)/2 undirected links.', 10, 3, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'computer-networks' AND t.slug = 'network-fundamentals'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'How many links are required in a fully connected mesh topology with n nodes?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'Which OSI layer is responsible for end-to-end delivery and port-based multiplexing?', 'Data Link', 'Network', 'Transport', 'Presentation', 'C', 'The Transport layer (Layer 4) handles process-to-process delivery using port numbers.', 5, 4, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'computer-networks' AND t.slug = 'osi-model'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which OSI layer is responsible for end-to-end delivery and port-based multiplexing?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'What is the Protocol Data Unit (PDU) name at the Data Link layer?', 'Bit', 'Frame', 'Packet', 'Segment', 'B', 'Layer 1 = Bits, Layer 2 = Frames, Layer 3 = Packets, Layer 4 = Segments/Datagrams.', 5, 5, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'computer-networks' AND t.slug = 'osi-model'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'What is the Protocol Data Unit (PDU) name at the Data Link layer?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'Which OSI layer handles data translation, compression, and character encoding?', 'Session', 'Presentation', 'Transport', 'Network', 'B', 'Layer 6 (Presentation) converts data formats, handles encryption/decryption, and compression.', 10, 6, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'computer-networks' AND t.slug = 'osi-model'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which OSI layer handles data translation, compression, and character encoding?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'How many layers does the classic TCP/IP model define?', '3', '4', '6', '7', 'B', 'Classic TCP/IP defines Link, Internet, Transport, and Application layers.', 5, 7, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'computer-networks' AND t.slug = 'tcp-ip'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'How many layers does the classic TCP/IP model define?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'Which OSI layers are merged into the Application layer of the classic TCP/IP model?', 'Physical + Data Link', 'Session + Presentation + Application', 'Network + Transport', 'Data Link + Network', 'B', 'TCP/IP''s Application layer encompasses OSI layers 5, 6, and 7.', 10, 8, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'computer-networks' AND t.slug = 'tcp-ip'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which OSI layers are merged into the Application layer of the classic TCP/IP model?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'A standard TCP/IP socket endpoint is uniquely identified by which pair?', 'MAC address + TTL', 'IP address + Port number', 'Subnet mask + Hostname', 'VLAN ID + MTU', 'B', 'An IP address identifies the host, and a port number identifies the process/application.', 5, 9, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'computer-networks' AND t.slug = 'tcp-ip'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'A standard TCP/IP socket endpoint is uniquely identified by which pair?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'According to Shannon''s capacity theorem, maximum channel capacity C depends on bandwidth B and:', 'Packet size', 'Signal-to-Noise Ratio (SNR)', 'MAC length', 'TTL', 'B', 'C = B * log2(1 + SNR) gives the theoretical upper bound for noisy channels.', 10, 10, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'computer-networks' AND t.slug = 'physical-layer'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'According to Shannon''s capacity theorem, maximum channel capacity C depends on bandwidth B and:');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'Which guided transmission medium uses pulses of light and is immune to electromagnetic interference?', 'Twisted pair', 'Coaxial cable', 'Optical fiber', 'Microwave link', 'C', 'Optical fiber transmits modulated light pulses through glass/plastic core with very low attenuation.', 5, 11, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'computer-networks' AND t.slug = 'physical-layer'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which guided transmission medium uses pulses of light and is immune to electromagnetic interference?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'HARD', 'For a noiseless channel with bandwidth B Hz and V signal levels, Nyquist gives max bit rate as:', 'B * V', '2 * B * log2(V)', 'B / log2(V)', 'B^2 * V', 'B', 'Nyquist bit rate = 2 * B * log2(V) bps for a noiseless channel.', 15, 12, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'computer-networks' AND t.slug = 'physical-layer'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'For a noiseless channel with bandwidth B Hz and V signal levels, Nyquist gives max bit rate as:');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'Which protocol maps a known IPv4 address to its corresponding MAC address on a local LAN?', 'DNS', 'ARP', 'DHCP', 'ICMP', 'B', 'Address Resolution Protocol (ARP) resolves IPv4 addresses into Layer 2 hardware (MAC) addresses.', 5, 13, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'computer-networks' AND t.slug = 'data-link-layer'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which protocol maps a known IPv4 address to its corresponding MAC address on a local LAN?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'How many bits long is a standard Ethernet MAC address?', '32 bits', '48 bits', '64 bits', '128 bits', 'B', 'IEEE 802 MAC addresses are 48 bits (6 bytes), typically written as 12 hex digits.', 5, 14, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'computer-networks' AND t.slug = 'data-link-layer'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'How many bits long is a standard Ethernet MAC address?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'Which error-detection technique divides the frame by a generator polynomial using modulo-2 arithmetic?', 'Parity bit', 'CRC (Cyclic Redundancy Check)', 'Checksum only', 'Hamming correction', 'B', 'CRC appends a remainder computed via polynomial division in GF(2) for strong burst-error detection.', 10, 15, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'computer-networks' AND t.slug = 'data-link-layer'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which error-detection technique divides the frame by a generator polynomial using modulo-2 arithmetic?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'How many usable host IPv4 addresses are available in a /24 CIDR subnet?', '252', '254', '255', '256', 'B', '2^8 = 256 total addresses minus 2 (network and broadcast addresses) = 254 usable hosts.', 10, 16, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'computer-networks' AND t.slug = 'network-layer'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'How many usable host IPv4 addresses are available in a /24 CIDR subnet?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'What is the size of an IPv6 address?', '32 bits', '48 bits', '64 bits', '128 bits', 'D', 'IPv6 uses 128-bit addresses to solve IPv4 address exhaustion.', 5, 17, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'computer-networks' AND t.slug = 'network-layer'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'What is the size of an IPv6 address?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'What prevents an IPv4 packet from looping forever in the network?', 'Checksum field', 'TTL (Time To Live) decremented at each router', 'MTU field', 'Port number', 'B', 'Each hop decrements TTL by 1; when it reaches 0, the router drops the packet and sends ICMP Time Exceeded.', 10, 18, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'computer-networks' AND t.slug = 'network-layer'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'What prevents an IPv4 packet from looping forever in the network?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'What is the exact sequence of messages in a TCP 3-way handshake?', 'ACK -> SYN -> FIN', 'SYN -> SYN-ACK -> ACK', 'SYN -> FIN -> ACK', 'HELLO -> OK -> READY', 'B', 'Client sends SYN, server replies SYN-ACK, client confirms with ACK to establish the connection.', 5, 19, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'computer-networks' AND t.slug = 'transport-layer'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'What is the exact sequence of messages in a TCP 3-way handshake?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'Which transport protocol is connectionless and commonly used for DNS queries and live video streaming?', 'TCP', 'UDP', 'ICMP', 'ARP', 'B', 'UDP avoids handshake and retransmission overhead, making it fast and lightweight.', 5, 20, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'computer-networks' AND t.slug = 'transport-layer'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which transport protocol is connectionless and commonly used for DNS queries and live video streaming?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'HARD', 'During TCP congestion control Slow Start, how does cwnd grow each RTT (no loss)?', 'Linearly by 1 MSS', 'Exponentially (doubles each RTT)', 'Remains constant', 'Decreases by half', 'B', 'Slow Start increases cwnd by 1 MSS per ACK, effectively doubling cwnd every round-trip time.', 15, 21, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'computer-networks' AND t.slug = 'transport-layer'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'During TCP congestion control Slow Start, how does cwnd grow each RTT (no loss)?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'Which default port does HTTPS use?', '22', '53', '80', '443', 'D', 'HTTP uses port 80; HTTPS (HTTP over TLS) uses port 443.', 5, 22, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'computer-networks' AND t.slug = 'application-layer'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which default port does HTTPS use?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'Which application-layer protocol resolves domain names into IP addresses?', 'DHCP', 'DNS', 'SMTP', 'SSH', 'B', 'The Domain Name System (DNS) translates human-readable names like example.com into IP addresses.', 5, 23, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'computer-networks' AND t.slug = 'application-layer'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which application-layer protocol resolves domain names into IP addresses?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'Which HTTP status code indicates the request succeeded and created a new resource?', '200 OK', '201 Created', '204 No Content', '304 Not Modified', 'B', '201 Created indicates successful creation, typically returned after POST requests.', 10, 24, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'computer-networks' AND t.slug = 'application-layer'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which HTTP status code indicates the request succeeded and created a new resource?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'Which shortest-path algorithm is used by OSPF (a link-state routing protocol)?', 'Bellman-Ford', 'Dijkstra''s Algorithm', 'Kruskal''s Algorithm', 'Floyd-Warshall', 'B', 'OSPF floods link-state advertisements and runs Dijkstra''s SPF algorithm on the topology graph.', 10, 25, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'computer-networks' AND t.slug = 'routing'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which shortest-path algorithm is used by OSPF (a link-state routing protocol)?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'HARD', 'Which routing protocol exchanges reachability across Autonomous Systems (AS) on the global Internet?', 'RIP', 'OSPF', 'BGP', 'ARP', 'C', 'Border Gateway Protocol (BGP) is the path-vector exterior gateway protocol tying together Internet ASes.', 15, 26, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'computer-networks' AND t.slug = 'routing'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Which routing protocol exchanges reachability across Autonomous Systems (AS) on the global Internet?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'Distance-vector routing protocols such as RIP rely on which algorithm?', 'Dijkstra''s Algorithm', 'Bellman-Ford Algorithm', 'Binary Search', 'RSA', 'B', 'Routers share distance vectors with neighbors and iteratively relax costs via Bellman-Ford.', 10, 27, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'computer-networks' AND t.slug = 'routing'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Distance-vector routing protocols such as RIP rely on which algorithm?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'EASY', 'What is the primary difference between symmetric and asymmetric encryption?', 'Symmetric uses one shared key; asymmetric uses a public/private key pair', 'Symmetric is only for email', 'Asymmetric never uses keys', 'They are identical', 'A', 'Symmetric ciphers (e.g., AES) share one secret key; asymmetric ciphers (e.g., RSA/ECDH) use paired public and private keys.', 5, 28, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'computer-networks' AND t.slug = 'network-security'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'What is the primary difference between symmetric and asymmetric encryption?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'MEDIUM', 'Why does TLS use asymmetric cryptography during the handshake and symmetric encryption for bulk data?', 'Asymmetric is faster', 'Key exchange securely establishes a fast symmetric session key', 'Symmetric cannot encrypt text', 'TCP forbids asymmetric keys after SYN', 'B', 'Asymmetric crypto handles authentication and key agreement; symmetric AEAD ciphers (like AES-GCM) encrypt traffic much faster.', 10, 29, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'computer-networks' AND t.slug = 'network-security'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'Why does TLS use asymmetric cryptography during the handshake and symmetric encryption for bulk data?');

INSERT INTO mcq_questions (subject_id, topic_id, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, xp_reward, display_order, is_published)
SELECT s.id, t.id, 'HARD', 'What does a DDoS (Distributed Denial of Service) attack attempt to exhaust?', 'Only database passwords', 'Target bandwidth, compute, or connection resources using many compromised hosts', 'Client CSS styles', 'DNS TTL values', 'B', 'DDoS floods a service from many distributed sources to degrade or block legitimate traffic.', 15, 30, TRUE
FROM subjects s JOIN topics t ON t.subject_id = s.id WHERE s.slug = 'computer-networks' AND t.slug = 'network-security'
AND NOT EXISTS (SELECT 1 FROM mcq_questions m WHERE m.subject_id = s.id AND m.question_text = 'What does a DDoS (Distributed Denial of Service) attack attempt to exhaust?');
