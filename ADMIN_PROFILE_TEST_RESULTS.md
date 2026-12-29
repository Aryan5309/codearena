# Admin Student Profile — Test Results

**Date:** 2026-12-29  
**Environment:** Local Windows workspace (Java 21.0.10 Maven tests with H2 MySQL-mode + Flyway V1–V17; Node.js unit test runner; `oxlint`; Vite production build with temporary `VITE_API_BASE_URL=https://example.invalid`).

---

## 1. Summary Table

| Suite | Command | Result | Duration |
|---|---|---|---|
| Backend full Maven suite (52 classes) | `Set-Location backend; .\mvnw.cmd test` | **237 / 237 passed** (0 failures, 0 errors, 0 skipped) | `01:10 min` |
| Frontend unit tests | `Set-Location frontend; npm.cmd run test:unit` | **106 / 106 passed** (0 failures) | `744 ms` |
| Frontend linter | `Set-Location frontend; npm.cmd run lint` | **0 errors, 13 warnings** (7 pre-existing + 6 new `set-state-in-effect` warnings in `AdminStudentProfilePage.jsx`) | `401 ms` |
| Frontend production build | `Set-Location frontend; $env:VITE_API_BASE_URL="https://example.invalid"; npm.cmd run build` | **Passed** (`exit 0`; `AdminDashboardPage` chunk `227.70 kB`, gzip `40.22 kB`) | `1.44 s` |

---

## 2. Backend Tests Directly Covering This Feature

| Test Class | Tests | Status | Coverage Highlights |
|---|---|---|---|
| `com.codearena.security.AdminStudentProfileSecurityTest` | 4 | Passed | 401 unauthenticated on all 8 endpoints; 403 student role on all 8 endpoints; 403 spoofed `ADMIN` JWT claim; 200 admin on all 8 endpoints with secret-key absence check (`password`, `tokenhash`, `refreshtoken`, `jwt`, `secret`, `otp`) and `mock-tests.available = false` |
| `com.codearena.service.AdminStudentProfileIntegrationTest` | 2 | Passed | Full lifecycle parity against `ProfileStatsService.getMyStats`; live XP ledger atomicity & balance match (`expectedTotalXp`); coding first-solve vs repeat AC vs WA + `testCaseCountsRecorded = false`; MCQ practice vs quiz separation + exact `unansweredCount`; active quiz answer-key redaction; cross-user attempt isolation; mock-test honest unavailable state; subject progress accuracy (`Java` + `Database Management Systems`); chronological timeline ordering; empty-student clean states; 28-submission pagination; pre-V17 `VERIFIED_HISTORICAL_SOURCE` + `unattributedXpDelta = 89`; duplicate `xpLedgerService.recordSolveXp` returns `false` inside transaction |
| `com.codearena.security.AdminSecurityAuthorizationTest` | 6 | Passed | Pre-existing admin RBAC regression |
| `com.codearena.service.ProfileStatsServiceTest` | 5 | Passed | Existing student Profile stats parity |
| `com.codearena.service.SubmissionServiceTest` | 8 | Passed | Updated mock assertion from `save` to `saveAndFlush` |
| `com.codearena.service.SubmissionSecurityAndConcurrencyTest` | 3 | Passed | Updated mock stub from `save` to `saveAndFlush`; row-locking concurrency test passed |
| `com.codearena.service.SubmissionPersistenceSqlIntegrationTest` | 3 | Passed | SQL persistence + Flyway V17 validation |
| `com.codearena.service.Stage18TopicsAndMcqIntegrationTest` | 6 | Passed | MCQ practice, quiz, and XP regression |
| `com.codearena.service.sql.Stage19SqlFoundationIntegrationTest` | 4 | Passed | SQL challenge & XP regression |
| `com.codearena.service.BeuJava60ProblemBankIntegrationTest` | 1 | Passed | BEU Java 60 problem bank regression |
| `com.codearena.CodearenaBackendApplicationTests` | 1 | Passed | Full Spring Boot context + Flyway V1–V17 validation + `ddl-auto=validate` |

All remaining 41 test classes in `backend/src/test/java` also passed (total **237 tests run, 0 failures, 0 errors, 0 skipped**).

---

## 3. Issues Caught & Fixed During Verification

1. **Test compile error (`AdminStudentProfileIntegrationTest`):** Replaced non-existent `submissionPersistenceService.buildForTest(legacy, prob)` with direct `new Submission()` initialization and removed non-existent `solve.setSolvedAt(...)` (`solved_at` is DB-managed via `insertable = false, updatable = false`).
2. **Test fixture mismatch (`AdminStudentProfileSecurityTest`):** Fixed `AdminMcqAttemptDetailResponse` constructor arguments when adding the admin 200 check for `/api/admin/users/42/mcq-attempts/7`.
3. **Seeded subject name assertion (`AdminStudentProfileIntegrationTest:212`):** Changed expected map key from `"DBMS"` to the actual seeded subject name `"Database Management Systems"`.
4. **Unit test mock alignment (`SubmissionServiceTest`, `SubmissionSecurityAndConcurrencyTest`):** Aligned mocks from `save(...)` to `saveAndFlush(...)` to match the atomic flush added before XP ledger insertion.
5. **Unused frontend imports (`oxlint`):** Removed unused `fetchAdminUserDetail` import from `UserManagement.jsx` and unused `CheckCircle2` import from `AdminStudentProfilePage.jsx`.

---

## 4. Not Executed (By Safety Policy / Environment Scope)

- Production / remote MySQL / TiDB migration (`V17`) execution — strictly local H2 MySQL-mode only.
- Live headless browser visual screenshot pass against a running backend + frontend — not run in this session.
- Real remote Judge0 / OneCompiler / SQL-runner execution — all code execution flags remain `false`.
