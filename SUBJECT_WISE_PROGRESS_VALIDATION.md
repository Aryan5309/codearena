# Subject-Wise Progress Validation Report

**Date:** 2026-12-29

---

## 1. Data Source & Catalogue Fidelity

`GET /api/admin/users/{userId}/subject-progress` queries the actual active CodeArena subject catalogue via `subjectRepository.findByActiveTrueOrderByDisplayOrderAscNameAsc()` — no hardcoded subject lists or synthetic subjects are used.

In the Overview tab, `subjectProgress` and `difficultyBreakdown` come directly from `ProfileStatsService.computeStatsForUser(User)`, guaranteeing **100% parity** with the student's own Profile page.

---

## 2. Grouped Queries (Avoiding N+1)

`AdminStudentProfileService.getSubjectProgress(Long userId)` uses grouped aggregate queries keyed by `subject_id` rather than loading full entity lists:

| Metric | Repository Query |
|---|---|
| `totalProblemsAvailable` | `ProblemRepository.countPublishedByActiveSubject()` |
| `uniqueProblemsSolved` | `UserProblemSolveRepository.countSolvedBySubjectForUser(userId)` |
| `codingXp` | `UserProblemSolveRepository.sumXpBySubjectForUser(userId)` |
| `totalSubmissions`, `acceptedSubmissions`, coding `lastActivityAt` | `SubmissionRepository.countSubmissionStatsBySubjectForUser(userId)` |
| `mcqCompletedQuizzes`, MCQ `lastActivityAt` | `McqAttemptRepository.countAttemptStatsBySubjectForUser(userId)` |
| `mcqAttemptedAnswers` | `McqAttemptAnswerRepository.countSubmittedAnswersBySubjectForUser(userId)` |
| `mcqSolvedQuestions`, `mcqXp` | `UserMcqSolveRepository.countAndSumXpBySubjectForUser(userId)` |
| `sqlSubmissions`, SQL `lastActivityAt` | `SqlSubmissionRepository.countStatsBySubjectForUser(userId)` |
| `sqlSolvedCount`, `sqlXp` | `UserSqlSolveRepository.countAndSumXpBySubjectForUser(userId)` |

Total queries for the full subject table = **9 constant grouped queries + 1 active-subjects query**, independent of how many subjects or submissions a student has.

---

## 3. Accuracy & Anti-Misleading Percentage Rules

- **Unique Solved vs. Total Submissions:** `uniqueProblemsSolved` counts rows in `user_problem_solves` (at most 1 per `(user, problem)`), whereas `acceptedSubmissions` and `totalSubmissions` count rows in `submissions`. Repeat accepted submissions never inflate `uniqueProblemsSolved` or `codingXp`.
- **Zero-Problem Subjects:** When `totalProblemsAvailable == 0`, `codingProgressPercent` is returned as `null` (rendered as `N/A` in the Subject Progress table and `"No coding problems"` in the Overview snapshot) — never a misleading `0%` or `100%`.
- **XP Total Per Subject:** `totalXpFromSubject = codingXp + mcqXp + sqlXp`, with each component displayed separately (`C: M: S:`) beneath the total.
- **Last Activity Timestamp:** Computed as the maximum timestamp across coding submissions, MCQ attempts, and SQL submissions for that subject (`--` when no activity exists).
- **Subjects Practiced Count (Overview):** Counts subjects where `totalSubmissions > 0 || mcqAttemptedAnswers > 0 || sqlSubmissions > 0`.

---

## 4. Verified Test Assertions

In `AdminStudentProfileIntegrationTest.fullLifecycleParityXpLedgerMcqRedactionSubjectProgressTimelineAndPagination`:

- **Java:** 3 submissions (1 WA, 1 first AC, 1 repeat AC) → `uniqueProblemsSolved = 1`, `totalSubmissions = 3`, `acceptedSubmissions = 2`, `codingXp = probXp`, `lastActivityAt != null`.
- **Database Management Systems (`dbms`):** 1 single practice solve (+5 XP), 1 completed 2-question quiz with 1 correct (+5 XP) and 1 unanswered, 1 active in-progress quiz, 1 SQL accepted solve (+15 XP) → `mcqSolvedQuestions = 2`, `mcqCompletedQuizzes = 1`, `sqlSolvedCount = 1`, `totalXpFromSubject = 25`.
- **Overview `subjectsPracticedCount`:** `2`.
- **Empty student:** `subjectsPracticedCount = 0`, all counters `0`.
- **Student/Admin parity:** `totalXp`, `solvedCount`, `totalSubmissions`, `acceptedSubmissions`, `codingXp`, `mcqXp`, `sqlXp`, `sqlSolvedCount`, `sqlSubmissionCount` matched `ProfileStatsService.getMyStats` identically.
