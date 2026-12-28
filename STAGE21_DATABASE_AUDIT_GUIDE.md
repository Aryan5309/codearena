# CodeArena — Stage 21 Production Database Audit Guide

This guide pairs with [STAGE21_PRODUCTION_READ_ONLY_AUDIT.sql](file:///c:/Users/aryan/Documents/codearena/STAGE21_PRODUCTION_READ_ONLY_AUDIT.sql) to safely inspect your live TiDB Cloud database (`codearena_db`) **before** any migration (`V14`) or Stage 21 content rollout.

> **Strict Safety Reminder**
> - Every statement in `STAGE21_PRODUCTION_READ_ONLY_AUDIT.sql` is **read-only** (`SELECT` or `SHOW`).
> - Do **not** run any `INSERT`, `UPDATE`, `DELETE`, `DROP`, `ALTER`, `CREATE`, `TRUNCATE`, or `REPLACE` statements during this audit.
> - Do **not** paste database passwords, connection strings, `JWT_SECRET`, API keys, or user emails/hashes when sharing results back.
> - Run queries **one by one** inside TiDB Cloud SQL Editor with `codearena_db` selected. Do not blindly execute optional queries for missing tables.

---

## 1. Which Queries to Run First (Mandatory Core Order)

Run these in exact sequence so missing tables never cause confusing errors:

1. **Context check:** `Query 0.1` — confirms `active_database = codearena_db`, TiDB server version, and UTC timestamp.
2. **Table existence first:** `Query 1.1`, `Query 2.1`, and `Query 2.2` — establishes exactly which tables exist before querying any table directly.
3. **Flyway state (critical):**
   - If `Query 1.1` shows `flyway_schema_history` exists: run `Query 1.2`, `Query 1.3`, `Query 1.4`, `Query 1.5`, and `Query 1.6`.
4. **Column drift verification:** `Query 2.16` (`problems`) and `Query 2.17` (`subjects`).
5. **Exact row counts for existing tables:** run only the individual queries from `Query 2.3` through `Query 2.13` whose table showed **`EXISTS`** in `Query 2.2`.
6. **Subjects & topics integrity:**
   - Always run `Query 4.1`, `Query 4.2`, `Query 4.3`, `Query 4.4`, and `Query 4.9`.
   - Run `Query 4.5`, `Query 4.6`, `Query 4.7`, `Query 4.8`, and `Query 4.10` **only if** `Query 2.2` shows `topics = EXISTS`.
7. **Existing problems & Stage 20/21 conflict check:**
   - Run `Query 3.1`, `Query 3.2`, `Query 3.3`, `Query 3.4`, `Query 3.5`, `Query 3.6`, `Query 3.7`, and `Query 3.8`.
8. **`problem_metadata` check (V14 status):**
   - Run `Query 5.1`, `Query 5.2`, `Query 5.3`, and `Query 5.4` (all read `INFORMATION_SCHEMA` and are safe even if `V14` has not been applied).
   - Run `Query 5.5` through `Query 5.9` **only if** `Query 5.1` confirms `problem_metadata` exists.

---

## 2. Which Results to Copy Back for Review

Paste back the output tables (CSV/Markdown/screenshot — **no credentials or personal emails**) for:

- **Section 0:** `Query 0.1`
- **Section 1:** `Query 1.2`, `Query 1.3`, `Query 1.4`, `Query 1.5` *(and note if `flyway_schema_history` is missing)*
- **Section 2:** `Query 2.2`, `Query 2.16`, `Query 2.17`, plus exact row counts (`Query 2.3`–`Query 2.13`)
- **Section 3:** `Query 3.2`, `Query 3.3`, `Query 3.4`, `Query 3.6`, `Query 3.7`, `Query 3.8` *(and total count/summary from `Query 3.1` and `Query 3.5` if long)*
- **Section 4:** `Query 4.1`, `Query 4.2`, `Query 4.3`, `Query 4.4`, `Query 4.5` *(if `topics` exists)*, `Query 4.7` *(if `topics` exists)*
- **Section 5:** `Query 5.1` *(plus `5.2`–`5.9` only if `problem_metadata` exists)*

---

## 3. How to Identify the Actual Migration State

Use `Query 1.3` (the `V1`–`V14` checklist) and `Query 1.5` (`highest_successful_version_num`):

| What `Query 1.3` / `1.5` Shows | Actual Production State | Implication Before Deploying Stage 21 |
|---|---|---|
| `highest_successful_version_num = 8` (`V9`–`V14` `MISSING`) | Production matches `DEPLOYMENT.md` (`V1`–`V8`). | Deploying new backend will **auto-run `V9`–`V14`** on startup! Review `V9`–`V13` first. |
| `highest_successful_version_num = 13` (`V1`–`V13` `APPLIED_OK`, `V14` `MISSING`) | Production already has Topics/MCQ/Queue/SQL schemas (`V13`). | Only `V14` (`CREATE TABLE problem_metadata`) is pending. Lowest migration risk. |
| `V6` shows `MISSING` | `V6__remove_verification_dummy_students.sql` has not been applied. | **Do not assume `V6` is safe.** Run optional `Query 2.14` to inspect whether those usernames exist before deciding. |
| `V14` shows `APPLIED_OK` | `problem_metadata` already exists from a prior rollout. | Run `Query 5.2`–`5.9` to verify columns, indexes, FKs, and existing `stable_key` rows. |
| Any row shows `FAILED` (`success = 0`) | A previous migration aborted mid-way. | **HARD BLOCKER** — stop immediately; Flyway refuses further migrations until resolved cleanly. |
| `flyway_schema_history` does not exist | Schema was created outside Flyway or wrong DB selected. | **HARD BLOCKER** — verify `Query 0.1` (`active_database`) first; never let Flyway run blindly on an untracked schema. |

Compare `Query 3.6` (Stage 20 slugs) and `Query 3.7` (Stage 21 slugs) to confirm which content banks are actually loaded:
- `Query 3.6` returns **0 rows**: Stage 20 (150 problems) is **not** imported in production.
- `Query 3.6` returns **150 rows**: Stage 20 is already imported.
- `Query 3.6` returns **1–149 rows**: partial Stage 20 import — inspect before proceeding.
- `Query 3.7` returns **0 rows**: Stage 21 (162 problems) is **not** imported yet.
- `Query 3.7` returns **>0 rows**: Stage 21 slugs already exist — verify whether they are prior imports or admin-created problems.

---

## 4. Results That Indicate a Blocker (STOP — Do Not Migrate or Import)

Stop immediately and review before taking any write action if **any** of these occur:

- **`Query 0.1`** shows a database other than your intended production database (`codearena_db`).
- **`Query 1.1`** shows `flyway_schema_history` is missing.
- **`Query 1.4`** returns **any** row (`success = 0` failed migration).
- **`Query 1.3`** shows **`MISSING`** for `V6` or any unexpected gap (e.g., `V7` missing while `V8` applied), or **`checksum`** mismatches between recorded scripts.
- **`Query 1.3`** shows **`V9`–`V13` `MISSING`** when you only expected `V14` to run (Spring Boot auto-runs all pending migrations on startup).
- **`Query 2.16` / `2.17`** show missing columns that Hibernate expects (`explanation`, `display_order`, `updated_at`, `topic_id`, `is_coming_soon`, `is_published`).
- **`Query 3.2`** returns **any** duplicate problem slugs.
- **`Query 3.3`** or **`Query 3.8`** returns collisions that need manual review against Stage 21 titles.
- **`Query 3.7`** returns existing problems matching Stage 21 slugs (risk of colliding with admin-owned content).
- **`Query 4.2`** shows **`MISSING_SUBJECT`** for any of the 11 core subjects.
- **`Query 4.3`**, **`Query 4.7`**, **`Query 4.9`**, or **`Query 4.10`** returns duplicate or blank subject/topic slugs.
- **`Query 5.1`** shows `problem_metadata` exists **without** `V14` recorded in `flyway_schema_history`, or **`Query 5.8`** shows duplicate `stable_key` rows, or **`Query 5.2`–`5.4`** differ from `V14__problem_metadata_and_prep_tracks.sql`.

---

## 5. Optional Queries

These are safe, read-only, and helpful for deeper context, though not required to determine migration blockers:

- **`Query 2.14`** — checks only whether the two `V6` verification usernames (`verify_1797066394`, `fe_int_1797066907`) still exist in `users` (returns `id`, `username`, `role`, `is_active`, `total_xp`, `created_at` — **no email or password hash**).
- **`Query 2.15`** — lists the 25 most recent rows in `admin_audit_logs` (requires `V7+`) to see prior admin actions or content imports.
- **`Query 3.9`** — shows which existing problems already have student `submissions` or `user_problem_solves` rows so you know which problems carry live learner progress.
- **`Query 4.8`** — lists topic slugs reused across different subjects (expected/normal, e.g., `arrays` or `recursion` in multiple subjects).
- **`Query 5.5` & `Query 5.7`** — full DDL and complete `stable_key` inventory if `problem_metadata` already exists.
