# CodeArena — Stage 19.4: DBMS SQL Challenge Content Pack

This stage delivers a curated, strictly validated pack of **30 DBMS SQL practice challenges** as an additive JSON artifact:

- **Content pack:** `backend/src/main/resources/content/sql/dbms-sql-challenges-stage19-4.json`
- **Backend validation:** `backend/src/test/java/com/codearena/service/sql/Stage194SqlContentPackValidationTest.java`
- **Frontend contract test:** `frontend/src/utils/sqlContentPack.test.js`

No database migrations were added or modified (`V1`–`V13` untouched, no `V14` created). Content has **not** been inserted into live TiDB or the running local database.

---

## 1. Distribution & Prompt Arithmetic Note

| Category | Count | Difficulty Split | Topic Slug | Mode |
|---|---:|---|---|---|
| Basic SELECT, WHERE, ORDER BY, LIMIT | 5 | 4 Easy, 1 Medium | `sql` | `QUERY` |
| Aggregate functions, GROUP BY, HAVING | 5 | 2 Easy, 3 Medium | `sql` | `QUERY` |
| JOINs | 5 | 2 Medium, 3 Hard | `joins` | `QUERY` |
| Subqueries | 5 | 2 Medium, 3 Hard | `sql` | `QUERY` |
| CTEs | 3 | 1 Medium, 2 Hard | `sql` | `QUERY` |
| Window functions | 4 | 2 Medium, 2 Hard | `sql` | `QUERY` |
| Basic DML concepts | 3 | 1 Easy, 1 Medium, 1 Hard | `sql` | `DML` (prep only, `published: false`) |
| **Total** | **30** | **7 Easy, 12 Medium, 11 Hard** | `sql` (25), `joins` (5) | `QUERY` (27), `DML` (3) |

> **Arithmetic note:** The Stage 19.4 specification's per-category table sums to **7 Easy, 12 Medium, 11 Hard** (total 30), whereas the summary line below it stated `10 Easy, 12 Medium, 8 Hard`. This pack follows the **per-category table verbatim**.

---

## 2. Reusable Datasets (3 Schemas)

Every challenge's `seedSql` includes all parent tables required by its schema's foreign keys, and every challenge ships with **2 test cases**:
- **Order 0 (`sample: true`)**: Visible sample dataset matching `schemaSummaryJson.tables[].sampleRows`.
- **Order 1 (`sample: false`)**: Hidden edge-case dataset (different IDs, ties, NULLs, empty groups, or orphan cancelled orders).

1. **Academic Dataset**
   - `students(student_id PK, name, department, gpa NULL, email NULL, admission_year)`
   - `courses(course_id PK, title, department, credits)`
   - `enrollments(enrollment_id PK, student_id FK, course_id FK, semester, score NULL)`
2. **Corporate HR Dataset**
   - `departments(dept_id PK, dept_name, location)`
   - `employees(emp_id PK, name, dept_id FK NULL, manager_id FK NULL, title, salary, hire_date)`
3. **E-Commerce Dataset**
   - `customers(customer_id PK, name, city, signup_year)`
   - `products(product_id PK, product_name, category, unit_price, stock_qty)`
   - `orders(order_id PK, customer_id FK, order_date, status)`
   - `order_items(item_id PK, order_id FK, product_id FK, quantity, unit_price)`

---

## 3. Complete Challenge List (30)

| # | Slug | Title | Category | Difficulty | Topic | Mode | XP | Publish Flag |
|---:|---|---|---|---|---|---|---:|---|
| 1 | `sql-high-gpa-students` | High-GPA Computer Science Students | Basic SELECT | EASY | `sql` | `QUERY` | 15 | `true` |
| 2 | `sql-distinct-customer-cities` | Distinct Customer Cities | Basic SELECT | EASY | `sql` | `QUERY` | 15 | `true` |
| 3 | `sql-students-missing-email` | Students Missing Email Contact | Basic SELECT | EASY | `sql` | `QUERY` | 15 | `true` |
| 4 | `sql-top-expensive-products` | Top 3 Most Expensive Products | Basic SELECT | EASY | `sql` | `QUERY` | 15 | `true` |
| 5 | `sql-filtered-salary-band` | Filtered Mid-Level Salary Band | Basic SELECT | MEDIUM | `sql` | `QUERY` | 25 | `true` |
| 6 | `sql-department-student-counts` | Student Count per Department | Aggregation | EASY | `sql` | `QUERY` | 15 | `true` |
| 7 | `sql-product-price-summary` | Product Price Summary by Category | Aggregation | EASY | `sql` | `QUERY` | 15 | `true` |
| 8 | `sql-popular-course-semesters` | Popular Courses with High Enrollment | Aggregation | MEDIUM | `sql` | `QUERY` | 25 | `true` |
| 9 | `sql-high-average-salary-depts` | Departments Above Average Payroll | Aggregation | MEDIUM | `sql` | `QUERY` | 25 | `true` |
| 10 | `sql-completed-order-revenue` | Order Revenue and Total Units | Aggregation | MEDIUM | `sql` | `QUERY` | 25 | `true` |
| 11 | `sql-employees-with-departments` | Employees and Their Departments | JOINs | MEDIUM | `joins` | `QUERY` | 25 | `true` |
| 12 | `sql-student-course-enrollments` | Student Course Enrollments Report | JOINs | MEDIUM | `joins` | `QUERY` | 25 | `true` |
| 13 | `sql-customers-without-orders` | Customers With No Completed Orders | JOINs | HARD | `joins` | `QUERY` | 40 | `true` |
| 14 | `sql-employee-manager-pairs` | Employees Earning More Than Manager | JOINs | HARD | `joins` | `QUERY` | 40 | `true` |
| 15 | `sql-category-revenue-breakdown` | Category Revenue Including Unsold | JOINs | HARD | `joins` | `QUERY` | 40 | `true` |
| 16 | `sql-above-company-average-salary` | Employees Above Company Average Salary | Subqueries | MEDIUM | `sql` | `QUERY` | 25 | `true` |
| 17 | `sql-customers-with-orders-in` | Customers Who Ordered Electronics | Subqueries | MEDIUM | `sql` | `QUERY` | 25 | `true` |
| 18 | `sql-departments-with-senior-earners` | Departments With High-Earning Staff | Subqueries | HARD | `sql` | `QUERY` | 40 | `true` |
| 19 | `sql-highest-paid-per-department` | Highest-Paid Employee in Each Department | Subqueries | HARD | `sql` | `QUERY` | 40 | `true` |
| 20 | `sql-products-above-category-avg` | Products Priced Above Category Average | Subqueries | HARD | `sql` | `QUERY` | 40 | `true` |
| 21 | `sql-cte-high-scoring-students` | Honor Roll Students via CTE | CTEs | MEDIUM | `sql` | `QUERY` | 25 | `true` |
| 22 | `sql-cte-customer-lifetime-spend` | Top Spenders Using Multiple CTEs | CTEs | HARD | `sql` | `QUERY` | 40 | `true` |
| 23 | `sql-cte-dept-above-org-avg` | Departments Outperforming Org Average | CTEs | HARD | `sql` | `QUERY` | 40 | `true` |
| 24 | `sql-window-row-number-per-dept` | Top Earner Sequence per Department | Window functions | MEDIUM | `sql` | `QUERY` | 25 | `true` |
| 25 | `sql-window-rank-vs-dense-rank` | Student GPA Rank vs Dense Rank | Window functions | MEDIUM | `sql` | `QUERY` | 25 | `true` |
| 26 | `sql-window-running-order-total` | Customer Running Total Spend | Window functions | HARD | `sql` | `QUERY` | 40 | `true` |
| 27 | `sql-window-salary-share-of-dept` | Employee Share of Department Payroll | Window functions | HARD | `sql` | `QUERY` | 40 | `true` |
| 28 | `sql-dml-insert-new-student` | Enroll a New Student Record | Basic DML | EASY | `sql` | `DML` | 15 | `false` |
| 29 | `sql-dml-update-department-salary` | Give Engineering Team a Raise | Basic DML | MEDIUM | `sql` | `DML` | 25 | `false` |
| 30 | `sql-dml-delete-cancelled-empty-orders` | Remove Cancelled Orders Safely | Basic DML | HARD | `sql` | `DML` | 40 | `false` |

---

## 4. Existing V13 Schema Limitations

- **No `hints` column** on `sql_challenges`: `hints` live inside the JSON pack metadata only and are not persisted in V13 or exposed by student APIs. All challenge statements explicitly document edge cases (ties, NULL handling, column aliases, rounding, ordering).
- **No `reference_query` or validation-status columns**: Reference SQL solutions remain strictly in the JSON pack for future admin-only validation (documented for potential additive `V14` in `docs/STAGE_19_3C_SQL_PROGRESS_AND_PLAN.md`).
- **No `category` column**: Grouping uses existing DBMS topics (`sql`, `joins`) and `display_order`.
- **DML execution/validation disabled**: The 3 `DML` challenges define `verificationQuery` and expected post-DML results, and stay `published: false` until DML sandbox execution is designed and enabled.

---

## 5. Safe Idempotent Import Procedure (When Ready)

1. Ensure Flyway migrations `V1`–`V13` are applied to the target staging database (never execute this content directly as student SQL).
2. Authenticate as an active `ROLE_ADMIN` account (never store tokens or credentials in Git).
3. Look up the numeric IDs for:
   - `subjects` where `slug = 'dbms'`
   - `topics` under `dbms` for `slug = 'sql'` and `slug = 'joins'`
4. For each entry in `challenges[]`:
   - Check `GET /api/admin/sql/challenges?subjectId={dbmsId}&size=50` — skip if `slug` already exists (idempotency).
   - Call `POST /api/admin/sql/challenges` with `subjectId`, `topicId`, `slug`, `title`, `difficulty`, `statement`, `challengeMode`, `schemaSql`, `schemaSummaryJson`, `starterQuery`, `explanation`, `orderSensitive`, `caseSensitiveColumns`, `maxExecutionMs`, `maxRows`, `xpReward`, `displayOrder`. (Omit pack-only metadata fields `category`, `referenceQuery`, `hints`, `published`.)
   - Call `POST /api/admin/sql/challenges/{id}/test-cases` for each item in `testCases[]` (`name`, `seedSql`, `verificationQuery`, `expectedResultJson`, `sample`, `orderIndex`).
   - Only for challenges with `published === true` (`QUERY` mode only), call `PATCH /api/admin/sql/challenges/{id}/publish` with `{"published": true}`. Leave all 3 `DML` challenges unpublished.
5. Note: Every admin mutation is automatically recorded in `admin_audit_logs`.

---

## 6. Verification Scope & Safety Flags

- **Verified offline:**
  - Strict JSON parsing via `SqlExpectedResultParser` across all 60 test cases.
  - All 30 reference SQL queries (27 `QUERY` + 3 `DML` + `verificationQuery`) executed in isolated in-memory **H2 `MODE=MySQL`** and matched against `expectedResultJson` via `SqlResultComparator`.
  - Frontend contract compatibility (`parseSchemaSummary`, `parseExpectedResultTable`, `validateExpectedResultJsonClient`).
- **Not yet verified:** Live MySQL 8.0 / TiDB Cloud Serverless execution, remote `sql-runner` sandbox grading, and live admin API bulk import.
- **Execution flags remain disabled:** `SQL_RUNNER_ENABLED=false`, `JUDGE0_ENABLED=false`, `EXECUTION_QUEUE_WORKER_ENABLED=false`.
