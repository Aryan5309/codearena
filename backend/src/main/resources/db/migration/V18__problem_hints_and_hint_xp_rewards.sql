-- CodeArena V18 Migration: Progressive Problem Hints, Persistent Hint Tracking & Hint-Based XP Rewards
-- Target: TiDB Cloud Serverless (MySQL 8.0 compatible) & H2 MySQL-mode tests
-- Additive & backward-compatible only:
--   * Preserves V1-V17 untouched.
--   * Does NOT modify existing users.total_xp, submissions, or historical XP awards.
--   * Adds nullable reward audit columns on user_problem_solves and xp_transactions so historical rows remain intact.
--   * Seeds 3 progressive hints for each of the 10 V3 starter problems (guarded with WHERE EXISTS / NOT EXISTS).

-- 1. Ordered progressive hints per problem (exactly 3 tiers: CONCEPTUAL, APPROACH, IMPLEMENTATION)
CREATE TABLE problem_hints (
    id BIGINT NOT NULL AUTO_INCREMENT,
    problem_id BIGINT NOT NULL,
    hint_order INT NOT NULL,
    hint_type VARCHAR(30) NOT NULL,
    title VARCHAR(120) NOT NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NULL,
    CONSTRAINT pk_problem_hints PRIMARY KEY (id),
    CONSTRAINT fk_problem_hints_problem FOREIGN KEY (problem_id)
        REFERENCES problems (id)
        ON DELETE CASCADE,
    CONSTRAINT uq_problem_hint_order UNIQUE (problem_id, hint_order),
    CONSTRAINT chk_problem_hint_order CHECK (hint_order IN (1, 2, 3)),
    CONSTRAINT chk_problem_hint_type CHECK (hint_type IN ('CONCEPTUAL', 'APPROACH', 'IMPLEMENTATION')),
    INDEX idx_problem_hints_problem (problem_id, hint_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Persistent per-(user, problem) progressive hint unlock tracking
CREATE TABLE user_problem_hint_usage (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    problem_id BIGINT NOT NULL,
    revealed_count INT NOT NULL DEFAULT 0,
    revealed_hints_json VARCHAR(500) NULL,
    first_revealed_at TIMESTAMP NULL,
    latest_revealed_at TIMESTAMP NULL,
    solved_submission_id BIGINT NULL,
    solve_xp_awarded INT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NULL,
    CONSTRAINT pk_user_problem_hint_usage PRIMARY KEY (id),
    CONSTRAINT fk_user_hint_usage_user FOREIGN KEY (user_id)
        REFERENCES users (id)
        ON DELETE RESTRICT,
    CONSTRAINT fk_user_hint_usage_problem FOREIGN KEY (problem_id)
        REFERENCES problems (id)
        ON DELETE CASCADE,
    CONSTRAINT uq_user_problem_hint_usage UNIQUE (user_id, problem_id),
    CONSTRAINT chk_user_hint_revealed_count CHECK (revealed_count >= 0 AND revealed_count <= 3),
    INDEX idx_user_hint_usage_user (user_id),
    INDEX idx_user_hint_usage_problem (problem_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Additive reward audit columns on user_problem_solves (historical rows remain NULL and untouched)
ALTER TABLE user_problem_solves
    ADD COLUMN original_xp INT NULL;

ALTER TABLE user_problem_solves
    ADD COLUMN hints_used INT NULL;

ALTER TABLE user_problem_solves
    ADD COLUMN xp_multiplier DECIMAL(5,2) NULL;

ALTER TABLE user_problem_solves
    ADD COLUMN reward_policy_version VARCHAR(30) NULL;

-- 4. Additive reward audit columns on xp_transactions (historical rows remain NULL and untouched)
ALTER TABLE xp_transactions
    ADD COLUMN original_xp INT NULL;

ALTER TABLE xp_transactions
    ADD COLUMN hints_used INT NULL;

ALTER TABLE xp_transactions
    ADD COLUMN xp_multiplier DECIMAL(5,2) NULL;

ALTER TABLE xp_transactions
    ADD COLUMN reward_policy_version VARCHAR(30) NULL;

-- 5. Additive structured-explanation columns on problem_metadata (V14 already has sample_explanations_json & edge_cases_json)
ALTER TABLE problem_metadata
    ADD COLUMN task_steps_json TEXT NULL;

ALTER TABLE problem_metadata
    ADD COLUMN learning_objectives_json TEXT NULL;

-- 6. Seed 3 progressive hints for the 10 V3 coding problems (idempotent, guarded against missing slugs)
-- Two Sum
INSERT INTO problem_hints (problem_id, hint_order, hint_type, title, content)
SELECT p.id, 1, 'CONCEPTUAL', 'Think in terms of the complement',
       'While looking at a number x, you do not need to search every pair blindly. Ask: what exact number (target - x) would complete the pair?'
FROM problems p
WHERE p.slug = 'two-sum'
  AND NOT EXISTS (SELECT 1 FROM problem_hints h WHERE h.problem_id = p.id AND h.hint_order = 1);

INSERT INTO problem_hints (problem_id, hint_order, hint_type, title, content)
SELECT p.id, 2, 'APPROACH', 'Remember values you have already seen',
       'Walk through the array once from left to right. Before storing the current number and its index, check whether its complement (target - current) was already seen at an earlier index. If it was, that earlier index is smaller than the current index.'
FROM problems p
WHERE p.slug = 'two-sum'
  AND NOT EXISTS (SELECT 1 FROM problem_hints h WHERE h.problem_id = p.id AND h.hint_order = 2);

INSERT INTO problem_hints (problem_id, hint_order, hint_type, title, content)
SELECT p.id, 3, 'IMPLEMENTATION', 'Use a HashMap for O(1) lookups',
       'Store seen values as keys and their 0-based indices as values in a Map<Integer, Integer> (or dict in Python). Use containsKey(complement) before calling put(nums[i], i) so the same element is never used twice. Handle negative numbers naturally—values are integers, not array indices.'
FROM problems p
WHERE p.slug = 'two-sum'
  AND NOT EXISTS (SELECT 1 FROM problem_hints h WHERE h.problem_id = p.id AND h.hint_order = 3);

-- Reverse an Array
INSERT INTO problem_hints (problem_id, hint_order, hint_type, title, content)
SELECT p.id, 1, 'CONCEPTUAL', 'Mirror positions from both ends',
       'Reversing pairs the first element with the last, the second with the second-to-last, and continues inward until the pointers meet at the middle.'
FROM problems p
WHERE p.slug = 'reverse-an-array'
  AND NOT EXISTS (SELECT 1 FROM problem_hints h WHERE h.problem_id = p.id AND h.hint_order = 1);

INSERT INTO problem_hints (problem_id, hint_order, hint_type, title, content)
SELECT p.id, 2, 'APPROACH', 'Swap symmetrically with two pointers',
       'Keep one index starting at 0 and another starting at n - 1. While left < right, swap the two elements, then move left forward and right backward. For n = 1, the loop simply does not run.'
FROM problems p
WHERE p.slug = 'reverse-an-array'
  AND NOT EXISTS (SELECT 1 FROM problem_hints h WHERE h.problem_id = p.id AND h.hint_order = 2);

INSERT INTO problem_hints (problem_id, hint_order, hint_type, title, content)
SELECT p.id, 3, 'IMPLEMENTATION', 'Use a temp variable and exact spacing',
       'Use a temporary int/long variable to swap arr[left] and arr[right] in-place (note values fit in 32-bit signed int up to 10^9). When printing, separate values with a single space and avoid leaving an extra trailing space.'
FROM problems p
WHERE p.slug = 'reverse-an-array'
  AND NOT EXISTS (SELECT 1 FROM problem_hints h WHERE h.problem_id = p.id AND h.hint_order = 3);

-- Maximum Subarray Sum
INSERT INTO problem_hints (problem_id, hint_order, hint_type, title, content)
SELECT p.id, 1, 'CONCEPTUAL', 'Decide whether to extend or restart',
       'At every element, a contiguous subarray ending right there either extends the best subarray from the previous position or starts fresh at the current element alone.'
FROM problems p
WHERE p.slug = 'maximum-subarray-sum'
  AND NOT EXISTS (SELECT 1 FROM problem_hints h WHERE h.problem_id = p.id AND h.hint_order = 1);

INSERT INTO problem_hints (problem_id, hint_order, hint_type, title, content)
SELECT p.id, 2, 'APPROACH', 'Track running best and overall best (Kadane''s idea)',
       'Initialize both currentSum and maxSum to the first element (not 0—important when every element is negative!). For each subsequent element x, update currentSum to the larger of x and (currentSum + x), then update maxSum.'
FROM problems p
WHERE p.slug = 'maximum-subarray-sum'
  AND NOT EXISTS (SELECT 1 FROM problem_hints h WHERE h.problem_id = p.id AND h.hint_order = 2);

INSERT INTO problem_hints (problem_id, hint_order, hint_type, title, content)
SELECT p.id, 3, 'IMPLEMENTATION', 'Watch all-negative arrays and sum range',
       'Use Math.max(x, currentSum + x) and Math.max(maxSum, currentSum) in a single O(n) pass. Initializing with the first element guarantees [-5, -2, -9, -1] returns -1 instead of 0. Use long for the sums if you want extra overflow safety.'
FROM problems p
WHERE p.slug = 'maximum-subarray-sum'
  AND NOT EXISTS (SELECT 1 FROM problem_hints h WHERE h.problem_id = p.id AND h.hint_order = 3);

-- Valid Parentheses
INSERT INTO problem_hints (problem_id, hint_order, hint_type, title, content)
SELECT p.id, 1, 'CONCEPTUAL', 'The most recent open bracket closes first',
       'Nested brackets follow Last-In, First-Out (LIFO) order: whenever you encounter a closing bracket, it must match the most recently opened bracket that is still unclosed.'
FROM problems p
WHERE p.slug = 'valid-parentheses'
  AND NOT EXISTS (SELECT 1 FROM problem_hints h WHERE h.problem_id = p.id AND h.hint_order = 1);

INSERT INTO problem_hints (problem_id, hint_order, hint_type, title, content)
SELECT p.id, 2, 'APPROACH', 'Match openings and closings with a stack',
       'Scan each character from left to right. Push opening brackets onto a stack. On a closing bracket, return false if the stack is empty or the top opening bracket does not match. At the end, the string is valid only if the stack is completely empty.'
FROM problems p
WHERE p.slug = 'valid-parentheses'
  AND NOT EXISTS (SELECT 1 FROM problem_hints h WHERE h.problem_id = p.id AND h.hint_order = 2);

INSERT INTO problem_hints (problem_id, hint_order, hint_type, title, content)
SELECT p.id, 3, 'IMPLEMENTATION', 'Use Deque<Character> and lowercase output',
       'In Java, prefer ArrayDeque<Character> (push/pop/isEmpty) over legacy Stack. Checking stack.isEmpty() before popping prevents NoSuchElementException on inputs like ")(". Remember the required output is exact lowercase "true" or "false".'
FROM problems p
WHERE p.slug = 'valid-parentheses'
  AND NOT EXISTS (SELECT 1 FROM problem_hints h WHERE h.problem_id = p.id AND h.hint_order = 3);

-- Binary Search
INSERT INTO problem_hints (problem_id, hint_order, hint_type, title, content)
SELECT p.id, 1, 'CONCEPTUAL', 'Halve the search range using sorted order',
       'Because the array is already sorted in non-decreasing order, comparing the middle element with the target tells you which half can be safely discarded—cutting the work in half every step.'
FROM problems p
WHERE p.slug = 'binary-search'
  AND NOT EXISTS (SELECT 1 FROM problem_hints h WHERE h.problem_id = p.id AND h.hint_order = 1);

INSERT INTO problem_hints (problem_id, hint_order, hint_type, title, content)
SELECT p.id, 2, 'APPROACH', 'Keep searching left after finding a match',
       'Finding target at mid does not guarantee it is the FIRST occurrence. Record mid as your current answer and move right = mid - 1 to check whether an earlier duplicate exists to its left.'
FROM problems p
WHERE p.slug = 'binary-search'
  AND NOT EXISTS (SELECT 1 FROM problem_hints h WHERE h.problem_id = p.id AND h.hint_order = 2);

INSERT INTO problem_hints (problem_id, hint_order, hint_type, title, content)
SELECT p.id, 3, 'IMPLEMENTATION', 'Avoid mid overflow and initialize answer to -1',
       'Start with low = 0, high = n - 1, ans = -1. Compute mid = low + (high - low) / 2 to avoid integer overflow. When arr[mid] == target, set ans = mid and high = mid - 1; print ans after the while (low <= high) loop ends.'
FROM problems p
WHERE p.slug = 'binary-search'
  AND NOT EXISTS (SELECT 1 FROM problem_hints h WHERE h.problem_id = p.id AND h.hint_order = 3);

-- Hello Java
INSERT INTO problem_hints (problem_id, hint_order, hint_type, title, content)
SELECT p.id, 1, 'CONCEPTUAL', 'Combine standard input with an exact output template',
       'The judge compares your printed output character-for-character against the expected greeting. Every comma, space, exclamation mark, and capital letter matters.'
FROM problems p
WHERE p.slug = 'hello-java'
  AND NOT EXISTS (SELECT 1 FROM problem_hints h WHERE h.problem_id = p.id AND h.hint_order = 1);

INSERT INTO problem_hints (problem_id, hint_order, hint_type, title, content)
SELECT p.id, 2, 'APPROACH', 'Read the single input line and insert it into the message',
       'Read the name from standard input, trim any stray newline/carriage-return whitespace, and substitute it directly into "Hello, <name>! Welcome to Java." without printing any prompt text.'
FROM problems p
WHERE p.slug = 'hello-java'
  AND NOT EXISTS (SELECT 1 FROM problem_hints h WHERE h.problem_id = p.id AND h.hint_order = 2);

INSERT INTO problem_hints (problem_id, hint_order, hint_type, title, content)
SELECT p.id, 3, 'IMPLEMENTATION', 'Use Scanner.nextLine() and printf or concatenation',
       'Use Scanner sc = new Scanner(System.in) and sc.nextLine().trim(), then print with System.out.println("Hello, " + name + "! Welcome to Java."); or System.out.printf("Hello, %s! Welcome to Java.%n", name);.'
FROM problems p
WHERE p.slug = 'hello-java'
  AND NOT EXISTS (SELECT 1 FROM problem_hints h WHERE h.problem_id = p.id AND h.hint_order = 3);

-- Reverse a String
INSERT INTO problem_hints (problem_id, hint_order, hint_type, title, content)
SELECT p.id, 1, 'CONCEPTUAL', 'Think about the order of characters',
       'The last character of the original string should become the first character of the result, and the first character should move to the end—including spaces, digits, and punctuation.'
FROM problems p
WHERE p.slug = 'reverse-a-string'
  AND NOT EXISTS (SELECT 1 FROM problem_hints h WHERE h.problem_id = p.id AND h.hint_order = 1);

INSERT INTO problem_hints (problem_id, hint_order, hint_type, title, content)
SELECT p.id, 2, 'APPROACH', 'Preserve the entire line while traversing backward',
       'Read the whole line rather than just one word so inputs containing spaces (like "Java 21") stay intact. Then visit or reorder characters from index s.length() - 1 down to 0.'
FROM problems p
WHERE p.slug = 'reverse-a-string'
  AND NOT EXISTS (SELECT 1 FROM problem_hints h WHERE h.problem_id = p.id AND h.hint_order = 2);

INSERT INTO problem_hints (problem_id, hint_order, hint_type, title, content)
SELECT p.id, 3, 'IMPLEMENTATION', 'Explore StringBuilder.reverse() with nextLine()',
       'Read the full line with sc.nextLine() (not sc.next(), which stops at spaces!). In Java, Strings are immutable, so explore new StringBuilder(s).reverse().toString() or append characters into a StringBuilder from the back.'
FROM problems p
WHERE p.slug = 'reverse-a-string'
  AND NOT EXISTS (SELECT 1 FROM problem_hints h WHERE h.problem_id = p.id AND h.hint_order = 3);

-- Palindrome Check
INSERT INTO problem_hints (problem_id, hint_order, hint_type, title, content)
SELECT p.id, 1, 'CONCEPTUAL', 'Filter and normalize before comparing',
       'Spaces, commas, colons, and letter casing do not affect whether a phrase is a palindrome here. Only letters and digits compared in the same case matter.'
FROM problems p
WHERE p.slug = 'palindrome-check'
  AND NOT EXISTS (SELECT 1 FROM problem_hints h WHERE h.problem_id = p.id AND h.hint_order = 1);

INSERT INTO problem_hints (problem_id, hint_order, hint_type, title, content)
SELECT p.id, 2, 'APPROACH', 'Compare matching alphanumeric characters from both ends',
       'Move two pointers inward from the start and end of the string. Skip any character that is neither a letter nor a digit, convert both remaining characters to lowercase, and check if they match. Stop early if any pair differs.'
FROM problems p
WHERE p.slug = 'palindrome-check'
  AND NOT EXISTS (SELECT 1 FROM problem_hints h WHERE h.problem_id = p.id AND h.hint_order = 2);

INSERT INTO problem_hints (problem_id, hint_order, hint_type, title, content)
SELECT p.id, 3, 'IMPLEMENTATION', 'Use Character.isLetterOrDigit and toLowerCase',
       'Read the full line with sc.nextLine(). Java''s Character.isLetterOrDigit(c) and Character.toLowerCase(c) keep both letters and digits (needed for inputs like "12321"). Print uppercase "YES" or "NO".'
FROM problems p
WHERE p.slug = 'palindrome-check'
  AND NOT EXISTS (SELECT 1 FROM problem_hints h WHERE h.problem_id = p.id AND h.hint_order = 3);

-- Find Duplicate Elements
INSERT INTO problem_hints (problem_id, hint_order, hint_type, title, content)
SELECT p.id, 1, 'CONCEPTUAL', 'Distinguish frequency counting from unique output',
       'A number that appears three or more times (like 4 appearing three times) is still a single duplicate value—so you need to detect counts > 1 and report each duplicate only once, sorted ascending.'
FROM problems p
WHERE p.slug = 'find-duplicate-elements'
  AND NOT EXISTS (SELECT 1 FROM problem_hints h WHERE h.problem_id = p.id AND h.hint_order = 1);

INSERT INTO problem_hints (problem_id, hint_order, hint_type, title, content)
SELECT p.id, 2, 'APPROACH', 'Count occurrences, collect duplicates, then sort',
       'Count how many times each integer appears across the array (remember elements can be negative or zero). Gather every distinct key whose count is greater than 1 in sorted ascending order. If none qualify, print NONE.'
FROM problems p
WHERE p.slug = 'find-duplicate-elements'
  AND NOT EXISTS (SELECT 1 FROM problem_hints h WHERE h.problem_id = p.id AND h.hint_order = 2);

INSERT INTO problem_hints (problem_id, hint_order, hint_type, title, content)
SELECT p.id, 3, 'IMPLEMENTATION', 'Use TreeMap or HashMap + TreeSet',
       'A TreeMap<Integer, Integer> automatically keeps keys sorted ascending, including negative values like -1. Update counts with freq.merge(x, 1, Integer::sum) or getOrDefault, collect keys where value > 1, and print "NONE" if the result is empty.'
FROM problems p
WHERE p.slug = 'find-duplicate-elements'
  AND NOT EXISTS (SELECT 1 FROM problem_hints h WHERE h.problem_id = p.id AND h.hint_order = 3);

-- Student Marks Calculator
INSERT INTO problem_hints (problem_id, hint_order, hint_type, title, content)
SELECT p.id, 1, 'CONCEPTUAL', 'Watch integer division vs floating-point average',
       'Dividing two integers in Java drops the decimal part (e.g., 290 / 3 becomes 96 instead of 96.67). You must perform floating-point division before formatting and grading.'
FROM problems p
WHERE p.slug = 'student-marks-calculator'
  AND NOT EXISTS (SELECT 1 FROM problem_hints h WHERE h.problem_id = p.id AND h.hint_order = 1);

INSERT INTO problem_hints (problem_id, hint_order, hint_type, title, content)
SELECT p.id, 2, 'APPROACH', 'Sum all marks, compute exact average, then map grade thresholds',
       'Accumulate the sum of all n integer marks, compute average = (double) sum / n, and check grade boundaries from highest to lowest using if / else if (>=90 -> A, >=75 -> B, >=60 -> C, >=40 -> D, else F).'
FROM problems p
WHERE p.slug = 'student-marks-calculator'
  AND NOT EXISTS (SELECT 1 FROM problem_hints h WHERE h.problem_id = p.id AND h.hint_order = 2);

INSERT INTO problem_hints (problem_id, hint_order, hint_type, title, content)
SELECT p.id, 3, 'IMPLEMENTATION', 'Format to exactly two decimal places with Locale.US',
       'Use System.out.printf(Locale.US, "%.2f %s%n", avg, grade) (or String.format) so 85 prints as "85.00" and 96.666... prints as "96.67" with a dot decimal separator. Evaluate the grade on the unrounded average value.'
FROM problems p
WHERE p.slug = 'student-marks-calculator'
  AND NOT EXISTS (SELECT 1 FROM problem_hints h WHERE h.problem_id = p.id AND h.hint_order = 3);
