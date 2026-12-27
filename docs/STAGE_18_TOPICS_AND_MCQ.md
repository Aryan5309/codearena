# CodeArena — Stage 18.1 Architecture & API Guide
## Topics System, MCQ Practice Foundation & Future DBMS SQL Execution Architecture

> **Migration status:** `V11__topics_and_mcq_foundation.sql` has been verified on H2 (`MODE=MySQL`). It has **not** been applied to live TiDB in Stage 18.1.

---

## 1. Learning Hierarchy

```text
SUBJECTS (11 seeded: DSA, Java, C, C++, Python, DBMS, OS, Computer Networks, HTML, CSS, JavaScript)
  └── TOPICS (per-subject slug uniqueness, display_order, published toggle)
       ├── CODING PRACTICE   (existing `problems` table via nullable `topic_id`)
       ├── MCQ PRACTICE      (`mcq_questions`, `mcq_attempts`, `mcq_attempt_answers`, `user_mcq_solves`)
       └── PRACTICAL SQL     (planned isolated module for DBMS; documented below)
```

---

## 2. Database Migration (`V11__topics_and_mcq_foundation.sql`)

Additive only (`V1`–`V10` and all existing data untouched):

| Table / Change | Purpose | Key Constraints |
|---|---|---|
| `topics` | Shared per-subject topic organization | `FK subjects(id) RESTRICT`, `UNIQUE (subject_id, slug)` |
| `problems.topic_id` (nullable) | Optional link from coding problems to topics | `FK topics(id) SET NULL` (existing rows stay valid with `NULL`) |
| `mcq_questions` | Four-option MCQs separate from coding problems | `FK subjects(id) RESTRICT`, `FK topics(id) SET NULL`, checks on `difficulty`, `correct_option IN ('A','B','C','D')`, `xp_reward >= 0` |
| `mcq_attempts` | Single-answer and multi-question quiz attempts | `FK users(id)`, `subjects(id)`, `topics(id) SET NULL`, `score_percent DECIMAL(5,2)` 0–100 |
| `mcq_attempt_answers` | Per-question entries in an attempt | `FK mcq_attempts(id) CASCADE`, `FK mcq_questions(id) RESTRICT`, `UNIQUE (attempt_id, question_id)` |
| `user_mcq_solves` | First-correct-solve XP tracking | `UNIQUE (user_id, question_id)`, mirrors `user_problem_solves` |

---

## 3. Topic APIs

### Student (Authenticated Active User)
- `GET /api/subjects/{subjectSlug}/topics` — returns published topics for an available subject with `codingProblemCount` and `mcqQuestionCount`.
- `GET /api/topics/{topicSlug}?subjectSlug={optional}` — returns a single published topic.

### Admin (`ROLE_ADMIN`, audited via `AdminAuditService`)
- `GET /api/admin/subjects/{subjectId}/topics`
- `POST /api/admin/subjects/{subjectId}/topics`
- `PUT /api/admin/topics/{topicId}`
- `PATCH /api/admin/topics/{topicId}/publish`
- `PATCH /api/admin/topics/{topicId}/unpublish`

Example `POST /api/admin/subjects/1/topics`:
```json
{
  "name": "Arrays & Hashing",
  "slug": "arrays-hashing",
  "description": "Core array patterns, prefix sums, and hash map lookups.",
  "displayOrder": 1,
  "published": true
}
```

---

## 4. MCQ APIs

### Student (Authenticated Active User)
- `GET /api/mcq/questions?subjectSlug=&topicSlug=&difficulty=&page=0&size=20`
  - Returns `PagedResponse<McqQuestionPublicResponse>` (**never** includes `correctOption` or `explanation`).
- `GET /api/mcq/questions/{questionId}`
  - Returns `McqQuestionPublicResponse` (**never** includes `correctOption` or `explanation`).
- `POST /api/mcq/questions/{questionId}/submit`
  - Request: `{ "selectedOption": "C" }` (server ignores/rejects client XP or user IDs).
  - Response: `{ "attemptId", "questionId", "selectedOption", "correct", "correctOption", "explanation", "xpAwarded", "newlySolved", "submittedAt" }`.
- `POST /api/mcq/attempts`
  - Request: `{ "subjectSlug": "dbms", "topicSlug": "normalization", "questionIds": [1, 2, 3] }`
  - Response: `201 Created` with `McqAttemptCreatedResponse` (questions omit answer keys).
- `POST /api/mcq/attempts/{attemptId}/submit`
  - Request: `{ "answers": [{ "questionId": 1, "selectedOption": "A" }, ...] }`
  - Response: `200 OK` with `McqAttemptDetailResponse` (`correctCount`, `incorrectCount`, `scorePercent`, `xpAwarded`, `results` with answer keys & explanations). Double-submit returns `409 Conflict`.
- `GET /api/mcq/attempts/history` — caller's attempt summaries, newest first.
- `GET /api/mcq/attempts/{attemptId}` — owner only (`404` otherwise). Unsubmitted attempts return `results: []` (no answer leakage).

### Admin (`ROLE_ADMIN`, audited via `AdminAuditService`)
- `GET /api/admin/mcq/questions?subjectId=&topicId=&difficulty=&published=&page=0&size=20`
- `POST /api/admin/mcq/questions`
- `PUT /api/admin/mcq/questions/{questionId}`
- `PATCH /api/admin/mcq/questions/{questionId}/publish`
- `PATCH /api/admin/mcq/questions/{questionId}/unpublish`

*(Publishing requires a non-blank `explanation`; topic must belong to the same subject.)*

---

## 5. XP Awarding, Transaction Safety & Active Quiz Policy

- Reuses the existing `users.total_xp` balance (leaderboard & profile stats reflect MCQ XP automatically).
- `submitSingleAnswer` and `submitAttempt` run **outside** `@Transactional` and wrap each attempt in `DbConflictRetry.execute(...)` with a fresh `TransactionTemplate` (`PROPAGATION_REQUIRES_NEW`), ensuring transient TiDB/MySQL errors (`9007`, SQLState `40001`, `1205`, `1213`) fully roll back before retrying while validation, auth, and `409` double-submit errors are never retried.
- Acquires `PESSIMISTIC_WRITE` on the active user row (`findActiveByIdForUpdate`) first, then the attempt row (`findOwnedByIdForUpdate`) in `submitAttempt`, keeping lock ordering consistent.
- Persists `mcq_attempts`, `mcq_attempt_answers`, and `user_mcq_solves` (sorted by `questionId`) before updating `lockedUser.setTotalXp(...)` via dirty-checking — keeping `lockedUser` and `attempt` managed without calling `UserRepository.incrementTotalXp` (`clearAutomatically = true`) mid-transaction. Coding submission XP behavior remains unchanged.
- Awards XP **only** when `user_mcq_solves` has no existing `(user_id, question_id)` row (enforced by both service check and unique DB constraint).
- **Active quiz unpublish policy:** If an admin unpublishes a question after a student has started an attempt, the student may finish that existing attempt (ownership, scoring, single-award XP, and answer confidentiality remain enforced). New attempts and new standalone submissions cannot use unpublished questions.

---

## 6. Planned DBMS Practical SQL Execution Architecture (Not Built in Stage 18.1)

**Hard rule:** Student SQL queries must **never** execute against CodeArena's production TiDB database and must **never** reuse the Java/C/C++/Python Judge0 execution adapter.

Future Stage 19 isolated SQL module design:
1. **Challenge definition tables:** `sql_challenges` (linked to `subject_id` + `topic_id`, difficulty, statement, `xp_reward`, `schema_ddl`, `sample_seed_sql`, `hidden_seed_sql`, `expected_query_or_snapshot`, `mode`: `SELECT_READ_ONLY` vs. `DML_VERIFY`).
2. **Isolated execution engine:** Ephemeral per-request SQLite / H2 / disposable MySQL-compatible container with **zero** network access and **zero** access to production credentials.
3. **Query safety & limits:** Strict execution timeout (e.g., 2 s), max result row cap, memory limit, blocked filesystem/system commands (`LOAD_FILE`, `INTO OUTFILE`, `ATTACH`, multi-statement injection outside controlled DML challenges).
4. **Result comparison:** Normalize column ordering/aliases where specified, compare sample dataset first and hidden test datasets server-side only (never expose hidden seed data or expected rows).
5. **DBMS subject compatibility:** `dbms` remains a full dual-mode subject supporting both **Topics + Practical SQL** and **Topics + MCQs**.

---

## 7. Frontend Integration Plan (Stage 18.2)

Existing pages are intentionally unchanged in Stage 18.1. Planned UI integration:

1. **Subject page (`SubjectProblemsPage.jsx`):** Add Topic list sidebar/cards, tabs for **Coding Practice**, **MCQ Practice**, and (for `dbms`) **Practical SQL** badge/placeholder.
2. **Topic view (`/subjects/:slug/topics/:topicSlug`):** Topic overview, difficulty filter, coding list, MCQ practice launcher, per-topic progress counts.
3. **MCQ runner page (`/practice/mcq/:subjectSlug` or topic-scoped):** One question at a time, A/B/C/D selector, Submit Answer, instant correct/incorrect + explanation reveal, progress bar, Next button, final quiz summary & history.
4. **Admin dashboard (`AdminDashboardPage.jsx`):** Add **Topics** tab (create/edit/publish/unpublish per subject) and **MCQs** tab (CRUD, topic picker filtered by subject, publish guard requiring explanation). Also add optional `topicId` dropdown to existing `ProblemEditor.jsx`.
5. **DBMS SQL workspace (future Stage 19):** SQL editor, schema/table preview, sample dataset panel, Run Query button, hidden-test evaluation result panel.
