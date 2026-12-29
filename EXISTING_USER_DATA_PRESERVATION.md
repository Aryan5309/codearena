# Existing User Data Preservation

**Date:** 2026-12-29

## 1. Zero Retroactive Changes Policy

This enhancement strictly preserves all existing users, balances, submissions, solved records, and XP transactions:

- **No retroactive XP deductions:** `users.total_xp` is never recalculated or reduced for existing users.
- **No modifications to historical `user_problem_solves`:** New columns (`original_xp`, `hints_used`, `xp_multiplier`, `reward_policy_version`) are nullable and left `NULL` on pre-V18 rows.
- **No modifications to historical `xp_transactions`:** New columns are nullable and left `NULL` on pre-V18 rows.
- **No modifications to historical `submissions`:** Existing submissions remain untouched.
- **No duplicate XP on re-solves:** If a student already solved a problem before this feature, subsequent accepted submissions still award `0` XP and preserve their original `user_problem_solves.xp_awarded`.
- **Safe post-solve hint viewing:** Already-solved students may reveal remaining hints to learn without losing XP or altering their historical solve/ledger records.
- **No destructive schema changes:** `V18__problem_hints_and_hint_xp_rewards.sql` is 100% additive; `V1`–`V17` were never modified.

## 2. Backward Compatibility in APIs & UI

- `AdminStudentProfileService.getXpHistory(...)` continues labeling pre-V17 solves as `VERIFIED_HISTORICAL_SOURCE` and only renders the hint multiplier sub-label when both `hintsUsed != null && originalXp != null`.
- `AcceptedCelebrationModal.jsx` only displays the hint breakdown line when `originalXp != null && hintsUsed != null`.
- All existing Java DTO constructors (`ProblemDetailResponse`, `AdminProblemDetailResponse`, `AdminProblemRequest`, `SubmissionResultResponse`, `SubmissionJobResponse`, `XpTransactionItemResponse`) retain backward-compatible overloads.

## 3. Environment & Production Safety

- Local workspace only — **zero production database connections or migrations executed**.
- No existing `.env`, `application.properties`, secrets, or execution-service flags were modified.
- Existing uncommitted diagnostics files in the working tree were left untouched.
