# Admin Hint Management Report

**Date:** 2026-12-29

## 1. Extended Admin Problem Management Capabilities

`AdminProblemController` / `AdminProblemService` and `frontend/src/components/admin/ProblemEditor.jsx` now support creating, editing, validating, and previewing:

- **Problem description** (`statement`)
- **Input format** (`inputFormat`)
- **Output format** (`outputFormat`)
- **Constraints** (`constraints`)
- **Editorial explanation** (`explanation`)
- **Sample explanations** (`sampleExplanations` — stored in `problem_metadata.sample_explanations_json`)
- **What You Need to Do** (`taskSteps` — stored in `problem_metadata.task_steps_json`)
- **Important Edge Cases** (`edgeCases` — stored in `problem_metadata.edge_cases_json`)
- **Learning Objectives** (`learningObjectives` — stored in `problem_metadata.learning_objectives_json`)
- **Three progressive hints** (`hints` — stored in `problem_hints`):
  - Hint 1 — Conceptual Hint (`CONCEPTUAL`)
  - Hint 2 — Approach Hint (`APPROACH`)
  - Hint 3 — Implementation Hint (`IMPLEMENTATION`)

## 2. Validation Rules (Frontend + Backend)

- Hint orders must be unique within `{1, 2, 3}`.
- Every filled hint requires both a non-blank `title` (≤ 120 chars) and `content` (≤ 2,000 chars).
- When publishing a problem (`published = true`), if any hint is provided, **all 3 progressive hints** (`1, 2, 3`) are required (prevents publishing broken/partial hint ladders while remaining backward-compatible with legacy tests that publish minimal problems with zero hints).
- `validateAdminProblemForm` in `frontend/src/utils/adminUtils.js` enforces the same rules client-side with clear field errors before submission.

## 3. Live Sequential Hint Preview

The Admin Problem Editor includes a **Preview Hints / Hide Preview** toggle that renders Hints 1, 2, and 3 in their exact student order along with each tier's computed first-solve XP reward (`90%`, `75%`, `50%` of `xpReward` using exact floor rounding).

## 4. Security & Admin Visibility

- All `/api/admin/**` endpoints remain strictly protected by `@PreAuthorize("hasRole('ADMIN')")` and `SecurityConfig`.
- Student-facing endpoints (`GET /api/problems/{slug}`, `GET /api/problems/{slug}/hints`) never expose hidden test cases or reference solutions.
- Admin Student Profile (`AdminStudentProfilePage.jsx` → XP History tab) displays `originalXp`, `hintsUsed`, `xpMultiplier`, and `rewardPolicyVersion` for every post-V18 coding solve while keeping historical rows cleanly labeled.
