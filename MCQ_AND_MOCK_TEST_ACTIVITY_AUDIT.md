# MCQ & Mock Test Activity Audit

**Date:** 2026-12-29

---

## 1. Existing Data Model Audit

Inspected `McqAttempt`, `McqAttemptAnswer`, `McqQuestion`, `UserMcqSolve`, `McqService`, and migrations `V11__topics_and_mcq_foundation.sql` (plus repository-wide searches for mock tests):

- **Individual MCQ Practice (`McqService.submitSingleAnswer`):** Creates a row in `mcq_attempts` with `total_questions = 1` and sets `started_at = submitted_at = now`. Also inserts `mcq_attempt_answers` and (on first correct solve) `user_mcq_solves`.
- **Multi-Question MCQ Quizzes (`McqService.createAttempt` / `submitAttempt`):** Creates an `mcq_attempts` row with `submitted_at = NULL` while in progress, and populates `submitted_at`, `correct_count`, `incorrect_count`, `score_percent`, and `xp_awarded` on submission.
- **Dedicated Mock Tests:** **Do not exist anywhere in CodeArena** (zero backend entities, tables, migrations, controllers, services, or frontend views found).

---

## 2. Subtle Scoring Bug Avoided in Reporting (`unansweredCount`)

During the audit of `McqService.submitAttempt`, we found that the persisted `mcq_attempts.incorrect_count` column includes **both** answered-incorrect questions **and** unanswered questions (`selected_option IS NULL`).

To report accurate quiz breakdowns without changing existing student scoring logic or mutating historical rows:

- `McqAttemptAnswerRepository.countUnansweredByAttemptIds(attemptIds)` performs a single grouped query counting rows where `selectedOption IS NULL`.
- `AdminStudentProfileService` reports:
  - `correctCount` = persisted `correct_count` (for completed attempts; `0` while in progress).
  - `unansweredCount` = exact count of `selectedOption IS NULL` rows.
  - `answeredIncorrectCount` = `max(0, totalQuestions - correctCount - unansweredCount)` (for completed attempts).
  - `marksObtained` / `maxMarks` = `correctCount / totalQuestions`.
  - `durationSeconds` = `max(0, Duration.between(startedAt, submittedAt).getSeconds())` for completed attempts (`null` while in progress).

Verified in `AdminStudentProfileIntegrationTest` with a 2-question quiz (1 correct, 1 unanswered):
- `totalQuestions == 2`, `correctCount == 1`, `unansweredCount == 1`, `answeredIncorrectCount == 0`.

---

## 3. Classification: Practice vs. Quiz vs. Mock Tests

| Category | Backend Representation | Filter Support |
|---|---|---|
| Individual MCQ Practice | `mode = "PRACTICE"` (`totalQuestions = 1 AND submittedAt IS NOT NULL AND submittedAt = startedAt`) | `GET /mcq-history?mode=PRACTICE` |
| MCQ Quizzes (Completed & In-Progress) | `mode = "QUIZ"` (all other `mcq_attempts` rows) | `GET /mcq-history?mode=QUIZ&status=COMPLETED\|IN_PROGRESS` |
| Dedicated Mock Tests | `GET /mock-tests` returns `{ available: false, message: "...", items: [] }` | Clearly labeled `N/A` in Overview and MCQ tab |

Overview stats clearly distinguish:
- `totalMcqPracticeAttempts` (single-question practice submissions)
- `totalMcqQuizAttempts` (started quiz attempts)
- `completedMcqQuizzes` (submitted quiz attempts)
- `mcqSolvedQuestions` (unique `user_mcq_solves` rows)
- `mcqAttemptedAnswers` (submitted answer rows)
- `averageMcqQuizScorePercent` (average `score_percent` across completed quizzes only)
- `mcqAccuracyPercent` (shared `ProfileStatsService` formula)

---

## 4. Question-Level Inspection & Answer-Key Redaction

`GET /api/admin/users/{userId}/mcq-attempts/{attemptId}` enforces two strict guarantees:

1. **Ownership Scoping:** Uses `mcqAttemptRepository.findOwnedById(attemptId, userId)` so inspecting `attemptId` belonging to a different user returns `404 ResourceNotFoundException`.
2. **Active-Attempt Redaction:** When `attempt.submittedAt == null` (`status = "IN_PROGRESS"`):
   - `answerKeysRedacted = true`
   - `correctOption = null`
   - `explanation = null`
   - `correct = null`
   - Verified in `AdminStudentProfileIntegrationTest` for an unsubmitted quiz.

All endpoints are read-only; opening or inspecting an attempt never creates or mutates any attempt or answer record.

---

## 5. Remaining Limitations

- Pre-V17 `user_mcq_solves` rows do not store a foreign key to `mcq_attempts`, so historical MCQ XP entries cannot always be classified as `PRACTICE` vs. `QUIZ` and are transparently labeled `MCQ_SOLVE_HISTORICAL`. Going forward, V17 ledger rows record the exact activity type.
- Dedicated timed mock tests (with section blueprints, negative marking, or dedicated result tables) do not exist yet and are honestly displayed as unavailable rather than conflated with ordinary multi-question quizzes.
