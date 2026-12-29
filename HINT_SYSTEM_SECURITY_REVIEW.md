# Hint System Security Review

**Date:** 2026-12-29

## 1. Threat Model & Mitigations

| Threat / Abuse Case | Control Implemented |
|---|---|
| Reading unrevealed hints via public API | `GET /api/problems/{slug}` returns `totalHintsCount` (integer only), never hint titles, IDs, or text. |
| Reading another user's hint usage | `ProblemHintController` resolves identity exclusively from verified JWT `Authentication.getName()`; accepts no `userId` parameter. |
| Bypassing progressive unlock (skipping Hint 1 → Hint 3) | `ProblemHintService.revealHint(...)` rejects `hintOrder > currentRevealedCount + 1` with `HintUnlockSequenceException` (HTTP `409 Conflict`). |
| Forging arbitrary hint count or XP from frontend | `SubmissionPersistenceService` ignores client input and reads `revealed_count` exclusively from `user_problem_hint_usage` inside the DB transaction; XP calculated solely by `HintXpRewardPolicy`. |
| Reducing hint count after viewing | `revealed_count` is strictly monotonic (`0 → 1 → 2 → 3`). No endpoint allows decrementing or deleting hint usage. |
| Inflating hint count via repeated clicks/requests | Re-revealing an already unlocked hint (`hintOrder <= revealedCount`) is idempotent and returns current state without modifying `revealed_count` or timestamps. |
| Concurrent reveal race condition | `revealHint` acquires a pessimistic write lock (`userRepository.findActiveByIdForUpdate`) matching `SubmissionPersistenceService`, preventing skipped states or duplicate JSON entries. |
| Duplicate XP farming via concurrent accepted submissions | Serialized by `findActiveByIdForUpdate` + `uq_user_problem_solve` + `uq_xp_tx_idempotent`. |
| Reference solution or hidden test case exposure | Reference solutions are never stored in `problem_hints` or `problem_metadata`. Hidden test cases remain strictly filtered out of student endpoints. |
| Unauthorized admin hint editing | All `/api/admin/**` endpoints remain guarded by `hasRole('ADMIN')`. |
| Invalid `hintOrder` tampering (e.g. `0`, `-1`, `4`) | Rejected with `400 Bad Request` and enforced by DB check constraint `chk_problem_hint_order CHECK (hint_order IN (1, 2, 3))`. |
| Negative or out-of-range hint counts at DB layer | Enforced by `chk_user_hint_revealed_count CHECK (revealed_count >= 0 AND revealed_count <= 3)` and JPA `@PrePersist`/`@PreUpdate` guard. |

## 2. Authentication Verification

- `GET /api/problems/{slug}/hints` and `POST /api/problems/{slug}/hints/{hintOrder}/reveal` fall through to `.anyRequest().authenticated()` in `SecurityConfig.java`, requiring a valid Bearer JWT.
- Unauthenticated guests viewing the workspace see only the integer count of available hints and the 4-tier XP table with a sign-in CTA — zero hint content is sent to unauthenticated browsers.

## 3. Existing Security Posture

- No secrets, tokens, CORS policies, CSRF headers, rate limits, or execution-service flags were altered.
- Error responses use `GlobalExceptionHandler` with safe, non-stacktrace JSON payloads.
