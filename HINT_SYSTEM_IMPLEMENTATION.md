# Hint System Implementation

**Date:** 2026-12-29

## 1. Database Schema (`V18__problem_hints_and_hint_xp_rewards.sql`)

Additive, backward-compatible migration compatible with MySQL 8 / TiDB Cloud and H2 MySQL-mode:

- **`problem_hints`**: Ordered hints per problem (`hint_order IN (1, 2, 3)`, `hint_type IN ('CONCEPTUAL', 'APPROACH', 'IMPLEMENTATION')`, unique `(problem_id, hint_order)`). FK cascades on problem delete.
- **`user_problem_hint_usage`**: Persistent per-`(user_id, problem_id)` unlock tracker (`revealed_count` CHECK `0..3`, `revealed_hints_json`, `first_revealed_at`, `latest_revealed_at`, `solved_submission_id`, `solve_xp_awarded`). Unique `(user_id, problem_id)`.
- **`user_problem_solves` (additive nullable columns)**: `original_xp`, `hints_used`, `xp_multiplier`, `reward_policy_version`.
- **`xp_transactions` (additive nullable columns)**: `original_xp`, `hints_used`, `xp_multiplier`, `reward_policy_version`.
- **`problem_metadata` (additive nullable columns)**: `task_steps_json`, `learning_objectives_json`.
- **Seed data**: Inserts 3 progressive hints for each of the 10 V3 starter problems using guarded `INSERT ... SELECT ... WHERE EXISTS ... AND NOT EXISTS`.

## 2. Backend Components Added / Updated

| File | Purpose |
|---|---|
| `entity/ProblemHint.java` | JPA entity for `problem_hints` |
| `entity/UserProblemHintUsage.java` | JPA entity for `user_problem_hint_usage` with `[0, 3]` bounds guard |
| `repository/ProblemHintRepository.java` | Ordered fetch & grouped hint counts |
| `repository/UserProblemHintUsageRepository.java` | Per-(user, problem) lookup |
| `exception/HintUnlockSequenceException.java` | Mapped to HTTP `409 Conflict` in `GlobalExceptionHandler` |
| `service/HintXpRewardPolicy.java` | Single authoritative reward policy (`HINT_XP_V1`) & exact integer floor calculation |
| `service/ProblemHintService.java` | Authenticated read, sequential reveal (1 → 2 → 3), pessimistic lock, idempotency, unrevealed redaction |
| `service/ProblemHintImportSupport.java` | Shared additive hint & structured metadata importer helper |
| `controller/ProblemHintController.java` | `GET /api/problems/{slug}/hints` and `POST /api/problems/{slug}/hints/{hintOrder}/reveal` |
| `dto/ProblemHintDtos.java` | Student-facing hint status DTOs (omits unrevealed `hintId`, `title`, `content`) |
| `dto/AdminProblemHintDto.java` | Admin CRUD/preview hint DTO |
| `service/SubmissionPersistenceService.java` | Computes hint-scaled first-solve XP atomically from DB `user_problem_hint_usage` |
| `service/XpLedgerService.java` | Persists `original_xp`, `hints_used`, `xp_multiplier`, `reward_policy_version` |
| `service/SubmissionService.java` & `SubmissionQueueService.java` | Surface reward metadata in `SubmissionResultResponse` and `SubmissionJobResponse` |
| `service/ProblemService.java` & `ProblemDetailResponse.java` | Exposes `totalHintsCount`, `taskSteps`, `edgeCases`, `learningObjectives` (no hint text) |
| `service/AdminProblemService.java` | Full CRUD, validation, and preview for hints & structured sections |
| `service/AdminStudentProfileService.java` | Surfaces hint reward metadata in Admin Student Profile XP History |

## 3. REST API Contract

- `GET /api/problems/{slug}` (public): returns `totalHintsCount` (integer only — never hint content).
- `GET /api/problems/{slug}/hints` (JWT required): returns unlocked hints + locked slot metadata + current XP tier preview.
- `POST /api/problems/{slug}/hints/{hintOrder}/reveal` (JWT required):
  - Rejects `hintOrder` outside `1..3` with `400 Bad Request`.
  - Rejects out-of-order requests (e.g. Hint 2 before Hint 1, Hint 3 before Hint 2) with `409 Conflict`.
  - Idempotent when `hintOrder <= revealedCount` (never increments count or changes timestamps).
  - Never charges XP on reveal or refresh.

## 4. Frontend Components Added / Updated

- `frontend/src/services/hintService.js`: `fetchProblemHints`, `revealProblemHint`.
- `frontend/src/components/workspace/ProgressiveHintsPanel.jsx`: **"Need a Hint?"** UI with sequential unlock controls, hint usage counter (`X / 3 hints used`), live XP tier indicator, guest prompt, already-solved preservation badge, and accessible error handling.
- `frontend/src/components/workspace/ProblemStatementPane.jsx`: Renders **What You Need to Do**, **Important Edge Cases**, **Learning Objectives**, and `ProgressiveHintsPanel`.
- `frontend/src/components/workspace/AcceptedCelebrationModal.jsx` & `utils/workspaceUtils.js`: Displays earned XP breakdown (`originalXp`, `hintsUsed`, multiplier %) on first accepted solve.
- `frontend/src/pages/ProblemWorkspacePage.jsx`: Passes `isAuthenticated` and increments `hintsRefreshToken` after completed submissions so `alreadySolved` updates immediately.
- `frontend/src/components/admin/ProblemEditor.jsx` & `utils/adminUtils.js`: Adds editing, validation, and live sequential preview for hints & structured sections.
- `frontend/src/components/admin/AdminStudentProfilePage.jsx`: Displays original XP, hints used, multiplier %, and policy version in the XP History ledger.

## 5. Known Limitations

- The 180 `beu_java` problems exist in JSON under `backend/src/main/resources/content/problems/beu_java/` (untracked prior to this task) and now contain 3 structured hints each, though no separate BEU-180 importer class exists yet.
- H2 tests validate schema, constraints, and Spring `@Transactional` boundaries; distributed InnoDB/TiDB row-locking contention under real production concurrency should be observed in staging before enabling high-traffic rollouts.
- No production migration or import was executed (local only).
