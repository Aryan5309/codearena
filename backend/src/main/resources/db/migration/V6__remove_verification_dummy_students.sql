-- CodeArena V6 Migration: Remove temporary verification accounts from leaderboard

DELETE FROM user_problem_solves
WHERE user_id IN (
    SELECT id FROM users
    WHERE username IN ('verify_1797066394', 'fe_int_1797066907')
);

DELETE FROM submissions
WHERE user_id IN (
    SELECT id FROM users
    WHERE username IN ('verify_1797066394', 'fe_int_1797066907')
);

DELETE FROM users
WHERE username IN ('verify_1797066394', 'fe_int_1797066907');
