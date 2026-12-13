-- CodeArena V5 Migration: Submissions & First-Solve XP Tracking
-- Target: TiDB Cloud Serverless (MySQL 8.0 compatible)

CREATE TABLE submissions (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    problem_id BIGINT NOT NULL,
    language VARCHAR(30) NOT NULL,
    source_code MEDIUMTEXT NOT NULL,
    verdict VARCHAR(30) NOT NULL,
    execution_time_ms INT NULL,
    memory_used_kb INT NULL,
    xp_awarded INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_submissions PRIMARY KEY (id),
    CONSTRAINT uq_submissions_id_user_problem UNIQUE (id, user_id, problem_id),
    CONSTRAINT fk_submissions_user FOREIGN KEY (user_id)
        REFERENCES users (id)
        ON DELETE RESTRICT,
    CONSTRAINT fk_submissions_problem FOREIGN KEY (problem_id)
        REFERENCES problems (id)
        ON DELETE RESTRICT,
    CONSTRAINT chk_submissions_verdict CHECK (
        verdict IN (
            'ACCEPTED',
            'WRONG_ANSWER',
            'COMPILATION_ERROR',
            'RUNTIME_ERROR',
            'TIME_LIMIT_EXCEEDED'
        )
    ),
    CONSTRAINT chk_submissions_xp_non_negative CHECK (xp_awarded >= 0),
    CONSTRAINT chk_submissions_failed_zero_xp CHECK (verdict = 'ACCEPTED' OR xp_awarded = 0),
    INDEX idx_submissions_user_created (user_id, created_at),
    INDEX idx_submissions_user_problem (user_id, problem_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE user_problem_solves (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    problem_id BIGINT NOT NULL,
    accepted_submission_id BIGINT NOT NULL,
    xp_awarded INT NOT NULL,
    solved_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_user_problem_solves PRIMARY KEY (id),
    CONSTRAINT uq_user_problem_solve UNIQUE (user_id, problem_id),
    CONSTRAINT fk_solves_user FOREIGN KEY (user_id)
        REFERENCES users (id)
        ON DELETE RESTRICT,
    CONSTRAINT fk_solves_problem FOREIGN KEY (problem_id)
        REFERENCES problems (id)
        ON DELETE RESTRICT,
    CONSTRAINT fk_solves_submission_owner FOREIGN KEY (accepted_submission_id, user_id, problem_id)
        REFERENCES submissions (id, user_id, problem_id)
        ON DELETE RESTRICT,
    CONSTRAINT chk_solves_xp_non_negative CHECK (xp_awarded >= 0),
    INDEX idx_solves_problem (problem_id),
    INDEX idx_solves_submission_owner (accepted_submission_id, user_id, problem_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
