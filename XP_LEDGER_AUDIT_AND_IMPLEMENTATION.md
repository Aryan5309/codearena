# XP Ledger Audit & Implementation Report

**Date:** 2026-12-29

---

## 1. Audit of Existing XP Award Sites

A repository-wide audit of every `setTotalXp` and `incrementTotalXp` call site in `backend/src/main/java` confirmed there are **exactly three** XP-awarding paths in CodeArena (plus `totalXp = 0` initialization in `AuthService` and `RegistrationOtpService`):

| # | Service & Method | Source Table | XP Balance Update Mechanism | Pre-V17 Ledger? |
|---|---|---|---|---|
| 1 | `SubmissionPersistenceService.recordEvaluatedSubmission` | `user_problem_solves` | `userRepository.incrementTotalXp(lockedUser.getId(), xpAwarded)` (`@Modifying(flushAutomatically=true, clearAutomatically=true)`) | None |
| 2 | `McqService.submitSingleAnswer` | `user_mcq_solves` | `lockedUser.setTotalXp(currentXp + xpAwarded)` + `saveAndFlush` | None |
| 3 | `McqService.submitAttempt` | `user_mcq_solves` | `lockedUser.setTotalXp(currentXp + totalXpAwarded)` + `saveAndFlush` | None |
| 4 | `SqlSubmissionPersistenceService.recordEvaluatedSubmission` | `user_sql_solves` | `lockedUser.setTotalXp(currentXp + xpAwarded)` + `saveAndFlush` | None |

No XP reward values or earning rules were modified. No `REVERSAL` or `MANUAL_ADJUSTMENT` mutations exist in the current codebase (the schema supports them cleanly for future use without changing existing behavior).

---

## 2. Database Migration: `V17__xp_ledger_and_activity_events.sql`

- **File:** `backend/src/main/resources/db/migration/V17__xp_ledger_and_activity_events.sql`
- **Target Compatibility:** TiDB Cloud Serverless / MySQL 8.0 and H2 MySQL-mode (`Flyway` validated all 17 migrations cleanly in tests).
- **Additive Only:** Creates `xp_transactions`; **zero** changes to `users`, `submissions`, `user_problem_solves`, `mcq_attempts`, `user_mcq_solves`, `sql_submissions`, or `user_sql_solves`. Does **not** backfill or alter `users.total_xp`.
- **Idempotency Constraint:** `CONSTRAINT uq_xp_tx_idempotent UNIQUE (user_id, source_type, source_ref_id)` enforces at most one ledger entry per solve/event at the database level.
- **Check Constraints:**
  - `activity_type` IN (`CODING_SOLVE`, `MCQ_PRACTICE_SOLVE`, `MCQ_QUIZ_SOLVE`, `SQL_SOLVE`, `MANUAL_ADJUSTMENT`, `REVERSAL`).
  - `source_type` IN (`PROBLEM_SOLVE`, `MCQ_SOLVE`, `SQL_SOLVE`, `ADMIN_ADJUSTMENT`).
  - `origin` IN (`LIVE_LEDGER`, `BACKFILL_VERIFIED`).
- **Indexes:**
  - `idx_xp_tx_user_created (user_id, created_at)`
  - `idx_xp_tx_user_subject (user_id, subject_id, created_at)`
  - `idx_xp_tx_user_activity (user_id, activity_type, created_at)`
- **Rollback Consideration:** Because `xp_transactions` is purely additive and never mutates core tables, rolling back V17 requires only dropping `xp_transactions` (no core XP balance data loss). No rollback has been run against any production database.

---

## 3. Atomic & Idempotent Ledger Recording (`XpLedgerService`)

- `XpLedgerService.recordSolveXp(...)` runs with `@Transactional(propagation = Propagation.MANDATORY)`, guaranteeing that the ledger insert and the `users.total_xp` update commit or roll back inside the **exact same database transaction**.
- Returns `false` and performs no write when `xpAmount <= 0`, `user/sourceRefId` is missing, or `existsByUserIdAndSourceTypeAndSourceRefId(userId, sourceType, sourceRefId)` is already `true`.
- **JPA Flush/Clear Safety:** In `SubmissionPersistenceService`, `userProblemSolveRepository.saveAndFlush(solve)` guarantees the unique `(user_id, problem_id)` constraint and `savedSolve.getId()` are resolved first, and `xpLedgerService.recordSolveXp(...)` is called **before** `userRepository.incrementTotalXp(...)` because `incrementTotalXp` clears the Hibernate persistence context.
- **Backward Constructor Compatibility:** Wired via `@Autowired(required = false)` setter on all three services so existing unit-test constructors remain binary-compatible.

---

## 4. Historical XP Honesty & Reconciliation Policy

Before V17, no `xp_transactions` table existed. Rather than fabricating past ledger entries or altering `users.total_xp`:

1. **Live Ledger (`LIVE_LEDGER`):** Every new XP award written after V17 appears directly from `xp_transactions` with exact activity type (`CODING_SOLVE`, `MCQ_PRACTICE_SOLVE`, `MCQ_QUIZ_SOLVE`, `SQL_SOLVE`), timestamp, subject, reason, and reference ID.
2. **Verified Historical Solves (`VERIFIED_HISTORICAL_SOURCE`):** Solves in `user_problem_solves`, `user_mcq_solves`, and `user_sql_solves` that do not yet have a matching `xp_transactions` row are surfaced read-only using their canonical `xp_awarded` and `solved_at` values. MCQ historical solves are labeled `MCQ_SOLVE_HISTORICAL` because pre-V17 solve rows did not record whether the solve originated from single practice or a multi-question quiz.
3. **Unattributed Delta:** `unattributedXpDelta = userBalanceXp - (liveLedgerXp + verifiedHistoricalXp)`. Whenever non-zero, both the Overview tab (amber integrity banner) and the XP History tab display the exact delta without modifying the student's balance.

---

## 5. What Can vs. Cannot Be Recovered

| Information | Recoverable for Pre-V17 Activity? | Tracked Going Forward (Post-V17)? |
|---|---|---|
| First accepted coding solve XP & timestamp | Yes (`user_problem_solves`) | Yes (`LIVE_LEDGER` + `user_problem_solves`) |
| First correct MCQ solve XP & timestamp | Yes (`user_mcq_solves`, without practice vs. quiz split) | Yes (`LIVE_LEDGER` distinguishes `MCQ_PRACTICE_SOLVE` vs `MCQ_QUIZ_SOLVE`) |
| First accepted SQL solve XP & timestamp | Yes (`user_sql_solves`) | Yes (`LIVE_LEDGER` + `user_sql_solves`) |
| Manual/legacy balance adjustments with no solve row | **No** — surfaced as `unattributedXpDelta` | Yes (schema supports `MANUAL_ADJUSTMENT` / `REVERSAL` via `ADMIN_ADJUSTMENT` source type) |

---

## 6. Known Limitations

- `AdminStudentProfileService.getXpHistory` fetches up to `XP_FULL_FETCH_CAP = 2000` live ledger rows and merges uncovered historical solves in memory before paginating and computing `xpByActivityType` / `xpBySubject`. Users exceeding 2,000 live ledger rows should later migrate to DB-level `UNION ALL` pagination and `GROUP BY` sums.
- `AdminStudentProfileService.getOverview` computes `verifiedHistoricalXp = Math.max(0, accountedTotalXp - liveLedgerXp)`, which is exact for positive solve awards; if negative `REVERSAL` ledger rows are introduced later, overview reconciliation should compute uncovered historical solves directly via `NOT EXISTS` SQL queries.
