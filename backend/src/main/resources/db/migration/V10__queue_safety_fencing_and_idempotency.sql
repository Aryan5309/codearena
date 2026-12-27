-- CodeArena V10 Migration: Per-Claim Fencing Tokens, Idempotency Request Hash & Separate 429 Retry Counter
-- Target: TiDB Cloud Serverless (MySQL 8.0 compatible) & H2 MySQL-mode tests
-- Note: Leaves V1-V9 completely untouched.

ALTER TABLE submission_jobs
    ADD COLUMN request_hash VARCHAR(64) NULL;

ALTER TABLE submission_jobs
    ADD COLUMN lease_token VARCHAR(64) NULL;

ALTER TABLE submission_jobs
    ADD COLUMN rate_limit_retries INT NOT NULL DEFAULT 0;

ALTER TABLE submission_jobs
    ADD COLUMN max_rate_limit_retries INT NOT NULL DEFAULT 5;

ALTER TABLE submission_jobs
    ADD INDEX idx_submission_jobs_fencing (id, status, lease_token);
