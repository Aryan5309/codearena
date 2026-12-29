# Admin Student Profile & Activity Analytics — Implementation Report

**Date:** 2026-12-29  
**Scope:** Local implementation and verification only (no production DB changes, migrations, backfills, commits, pushes, or deployments).

---

## 1. Objective & Design

Upgrade **Admin Panel → Users → Inspect** from a basic 4-metric inline drawer to a dedicated, strictly read-only inspection page at `/admin/users/:userId` that provides:

- Full parity with the student-facing Profile page via shared backend read-only aggregation (`ProfileStatsService.computeStatsForUser`).
- Detailed XP ledger history with verifiable pre-V17 historical solves and honest unattributed-delta reconciliation.
- Paginated coding submission history distinguishing unique first accepted solves from repeat accepts and failures.
- Separated MCQ practice vs. multi-question quiz history with exact unanswered counts and question-level inspection (strictly redacting answer keys/explanations for in-progress attempts).
- Honest availability status for dedicated mock tests (not yet implemented in CodeArena).
- Subject-wise progress across the actual active subject catalogue with coding, MCQ, SQL, XP, and last activity timestamps.
- Filterable chronological activity timeline spanning canonical source tables without introducing a duplicate event log.

---

## 2. Data-Source Mapping (Audit Findings)

| Student Profile / Admin Section | Source Table / Service | Pre-Existing? | Notes |
|---|---|---|---|
| Basic info (`fullName`, `username`, `email`, `role`, `is_active`, `created_at`) | `users` | Yes | Only `ACTIVE` and `DEACTIVATED` exist (no `RESTRICTED` status). Secrets never returned. |
| Exact `last_login` | None | **No** | No `last_login` column on `users`. Proxy `lastSessionAt` reads `MAX(COALESCE(last_used_at, created_at))` from `refresh_tokens`; `lastLoginExactTracked: false`. |
| Last learning activity | `submissions`, `mcq_attempts`, `sql_submissions`, `xp_transactions` | Partial | Computed as max timestamp across recorded activity tables. |
| Total XP & Rank | `users.total_xp`, `ProfileStatsService.computeStatsForUser` | Yes | Rank returned only for active `STUDENT` accounts. |
| Coding solves vs. submissions | `user_problem_solves`, `submissions` | Yes | `submissions` does **not** record `passed_test_cases`/`total_test_cases`; exposed as `null` with `testCaseCountsRecorded: false`. |
| XP ledger history | `xp_transactions` (new V17) + solve tables | **No (added)** | Historical solves live in `user_problem_solves`, `user_mcq_solves`, `user_sql_solves`. Unattributed delta reported honestly without altering balances. |
| MCQ practice vs. quizzes | `mcq_attempts`, `mcq_attempt_answers`, `user_mcq_solves` | Yes | Single-question practice identified by `totalQuestions = 1 AND submittedAt IS NOT NULL AND submittedAt = startedAt`. Unanswered counted from `selectedOption IS NULL`. |
| Dedicated mock tests | None | **No** | Zero tables/endpoints/UI exist. `/mock-tests` returns `{ available: false, items: [] }`. |
| SQL progress | `sql_submissions`, `user_sql_solves` | Yes | Included in overview, subject progress, XP ledger, and activity timeline. |
| 12-week heatmap & milestones | `submissions` (latest 50) + `profileUtils.js` | Yes | Reuses exact student Profile logic (`buildActivityHeatmap`, `computeCurrentStreakDays`, `computeEarnedMilestones`, `computeLevelInfo`). |

---

## 3. Architecture & API Endpoints

All endpoints live in `AdminStudentProfileController` (`@RequestMapping("/api/admin/users/{userId}")`, `@PreAuthorize("hasRole('ADMIN')")`) and are **strictly read-only** (`GET` only, `@Transactional(readOnly = true)`):

| Method & Path | Purpose | Key Parameters |
|---|---|---|
| `GET /api/admin/users/{userId}/profile` | Overview summary, student parity stats, XP reconciliation totals, difficulty breakdown, subject snapshot, top-50 heatmap submissions | `userId` (positive `Long`) |
| `GET /api/admin/users/{userId}/xp-history` | Paginated XP ledger (`LIVE_LEDGER`) + uncovered verifiable solves (`VERIFIED_HISTORICAL_SOURCE`), totals by activity type and subject | `page`, `size` (1–50), `activityType`, `subjectSlug`, `from`, `to` |
| `GET /api/admin/users/{userId}/coding-activity` | Paginated coding submission history with `firstAcceptedSolve` flag and problem link metadata | `page`, `size`, `verdict`, `subjectSlug`, `language`, `search`, `firstSolveOnly` |
| `GET /api/admin/users/{userId}/mcq-history` | Paginated MCQ attempts separated by `PRACTICE` vs `QUIZ`, exact `correct` / `answeredIncorrect` / `unanswered` counts | `page`, `size`, `mode`, `status`, `subjectSlug` |
| `GET /api/admin/users/{userId}/mcq-attempts/{attemptId}` | Ownership-scoped question-level detail; redacts `correctOption`, `explanation`, and `correct` when `submittedAt == null` | `userId`, `attemptId` |
| `GET /api/admin/users/{userId}/mock-tests` | Honest unavailable contract (`available: false`, empty `items`) | `page`, `size` |
| `GET /api/admin/users/{userId}/subject-progress` | Grouped metrics across all active subjects (coding, MCQ, SQL, XP split, last activity, `codingProgressPercent = null` when `totalProblemsAvailable == 0`) | `userId` |
| `GET /api/admin/users/{userId}/activity` | Chronological activity timeline merged across canonical tables (`users`, `submissions`, `mcq_attempts`, `sql_submissions`, `xp_transactions`) | `page`, `size`, `category`, `from`, `to` |

---

## 4. Files Created & Modified

### New Backend Files
- `backend/src/main/resources/db/migration/V17__xp_ledger_and_activity_events.sql`
- `backend/src/main/java/com/codearena/entity/XpTransaction.java`
- `backend/src/main/java/com/codearena/repository/XpTransactionRepository.java`
- `backend/src/main/java/com/codearena/service/XpLedgerService.java`
- `backend/src/main/java/com/codearena/dto/AdminStudentProfileDtos.java`
- `backend/src/main/java/com/codearena/service/AdminStudentProfileService.java`
- `backend/src/main/java/com/codearena/controller/AdminStudentProfileController.java`
- `backend/src/test/java/com/codearena/service/AdminStudentProfileIntegrationTest.java`
- `backend/src/test/java/com/codearena/security/AdminStudentProfileSecurityTest.java`

### Modified Backend Files (Request 2)
- `backend/src/main/java/com/codearena/service/ProfileStatsService.java` — extracted shared `computeStatsForUser(User)`.
- `backend/src/main/java/com/codearena/service/SubmissionPersistenceService.java` — `saveAndFlush(solve)` + optional `@Autowired(required = false)` `XpLedgerService` call before `incrementTotalXp`.
- `backend/src/main/java/com/codearena/service/McqService.java` — wired `XpLedgerService` into `submitSingleAnswer` and `submitAttempt` (+ `snippet()` helper).
- `backend/src/main/java/com/codearena/service/sql/SqlSubmissionPersistenceService.java` — wired `XpLedgerService` into `recordEvaluatedSubmission`.
- Read-only grouped/paginated repository queries added in: `RefreshTokenRepository.java`, `SubmissionRepository.java`, `UserProblemSolveRepository.java`, `McqAttemptRepository.java`, `McqAttemptAnswerRepository.java`, `UserMcqSolveRepository.java`, `SqlSubmissionRepository.java`, `UserSqlSolveRepository.java`.
- Unit test mock alignment (no behavior weakened): `SubmissionServiceTest.java` and `SubmissionSecurityAndConcurrencyTest.java` updated from `save` to `saveAndFlush`.

### Frontend Files (Request 2)
- New: `frontend/src/components/admin/AdminStudentProfilePage.jsx` — 6-tab dark-theme admin profile view (`Overview`, `XP History`, `Coding Activity`, `MCQ & Mock Tests`, `Subject Progress`, `Activity Timeline`) with loading skeletons, error retry banners, empty states, pagination, and question-level MCQ inspection panel.
- Modified: `frontend/src/services/adminService.js` — added 8 read-only `fetchAdminStudent*` API helpers (existing `fetchAdminUserDetail` preserved).
- Modified: `frontend/src/pages/AdminDashboardPage.jsx` — registered `<Route path="users/:userId" element={<AdminStudentProfilePage />} />`.
- Modified: `frontend/src/components/admin/UserManagement.jsx` — `handleViewUser(id)` now navigates to `/admin/users/${encodeURIComponent(id)}`; unused `fetchAdminUserDetail` import removed.

---

## 5. Student-Facing Profile Parity & Non-Regression

- Student-facing `ProfilePage.jsx` was **not** modified.
- `ProfileStatsService.getMyStats(String authenticatedEmail)` delegates directly to `computeStatsForUser(User)`, guaranteeing identical XP, solved counts, accuracy, difficulty breakdown, SQL metrics, and subject progress calculations between student Profile and Admin Inspect.
- Admin Inspect explicitly marks non-active or admin accounts as `leaderboardRank: null`, matching public leaderboard eligibility.
- Existing `GET /api/admin/users/{userId}` and `AdminUserController` endpoints remain intact.
