-- CodeArena V9 Migration: Durable Submission Job Queue & Cross-Replica Provider Lease Control
-- Target: TiDB Cloud Serverless (MySQL 8.0 compatible) & H2 MySQL-mode tests
-- Note: Leaves V1-V8 and V5 submissions verdict/XP constraints completely untouched.

CREATE TABLE submission_jobs (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    problem_id BIGINT NOT NULL,
    submission_id BIGINT NULL,
    idempotency_key VARCHAR(100) NOT NULL,
    language VARCHAR(30) NOT NULL,
    source_code MEDIUMTEXT NOT NULL,
    status VARCHAR(30) NOT NULL,
    verdict VARCHAR(30) NULL,
    passed_count INT NULL,
    total_count INT NULL,
    failed_case_order INT NULL,
    execution_time_ms INT NULL,
    memory_used_kb INT NULL,
    xp_awarded INT NOT NULL DEFAULT 0,
    newly_solved BOOLEAN NOT NULL DEFAULT FALSE,
    compile_output TEXT NULL,
    runtime_error TEXT NULL,
    error_message VARCHAR(500) NULL,
    attempt_count INT NOT NULL DEFAULT 0,
    max_attempts INT NOT NULL DEFAULT 3,
    next_attempt_at TIMESTAMP NULL,
    lease_owner VARCHAR(80) NULL,
    lease_expires_at TIMESTAMP NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    started_at TIMESTAMP NULL,
    completed_at TIMESTAMP NULL,
    CONSTRAINT pk_submission_jobs PRIMARY KEY (id),
    CONSTRAINT fk_submission_jobs_user FOREIGN KEY (user_id)
        REFERENCES users (id)
        ON DELETE RESTRICT,
    CONSTRAINT fk_submission_jobs_problem FOREIGN KEY (problem_id)
        REFERENCES problems (id)
        ON DELETE RESTRICT,
    CONSTRAINT fk_submission_jobs_submission FOREIGN KEY (submission_id)
        REFERENCES submissions (id)
        ON DELETE SET NULL,
    CONSTRAINT uq_submission_jobs_user_idempotency UNIQUE (user_id, idempotency_key),
    CONSTRAINT chk_submission_jobs_status CHECK (
        status IN ('QUEUED', 'RUNNING', 'COMPLETED', 'EXECUTION_UNAVAILABLE')
    ),
    CONSTRAINT chk_submission_jobs_verdict CHECK (
        verdict IS NULL OR verdict IN (
            'ACCEPTED',
            'WRONG_ANSWER',
            'COMPILATION_ERROR',
            'RUNTIME_ERROR',
            'TIME_LIMIT_EXCEEDED'
        )
    ),
    CONSTRAINT chk_submission_jobs_xp_non_negative CHECK (xp_awarded >= 0),
    INDEX idx_submission_jobs_claim (status, next_attempt_at, id),
    INDEX idx_submission_jobs_lease (status, lease_expires_at),
    INDEX idx_submission_jobs_user_problem (user_id, problem_id, status, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Shared cross-replica provider rate-limit window & global Retry-After cooldown state.
CREATE TABLE execution_provider_state (
    provider_name VARCHAR(40) NOT NULL,
    window_started_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    window_request_count INT NOT NULL DEFAULT 0,
    cooldown_until TIMESTAMP NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_execution_provider_state PRIMARY KEY (provider_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO execution_provider_state (provider_name, window_started_at, window_request_count, cooldown_until, updated_at)
VALUES ('onlinecompiler', CURRENT_TIMESTAMP, 0, NULL, CURRENT_TIMESTAMP);

-- Shared cross-replica active execution leases (crash-safe: expired rows are reclaimed automatically).
CREATE TABLE execution_active_leases (
    lease_id VARCHAR(64) NOT NULL,
    provider_name VARCHAR(40) NOT NULL,
    slot_type VARCHAR(16) NOT NULL,
    owner_id VARCHAR(80) NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_execution_active_leases PRIMARY KEY (lease_id),
    CONSTRAINT chk_execution_active_leases_slot_type CHECK (slot_type IN ('SUBMIT', 'RUN')),
    INDEX idx_execution_active_leases_provider_exp (provider_name, expires_at),
    INDEX idx_execution_active_leases_slot_exp (provider_name, slot_type, expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
