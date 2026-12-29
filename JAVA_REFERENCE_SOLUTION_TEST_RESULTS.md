# CodeArena — Java 60 Reference Solution Compilation & Test Results

All **60 starter templates** and **60 reference solutions** were compiled from the final saved JSON files using `javac --release 21` and executed via `java -cp <tmpdir> Main`. All **10 Unit 5 multithreading problems** were executed **3 consecutive full suite passes** each to confirm deterministic output across repeated JVM runs.

## Summary

- **Compiler:** `javac 27` targeting `--release 21`
- **Runtime:** Java SE 27 (`java -cp <tmpdir> Main`)
- **Starter templates compiled:** **60 / 60 (100%)**
- **Reference solutions compiled & passed:** **60 / 60 (100%)**
- **Unique test cases verified:** **481** (120 sample + 361 hidden)
- **Total test-case executions passed (incl. 3× Unit 5 runs):** **641 / 641 (100%)**
- **Failures / timeouts / runtime errors:** **0**

## Per-Problem Execution Matrix

| ID | Unit | Diff | Slug | Starter | Ref Compile | Cases | Runs | Passed | Time (ms) | Status |
|---|---:|---|---|---|---:|---:|---:|---:|---:|---|
| `CA-BEU60-JAVA-U1-01` | 1 | EASY | `java-u1-electricity-bill-slabs` | PASS (8L) | PASS | 9 | 1× | 9/9 | 5519 | PASS |
| `CA-BEU60-JAVA-U1-02` | 1 | EASY | `java-u1-type-casting-bitwise-flags` | PASS (8L) | PASS | 8 | 1× | 8/8 | 5245 | PASS |
| `CA-BEU60-JAVA-U1-03` | 1 | EASY | `java-u1-armstrong-perfect-number-audit` | PASS (8L) | PASS | 8 | 1× | 8/8 | 5267 | PASS |
| `CA-BEU60-JAVA-U1-04` | 1 | MEDIUM | `java-u1-quadratic-roots-precision` | PASS (8L) | PASS | 8 | 1× | 8/8 | 5418 | PASS |
| `CA-BEU60-JAVA-U1-05` | 1 | MEDIUM | `java-u1-hollow-diamond-number-pattern` | PASS (8L) | PASS | 8 | 1× | 8/8 | 5887 | PASS |
| `CA-BEU60-JAVA-U1-06` | 1 | MEDIUM | `java-u1-base-conversion-utilities` | PASS (8L) | PASS | 8 | 1× | 8/8 | 6056 | PASS |
| `CA-BEU60-JAVA-U1-07` | 1 | MEDIUM | `java-u1-matrix-saddle-and-spiral` | PASS (8L) | PASS | 8 | 1× | 8/8 | 5978 | PASS |
| `CA-BEU60-JAVA-U1-08` | 1 | MEDIUM | `java-u1-pass-by-value-parameter-trace` | PASS (8L) | PASS | 8 | 1× | 8/8 | 5933 | PASS |
| `CA-BEU60-JAVA-U1-09` | 1 | HARD | `java-u1-recursive-hanoi-kth-move` | PASS (8L) | PASS | 8 | 1× | 8/8 | 6831 | PASS |
| `CA-BEU60-JAVA-U1-10` | 1 | HARD | `java-u1-recursive-expression-evaluator` | PASS (9L) | PASS | 8 | 1× | 8/8 | 6326 | PASS |
| `CA-BEU60-JAVA-U2-01` | 2 | EASY | `java-u2-bank-account-encapsulation` | PASS (8L) | PASS | 8 | 1× | 8/8 | 7091 | PASS |
| `CA-BEU60-JAVA-U2-02` | 2 | EASY | `java-u2-rectangle-box-constructor-overload` | PASS (8L) | PASS | 8 | 1× | 8/8 | 7569 | PASS |
| `CA-BEU60-JAVA-U2-03` | 2 | EASY | `java-u2-method-overloading-area-calc` | PASS (8L) | PASS | 8 | 1× | 8/8 | 7527 | PASS |
| `CA-BEU60-JAVA-U2-04` | 2 | MEDIUM | `java-u2-static-id-generator-registry` | PASS (8L) | PASS | 8 | 1× | 8/8 | 8050 | PASS |
| `CA-BEU60-JAVA-U2-05` | 2 | MEDIUM | `java-u2-array-of-objects-library-catalog` | PASS (8L) | PASS | 8 | 1× | 8/8 | 7412 | PASS |
| `CA-BEU60-JAVA-U2-06` | 2 | MEDIUM | `java-u2-complex-number-object-ops` | PASS (8L) | PASS | 8 | 1× | 8/8 | 7707 | PASS |
| `CA-BEU60-JAVA-U2-07` | 2 | MEDIUM | `java-u2-string-anagram-tokenizer-studio` | PASS (9L) | PASS | 8 | 1× | 8/8 | 5376 | PASS |
| `CA-BEU60-JAVA-U2-08` | 2 | MEDIUM | `java-u2-time-duration-this-chaining` | PASS (8L) | PASS | 8 | 1× | 8/8 | 5595 | PASS |
| `CA-BEU60-JAVA-U2-09` | 2 | HARD | `java-u2-nested-classes-university-builder` | PASS (8L) | PASS | 8 | 1× | 8/8 | 5784 | PASS |
| `CA-BEU60-JAVA-U2-10` | 2 | HARD | `java-u2-matrix-object-algebra-engine` | PASS (8L) | PASS | 8 | 1× | 8/8 | 5391 | PASS |
| `CA-BEU60-JAVA-U3-01` | 3 | EASY | `java-u3-multilevel-employee-super` | PASS (8L) | PASS | 8 | 1× | 8/8 | 4965 | PASS |
| `CA-BEU60-JAVA-U3-02` | 3 | EASY | `java-u3-final-tax-policy-enforcement` | PASS (8L) | PASS | 8 | 1× | 8/8 | 5059 | PASS |
| `CA-BEU60-JAVA-U3-03` | 3 | EASY | `java-u3-object-tostring-clone-equals` | PASS (8L) | PASS | 8 | 1× | 8/8 | 5091 | PASS |
| `CA-BEU60-JAVA-U3-04` | 3 | MEDIUM | `java-u3-runtime-polymorphism-notifications` | PASS (9L) | PASS | 8 | 1× | 8/8 | 4962 | PASS |
| `CA-BEU60-JAVA-U3-05` | 3 | MEDIUM | `java-u3-abstract-bank-account-rules` | PASS (8L) | PASS | 8 | 1× | 8/8 | 5351 | PASS |
| `CA-BEU60-JAVA-U3-06` | 3 | MEDIUM | `java-u3-interface-payment-gateway-ref` | PASS (8L) | PASS | 8 | 1× | 8/8 | 5537 | PASS |
| `CA-BEU60-JAVA-U3-07` | 3 | MEDIUM | `java-u3-multiple-interface-smart-device` | PASS (8L) | PASS | 8 | 1× | 8/8 | 5363 | PASS |
| `CA-BEU60-JAVA-U3-08` | 3 | MEDIUM | `java-u3-package-access-visibility-checker` | PASS (8L) | PASS | 8 | 1× | 8/8 | 5332 | PASS |
| `CA-BEU60-JAVA-U3-09` | 3 | HARD | `java-u3-plugin-pipeline-abstract-interface` | PASS (9L) | PASS | 8 | 1× | 8/8 | 5908 | PASS |
| `CA-BEU60-JAVA-U3-10` | 3 | HARD | `java-u3-dispatch-table-diamond-hierarchy` | PASS (8L) | PASS | 8 | 1× | 8/8 | 6643 | PASS |
| `CA-BEU60-JAVA-U4-01` | 4 | EASY | `java-u4-try-catch-safe-calculator` | PASS (8L) | PASS | 8 | 1× | 8/8 | 6361 | PASS |
| `CA-BEU60-JAVA-U4-02` | 4 | EASY | `java-u4-multiple-catch-specificity` | PASS (8L) | PASS | 8 | 1× | 8/8 | 6745 | PASS |
| `CA-BEU60-JAVA-U4-03` | 4 | EASY | `java-u4-throw-throws-age-eligibility` | PASS (8L) | PASS | 8 | 1× | 8/8 | 6569 | PASS |
| `CA-BEU60-JAVA-U4-04` | 4 | MEDIUM | `java-u4-nested-try-matrix-loader` | PASS (9L) | PASS | 8 | 1× | 8/8 | 5423 | PASS |
| `CA-BEU60-JAVA-U4-05` | 4 | MEDIUM | `java-u4-finally-return-override-trace` | PASS (8L) | PASS | 8 | 1× | 8/8 | 6163 | PASS |
| `CA-BEU60-JAVA-U4-06` | 4 | MEDIUM | `java-u4-checked-unchecked-policy-audit` | PASS (8L) | PASS | 8 | 1× | 8/8 | 5801 | PASS |
| `CA-BEU60-JAVA-U4-07` | 4 | MEDIUM | `java-u4-exception-propagation-callstack` | PASS (8L) | PASS | 8 | 1× | 8/8 | 6378 | PASS |
| `CA-BEU60-JAVA-U4-08` | 4 | MEDIUM | `java-u4-rethrow-cause-wrapping` | PASS (8L) | PASS | 8 | 1× | 8/8 | 6404 | PASS |
| `CA-BEU60-JAVA-U4-09` | 4 | HARD | `java-u4-custom-exception-atm-ledger` | PASS (8L) | PASS | 8 | 1× | 8/8 | 6388 | PASS |
| `CA-BEU60-JAVA-U4-10` | 4 | HARD | `java-u4-validation-pipeline-circuit-breaker` | PASS (9L) | PASS | 8 | 1× | 8/8 | 6412 | PASS |
| `CA-BEU60-JAVA-U5-01` | 5 | EASY | `java-u5-thread-subclass-sum-chunks` | PASS (8L) | PASS | 8 | 3× | 24/24 | 10761 | PASS |
| `CA-BEU60-JAVA-U5-02` | 5 | EASY | `java-u5-runnable-task-dispatcher` | PASS (9L) | PASS | 8 | 3× | 24/24 | 8993 | PASS |
| `CA-BEU60-JAVA-U5-03` | 5 | EASY | `java-u5-thread-priority-validator` | PASS (8L) | PASS | 8 | 3× | 24/24 | 11011 | PASS |
| `CA-BEU60-JAVA-U5-04` | 5 | MEDIUM | `java-u5-thread-lifecycle-state-fsm` | PASS (8L) | PASS | 8 | 3× | 24/24 | 11017 | PASS |
| `CA-BEU60-JAVA-U5-05` | 5 | MEDIUM | `java-u5-sleep-join-interrupt-chain` | PASS (8L) | PASS | 8 | 3× | 24/24 | 10986 | PASS |
| `CA-BEU60-JAVA-U5-06` | 5 | MEDIUM | `java-u5-race-condition-lost-update` | PASS (8L) | PASS | 8 | 3× | 24/24 | 10611 | PASS |
| `CA-BEU60-JAVA-U5-07` | 5 | MEDIUM | `java-u5-synchronized-method-bank-pool` | PASS (8L) | PASS | 8 | 3× | 24/24 | 11162 | PASS |
| `CA-BEU60-JAVA-U5-08` | 5 | MEDIUM | `java-u5-synchronized-block-striped-inventory` | PASS (8L) | PASS | 8 | 3× | 24/24 | 11443 | PASS |
| `CA-BEU60-JAVA-U5-09` | 5 | HARD | `java-u5-wait-notify-bounded-buffer` | PASS (8L) | PASS | 8 | 3× | 24/24 | 12290 | PASS |
| `CA-BEU60-JAVA-U5-10` | 5 | HARD | `java-u5-odd-even-wait-notifyall-barrier` | PASS (8L) | PASS | 8 | 3× | 24/24 | 11648 | PASS |
| `CA-BEU60-JAVA-U6-01` | 6 | EASY | `java-u6-text-stream-stats-filter` | PASS (9L) | PASS | 8 | 1× | 8/8 | 5587 | PASS |
| `CA-BEU60-JAVA-U6-02` | 6 | EASY | `java-u6-arraylist-linkedhashset-roster` | PASS (8L) | PASS | 8 | 1× | 8/8 | 6006 | PASS |
| `CA-BEU60-JAVA-U6-03` | 6 | EASY | `java-u6-jdbc-url-connection-lifecycle` | PASS (8L) | PASS | 8 | 1× | 8/8 | 6591 | PASS |
| `CA-BEU60-JAVA-U6-04` | 6 | MEDIUM | `java-u6-binary-datastream-random-access` | PASS (8L) | PASS | 8 | 1× | 8/8 | 6847 | PASS |
| `CA-BEU60-JAVA-U6-05` | 6 | MEDIUM | `java-u6-treeset-navigable-rank-lookup` | PASS (8L) | PASS | 8 | 1× | 8/8 | 6654 | PASS |
| `CA-BEU60-JAVA-U6-06` | 6 | MEDIUM | `java-u6-arraydeque-listiterator-playlist` | PASS (8L) | PASS | 8 | 1× | 8/8 | 6406 | PASS |
| `CA-BEU60-JAVA-U6-07` | 6 | MEDIUM | `java-u6-jdbc-resultset-cursor-processor` | PASS (8L) | PASS | 8 | 1× | 8/8 | 6532 | PASS |
| `CA-BEU60-JAVA-U6-08` | 6 | MEDIUM | `java-u6-jdbc-prepared-statement-updater` | PASS (9L) | PASS | 8 | 1× | 8/8 | 5717 | PASS |
| `CA-BEU60-JAVA-U6-09` | 6 | HARD | `java-u6-virtual-file-tree-merge-sort` | PASS (8L) | PASS | 8 | 1× | 8/8 | 5590 | PASS |
| `CA-BEU60-JAVA-U6-10` | 6 | HARD | `java-u6-priorityqueue-er-triage-aging` | PASS (8L) | PASS | 8 | 1× | 8/8 | 5350 | PASS |

## Automated Repository Verification Runs

| Check | Command | Result |
|---|---|---|
| Existing Stage 20 & 21 schema check | `python scripts/validate-problem-bank.py --pack all` | **PASS** — 312 problems, 1,664 test cases, 0 schema errors, 56 pre-existing Stage 20 `topicSlug` info warnings |
| BEU-60 independent audit & 3× U5 determinism | `python .../scratch/audit_beu60.py` | **PASS** — 60/60 compiled & passed, 641/641 executions, 0 hash mismatches, 0 schema errors |
| Backend Maven test suite (H2 MySQL-mode) | `cd backend && .\mvnw.cmd test` | **PASS** — `Tests run: 231, Failures: 0, Errors: 0, Skipped: 0` (`BUILD SUCCESS`, 01:42 min) |
| Frontend unit tests | `cd frontend && npm.cmd run test:unit` | **PASS** — 106/106 tests passed (`fail 0`) |
| Frontend lint | `cd frontend && npm.cmd run lint` | **PASS** — 0 errors, 7 pre-existing warnings (`oxlint`) |
| Frontend production build | `cd frontend && $env:VITE_API_BASE_URL="https://example.invalid"; npm.cmd run build` | **PASS** — `vite build` completed in `2.96s` |

> **Note on Backend Test Log Noise:** Maven printed one informational warning (`HTTP Status: 401` on optional GitHub Packages `flyway-community-db-support/.meta/prefixes.txt` metadata probe); build and all 231 tests succeeded cleanly.
> **Note on Local Production Build Test:** Because `vite.config.js` intentionally rejects production builds without `VITE_API_BASE_URL`, a temporary process-scoped placeholder (`https://example.invalid`) was used solely for verification; no `.env` files were created or modified.

