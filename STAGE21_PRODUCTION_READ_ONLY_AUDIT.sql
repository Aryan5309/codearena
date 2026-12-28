-- =============================================================================
-- CodeArena — Stage 21 Production Database Read-Only Audit (TiDB Cloud)
-- Target Schema: codearena_db (MySQL 8.0 / TiDB Cloud Serverless compatible)
--
-- STRICT SAFETY NOTICE:
--   - EVERY statement in this file is strictly READ-ONLY (SELECT or SHOW).
--   - Contains NO INSERT, UPDATE, DELETE, DROP, ALTER, CREATE, TRUNCATE,
--     REPLACE, GRANT, SET, or USE statements.
--   - Do NOT assume any table (e.g., topics, refresh_tokens, problem_metadata,
--     user_mcq_solves, user_sql_solves) exists before running Section 2A.
--   - Do NOT print or export secrets, password_hash, token_hash, or credentials.
--   - Run each numbered query individually inside TiDB Cloud SQL Editor with
--     database `codearena_db` selected.
--   - Never assume a missing migration (especially V6 or V9-V14) is safe to run.
-- =============================================================================


-- =============================================================================
-- SECTION 0: DATABASE CONTEXT & SERVER VERSION  [READ-ONLY]
-- =============================================================================

-- Query 0.1 [READ-ONLY]: Confirm active database, server version, and UTC clock
SELECT
    DATABASE() AS active_database,
    VERSION() AS server_version,
    UTC_TIMESTAMP() AS utc_now;


-- =============================================================================
-- SECTION 1: FLYWAY MIGRATION HISTORY  [READ-ONLY]
-- =============================================================================

-- Query 1.1 [READ-ONLY]: Check whether flyway_schema_history exists
SELECT
    TABLE_SCHEMA,
    TABLE_NAME,
    ENGINE,
    CREATE_TIME
FROM INFORMATION_SCHEMA.TABLES
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'flyway_schema_history';

-- Query 1.2 [READ-ONLY]: Full Flyway migration history ordered by installed_rank
-- (Run only after Query 1.1 confirms flyway_schema_history exists.)
SELECT
    installed_rank,
    version,
    description,
    type,
    script,
    checksum,
    installed_by,
    installed_on,
    execution_time,
    success
FROM flyway_schema_history
ORDER BY installed_rank ASC;

-- Query 1.3 [READ-ONLY]: V1 through V14 presence and success checklist
-- Pay special attention to V6 and V9-V14.
SELECT
    e.expected_version,
    e.expected_script,
    CASE
        WHEN f.installed_rank IS NULL THEN 'MISSING'
        WHEN f.success = 1 THEN 'APPLIED_OK'
        ELSE 'FAILED'
    END AS migration_status,
    f.installed_rank,
    f.script AS recorded_script,
    f.checksum,
    f.success,
    f.installed_on
FROM (
    SELECT '1' AS expected_version, 'init schema' AS expected_description, 'V1__init_schema.sql' AS expected_script
    UNION ALL SELECT '2' AS expected_version, 'seed subjects' AS expected_description, 'V2__seed_subjects.sql' AS expected_script
    UNION ALL SELECT '3' AS expected_version, 'seed initial problems' AS expected_description, 'V3__seed_initial_problems.sql' AS expected_script
    UNION ALL SELECT '4' AS expected_version, 'create users table' AS expected_description, 'V4__create_users_table.sql' AS expected_script
    UNION ALL SELECT '5' AS expected_version, 'create submissions table' AS expected_description, 'V5__create_submissions_table.sql' AS expected_script
    UNION ALL SELECT '6' AS expected_version, 'remove verification dummy students' AS expected_description, 'V6__remove_verification_dummy_students.sql' AS expected_script
    UNION ALL SELECT '7' AS expected_version, 'stage14 admin notifications announcements' AS expected_description, 'V7__stage14_admin_notifications_announcements.sql' AS expected_script
    UNION ALL SELECT '8' AS expected_version, 'create refresh tokens table' AS expected_description, 'V8__create_refresh_tokens_table.sql' AS expected_script
    UNION ALL SELECT '9' AS expected_version, 'create submission jobs table' AS expected_description, 'V9__create_submission_jobs_table.sql' AS expected_script
    UNION ALL SELECT '10' AS expected_version, 'queue safety fencing and idempotency' AS expected_description, 'V10__queue_safety_fencing_and_idempotency.sql' AS expected_script
    UNION ALL SELECT '11' AS expected_version, 'topics and mcq foundation' AS expected_description, 'V11__topics_and_mcq_foundation.sql' AS expected_script
    UNION ALL SELECT '12' AS expected_version, 'seed topics and mcqs' AS expected_description, 'V12__seed_topics_and_mcqs.sql' AS expected_script
    UNION ALL SELECT '13' AS expected_version, 'sql challenge foundation' AS expected_description, 'V13__sql_challenge_foundation.sql' AS expected_script
    UNION ALL SELECT '14' AS expected_version, 'problem metadata and prep tracks' AS expected_description, 'V14__problem_metadata_and_prep_tracks.sql' AS expected_script
) AS e
LEFT JOIN flyway_schema_history AS f
    ON f.version = e.expected_version
ORDER BY CAST(e.expected_version AS UNSIGNED) ASC;

-- Query 1.4 [READ-ONLY]: Any failed migrations (BLOCKER if non-empty)
SELECT
    installed_rank,
    version,
    description,
    script,
    checksum,
    installed_on,
    success
FROM flyway_schema_history
WHERE success = 0
ORDER BY installed_rank ASC;

-- Query 1.5 [READ-ONLY]: Highest successfully applied version (numeric comparison)
SELECT
    MAX(CAST(version AS UNSIGNED)) AS highest_successful_version_num,
    COUNT(*) AS total_successful_migrations
FROM flyway_schema_history
WHERE success = 1
  AND version REGEXP '^[0-9]+$';

-- Query 1.6 [READ-ONLY]: Special check for V6 and V9-V14 only
SELECT
    installed_rank,
    version,
    description,
    script,
    checksum,
    success,
    installed_on
FROM flyway_schema_history
WHERE version IN ('6', '9', '10', '11', '12', '13', '14')
ORDER BY CAST(version AS UNSIGNED) ASC;


-- =============================================================================
-- SECTION 2: EXISTING DATABASE INVENTORY  [READ-ONLY]
-- =============================================================================

-- Query 2.1 [READ-ONLY]: List ALL tables currently in the active schema
-- NOTE: TABLE_ROWS is an engine estimate; use Section 2B for exact COUNT(*).
SELECT
    TABLE_NAME,
    TABLE_TYPE,
    ENGINE,
    TABLE_COLLATION,
    TABLE_ROWS AS estimated_rows,
    CREATE_TIME,
    UPDATE_TIME
FROM INFORMATION_SCHEMA.TABLES
WHERE TABLE_SCHEMA = DATABASE()
ORDER BY TABLE_NAME ASC;

-- Query 2.2 [READ-ONLY]: Safe existence checklist for all expected tables
-- Always check this BEFORE running any Section 2B COUNT(*) query.
SELECT
    e.expected_table,
    CASE WHEN t.TABLE_NAME IS NOT NULL THEN 'EXISTS' ELSE 'MISSING' END AS table_status,
    t.ENGINE,
    t.TABLE_ROWS AS estimated_rows
FROM (
    SELECT 'flyway_schema_history' AS expected_table
    UNION ALL SELECT 'subjects'
    UNION ALL SELECT 'topics'
    UNION ALL SELECT 'problems'
    UNION ALL SELECT 'test_cases'
    UNION ALL SELECT 'users'
    UNION ALL SELECT 'submissions'
    UNION ALL SELECT 'user_problem_solves'
    UNION ALL SELECT 'announcements'
    UNION ALL SELECT 'notifications'
    UNION ALL SELECT 'admin_audit_logs'
    UNION ALL SELECT 'refresh_tokens'
    UNION ALL SELECT 'submission_jobs'
    UNION ALL SELECT 'execution_provider_state'
    UNION ALL SELECT 'execution_active_leases'
    UNION ALL SELECT 'mcq_questions'
    UNION ALL SELECT 'mcq_attempts'
    UNION ALL SELECT 'mcq_attempt_answers'
    UNION ALL SELECT 'user_mcq_solves'
    UNION ALL SELECT 'sql_challenges'
    UNION ALL SELECT 'sql_test_cases'
    UNION ALL SELECT 'sql_submissions'
    UNION ALL SELECT 'user_sql_solves'
    UNION ALL SELECT 'problem_metadata'
) AS e
LEFT JOIN INFORMATION_SCHEMA.TABLES AS t
    ON t.TABLE_SCHEMA = DATABASE()
   AND t.TABLE_NAME = e.expected_table
ORDER BY e.expected_table ASC;

-- Section 2B [READ-ONLY]: Exact row counts — run ONLY the queries whose table
-- reported 'EXISTS' in Query 2.2. Each query is standalone so a missing table
-- will never fail the others.

-- Query 2.3 [READ-ONLY]: users count (requires users)
SELECT 'users' AS table_name, COUNT(*) AS exact_rows FROM users;

-- Query 2.4 [READ-ONLY]: subjects count (requires subjects)
SELECT 'subjects' AS table_name, COUNT(*) AS exact_rows FROM subjects;

-- Query 2.5 [READ-ONLY]: topics count (requires topics — V11+)
SELECT 'topics' AS table_name, COUNT(*) AS exact_rows FROM topics;

-- Query 2.6 [READ-ONLY]: problems count (requires problems)
SELECT 'problems' AS table_name, COUNT(*) AS exact_rows FROM problems;

-- Query 2.7 [READ-ONLY]: test_cases count (requires test_cases)
SELECT 'test_cases' AS table_name, COUNT(*) AS exact_rows FROM test_cases;

-- Query 2.8 [READ-ONLY]: submissions count (requires submissions — V5+)
SELECT 'submissions' AS table_name, COUNT(*) AS exact_rows FROM submissions;

-- Query 2.9 [READ-ONLY]: user_problem_solves count (requires user_problem_solves — V5+)
SELECT 'user_problem_solves' AS table_name, COUNT(*) AS exact_rows FROM user_problem_solves;

-- Query 2.10 [READ-ONLY]: user_mcq_solves count (requires user_mcq_solves — V11+)
SELECT 'user_mcq_solves' AS table_name, COUNT(*) AS exact_rows FROM user_mcq_solves;

-- Query 2.11 [READ-ONLY]: user_sql_solves count (requires user_sql_solves — V13+)
SELECT 'user_sql_solves' AS table_name, COUNT(*) AS exact_rows FROM user_sql_solves;

-- Query 2.12 [READ-ONLY]: admin_audit_logs count (requires admin_audit_logs — V7+)
SELECT 'admin_audit_logs' AS table_name, COUNT(*) AS exact_rows FROM admin_audit_logs;

-- Query 2.13 [READ-ONLY]: refresh_tokens count (requires refresh_tokens — V8+)
SELECT 'refresh_tokens' AS table_name, COUNT(*) AS exact_rows FROM refresh_tokens;

-- Query 2.14 [READ-ONLY]: OPTIONAL — check whether V6 dummy verification users exist
-- (Does NOT return password_hash, email, or secrets — username/role/status only.)
SELECT
    id,
    username,
    role,
    is_active,
    total_xp,
    created_at
FROM users
WHERE username IN ('verify_1797066394', 'fe_int_1797066907');

-- Query 2.15 [READ-ONLY]: OPTIONAL — recent admin audit actions (metadata summary only)
-- (Requires admin_audit_logs — V7+; no secrets or user emails selected.)
SELECT
    id,
    action_type,
    target_entity,
    target_entity_id,
    metadata_json,
    created_at
FROM admin_audit_logs
ORDER BY created_at DESC
LIMIT 25;

-- Query 2.16 [READ-ONLY]: Verify expected columns on `problems` table
-- (Confirms whether V7 columns `explanation`, `display_order`, `updated_at`
--  and V11 column `topic_id` are already present.)
SELECT
    COLUMN_NAME,
    COLUMN_TYPE,
    IS_NULLABLE,
    COLUMN_DEFAULT,
    COLUMN_KEY
FROM INFORMATION_SCHEMA.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'problems'
ORDER BY ORDINAL_POSITION ASC;

-- Query 2.17 [READ-ONLY]: Verify expected columns on `subjects` table
-- (Confirms whether V7 columns `is_coming_soon`, `is_published`, `updated_at` exist.)
SELECT
    COLUMN_NAME,
    COLUMN_TYPE,
    IS_NULLABLE,
    COLUMN_DEFAULT,
    COLUMN_KEY
FROM INFORMATION_SCHEMA.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'subjects'
ORDER BY ORDINAL_POSITION ASC;


-- =============================================================================
-- SECTION 3: EXISTING PROBLEMS & STAGE 20/21 CONFLICT CHECK  [READ-ONLY]
-- =============================================================================

-- Query 3.1 [READ-ONLY]: All existing problems (ID, slug, title, subject_id, difficulty, published)
SELECT
    p.id,
    p.slug,
    p.title,
    p.subject_id,
    s.slug AS subject_slug,
    p.difficulty,
    p.xp_reward,
    p.is_published,
    p.created_at
FROM problems AS p
LEFT JOIN subjects AS s
    ON s.id = p.subject_id
ORDER BY p.subject_id ASC, p.id ASC;

-- Query 3.2 [READ-ONLY]: Duplicate problem slugs (case-insensitive) — BLOCKER if non-empty
SELECT
    LOWER(TRIM(slug)) AS normalized_slug,
    COUNT(*) AS duplicate_count,
    GROUP_CONCAT(id ORDER BY id SEPARATOR ',') AS problem_ids
FROM problems
GROUP BY LOWER(TRIM(slug))
HAVING COUNT(*) > 1;

-- Query 3.3 [READ-ONLY]: Duplicate problem titles (case-insensitive) — REVIEW if non-empty
SELECT
    LOWER(TRIM(title)) AS normalized_title,
    COUNT(*) AS duplicate_count,
    GROUP_CONCAT(id ORDER BY id SEPARATOR ',') AS problem_ids,
    GROUP_CONCAT(slug ORDER BY id SEPARATOR ',') AS slugs
FROM problems
GROUP BY LOWER(TRIM(title))
HAVING COUNT(*) > 1;

-- Query 3.4 [READ-ONLY]: Problem counts grouped by subject and difficulty
SELECT
    s.slug AS subject_slug,
    s.name AS subject_name,
    p.difficulty,
    p.is_published,
    COUNT(*) AS problem_count
FROM problems AS p
INNER JOIN subjects AS s
    ON s.id = p.subject_id
GROUP BY s.slug, s.name, p.difficulty, p.is_published
ORDER BY s.slug ASC, p.difficulty ASC, p.is_published DESC;

-- Query 3.5 [READ-ONLY]: Test case sample vs hidden counts per problem
-- (Confirms whether existing problems have missing or unexpected test cases.)
SELECT
    p.id,
    p.slug,
    SUM(CASE WHEN tc.is_sample = 1 THEN 1 ELSE 0 END) AS sample_cases,
    SUM(CASE WHEN tc.is_sample = 0 THEN 1 ELSE 0 END) AS hidden_cases,
    COUNT(tc.id) AS total_cases
FROM problems AS p
LEFT JOIN test_cases AS tc
    ON tc.problem_id = p.id
GROUP BY p.id, p.slug
ORDER BY p.id ASC;

-- Query 3.6 [READ-ONLY]: Check for existing problems matching ANY Stage 20 slug (150 slugs)
SELECT
    p.id,
    p.slug,
    p.title,
    p.subject_id,
    p.difficulty,
    p.is_published,
    'STAGE20_SLUG_MATCH' AS conflict_type
FROM problems AS p
WHERE LOWER(p.slug) IN (
    'c-binary-search-rotated', 'c-circular-queue-sim', 'c-dma-dynamic-matrix-transpose', 'c-linked-list-reverse',
    'c-merge-sort-inversions', 'c-pointer-array-stats', 'c-pointer-swap-and-sum', 'c-recursive-gcd-lcm',
    'c-rotate-array-inplace', 'c-stack-postfix-eval', 'c-string-word-counter', 'c-struct-student-topper',
    'c-tower-of-hanoi-count', 'c-union-size-and-tag', 'cn-bellman-ford-distance-vector', 'cn-binary-decimal-ip',
    'cn-classful-ip-classifier', 'cn-crc-remainder', 'cn-dijkstra-routing-table', 'cn-hamming-parity-bits',
    'cn-internet-checksum', 'cn-ipv4-fragmentation', 'cn-ipv4-subnet-calculator', 'cn-selective-repeat-seq-bits',
    'cn-sliding-window-efficiency', 'cn-stop-and-wait-efficiency', 'cn-tcp-slow-start-cwnd', 'cn-tx-prop-delay-total',
    'cpp-class-bank-account', 'cpp-constructor-order-trace', 'cpp-custom-sort-comparators', 'cpp-diamond-virtual-base',
    'cpp-function-template-max', 'cpp-iterator-safe-erase', 'cpp-lru-cache-stl', 'cpp-map-word-frequency',
    'cpp-next-greater-element', 'cpp-operator-overload-complex', 'cpp-priority-queue-k-closest', 'cpp-set-intersection',
    'cpp-vector-unique-sort', 'cpp-virtual-shape-dispatch', 'css-accessible-focus-reduced-motion', 'css-aspect-ratio-overlay-badge',
    'css-design-token-theming', 'css-equal-height-pricing-cards', 'css-flexbox-navbar', 'css-fluid-typography-clamp',
    'css-holy-grail-grid-areas', 'css-perfect-center-card', 'css-responsive-grid-cards', 'css-sticky-header-zindex',
    'dbms-2pl-lock-compatibility', 'dbms-acid-isolation-anomalies', 'dbms-attribute-closure', 'dbms-bcnf-violation-check',
    'dbms-bplus-tree-order', 'dbms-candidate-keys-finder', 'dbms-conflict-serializability', 'dbms-disk-blocking-factor',
    'dbms-fd-minimal-cover-size', 'dbms-join-cardinality-estimator', 'dbms-recoverable-schedule-check', 'dbms-relational-algebra-setops',
    'dbms-superkey-checker', 'dsa-backtracking-n-queens-count', 'dsa-binary-search-koko-speed', 'dsa-bst-insert-traversals',
    'dsa-dijkstra-shortest-path', 'dsa-dp-01-knapsack', 'dsa-dp-lcs-length', 'dsa-graph-bfs-shortest-unweighted',
    'dsa-graph-dfs-components', 'dsa-greedy-activity-selection', 'dsa-heap-top-k-frequent', 'dsa-linked-list-k-group-reverse',
    'dsa-merge-intervals', 'dsa-monotonic-stack-histogram', 'dsa-prefix-sum-subarray-k', 'dsa-sliding-window-longest-unique',
    'dsa-sliding-window-max', 'dsa-tree-height-diameter', 'dsa-two-pointers-container-water', 'html-accessible-accordion-details',
    'html-accessible-registration-form', 'html-breadcrumb-aria-nav', 'html-data-table-accessibility', 'html-figure-responsive-picture',
    'html-native-modal-dialog', 'html-pattern-constraint-form', 'html-semantic-page-landmarks', 'html-seo-meta-structured-doc',
    'html-skip-link-focus', 'java-abstract-shape-hierarchy', 'java-comparable-vs-comparator', 'java-custom-checked-exception',
    'java-custom-lru-linkedhashmap', 'java-diamond-default-methods', 'java-equals-hashcode-contract', 'java-exception-propagation-chain',
    'java-generics-bounded-sum', 'java-hashmap-bucket-collision', 'java-interface-multiple-inheritance', 'java-iterator-safe-removal',
    'java-overloading-vs-overriding', 'java-stream-grouping-dept', 'java-string-immutability-trace', 'java-synchronized-counter-threads',
    'js-array-flat-depth', 'js-array-pipeline-reduce', 'js-async-concurrency-limit', 'js-callback-compose-pipe',
    'js-closure-counter-factory', 'js-debounce-timestamp-sim', 'js-deep-clone-nested', 'js-event-emitter-pub-sub',
    'js-event-loop-order', 'js-memoize-higher-order', 'js-object-group-by', 'js-promise-all-settled-sim',
    'js-prototype-chain-lookup', 'js-string-camel-to-kebab', 'os-bankers-safety-algorithm', 'os-deadlock-detection-rag',
    'os-disk-sstf-seek-time', 'os-emat-tlb-calculator', 'os-fcfs-scheduling', 'os-fifo-page-replacement',
    'os-lru-page-replacement', 'os-memory-first-best-worst-fit', 'os-optimal-page-replacement', 'os-priority-scheduling',
    'os-producer-consumer-buffer', 'os-round-robin-scheduling', 'os-sjf-nonpreemptive', 'os-srtf-preemptive',
    'py-custom-iterator-range', 'py-decorator-memo-climb', 'py-dict-group-anagrams', 'py-dict-invert-collisions',
    'py-edit-distance-dp', 'py-generator-fibonacci', 'py-list-comprehension-filter', 'py-matrix-spiral-order',
    'py-oop-property-rect', 'py-recursive-flatten-json', 'py-set-symmetric-difference', 'py-sliding-window-min-subarray',
    'py-trie-prefix-search', 'py-tuple-immutable-sort'
)
ORDER BY p.slug ASC;

-- Query 3.7 [READ-ONLY]: Check for existing problems matching ANY Stage 21 slug (162 slugs)
SELECT
    p.id,
    p.slug,
    p.title,
    p.subject_id,
    p.difficulty,
    p.is_published,
    'STAGE21_SLUG_MATCH' AS conflict_type
FROM problems AS p
WHERE LOWER(p.slug) IN (
    'c-armstrong-range-finder', 'c-bitwise-set-clear-toggle', 'c-bubble-sort-optimized', 'c-call-by-ref-minmax',
    'c-dynamic-realloc-vector', 'c-function-pointer-dispatch', 'c-infix-to-postfix-stack', 'c-insertion-sort-shifts',
    'c-linked-list-merge-sorted', 'c-manual-strcmp-concat', 'c-matrix-diagonal-trace', 'c-matrix-multiplication',
    'c-number-base-converter', 'c-palindrome-number-sum', 'c-pointer-2d-saddle-point', 'c-pointer-string-reverse',
    'c-prime-factors-sorted', 'c-selection-sort-passes', 'c-sparse-matrix-triplet', 'c-struct-employee-payroll',
    'c-struct-nested-date-sort', 'cn-cidr-route-aggregation', 'cn-hamming-syndrome-correct', 'cpp-abstract-shape-area-sort',
    'cpp-bitset-subset-sum-check', 'cpp-copy-constructor-deep', 'cpp-custom-hash-pair-counter', 'cpp-deque-palindrome-window',
    'cpp-dsu-template-components', 'cpp-exception-bank-withdraw', 'cpp-friend-function-distance', 'cpp-lower-upper-bound-range',
    'cpp-multilevel-payroll-inherit', 'cpp-multiset-sliding-median', 'cpp-operator-overload-matrix', 'cpp-raii-resource-guard-trace',
    'cpp-reference-swap-rotate', 'cpp-stack-balanced-html-tags', 'cpp-static-instance-counter', 'cpp-string-stream-parser',
    'cpp-template-stack-generic', 'cpp-unordered-map-first-unique', 'cpp-unordered-set-longest-consec', 'cpp-vector-pair-sort',
    'css-accessible-table-scroll', 'css-box-model-sizing-reset', 'css-container-query-card', 'css-print-stylesheet-resume',
    'css-responsive-sidebar-layout', 'dbms-bplus-tree-height-blocks', 'dbms-dependency-preservation', 'dbms-hash-linear-probing-trace',
    'dbms-highest-normal-form', 'dbms-lossless-join-chase', 'dbms-relational-division-match', 'dbms-sql-cost-nested-loop-join',
    'dbms-strict-cascadeless-check', 'dbms-timestamp-ordering-sim', 'dbms-undo-redo-recovery-log', 'dbms-view-serializable-check',
    'dbms-wound-wait-deadlock-sim', 'dsa-aggressive-cows-dist', 'dsa-allocate-min-pages', 'dsa-binary-search-first-last',
    'dsa-bit-count-set-bits-range', 'dsa-bit-missing-two-numbers', 'dsa-bit-single-number-xor', 'dsa-bt-subsets-sum-k',
    'dsa-bt-sudoku-solver-check', 'dsa-daily-temperatures-wait', 'dsa-dp-coin-change-min', 'dsa-dp-lis-nlogn',
    'dsa-dp-matrix-chain-mult', 'dsa-dutch-national-flag', 'dsa-find-peak-element-idx', 'dsa-graph-bipartite-check',
    'dsa-graph-bridges-tarjan', 'dsa-graph-floyd-warshall-apsp', 'dsa-graph-kruskal-mst-cost', 'dsa-graph-topological-sort-kahn',
    'dsa-greedy-fractional-knapsack', 'dsa-greedy-job-sequencing', 'dsa-heap-kth-largest-stream', 'dsa-heap-running-median',
    'dsa-kmp-pattern-search', 'dsa-ll-detect-cycle-entry', 'dsa-ll-middle-and-palindrome', 'dsa-ll-reorder-alternating',
    'dsa-longest-palindromic-substr', 'dsa-longest-repeating-char-replace', 'dsa-longest-zero-sum-subarray', 'dsa-min-stack-queries',
    'dsa-min-window-substring', 'dsa-move-zeroes-stable', 'dsa-product-except-self', 'dsa-rotten-oranges-bfs',
    'dsa-search-2d-sorted-matrix', 'dsa-stock-span-monotonic', 'dsa-subarray-divisible-by-k', 'dsa-three-sum-unique',
    'dsa-trapping-rain-water', 'dsa-tree-lca-binary-tree', 'dsa-tree-level-order-zigzag', 'dsa-tree-max-path-sum',
    'dsa-tree-right-side-view', 'dsa-tree-validate-bst', 'dsa-two-sum-count-pairs', 'dsa-valid-anagram-counts',
    'html-accessible-tabs-tablist', 'html-datalist-combobox-search', 'html-landmarks-dashboard-shell', 'html-media-audio-captions',
    'html-responsive-pricing-table', 'java-arraydeque-undo-redo', 'java-arraylist-dedup-preserve', 'java-checked-vs-unchecked-flow',
    'java-constructor-chaining-trace', 'java-custom-min-heap-generics', 'java-encapsulation-student-gpa', 'java-enum-strategy-calculator',
    'java-hashset-common-students', 'java-priorityqueue-task-sched', 'java-producer-consumer-blocking', 'java-record-invoice-summary',
    'java-regex-log-extractor', 'java-sealed-shape-dispatch', 'java-streams-sliding-window-avg', 'java-streams-top-k-products',
    'java-stringbuilder-run-length', 'java-switch-expression-grade', 'java-treemap-word-ranking', 'java-trie-autocomplete-treemap',
    'java-varargs-generic-filter', 'js-array-chunk-paginate', 'js-curry-variadic-sum', 'js-flatten-object-dotkeys',
    'js-json-diff-shallow-deep', 'js-lru-ttl-cache-sim', 'js-object-pick-omit-keys', 'js-promise-race-any-sim',
    'js-reactive-dep-graph-order', 'js-string-mask-sensitive', 'js-throttle-event-log', 'js-unflatten-dotkeys-object',
    'os-clock-second-chance-pages', 'os-disk-scan-cscan-seek', 'py-bisect-insert-intervals', 'py-context-nested-txn-ledger',
    'py-counter-most-common-tie', 'py-csv-grade-aggregator', 'py-deque-moving-average', 'py-dict-merge-sum-values',
    'py-heapq-merge-k-sorted', 'py-itertools-combinations-target', 'py-json-path-lookup', 'py-list-second-largest-distinct',
    'py-lru-ordereddict-sim', 'py-oop-inheritance-bank-ledger', 'py-regex-email-domain-stats', 'py-set-missing-roll-numbers',
    'py-slicing-rotate-chunks', 'py-string-title-slugify'
)
ORDER BY p.slug ASC;

-- Query 3.8 [READ-ONLY]: Check for existing problems matching ANY Stage 21 title (162 titles)
-- Catches potential title collisions even if a problem used a different slug.
SELECT
    p.id,
    p.slug,
    p.title,
    p.subject_id,
    p.is_published,
    'STAGE21_TITLE_MATCH' AS conflict_type
FROM problems AS p
WHERE LOWER(TRIM(p.title)) IN (
    'abstract shape class pure virtual area sum', 'accessible plan comparison matrix table', 'accessible video lecture player with captions',
    'adaptive card using css container queries', 'all-pairs shortest paths (floyd-warshall)', 'allocate minimum maximum pages (book allocation)',
    'armstrong numbers in range', 'array reducer via function pointer dispatch', 'array stats via output pointers',
    'b+ tree minimum internal order and levels', 'balanced bracket and angle tag checker', 'basic timestamp ordering protocol simulator',
    'binary tree maximum path sum', 'binary tree right side view', 'binary tree zigzag level order traversal',
    'bitwise register set, clear, toggle and count', 'bounded queue event pipeline backpressure trace', 'check dependency-preserving decomposition',
    'check if undirected graph is bipartite', 'check valid anagram (case-sensitive)', 'cidr supernetting and minimal prefix aggregation',
    'class static instance and active object tracker', 'clean print stylesheet with @media print', 'clock (second-chance) page replacement fault count',
    'common and exclusive enrolled students via sets', 'compute object diff (added, removed, changed)', 'constructor chaining order (this and super)',
    'count elements in range using lower_bound and upper_bound', 'count index pairs with target sum', 'count k-element combinations summing to target',
    'count subarrays whose sum is divisible by k', 'count subsets equal to target sum (mod 10^9+7)', 'counting set bits from 0 to n',
    'custom binary min-heap with decrease-key', 'custom exception hierarchy for bank ledger', 'custom string compare and concatenate',
    'daily temperatures wait days', 'dashboard landmark shell with live status region', 'decimal to binary, octal and hexadecimal',
    'deduplicate sequence preserving first occurrence', 'deep copy buffer class isolation check', 'deque command and symmetry simulator',
    'detect linked list cycle entry (floyd algorithm)', 'disjoint set union with dynamic component queries', 'disk scheduling seek distance (scan and c-scan)',
    'distinct grid coordinates via custom hash functor', 'dynamic resizable array using malloc and realloc', 'early-exit bubble sort pass counter',
    'employee payroll ranking using struct array', 'encapsulated student record and sgpa calculator', 'enum constant-specific strategy calculator',
    'euclidean and manhattan distance via friend function', 'fast subset sum queries using std::bitset', 'find any peak element in o(log n)',
    'find critical bridges in undirected graph (tarjan)', 'find missing and duplicate roll numbers', 'find two unique numbers appearing once',
    'first and last occurrence in sorted array', 'first non-repeating character index', 'fixed-arity curry function evaluator',
    'fixed-window moving average stream', 'flatten nested object to dot-notation keys', 'fractional knapsack maximum value',
    'generic class template stack simulator', 'generic predicate filter and summary utility', 'hamming single-bit error syndrome corrector',
    'horizontally scrollable table with sticky first column', 'identify highest normal form (1nf, 2nf, 3nf, bcnf)', 'implement pick and omit object utilities',
    'infix to postfix conversion using stack', 'insertion sort element shift counter', 'java 21 records immutable invoice aggregator',
    'java 21 switch expression fee and discount engine', 'job sequencing with deadlines', 'kmp pattern matching all indices',
    'kth largest element using min-heap', 'leading-edge throttle timestamp simulator', 'lexicographical top-3 autocomplete trie',
    'lexicographical topological sort (kahn''s algorithm)', 'linked list middle element and palindrome check', 'longest consecutive integer sequence',
    'longest increasing subsequence length (o(n log n))', 'longest palindromic substring', 'longest repeating character replacement',
    'longest subarray with zero sum', 'lossless join decomposition check (chase test)', 'lowest common ancestor in binary tree',
    'lru cache command simulator via ordereddict', 'lru cache with ttl expiration', 'mask email and phone strings safely',
    'matrix addition and equality operator overloading', 'matrix chain multiplication minimum cost', 'matrix diagonal sums and symmetry check',
    'matrix multiplication with dimension check', 'matrix saddle point via pointer arithmetic', 'maximize minimum distance between stalls',
    'median of running integer stream (two heaps)', 'merge k sorted streams using min-heap', 'merge two inventory dictionaries summing quantities',
    'merge two sorted singly linked lists in c', 'min stack o(1) query simulator', 'minimum coins to make amount (unbounded dp)',
    'minimum spanning tree cost (kruskal + dsu)', 'minimum window substring', 'move all zeroes to end preserving order',
    'multilevel inheritance salary hierarchy', 'native search form using datalist and output', 'nested rollback key-value transaction store',
    'nested-loop vs block nested-loop join i/o cost', 'normalize title string to url slug', 'paginate array into pages with metadata',
    'parse csv student marks and rank', 'parse csv student scores via stringstream', 'predictable box-sizing and spacing scale reset',
    'prime factorization in sorted order', 'priorityqueue job execution simulator', 'product of array except self (modulo 10^9+7)',
    'raii scope guard acquire and release trace', 'reactive computed signal update order', 'relational algebra division query simulator',
    'reorder list alternating ends (l0, ln, l1, ln-1)', 'responsive sidebar and main grid layout', 'reverse digits, sum and palindrome check',
    'reverse string in-place using pointers', 'rotting oranges multi-source bfs', 'run-length string compression with stringbuilder',
    'safe dot-path lookup on json documents', 'savings and checking account oop ledger', 'schedule view serializability checker',
    'sealed interface and pattern matching switch', 'search in row- and column-sorted matrix', 'second largest distinct integer',
    'selection sort with swap count', 'semantic aria tablist and tabpanel markup', 'simulate promise.any first fulfillment',
    'single non-duplicate element via xor', 'sliding window range difference via multiset', 'solve 9x9 sudoku grid (backtracking)',
    'sort 2d points by origin distance', 'sort colors (0s, 1s, and 2s) in-place', 'sort students by nested birth date struct',
    'sorted frequency leaderboard with treemap', 'sparse matrix triplet representation and transpose', 'split list into fixed chunks and rotate',
    'static hash table linear probing map', 'stock span problem (monotonic stack)', 'streaming scoreboard rank via bisect',
    'streaming windowed average with deque', 'streams top-k products per category', 'strict and cascadeless schedule verifier',
    'structured server log parser and error aggregator', 'text editor undo and redo using arraydeque', 'three sum all unique zero triplets',
    'three-way rotate using pass-by-reference', 'top-k frequent tokens with deterministic tie-break', 'trapping rain water',
    'try-with-resources suppressed exception trace', 'unflatten dot-notation keys into nested object', 'validate binary search tree (strict inequality)',
    'validate emails and rank top domains', 'wait-die vs wound-wait deadlock prevention', 'wal undo/redo crash recovery analyzer'
)
ORDER BY p.title ASC;

-- Query 3.9 [READ-ONLY]: OPTIONAL — count of existing problems with student submissions/solves
-- (Helps identify problems that already carry student history and must never be replaced.)
SELECT
    p.id,
    p.slug,
    p.title,
    COUNT(DISTINCT sub.id) AS submission_rows,
    COUNT(DISTINCT ups.id) AS solved_rows
FROM problems AS p
LEFT JOIN submissions AS sub
    ON sub.problem_id = p.id
LEFT JOIN user_problem_solves AS ups
    ON ups.problem_id = p.id
GROUP BY p.id, p.slug, p.title
HAVING COUNT(DISTINCT sub.id) > 0 OR COUNT(DISTINCT ups.id) > 0
ORDER BY p.id ASC;


-- =============================================================================
-- SECTION 4: SUBJECTS AND TOPICS  [READ-ONLY]
-- =============================================================================

-- Query 4.1 [READ-ONLY]: All subjects with ID, slug, name, category, display_order, is_active
SELECT
    id,
    slug,
    name,
    category,
    display_order,
    is_active
FROM subjects
ORDER BY display_order ASC, id ASC;

-- Query 4.2 [READ-ONLY]: Verify all 11 required CodeArena subject slugs are present
SELECT
    e.expected_slug,
    s.id AS subject_id,
    s.name,
    s.is_active,
    CASE WHEN s.id IS NULL THEN 'MISSING_SUBJECT' ELSE 'PRESENT' END AS slug_status
FROM (
    SELECT 'dsa' AS expected_slug
    UNION ALL SELECT 'java'
    UNION ALL SELECT 'c'
    UNION ALL SELECT 'cpp'
    UNION ALL SELECT 'python'
    UNION ALL SELECT 'html'
    UNION ALL SELECT 'css'
    UNION ALL SELECT 'javascript'
    UNION ALL SELECT 'dbms'
    UNION ALL SELECT 'os'
    UNION ALL SELECT 'computer-networks'
) AS e
LEFT JOIN subjects AS s
    ON LOWER(s.slug) = e.expected_slug
ORDER BY e.expected_slug ASC;

-- Query 4.3 [READ-ONLY]: Duplicate subject slugs (case-insensitive) — BLOCKER if non-empty
SELECT
    LOWER(TRIM(slug)) AS normalized_slug,
    COUNT(*) AS duplicate_count,
    GROUP_CONCAT(id ORDER BY id SEPARATOR ',') AS subject_ids
FROM subjects
GROUP BY LOWER(TRIM(slug))
HAVING COUNT(*) > 1;

-- Query 4.4 [READ-ONLY]: Check for unexpected/extra subjects outside the 11 core slugs
SELECT
    id,
    slug,
    name,
    is_active
FROM subjects
WHERE LOWER(slug) NOT IN (
    'dsa', 'java', 'c', 'cpp', 'python',
    'html', 'css', 'javascript', 'dbms', 'os', 'computer-networks'
)
ORDER BY id ASC;

-- Query 4.5 [READ-ONLY]: Topic counts per subject (Run ONLY if Query 2.2 shows topics = EXISTS)
SELECT
    s.id AS subject_id,
    s.slug AS subject_slug,
    s.name AS subject_name,
    COUNT(t.id) AS topic_count
FROM subjects AS s
LEFT JOIN topics AS t
    ON t.subject_id = s.id
GROUP BY s.id, s.slug, s.name
ORDER BY s.display_order ASC, s.id ASC;

-- Query 4.6 [READ-ONLY]: All topics grouped by subject (Run ONLY if topics = EXISTS)
SELECT
    s.slug AS subject_slug,
    t.id AS topic_id,
    t.slug AS topic_slug,
    t.name AS topic_name,
    t.display_order,
    t.is_published
FROM topics AS t
INNER JOIN subjects AS s
    ON s.id = t.subject_id
ORDER BY s.slug ASC, t.display_order ASC, t.id ASC;

-- Query 4.7 [READ-ONLY]: Duplicate (subject_id, topic slug) pairs — BLOCKER if non-empty
-- (Run ONLY if topics = EXISTS.)
SELECT
    subject_id,
    LOWER(TRIM(slug)) AS normalized_topic_slug,
    COUNT(*) AS duplicate_count,
    GROUP_CONCAT(id ORDER BY id SEPARATOR ',') AS topic_ids
FROM topics
GROUP BY subject_id, LOWER(TRIM(slug))
HAVING COUNT(*) > 1;

-- Query 4.8 [READ-ONLY]: Cross-subject topic slugs (informational; expected for shared names)
-- (Run ONLY if topics = EXISTS.)
SELECT
    LOWER(TRIM(slug)) AS normalized_topic_slug,
    COUNT(*) AS occurrences,
    GROUP_CONCAT(CONCAT(subject_id, ':', id) ORDER BY subject_id, id SEPARATOR ',') AS subject_topic_ids
FROM topics
GROUP BY LOWER(TRIM(slug))
HAVING COUNT(*) > 1;

-- Query 4.9 [READ-ONLY]: Missing/blank subject or topic slugs
SELECT 'subjects' AS source_table, id, slug, name
FROM subjects
WHERE slug IS NULL OR TRIM(slug) = '';

-- Query 4.10 [READ-ONLY]: Missing/blank topic slugs (Run ONLY if topics = EXISTS)
SELECT 'topics' AS source_table, id, subject_id, slug, name
FROM topics
WHERE slug IS NULL OR TRIM(slug) = '';


-- =============================================================================
-- SECTION 5: STAGE 21 METADATA TABLE (`problem_metadata`)  [READ-ONLY]
-- Do NOT assume V14 has been applied.
-- =============================================================================

-- Query 5.1 [READ-ONLY]: Check whether `problem_metadata` exists
SELECT
    TABLE_SCHEMA,
    TABLE_NAME,
    ENGINE,
    TABLE_COLLATION,
    CREATE_TIME
FROM INFORMATION_SCHEMA.TABLES
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'problem_metadata';

-- Query 5.2 [READ-ONLY]: Column definitions of `problem_metadata` (empty if table missing)
SELECT
    ORDINAL_POSITION,
    COLUMN_NAME,
    COLUMN_TYPE,
    IS_NULLABLE,
    COLUMN_DEFAULT,
    COLUMN_KEY,
    EXTRA
FROM INFORMATION_SCHEMA.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'problem_metadata'
ORDER BY ORDINAL_POSITION ASC;

-- Query 5.3 [READ-ONLY]: Indexes on `problem_metadata` (empty if table missing)
SELECT
    INDEX_NAME,
    NON_UNIQUE,
    SEQ_IN_INDEX,
    COLUMN_NAME,
    INDEX_TYPE
FROM INFORMATION_SCHEMA.STATISTICS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'problem_metadata'
ORDER BY INDEX_NAME ASC, SEQ_IN_INDEX ASC;

-- Query 5.4 [READ-ONLY]: Foreign keys on `problem_metadata` (empty if table missing)
SELECT
    CONSTRAINT_NAME,
    COLUMN_NAME,
    REFERENCED_TABLE_NAME,
    REFERENCED_COLUMN_NAME
FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'problem_metadata'
  AND REFERENCED_TABLE_NAME IS NOT NULL
ORDER BY CONSTRAINT_NAME ASC, ORDINAL_POSITION ASC;

-- Query 5.5 [READ-ONLY]: SHOW CREATE TABLE `problem_metadata`
-- (Run ONLY after Query 5.1 confirms `problem_metadata` exists.)
SHOW CREATE TABLE problem_metadata;

-- Query 5.6 [READ-ONLY]: Exact row count of `problem_metadata`
-- (Run ONLY after Query 5.1 confirms `problem_metadata` exists.)
SELECT 'problem_metadata' AS table_name, COUNT(*) AS exact_rows FROM problem_metadata;

-- Query 5.7 [READ-ONLY]: Existing stable keys and pack IDs in `problem_metadata`
-- (Run ONLY after Query 5.1 confirms `problem_metadata` exists.)
SELECT
    id,
    problem_id,
    stable_key,
    pack_id,
    provenance_type,
    beu_semester,
    beu_subject_code,
    gate_topic
FROM problem_metadata
ORDER BY stable_key ASC;

-- Query 5.8 [READ-ONLY]: Duplicate stable keys in `problem_metadata` — BLOCKER if non-empty
-- (Run ONLY after Query 5.1 confirms `problem_metadata` exists.)
SELECT
    stable_key,
    COUNT(*) AS duplicate_count,
    GROUP_CONCAT(id ORDER BY id SEPARATOR ',') AS metadata_ids
FROM problem_metadata
GROUP BY stable_key
HAVING COUNT(*) > 1;

-- Query 5.9 [READ-ONLY]: Check if any Stage 21 stable_key (162 keys) already exists
-- (Run ONLY after Query 5.1 confirms `problem_metadata` exists.)
SELECT
    pm.id,
    pm.problem_id,
    pm.stable_key,
    pm.pack_id
FROM problem_metadata AS pm
WHERE pm.stable_key IN (
    'CA-S21-C-001', 'CA-S21-C-002', 'CA-S21-C-003', 'CA-S21-C-004',
    'CA-S21-C-005', 'CA-S21-C-006', 'CA-S21-C-007', 'CA-S21-C-008',
    'CA-S21-C-009', 'CA-S21-C-010', 'CA-S21-C-011', 'CA-S21-C-012',
    'CA-S21-C-013', 'CA-S21-C-014', 'CA-S21-C-015', 'CA-S21-C-016',
    'CA-S21-C-017', 'CA-S21-C-018', 'CA-S21-C-019', 'CA-S21-C-020',
    'CA-S21-C-021', 'CA-S21-CN-001', 'CA-S21-CN-002', 'CA-S21-CPP-001',
    'CA-S21-CPP-002', 'CA-S21-CPP-003', 'CA-S21-CPP-004', 'CA-S21-CPP-005',
    'CA-S21-CPP-006', 'CA-S21-CPP-007', 'CA-S21-CPP-008', 'CA-S21-CPP-009',
    'CA-S21-CPP-010', 'CA-S21-CPP-011', 'CA-S21-CPP-012', 'CA-S21-CPP-013',
    'CA-S21-CPP-014', 'CA-S21-CPP-015', 'CA-S21-CPP-016', 'CA-S21-CPP-017',
    'CA-S21-CPP-018', 'CA-S21-CPP-019', 'CA-S21-CPP-020', 'CA-S21-CPP-021',
    'CA-S21-CSS-001', 'CA-S21-CSS-002', 'CA-S21-CSS-003', 'CA-S21-CSS-004',
    'CA-S21-CSS-005', 'CA-S21-DBMS-001', 'CA-S21-DBMS-002', 'CA-S21-DBMS-003',
    'CA-S21-DBMS-004', 'CA-S21-DBMS-005', 'CA-S21-DBMS-006', 'CA-S21-DBMS-007',
    'CA-S21-DBMS-008', 'CA-S21-DBMS-009', 'CA-S21-DBMS-010', 'CA-S21-DBMS-011',
    'CA-S21-DBMS-012', 'CA-S21-DSA-001', 'CA-S21-DSA-002', 'CA-S21-DSA-003',
    'CA-S21-DSA-004', 'CA-S21-DSA-005', 'CA-S21-DSA-006', 'CA-S21-DSA-007',
    'CA-S21-DSA-008', 'CA-S21-DSA-009', 'CA-S21-DSA-010', 'CA-S21-DSA-011',
    'CA-S21-DSA-012', 'CA-S21-DSA-013', 'CA-S21-DSA-014', 'CA-S21-DSA-015',
    'CA-S21-DSA-016', 'CA-S21-DSA-017', 'CA-S21-DSA-018', 'CA-S21-DSA-019',
    'CA-S21-DSA-020', 'CA-S21-DSA-021', 'CA-S21-DSA-022', 'CA-S21-DSA-023',
    'CA-S21-DSA-024', 'CA-S21-DSA-025', 'CA-S21-DSA-026', 'CA-S21-DSA-027',
    'CA-S21-DSA-028', 'CA-S21-DSA-029', 'CA-S21-DSA-030', 'CA-S21-DSA-031',
    'CA-S21-DSA-032', 'CA-S21-DSA-033', 'CA-S21-DSA-034', 'CA-S21-DSA-035',
    'CA-S21-DSA-036', 'CA-S21-DSA-037', 'CA-S21-DSA-038', 'CA-S21-DSA-039',
    'CA-S21-DSA-040', 'CA-S21-DSA-041', 'CA-S21-DSA-042', 'CA-S21-DSA-043',
    'CA-S21-DSA-044', 'CA-S21-DSA-045', 'CA-S21-DSA-046', 'CA-S21-DSA-047',
    'CA-S21-HTML-001', 'CA-S21-HTML-002', 'CA-S21-HTML-003', 'CA-S21-HTML-004',
    'CA-S21-HTML-005', 'CA-S21-JAVA-001', 'CA-S21-JAVA-002', 'CA-S21-JAVA-003',
    'CA-S21-JAVA-004', 'CA-S21-JAVA-005', 'CA-S21-JAVA-006', 'CA-S21-JAVA-007',
    'CA-S21-JAVA-008', 'CA-S21-JAVA-009', 'CA-S21-JAVA-010', 'CA-S21-JAVA-011',
    'CA-S21-JAVA-012', 'CA-S21-JAVA-013', 'CA-S21-JAVA-014', 'CA-S21-JAVA-015',
    'CA-S21-JAVA-016', 'CA-S21-JAVA-017', 'CA-S21-JAVA-018', 'CA-S21-JAVA-019',
    'CA-S21-JAVA-020', 'CA-S21-JS-001', 'CA-S21-JS-002', 'CA-S21-JS-003',
    'CA-S21-JS-004', 'CA-S21-JS-005', 'CA-S21-JS-006', 'CA-S21-JS-007',
    'CA-S21-JS-008', 'CA-S21-JS-009', 'CA-S21-JS-010', 'CA-S21-JS-011',
    'CA-S21-OS-001', 'CA-S21-OS-002', 'CA-S21-PY-001', 'CA-S21-PY-002',
    'CA-S21-PY-003', 'CA-S21-PY-004', 'CA-S21-PY-005', 'CA-S21-PY-006',
    'CA-S21-PY-007', 'CA-S21-PY-008', 'CA-S21-PY-009', 'CA-S21-PY-010',
    'CA-S21-PY-011', 'CA-S21-PY-012', 'CA-S21-PY-013', 'CA-S21-PY-014',
    'CA-S21-PY-015', 'CA-S21-PY-016'
)
ORDER BY pm.stable_key ASC;
