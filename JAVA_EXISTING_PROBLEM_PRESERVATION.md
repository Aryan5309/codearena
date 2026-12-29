# CodeArena — Existing Java Problem Preservation Report

Every existing Java problem, ID, slug, solution, test case, metadata record, and every other subject pack remains **byte-for-byte unchanged**. All 60 new problems are purely additive inside `backend/src/main/resources/content/problems/beu_java60/`.

## 1. Before / After Problem Inventory

| Bank / Subject | Before | Added | After | Notes |
|---|---:|---:|---:|---|
| **Java — V3 Seed (`V3__seed_initial_problems.sql`)** | 5 | 0 | 5 | Untouched |
| **Java — Stage 20 (`java-problems.json`)** | 15 | 0 | 15 | Untouched |
| **Java — Stage 21 (`stage21/java-problems-s21.json`)** | 20 | 0 | 20 | Untouched |
| **Java — BEU 60 Essential (`beu_java60/*.json`)** | 0 | **60** | **60** | New additive pack (`displayOrder` 36–95) |
| **Java Total (tracked)** | **40** | **60** | **100** | 100% unique IDs/slugs/titles/statements |
| Other 10 subjects (Stage 20 + Stage 21 + V3 DSA) | 282 | 0 | 282 | Untouched |
| **All Coding/Practical Problems Total** | **322** | **60** | **382** | `BeuJava60ProblemBankIntegrationTest` verified in H2 |

> **Pre-existing untracked draft folder:** `backend/src/main/resources/content/problems/beu_java/` (180 unreferenced draft problems timestamped prior to this task) was discovered during the initial audit. It is **not** referenced by any importer, controller, service, or test in the repository. It was left **completely untouched** (SHA-256 verified below) and is excluded from both the 40 existing tracked Java count and the 60 newly added count.

## 2. Preserved Existing Java Problems (40 Total)

### V3 Seeded Java Problems (5)
| Slug | Title |
|---|---|
| `hello-java` | Hello Java |
| `reverse-a-string` | Reverse a String |
| `palindrome-check` | Palindrome Check |
| `find-duplicate-elements` | Find Duplicate Elements |
| `student-marks-calculator` | Student Marks Calculator |

### Stage 20 Java Problems (15)
| Slug | Difficulty | Title |
|---|---|---|
| `java-string-immutability-trace` | EASY | String Immutability & Pool Behavior |
| `java-abstract-shape-hierarchy` | EASY | Abstract Class Payroll Hierarchy |
| `java-overloading-vs-overriding` | EASY | Method Overloading & Overriding Dispatch |
| `java-diamond-default-methods` | MEDIUM | Diamond Problem via Interface Default Methods |
| `java-interface-multiple-inheritance` | EASY | Multiple Inheritance of Behavior via Interfaces |
| `java-equals-hashcode-contract` | MEDIUM | Correct equals() and hashCode() for HashSet |
| `java-hashmap-bucket-collision` | MEDIUM | Simulate HashMap Bucket Collisions |
| `java-comparable-vs-comparator` | MEDIUM | Comparable Natural vs Custom Comparator |
| `java-iterator-safe-removal` | MEDIUM | Safe Removal via Iterator vs ConcurrentMod |
| `java-exception-propagation-chain` | MEDIUM | Exception Propagation & Finally Execution |
| `java-custom-checked-exception` | EASY | Custom Checked Exception Validation |
| `java-generics-bounded-sum` | MEDIUM | Bounded Generics Pair Aggregator |
| `java-synchronized-counter-threads` | HARD | Thread-Safe Counter with Synchronized Threads |
| `java-stream-grouping-dept` | HARD | Group & Rank Salaries with Java Streams |
| `java-custom-lru-linkedhashmap` | HARD | Access-Order LinkedHashMap Cache |

### Stage 21 Java Problems (20)
| Stable Key | Slug | Difficulty | Title |
|---|---|---|---|
| `CA-S21-JAVA-001` | `java-constructor-chaining-trace` | EASY | Constructor Chaining Order (this and super) |
| `CA-S21-JAVA-002` | `java-encapsulation-student-gpa` | EASY | Encapsulated Student Record and SGPA Calculator |
| `CA-S21-JAVA-003` | `java-switch-expression-grade` | EASY | Java 21 Switch Expression Fee and Discount Engine |
| `CA-S21-JAVA-004` | `java-stringbuilder-run-length` | EASY | Run-Length String Compression With StringBuilder |
| `CA-S21-JAVA-005` | `java-arraylist-dedup-preserve` | EASY | Deduplicate Sequence Preserving First Occurrence |
| `CA-S21-JAVA-006` | `java-hashset-common-students` | EASY | Common and Exclusive Enrolled Students via Sets |
| `CA-S21-JAVA-007` | `java-treemap-word-ranking` | MEDIUM | Sorted Frequency Leaderboard With TreeMap |
| `CA-S21-JAVA-008` | `java-priorityqueue-task-sched` | MEDIUM | PriorityQueue Job Execution Simulator |
| `CA-S21-JAVA-009` | `java-arraydeque-undo-redo` | MEDIUM | Text Editor Undo and Redo Using ArrayDeque |
| `CA-S21-JAVA-010` | `java-enum-strategy-calculator` | MEDIUM | Enum Constant-Specific Strategy Calculator |
| `CA-S21-JAVA-011` | `java-record-invoice-summary` | MEDIUM | Java 21 Records Immutable Invoice Aggregator |
| `CA-S21-JAVA-012` | `java-sealed-shape-dispatch` | MEDIUM | Sealed Interface and Pattern Matching Switch |
| `CA-S21-JAVA-013` | `java-checked-vs-unchecked-flow` | MEDIUM | Try-With-Resources Suppressed Exception Trace |
| `CA-S21-JAVA-014` | `java-varargs-generic-filter` | MEDIUM | Generic Predicate Filter and Summary Utility |
| `CA-S21-JAVA-015` | `java-streams-top-k-products` | MEDIUM | Streams Top-K Products per Category |
| `CA-S21-JAVA-016` | `java-streams-sliding-window-avg` | MEDIUM | Fixed-Window Moving Average Stream |
| `CA-S21-JAVA-017` | `java-regex-log-extractor` | HARD | Structured Server Log Parser and Error Aggregator |
| `CA-S21-JAVA-018` | `java-producer-consumer-blocking` | HARD | Bounded Queue Event Pipeline Backpressure Trace |
| `CA-S21-JAVA-019` | `java-trie-autocomplete-treemap` | HARD | Lexicographical Top-3 Autocomplete Trie |
| `CA-S21-JAVA-020` | `java-custom-min-heap-generics` | HARD | Custom Binary Min-Heap With Decrease-Key |

## 3. SHA-256 Byte-for-Byte Preservation Verification

| File | Pre-Change SHA-256 | Post-Change SHA-256 | Match |
|---|---|---|---|
| `backend/src/main/resources/db/migration/V3__seed_initial_problems.sql` | `740f61c30a310fb74a03ec4bed4aa96a1454076496a2871fc1622ece16ec3a3d` | `740f61c30a310fb74a03ec4bed4aa96a1454076496a2871fc1622ece16ec3a3d` | MATCH |
| `backend/src/main/resources/content/problems/java-problems.json` | `fa69c72c69ed2f93704b745de831878e4c12df69bbcce51cebef0d4dc7ac7eb8` | `fa69c72c69ed2f93704b745de831878e4c12df69bbcce51cebef0d4dc7ac7eb8` | MATCH |
| `backend/src/main/resources/content/problems/stage21/java-problems-s21.json` | `b69deadd42ea651e5102dd3990b8f0687564843485da1246204387e5c58fe2d2` | `b69deadd42ea651e5102dd3990b8f0687564843485da1246204387e5c58fe2d2` | MATCH |
| `backend/src/main/resources/content/problems/c-problems.json` | `492b6fc02c11ff19c396e886d1a542410b67385797e50b74318d0f0aae765c90` | `492b6fc02c11ff19c396e886d1a542410b67385797e50b74318d0f0aae765c90` | MATCH |
| `backend/src/main/resources/content/problems/cpp-problems.json` | `0e1642ecfb4bd688271bef9bd2a48e1f2c8ff912496aec834a073616cb63a348` | `0e1642ecfb4bd688271bef9bd2a48e1f2c8ff912496aec834a073616cb63a348` | MATCH |
| `backend/src/main/resources/content/problems/dsa-problems.json` | `6afb1270c95c8b850e484d365f7535008556484079fa1600fe99e6cf3469bde8` | `6afb1270c95c8b850e484d365f7535008556484079fa1600fe99e6cf3469bde8` | MATCH |
| `backend/src/main/resources/content/problems/python-problems.json` | `a5d168631bf22ab6a716b52a45d89102a90fa398d4aaec165f01863059242459` | `a5d168631bf22ab6a716b52a45d89102a90fa398d4aaec165f01863059242459` | MATCH |
| `backend/src/main/resources/content/problems/javascript-problems.json` | `640aae0b07d31ab536de0ef77f421c9f3a2fec0d197c9e1bf444c164f1873334` | `640aae0b07d31ab536de0ef77f421c9f3a2fec0d197c9e1bf444c164f1873334` | MATCH |
| `backend/src/main/resources/content/problems/dbms-problems.json` | `3946abd4e2a5fb32dd0e77ebdc61f409a5051a44ed3e9ecd447a931ae9e7fafd` | `3946abd4e2a5fb32dd0e77ebdc61f409a5051a44ed3e9ecd447a931ae9e7fafd` | MATCH |
| `backend/src/main/resources/content/problems/html-problems.json` | `663880e54c492401de9cfc699beb52019ef7b9e9ef0cf46ea71cf2ad793fe0ea` | `663880e54c492401de9cfc699beb52019ef7b9e9ef0cf46ea71cf2ad793fe0ea` | MATCH |
| `backend/src/main/resources/content/problems/css-problems.json` | `354ccaedb4001f87adcd43dcedc1ccab1d020fce65ffa6e0138cd9a19a9c12f5` | `354ccaedb4001f87adcd43dcedc1ccab1d020fce65ffa6e0138cd9a19a9c12f5` | MATCH |
| `backend/src/main/resources/content/problems/os-problems.json` | `65a5a01efc1e2756f2363b16e806bac10efd06b3db448c458da6f2fc1fd3b4a9` | `65a5a01efc1e2756f2363b16e806bac10efd06b3db448c458da6f2fc1fd3b4a9` | MATCH |
| `backend/src/main/resources/content/problems/computer-networks-problems.json` | `55221faefb5f5c00eee4bf0b8bf3e67c8433ee9976d9f7a77094bd08b55ead36` | `55221faefb5f5c00eee4bf0b8bf3e67c8433ee9976d9f7a77094bd08b55ead36` | MATCH |
| `backend/src/main/resources/content/problems/beu_java/java-beu-unit1.json` | `1625d91d2a5489aae5c010e90ba467ebfaca3956f94cb753b5fedc1315f91f94` | `1625d91d2a5489aae5c010e90ba467ebfaca3956f94cb753b5fedc1315f91f94` | MATCH |
| `backend/src/main/resources/content/problems/beu_java/java-beu-unit2.json` | `2f3d405107bbb0dca8a87cd1cd161ae029416cdb02c00d1be6c85950776dabee` | `2f3d405107bbb0dca8a87cd1cd161ae029416cdb02c00d1be6c85950776dabee` | MATCH |
| `backend/src/main/resources/content/problems/beu_java/java-beu-unit3.json` | `1e511d573ec95492fc5e655df67f638a96973b98f7e37e095ac1e426051218f2` | `1e511d573ec95492fc5e655df67f638a96973b98f7e37e095ac1e426051218f2` | MATCH |
| `backend/src/main/resources/content/problems/beu_java/java-beu-unit4.json` | `f09b699a39d2d48f267c92696168419db02d0606531178a1ab87dde7e8e765bf` | `f09b699a39d2d48f267c92696168419db02d0606531178a1ab87dde7e8e765bf` | MATCH |
| `backend/src/main/resources/content/problems/beu_java/java-beu-unit5.json` | `d62daf105f172682ab723ac4ccd1b14724c77790cbd1e18c2a2d85b754dae915` | `d62daf105f172682ab723ac4ccd1b14724c77790cbd1e18c2a2d85b754dae915` | MATCH |
| `backend/src/main/resources/content/problems/beu_java/java-beu-unit6.json` | `84440526a9352c0286acf3bf9432fd9fc3276efe2b695d892ccb35cf37c5e306` | `84440526a9352c0286acf3bf9432fd9fc3276efe2b695d892ccb35cf37c5e306` | MATCH |

## 4. Runtime & Student Progress Preservation

- **Database migrations:** Zero changes to `V1`–`V16` (no schema changes required; existing `problem_metadata` V14 table supports all fields).
- **Production database:** Untouched — no imports, updates, deletes, or migrations executed against production.
- **Submissions, solved status, points, leaderboard, auth:** Untouched.
- **Importer safety:** `BeuJava60ProblemBankImportService` never runs automatically on startup, reuses `SqlContentPackImportService.verifyLocalDatabaseTarget` (blocks TiDB Cloud, remote hosts, `prod`/`production` profiles), supports `dryRun=true`, skips duplicates (`DUPLICATE_SKIPPED`), and preserves admin edits (`CONFLICT_SKIPPED`).
- **Integration test proof:** `BeuJava60ProblemBankIntegrationTest` confirmed in disposable H2 MySQL-mode DB that importing BEU-60 on top of V3 + Stage 20 + Stage 21 preserves all 40 existing Java titles/problems, creates exactly 60 new problems + 60 metadata rows, is strictly idempotent on re-run (0 created, 60 already identical), and protects admin edits (`CONFLICT_SKIPPED`).

