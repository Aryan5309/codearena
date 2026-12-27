# CodeArena — Stage 19.3C: Reference SQL Persistence Plan & Leaderboard Status

> **Status:** Planning note only — no new migration created; `V1`–`V13` untouched.

## 1. XP Correctness Audit Summary
Inspected `SqlSubmissionPersistenceService.java`, `UserSqlSolve.java`, `SqlSubmission.java`, `AdminSqlChallengeService.java`, and `ProfileStatsService.java`:
- **First-solve XP only:** `user_sql_solves` enforces `UNIQUE (user_id, challenge_id)` plus pessimistic `findActiveByIdForUpdate(userId)` lock inside `REQUIRES_NEW` + `DbConflictRetry` (no mid-tx persistence context clearing).
- **Zero XP on failure / duplicate / unavailable:** `@PrePersist`/`@PreUpdate` throws if `verdict != ACCEPTED && xpAwarded != 0`; `SqlChallengeService` throws `503` when runner is disabled; `AdminSqlChallengeService.validateChallenge` never writes to `sql_submissions` or `user_sql_solves`.
- **Category isolation:** `ProfileStatsService` computes `codingXp`, `mcqXp`, and `sqlXp` from three distinct solve tables (`user_problem_solves`, `user_mcq_solves`, `user_sql_solves`). No defect found; existing backend tests (`182/182`) already cover these invariants.

## 2. Leaderboard Integration Status
- `LeaderboardService` already ranks active `STUDENT` users by `users.total_xp` descending, which is the exact single balance incremented by `SqlSubmissionPersistenceService`.
- **Result:** SQL XP automatically counts toward total-XP leaderboard ranking with zero schema or service changes. Category-filtered leaderboard tabs (Coding / MCQ / SQL) are deferred to avoid unnecessary query/UI expansion.

## 3. Minimal Future Plan: Persist Admin Reference SQL & Validation State
Currently (Stage 19.3B), `referenceQuery` is passed on-demand to `POST /api/admin/sql/challenges/{id}/validate` and is not stored. To persist it later:

- **Additive Flyway Migration (future `V14__sql_challenge_reference_validation.sql`):**
  ```sql
  ALTER TABLE sql_challenges
      ADD COLUMN reference_query MEDIUMTEXT NULL,
      ADD COLUMN last_validation_status VARCHAR(30) NULL,
      ADD COLUMN last_validated_at TIMESTAMP NULL,
      ADD COLUMN last_validation_summary VARCHAR(500) NULL;
  ```
- **DTO & Security Rules:**
  - Add fields strictly to `AdminSqlChallengeRequest` and `AdminSqlChallengeDetailResponse` (optional/nullable for backward compatibility).
  - **Never** add any of these four fields to `SqlChallengeSummaryResponse`, `SqlChallengeDetailResponse`, or any student endpoint.
  - Update `AdminSqlChallengeService.validateChallenge` to persist `last_validation_status`, `last_validated_at`, and sanitized `last_validation_summary` inside a short write transaction **after** the runner returns (never holding a DB connection open during HTTP).
  - Keep `AdminAuditService` logging on every mutation and validation attempt.

## 4. Remaining Backend API Gaps (Deferred)
- **Global recent SQL submissions endpoint:** No `GET /api/sql/submissions/recent` exists yet across all challenges; per-challenge history is served via `GET /api/sql/challenges/{slug}/submissions` inside `SqlWorkspacePage`.
- **Per-difficulty SQL solved counts:** `SqlProgressResponse` returns totals (`sqlXp`, `sqlSolvedCount`, `sqlSubmissionCount`, `sqlAcceptedCount`, `sqlAccuracyPercent`), not Easy/Medium/Hard SQL counts.
