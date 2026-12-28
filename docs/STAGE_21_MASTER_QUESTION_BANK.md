# CodeArena — Stage 21 Master Coding Question Bank Expansion

This document summarizes the additive Stage 21 question bank expansion (BEU Semester PYQ-inspired practice, GATE CSE syllabus concepts, technical interview patterns, and programming fundamentals), offline validation results, database migration/safety rules, and the repeatable guide for adding future content.

## 1. Combined Question Bank Inventory

All existing **Stage 20** JSON packs (150 problems) remain untouched so existing databases and `Stage20ProblemBankIntegrationTest` continue passing with zero conflicts. Stage 21 adds **162 new unique problems** under `backend/src/main/resources/content/problems/stage21/`.

| Subject | Slug | Stage 20 | Stage 21 (New) | Combined JSON Bank | Prompt Minimum |
|---|---|---:|---:|---:|---:|
| C Programming | `c` | 14 | 21 | **35** | 35 |
| C++ Programming | `cpp` | 14 | 21 | **35** | 35 |
| Java | `java` | 15 | 20 | **35** | 35 |
| Python | `python` | 14 | 16 | **30** | 30 |
| Data Structures & Algorithms | `dsa` | 18 | 47 | **65** | 65 |
| JavaScript | `javascript` | 14 | 11 | **25** | 25 |
| DBMS | `dbms` | 13 | 12 | **25** | 25 |
| HTML (Practical UI) | `html` | 10 | 5 | **15** | 15 |
| CSS (Practical UI) | `css` | 10 | 5 | **15** | 15 |
| Operating Systems | `os` | 14 | 2 | **16** | 10 |
| Computer Networks | `computer-networks` | 14 | 2 | **16** | 10 |
| **Total JSON Problem Bank** | — | **150** | **162** | **312** | **300** |

Additionally preserved untouched:
- **V3 Seeded Problems:** 10 coding problems (5 DSA + 5 Java) -> 322 unique coding/practical problems total if all banks are loaded.
- **Stage 19.4 DBMS SQL Pack:** 30 SQL challenges (`sql_challenges`).
- **V12 Seeded MCQs:** 150 conceptual MCQs across 53 topics (`mcq_questions`).

### Difficulty Breakdown (312 JSON Problems)
- **EASY:** 105 (33.7%)
- **MEDIUM:** 144 (46.2%)
- **HARD:** 63 (20.2%)

### Preparation Track Coverage (Multi-tag)
- **BEU Semester Preparation:** 193
- **Technical Interview Preparation:** 228
- **GATE CSE Preparation:** 136
- **Programming Fundamentals:** 43

### Stage 21 Provenance Classification (162 New Problems)
- `INTERVIEW_PATTERN`: 63
- `GATE_CONCEPT_PRACTICE`: 41
- `BEU_SYLLABUS_PRACTICE`: 27
- `BEU_PYQ_INSPIRED`: 16
- `ORIGINAL_INTERVIEW_PRACTICE`: 15

Zero fabricated exam years, question numbers, or unverified company attributions exist in Stage 21.

## 2. Research Metadata Inventories

Structured source metadata files live under `backend/src/main/resources/content/problems/metadata/`:
- `research-sources.json` — Verified university/exam/standards sources and integrity policy.
- `beu-pyq-metadata.json` — Verified BEU B.Tech CSE subject codes (`100203` PPS, `100218`/`100218P` Python, `100219`/`100219P` Web Tech, `100313`/`100313P` OOP C++, `105302`/`105302P` DSA, `105303` OOP Java, `105403` OS, `105502`/`105502P` DBMS, `105501` CN) and recurring topics.
- `gate-cse-metadata.json` — Official GATE 2026 (IIT Guwahati), GATE 2025 (IIT Roorkee), GATE 2024 (IISc), and GATE 2023 (IIT Kanpur) syllabus taxonomy for Sections 4, 5, 8, 9, and 10.
- `interview-taxonomy.json` — 18 canonical technical interview patterns and company-attribution policy.

## 3. Offline Validation Results (`scripts/validate-problem-bank.py`)

Command executed:
```bash
python scripts/validate-problem-bank.py --run-solutions --pack all --workers 8
```

Local toolchains verified:
- `gcc` (MinGW GCC 6.3.0, `-std=c11`)
- `g++` (MinGW GCC 6.3.0, `-std=c++14`)
- `javac` / `java` (JDK 27 targeting `--release 21`)
- `python` (Python 3.15.3)
- `node` (Node.js v26.15.0)

Results:
- **Total problems checked:** 312 (150 Stage 20 + 162 Stage 21)
- **Total test cases verified:** 1,664 (every Stage 21 executable problem has 2 sample cases with sample explanations + >=5 hidden cases)
- **Practical HTML/CSS exercises checked:** 30 (20 Stage 20 + 10 Stage 21; non-stdin/stdout checklist format)
- **Schema & duplicate errors:** 0 (unique slugs, titles, normalized statements, and stable keys verified against V3 + Stage 20 + Stage 21)
- **Executable reference solutions executed & passed:** **289 / 289 (100%)**
- **Stage 21 execution failures:** 0
- **Stage 20 execution failures:** 0

Note on compiler warnings in validator JSON output: `56` informational warnings reflect Stage 20 `topicSlug` strings for `c`/`cpp`/`python`/`javascript` where V12 does not seed rows in `topics`; importers gracefully store `topic_id = NULL` while preserving `topic_label` and `subtopic`.

## 4. Database Schema, Safety & Migration Requirements

### Additive Flyway Migration: `V14__problem_metadata_and_prep_tracks.sql`
- **V1–V13 untouched.**
- Creates a new optional table `problem_metadata` referencing `problems(id) ON DELETE CASCADE` (no columns added to or altered on `problems`, `subjects`, `test_cases`, `users`, or `submissions`).
- Stores stable keys, provenance, BEU semester/subject code/year/question number, GATE topic/classification, interview patterns, complexity targets, approach summary, accepted languages, and sample explanations JSON.
- **Reference solutions are NEVER written to any database table or exposed by any API.**

### Execution Engine Safety (Unchanged)
- `JUDGE0_ENABLED=false`
- `EXECUTION_QUEUE_WORKER_ENABLED=false`
- `SQL_RUNNER_ENABLED=false`

No arbitrary student code execution runs inside Spring Boot or on the host machine.

### Idempotent Importer: `Stage21ProblemBankImportService`
Endpoint: `POST /api/admin/problems/import-stage21?dryRun=true|false` (`ADMIN` role required).
- Reuses `SqlContentPackImportService.verifyLocalDatabaseTarget` — **refuses TiDB Cloud, remote hosts, and `prod`/`production` profiles.**
- Never runs automatically on startup.
- Supports `dryRun=true` to report exact `WOULD_CREATE` / `ALREADY_IDENTICAL` / `DUPLICATE_SKIPPED` / `CONFLICT_SKIPPED` / `FAILED` counts without writing any rows or audit entries.
- Detects duplicates by `slug`, `stableKey`, normalized `title`, and normalized `statement` against all existing DB rows (V3, Stage 20, admin-created).
- Preserves conflicting admin edits (`CONFLICT_SKIPPED`).
- Records a single credential-free `PROBLEM_BANK_IMPORTED` audit entry on real runs.

## 5. Production Rollout Checklist (Requires Explicit Approval)

Do **not** write to production TiDB until explicitly approved:
1. Review exact counts: **162 new problems**, **~1,104 new test cases**, **162 `problem_metadata` rows**, **0 duplicates**, **0 conflicts**.
2. Back up production TiDB snapshot (or confirm point-in-time recovery window).
3. Apply additive Flyway migration `V14__problem_metadata_and_prep_tracks.sql` (strictly creates `problem_metadata`; zero drops/alters/truncates).
4. Review and approve a dedicated production-safe import run plan (since the HTTP importer intentionally blocks TiDB by default for safety).

## 6. How to Add Future Content Packs

1. Add new problem JSON entries under `backend/src/main/resources/content/problems/stage21/` (or a new `stage22/` directory) following the schema:
   - Required fields: `stableKey`, `packId`, `slug`, `title`, `subjectSlug`, `topicLabel`, `subtopic`, `difficulty`, `challengeType`, `prepCategories`, `provenanceType`, `provenanceLabel`, `statement`, `constraintsText`, `inputFormat`, `outputFormat`, `sampleInput`, `sampleOutput`, `sampleExplanations`, `explanation`, `timeComplexity`, `spaceComplexity`, `approachSummary`, `acceptedLanguages`, `referenceLanguage`, `referenceSolutions`, `testCases`.
   - For `CODING` problems: at least **2 sample cases** (with matching `sampleExplanations`) and **5+ hidden cases**.
   - For HTML/CSS exercises: set `challengeType: "PRACTICAL_FRONTEND"` and explain clearly that stdin/stdout does not apply.
   - Never fabricate exam years, question numbers, or company attributions (`companyTagStatus` must be `VERIFIED_REPORTED` with a verifiable `sourceUrl` before populating `companyTags`).
2. Run offline validation before committing:
   ```bash
   python scripts/validate-problem-bank.py --run-solutions --pack all --workers 8
   ```
3. Run backend tests (using disposable H2 MySQL-mode DB) and frontend checks:
   ```bash
   cd backend && ./mvnw test
   cd frontend && npm run test:unit && npm run lint && npm run build
   ```
4. Update `beu-pyq-metadata.json`, `gate-cse-metadata.json`, `research-sources.json`, and `interview-taxonomy.json` whenever new authoritative sources are verified.
