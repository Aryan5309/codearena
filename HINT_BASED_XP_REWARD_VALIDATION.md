# Hint-Based XP Reward Validation

**Date:** 2026-12-29  
**Policy Constant:** `HintXpRewardPolicy.POLICY_VERSION = "HINT_XP_V1"`  
**Authoritative Location:** `backend/src/main/java/com/codearena/service/HintXpRewardPolicy.java` (server-side only).

## 1. Reward Tiers & Rounding Rule

**Integer Rounding Rule:** Exact floor division using integer arithmetic:

```java
int awardedXp = (int) (((long) originalXp * percent) / 100L);
```

This matches `RoundingMode.FLOOR` with zero floating-point rounding drift.

| Hints Revealed | Multiplier | Percent | Example: 20 XP | Example: 10 XP | Example: 15 XP | Example: 30 XP |
|---:|---:|---:|---:|---:|---:|---:|
| 0 | `1.00` | 100% | **20 XP** | **10 XP** | **15 XP** | **30 XP** |
| 1 | `0.90` | 90% | **18 XP** | **9 XP** | **13 XP** | **27 XP** |
| 2 | `0.75` | 75% | **15 XP** | **7 XP** (⌊7.5⌋) | **11 XP** (⌊11.25⌋) | **22 XP** (⌊22.5⌋) |
| 3 | `0.50` | 50% | **10 XP** | **5 XP** | **7 XP** (⌊7.5⌋) | **15 XP** |

## 2. Backend Atomicity & Consistency Guarantees

Inside `SubmissionPersistenceService.recordEvaluatedSubmission(...)`:
1. Acquires pessimistic lock on `users` row (`findActiveByIdForUpdate`).
2. Checks `user_problem_solves` for prior solve (`existsByUserIdAndProblemId`).
3. Reads persisted `revealed_count` exclusively from `user_problem_hint_usage` (never from the frontend!).
4. Computes `RewardCalculation` via `HintXpRewardPolicy.calculate(problem.getXpReward(), hintsUsed)`.
5. Atomically persists:
   - `submissions.xp_awarded` = actual awarded XP (`0` if already solved or failed verdict).
   - `user_problem_solves` with `xp_awarded`, `original_xp`, `hints_used`, `xp_multiplier`, `reward_policy_version`.
   - `user_problem_hint_usage.solved_submission_id` and `solve_xp_awarded` (when a hint usage row exists).
   - `xp_transactions` immutable ledger row with `xp_amount`, `original_xp`, `hints_used`, `xp_multiplier`, `reward_policy_version`, and reason string (e.g., `"First accepted solve with 2 hints (75% of 20 XP): ..."`).
   - `users.total_xp` incremented atomically by `xpAwarded`.
6. Leaderboard (`LeaderboardService`), Student Profile (`ProfileStatsService`), and Admin Student Profile (`AdminStudentProfileService`) all continue reading the single canonical `users.total_xp` balance and `xp_transactions` / `user_problem_solves` ledger — no duplicate source of truth was created.

## 3. Executed Validation Tests

- `HintXpRewardPolicyTest` — **4/4 passed** (20 XP tiers, 10/15/30 XP floor rounding, clamping, zero/negative XP, ledger reason formatting).
- `HintSystemAndXpRewardIntegrationTest` — H2 MySQL-mode SQL integration verifying all four tiers on both 20 XP and 10 XP problems, duplicate submission zero-XP guard, no post-solve XP deduction, `xp_transactions` ledger fields, and `users.total_xp` exact reconciliation. *(See final report for latest re-run result.)*
- `SubmissionPersistenceSqlIntegrationTest` — **3/3 passed**.
- `LeaderboardServiceTest` — **4/4 passed**.
- `ProfileStatsServiceTest` — **5/5 passed**.
- `AdminStudentProfileIntegrationTest` — **2/2 passed**.
- `frontend/src/utils/hintSystem.test.js` — **2/2 passed** (celebration payload + admin hint form validation).
