# Admin Student Profile & Activity Analytics — Final Report

**Date:** 2026-12-29  
**Status:** Complete and locally verified (no production changes, commits, pushes, or deployments).

---

## 1. Executive Summary

**Admin Panel → Users → Inspect** now routes to a dedicated, strictly read-only inspection view (`/admin/users/:userId`) powered by 8 backend admin endpoints, an additive immutable XP ledger (`V17`), and shared student/admin profile aggregation (`ProfileStatsService.computeStatsForUser`).

All **237 backend tests** (including 4 new security tests and 2 comprehensive integration tests covering all requirements), **106 frontend unit tests**, **`oxlint`** (**0 errors**, 13 warnings), and the **production Vite build** passed cleanly.

---

## 2. What Already Existed vs. What Was Missing

| Capability | Already Existed | Missing (Before This Work) |
|---|---|---|
| Core user fields, role, `is_active`, `created_at` | Yes (`users`) | No `RESTRICTED` status (only `ACTIVE` / `DEACTIVATED`) |
| Exact `last_login` timestamp | No | No column on `users`; now surfaces `lastSessionAt` from `refresh_tokens` honestly labeled (`lastLoginExactTracked: false`) |
| Coding submissions & unique first solves | Yes (`submissions`, `user_problem_solves`) | `passed_test_cases` / `total_test_cases` are not stored on `submissions` (reported honestly as `Not recorded`) |
| XP balance & solve-table history | Partial (`users.total_xp` + 3 solve tables) | No immutable `xp_transactions` ledger table (added in `V17`) |
| MCQ practice & quiz attempts | Yes (`mcq_attempts`, `mcq_attempt_answers`, `user_mcq_solves`) | Exact `unansweredCount` vs. `answeredIncorrectCount` separation (now computed accurately) |
| Dedicated mock tests | No | Zero mock-test schema/APIs/UI exist (honestly returned as `available: false`) |
| Student Profile metrics parity | Student-only `ProfileStatsService.getMyStats` | Shared `computeStatsForUser(User)` extracted for Admin Inspect |
| Full Admin Inspect UI | Basic 4-card inline drawer | Dedicated 6-tab page (`AdminStudentProfilePage.jsx`) |

---

## 3. What Was Implemented

1. **Database (`V17__xp_ledger_and_activity_events.sql`):** Additive `xp_transactions` table with `UNIQUE (user_id, source_type, source_ref_id)` idempotency constraint, check constraints, and 3 composite indexes. Zero changes to existing tables or balances.
2. **XP Ledger (`XpTransaction`, `XpTransactionRepository`, `XpLedgerService`):** Wired with `Propagation.MANDATORY` into all 3 real XP award paths (`SubmissionPersistenceService`, `McqService.submitSingleAnswer` / `submitAttempt`, `SqlSubmissionPersistenceService`).
3. **Shared Stats Service (`ProfileStatsService.computeStatsForUser`):** Reused unchanged by student `getMyStats` and Admin Inspect `getOverview`.
4. **8 Read-Only Admin APIs (`AdminStudentProfileController` + `AdminStudentProfileService`):**
   - `GET /api/admin/users/{userId}/profile`
   - `GET /api/admin/users/{userId}/xp-history`
   - `GET /api/admin/users/{userId}/coding-activity`
   - `GET /api/admin/users/{userId}/mcq-history`
   - `GET /api/admin/users/{userId}/mcq-attempts/{attemptId}`
   - `GET /api/admin/users/{userId}/mock-tests`
   - `GET /api/admin/users/{userId}/subject-progress`
   - `GET /api/admin/users/{userId}/activity`
5. **Frontend (`AdminStudentProfilePage.jsx`):** 6 responsive dark-theme tabs (`Overview`, `XP History`, `Coding Activity`, `MCQ & Mock Tests` with question-level inspection panel, `Subject Progress`, `Activity Timeline`), wired at `/admin/users/:userId` in `AdminDashboardPage.jsx` and navigated to from `UserManagement.jsx`.

---

## 4. Historical Recoverability vs. Going Forward

- **Recoverable now (read-only, labeled `VERIFIED_HISTORICAL_SOURCE`):** First accepted coding solves (`user_problem_solves`), first correct MCQ solves (`user_mcq_solves` labeled `MCQ_SOLVE_HISTORICAL`), and first accepted SQL solves (`user_sql_solves`).
- **Cannot be fabricated:** Legacy balance deltas with no backing solve row are surfaced honestly as `unattributedXpDelta`. Pre-V17 MCQ solves lack practice-vs-quiz metadata. Exact historical `last_login` events and coding test-case counts were never stored.
- **Tracked going forward (post-V17):** Every new XP award writes an immutable `LIVE_LEDGER` transaction row atomically with `users.total_xp`, including exact `MCQ_PRACTICE_SOLVE` vs. `MCQ_QUIZ_SOLVE` distinction.

---

## 5. Verification Summary

- **Backend:** `.\mvnw.cmd test` — **237/237 passed** (`0` failures, `0` errors, `0` skipped; `01:10 min`).
- **Frontend Unit Tests:** `npm.cmd run test:unit` — **106/106 passed**.
- **Frontend Lint:** `npm.cmd run lint` — **0 errors, 13 warnings** (7 pre-existing, 6 `set-state-in-effect` warnings in `AdminStudentProfilePage.jsx`).
- **Frontend Build:** `npm.cmd run build` (with temporary `VITE_API_BASE_URL=https://example.invalid`) — **Passed** (`1.44 s`).
- **Execution Flags:** Confirmed `JUDGE0_ENABLED`, `EXECUTION_QUEUE_WORKER_ENABLED`, and `SQL_RUNNER_ENABLED` remain `false` by default.

---

## 6. Remaining Limitations

1. **Dedicated Mock Tests** do not exist in CodeArena yet; `/mock-tests` returns `available: false`.
2. **Exact `last_login`** is not stored; only `refresh_tokens` session activity (`lastSessionAt`) is shown.
3. **Coding test-case counts** (`passed / total`) are not persisted on `submissions`; UI displays `Not recorded`.
4. **In-memory merge windows:** `getXpHistory` caps live ledger fetch at `XP_FULL_FETCH_CAP = 2000`, and `getActivityTimeline` caps each source category at `TIMELINE_WINDOW_CAP = 500` (flagged via `windowTruncated`). Heavy users will eventually benefit from SQL `UNION ALL` cursor pagination.
5. **Reversal overview calculation:** `getOverview` uses `Math.max(0, accountedTotalXp - liveLedgerXp)` for `verifiedHistoricalXp`; if negative `REVERSAL` rows are added in the future, switch that overview count to a direct uncovered-solves SQL query.
6. **Frontend lint warnings:** `AdminStudentProfilePage.jsx` emits 6 non-blocking `react(set-state-in-effect)` warnings following the pattern used in `TopicManagement.jsx` and `McqManagement.jsx`.
7. **Not yet run in production or browser screenshot QA:** V17 migration has only been validated locally against H2 MySQL-mode, and no live browser visual walkthrough was performed in this session.
8. **Companion Reports:**
   - `ADMIN_STUDENT_PROFILE_IMPLEMENTATION.md`
   - `XP_LEDGER_AUDIT_AND_IMPLEMENTATION.md`
   - `MCQ_AND_MOCK_TEST_ACTIVITY_AUDIT.md`
   - `SUBJECT_WISE_PROGRESS_VALIDATION.md`
   - `ADMIN_PROFILE_SECURITY_REVIEW.md`
   - `ADMIN_PROFILE_TEST_RESULTS.md`
