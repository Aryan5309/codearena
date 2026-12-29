# Admin Student Profile — Security Review

**Date:** 2026-12-29

---

## 1. Authentication & Authorization Controls

- **Backend Enforcement:** `AdminStudentProfileController` carries class-level `@PreAuthorize("hasRole('ADMIN')")` under `/api/admin/users/{userId}/**`. Authorization is enforced on the server via Spring Security — never solely by hiding frontend controls.
- **Database-Backed Role Validation:** `JwtAuthenticationFilter` loads the live user record from `UserRepository`; forging a JWT with `"role": "ADMIN"` for a `STUDENT` account still returns **`403 Forbidden`** (verified by `AdminStudentProfileSecurityTest.spoofedAdminClaimStillGets403`).
- **Unauthenticated Requests:** All 8 endpoints return **`401 Unauthorized`** without a valid token (verified in `AdminStudentProfileSecurityTest`).
- **Student Role Isolation:** Authenticated `STUDENT` tokens receive **`403 Forbidden`** on all 8 endpoints (verified in `AdminStudentProfileSecurityTest`).
- **Frontend Route Protection:** `/admin/users/:userId` is nested inside `<AdminProtectedRoute>` in `App.jsx` / `AdminDashboardPage.jsx`.

---

## 2. Sensitive Data Exposure Audit

All DTOs in `AdminStudentProfileDtos.java` are explicit Java `record` projections; JPA entities are never serialized directly.

| Sensitive Field Category | Exposed? | Verification |
|---|---|---|
| `password` / `passwordHash` | **No** | Absent from all DTOs; asserted absent in `AdminStudentProfileSecurityTest` response body check |
| JWT / access tokens | **No** | Absent from all DTOs; asserted absent |
| `refreshToken` / token hashes / `familyId` | **No** | `RefreshTokenRepository.findLatestSessionActivityByUserId` selects only `MAX(COALESCE(lastUsedAt, createdAt))` |
| OTP codes / hashes / reset secrets | **No** | Absent from all DTOs; asserted absent |
| Hidden coding test cases | **No** | Coding activity DTO carries only metadata (`id`, problem slug/title/difficulty, language, verdict, runtime/memory, XP, `firstAcceptedSolve`) |
| Active/in-progress MCQ answer keys & explanations | **No** | `getMcqAttemptDetail` sets `correctOption = null`, `explanation = null`, `correct = null`, `answerKeysRedacted = true` whenever `submittedAt == null` |

---

## 3. Input Validation & IDOR / Cross-User Protection

- `userId`: Rejected if `null` or `<= 0` (`IllegalArgumentException` → HTTP 400); missing user returns `ResourceNotFoundException` (HTTP 404).
- `page` / `size`: Validated server-side (`page >= 0`, `1 <= size <= 50`).
- Enum & category filters (`verdict`, `mode`, `status`, `category`, ISO-8601 dates `from`/`to`): Strict allowlist parsing; invalid values throw `IllegalArgumentException` rather than building dynamic queries.
- Parameterized JPQL queries exclusively — zero string-concatenated SQL/JPQL.
- **Cross-User Attempt Isolation:** `GET /api/admin/users/{userId}/mcq-attempts/{attemptId}` queries `findOwnedById(attemptId, userId)`. Attempting to read User A's attempt under User B's URL throws `ResourceNotFoundException` (verified in `AdminStudentProfileIntegrationTest`).
- **Read-Only Guarantee:** Every endpoint in `AdminStudentProfileController` is `@GetMapping` and every service method runs under `@Transactional(readOnly = true)`. No endpoint creates quiz attempts, alters XP, or modifies user state.

---

## 4. Platform Safety & Execution Flags Verification

Verified via `Select-String` on `backend/src/main/resources/application*.properties`:

- `judge0.enabled=${JUDGE0_ENABLED:false}`
- `app.execution.queue.worker-enabled=${EXECUTION_QUEUE_WORKER_ENABLED:false}`
- `app.sql-runner.enabled=${SQL_RUNNER_ENABLED:false}`

No secrets, environment variables, CORS settings, rate-limit configs, or auth token TTLs were modified. No production database operations were executed.

---

## 5. Remaining Security Notes / Considerations

- Admin inspection endpoints do not currently emit an `AdminAuditLog` entry on every read-only `GET` view (consistent with existing `AdminUserController` `GET` endpoints). If compliance policy later requires read-access logging for PII (`email`), add audit logging asynchronously without mutating student records.
- `AdminStudentProfilePage.jsx` links coding submissions via `<Link target="_blank" rel="noreferrer">` to `/workspace/${encodeURIComponent(sub.problemSlug)}`, using URI encoding and `rel="noreferrer"`.
