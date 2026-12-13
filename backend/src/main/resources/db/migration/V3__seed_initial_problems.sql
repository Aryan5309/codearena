-- CodeArena V3 Seed Migration: Initial 10 Coding Problems (5 DSA + 5 Java)
-- Target: TiDB Cloud Serverless (MySQL 8.0 compatible)

-- ==========================================
-- DSA PROBLEMS (5)
-- ==========================================
INSERT INTO problems (
    subject_id, slug, title, difficulty, statement,
    constraints_text, input_format, output_format,
    sample_input, sample_output, xp_reward, is_published
)
VALUES
    (
        (SELECT id FROM subjects WHERE slug = 'dsa'),
        'two-sum',
        'Two Sum',
        'EASY',
        'Given an array of integers nums and an integer target, find the 0-based indices of the two distinct elements that add up to target. Print the two indices in ascending order.',
        '2 <= n <= 10^4; -10^9 <= nums[i], target <= 10^9; Exactly one valid pair exists.',
        'Line 1: integer n and integer target. Line 2: n space-separated integers.',
        'Two space-separated 0-based indices (i j with i < j).',
        '4 9\n2 7 11 15',
        '0 1',
        10,
        TRUE
    ),
    (
        (SELECT id FROM subjects WHERE slug = 'dsa'),
        'reverse-an-array',
        'Reverse an Array',
        'EASY',
        'Given an integer array of size n, reverse the elements of the array in-place and print the resulting array.',
        '1 <= n <= 10^5; -10^9 <= arr[i] <= 10^9.',
        'Line 1: integer n. Line 2: n space-separated integers.',
        'n space-separated integers in reversed order.',
        '5\n1 2 3 4 5',
        '5 4 3 2 1',
        10,
        TRUE
    ),
    (
        (SELECT id FROM subjects WHERE slug = 'dsa'),
        'maximum-subarray-sum',
        'Maximum Subarray Sum',
        'MEDIUM',
        'Given an integer array nums of size n, find the contiguous subarray (containing at least one number) that has the largest sum and print its sum.',
        '1 <= n <= 10^5; -10^4 <= nums[i] <= 10^4.',
        'Line 1: integer n. Line 2: n space-separated integers.',
        'A single integer representing the maximum subarray sum.',
        '9\n-2 1 -3 4 -1 2 1 -5 4',
        '6',
        20,
        TRUE
    ),
    (
        (SELECT id FROM subjects WHERE slug = 'dsa'),
        'valid-parentheses',
        'Valid Parentheses',
        'MEDIUM',
        'Given a string s containing only the characters ''('', '')'', ''{'', ''}'', ''['' and '']'', determine if the input string has valid, properly nested and closed brackets.',
        '1 <= s.length <= 10^4.',
        'A single line containing string s.',
        'Print true if valid, otherwise false.',
        '({[]})',
        'true',
        20,
        TRUE
    ),
    (
        (SELECT id FROM subjects WHERE slug = 'dsa'),
        'binary-search',
        'Binary Search',
        'MEDIUM',
        'Given a sorted array of n integers (in non-decreasing order) and a target value, find the first (leftmost) 0-based index of target using binary search, or print -1 if target is not present.',
        '1 <= n <= 10^5; Array is sorted; -10^9 <= nums[i], target <= 10^9.',
        'Line 1: integer n and integer target. Line 2: n space-separated sorted integers.',
        'A single integer: leftmost 0-based index or -1.',
        '6 4\n1 2 4 4 7 9',
        '2',
        20,
        TRUE
    ),

-- ==========================================
-- JAVA PROBLEMS (5)
-- ==========================================
    (
        (SELECT id FROM subjects WHERE slug = 'java'),
        'hello-java',
        'Hello Java',
        'EASY',
        'Read a student''s name from standard input and print a personalized greeting in the exact format: Hello, <name>! Welcome to Java.',
        '1 <= name.length <= 100; name contains non-whitespace characters.',
        'A single line containing the student name.',
        'Hello, <name>! Welcome to Java.',
        'Aryan',
        'Hello, Aryan! Welcome to Java.',
        10,
        TRUE
    ),
    (
        (SELECT id FROM subjects WHERE slug = 'java'),
        'reverse-a-string',
        'Reverse a String',
        'EASY',
        'Given a single-line string s, reverse its characters using Java string handling and print the reversed string.',
        '1 <= s.length <= 10^4.',
        'A single line containing string s.',
        'The reversed string.',
        'CodeArena',
        'anerAedoC',
        10,
        TRUE
    ),
    (
        (SELECT id FROM subjects WHERE slug = 'java'),
        'palindrome-check',
        'Palindrome Check',
        'MEDIUM',
        'Given a string s, check whether it reads the same forward and backward when ignoring case and non-alphanumeric characters.',
        '1 <= s.length <= 10^4.',
        'A single line containing string s.',
        'Print YES if s is a palindrome, otherwise NO.',
        'A man, a plan, a canal: Panama',
        'YES',
        20,
        TRUE
    ),
    (
        (SELECT id FROM subjects WHERE slug = 'java'),
        'find-duplicate-elements',
        'Find Duplicate Elements',
        'MEDIUM',
        'Given an array of n integers, identify all elements that appear more than once and print them in ascending order, or print NONE if all elements are unique.',
        '1 <= n <= 10^4; -10^6 <= arr[i] <= 10^6.',
        'Line 1: integer n. Line 2: n space-separated integers.',
        'Space-separated unique duplicate values in ascending order, or NONE.',
        '7\n4 2 7 2 4 9 4',
        '2 4',
        20,
        TRUE
    ),
    (
        (SELECT id FROM subjects WHERE slug = 'java'),
        'student-marks-calculator',
        'Student Marks Calculator',
        'MEDIUM',
        'Given n subject marks (integers from 0 to 100) for a student, compute the average rounded to 2 decimal places and assign a grade: A (>=90), B (>=75), C (>=60), D (>=40), or F (<40).',
        '1 <= n <= 20; 0 <= mark <= 100.',
        'Line 1: integer n. Line 2: n space-separated integer marks.',
        'Average formatted to 2 decimal places followed by a space and the grade letter.',
        '5\n85 90 78 92 80',
        '85.00 B',
        20,
        TRUE
    );

-- ==========================================
-- TEST CASES (30 total: 1 sample + 2 hidden per problem)
-- ==========================================
INSERT INTO test_cases (problem_id, input_data, expected_output, is_sample, order_index)
VALUES
    -- 1. Two Sum
    ((SELECT id FROM problems WHERE slug = 'two-sum'), '4 9\n2 7 11 15', '0 1', TRUE, 1),
    ((SELECT id FROM problems WHERE slug = 'two-sum'), '3 6\n3 2 4', '1 2', FALSE, 2),
    ((SELECT id FROM problems WHERE slug = 'two-sum'), '2 -5\n-10 5', '0 1', FALSE, 3),

    -- 2. Reverse an Array
    ((SELECT id FROM problems WHERE slug = 'reverse-an-array'), '5\n1 2 3 4 5', '5 4 3 2 1', TRUE, 1),
    ((SELECT id FROM problems WHERE slug = 'reverse-an-array'), '1\n42', '42', FALSE, 2),
    ((SELECT id FROM problems WHERE slug = 'reverse-an-array'), '4\n-3 0 7 -1', '-1 7 0 -3', FALSE, 3),

    -- 3. Maximum Subarray Sum
    ((SELECT id FROM problems WHERE slug = 'maximum-subarray-sum'), '9\n-2 1 -3 4 -1 2 1 -5 4', '6', TRUE, 1),
    ((SELECT id FROM problems WHERE slug = 'maximum-subarray-sum'), '1\n-7', '-7', FALSE, 2),
    ((SELECT id FROM problems WHERE slug = 'maximum-subarray-sum'), '4\n-5 -2 -9 -1', '-1', FALSE, 3),

    -- 4. Valid Parentheses
    ((SELECT id FROM problems WHERE slug = 'valid-parentheses'), '({[]})', 'true', TRUE, 1),
    ((SELECT id FROM problems WHERE slug = 'valid-parentheses'), '([)]', 'false', FALSE, 2),
    ((SELECT id FROM problems WHERE slug = 'valid-parentheses'), '(((', 'false', FALSE, 3),

    -- 5. Binary Search
    ((SELECT id FROM problems WHERE slug = 'binary-search'), '6 4\n1 2 4 4 7 9', '2', TRUE, 1),
    ((SELECT id FROM problems WHERE slug = 'binary-search'), '5 10\n1 3 5 7 9', '-1', FALSE, 2),
    ((SELECT id FROM problems WHERE slug = 'binary-search'), '1 5\n5', '0', FALSE, 3),

    -- 6. Hello Java
    ((SELECT id FROM problems WHERE slug = 'hello-java'), 'Aryan', 'Hello, Aryan! Welcome to Java.', TRUE, 1),
    ((SELECT id FROM problems WHERE slug = 'hello-java'), 'CodeArena', 'Hello, CodeArena! Welcome to Java.', FALSE, 2),
    ((SELECT id FROM problems WHERE slug = 'hello-java'), 'A', 'Hello, A! Welcome to Java.', FALSE, 3),

    -- 7. Reverse a String
    ((SELECT id FROM problems WHERE slug = 'reverse-a-string'), 'CodeArena', 'anerAedoC', TRUE, 1),
    ((SELECT id FROM problems WHERE slug = 'reverse-a-string'), 'x', 'x', FALSE, 2),
    ((SELECT id FROM problems WHERE slug = 'reverse-a-string'), 'Java 21', '12 avaJ', FALSE, 3),

    -- 8. Palindrome Check
    ((SELECT id FROM problems WHERE slug = 'palindrome-check'), 'A man, a plan, a canal: Panama', 'YES', TRUE, 1),
    ((SELECT id FROM problems WHERE slug = 'palindrome-check'), 'race a car', 'NO', FALSE, 2),
    ((SELECT id FROM problems WHERE slug = 'palindrome-check'), '12321', 'YES', FALSE, 3),

    -- 9. Find Duplicate Elements
    ((SELECT id FROM problems WHERE slug = 'find-duplicate-elements'), '7\n4 2 7 2 4 9 4', '2 4', TRUE, 1),
    ((SELECT id FROM problems WHERE slug = 'find-duplicate-elements'), '4\n1 2 3 4', 'NONE', FALSE, 2),
    ((SELECT id FROM problems WHERE slug = 'find-duplicate-elements'), '5\n-1 -1 0 0 0', '-1 0', FALSE, 3),

    -- 10. Student Marks Calculator
    ((SELECT id FROM problems WHERE slug = 'student-marks-calculator'), '5\n85 90 78 92 80', '85.00 B', TRUE, 1),
    ((SELECT id FROM problems WHERE slug = 'student-marks-calculator'), '3\n100 95 95', '96.67 A', FALSE, 2),
    ((SELECT id FROM problems WHERE slug = 'student-marks-calculator'), '2\n30 40', '35.00 F', FALSE, 3);
